/* Tic-Tac-Toe: canvas module for Retro AIrcade. */
(function () {
  "use strict";
  var RA = window.RA;
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function winner(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { p: b[l[0]], line: l };
    }
    return null;
  }
  function full(b) { for (var i = 0; i < 9; i++) if (!b[i]) return false; return true; }
  function minimax(b, turn, me, depth) {
    var w = winner(b);
    if (w) return w.p === me ? 10 - depth : depth - 10;
    if (full(b)) return 0;
    var best = turn === me ? -99 : 99;
    for (var i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = turn;
      var s = minimax(b, turn === "X" ? "O" : "X", me, depth + 1);
      b[i] = "";
      if (turn === me ? s > best : s < best) best = s;
    }
    return best;
  }
  function pickHard(b, me) {
    var best = -99, moves = [];
    for (var i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = me;
      var s = minimax(b, me === "X" ? "O" : "X", me, 1);
      b[i] = "";
      if (s > best) { best = s; moves = [i]; } else if (s === best) moves.push(i);
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }
  function pickEasy(b, me) {
    var other = me === "X" ? "O" : "X", free = [], i;
    for (i = 0; i < 9; i++) if (!b[i]) free.push(i);
    if (Math.random() < 0.3) {
      for (var k = 0; k < 2; k++) {
        var who = k === 0 ? me : other;
        for (i = 0; i < free.length; i++) {
          b[free[i]] = who; var w = winner(b); b[free[i]] = "";
          if (w) return free[i];
        }
      }
    }
    return free[Math.floor(Math.random() * free.length)];
  }
  RA.ttt = { winner: winner, pickHard: pickHard, pickEasy: pickEasy };

  RA.games.tictactoe = {
    title: "Tic-Tac-Toe",
    create: function (h) {
      var S = { b: ["","","","","","","","",""], turn: "X", mode: "hard", over: false, win: null, score: { X: 0, O: 0, D: 0 }, cur: 4, hover: -1, placed: {}, winT: 0, timer: 0, raf: 0, thinking: false };
      var cv = RA.canvas(420, 420, "Tic-Tac-Toe board. Arrow keys move, Enter or Space places a mark, number keys 1 to 9 pick a square, N starts a new game.");
      var sc = RA.el("div", "ra-score");
      var sX = RA.el("span"), sO = RA.el("span"), sD = RA.el("span");
      sc.appendChild(sX); sc.appendChild(sO); sc.appendChild(sD);
      h.client.appendChild(sc); h.client.appendChild(cv);
      var g = cv.ra.g, ST = 120, OFF = 30;

      function names() { return S.mode === "2p" ? { X: "Player X", O: "Player O" } : { X: "You (X)", O: "Computer (O)" }; }
      function cellAt(p) {
        var c = Math.floor((p.x - OFF) / ST), r = Math.floor((p.y - OFF) / ST);
        if (c < 0 || c > 2 || r < 0 || r > 2) return -1;
        return r * 3 + c;
      }
      function mark(i, m, scale, color) {
        var cx = OFF + (i % 3) * ST + ST / 2, cy = OFF + Math.floor(i / 3) * ST + ST / 2, r = 36 * scale;
        g.lineWidth = 14; g.lineCap = "square";
        if (m === "X") {
          g.strokeStyle = color || "#c00000";
          g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke();
        } else {
          g.strokeStyle = color || "#0000c0";
          g.beginPath(); g.arc(cx, cy, r * 1.02, 0, Math.PI * 2); g.stroke();
        }
      }
      function draw() {
        var now = performance.now();
        g.fillStyle = "#fff"; g.fillRect(0, 0, 420, 420);
        var k, i;
        if (S.win) {
          var pulse = Math.floor(now / 250) % 2 === 0;
          for (k = 0; k < 3; k++) { i = S.win.line[k]; g.fillStyle = pulse ? "#ffff80" : "#ffffc0"; g.fillRect(OFF + (i % 3) * ST + 3, OFF + Math.floor(i / 3) * ST + 3, ST - 6, ST - 6); }
        } else if (!S.over && S.hover >= 0 && !S.b[S.hover] && !S.thinking) {
          i = S.hover; g.fillStyle = "#e8e8f8"; g.fillRect(OFF + (i % 3) * ST + 3, OFF + Math.floor(i / 3) * ST + 3, ST - 6, ST - 6);
        }
        g.fillStyle = "#000080";
        g.fillRect(OFF + ST - 3, OFF, 6, ST * 3); g.fillRect(OFF + ST * 2 - 3, OFF, 6, ST * 3);
        g.fillRect(OFF, OFF + ST - 3, ST * 3, 6); g.fillRect(OFF, OFF + ST * 2 - 3, ST * 3, 6);
        for (i = 0; i < 9; i++) {
          if (!S.b[i]) {
            g.fillStyle = "#808080"; g.font = "bold 16px Arial, sans-serif"; g.textAlign = "left"; g.textBaseline = "top";
            g.fillText(String(i + 1), OFF + (i % 3) * ST + 10, OFF + Math.floor(i / 3) * ST + 8);
            continue;
          }
          var age = Math.min(1, (now - (S.placed[i] || 0)) / 140);
          mark(i, S.b[i], 0.45 + 0.55 * age);
        }
        if (document.activeElement === cv && !S.over) {
          g.strokeStyle = "#000"; g.lineWidth = 2; g.setLineDash([3, 3]);
          g.strokeRect(OFF + (S.cur % 3) * ST + 6, OFF + Math.floor(S.cur / 3) * ST + 6, ST - 12, ST - 12); g.setLineDash([]);
        }
        if (S.win) {
          var a = S.win.line[0], c = S.win.line[2], t = Math.min(1, (now - S.winT) / 450);
          var ax = OFF + (a % 3) * ST + ST / 2, ay = OFF + Math.floor(a / 3) * ST + ST / 2;
          var cx = OFF + (c % 3) * ST + ST / 2, cy = OFF + Math.floor(c / 3) * ST + ST / 2;
          var dx = cx - ax, dy = cy - ay, L = Math.sqrt(dx * dx + dy * dy), ux = dx / L, uy = dy / L;
          g.strokeStyle = "#008000"; g.lineWidth = 12; g.lineCap = "square";
          g.beginPath(); g.moveTo(ax - ux * 40, ay - uy * 40); g.lineTo(ax - ux * 40 + (dx + ux * 80) * t, ay - uy * 40 + (dy + uy * 80) * t); g.stroke();
        }
        cv.dataset.board = S.b.map(function (m) { return m || "-"; }).join("");
        cv.dataset.turn = S.turn; cv.dataset.over = S.over ? "1" : "0";
        cv.dataset.result = S.over ? (S.win ? S.win.p : "draw") : "";
        cv.dataset.mode = S.mode;
      }
      function loop() {
        draw();
        var animating = S.win || performance.now() - Math.max.apply(null, [0].concat(Object.keys(S.placed).map(function (k) { return S.placed[k]; }))) < 200;
        S.raf = animating || document.activeElement === cv || S.hover >= 0 ? requestAnimationFrame(loop) : 0;
      }
      function kick() { draw(); if (!S.raf) S.raf = requestAnimationFrame(loop); }
      function scores() {
        var n = names();
        sX.textContent = n.X.split(" (")[0] + ": " + S.score.X; sO.textContent = n.O.split(" (")[0] + ": " + S.score.O; sD.textContent = "Draws: " + S.score.D;
      }
      function say() {
        var n = names();
        if (S.over) h.setStatus(S.win ? (S.win.p === "X" && S.mode !== "2p" ? "You win!" : (S.win.p === "O" && S.mode !== "2p" ? "The computer wins." : n[S.win.p] + " wins!")) : "It is a draw.", "Click the board or press N for a new game");
        else h.setStatus(S.thinking ? "Computer is thinking..." : n[S.turn] + ", your move", S.mode === "2p" ? "2 players" : (S.mode === "easy" ? "Easy computer" : "Hard computer"));
        scores();
      }
      function finish() {
        var w = winner(S.b);
        if (w) {
          S.over = true; S.win = w; S.winT = performance.now(); S.score[w.p]++;
          RA.sound(S.mode !== "2p" && w.p === "O" ? "lose" : "win");
        } else if (full(S.b)) { S.over = true; S.score.D++; RA.sound("draw"); }
        say(); kick();
        return S.over;
      }
      function place(i) {
        if (S.over || S.b[i] || S.thinking) return false;
        S.b[i] = S.turn; S.placed[i] = performance.now(); RA.sound(S.turn === "X" ? "x" : "o");
        if (!finish()) {
          S.turn = S.turn === "X" ? "O" : "X";
          if (S.mode !== "2p" && S.turn === "O") {
            S.thinking = true; say();
            S.timer = setTimeout(function () {
              S.thinking = false;
              var m = S.mode === "hard" ? pickHard(S.b, "O") : pickEasy(S.b, "O");
              S.b[m] = "O"; S.placed[m] = performance.now(); RA.sound("o");
              if (!finish()) { S.turn = "X"; say(); }
            }, 480);
          } else say();
        }
        kick();
        return true;
      }
      function fresh(resetScore) {
        clearTimeout(S.timer); S.thinking = false;
        S.b = ["","","","","","","","",""]; S.turn = "X"; S.over = false; S.win = null; S.placed = {};
        if (resetScore) S.score = { X: 0, O: 0, D: 0 };
        say(); kick(); RA.sound("click");
      }
      function setMode(m) { S.mode = m; fresh(true); menus(); }
      function menus() {
        h.setMenus([
          { label: "Game", items: [
            { label: "New game", action: function () { fresh(false); } },
            { label: "Reset score", action: function () { S.score = { X: 0, O: 0, D: 0 }; scores(); } },
            { sep: true },
            { label: "Close", action: function () { h.close(); } } ] },
          { label: "Options", items: [
            { label: "2 players", radio: true, checked: S.mode === "2p", action: function () { setMode("2p"); } },
            { label: "Vs computer: easy", radio: true, checked: S.mode === "easy", action: function () { setMode("easy"); } },
            { label: "Vs computer: hard", radio: true, checked: S.mode === "hard", action: function () { setMode("hard"); } },
            { sep: true }, h.soundItem() ] },
          { label: "Help", items: [
            { label: "How to play", action: function () { h.help("How to play Tic-Tac-Toe", "<p>Take turns putting your mark in an empty square. X goes first.</p><p>Get three of your marks in a row, across, down or corner to corner, to win. If all nine squares fill up with no winner, it is a draw.</p><p><b>Mouse or touch:</b> tap a square.<br><b>Keyboard:</b> arrow keys move, Enter or Space places, keys 1 to 9 pick a square, N starts a new game.</p><p>Use the Options menu to play a friend or the computer (easy or hard). Hard never loses, so a draw is a good result!</p>"); } },
            { label: "About", action: function () { h.help("About", "<p>Tic-Tac-Toe, Retro AIrcade by YouMake AI. Plain JavaScript on an HTML canvas, no downloads.</p>"); } } ] }
        ]);
      }
      cv.addEventListener("pointermove", function (e) { S.hover = cellAt(RA.pt(cv, e)); kick(); });
      cv.addEventListener("pointerleave", function () { S.hover = -1; kick(); });
      cv.addEventListener("pointerdown", function (e) {
        cv.focus({ preventScroll: true });
        if (S.over) { fresh(false); return; }
        var i = cellAt(RA.pt(cv, e));
        if (i < 0) return;
        S.cur = i;
        if (!place(i)) RA.sound("wrong");
      });
      cv.addEventListener("keydown", function (e) {
        var k = e.key, m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
        if (m[k] != null) {
          e.preventDefault();
          var c = S.cur % 3, r = Math.floor(S.cur / 3);
          if (k === "ArrowLeft" && c > 0) S.cur--; else if (k === "ArrowRight" && c < 2) S.cur++; else if (k === "ArrowUp" && r > 0) S.cur -= 3; else if (k === "ArrowDown" && r < 2) S.cur += 3;
          RA.sound("click"); kick();
        } else if (k === "Enter" || k === " ") { e.preventDefault(); if (S.over) fresh(false); else if (!place(S.cur)) RA.sound("wrong"); }
        else if (/^[1-9]$/.test(k)) { S.cur = +k - 1; if (S.over) fresh(false); else if (!place(S.cur)) RA.sound("wrong"); kick(); }
        else if (k === "n" || k === "N") fresh(false);
      });
      cv.addEventListener("focus", kick); cv.addEventListener("blur", kick);
      menus(); say(); draw();
      return { focus: function () { cv.focus({ preventScroll: true }); }, destroy: function () { clearTimeout(S.timer); cancelAnimationFrame(S.raf); } };
    }
  };
})();
