// Google tag, loaded once and only on the production hosts (not on the preview).
(function () {
  var s = document.currentScript;
  var id = s && s.getAttribute('data-ga');
  var hosts = ((s && s.getAttribute('data-hosts')) || '').split(',');
  if (!id || hosts.indexOf(location.hostname) === -1) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id);
  window.addEventListener('load', function () {
    var t = document.createElement('script'); t.async = true; t.src = 'https://www.googletagmanager.com/gtag/js?id=' + id; document.head.appendChild(t);
  });
})();
