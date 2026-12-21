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
const BINARY_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".ico", ".svg", ".woff2"];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
// Cross-origin callers allowed to use the bridge with a Bearer / header token.
const ALLOWED_ORIGINS = ["https://youmake.ai", "https://www.youmake.ai", "https://perchance.org"];
const enc = new TextEncoder();

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === "null") return true; // sandboxed Perchance iframes (e.g. user-uploads)
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  try {
    const u = new URL(origin);
    return u.protocol === "https:" && (u.hostname === "perchance.org" || u.hostname.endsWith(".perchance.org"));
  } catch {
    return false;
  }
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Dev-Session, X-Dev-Password",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (!origin) return headers;
  if (isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    // Cookie sessions only ever travel same-origin on youmake.ai.
    if (origin !== "null") headers["Access-Control-Allow-Credentials"] = "true";
  } else {
    headers["Access-Control-Allow-Origin"] = "*";
  }
  return headers;
}

function withCors(request, response) {
  const out = new Response(response.body, response);
  const cors = corsHeaders(request);
  for (const k of Object.keys(cors)) out.headers.set(k, cors[k]);
  const vary = out.headers.get("Vary");
  if (!vary) out.headers.set("Vary", "Origin");
  else if (!/\borigin\b/i.test(vary)) out.headers.set("Vary", vary + ", Origin");
  return out;
}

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

async function validSessionValue(value, env) {
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = await sign(env, "v1." + parts[1]);
  return timingSafeEqual(enc.encode(expected), enc.encode(parts[2]));
}

function headerToken(request) {
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (m && m[1].trim()) return m[1].trim();
  const x = (request.headers.get("X-Dev-Session") || "").trim();
  return x || null;
}

async function passwordHeaderOk(request, env) {
  const pw = request.headers.get("X-Dev-Password");
  if (!pw) return false;
  const [a, b] = await Promise.all([sha256(pw), sha256(env.DEV_ADMIN_PASSWORD)]);
  return timingSafeEqual(a, b);
}

// Cookie (same-origin on youmake.ai) OR signed token header OR dev password header.
async function hasValidSession(request, env) {
  if (await validSessionValue(readCookie(request, COOKIE), env)) return true;
  if (await validSessionValue(headerToken(request), env)) return true;
  return passwordHeaderOk(request, env);
}

// Cookie-authenticated writes must be same-origin (CSRF guard). Header-authenticated
// requests (Bearer / X-Dev-Session / X-Dev-Password) are not sent automatically by
// browsers, so they are allowed from the permitted cross-origin callers.
function writeOriginOk(request) {
  if (sameOrigin(request)) return true;
  if (headerToken(request) || request.headers.get("X-Dev-Password")) return isAllowedOrigin(request.headers.get("Origin")) || !request.headers.get("Origin");
  return false;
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
function validPath(path, binary = false) {
  if (typeof path !== "string" || path.length === 0 || path.length > 300) return false;
  if (!path.startsWith("docs/")) return false;
  if (path.startsWith("/") || path.includes("..") || path.includes("\u0000") || path.includes("\\") || path.includes("//")) return false;
  if (/[?#%\s]/.test(path)) return false;
  if (!/^[A-Za-z0-9._\/-]+$/.test(path)) return false;
  const lower = path.toLowerCase();
  const list = binary ? ALLOWED_EXT.concat(BINARY_EXT) : ALLOWED_EXT;
  return list.some((ext) => lower.endsWith(ext));
}

// Returns the cleaned base64 string (no data: prefix, no whitespace) or null if invalid.
function cleanBase64(value) {
  if (typeof value !== "string") return null;
  let b64 = value.trim();
  const m = b64.match(/^data:[^;,]*;base64,(.*)$/is);
  if (m) b64 = m[1];
  b64 = b64.replace(/\s+/g, "");
  if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 !== 0) return null;
  return b64;
}

function decodedBase64Length(b64) {
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return (b64.length / 4) * 3 - pad;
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
  if (context.request.method.toUpperCase() === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(context.request) });
  }
  return withCors(context.request, await handleRequest(context));
}

