/* YouMake AI Blogger theme switcher. CC BY-SA 4.0, YouMake AI (youmake.si).
   Adds thin pill buttons to #ymai-theme-switcher. A click sets html[data-ymai-theme], lazy-loads
   /theme/<folder>/skin.css and remembers the choice in localStorage. Original clears it. No reload.
   Optional: data-target="#some-iframe" on the container previews the choice inside a same-origin iframe. */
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

  function valid(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id && id) return true; return false; }
  function saved() { try { var v = localStorage.getItem(KEY) || ""; return valid(v) ? v : ""; } catch (e) { return ""; } }
  function save(id) { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch (e) {} }

  function loadSkin(doc, id) {
    var lid = "ymai-skin-" + id;
    if (doc.getElementById(lid)) return;
    var l = doc.createElement("link");
    l.id = lid; l.rel = "stylesheet"; l.href = BASE + id + "/skin.css";
    (doc.head || doc.documentElement).appendChild(l);
  }
  function applyTo(doc, id) {
    if (!doc || !doc.documentElement) return;
    if (id) { loadSkin(doc, id); doc.documentElement.setAttribute("data-ymai-theme", id); }
    else doc.documentElement.removeAttribute("data-ymai-theme");
  }

  var mount = null, targetSel = null;
  function frameDoc() {
    if (!targetSel) return null;
    try { var f = document.querySelector(targetSel); return f && f.contentDocument; } catch (e) { return null; }
  }
  function apply(id) {
    if (targetSel) applyTo(frameDoc(), id); else applyTo(document, id);
    if (!mount) return;
    var bs = mount.getElementsByTagName("button");
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute("aria-pressed", String(bs[i].getAttribute("data-theme") === id));
  }

  // Early: apply the saved choice right away (before the buttons exist). Inside the page itself only.
  var current = saved();
  if (current) applyTo(document, current);

  function injectStyle() {
    if (document.getElementById("ymai-switcher-style")) return;
    var s = document.createElement("style");
    s.id = "ymai-switcher-style";
    s.textContent =
      "#ymai-theme-switcher{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;margin:10px 0 0}" +
      "#ymai-theme-switcher button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-block;padding:3px 12px;border:1px solid #a78bfa;border-radius:999px;background:#1b1230;color:#e9defe;font:600 12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;text-decoration:none}" +
      "#ymai-theme-switcher button:hover{background:#2c1f4d;color:#fff}" +
      "#ymai-theme-switcher button[aria-pressed=true]{background:#a78bfa;color:#120a24}" +
      "#ymai-theme-switcher button:focus-visible{outline:2px solid #fff;outline-offset:2px;box-shadow:0 0 0 4px #7c3aed}";
    (document.head || document.documentElement).appendChild(s);
  }

  function render() {
    mount = document.getElementById("ymai-theme-switcher");
    if (!mount) return;
    targetSel = mount.getAttribute("data-target");
    if (targetSel) { try { var fr = document.querySelector(targetSel); if (fr) fr.addEventListener("load", function () { apply(saved()); }); } catch (e) {} }
    injectStyle();
    mount.setAttribute("role", "group");
    mount.setAttribute("aria-label", "Preview theme");
    mount.textContent = "";
    THEMES.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("data-theme", t.id); b.textContent = t.label;
      b.addEventListener("click", function () { save(t.id); apply(t.id); });
      mount.appendChild(b);
    });
    apply(saved());
  }
  window.addEventListener("storage", function (e) { if (e.key === KEY) apply(saved()); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();
