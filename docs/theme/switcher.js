/* YouMake AI Blogger theme switcher. CC BY-SA 4.0, YouMake AI (youmake.si).
   Adds thin pill buttons to #ymai-theme-switcher. A click sets html[data-ymai-theme], lazy-loads
   /theme/<folder>/skin.css and remembers the choice in localStorage. Original is stored as "original". No reload.
   On ymai-app.blogspot.com a visitor with no saved choice gets Retro PC.
   A "Refresh list" button sits on the same row, right-justified. It loads a fresh copy of this script with a
   cache-busting ?v= (this file is cached for 4 hours) so new themes show up right away.
   Optional: data-target="#some-iframe" on the container previews the choice inside a same-origin iframe
   (and leaves the page that holds the switcher alone). */
(function () {
  "use strict";
  var KEY = "ymai-theme";
  var THEMES = [
    { id: "", label: "Original" },
    { id: "parrot", label: "Parrot" },
    { id: "sinfinite", label: "Sinfinite" },
    { id: "retro-pc", label: "Retro PC" },
    { id: "italian", label: "Italian" },
    { id: "cockpit", label: "Cockpit" }
  ];
  var script = document.currentScript;
  var BASE = "https://youmake.ai/theme/";
  try { if (script && script.src) BASE = script.src.replace(/[^\/]*(\?.*)?$/, ""); } catch (e) {}
  if (!/^https?:/.test(BASE)) BASE = "https://youmake.ai/theme/";

  // A newer copy loaded by "Refresh list" takes over from the running one.
  var prev = window.__ymaiSwitcher;
  if (prev && typeof prev.destroy === "function") { try { prev.destroy(); } catch (e) {} }
  var BUST = window.__ymaiSwitcherBust || "";
  var NOTE = window.__ymaiSwitcherNote;
  try { delete window.__ymaiSwitcherBust; delete window.__ymaiSwitcherNote; } catch (e) { window.__ymaiSwitcherBust = ""; window.__ymaiSwitcherNote = undefined; }

  // ymai-app.blogspot.com shows Retro PC when the visitor has not picked a theme. Elsewhere (the theme gallery) the
  // default stays Original. Picking Original stores "original" so that choice is kept over the default.
  var FALLBACK = "";
  try { if (/(^|\.)(ymai-app\.blogspot\.com|blogs\.youmake\.ai)$/i.test(location.hostname)) FALLBACK = "retro-pc"; } catch (e) {}
  function valid(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id && id) return true; return false; }
  function saved() {
    var v = null;
    try { v = localStorage.getItem(KEY); } catch (e) { v = null; }
    if (v === "original") return "";
    return valid(v) ? v : FALLBACK;
  }
  function save(id) { try { localStorage.setItem(KEY, id || "original"); } catch (e) {} }

  function loadSkin(doc, id) {
    var lid = "ymai-skin-" + id, old = doc.getElementById(lid);
    if (old && (!BUST || old.getAttribute("data-v") === BUST)) return;
    var l = doc.createElement("link");
    l.rel = "stylesheet"; l.href = BASE + id + "/skin.css" + (BUST ? "?v=" + BUST : ""); l.setAttribute("data-v", BUST);
    if (old) l.onload = function () { if (old.parentNode) old.parentNode.removeChild(old); l.id = lid; }; else l.id = lid;
    (doc.head || doc.documentElement).appendChild(l);
  }
  function applyTo(doc, id) {
    if (!doc || !doc.documentElement) return;
    if (id) { loadSkin(doc, id); doc.documentElement.setAttribute("data-ymai-theme", id); }
    else doc.documentElement.removeAttribute("data-ymai-theme");
  }

  var mount = null, targetSel = null, frameEl = null, busy = false, timers = [];
  function frameDoc() {
    if (!targetSel) return null;
    try { var f = document.querySelector(targetSel); return f && f.contentDocument; } catch (e) { return null; }
  }
  function apply(id) {
    if (targetSel) applyTo(frameDoc(), id); else applyTo(document, id);
    if (!mount) return;
    var bs = mount.getElementsByTagName("button");
    for (var i = 0; i < bs.length; i++) if (bs[i].hasAttribute("data-theme")) bs[i].setAttribute("aria-pressed", String(bs[i].getAttribute("data-theme") === id));
  }

  // Early: apply the saved choice right away (before the buttons exist) to the page itself.
  // A switcher that previews inside an iframe (data-target) never restyles the page around it.
  var current = saved();
  var early = document.getElementById("ymai-theme-switcher");
  if (current && !(early && early.getAttribute("data-target"))) applyTo(document, current);

  function injectStyle() {
    if (document.getElementById("ymai-switcher-style")) document.getElementById("ymai-switcher-style").remove();
    var s = document.createElement("style");
    s.id = "ymai-switcher-style";
    s.textContent =
      "#ymai-theme-switcher{display:flex;flex-wrap:wrap;gap:6px 10px;justify-content:flex-start;align-items:center;margin:10px 0 0;text-align:left}" +
      "#ymai-theme-switcher .ymai-pills{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-start;flex:0 1 auto;min-width:0}" +
      "#ymai-theme-switcher button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-block;padding:3px 12px;border:1px solid #a78bfa;border-radius:999px;background:#1b1230;color:#e9defe;font:600 12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;text-decoration:none}" +
      "#ymai-theme-switcher button:hover{background:#2c1f4d;color:#fff}" +
      "#ymai-theme-switcher button[aria-pressed=true]{background:#a78bfa;color:#120a24}" +
      "#ymai-theme-switcher button:focus-visible{outline:2px solid #fff;outline-offset:2px;box-shadow:0 0 0 4px #7c3aed}" +
      "#ymai-theme-switcher button.ymai-refresh{display:inline-flex;align-items:center;gap:5px;margin-left:auto;flex:none;border-style:dashed;white-space:nowrap}" +
      "#ymai-theme-switcher .ymai-refresh svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex:none}" +
      "#ymai-theme-switcher .ymai-refresh[aria-busy=true]{cursor:progress;opacity:.85}" +
      "#ymai-theme-switcher .ymai-refresh[aria-busy=true] svg{animation:ymai-spin .8s linear infinite}" +
      "#ymai-theme-switcher .ymai-status{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
      "@keyframes ymai-spin{to{transform:rotate(360deg)}}" +
      "@media (prefers-reduced-motion:reduce){#ymai-theme-switcher .ymai-refresh[aria-busy=true] svg{animation:none}}";
    (document.head || document.documentElement).appendChild(s);
  }

  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
  var refBtn = null, refLabel = null, status = null;
  function setLabel(t) { if (refLabel) refLabel.textContent = t; }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function refresh() {
    if (busy) return;
    busy = true;
    if (refBtn) refBtn.setAttribute("aria-busy", "true");
    setLabel("Refreshing");
    var ts = String(Date.now());
    window.__ymaiSwitcherBust = ts;
    window.__ymaiSwitcherNote = THEMES.length - 1;
    var s = document.createElement("script");
    s.src = BASE + "switcher.js?v=" + ts;
    s.async = true;
    function fail() {
      if (s.parentNode) s.parentNode.removeChild(s);
      window.__ymaiSwitcherBust = ""; window.__ymaiSwitcherNote = undefined;
      busy = false;
      if (refBtn) refBtn.removeAttribute("aria-busy");
      setLabel("Try again");
      if (status) status.textContent = "Could not refresh the theme list.";
      later(function () { setLabel("Refresh list"); }, 2500);
    }
    s.onerror = fail;
    // If the fresh copy loaded, it replaced this instance (destroy() ran) and drew its own buttons.
    later(function () { if (busy && window.__ymaiSwitcher === api) fail(); }, 12000);
    (document.head || document.documentElement).appendChild(s);
  }

  function render() {
    mount = document.getElementById("ymai-theme-switcher");
    if (!mount) return;
    targetSel = mount.getAttribute("data-target");
    if (targetSel) {
      try { frameEl = document.querySelector(targetSel); if (frameEl) frameEl.addEventListener("load", onFrameLoad); } catch (e) {}
    }
    injectStyle();
    mount.setAttribute("role", "group");
    mount.setAttribute("aria-label", "Preview theme");
    mount.textContent = "";
    var pills = document.createElement("span");
    pills.className = "ymai-pills";
    THEMES.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("data-theme", t.id); b.textContent = t.label;
      b.addEventListener("click", function () { save(t.id); apply(t.id); });
      pills.appendChild(b);
    });
    mount.appendChild(pills);
    refBtn = document.createElement("button");
    refBtn.type = "button"; refBtn.className = "ymai-refresh";
    refBtn.setAttribute("aria-label", "Refresh the theme list");
    refBtn.innerHTML = ICON + "<span></span>";
    refLabel = refBtn.lastChild;
    refLabel.textContent = "Refresh list";
    refBtn.addEventListener("click", refresh);
    mount.appendChild(refBtn);
    status = document.createElement("span");
    status.className = "ymai-status"; status.setAttribute("role", "status");
    mount.appendChild(status);
    apply(saved());
    if (typeof NOTE === "number") {
      var added = THEMES.length - 1 - NOTE;
      var msg = added > 0 ? added + " new" : "Up to date";
      setLabel(msg);
      status.textContent = added > 0 ? "Theme list refreshed, " + added + " new." : "Theme list refreshed, no new themes.";
      later(function () { setLabel("Refresh list"); }, 2500);
    }
  }
  function onFrameLoad() { apply(saved()); }
  function onStorage(e) { if (e.key === KEY) apply(saved()); }
  window.addEventListener("storage", onStorage);

  var api = {
    version: 2,
    destroy: function () {
      window.removeEventListener("storage", onStorage);
      if (frameEl) { try { frameEl.removeEventListener("load", onFrameLoad); } catch (e) {} }
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      busy = false;
    }
  };
  window.__ymaiSwitcher = api;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();
