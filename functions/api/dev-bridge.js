// YouMake Developer Bridge: server-side Cloudflare Pages Function.
// Secrets live only in Cloudflare Pages environment variables:
//   DEV_ADMIN_PASSWORD  admin password chosen by the site owner
//   DEV_GITHUB_TOKEN    fine-grained PAT scoped to youmakesi/youmake-site, Contents: Read and Write
// Nothing secret is ever sent to the browser.

const REPO = "youmakesi/youmake-site";
const BRANCH = "main";
const COOKIE = "ym_dev_session";
const COOKIE_PATH = "/api/dev-bridge";
const SESSION_SECONDS = 14400;
const SESSION_SALT = "youmake-dev-bridge-session-v1";
const MAX_CONTENT_BYTES = 900000;
const ALLOWED_EXT = [".html", ".css", ".js", ".txt", ".json", ".xml", ".md", ".svg"];
const enc = new TextEncoder();

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function configured(env) {
  return Boolean(env && typeof env.DEV_ADMIN_PASSWORD === "string" && env.DEV_ADMIN_PASSWORD.length > 0 &&
    typeof env.DEV_GITHUB_TOKEN === "string" && env.DEV_GITHUB_TOKEN.length > 0);
}

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmacKey(env) {
  const material = await sha256(SESSION_SALT + ":" + env.DEV_ADMIN_PASSWORD);
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function sign(env, payload) {
  const key = await hmacKey(env);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload))));
}

async function makeSession(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = "v1." + exp;
  return payload + "." + (await sign(env, payload));
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}

async function hasValidSession(request, env) {
  const value = readCookie(request, COOKIE);
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = await sign(env, "v1." + parts[1]);
  return timingSafeEqual(enc.encode(expected), enc.encode(parts[2]));
}

function sessionCookie(value) {
  return COOKIE + "=" + value + "; HttpOnly; Secure; SameSite=Strict; Path=" + COOKIE_PATH + "; Max-Age=" + SESSION_SECONDS;
}

function clearCookie() {
  return COOKIE + "=; HttpOnly; Secure; SameSite=Strict; Path=" + COOKIE_PATH + "; Max-Age=0";
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

// Strict path guard: only text files under docs/.
function validPath(path) {
  if (typeof path !== "string" || path.length === 0 || path.length > 300) return false;
  if (!path.startsWith("docs/")) return false;
  if (path.startsWith("/") || path.includes("..") || path.includes("\u0000") || path.includes("\\") || path.includes("//")) return false;
  if (/[?#%\s]/.test(path)) return false;
  if (!/^[A-Za-z0-9._\/-]+$/.test(path)) return false;
  const lower = path.toLowerCase();
  return ALLOWED_EXT.some((ext) => lower.endsWith(ext));
}

function ghHeaders(env) {
  return {
    Authorization: "Bearer " + env.DEV_GITHUB_TOKEN,
    "User-Agent": "YouMake-Dev-Bridge",
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function encodeRepoPath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function decodeBase64Utf8(b64) {
  const bin = atob(String(b64 || "").replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8").decode(bytes);
}

function encodeBase64Utf8(text) {
  const bytes = enc.encode(text);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function readJson(request) {
  try {
    const data = await request.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "status";
  const method = request.method.toUpperCase();
  const ready = configured(env);

  if (method === "GET" && action === "status") {
    const authenticated = ready ? await hasValidSession(request, env) : false;
    return json({ ok: true, configured: ready, authenticated });
  }

  if (!ready) {
    return json({ ok: false, configured: false, error: "Developer bridge secrets are not configured yet." }, 503);
  }

  if (method === "POST" && action === "login") {
    if (!sameOrigin(request)) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    const body = await readJson(request);
    const password = body && typeof body.password === "string" ? body.password : "";
    const [a, b] = await Promise.all([sha256(password), sha256(env.DEV_ADMIN_PASSWORD)]);
    if (!password || !timingSafeEqual(a, b)) {
      return json({ ok: false, error: "Incorrect password." }, 401);
    }
    const session = await makeSession(env);
    return json({ ok: true, authenticated: true }, 200, { "Set-Cookie": sessionCookie(session) });
  }

  if (method === "POST" && action === "logout") {
    if (!sameOrigin(request)) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    return json({ ok: true, authenticated: false }, 200, { "Set-Cookie": clearCookie() });
  }

  if ((method === "GET" && action === "read") || (method === "POST" && action === "write")) {
    if (!(await hasValidSession(request, env))) {
      return json({ ok: false, error: "Not signed in." }, 401);
    }
  }

  if (method === "GET" && action === "read") {
    const path = url.searchParams.get("path") || "";
    if (!validPath(path)) return json({ ok: false, error: "Path must be a text file under docs/." }, 400);
    const res = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + encodeRepoPath(path) + "?ref=" + BRANCH, {
      headers: ghHeaders(env),
    });
    if (res.status === 404) return json({ ok: false, error: "File not found on " + BRANCH + "." }, 404);
    if (!res.ok) return json({ ok: false, error: "GitHub read failed (" + res.status + ")." }, 502);
    const data = await res.json();
    if (Array.isArray(data) || data.type !== "file") return json({ ok: false, error: "Path is not a file." }, 400);
    let content;
    if (data.encoding === "base64" && typeof data.content === "string" && data.content.length) {
      content = decodeBase64Utf8(data.content);
    } else if (data.download_url) {
      const raw = await fetch(data.download_url, { headers: ghHeaders(env) });
      if (!raw.ok) return json({ ok: false, error: "GitHub read failed (" + raw.status + ")." }, 502);
      content = await raw.text();
    } else {
      content = "";
    }
    return json({ ok: true, path, content, sha: data.sha });
  }

  if (method === "POST" && action === "write") {
    if (!sameOrigin(request)) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    const body = await readJson(request);
    if (!body) return json({ ok: false, error: "Invalid JSON body." }, 400);
    const path = body.path;
    if (!validPath(path)) return json({ ok: false, error: "Path must be a text file under docs/." }, 400);
    if (typeof body.content !== "string") return json({ ok: false, error: "Content must be text." }, 400);
    if (enc.encode(body.content).length > MAX_CONTENT_BYTES) return json({ ok: false, error: "File is too large for the bridge." }, 413);
    if (typeof body.sha !== "string" || !/^[0-9a-f]{40}$/.test(body.sha)) {
      return json({ ok: false, error: "Load the file first so the bridge has its current version." }, 400);
    }
    let message = typeof body.message === "string" ? body.message.replace(/[\r\n]+/g, " ").trim() : "";
    if (!message) message = "Update " + path + " via Developer Bridge";
    if (message.length > 200) message = message.slice(0, 200);

    const res = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + encodeRepoPath(path), {
      method: "PUT",
      headers: { ...ghHeaders(env), "Content-Type": "application/json" },
      body: JSON.stringify({ message, content: encodeBase64Utf8(body.content), sha: body.sha, branch: BRANCH }),
    });
    if (res.status === 409 || res.status === 422) {
      return json({ ok: false, error: "This file changed on GitHub since you loaded it. Reload it and apply your edit again." }, 409);
    }
    if (!res.ok) return json({ ok: false, error: "GitHub commit failed (" + res.status + ")." }, 502);
    const data = await res.json();
    return json({
      ok: true,
      commitSha: data.commit && data.commit.sha,
      commitUrl: data.commit && data.commit.html_url,
      path,
    });
  }

  return json({ ok: false, error: "Unknown action or method." }, 405);
}
