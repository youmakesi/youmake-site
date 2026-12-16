// Reload starts fresh: a page reload opens at the top and forgets session-only state (such as hidden bot cards).
// Saved preferences in localStorage (theme choice, game mute, age check) and the Android app's fresh-home marker are kept.
(function () {
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}
  var reload = false;
  try {
    var n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    reload = n ? n.type === "reload" : !!(performance.navigation && performance.navigation.type === 1);
  } catch (e) {}
  if (!reload) return;
  try {
    var ss = window.sessionStorage;
    var keep = ss.getItem("ymFreshHomeSession");
    ss.clear();
    if (keep !== null) ss.setItem("ymFreshHomeSession", keep);
  } catch (e) {}
  function top() { try { window.scrollTo(0, 0); } catch (e) {} }
  top();
  window.addEventListener("load", top);
  window.addEventListener("pageshow", top);
})();
