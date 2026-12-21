/* YouMake Sites Bridge: single-script Perchance boot loader.
   Paste into the Perchance HTML panel:
   <script src="https://youmake.ai/assets/js/perchance-boot.js?v=20261221a" charset="utf-8"><\/script>
   Pulls the live youmake.ai homepage, styles and Link & GitHub Checker on every load,
   so the Perchance generator mirrors the site automatically after each GitHub push.
   Never touches Perchance window.root (generateText / superFetch stay available to the checker). */
(function () {
  "use strict";
  if (window.__ymBridgeBooted) return;
  window.__ymBridgeBooted = true;

  var VERSION = "20261221a";
  var CHECKER_VERSION = "20261221g";
  var self = document.currentScript;
  var BASE = "https://youmake.ai";
  try {
    if (self && self.src) {
      var o = new URL(self.src).origin;
      if (/^https:\/\/(www\.)?youmake\.ai$/.test(o)) BASE = o;
    }
  } catch (e) {}

  var STYLES = [
    "assets/css/base.css?v=20261218a",
    "assets/css/cards.css?v=20261214u",
    "assets/css/widgets.css?v=20261221a"
  ];
  var KEEP = ["a.skip", "header.site-header", "main#main", "#ym-checker-modal", "footer.site-footer"];
  var URL_ATTRS = ["src", "href", "poster", "data-src", "action"];

  function addStyles() {
    STYLES.forEach(function (p) {
      var href = BASE + "/" + p;
      if (document.querySelector('link[rel="stylesheet"][href="' + href + '"]')) return;
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = href;
      document.head.appendChild(l);
    });
    if (!document.getElementById("ym-bridge-boot-styles")) {
      var s = document.createElement("style");
      s.id = "ym-bridge-boot-styles";
      s.textContent =
        ".ym-bridge-banner{background:#120d22;border-bottom:1px solid #3b2d5f;color:#c4b5fd;font-size:.78rem;text-align:center;padding:5px 12px;letter-spacing:.02em}" +
        ".ym-bridge-error{max-width:640px;margin:24px auto;padding:16px;border:1px solid #7f1d1d;border-radius:12px;background:#160a10;color:#fecaca;text-align:center}" +
        ".dev-login-link{color:#4b4560;text-decoration:none;font-size:.78rem}";
      document.head.appendChild(s);
    }
  }

  function rebaseUrl(v, el0IsLink) {
    if (v == null) return v;
    var t = String(v).trim();
    if (!t) return el0IsLink ? BASE + "/" : v;
    if (t.charAt(0) === "#") return v;
    if (/^(https?:|mailto:|tel:|data:|blob:|javascript:)/i.test(t)) return v;
    if (t.indexOf("//") === 0) return "https:" + t;
    try { return new URL(t, BASE + "/").href; } catch (e) { return v; }
  }

  function rebaseSrcset(v) {
    return String(v).split(",").map(function (part) {
      var bits = part.trim().split(/\s+/);
      if (!bits[0]) return "";
      bits[0] = rebaseUrl(bits[0]);
      return bits.join(" ");
    }).filter(Boolean).join(", ");
  }

  function rebaseTree(node) {
    var all = [node].concat(Array.prototype.slice.call(node.querySelectorAll("*")));
    all.forEach(function (el) {
      if (el.nodeType !== 1) return;
      URL_ATTRS.forEach(function (a) {
        if (el.hasAttribute(a)) el.setAttribute(a, rebaseUrl(el.getAttribute(a), el.tagName === "A" && a === "href"));
      });
      if (el.hasAttribute("srcset")) el.setAttribute("srcset", rebaseSrcset(el.getAttribute("srcset")));
      if (el.tagName === "A") {
        var raw = el.getAttribute("href") || "";
        if (raw && raw.charAt(0) !== "#" && el.getAttribute("href") !== "#dev-login") {
          el.setAttribute("target", "_blank");
          if (!el.getAttribute("rel")) el.setAttribute("rel", "noopener");
        }
      }
    });
    /* in-page anchors like ./#guides become plain #guides inside the mirror */
    node.querySelectorAll('a[href^="' + BASE + '/#"]').forEach(function (a) {
      a.setAttribute("href", a.getAttribute("href").slice((BASE + "/").length));
      a.removeAttribute("target");
    });
  }

  function banner() {
    var b = document.createElement("div");
    b.className = "ym-bridge-banner";
    b.setAttribute("role", "note");
    b.textContent = "YOUMAKE SITES BRIDGE \u2014 Live mirror of youmake.ai with Perchance AI & superFetch active";
    return b;
  }

  function wireModal() {
    var openBtn = document.getElementById("ym-verify-open");
    var modal = document.getElementById("ym-checker-modal");
    if (!openBtn || !modal || modal.dataset.ymBridgeWired) return;
    modal.dataset.ymBridgeWired = "1";
    var closeBtn = modal.querySelector(".ym-checker-close");
    function openModal() {
      modal.hidden = false;
      document.documentElement.classList.add("ym-checker-open");
      if (closeBtn) closeBtn.focus();
    }
    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      document.documentElement.classList.remove("ym-checker-open");
      openBtn.focus();
    }
    openBtn.addEventListener("click", openModal);
    modal.addEventListener("click", function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute("data-ym-checker-close")) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) closeModal();
    });
  }

  function loadChecker() {
    if (!document.getElementById("ym-checker-root")) return;
    if (document.querySelector('script[src*="assets/js/link-checker.js"]')) return;
    var s = document.createElement("script");
    s.src = BASE + "/assets/js/link-checker.js?v=" + CHECKER_VERSION;
    s.charset = "utf-8";
    s.defer = true;
    document.body.appendChild(s);
  }

  function startMedia() {
    /* lazy videos: load their source so posters/clips show without media.js */
    document.querySelectorAll("video.lazy-video[data-src]").forEach(function (v) {
      v.src = v.getAttribute("data-src");
      v.removeAttribute("data-src");
      v.muted = true;
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    });
    /* YouTube click-to-play facade (same behavior as media.js) */
    document.querySelectorAll("button.yt[data-yt]").forEach(function (b) {
      b.addEventListener("click", function () {
        var f = document.createElement("iframe");
        f.className = "yt-frame";
        f.title = "YouMake AI video on YouTube";
        f.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture";
        f.allowFullscreen = true;
        f.src = "https://www.youtube-nocookie.com/embed/" + b.getAttribute("data-yt") + "?autoplay=1";
        b.replaceWith(f);
      });
    });
  }

  function fail(msg) {
    var d = document.createElement("div");
    d.className = "ym-bridge-error";
    d.textContent = "YouMake Sites Bridge could not load the live site (" + msg + "). ";
    var a = document.createElement("a");
    a.href = BASE + "/";
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Open youmake.ai";
    d.appendChild(a);
    document.body.appendChild(d);
    try { console.error("YouMake Sites Bridge boot failed:", msg); } catch (e) {}
  }

  function mount(html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var frag = document.createDocumentFragment();
    frag.appendChild(banner());
    var count = 0;
    KEEP.forEach(function (sel) {
      var el = doc.body.querySelector(sel);
      if (!el) return;
      var copy = document.importNode(el, true);
      copy.querySelectorAll("script").forEach(function (s) { s.remove(); });
      rebaseTree(copy);
      frag.appendChild(copy);
      count++;
    });
    if (!doc.body.querySelector("main#main")) throw new Error("homepage layout not found");
    document.body.appendChild(frag);
    document.documentElement.classList.remove("ym-pool");
    wireModal();
    startMedia();
    loadChecker();
    return count;
  }

  function boot() {
    addStyles();
    fetch(BASE + "/?ymboot=" + Date.now(), { cache: "no-store", credentials: "omit" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(mount)
      .catch(function (e) { fail(e && e.message ? e.message : String(e)); });
  }

  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