async function handleRequest(context) {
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
    if (!sameOrigin(request) && request.headers.get("Origin") && !isAllowedOrigin(request.headers.get("Origin"))) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    const body = await readJson(request);
    const password = body && typeof body.password === "string" ? body.password : "";
    const [a, b] = await Promise.all([sha256(password), sha256(env.DEV_ADMIN_PASSWORD)]);
    if (!password || !timingSafeEqual(a, b)) {
      return json({ ok: false, error: "Incorrect password." }, 401);
    }
    const session = await makeSession(env);
    return json({ ok: true, authenticated: true, token: session }, 200, { "Set-Cookie": sessionCookie(session) });
  }

  if (method === "POST" && action === "logout") {
    if (!writeOriginOk(request)) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    return json({ ok: true, authenticated: false }, 200, { "Set-Cookie": clearCookie() });
  }

  if ((method === "GET" && action === "read") || (method === "POST" && (action === "write" || action === "upload"))) {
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
    if (!writeOriginOk(request)) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    const body = await readJson(request);
    if (!body) return json({ ok: false, error: "Invalid JSON body." }, 400);
    if (body.encoding === "base64") return uploadFile(env, body);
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

  if (method === "POST" && action === "upload") {
    if (!writeOriginOk(request)) return json({ ok: false, error: "Cross-origin request blocked." }, 403);
    return uploadFile(env, await readJson(request));
  }

  return json({ ok: false, error: "Unknown action or method." }, 405);
}

async function uploadFile(env, body) {
    if (!body) return json({ ok: false, error: "Invalid JSON body." }, 400);
    const path = body.path;
    if (!validPath(path, true)) return json({ ok: false, error: "Path must be an allowed file under docs/." }, 400);
    if (body.encoding !== undefined && body.encoding !== "base64") return json({ ok: false, error: "Uploads must use base64 encoding." }, 400);
    const b64 = cleanBase64(body.content);
    if (!b64) return json({ ok: false, error: "Upload content must be valid base64." }, 400);
    if (decodedBase64Length(b64) > MAX_UPLOAD_BYTES) return json({ ok: false, error: "Upload is larger than 5 MB." }, 413);

    // Look up the current sha so an existing file is replaced instead of rejected.
    let sha = typeof body.sha === "string" && /^[0-9a-f]{40}$/.test(body.sha) ? body.sha : null;
    let existed = false;
    const head = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + encodeRepoPath(path) + "?ref=" + BRANCH, { headers: ghHeaders(env) });
    if (head.ok) {
      const meta = await head.json();
      if (Array.isArray(meta) || meta.type !== "file") return json({ ok: false, error: "Path is not a file." }, 400);
      sha = meta.sha;
      existed = true;
    } else if (head.status !== 404) {
      return json({ ok: false, error: "GitHub read failed (" + head.status + ")." }, 502);
    } else {
      sha = null;
    }

    let message = typeof body.message === "string" ? body.message.replace(/[\r\n]+/g, " ").trim() : "";
    if (!message) message = (existed ? "Replace " : "Upload ") + path + " via Developer Bridge";
    if (message.length > 200) message = message.slice(0, 200);
    const payload = { message, content: b64, branch: BRANCH };
    if (sha) payload.sha = sha;

    const res = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + encodeRepoPath(path), {
      method: "PUT",
      headers: { ...ghHeaders(env), "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 409 || res.status === 422) {
      return json({ ok: false, error: "This file changed on GitHub during the upload. Try the upload again." }, 409);
    }
    if (!res.ok) return json({ ok: false, error: "GitHub upload failed (" + res.status + ")." }, 502);
    const data = await res.json();
    return json({
      ok: true,
      replaced: existed,
      commitSha: data.commit && data.commit.sha,
      commitUrl: data.commit && data.commit.html_url,
      path,
    });
}
