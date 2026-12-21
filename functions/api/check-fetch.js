// YouMake Link & GitHub Checker fetch proxy: server-side Cloudflare Pages Function.
// GET /api/check-fetch?url=<encoded http(s) URL>
// Lets the checker read public pages from other sites (which the browser blocks
// with CORS) when it runs outside Perchance, where superFetch is unavailable.
// Read-only, text only, size capped, with SSRF guards on the target and every redirect.

const MAX_TEXT_BYTES = 512 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ACCEPT = "text/html,text/plain,application/xhtml+xml,*/*;q=0.8";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...CORS,
    },
  });
}

function blocked(reason, status = 403) {
  return json({ ok: false, status: 0, error: "Blocked: " + reason }, status);
}

function parseIpv4(host) {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  return p.every((n) => n <= 255) ? p : null;
}

function isPrivateIpv4(p) {
  const [a, b] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0) return true; // 192.0.0.0/24 IETF protocol assignments, 192.0.2.0/24 TEST-NET-1
  if (a >= 224) return true; // multicast, reserved, broadcast
  return false;
}

// Returns null when the URL is allowed, otherwise a short reason string.
function rejectReason(u) {
  if (u.protocol !== "http:" && u.protocol !== "https:") return "only http and https URLs are allowed";
  if (u.username || u.password) return "URLs with embedded credentials are not allowed";
  if (u.port && u.port !== "80" && u.port !== "443") return "non-standard ports are not allowed";
  let host = u.hostname.toLowerCase().replace(/\.+$/, "");
  if (!host) return "missing hostname";
  if (host.startsWith("[") || host.includes(":")) return "IPv6 literal addresses are not allowed";
  if (host === "localhost" || host.endsWith(".localhost")) return "local hostnames are not allowed";
  if (/\.(local|internal|lan|home|corp|intranet)$/.test(host)) return "internal hostnames are not allowed";
  const v4 = parseIpv4(host);
  if (v4) {
    if (isPrivateIpv4(v4)) return "private, loopback, or link-local addresses are not allowed";
  } else if (/^[\d.]+$/.test(host) || /^0x[0-9a-f]+$/.test(host)) {
    return "non-standard numeric addresses are not allowed";
  } else if (!host.includes(".")) {
    return "single-label hostnames are not allowed";
  }
  return null;
}

function isBinaryType(ct) {
  const t = (ct || "").split(";")[0].trim().toLowerCase();
  if (!t) return false;
  if (t.startsWith("image/") || t.startsWith("video/") || t.startsWith("audio/") || t.startsWith("font/")) return true;
  if (["application/octet-stream", "application/vnd.android.package-archive", "application/zip",
    "application/x-zip-compressed", "application/x-rar-compressed", "application/x-7z-compressed",
    "application/pdf", "application/x-msdownload", "application/java-archive"].includes(t)) return true;
  return false;
}

async function readCapped(response, maxBytes) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const room = maxBytes - total;
      const piece = value.byteLength > room ? value.subarray(0, room) : value;
      chunks.push(piece);
      total += piece.byteLength;
    }
  } finally {
    try { await reader.cancel(); } catch { /* already closed */ }
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  return new TextDecoder("utf-8", { fatal: false }).decode(buf);
}

async function fetchChecked(startUrl, signal) {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const r = await fetch(current.href, {
      method: "GET",
      redirect: "manual",
      signal,
      headers: { "User-Agent": USER_AGENT, "Accept": ACCEPT, "Accept-Language": "en-US,en;q=0.9" },
    });
    const loc = r.headers.get("Location");
    if ([301, 302, 303, 307, 308].includes(r.status) && loc) {
      try { await r.body?.cancel(); } catch { /* ignore */ }
      let next;
      try { next = new URL(loc, current.href); } catch { return { error: "invalid redirect location" }; }
      const reason = rejectReason(next);
      if (reason) return { blockedRedirect: reason };
      current = next;
      continue;
    }
    return { response: r, finalUrl: current.href };
  }
  return { error: "too many redirects" };
}

// --- Free RDAP domain age (rdap.org bootstrap router, no API key) ---
// GET /api/check-fetch?rdap=<hostname> returns { ok, domainAge }.
// GET /api/check-fetch?url=... also includes domainAge, looked up in parallel
// with the page fetch so outside-site checks need no extra round trip.
const RDAP_TIMEOUT_MS = 4000;
const TWO_PART_SUFFIXES = new Set(["co.uk", "com.au", "org.uk", "co.jp", "com.br", "co.nz", "co.in", "gov.uk", "ac.uk"]);

function registrableDomain(hostname) {
  let host = String(hostname || "").trim().toLowerCase().replace(/\.+$/, "");
  try { host = new URL("http://" + host).hostname.toLowerCase().replace(/\.+$/, ""); } catch { return null; }
  if (!host || !/^[a-z0-9.-]+$/.test(host) || host.includes("..")) return null;
  if (rejectReason(new URL("https://" + host + "/"))) return null;
  if (parseIpv4(host)) return null;
  const parts = host.replace(/^www\./, "").split(".");
  if (parts.length < 2) return null;
  const lastTwo = parts.slice(-2).join(".");
  if (TWO_PART_SUFFIXES.has(lastTwo)) return parts.length >= 3 ? parts.slice(-3).join(".") : null;
  return lastTwo;
}

