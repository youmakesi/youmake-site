/* Connect the Dots: canvas module for Retro AIrcade. Four original pictures. */
(function () {
  "use strict";
  var RA = window.RA;
  function starPts() {
    var p = [], i;
    for (i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 === 0 ? 44 : 18;
      p.push([Math.round(50 + r * Math.cos(a)), Math.round(54 + r * Math.sin(a))]);
    }
    return p;
  }
  var PICS = [
    { id: "star", name: "Star", color: "#ffd800", pts: starPts(), msg: "A shiny star!" },
    { id: "house", name: "House", color: "#d2603c", pts: [[22,88],[22,50],[10,50],[50,14],[68,30],[68,16],[80,16],[80,41],[90,50],[78,50],[78,88]], msg: "A cozy house!" },
    { id: "rocket", name: "Rocket", color: "#d8d8e8", pts: [[50,8],[64,28],[64,70],[80,88],[64,84],[36,84],[20,88],[36,70],[36,28]], msg: "A rocket, ready to blast off!" },
    { id: "cat", name: "Cat", color: "#f0a030", pts: [[22,46],[22,12],[40,28],[60,28],[78,12],[78,46],[84,68],[66,86],[34,86],[16,68]], msg: "A kitty cat!" }
  ];
  RA.pics = PICS;
  var W = 420, SC = 3.6, OX = 30, OY = 30;
  function T(p) { return { x: OX + p[0] * SC, y: OY + p[1] * SC }; }
  function dec(g, id) {
    function P(x, y) { var t = T([x, y]); return t; }
    function rect(x1, y1, x2, y2, col) { var a = P(x1, y1), b = P(x2, y2); g.fillStyle = col; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); }
    function circ(x, y, r, col) { var a = P(x, y); g.fillStyle = col; g.beginPath(); g.arc(a.x, a.y, r * SC, 0, Math.PI * 2); g.fill(); }
    function ln(x1, y1, x2, y2, col, w) { var a = P(x1, y1), b = P(x2, y2); g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    function tri(a, b, c, col) { var A = P(a[0], a[1]), B = P(b[0], b[1]), C = P(c[0], c[1]); g.fillStyle = col; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.closePath(); g.fill(); }
    if (id === "star") {
      circ(43, 50, 3, "#000"); circ(57, 50, 3, "#000");
      g.strokeStyle = "#000"; g.lineWidth = 4; g.lineCap = "round"; var m = P(50, 58); g.beginPath(); g.arc(m.x, m.y - 4, 9, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
      circ(38, 58, 3, "#ff8080"); circ(62, 58, 3, "#ff8080");
    } else if (id === "house") {
      tri([8,52],[50,12],[92,52],"#8a2e2e");
      rect(22, 50, 78, 88, "#d2603c");
      rect(44, 62, 58, 88, "#6a3a12"); circ(55, 76, 1.2, "#ffd800");
      rect(28, 58, 40, 70, "#80d8ff"); ln(34, 58, 34, 70, "#000", 2); ln(28, 64, 40, 64, "#000", 2);
      rect(64, 58, 74, 70, "#80d8ff"); ln(69, 58, 69, 70, "#000", 2); ln(64, 64, 74, 64, "#000", 2);
      rect(68, 16, 80, 41, "#8a2e2e");
    } else if (id === "rocket") {
      tri([50,8],[64,28],[36,28],"#d02020");
      circ(50, 48, 8, "#4060d0"); circ(48, 46, 3, "#a0c0ff");
            rect(36, 66, 64, 70, "#d02020");
    } else if (id === "cat") {
      tri([26,38],[26,20],[38,30],"#f0a0b8"); tri([74,38],[74,20],[62,30],"#f0a0b8");
      circ(38, 52, 6, "#fff"); circ(62, 52, 6, "#fff"); circ(38, 53, 3, "#000"); circ(62, 53, 3, "#000");
      tri([46,64],[54,64],[50,69],"#f06088");
      ln(50, 69, 50, 74, "#000", 2.5); ln(50, 74, 44, 77, "#000", 2.5); ln(50, 74, 56, 77, "#000", 2.5);
      ln(30, 66, 8, 62, "#000", 2.5); ln(30, 70, 8, 72, "#000", 2.5); ln(70, 66, 92, 62, "#000", 2.5); ln(70, 70, 92, 72, "#000", 2.5);
      ln(44, 30, 46, 38, "#b06010", 3); ln(50, 29, 50, 38, "#b06010", 3); ln(56, 30, 54, 38, "#b06010", 3);
    }
  }
  RA.games.connect = {
    title: "Connect the Dots",
    create: function (h) {
      var Q = { pi: 0, idx: 0, done: false, doneT: 0, cur: 0, hints: true, wrongT: 0, raf: 0, hoverDot: -1, flashT: 0 };
      var cv = RA.canvas(W, W, "Connect the Dots picture. Arrow keys move between dots, Enter or Space joins the highlighted dot, N or Enter after finishing goes to the next picture.");
      h.client.appendChild(cv);
      var g = cv.ra.g;
      function pic() { return PICS[Q.pi]; }
      function centroid() { var p = pic().pts, x = 0, y = 0; p.forEach(function (q) { x += q[0]; y += q[1]; }); return [x / p.length, y / p.length]; }
      function poly(close) {
        var p = pic().pts; g.beginPath();
        for (var i = 0; i < p.length; i++) { var t = T(p[i]); if (i) g.lineTo(t.x, t.y); else g.moveTo(t.x, t.y); }
        if (close) g.closePath();
      }
      function draw() {
        var now = performance.now(), p = pic().pts, i;
        g.fillStyle = "#fff"; g.fillRect(0, 0, W, W);
        g.fillStyle = "#d8d8e8";
        for (var gx = 12; gx < W; gx += 24) for (var gy = 12; gy < W; gy += 24) g.fillRect(gx, gy, 2, 2);
        var a = Q.done ? Math.min(1, (now - Q.doneT) / 800) : 0;
        if (Q.done) {
          g.save(); poly(true); g.clip();
          g.globalAlpha = a; g.fillStyle = pic().color; g.fillRect(0, 0, W, W);
          dec(g, pic().id);
          g.restore(); g.globalAlpha = 1;
          if (pic().id === "rocket") {
            var f1 = T([36, 84]), f2 = T([64, 84]), f3 = T([50, 100]), f4 = T([42, 84]), f5 = T([58, 84]), f6 = T([50, 94]);
            g.globalAlpha = a; g.fillStyle = "#ff9000"; g.beginPath(); g.moveTo(f1.x, f1.y); g.lineTo(f2.x, f2.y); g.lineTo(f3.x, f3.y); g.closePath(); g.fill();
            g.fillStyle = "#ffe000"; g.beginPath(); g.moveTo(f4.x, f4.y); g.lineTo(f5.x, f5.y); g.lineTo(f6.x, f6.y); g.closePath(); g.fill(); g.globalAlpha = 1;
          }
        }
        if (Q.idx > 1 || Q.done) {
          g.strokeStyle = "#000080"; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
          var upto = Q.done ? p.length : Q.idx;
          for (i = 0; i < upto; i++) { var t = T(p[i]); if (i) g.lineTo(t.x, t.y); else g.moveTo(t.x, t.y); }
          if (Q.done) g.closePath();
          g.stroke();
        }
        var c = centroid();
        for (i = 0; i < p.length; i++) {
          var tt = T(p[i]), on = i < Q.idx, isNext = i === Q.idx && !Q.done;
          if (isNext && Q.hints) {
            var pr = 14 + 3 * Math.sin(now / 160);
            g.strokeStyle = "#c00000"; g.lineWidth = 3; g.beginPath(); g.arc(tt.x, tt.y, pr, 0, Math.PI * 2); g.stroke();
          }
          g.fillStyle = Q.done ? "#000080" : (on ? "#000080" : "#000"); g.beginPath(); g.arc(tt.x, tt.y, on || Q.done ? 6 : 5, 0, Math.PI * 2); g.fill();
          if (!Q.done) {
            var dx = p[i][0] - c[0], dy = p[i][1] - c[1], L = Math.hypot(dx, dy) || 1;
            var lx = tt.x + dx / L * 17, ly = tt.y + dy / L * 17;
            g.font = "bold 16px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.lineWidth = 4; g.strokeStyle = "#fff"; g.strokeText(String(i + 1), lx, ly);
            g.fillStyle = isNext ? "#c00000" : "#000"; g.fillText(String(i + 1), lx, ly);
          }
        }
        if (!Q.done && document.activeElement === cv) {
          var ct = T(p[Q.cur]); g.strokeStyle = "#000"; g.lineWidth = 2; g.setLineDash([3, 3]); g.strokeRect(ct.x - 13, ct.y - 13, 26, 26); g.setLineDash([]);
        }
        if (Q.done) {
          g.font = "bold 22px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
          g.lineWidth = 5; g.strokeStyle = "#fff"; g.strokeText(pic().msg, W / 2, 28); g.fillStyle = "#000080"; g.fillText(pic().msg, W / 2, 28);
          g.font = "bold 15px Arial, sans-serif"; g.strokeText("Click or press N for the next picture", W / 2, W - 12); g.fillStyle = "#000"; g.fillText("Click or press N for the next picture", W / 2, W - 12);
          if (a >= 1) for (i = 0; i < 6; i++) {
            var ph = now / 400 + i * 1.7, sx = 60 + ((i * 67) % 300), sy = 70 + ((i * 53) % 280), s = 4 + 3 * Math.sin(ph);
            if (s > 3) { g.fillStyle = "#fff"; g.fillRect(sx - 1, sy - s, 2, s * 2); g.fillRect(sx - s, sy - 1, s * 2, 2); g.fillStyle = "#ffd800"; g.fillRect(sx - 1, sy - 1, 2, 2); }
          }
        }
        if (now - Q.wrongT < 350) { g.strokeStyle = "#c00000"; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, W - 6); }
        cv.dataset.picture = pic().id; cv.dataset.next = Q.done ? "0" : String(Q.idx + 1); cv.dataset.done = Q.done ? "1" : "0"; cv.dataset.count = pic().pts.length;
      }
      function loop() { draw(); Q.raf = requestAnimationFrame(loop); }
      function start() { if (!Q.raf) Q.raf = requestAnimationFrame(loop); }
      function say() {
        if (Q.done) h.setStatus(pic().msg, "All " + pic().pts.length + " dots joined");
        else h.setStatus("Find dot number " + (Q.idx + 1), pic().name + ", " + Q.idx + " of " + pic().pts.length);
      }
      function pick(i) {
        if (Q.done) return;
        if (i === Q.idx) {
          Q.idx++; RA.sound("dot", i);
          if (Q.idx === pic().pts.length) { Q.done = true; Q.doneT = performance.now(); setTimeout(function () { RA.sound("reveal"); }, 120); }
          say();
        } else if (i > Q.idx) { Q.wrongT = performance.now(); RA.sound("wrong"); h.setStatus("Not yet! Look for number " + (Q.idx + 1), ""); }
      }
      function hit(p) {
        var pts = pic().pts, best = -1, bd = 24;
        for (var i = 0; i < pts.length; i++) { var t = T(pts[i]), d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; best = i; } }
        return best;
      }
      function load(i) { Q.pi = (i + PICS.length) % PICS.length; Q.idx = 0; Q.done = false; Q.cur = 0; say(); menus(); RA.sound("click"); }
      function menus() {
        h.setMenus([
          { label: "Game", items: [
            { label: "Start over", action: function () { load(Q.pi); } },
            { label: "Next picture", action: function () { load(Q.pi + 1); } },
            { sep: true }, { label: "Close", action: function () { h.close(); } } ] },
          { label: "Pictures", items: PICS.map(function (p, i) { return { label: p.name, radio: true, checked: Q.pi === i, action: function () { load(i); } }; }) },
          { label: "Options", items: [
            { label: "Show helper ring", check: true, checked: Q.hints, action: function () { Q.hints = !Q.hints; menus(); } },
            { sep: true }, h.soundItem() ] },
          { label: "Help", items: [
            { label: "How to play", action: function () { h.help("How to play Connect the Dots", "<p>Join the dots in number order, starting at 1. The last dot links back to dot 1 on its own. When every dot is joined, the picture colors itself in.</p><p><b>Mouse or touch:</b> tap the next number.<br><b>Keyboard:</b> arrow keys move between dots, Enter or Space joins the dot you are on. N goes to the next picture.</p><p>Stuck? The red ring shows the next dot. You can turn the ring off in Options.</p>"); } },
            { label: "About", action: function () { h.help("About", "<p>Four pictures to connect: a star, a house, a rocket and a cat. Retro AIrcade by YouMake AI.</p>"); } } ] }
        ]);
      }
      cv.addEventListener("pointerdown", function (e) {
        cv.focus({ preventScroll: true });
        if (Q.done) { if (performance.now() - Q.doneT > 900) load(Q.pi + 1); return; }
        var i = hit(RA.pt(cv, e)); if (i >= 0) { Q.cur = i; pick(i); }
      });
      cv.addEventListener("keydown", function (e) {
        var k = e.key, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (dir && !Q.done) {
          e.preventDefault();
          var pts = pic().pts, c = T(pts[Q.cur]), best = -1, bs = 1e9;
          for (var i = 0; i < pts.length; i++) {
            if (i === Q.cur) continue;
            var t = T(pts[i]), dx = t.x - c.x, dy = t.y - c.y, along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1] - dy * dir[0]);
            if (along <= 2) continue;
            var sc = along + across * 1.6;
            if (sc < bs) { bs = sc; best = i; }
          }
          if (best >= 0) { Q.cur = best; RA.sound("click"); }
        } else if (k === "Enter" || k === " ") { e.preventDefault(); if (Q.done) { if (performance.now() - Q.doneT > 900) load(Q.pi + 1); } else pick(Q.cur); }
        else if (k === "n" || k === "N") load(Q.pi + 1);
        else if (/^[1-9]$/.test(k) && !Q.done) { Q.cur = Math.min(+k - 1, pic().pts.length - 1); RA.sound("click"); }
      });
      menus(); say(); draw(); start();
      return { focus: function () { cv.focus({ preventScroll: true }); }, destroy: function () { cancelAnimationFrame(Q.raf); Q.raf = 0; } };
    }
  };
})();
