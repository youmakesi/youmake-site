/* YouMake AI Themes cinematic showcase (vanilla JS). CC BY-SA 4.0, YouMake AI (youmake.si).
   Intro: original mountain and sparkle arc drawn in SVG, then a slideshow of the theme previews. */
(function () {
  "use strict";
  var root = document.getElementById("ymai-showcase");
  if (!root) return;
  var stage = root.querySelector(".sc-stage");
  var slides = [].slice.call(root.querySelectorAll(".sc-slide"));
  var intro = root.querySelector(".sc-intro");
  var bar = root.querySelector(".sc-bar");
  var dotsBox = root.querySelector(".sc-dots");
  var btnPrev = root.querySelector("[data-sc=prev]");
  var btnNext = root.querySelector("[data-sc=next]");
  var btnPlay = root.querySelector("[data-sc=play]");
  var btnSkip = root.querySelector("[data-sc=skip]");
  var btnReplay = root.querySelector("[data-sc=replay]");
  var count = root.querySelector(".sc-count");
  var live = root.querySelector(".sc-live");
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var SLIDE_MS = 5200, INTRO_MS = 6200;
  var idx = 0, playing = true, timer = 0, introTimer = 0, visible = true, dots = [];
  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function buildIntro() {
    if (intro.querySelector("svg")) return;
    var sky = document.createElement("div"); sky.className = "sc-sky"; sky.setAttribute("aria-hidden", "true");
    intro.insertBefore(sky, intro.firstChild);
    var svg = el("svg", { "class": "sc-svg", viewBox: "0 0 800 450", preserveAspectRatio: "xMidYMax meet", "aria-hidden": "true", focusable: "false" });
    var defs = el("defs", {}, svg);
    var g1 = el("radialGradient", { id: "sc-g1", cx: "50%", cy: "50%", r: "50%" }, defs);
    el("stop", { offset: "0", "stop-color": "#fff6d0", "stop-opacity": ".95" }, g1);
    el("stop", { offset: ".35", "stop-color": "#c4b5fd", "stop-opacity": ".55" }, g1);
    el("stop", { offset: "1", "stop-color": "#7c3aed", "stop-opacity": "0" }, g1);
    var g2 = el("linearGradient", { id: "sc-g2", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#4b3a86" }, g2);
    el("stop", { offset: ".6", "stop-color": "#1d1245" }, g2);
    el("stop", { offset: "1", "stop-color": "#0a0618" }, g2);
    var g3 = el("linearGradient", { id: "sc-g3", x1: "0", y1: "0", x2: "1", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#0a0618", "stop-opacity": "0" }, g3);
    el("stop", { offset: ".5", "stop-color": "#8f7bd6", "stop-opacity": ".5" }, g3);
    el("stop", { offset: "1", "stop-color": "#0a0618", "stop-opacity": "0" }, g3);
    var g4 = el("linearGradient", { id: "sc-g4", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#fff" }, g4);
    el("stop", { offset: "1", "stop-color": "#c9bdf5" }, g4);

    // rays behind the peak
    var rays = el("g", { "class": "sc-rays" }, svg);
    for (var r = 0; r < 14; r++) {
      var a = (-90 + (r - 6.5) * 13) * Math.PI / 180, w = 0.05;
      var x1 = 410 + Math.cos(a - w) * 700, y1 = 160 + Math.sin(a - w) * 700;
      var x2 = 410 + Math.cos(a + w) * 700, y2 = 160 + Math.sin(a + w) * 700;
      el("path", { d: "M410 160L" + x1.toFixed(1) + " " + y1.toFixed(1) + "L" + x2.toFixed(1) + " " + y2.toFixed(1) + "Z", fill: "#c4b5fd", "fill-opacity": r % 2 ? ".07" : ".12" }, rays);
    }
    el("circle", { "class": "sc-glow", cx: 410, cy: 150, r: 170, fill: "url(#sc-g1)" }, svg);

    // sparkle arc: 15 four-point sparkles sweeping from left to right over the summit
    var N = 15, cx = 410, cy = 310, R = 205;
    var spark = "M0-10Q1.6-1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6-10 0Q-1.6-1.6 0-10Z";
    for (var i = 0; i < N; i++) {
      var t = i / (N - 1), ang = (200 - t * 220) * Math.PI / 180;
      var x = cx + R * 1.25 * Math.cos(ang), y = cy - R * Math.sin(ang);
      var s = 0.9 + 0.5 * Math.sin(t * Math.PI);
      var grp = el("g", { transform: "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") scale(" + s.toFixed(2) + ")" }, svg);
      var st = el("path", { "class": "sc-star", d: spark, fill: i % 3 === 1 ? "#ffe8a3" : "#f3ecff", style: "--i:" + i }, grp);
      st.style.setProperty("--i", String(i));
    }

    // mountain: left shoulder, summit, snow cap, shaded right face
    var peak = el("g", { "class": "sc-peak" }, svg);
    el("path", { d: "M-700 520L-700 440L-250 390L40 340L170 300L260 262L330 214L372 176L410 148L452 188L500 232L560 252L640 298L760 338L1000 392L1500 440L1500 520Z", fill: "url(#sc-g2)" }, peak);
    el("path", { d: "M410 148L452 188L500 232L470 250L440 232L430 270L410 244L392 290L372 252L350 262L330 214L372 176Z", fill: "#3b2d73" , "fill-opacity": ".55"}, peak);
    el("path", { d: "M410 148L452 188L428 182L418 204L402 184L386 206L372 176Z", fill: "url(#sc-g4)" }, peak);
    el("path", { d: "M410 148L452 188L500 232L560 252L640 298L760 338L1000 392L1500 440L1500 520L410 520Z", fill: "#0a0618", "fill-opacity": ".45" }, peak);
    el("path", { d: "M-700 520L-700 470L-120 430L200 400L520 420L900 410L1500 460L1500 520Z", fill: "#05030c" }, peak);
    var mist = el("g", { "class": "sc-mist" }, svg);
    el("ellipse", { cx: 240, cy: 405, rx: 330, ry: 26, fill: "url(#sc-g3)" }, mist);
    el("ellipse", { cx: 620, cy: 425, rx: 360, ry: 22, fill: "url(#sc-g3)" }, mist);
    intro.insertBefore(svg, intro.querySelector(".sc-title"));
  }

  function setPhase(p) { root.setAttribute("data-phase", p); }
  function clearTimers() { clearTimeout(timer); clearTimeout(introTimer); }

  function startIntro() {
    clearTimers();
    if (mq.matches) { showShow(); return; }
    buildIntro();
    playing = true; syncPlay();
    setPhase("show"); void root.offsetWidth; setPhase("intro");
    introTimer = setTimeout(showShow, INTRO_MS);
  }
  function showShow() {
    clearTimeout(introTimer);
    setPhase("show");
    go(0, true);
    if (mq.matches) { playing = false; syncPlay(); }
    schedule();
  }

  function go(n, silent) {
    n = (n + slides.length) % slides.length;
    slides.forEach(function (s, i) {
      var on = i === n;
      s.classList.toggle("is-active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
      var links = s.getElementsByTagName("a");
      for (var k = 0; k < links.length; k++) links[k].tabIndex = on ? 0 : -1;
    });
    if (n !== idx || silent) {
      // restart the push animation on the incoming slide
      var img = slides[n].querySelector("img");
      if (img) { img.style.animation = "none"; void img.offsetWidth; img.style.animation = ""; }
    }
    idx = n;
    dots.forEach(function (d, i) { if (i === n) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    if (count) count.textContent = (n + 1) + " / " + slides.length;
    if (live && !playing) live.textContent = slides[n].getAttribute("data-name") + ", " + (n + 1) + " of " + slides.length;
    var im = slides[n].querySelector("img"); var nx = slides[(n + 1) % slides.length].querySelector("img");
    if (nx && nx.getAttribute("loading") === "lazy") nx.removeAttribute("loading");
  }
  function schedule() {
    clearTimeout(timer);
    if (!playing || !visible || document.hidden || mq.matches || root.getAttribute("data-phase") !== "show") return;
    timer = setTimeout(function () { go(idx + 1); schedule(); }, SLIDE_MS);
  }
  function syncPlay() {
    if (!btnPlay) return;
    btnPlay.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
    btnPlay.setAttribute("aria-pressed", String(!playing));
    btnPlay.innerHTML = playing
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
    if (live) live.setAttribute("aria-live", playing ? "off" : "polite");
  }
  function manual(n) {
    if (root.getAttribute("data-phase") !== "show") showShow();
    go(n); schedule();
  }

  // build controls
  slides.forEach(function (s, i) {
    var d = document.createElement("button");
    d.type = "button"; d.className = "sc-dot";
    d.setAttribute("aria-label", "Show " + s.getAttribute("data-name"));
    d.addEventListener("click", function () { manual(i); });
    dotsBox.appendChild(d); dots.push(d);
  });
  btnPrev.addEventListener("click", function () { manual(idx - 1); });
  btnNext.addEventListener("click", function () { manual(idx + 1); });
  btnPlay.addEventListener("click", function () { playing = !playing; syncPlay(); if (playing) schedule(); else clearTimeout(timer); });
  btnSkip.addEventListener("click", function () { showShow(); });
  btnReplay.addEventListener("click", function () { startIntro(); });
  root.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { manual(idx - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { manual(idx + 1); e.preventDefault(); }
  });
  // swipe on phones
  var sx = null, sy = null;
  stage.addEventListener("touchstart", function (e) { var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (sx === null) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) manual(idx + (dx < 0 ? 1 : -1));
  }, { passive: true });
  // jump button: point at the card for the active slide
  [].forEach.call(root.querySelectorAll(".sc-go"), function (a) {
    a.addEventListener("click", function () { var h = a.getAttribute("href"); if (h && h.charAt(0) === "#") { try { history.replaceState(null, "", h); } catch (e) {} } });
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) schedule(); else clearTimeout(timer); }, { threshold: 0.2 }).observe(root);
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) clearTimeout(timer); else schedule(); });
  if (mq.addEventListener) mq.addEventListener("change", function () { if (mq.matches) showShow(); });

  bar.hidden = false; btnSkip.hidden = false;
  syncPlay(); go(0, true);
  startIntro();
})();
