/* Retro AIrcade core: sound, windows, menus, canvas helper, copy buttons. Games register on RA.games. */
(function () {
  "use strict";
  var RA = window.RA = { games: {}, wins: {}, order: [], z: 20 };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  RA.el = el;

  /* ---------- sound (WebAudio, generated, no files) ---------- */
  var audio = { ctx: null, muted: false };
  try { audio.muted = localStorage.getItem("ra-muted") === "1"; } catch (e) {}
  function actx() {
    if (!audio.ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { audio.ctx = new C(); } catch (e) { return null; }
    }
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    return audio.ctx;
  }
  function tone(c, f, d, type, vol, at, to) {
    var t = c.currentTime + (at || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + d + 0.02);
  }
  RA.sound = function (name, n) {
    if (audio.muted) return;
    var c = actx(); if (!c) return;
    switch (name) {
      case "click": tone(c, 900, 0.04, "square", 0.07); break;
      case "menu": tone(c, 600, 0.03, "square", 0.05); break;
      case "x": tone(c, 520, 0.09, "square", 0.1); tone(c, 390, 0.08, "square", 0.08, 0.05); break;
      case "o": tone(c, 700, 0.09, "triangle", 0.16); tone(c, 880, 0.08, "triangle", 0.12, 0.05); break;
      case "line": tone(c, 330, 0.05, "square", 0.09); tone(c, 440, 0.04, "square", 0.06, 0.03); break;
      case "box": tone(c, 660, 0.09, "triangle", 0.16); tone(c, 880, 0.09, "triangle", 0.16, 0.09); tone(c, 1320, 0.14, "triangle", 0.14, 0.18); break;
      case "dot": tone(c, 360 + (n || 0) * 38, 0.09, "square", 0.1); break;
      case "wrong": tone(c, 150, 0.16, "sawtooth", 0.12, 0, 90); break;
      case "win": [523, 659, 784, 1047].forEach(function (f, i) { tone(c, f, 0.14, "square", 0.1, i * 0.1); }); tone(c, 1047, 0.3, "triangle", 0.14, 0.42); break;
      case "lose": [392, 330, 262, 196].forEach(function (f, i) { tone(c, f, 0.16, "square", 0.09, i * 0.12); }); break;
      case "draw": tone(c, 440, 0.14, "triangle", 0.12); tone(c, 440, 0.2, "triangle", 0.1, 0.16); break;
      case "reveal": [392, 523, 659, 784, 988, 1175].forEach(function (f, i) { tone(c, f, 0.12, "square", 0.08, i * 0.07); }); tone(c, 1175, 0.4, "triangle", 0.14, 0.45); break;
    }
  };
  RA.isMuted = function () { return audio.muted; };
  RA.setMuted = function (m, quiet) {
    audio.muted = !!m;
    try { localStorage.setItem("ra-muted", m ? "1" : "0"); } catch (e) {}
    var b = document.querySelectorAll("[data-ra-sound]");
    for (var i = 0; i < b.length; i++) {
      b[i].textContent = audio.muted ? "Sound: Off" : "Sound: On";
      b[i].setAttribute("aria-pressed", audio.muted ? "true" : "false");
    }
    if (!m && !quiet) { var c = actx(); if (c) RA.sound("click"); }
  };

  /* ---------- canvas helper ---------- */
  RA.canvas = function (w, h, label) {
    var c = el("canvas", "ra-cvs");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    c.style.aspectRatio = w + " / " + h;
    c.tabIndex = 0;
    c.setAttribute("role", "application");
    c.setAttribute("aria-label", label);
    var g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    c.ra = { w: w, h: h, g: g };
    return c;
  };
  RA.pt = function (c, e) {
    var r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * c.ra.w / r.width, y: (e.clientY - r.top) * c.ra.h / r.height };
  };

  /* ---------- menus ---------- */
  function Menubar(getMenus, onAny) {
    var bar = el("div", "ra-menubar");
    bar.setAttribute("role", "menubar");
    var openIdx = -1, pop = null;
    function close(focusTop) {
      if (pop) { pop.remove(); pop = null; }
      var tops = bar.querySelectorAll("button.top");
      for (var i = 0; i < tops.length; i++) tops[i].setAttribute("aria-expanded", "false");
      var was = openIdx; openIdx = -1;
      if (focusTop && was >= 0 && tops[was]) tops[was].focus();
    }
    function open(i, focusFirst) {
      close(false);
      var menus = getMenus(); var m = menus[i]; if (!m) return;
      openIdx = i;
      var wrap = bar.children[i];
      wrap.firstChild.setAttribute("aria-expanded", "true");
      pop = el("div", "ra-pop"); pop.setAttribute("role", "menu");
      m.items.forEach(function (it) {
        if (it.sep) { pop.appendChild(el("hr")); return; }
        var b = el("button", null, it.label);
        b.type = "button";
        b.setAttribute("role", it.radio ? "menuitemradio" : (it.check ? "menuitemcheckbox" : "menuitem"));
        if (it.radio || it.check) b.setAttribute("aria-checked", it.checked ? "true" : "false");
        b.addEventListener("click", function (ev) {
          ev.stopPropagation(); close(false); RA.sound("menu"); it.action(); if (onAny) onAny();
        });
        pop.appendChild(b);
      });
      wrap.appendChild(pop);
      if (focusFirst) { var f = pop.querySelector("button"); if (f) f.focus(); }
    }
    function build() {
      bar.textContent = "";
      getMenus().forEach(function (m, i) {
        var w = el("div");
        var t = el("button", "top", m.label); t.type = "button";
        t.setAttribute("aria-haspopup", "true"); t.setAttribute("aria-expanded", "false");
        t.addEventListener("click", function () { if (openIdx === i) close(false); else open(i, false); });
        t.addEventListener("keydown", function (e) {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); open(i, true); }
          else if (e.key === "ArrowRight") { e.preventDefault(); var n = bar.querySelectorAll("button.top")[(i + 1) % getMenus().length]; n.focus(); if (openIdx >= 0) open((i + 1) % getMenus().length, true); }
          else if (e.key === "ArrowLeft") { e.preventDefault(); var L = getMenus().length, p = (i + L - 1) % L; bar.querySelectorAll("button.top")[p].focus(); if (openIdx >= 0) open(p, true); }
        });
        w.appendChild(t); bar.appendChild(w);
      });
    }
    bar.addEventListener("keydown", function (e) {
      if (!pop) return;
      var items = Array.prototype.slice.call(pop.querySelectorAll("button"));
      var k = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[(k + 1) % items.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); items[(k + items.length - 1) % items.length].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        var L = getMenus().length, d = e.key === "ArrowRight" ? 1 : -1, nx = (openIdx + d + L) % L;
        e.preventDefault(); bar.querySelectorAll("button.top")[nx].focus(); open(nx, true);
      }
    });
    document.addEventListener("pointerdown", function (e) { if (pop && !bar.contains(e.target)) close(false); });
    bar.addEventListener("focusout", function (e) { if (pop && e.relatedTarget && !bar.contains(e.relatedTarget)) close(false); });
    build();
    bar.refresh = build; bar.close = close;
    return bar;
  }

  /* ---------- windows ---------- */
  var desk = null;
  function wide() { return window.matchMedia("(min-width: 761px)").matches; }
  function activate(w) {
    for (var k in RA.wins) if (RA.wins[k]) RA.wins[k].win.classList.remove("is-active");
    w.win.classList.add("is-active");
    w.win.style.zIndex = ++RA.z;
  }
  function fitDesk() {
    if (!desk) return;
    if (!wide()) { desk.style.height = ""; return; }
    var m = 640, k;
    for (k in RA.wins) { var w = RA.wins[k].win; m = Math.max(m, w.offsetTop + w.offsetHeight + 16); }
    desk.style.height = m + "px";
  }
  window.addEventListener("resize", fitDesk);
  RA.open = function (id) {
    var def = RA.games[id]; if (!def) return null;
    desk = desk || document.getElementById("ra-wins");
    if (RA.wins[id]) { activate(RA.wins[id]); RA.wins[id].win.scrollIntoView({ block: "nearest", behavior: "smooth" }); RA.wins[id].focus(); return RA.wins[id]; }
    var win = el("section", "ra-win");
    win.setAttribute("role", "group"); win.setAttribute("aria-label", def.title + " window");
    win.dataset.game = id;
    var used = {}, slot = 0, k2;
    for (k2 in RA.wins) used[RA.wins[k2].slot] = true;
    while (used[slot]) slot++;
    var cols = Math.max(1, Math.floor((desk.clientWidth - 14) / 500));
    if (wide()) { win.style.left = (14 + (slot % cols) * 500) + "px"; win.style.top = (10 + Math.floor(slot / cols) * 640) + "px"; }
    var title = el("div", "ra-title");
    var close = el("button", "ra-ctl"); close.type = "button"; close.setAttribute("aria-label", "Close " + def.title);
    var tt = el("span", "t", def.title);
    title.appendChild(close); title.appendChild(tt);
    var client = el("div", "ra-client");
    var status = el("div", "ra-status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    var sl = el("span"), sr = el("span"); status.appendChild(sl); status.appendChild(sr);
    var menus = []; var bar = null;
    var inst = { win: win, client: client, slot: slot };
    var host = {
      win: win, client: client,
      setStatus: function (a, b) { sl.textContent = a == null ? "" : a; sr.textContent = b == null ? "" : b; },
      setMenus: function (m) { menus = m; if (bar) bar.refresh(); },
      sound: RA.sound,
      help: function (heading, html) { showDialog(win, heading, html, inst); },
      close: function () { closeWin(id); }
    };
    function soundItem() { return { label: "Sound on", check: true, checked: !RA.isMuted(), action: function () { RA.setMuted(!RA.isMuted()); } }; }
    host.soundItem = soundItem;
    bar = Menubar(function () { return menus; }, null);
    win.appendChild(title); win.appendChild(bar); win.appendChild(client); win.appendChild(status);
    desk.appendChild(win);
    var api = def.create(host) || {};
    inst.api = api; inst.focus = function () { if (api.focus) api.focus(); };
    RA.wins[id] = inst;
    fitDesk();
    activate(inst);
    close.addEventListener("click", function () { closeWin(id); });
    win.addEventListener("pointerdown", function () { activate(inst); });
    win.addEventListener("focusin", function () { if (!win.classList.contains("is-active")) activate(inst); });
    win.addEventListener("keydown", function (e) { if (e.key === "Escape") { var d = win.querySelector(".ra-dlg"); if (d) { d.querySelector("button").click(); } } });
    // drag by title bar (wide screens only)
    var drag = null;
    title.addEventListener("pointerdown", function (e) {
      if (e.target === close || !wide()) return;
      drag = { x: e.clientX - win.offsetLeft, y: e.clientY - win.offsetTop };
      title.setPointerCapture(e.pointerId);
    });
    title.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var maxL = desk.clientWidth - win.offsetWidth, maxT = Math.max(desk.clientHeight, win.offsetHeight + 40) - win.offsetHeight;
      win.style.left = Math.max(0, Math.min(maxL, e.clientX - drag.x)) + "px";
      win.style.top = Math.max(0, Math.min(maxT, e.clientY - drag.y)) + "px";
    });
    title.addEventListener("pointerup", function () { drag = null; fitDesk(); });
    title.addEventListener("pointercancel", function () { drag = null; });
    RA.sound("click");
    win.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (api.focus) api.focus();
    return inst;
  };
  function closeWin(id) {
    var w = RA.wins[id]; if (!w) return;
    if (w.api && w.api.destroy) w.api.destroy();
    w.win.remove(); delete RA.wins[id]; fitDesk();
    RA.sound("menu");
    var t = document.querySelector('.ra-tile[data-game="' + id + '"]'); if (t) t.focus();
  }
  function showDialog(win, heading, html, inst) {
    var old = win.querySelector(".ra-dlg"); if (old) old.remove();
    var d = el("div", "ra-dlg"); d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", heading);
    var t = el("div", "ra-title"); t.appendChild(el("span", "t", heading));
    var body = el("div", "body"); body.innerHTML = html;
    var row = el("div", "row"); var ok = el("button", "ra-btn", "OK"); ok.type = "button"; row.appendChild(ok);
    d.appendChild(t); d.appendChild(body); d.appendChild(row);
    win.appendChild(d); ok.focus();
    ok.addEventListener("click", function () { d.remove(); if (inst && inst.focus) inst.focus(); });
  }

  /* ---------- page wiring ---------- */
  document.addEventListener("click", function (e) {
    var tile = e.target.closest && e.target.closest(".ra-tile");
    if (tile) { RA.open(tile.getAttribute("data-game")); return; }
    var cp = e.target.closest && e.target.closest("[data-copy]");
    if (cp) {
      var pre = document.getElementById(cp.getAttribute("data-copy")); if (!pre) return;
      var text = pre.textContent;
      var done = function () { var o = cp.getAttribute("data-label") || cp.textContent; cp.setAttribute("data-label", o); cp.textContent = "Copied!"; RA.sound("click"); setTimeout(function () { cp.textContent = o; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
      else fallback(text, done);
    }
  });
  function fallback(text, done) {
    var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) {}
    ta.remove();
  }
  document.addEventListener("DOMContentLoaded", function () {
    RA.setMuted(audio.muted, true);
    var btn = document.querySelector("[data-ra-sound]");
    if (btn) btn.addEventListener("click", function () { RA.setMuted(!audio.muted); });
    var h = (location.hash || "").replace("#", "");
    if (RA.games[h]) RA.open(h);
  });
})();
