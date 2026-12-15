/* Dots and Boxes: canvas module for Retro AIrcade. */
(function () {
  "use strict";
  var RA = window.RA;
  var COL = ["#c00000", "#0000c0"], FILL = ["#ffc8c8", "#c8c8ff"];

  function newState(n) {
    var s = { n: n, h: [], v: [], own: [] , turn: 0, sc: [0, 0], left: n * n };
    var r, c;
    for (r = 0; r <= n; r++) { s.h.push([]); for (c = 0; c < n; c++) s.h[r].push(-1); }
    for (r = 0; r < n; r++) { s.v.push([]); for (c = 0; c <= n; c++) s.v[r].push(-1); }
    for (r = 0; r < n; r++) { s.own.push([]); for (c = 0; c < n; c++) s.own[r].push(-1); }
    return s;
  }
  function sides(s, r, c) {
    return (s.h[r][c] >= 0 ? 1 : 0) + (s.h[r + 1][c] >= 0 ? 1 : 0) + (s.v[r][c] >= 0 ? 1 : 0) + (s.v[r][c + 1] >= 0 ? 1 : 0);
  }
  function adj(s, e) {
    var n = s.n, out = [];
    if (e.t === "h") { if (e.r > 0) out.push([e.r - 1, e.c]); if (e.r < n) out.push([e.r, e.c]); }
    else { if (e.c > 0) out.push([e.r, e.c - 1]); if (e.c < n) out.push([e.r, e.c]); }
    return out;
  }
  function drawn(s, e) { return (e.t === "h" ? s.h[e.r][e.c] : s.v[e.r][e.c]) >= 0; }
  function edges(s) {
    var out = [], n = s.n, r, c;
    for (r = 0; r <= n; r++) for (c = 0; c < n; c++) out.push({ t: "h", r: r, c: c });
    for (r = 0; r < n; r++) for (c = 0; c <= n; c++) out.push({ t: "v", r: r, c: c });
    return out;
  }
  /* Draw an edge for the current player. Returns number of boxes completed. Switches turn when none. */
  function play(s, e) {
    if (drawn(s, e)) return -1;
    if (e.t === "h") s.h[e.r][e.c] = s.turn; else s.v[e.r][e.c] = s.turn;
    var got = 0, a = adj(s, e);
    for (var i = 0; i < a.length; i++) {
      var r = a[i][0], c = a[i][1];
      if (s.own[r][c] < 0 && sides(s, r, c) === 4) { s.own[r][c] = s.turn; s.sc[s.turn]++; s.left--; got++; }
    }
    if (!got) s.turn = 1 - s.turn;
    return got;
  }
  function clone(s) { return JSON.parse(JSON.stringify(s)); }
  function completes(s, e) { var a = adj(s, e); for (var i = 0; i < a.length; i++) if (s.own[a[i][0]][a[i][1]] < 0 && sides(s, a[i][0], a[i][1]) === 3) return true; return false; }
  function gives(s, e) { var a = adj(s, e); for (var i = 0; i < a.length; i++) if (s.own[a[i][0]][a[i][1]] < 0 && sides(s, a[i][0], a[i][1]) === 2) return true; return false; }
  function chainCost(s, e) {
    var t = clone(s), me = t.turn;
    play(t, e);
    var cost = 0, guard = 0;
    while (guard++ < 200) {
      var found = null, all = edges(t);
      for (var i = 0; i < all.length; i++) if (!drawn(t, all[i]) && completes(t, all[i])) { found = all[i]; break; }
      if (!found) break;
      cost += play(t, found);
    }
    return cost;
  }
  function pick(s, level) {
    var all = edges(s).filter(function (e) { return !drawn(s, e); }), i;
    var take = all.filter(function (e) { return completes(s, e); });
    if (take.length && (level === "hard" || Math.random() < 0.55)) return take[Math.floor(Math.random() * take.length)];
    if (level === "easy") return all[Math.floor(Math.random() * all.length)];
    var safe = all.filter(function (e) { return !gives(s, e); });
    if (safe.length) return safe[Math.floor(Math.random() * safe.length)];
    var best = 1e9, bm = [];
    for (i = 0; i < all.length; i++) { var c = chainCost(s, all[i]); if (c < best) { best = c; bm = [all[i]]; } else if (c === best) bm.push(all[i]); }
    return bm[Math.floor(Math.random() * bm.length)];
  }
  RA.dots = { newState: newState, play: play, pick: pick };

  RA.games.dots = {
    title: "Dots and Boxes",
    create: function (h) {
      var Z = { mode: "easy", n: 4, s: null, over: false, hover: null, cur: { r: 0, c: 0 }, armed: false, timer: 0, raf: 0, flash: {}, busy: false };
      var cv = RA.canvas(420, 420, "Dots and Boxes board. Arrow keys move between dots. Hold Shift with an arrow key, or press Space and then an arrow key, to draw a line. N starts a new game.");
      var sc = RA.el("div", "ra-score"), s1 = RA.el("span"), s2 = RA.el("span");
      sc.appendChild(s1); sc.appendChild(s2);
      h.client.appendChild(sc); h.client.appendChild(cv);
      var g = cv.ra.g, M = 46;
      function step() { return (420 - 2 * M) / Z.n; }
      function px(c) { return Math.round(M + c * step()); }
      function names() { return Z.mode === "2p" ? ["Player 1", "Player 2"] : ["You", "Computer"]; }
      function humanTurn() { return Z.mode === "2p" || Z.s.turn === 0; }
      function nearest(p) {
        var best = null, bd = step() * 0.42, all = edges(Z.s);
        for (var i = 0; i < all.length; i++) {
          var e = all[i]; if (drawn(Z.s, e)) continue;
          var x1, y1, x2, y2;
          if (e.t === "h") { x1 = px(e.c); x2 = px(e.c + 1); y1 = y2 = px(e.r); } else { y1 = px(e.r); y2 = px(e.r + 1); x1 = x2 = px(e.c); }
          var dx = x2 - x1, dy = y2 - y1, t = ((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy);
          t = Math.max(0.12, Math.min(0.88, t));
          var d = Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy));
          if (d < bd) { bd = d; best = e; }
        }
        return best;
      }
      function line(e, color, w) {
        g.strokeStyle = color; g.lineWidth = w; g.lineCap = "square"; g.beginPath();
        if (e.t === "h") { g.moveTo(px(e.c) + 5, px(e.r)); g.lineTo(px(e.c + 1) - 5, px(e.r)); } else { g.moveTo(px(e.c), px(e.r) + 5); g.lineTo(px(e.c), px(e.r + 1) - 5); }
        g.stroke();
      }
      function draw() {
        var s = Z.s, n = Z.n, r, c, now = performance.now();
        g.fillStyle = "#fff"; g.fillRect(0, 0, 420, 420);
        for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
          var o = s.own[r][c];
          if (o >= 0) {
            var f = Z.flash[r + "," + c]; var k = f ? Math.min(1, (now - f) / 220) : 1;
            g.fillStyle = FILL[o]; g.fillRect(px(c) + 4, px(r) + 4, step() - 8, step() - 8);
            g.fillStyle = COL[o]; g.font = "bold " + Math.round(step() * 0.4 * (0.5 + 0.5 * k)) + "px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText(Z.mode === "2p" ? String(o + 1) : (o === 0 ? "Y" : "C"), px(c) + step() / 2, px(r) + step() / 2 + 1);
          }
        }
        var all = edges(s), cnt = 0;
        for (var i = 0; i < all.length; i++) {
          var e = all[i], who = e.t === "h" ? s.h[e.r][e.c] : s.v[e.r][e.c];
          if (who >= 0) { cnt++; line(e, COL[who], 7); }
          else { g.setLineDash([2, 6]); line(e, "#c0c0c0", 2); g.setLineDash([]); }
        }
        if (Z.hover && !Z.over && humanTurn() && !drawn(s, Z.hover)) line(Z.hover, COL[s.turn], 7);
        g.fillStyle = "#000";
        for (r = 0; r <= n; r++) for (c = 0; c <= n; c++) g.fillRect(px(c) - 5, px(r) - 5, 10, 10);
        if (document.activeElement === cv && !Z.over) {
          g.strokeStyle = "#000"; g.lineWidth = 2; g.setLineDash([3, 3]);
          g.strokeRect(px(Z.cur.c) - 11, px(Z.cur.r) - 11, 22, 22); g.setLineDash([]);
          if (Z.armed) { g.fillStyle = COL[s.turn]; g.fillRect(px(Z.cur.c) - 4, px(Z.cur.r) - 4, 8, 8); }
        }
        cv.dataset.n = n; cv.dataset.turn = s.turn; cv.dataset.scores = s.sc.join(","); cv.dataset.over = Z.over ? "1" : "0"; cv.dataset.mode = Z.mode; cv.dataset.left = s.left;
        cv.dataset.edges = cnt; cv.dataset.step = step(); cv.dataset.margin = M;
      }
      function loop() {
        draw();
        var recent = false, now = performance.now();
        for (var k in Z.flash) if (now - Z.flash[k] < 260) recent = true;
        Z.raf = recent || Z.hover || document.activeElement === cv ? requestAnimationFrame(loop) : 0;
      }
      function kick() { draw(); if (!Z.raf) Z.raf = requestAnimationFrame(loop); }
      function say() {
        var nm = names(), s = Z.s;
        s1.style.color = COL[0]; s2.style.color = COL[1];
        s1.textContent = nm[0] + ": " + s.sc[0]; s2.textContent = nm[1] + ": " + s.sc[1];
        if (Z.over) {
          var t = s.sc[0] === s.sc[1] ? "It is a tie!" : (s.sc[0] > s.sc[1] ? (Z.mode === "2p" ? "Player 1 wins!" : "You win!") : (Z.mode === "2p" ? "Player 2 wins!" : "The computer wins."));
          h.setStatus(t, "Press N for a new game");
        } else h.setStatus(nm[s.turn] + (s.turn === 0 || Z.mode === "2p" ? ", draw a line" : " is thinking..."), Z.n + " x " + Z.n + " boxes" + (Z.mode === "2p" ? "" : ", " + Z.mode));
      }
      function afterMove(got, e) {
        var s = Z.s;
        if (got > 0) {
          adj(s, e).forEach(function (a) { if (s.own[a[0]][a[1]] >= 0 && !Z.flash[a[0] + "," + a[1]]) Z.flash[a[0] + "," + a[1]] = performance.now(); });
          RA.sound("box");
        } else RA.sound("line");
        if (s.left === 0) {
          Z.over = true;
          RA.sound(s.sc[0] >= s.sc[1] || Z.mode === "2p" ? (s.sc[0] === s.sc[1] ? "draw" : "win") : "lose");
        }
        say(); kick();
        if (!Z.over && Z.mode !== "2p" && s.turn === 1) schedule();
      }
      function schedule() {
        Z.busy = true;
        Z.timer = setTimeout(function () {
          Z.busy = false;
          if (Z.over || Z.s.turn !== 1) return;
          var e = pick(Z.s, Z.mode), got = play(Z.s, e);
          afterMove(got, e);
        }, 520);
      }
      function human(e) {
        if (Z.over || Z.busy || !humanTurn() || !e || drawn(Z.s, e)) { if (e && drawn(Z.s, e)) RA.sound("wrong"); return false; }
        var got = play(Z.s, e); afterMove(got, e); return true;
      }
      function fresh(n, mode) {
        clearTimeout(Z.timer); Z.busy = false;
        if (n) Z.n = n; if (mode) Z.mode = mode;
        Z.s = newState(Z.n); Z.over = false; Z.flash = {}; Z.hover = null; Z.armed = false; Z.cur = { r: 0, c: 0 };
        say(); kick(); menus(); RA.sound("click");
      }
      function menus() {
        function size(n) { return { label: n + " x " + n + " boxes", radio: true, checked: Z.n === n, action: function () { fresh(n); } }; }
        h.setMenus([
          { label: "Game", items: [{ label: "New game", action: function () { fresh(); } }, { sep: true }, { label: "Close", action: function () { h.close(); } }] },
          { label: "Options", items: [
            { label: "2 players", radio: true, checked: Z.mode === "2p", action: function () { fresh(0, "2p"); } },
            { label: "Vs computer: easy", radio: true, checked: Z.mode === "easy", action: function () { fresh(0, "easy"); } },
            { label: "Vs computer: hard", radio: true, checked: Z.mode === "hard", action: function () { fresh(0, "hard"); } },
            { sep: true }, h.soundItem() ] },
          { label: "Grid", items: [size(3), size(4), size(5), size(6)] },
          { label: "Help", items: [
            { label: "How to play", action: function () { h.help("How to play Dots and Boxes", "<p>Take turns drawing one line between two neighbor dots. When your line closes the fourth side of a box, you win that box and <b>go again</b>.</p><p>When every box is taken, whoever owns more boxes wins. Try not to draw the third side of a box, because that lets the other player grab it.</p><p><b>Mouse or touch:</b> tap near the line you want.<br><b>Keyboard:</b> arrow keys move between dots. Hold Shift and press an arrow, or press Space and then an arrow, to draw a line that way. N starts a new game.</p><p>Pick 3 x 3 to 6 x 6 boxes in the Grid menu, and a friend or the computer in Options.</p>"); } },
            { label: "About", action: function () { h.help("About", "<p>Dots and Boxes, the line game with blocks. Retro AIrcade by YouMake AI.</p>"); } } ] }
        ]);
      }
      cv.addEventListener("pointermove", function (e) { if (Z.over) return; Z.hover = nearest(RA.pt(cv, e)); kick(); });
      cv.addEventListener("pointerleave", function () { Z.hover = null; kick(); });
      cv.addEventListener("pointerdown", function (e) {
        cv.focus({ preventScroll: true });
        if (Z.over) { fresh(); return; }
        var ed = nearest(RA.pt(cv, e));
        if (ed) human(ed);
      });
      cv.addEventListener("keydown", function (e) {
        var k = e.key, d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[k];
        if (d) {
          e.preventDefault();
          var r = Z.cur.r, c = Z.cur.c, ed = null;
          if (e.shiftKey || Z.armed) {
            if (k === "ArrowRight" && c < Z.n) ed = { t: "h", r: r, c: c }; else if (k === "ArrowLeft" && c > 0) ed = { t: "h", r: r, c: c - 1 };
            else if (k === "ArrowDown" && r < Z.n) ed = { t: "v", r: r, c: c }; else if (k === "ArrowUp" && r > 0) ed = { t: "v", r: r - 1, c: c };
            Z.armed = false;
            if (ed) { if (!human(ed)) RA.sound("wrong"); } else RA.sound("wrong");
          } else {
            Z.cur.r = Math.max(0, Math.min(Z.n, r + d[0])); Z.cur.c = Math.max(0, Math.min(Z.n, c + d[1])); RA.sound("click");
          }
          kick();
        } else if (k === " " || k === "Enter") { e.preventDefault(); if (Z.over) fresh(); else { Z.armed = !Z.armed; if (Z.armed) h.setStatus("Line mode: press an arrow key", ""); else say(); kick(); } }
        else if (k === "n" || k === "N") fresh();
        else if (k === "Escape") { Z.armed = false; say(); kick(); }
      });
      cv.addEventListener("focus", kick); cv.addEventListener("blur", kick);
      Z.s = newState(Z.n); menus(); say(); draw();
      return { focus: function () { cv.focus({ preventScroll: true }); }, destroy: function () { clearTimeout(Z.timer); cancelAnimationFrame(Z.raf); } };
    }
  };
})();
