(function () {
  var dialog = document.getElementById("ym-card-report");
  var frame = document.getElementById("ym-card-report-frame");
  var closeBtn = document.getElementById("ym-card-report-close");
  var chat = document.getElementById("ym-chat-frame");
  var report = document.querySelector("footer a.report");
  if (!dialog || !frame || !closeBtn || !report) return;
  var opener = null;

  function open(trigger) {
    opener = trigger || null;
    if (!dialog.open) {
      frame.src = report.href;
      dialog.showModal();
      document.documentElement.classList.add("ym-card-report-open");
    }
    closeBtn.focus();
  }

  document.querySelectorAll("[data-card-report]").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      open(btn);
    });
    ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(function (type) {
      btn.addEventListener(type, function (e) { e.stopPropagation(); });
    });
  });

  closeBtn.addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (e) {
    if (e.target !== dialog) return;
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener("close", function () {
    frame.removeAttribute("src");
    document.documentElement.classList.remove("ym-card-report-open");
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  });

  window.addEventListener("message", function (e) {
    if (!chat || e.source !== chat.contentWindow || e.origin !== "https://youmakesi.github.io") return;
    if (e.data && e.data.type === "youmake-open-report") open(chat);
  });

})();