// rdap.org sits behind Cloudflare bot protection that intermittently answers
// Cloudflare Workers subrequests with 403, so the authoritative registry is
// resolved from the IANA bootstrap file first; rdap.org is only a fallback.
let rdapBootstrapCache = null;
async function rdapBaseForTld(tld, signal) {
  if (!rdapBootstrapCache || Date.now() - rdapBootstrapCache.at > 24 * 3600 * 1000) {
    try {
      const r = await fetch("https://data.iana.org/rdap/dns.json", { signal, headers: { "Accept": "application/json", "User-Agent": "YouMakeChecker/1.0 (+https://youmake.ai)" } });
      if (r.ok) {
        const data = JSON.parse(await readCapped(r, 512 * 1024));
        const map = {};
        for (const [tlds, urls] of (data.services || [])) for (const t of tlds) if (urls && urls.length) map[String(t).toLowerCase()] = urls.find((u) => /^https:/i.test(u)) || urls[0];
        rdapBootstrapCache = { at: Date.now(), map };
      } else { try { await r.body?.cancel(); } catch { /* ignore */ } }
    } catch { /* fall through to rdap.org */ }
  }
  return rdapBootstrapCache ? rdapBootstrapCache.map[tld] || null : null;
}

async function rdapLookup(url, signal) {
  const res = await fetch(url, {
    headers: { "Accept": "application/rdap+json", "User-Agent": "YouMakeChecker/1.0 (+https://youmake.ai)" },
    redirect: "follow",
    signal,
  });
  if (!res.ok) { try { await res.body?.cancel(); } catch { /* ignore */ } return null; }
  return JSON.parse(await readCapped(res, 256 * 1024));
}

async function getDomainAge(hostname) {
  const rootDomain = registrableDomain(hostname);
  if (!rootDomain) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), RDAP_TIMEOUT_MS);
  try {
    const tld = rootDomain.split(".").pop();
    let data = null;
    const base = await rdapBaseForTld(tld, ctrl.signal);
    if (base) {
      try { data = await rdapLookup(base.replace(/\/+$/, "") + "/domain/" + encodeURIComponent(rootDomain), ctrl.signal); } catch { data = null; }
    }
    if (!data && !ctrl.signal.aborted) {
      try { data = await rdapLookup("https://rdap.org/domain/" + encodeURIComponent(rootDomain), ctrl.signal); } catch { data = null; }
    }
    if (!data) return null;
    const events = Array.isArray(data.events) ? data.events : [];
    let ev = null;
    for (const action of ["registration", "registered", "created"]) {
      ev = events.find((e) => e && String(e.eventAction || "").toLowerCase() === action && e.eventDate);
      if (ev) break;
    }
    if (!ev) return null;
    const createdMs = Date.parse(ev.eventDate);
    if (!Number.isFinite(createdMs)) return null;
    const ageDays = Math.floor((Date.now() - createdMs) / 86400000);
    if (ageDays < 0) return null;
    return { rootDomain, createdDate: ev.eventDate, ageDays };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { ...CORS, "Cache-Control": "no-store", "Access-Control-Max-Age": "86400" } });
}

export async function onRequestGet({ request }) {
  try {
    const reqUrl = new URL(request.url);
    if (reqUrl.searchParams.has("rdap") && !reqUrl.searchParams.get("url")) {
      const domainAge = await getDomainAge(reqUrl.searchParams.get("rdap"));
      return json({ ok: true, domainAge });
    }
    const raw = reqUrl.searchParams.get("url");
    if (!raw) return json({ ok: false, status: 0, error: "Missing url parameter" }, 400);
    let target;
    try { target = new URL(raw.trim()); } catch { return json({ ok: false, status: 0, error: "Invalid url" }, 400); }
    const reason = rejectReason(target);
    if (reason) return blocked(reason);

    const agePromise = getDomainAge(target.hostname);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const out = await fetchChecked(target, ctrl.signal);
      const domainAge = await agePromise;
      if (out.blockedRedirect) return blocked("redirect to a disallowed address (" + out.blockedRedirect + ")");
      if (out.error) return json({ ok: false, status: 0, finalUrl: target.href, error: out.error, domainAge });
      const r = out.response;
      const contentType = r.headers.get("Content-Type") || "";
      const finalUrl = r.url || out.finalUrl || target.href;
      if (isBinaryType(contentType)) {
        try { await r.body?.cancel(); } catch { /* ignore */ }
        return json({ ok: r.ok, status: r.status, finalUrl, contentType, text: "", binary: true, domainAge });
      }
      const text = await readCapped(r, MAX_TEXT_BYTES);
      return json({ ok: r.ok, status: r.status, finalUrl, contentType, text, domainAge });
    } catch (e) {
      const timedOut = e && (e.name === "AbortError" || ctrl.signal.aborted);
      return json({ ok: false, status: 0, finalUrl: target.href, error: timedOut ? "Timed out after " + (TIMEOUT_MS / 1000) + " seconds" : "Fetch failed: " + String((e && e.message) || e) });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    return json({ ok: false, status: 0, error: "Proxy error: " + String((e && e.message) || e) }, 500);
  }
}

export async function onRequest({ request }) {
  if (request.method === "OPTIONS") return onRequestOptions();
  if (request.method === "GET") return onRequestGet({ request });
  return json({ ok: false, status: 0, error: "Method not allowed" }, 405);
}
