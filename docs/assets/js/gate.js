// Terms and age notice. Shown once per browser; no camera, nothing sent anywhere.
(function () {
  var g = document.getElementById('tou-overlay');
  if (!g) return;
  try { if (localStorage.getItem('ageVerified') === 'true') return; } catch (e) {}
  var terms = document.getElementById('gate-terms');
  var age = document.getElementById('gate-age');
  var ok = document.getElementById('gate-ok');
  g.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  function upd() { ok.disabled = !(terms.checked && age.checked); }
  terms.addEventListener('change', upd);
  age.addEventListener('change', upd);
  ok.addEventListener('click', function () {
    try { localStorage.setItem('ageVerified', 'true'); } catch (e) {}
    g.hidden = true;
    document.documentElement.style.overflow = '';
    var v = document.getElementById('gate-video'); if (v) { v.pause(); v.removeAttribute('src'); }
  });
  // Decorative loop only on wide screens with no data saver, after the page has loaded.
  var v = document.getElementById('gate-video');
  var c = navigator.connection;
  if (v && window.matchMedia('(min-width: 900px)').matches && !(c && c.saveData) &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('load', function () { setTimeout(function () { if (!g.hidden) { v.src = v.getAttribute('data-src'); v.play().catch(function () {}); } }, 1500); });
  }
})();
