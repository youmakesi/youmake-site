// Swipe a bot card sideways to hide it for this session, with undo.
(function () {
  var KEY = 'hiddenBots';
  var toast = document.getElementById('swipe-undo-toast');
  var undoBtn = document.getElementById('swipe-undo-btn');
  var last = null, timer = null;
  function hidden() { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(list) { try { sessionStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  hidden().forEach(function (id) { var el = document.querySelector('.bot[data-bot="' + id + '"]'); if (el) el.hidden = true; });
  document.querySelectorAll('.bots .bot:not(.banner)').forEach(function (el) {
    var x0 = null, dx = 0;
    el.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; x0 = e.clientX; dx = 0; el.classList.add('swiping'); });
    el.addEventListener('pointermove', function (e) { if (x0 === null) return; dx = e.clientX - x0; el.style.transform = 'translateX(' + dx + 'px)'; el.style.opacity = String(1 - Math.min(Math.abs(dx) / 200, .7)); });
    function end() {
      if (x0 === null) return;
      el.classList.remove('swiping'); el.style.transform = ''; el.style.opacity = '';
      if (Math.abs(dx) > 110) { el.hidden = true; var l = hidden(); l.push(el.dataset.bot); save(l); show(el); }
      x0 = null;
    }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('click', function (e) { if (Math.abs(dx) > 10) { e.preventDefault(); dx = 0; } }, true);
  });
  function show(el) { last = el; if (!toast) return; toast.hidden = false; clearTimeout(timer); timer = setTimeout(function () { toast.hidden = true; }, 4000); }
  if (undoBtn) undoBtn.addEventListener('click', function () {
    if (!last) return; last.hidden = false; save(hidden().filter(function (id) { return id !== last.dataset.bot; })); toast.hidden = true; last = null;
  });
})();
