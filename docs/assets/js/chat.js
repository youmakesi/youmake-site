// Chat launcher: Perchance refuses to load inside other sites, so open Parrot Mode in a new tab.
(function () {
  var btn = document.getElementById('ym-chat-launcher');
  if (!btn) return;
  btn.addEventListener('click', function () {
    window.open('https://perchance.org/parrot-mode', '_blank', 'noopener');
  });
})();
