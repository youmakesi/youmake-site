// PWA installer button for YouMake AI header bar.
// Hidden by default; never shown when already installed or inside Android/Google Play WebView.
(function () {
  var wrap = document.getElementById("ym-pwa-wrap");
  var btn = document.getElementById("ym-pwa-install");
  var iosTip = document.getElementById("ym-pwa-ios-tip");
  var iosClose = document.getElementById("ym-pwa-ios-close");
  if (!wrap || !btn) return;

  var script = document.currentScript || document.querySelector('script[src*="assets/js/pwa.js"]');
  var root = (script && script.getAttribute("data-root")) || "./";

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
      if (window.navigator.standalone === true) return true;
    } catch (e) {}
    return false;
  }

  function isAndroidAppOrWebView() {
    try {
      var ref = document.referrer || "";
      if (ref.indexOf("android-app://") === 0) return true;
      var ua = navigator.userAgent || "";
      if (/; wv\)/i.test(ua)) return true;
      if (/Android/i.test(ua) && /Version\/\d+/i.test(ua)) return true;
    } catch (e) {}
    return false;
  }

  function isIosSafari() {
    try {
      var ua = navigator.userAgent || "";
      var isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (!isIos) return false;
      var isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
      return isSafari;
    } catch (e) {}
    return false;
  }

  function hideAll() {
    wrap.hidden = true;
    if (iosTip) iosTip.hidden = true;
  }

  // Never show when already installed or inside Android/Google Play app WebView.
  if (isStandalone() || isAndroidAppOrWebView()) {
    hideAll();
    return;
  }

  // Register minimal service worker for installability (scope matches site root).
  if ("serviceWorker" in navigator) {
    try {
      var swUrl = new URL(root + "sw.js", window.location.href).href;
      var swScope = new URL(root, window.location.href).pathname;
      navigator.serviceWorker.register(swUrl, { scope: swScope }).catch(function () {});
    } catch (e) {}
  }

  var deferredPrompt = null;
  var iosMode = false;

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    if (isStandalone() || isAndroidAppOrWebView()) {
      hideAll();
      return;
    }
    deferredPrompt = e;
    iosMode = false;
    if (iosTip) iosTip.hidden = true;
    wrap.hidden = false;
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    iosMode = false;
    hideAll();
  });

  btn.addEventListener("click", function () {
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      promptEvent.prompt();
      promptEvent.userChoice.then(function () {
        hideAll();
      }).catch(function () {
        hideAll();
      });
      return;
    }
    if (iosMode && iosTip) {
      iosTip.hidden = !iosTip.hidden;
    }
  });

  if (iosClose && iosTip) {
    iosClose.addEventListener("click", function () {
      iosTip.hidden = true;
    });
  }

  // iOS Safari does not fire beforeinstallprompt; show button with dismissible hint.
  if (isIosSafari()) {
    iosMode = true;
    wrap.hidden = false;
  }
})();
