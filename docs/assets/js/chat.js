// Chat drawer: loads the GitHub Pages Parrot Mode iframe only when opened.
(function () {
  var btn = document.getElementById('ym-chat-launcher');
  var drawer = document.getElementById('ym-chat-drawer');
  var frame = document.getElementById('ym-chat-frame');
  var close = document.getElementById('ym-chat-close');
  if (!btn || !drawer) return;
  function set(open) {
    drawer.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open && frame && !frame.getAttribute('src')) frame.setAttribute('src', frame.getAttribute('data-src'));
  }
  btn.addEventListener('click', function () { set(drawer.hidden); });
  if (close) close.addEventListener('click', function () { set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
})();
