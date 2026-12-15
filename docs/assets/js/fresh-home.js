// Android app (WebView) only: reopen on the home page after the app was closed or away for over 3 minutes.
// Browsers are untouched: this exits unless the user agent carries the Android WebView marker "; wv)".
// No Wrapply marker is known in the UA, so none is required.
(function () {
  var ua = navigator.userAgent || '';
  if (ua.indexOf('; wv)') === -1) return;

  var HIDDEN_AT = 'ymFreshHomeHiddenAt';
  var SESSION = 'ymFreshHomeSession';
  var AWAY_MS = 3 * 60 * 1000;

  function store(s) { try { return window[s]; } catch (e) { return null; } }
  function get(s, k) { var st = store(s); try { return st ? st.getItem(k) : null; } catch (e) { return null; } }
  function set(s, k, v) { var st = store(s); try { if (st) st.setItem(k, v); } catch (e) {} }
  function clear(s, k) { var st = store(s); try { if (st) st.removeItem(k); } catch (e) {} }

  function isHome() {
    var p = location.pathname;
    return p === '/' || p === '/index.html';
  }

  function markHidden() { set('localStorage', HIDDEN_AT, String(Date.now())); }

  // Returns true when a redirect to home was started.
  function checkShown() {
    var away = false;
    var t = parseInt(get('localStorage', HIDDEN_AT) || '', 10);
    if (t && Date.now() - t > AWAY_MS) away = true;
    clear('localStorage', HIDDEN_AT);
    var coldStart = !get('sessionStorage', SESSION);
    set('sessionStorage', SESSION, '1');
    if ((away || coldStart) && !isHome()) {
      location.replace('/');
      return true;
    }
    return false;
  }

  window.addEventListener('pagehide', markHidden);
  window.addEventListener('pageshow', function () { checkShown(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') markHidden();
    else if (document.visibilityState === 'visible') checkShown();
  });

  checkShown();
})();
