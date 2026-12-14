// Lazy videos (load when visible) and the YouTube click-to-play facade.
(function () {
  var vids = document.querySelectorAll('video.lazy-video[data-src]');
  function load(v) { v.src = v.getAttribute('data-src'); v.removeAttribute('data-src'); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); load(en.target); } });
    }, { rootMargin: '100px' });
    window.addEventListener('load', function () { vids.forEach(function (v) { io.observe(v); }); });
  }
  document.querySelectorAll('button.yt[data-yt]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.className = 'yt-frame';
      f.title = 'YouMake AI video on YouTube';
      f.allow = 'accelerometer; autoplay; encrypted-media; picture-in-picture';
      f.allowFullscreen = true;
      f.src = 'https://www.youtube-nocookie.com/embed/' + b.getAttribute('data-yt') + '?autoplay=1';
      b.replaceWith(f);
    });
  });
})();
