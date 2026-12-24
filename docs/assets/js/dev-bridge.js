/* YouMake Developer Bridge: footer "Dev key" link, key modal and live docs/ editor.
   All key checks and GitHub commits happen server side in /api/dev-bridge
   (Cloudflare secrets DEV_ADMIN_PASSWORD + DEV_GITHUB_TOKEN; the browser
   never sees either token).
   No password, hash or token is ever present in this file.
   Editor modes (Blogger-style): HTML (raw textarea) / Compose (WYSIWYG) /
   Preview (sandboxed web preview), plus word-wrap toggle and a full-screen
   expander button. The API field stays "password" (server contract); the
   admin password acts as the dev key. */
(function () {
  "use strict";
  if (window.__ymDevBridge) return;
  window.__ymDevBridge = true;

  var onYmHost = /(^|\.)youmake\.ai$/i.test(location.hostname || "");
  var API = onYmHost ? "/api/dev-bridge" : "https://youmake.ai/api/dev-bridge";
  /* Cross-origin (perchance.org or a sandboxed Perchance iframe): cookies cannot
     travel, so the signed session token returned by login is kept and sent as
     Authorization: Bearer on every request. */
  var TOKEN_KEY = "ym_dev_token";
  var memToken = "";
  var UPLOAD_MAX = 5 * 1024 * 1024;
  var UPLOAD_IMG = /\.(jpe?g|png|webp|gif|ico|svg)$/i;
  function getToken() {
    if (memToken) return memToken;
    try { memToken = sessionStorage.getItem(TOKEN_KEY) || ""; } catch (e) {}
    return memToken;
  }
  function setToken(t) {
    memToken = t || "";
    try { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }
  var QUICK = ["docs/index.html", "docs/assets/js/link-checker.js", "docs/assets/css/widgets.css", "docs/llms.txt", "docs/llm.txt"];
  var link = null; /* #ym-dev-login-link; found now or when the bridge mounts the footer */

  var overlay, modal, closeBtn, expandBtn, banner, loginView, editorView, pwInput, signInBtn, loginMsg;
  var quickFilterInput, quickSel, pathInput, loadBtn, editor, commitInput, saveBtn, signOutBtn, statusEl, resultEl, spinner;
  var repoFiles = QUICK.slice();
  var repoTreeLoaded = false, repoTreeLoading = false;
  var uploadBtn, uploadInput, wrapBtn, htmlBtn, composeBtn, previewBtn, composeWrap, composeEl, composeNote, previewWrap, previewFrame, previewNote;
  var mode = "html"; /* html | compose | preview */
  var previewFrom = "html";
  var docParts = { full: false, prefix: "", content: "", suffix: "" };
  var originalHtml = "";
  var composeDirty = false;
  var current = { path: "", sha: "" };
  var lastFocus = null;
  var busy = false;

  var CSS =
    ".dev-login-link{display:inline-block;padding:10px 22px;background:linear-gradient(135deg,#334155 0%,#64748b 50%,#cbd5e1 100%);color:#fff;text-decoration:none;font-weight:600;font-size:.85rem;border-radius:8px;border:1px solid #94a3b8;box-shadow:0 2px 6px rgba(0,0,0,.35);text-shadow:0 1px 2px rgba(0,0,0,.6)}" +
    ".dev-login-link:hover,.dev-login-link:focus-visible{color:#fff;text-decoration:none;filter:brightness(1.12)}" +
    ".ym-dev-overlay{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.72);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto}" +
    ".ym-dev-overlay.ym-dev-fullwrap{padding:0;align-items:stretch;justify-content:stretch;overflow:hidden}" +
    ".ym-dev-overlay[hidden],.ym-dev-view[hidden],.ym-dev-banner[hidden],.ym-dev-spin[hidden],.ym-dev-result[hidden],.ym-dev-editor[hidden],.ym-dev-compose-wrap[hidden],.ym-dev-preview-wrap[hidden],.ym-dev-compose-tools[hidden]{display:none!important}" +
    ".ym-dev-modal{position:relative;display:flex;flex-direction:column;width:100%;max-width:860px;margin:4vh auto;background:#0d0a17;color:#ecebf5;border:1px solid #3b2d5f;border-radius:18px;padding:20px 18px 18px;box-shadow:0 18px 50px rgba(0,0,0,.6);font:15px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;text-align:left;box-sizing:border-box}" +
    ".ym-dev-modal.ym-dev-full{position:fixed;inset:0;width:100%;max-width:none;height:100dvh;max-height:none;margin:0;border-radius:0;border:0}" +
    ".ym-dev-modal.ym-dev-full .ym-dev-view{flex:1;min-height:0;display:flex;flex-direction:column;overflow-y:auto}" +
    ".ym-dev-modal.ym-dev-full .ym-dev-editor,.ym-dev-modal.ym-dev-full .ym-dev-compose,.ym-dev-modal.ym-dev-full .ym-dev-preview{flex:1 0 auto;min-height:38vh;resize:none}" +
    ".ym-dev-modal *{box-sizing:border-box}" +
    ".ym-dev-head{display:flex;align-items:center;gap:8px;margin:0 0 12px}" +
    ".ym-dev-title{margin:0 auto 0 0;font-size:1.2rem;font-weight:700}" +
    ".ym-dev-iconbtn{width:36px;height:36px;border-radius:50%;border:1px solid #3b2d5f;background:#151023;color:#ecebf5;font-size:1.05rem;line-height:1;cursor:pointer;flex:0 0 auto}" +
    ".ym-dev-iconbtn:hover{border-color:#a78bfa}" +
    ".ym-dev-iconbtn:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}" +
    ".ym-dev-banner{background:#2a1a08;border:1px solid #b45309;color:#fde68a;border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:.92rem}" +
    ".ym-dev-banner code{background:#000;border-radius:4px;padding:1px 5px;color:#fde68a}" +
    ".ym-dev-label{display:block;font-weight:600;font-size:.9rem;margin:10px 0 6px;color:#d8d4ea}" +
    ".ym-dev-input,.ym-dev-select{width:100%;background:#000;color:#ecebf5;border:1px solid #3b2d5f;border-radius:10px;padding:10px 12px;font:inherit;min-height:44px}" +
    ".ym-dev-input:focus,.ym-dev-select:focus,.ym-dev-editor:focus{outline:2px solid #a78bfa;outline-offset:1px}" +
    ".ym-dev-row{display:flex;gap:8px;flex-wrap:wrap;align-items:stretch}" +
    ".ym-dev-row .ym-dev-input,.ym-dev-row .ym-dev-select{flex:1 1 220px;min-width:0}" +
    ".ym-dev-btn{border:0;border-radius:999px;background:#7c3aed;color:#fff;font:inherit;font-weight:700;padding:10px 18px;min-height:44px;cursor:pointer}" +
    ".ym-dev-btn:hover{background:#8b5cf6}" +
    ".ym-dev-btn:disabled{opacity:.5;cursor:not-allowed}" +
    ".ym-dev-btn.ym-dev-alt{background:#151023;border:1px solid #3b2d5f}" +
    ".ym-dev-btn:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}" +
    ".ym-dev-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}" +
    ".ym-dev-seg{display:inline-flex;border:1px solid #3b2d5f;border-radius:999px;overflow:hidden;background:#000}" +
    ".ym-dev-seg button{border:0;background:transparent;color:#d8d4ea;font:inherit;font-size:.88rem;font-weight:700;padding:8px 14px;min-height:38px;cursor:pointer}" +
    ".ym-dev-seg button[aria-pressed='true']{background:#7c3aed;color:#fff}" +
    ".ym-dev-seg button:disabled{opacity:.4;cursor:not-allowed}" +
    ".ym-dev-seg button:focus-visible{outline:2px solid #a78bfa;outline-offset:-2px}" +
    ".ym-dev-toolbtn{background:#151023;border:1px solid #3b2d5f;color:#ecebf5;border-radius:999px;padding:7px 13px;font:inherit;font-size:.85rem;font-weight:600;min-height:38px;cursor:pointer}" +
    ".ym-dev-toolbtn:hover{border-color:#a78bfa}" +
    ".ym-dev-toolbtn[aria-pressed='true']{background:#7c3aed;border-color:#7c3aed;color:#fff}" +
    ".ym-dev-toolbtn:disabled{opacity:.45;cursor:not-allowed}" +
    ".ym-dev-toolbtn:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}" +
    ".ym-dev-compose-tools{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}" +
    ".ym-dev-compose-tools .ym-dev-toolbtn{border-radius:8px;min-height:36px;padding:6px 11px}" +
    ".ym-dev-editor{width:100%;min-height:46vh;background:#000;color:#e6e1ff;border:1px solid #3b2d5f;border-radius:10px;padding:10px 12px;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;tab-size:2;white-space:pre;overflow:auto;resize:vertical}" +
    ".ym-dev-editor.ym-dev-wrap{white-space:pre-wrap;overflow-wrap:anywhere}" +
    ".ym-dev-compose{width:100%;min-height:46vh;background:#0a0812;color:#ecebf5;border:1px solid #3b2d5f;border-radius:10px;padding:12px 14px;font:15px/1.55 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;overflow:auto}" +
    ".ym-dev-compose:focus{outline:2px solid #a78bfa;outline-offset:1px}" +
    ".ym-dev-preview{display:block;width:100%;min-height:46vh;background:#fff;color:#111;border:1px solid #3b2d5f;border-radius:10px}" +
    "@media (min-width:720px){.ym-dev-editor,.ym-dev-compose,.ym-dev-preview{min-height:52vh;font-size:14px}.ym-dev-compose{font-size:15px}}" +
    ".ym-dev-modnote{color:#8f89a8;font-size:.8rem;margin:6px 0 0}" +
    ".ym-dev-status{display:flex;align-items:center;gap:10px;margin-top:10px;min-height:24px;color:#d8d4ea;font-size:.92rem}" +
    ".ym-dev-spin{width:16px;height:16px;border-radius:50%;border:2px solid #3b2d5f;border-top-color:#a78bfa;animation:ym-dev-rot .8s linear infinite;flex:0 0 auto}" +
    "@keyframes ym-dev-rot{to{transform:rotate(360deg)}}" +
    "@media (prefers-reduced-motion:reduce){.ym-dev-spin{animation:none}}" +
    ".ym-dev-msg{margin:8px 0 0;color:#fca5a5;font-size:.92rem;min-height:1.2em}" +
    ".ym-dev-result{margin-top:10px;background:#0b1f14;border:1px solid #166534;color:#bbf7d0;border-radius:12px;padding:10px 12px;font-size:.92rem;overflow-wrap:anywhere}" +
    ".ym-dev-result a{color:#86efac}" +
    ".ym-dev-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;justify-content:space-between}" +
    ".ym-dev-note{color:#8f89a8;font-size:.8rem;margin:12px 0 0}";

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") { /* handled below */ }
      else n.setAttribute(k, attrs[k]);
    }
    if (text != null) n.textContent = text;
    else if (attrs && attrs.text != null) n.textContent = attrs.text;
    return n;
  }

  function injectCss() {
    if (document.getElementById("ym-dev-style")) return;
    var s = el("style", { id: "ym-dev-style" });
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function escHtml(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function build() {
    if (overlay) return;
    overlay = el("div", { class: "ym-dev-overlay", id: "ym-dev-overlay" });
    overlay.hidden = true;
    modal = el("div", { class: "ym-dev-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ym-dev-title" });

    var head = el("div", { class: "ym-dev-head" });
    var title = el("h2", { class: "ym-dev-title", id: "ym-dev-title" }, "Dev Bridge");
    expandBtn = el("button", { type: "button", class: "ym-dev-iconbtn ym-dev-expand", "aria-label": "Expand to full screen", "aria-pressed": "false", title: "Expand to full screen" }, "\u26f6");
    closeBtn = el("button", { type: "button", class: "ym-dev-iconbtn ym-dev-close", "aria-label": "Close Dev Bridge" }, "\u00d7");
    head.appendChild(title);
    head.appendChild(expandBtn);
    head.appendChild(closeBtn);

    banner = el("div", { class: "ym-dev-banner", role: "status" });
    banner.hidden = true;

    loginView = el("div", { class: "ym-dev-view" });
    var form = el("form", { class: "ym-dev-login-form", autocomplete: "on" });
    var pwLabel = el("label", { class: "ym-dev-label", for: "ym-dev-password" }, "Dev key");
    var pwRow = el("div", { class: "ym-dev-row" });
    pwInput = el("input", { class: "ym-dev-input", id: "ym-dev-password", type: "password", name: "password", autocomplete: "current-password", placeholder: "Dev key" });
    signInBtn = el("button", { type: "submit", class: "ym-dev-btn" }, "Sign in");
    pwRow.appendChild(pwInput);
    pwRow.appendChild(signInBtn);
    loginMsg = el("p", { class: "ym-dev-msg", role: "alert" });
    form.appendChild(pwLabel);
    form.appendChild(pwRow);
    form.appendChild(loginMsg);
    loginView.appendChild(form);
    form.addEventListener("submit", function (e) { e.preventDefault(); login(); });

    editorView = el("div", { class: "ym-dev-view" });
    editorView.hidden = true;
    editorView.appendChild(el("label", { class: "ym-dev-label", for: "ym-dev-quick" }, "Quick pick"));
    quickFilterInput = el("input", { class: "ym-dev-input", id: "ym-dev-quick-search", type: "search", placeholder: "Search repo files...", "aria-label": "Search repo files", autocomplete: "off", spellcheck: "false", style: "margin-bottom:6px" });
    editorView.appendChild(quickFilterInput);
    quickSel = el("select", { class: "ym-dev-select", id: "ym-dev-quick" });
    renderQuickOptions("");
    quickFilterInput.addEventListener("input", function () { renderQuickOptions(quickFilterInput.value); });
    editorView.appendChild(quickSel);
    editorView.appendChild(el("label", { class: "ym-dev-label", for: "ym-dev-path" }, "File path"));
    var pathRow = el("div", { class: "ym-dev-row" });
    pathInput = el("input", { class: "ym-dev-input", id: "ym-dev-path", type: "text", spellcheck: "false", autocomplete: "off", placeholder: "docs/index.html" });
    pathInput.value = "docs/index.html";
    loadBtn = el("button", { type: "button", class: "ym-dev-btn ym-dev-alt" }, "Load");
    pathRow.appendChild(pathInput);
    pathRow.appendChild(loadBtn);
    editorView.appendChild(pathRow);
    quickSel.addEventListener("change", function () {
      if (quickSel.value) { pathInput.value = quickSel.value; updateModeGuards(); loadFile(); }
    });
    loadBtn.addEventListener("click", loadFile);
    pathInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); loadFile(); } });
    pathInput.addEventListener("input", updateModeGuards);

    editorView.appendChild(el("label", { class: "ym-dev-label", for: "ym-dev-editor" }, "File contents"));

    /* Blogger-style mode tools: HTML / Compose (WYSIWYG) / Preview + word wrap */
    var tools = el("div", { class: "ym-dev-tools" });
    var seg = el("div", { class: "ym-dev-seg", role: "group", "aria-label": "Editor mode" });
    htmlBtn = el("button", { type: "button", "aria-pressed": "true", title: "HTML view (raw code)" }, "</> HTML");
    composeBtn = el("button", { type: "button", "aria-pressed": "false", title: "Compose view (edit visually, WYSIWYG)" }, "\u270e Compose");
    previewBtn = el("button", { type: "button", "aria-pressed": "false", title: "Web preview of the current file" }, "\ud83d\udc41 Preview");
    seg.appendChild(htmlBtn);
    seg.appendChild(composeBtn);
    seg.appendChild(previewBtn);
    wrapBtn = el("button", { type: "button", class: "ym-dev-toolbtn", "aria-pressed": "false", title: "Toggle word wrap in the HTML editor" }, "Word wrap: Off");
    tools.appendChild(seg);
    tools.appendChild(wrapBtn);
    uploadBtn = el("button", { type: "button", class: "ym-dev-toolbtn", title: "Upload an image or web file straight to GitHub" }, "⬆ Upload");
    uploadInput = el("input", { type: "file", accept: ".jpg,.jpeg,.png,.webp,.gif,.ico,.svg,.woff2,.html,.htm,.css,.js,.txt,.json,.xml,.md", "aria-hidden": "true", tabindex: "-1" });
    uploadInput.style.display = "none";
    tools.appendChild(uploadBtn);
    tools.appendChild(uploadInput);
    uploadBtn.addEventListener("click", function () { if (!busy) uploadInput.click(); });
    uploadInput.addEventListener("change", function () {
      var f = uploadInput.files && uploadInput.files[0];
      uploadInput.value = "";
      if (f) uploadFile(f);
    });
    var findInput = el("input", { class: "ym-dev-input", type: "search", placeholder: "Find...", "aria-label": "Find text in file", style: "flex:1 1 120px;min-height:38px;padding:6px 10px;font-size:.85rem" });
    var findBtn = el("button", { type: "button", class: "ym-dev-toolbtn", title: "Find next match" }, "Next");
    function findNext() {
      var q = (findInput.value || "").toLowerCase();
      if (!q || !editor.value) return;
      var text = editor.value.toLowerCase();
      var start = editor.selectionEnd || 0;
      var idx = text.indexOf(q, start);
      if (idx === -1) idx = text.indexOf(q, 0);
      if (idx === -1) { setStatus("No match for \"" + findInput.value + "\"."); return; }
      editor.focus();
      editor.setSelectionRange(idx, idx + q.length);
      var line = editor.value.slice(0, idx).split("\n").length;
      editor.scrollTop = Math.max(0, (line - 4) * 20);
      setStatus("Found at line " + line);
    }
    findBtn.addEventListener("click", findNext);
    findInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); findNext(); } });
    tools.appendChild(findInput);
    tools.appendChild(findBtn);
    editorView.appendChild(tools);
    htmlBtn.addEventListener("click", function () { setMode("html"); });
    composeBtn.addEventListener("click", function () { setMode("compose"); });
    previewBtn.addEventListener("click", function () { setMode("preview"); });
    wrapBtn.addEventListener("click", function () { setWrap(!editor.classList.contains("ym-dev-wrap")); });

    editor = el("textarea", { class: "ym-dev-editor", id: "ym-dev-editor", spellcheck: "false", autocapitalize: "off", autocomplete: "off", wrap: "off" });
    editorView.appendChild(editor);
    editor.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      e.preventDefault();
      var s = editor.selectionStart, en = editor.selectionEnd;
      editor.value = editor.value.slice(0, s) + "  " + editor.value.slice(en);
      editor.selectionStart = editor.selectionEnd = s + 2;
    });

    /* Compose (WYSIWYG) pane */
    composeWrap = el("div", { class: "ym-dev-compose-wrap" });
    composeWrap.hidden = true;
    var ctools = el("div", { class: "ym-dev-compose-tools ym-dev-compose-tools-row" });
    [["B", "bold", null, "Bold"], ["I", "italic", null, "Italic"], ["U", "underline", null, "Underline"],
     ["H2", "formatBlock", "<h2>", "Heading 2"], ["\u00b6", "formatBlock", "<p>", "Paragraph"],
     ["Link", "createLink", "link", "Insert link"], ["Unlink", "unlink", null, "Remove link"],
     ["Clear", "removeFormat", null, "Clear formatting"]].forEach(function (b) {
      var btn = el("button", { type: "button", class: "ym-dev-toolbtn", title: b[3] }, b[0]);
      btn.addEventListener("mousedown", function (e) { e.preventDefault(); });
      btn.addEventListener("click", function () {
        if (b[2] === "link") {
          var url = window.prompt("Link URL", "https://");
          if (url) composeFormat("createLink", url);
        } else composeFormat(b[1], b[2]);
      });
      ctools.appendChild(btn);
    });
    composeEl = el("div", { class: "ym-dev-compose", contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": "Compose editor (WYSIWYG)" });
    composeEl.addEventListener("input", function () { composeDirty = true; });
    composeNote = el("p", { class: "ym-dev-modnote" });
    composeWrap.appendChild(ctools);
    composeWrap.appendChild(composeEl);
    composeWrap.appendChild(composeNote);
    editorView.appendChild(composeWrap);

    /* Web preview pane (sandboxed iframe; scripts run without page access) */
    previewWrap = el("div", { class: "ym-dev-preview-wrap" });
    previewWrap.hidden = true;
    previewFrame = el("iframe", { class: "ym-dev-preview", title: "Dev Bridge web preview", sandbox: "allow-scripts" });
    previewFrame.setAttribute("loading", "lazy");
    previewNote = el("p", { class: "ym-dev-modnote" }, "Preview runs the file in a sandboxed frame (its scripts cannot reach this page). Relative assets resolve against the live site when the file path is known.");
    previewWrap.appendChild(previewFrame);
    previewWrap.appendChild(previewNote);
    editorView.appendChild(previewWrap);

    editorView.appendChild(el("label", { class: "ym-dev-label", for: "ym-dev-commit" }, "Commit message"));
    commitInput = el("input", { class: "ym-dev-input", id: "ym-dev-commit", type: "text", maxlength: "200", placeholder: "Describe this change" });
    editorView.appendChild(commitInput);
    var actions = el("div", { class: "ym-dev-actions" });
    saveBtn = el("button", { type: "button", class: "ym-dev-btn" }, "Save & Push to GitHub");
    signOutBtn = el("button", { type: "button", class: "ym-dev-btn ym-dev-alt" }, "Sign out");
    actions.appendChild(saveBtn);
    actions.appendChild(signOutBtn);
    editorView.appendChild(actions);
    saveBtn.addEventListener("click", saveFile);
    signOutBtn.addEventListener("click", logout);

    var statusRow = el("div", { class: "ym-dev-status", role: "status", "aria-live": "polite" });
    spinner = el("span", { class: "ym-dev-spin", "aria-hidden": "true" });
    spinner.hidden = true;
    statusEl = el("span", {});
    statusRow.appendChild(spinner);
    statusRow.appendChild(statusEl);
    resultEl = el("div", { class: "ym-dev-result" });
    resultEl.hidden = true;
    var note = el("p", { class: "ym-dev-note" }, "youmakesi/youmake-site");

    modal.appendChild(head);
    modal.appendChild(banner);
    modal.appendChild(loginView);
    modal.appendChild(editorView);
    modal.appendChild(statusRow);
    modal.appendChild(resultEl);
    modal.appendChild(note);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    closeBtn.addEventListener("click", close);
    expandBtn.addEventListener("click", toggleFull);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });

    /* Restore the word-wrap preference */
    var savedWrap = false;
    try { savedWrap = localStorage.getItem("ym-dev-wordwrap") === "1"; } catch (e) {}
    if (savedWrap) setWrap(true);
    updateModeGuards();
  }

  /* ===== Full screen expander ===== */
  function setFull(on) {
    modal.classList.toggle("ym-dev-full", !!on);
    overlay.classList.toggle("ym-dev-fullwrap", !!on);
    expandBtn.setAttribute("aria-pressed", on ? "true" : "false");
    expandBtn.textContent = on ? "\u2924" : "\u26f6";
    var label = on ? "Exit full screen" : "Expand to full screen";
    expandBtn.setAttribute("aria-label", label);
    expandBtn.title = label;
  }
  function toggleFull() {
    if (document.fullscreenElement) {
      var p = document.exitFullscreen();
      if (p && p.catch) p.catch(function () { setFull(false); });
      return;
    }
    if (modal.classList.contains("ym-dev-full")) { setFull(false); return; }
    if (modal.requestFullscreen) {
      var q = modal.requestFullscreen();
      if (q && q.catch) q.catch(function () { setFull(true); }); /* e.g. denied inside an iframe: CSS fallback */
    } else setFull(true);
  }
  document.addEventListener("fullscreenchange", function () { setFull(!!document.fullscreenElement); });

  /* ===== Word wrap ===== */
  function setWrap(on) {
    editor.classList.toggle("ym-dev-wrap", !!on);
    editor.setAttribute("wrap", on ? "soft" : "off");
    wrapBtn.setAttribute("aria-pressed", on ? "true" : "false");
    wrapBtn.textContent = on ? "Word wrap: On" : "Word wrap: Off";
    try { localStorage.setItem("ym-dev-wordwrap", on ? "1" : "0"); } catch (e) {}
  }

  /* ===== Blogger-style modes: HTML / Compose / Preview ===== */
  function effectivePath() { return current.path || (pathInput ? pathInput.value.trim() : ""); }
  function isHtmlPath(p) { return /\.html?$/i.test(p || ""); }
  function updateModeGuards() {
    if (!composeBtn) return;
    var ok = isHtmlPath(effectivePath());
    composeBtn.disabled = !ok;
    composeBtn.title = ok ? "Compose view (edit visually, WYSIWYG)" : "Compose view works on .html files only";
  }
  function splitDoc(html) {
    var res = { full: false, prefix: "", content: String(html || ""), suffix: "" };
    var m = String(html || "").match(/<body[^>]*>/i);
    if (!m) return res;
    var start = m.index + m[0].length;
    var tail = String(html).slice(start);
    var cm = tail.match(/<\/body\s*>/i);
    if (!cm) return res;
    res.full = true;
    res.prefix = String(html).slice(0, start);
    res.content = tail.slice(0, cm.index);
    res.suffix = tail.slice(cm.index);
    return res;
  }
  function serializeCompose() {
    return docParts.full ? docParts.prefix + composeEl.innerHTML + docParts.suffix : composeEl.innerHTML;
  }
  function enterCompose() {
    originalHtml = editor.value;
    docParts = splitDoc(originalHtml);
    composeEl.innerHTML = docParts.content;
    composeDirty = false;
    composeNote.textContent = docParts.full
      ? "Full-page file: Compose edits the body only \u2014 doctype, <head> and the <body> tag are preserved exactly. Switching views may reformat the body HTML (like Blogger); check HTML before saving."
      : "Compose reformats HTML when you switch back (like Blogger). Check the HTML view before saving.";
  }
  function composeFormat(cmd, val) {
    composeEl.focus();
    try { document.execCommand(cmd, false, val || null); } catch (e) {}
    composeDirty = true;
  }
  function previewBase(p) {
    if (!p) return "";
    var rel = p.replace(/^docs\//i, "").replace(/^\//, "");
    var dir = rel.indexOf("/") >= 0 ? rel.slice(0, rel.lastIndexOf("/") + 1) : "";
    return "https://youmake.ai/" + dir;
  }
  function looksHtml(src) {
    return /^\s*(<!doctype|<html|<head|<body|<title|<meta|<div|<p|<h[1-6]|<section|<article|<header|<footer|<main|<span|<a\s|<ul|<ol|<li|<img|<table|<figure|<blockquote)/i.test(src || "");
  }
  function renderPreview(src) {
    var p = effectivePath();
    var html = isHtmlPath(p) || (looksHtml(src) && !p);
    if (!html) {
      previewFrame.srcdoc = "<!doctype html><style>body{background:#111;color:#eee;font:13px ui-monospace,Menlo,monospace;padding:16px;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}</style><pre>" + escHtml(src) + "</pre>";
      return;
    }
    var out = String(src || "");
    var base = previewBase(p);
    if (base && !/<base[\s>]/i.test(out)) {
      if (/<head[^>]*>/i.test(out)) out = out.replace(/<head[^>]*>/i, function (m) { return m + '<base href="' + base + '">'; });
      else out = '<base href="' + base + '">' + out;
    }
    previewFrame.srcdoc = out;
  }
  function syncPressed() {
    htmlBtn.setAttribute("aria-pressed", mode === "html" ? "true" : "false");
    composeBtn.setAttribute("aria-pressed", mode === "compose" ? "true" : "false");
    previewBtn.setAttribute("aria-pressed", mode === "preview" ? "true" : "false");
  }
  function setMode(next) {
    if (next === mode) { syncPressed(); return; }
    var prev = mode;
    if (next === "compose") {
      enterCompose();
    } else if (next === "preview") {
      previewFrom = prev;
      var src = prev === "compose" ? (composeDirty ? serializeCompose() : originalHtml) : editor.value;
      renderPreview(src);
    } else if (next === "html") {
      if (prev === "compose" || (prev === "preview" && previewFrom === "compose")) {
        editor.value = composeDirty ? serializeCompose() : originalHtml;
      }
    }
    mode = next;
    editor.hidden = mode !== "html";
    composeWrap.hidden = mode !== "compose";
    previewWrap.hidden = mode !== "preview";
    syncPressed();
    if (mode === "compose") composeEl.focus();
    else if (mode === "html") editor.focus();
  }
  function resetModeToHtml() {
    mode = "html";
    previewFrom = "html";
    composeDirty = false;
    docParts = { full: false, prefix: "", content: "", suffix: "" };
    if (composeEl) composeEl.innerHTML = "";
    if (previewFrame) previewFrame.removeAttribute("srcdoc");
    if (editor) editor.hidden = false;
    if (composeWrap) composeWrap.hidden = true;
    if (previewWrap) previewWrap.hidden = true;
    if (htmlBtn) syncPressed();
    updateModeGuards();
  }
  function syncComposeToTextarea() {
    if (mode === "compose" || (mode === "preview" && previewFrom === "compose")) {
      editor.value = composeDirty ? serializeCompose() : originalHtml;
    }
  }

  function setStatus(text, spinning) {
    statusEl.textContent = text || "";
    spinner.hidden = !spinning;
  }

  function showBanner(parts) {
    banner.textContent = "";
    if (!parts) { banner.hidden = true; return; }
    parts.forEach(function (part) {
      if (typeof part === "string") banner.appendChild(document.createTextNode(part));
      else if (part.code) banner.appendChild(el("code", {}, part.code));
      else if (part.href) banner.appendChild(el("a", { href: part.href, target: "_blank", rel: "noopener" }, part.text || part.href));
    });
    banner.hidden = false;
  }

  function showLogin(disabled) {
    loginView.hidden = false;
    editorView.hidden = true;
    pwInput.disabled = !!disabled;
    signInBtn.disabled = !!disabled;
    setTimeout(function () { (disabled ? closeBtn : pwInput).focus(); }, 30);
  }

  function renderQuickOptions(query) {
    if (!quickSel) return;
    var q = String(query || "").trim().toLowerCase();
    var list = q ? repoFiles.filter(function (p) { return p.toLowerCase().indexOf(q) !== -1; }) : repoFiles;
    var prev = quickSel.value;
    quickSel.textContent = "";
    quickSel.appendChild(el("option", { value: "" }, "Choose a file (" + list.length + ")"));
    list.forEach(function (p) { quickSel.appendChild(el("option", { value: p }, p)); });
    if (prev && list.indexOf(prev) !== -1) quickSel.value = prev;
  }

  function loadRepoFiles() {
    if (repoTreeLoaded || repoTreeLoading) return;
    repoTreeLoading = true;
    /* Public repo tree: do not send the Dev Bridge session token as a GitHub Bearer token (GitHub rejects it with 401). */
    fetch("https://api.github.com/repos/youmakesi/youmake-site/git/trees/main?recursive=1", {
      headers: { "Accept": "application/vnd.github+json" }
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      repoTreeLoading = false;
      if (!data || !Array.isArray(data.tree)) return;
      var seen = Object.create(null);
      var merged = [];
      QUICK.forEach(function (p) {
        if (!seen[p]) { seen[p] = true; merged.push(p); }
      });
      var extras = [];
      data.tree.forEach(function (item) {
        if (!item || item.type !== "blob" || typeof item.path !== "string") return;
        if (!/^docs\//.test(item.path)) return;
        if (!seen[item.path]) { seen[item.path] = true; extras.push(item.path); }
      });
      extras.sort();
      repoFiles = merged.concat(extras);
      repoTreeLoaded = true;
      renderQuickOptions(quickFilterInput ? quickFilterInput.value : "");
    }).catch(function () {
      repoTreeLoading = false;
      repoFiles = QUICK.slice();
      renderQuickOptions(quickFilterInput ? quickFilterInput.value : "");
    });
  }

  function showEditor() {
    loginView.hidden = true;
    editorView.hidden = false;
    loadRepoFiles();
    setTimeout(function () { pathInput.focus(); }, 30);
  }

  function api(action, opts) {
    opts = opts || {};
    var url = API + "?action=" + encodeURIComponent(action) + (opts.query || "");
    var init = { method: opts.method || "GET", credentials: onYmHost ? "same-origin" : "omit", cache: "no-store", headers: {} };
    var tok = getToken();
    if (tok && !onYmHost) init.headers["Authorization"] = "Bearer " + tok;
    else if (tok) init.headers["X-Dev-Session"] = tok;
    if (opts.body) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    return fetch(url, init).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: "Unexpected response (" + res.status + ")." }; })
        .then(function (data) { data._status = res.status; return data; });
    });
  }

  function refresh() {
    setStatus("Checking Dev Bridge...", true);
    return api("status").then(function (s) {
      setStatus("");
      if (!s.ok) {
        showBanner(["The Dev Bridge did not respond. Try again in a moment."]);
        showLogin(true);
        return;
      }
      if (!s.configured) {
        showBanner(["Dev Bridge is not configured yet. Add ", { code: "DEV_ADMIN_PASSWORD" }, " and ", { code: "DEV_GITHUB_TOKEN" }, " in Cloudflare Pages: Workers & Pages, youmake-site-git, Settings, Variables and Secrets, then redeploy."]);
        showLogin(true);
        return;
      }
      showBanner(null);
      if (s.authenticated) showEditor(); else showLogin(false);
    }).catch(function () {
      setStatus("");
      showBanner(["Could not reach the Dev Bridge. Check your connection and try again."]);
      showLogin(false);
    });
  }

  function login() {
    if (busy || signInBtn.disabled) return;
    var pw = pwInput.value;
    if (!pw) { loginMsg.textContent = "Enter the dev key."; return; }
    busy = true;
    loginMsg.textContent = "";
    setStatus("Signing in...", true);
    api("login", { method: "POST", body: { password: pw } }).then(function (r) {
      busy = false;
      pwInput.value = "";
      setStatus("");
      if (r.ok) { if (r.token) setToken(r.token); showEditor(); return; }
      if (r._status === 503) { refresh(); return; }
      loginMsg.textContent = r.error || "Sign in failed.";
      pwInput.focus();
    }).catch(function () {
      busy = false;
      setStatus("");
      loginMsg.textContent = "Could not reach the Dev Bridge.";
    });
  }

  function logout() {
    api("logout", { method: "POST" }).catch(function () { return {}; }).then(function () {
      setToken("");
      current = { path: "", sha: "" };
      editor.value = "";
      resetModeToHtml();
      resultEl.hidden = true;
      setStatus("");
      showLogin(false);
    });
  }

  function loadFile() {
    var path = pathInput.value.trim();
    if (!path) { setStatus("Enter a docs/ file path."); return; }
    resultEl.hidden = true;
    setStatus("Loading " + path + "...", true);
    api("read", { query: "&path=" + encodeURIComponent(path) }).then(function (r) {
      setStatus("");
      if (r._status === 401) { showLogin(false); loginMsg.textContent = "Session expired. Sign in again."; return; }
      if (!r.ok) { setStatus(r.error || "Could not load that file."); return; }
      current = { path: r.path, sha: r.sha };
      editor.value = r.content;
      resetModeToHtml();
      commitInput.value = "";
      setStatus("Loaded " + r.path);
    }).catch(function () { setStatus("Could not reach the Dev Bridge."); });
  }

  function saveFile() {
    if (busy) return;
    if (!current.sha || !current.path) { setStatus("Load a file before saving."); return; }
    if (pathInput.value.trim() !== current.path) { setStatus("The path changed. Load it before saving."); return; }
    syncComposeToTextarea();
    busy = true;
    saveBtn.disabled = true;
    resultEl.hidden = true;
    setStatus("Committing " + current.path + " to GitHub...", true);
    api("write", { method: "POST", body: { path: current.path, content: editor.value, sha: current.sha, message: commitInput.value } }).then(function (r) {
      busy = false;
      saveBtn.disabled = false;
      setStatus("");
      if (r._status === 401) { showLogin(false); loginMsg.textContent = "Session expired. Sign in again."; return; }
      if (!r.ok) { setStatus(r.error || "Commit failed."); return; }
      current.sha = "";
      resultEl.textContent = "";
      resultEl.appendChild(document.createTextNode("Committed " + current.path + " as "));
      var code = el("code", {}, String(r.commitSha || "").slice(0, 7));
      resultEl.appendChild(code);
      if (r.commitUrl) {
        resultEl.appendChild(document.createTextNode(" "));
        var a = el("a", { href: r.commitUrl, target: "_blank", rel: "noopener" }, "View commit");
        resultEl.appendChild(a);
      }
      resultEl.appendChild(document.createTextNode(". Cloudflare Pages auto deploys to youmake.ai in about 15 seconds. Load the file again before making another edit."));
      resultEl.hidden = false;
    }).catch(function () {
      busy = false;
      saveBtn.disabled = false;
      setStatus("Could not reach the Dev Bridge.");
    });
  }

  function safeName(n) {
    return String(n || "file").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "file";
  }

  function uploadFile(file) {
    if (busy) return;
    if (file.size > UPLOAD_MAX) { setStatus("That file is larger than 5 MB."); return; }
    var name = safeName(file.name);
    var def = UPLOAD_IMG.test(name) ? "docs/assets/img/" + name : "docs/" + name;
    var dest = window.prompt("Upload \"" + file.name + "\" to GitHub at this repo path (must start with docs/):", def);
    if (dest == null) return;
    dest = dest.trim();
    if (!/^docs\//.test(dest) || dest.indexOf("..") !== -1) { setStatus("The destination must be a path under docs/ with no .."); return; }
    if (!window.confirm("Commit " + dest + " (" + Math.max(1, Math.round(file.size / 1024)) + " KB) to main on youmakesi/youmake-site?")) return;
    var reader = new FileReader();
    reader.onerror = function () { setStatus("Could not read that file."); };
    reader.onload = function () {
      var b64 = String(reader.result || "");
      b64 = b64.slice(b64.indexOf(",") + 1);
      busy = true;
      uploadBtn.disabled = true;
      resultEl.hidden = true;
      setStatus("Uploading " + dest + " to GitHub...", true);
      api("upload", { method: "POST", body: { path: dest, content: b64, encoding: "base64", message: commitInput.value } }).then(function (r) {
        busy = false;
        uploadBtn.disabled = false;
        setStatus("");
        if (r._status === 401) { setToken(""); showLogin(false); loginMsg.textContent = "Session expired. Sign in again."; return; }
        if (!r.ok) { setStatus(r.error || "Upload failed."); return; }
        resultEl.textContent = "";
        resultEl.appendChild(document.createTextNode((r.replaced ? "Replaced " : "Uploaded ") + dest + " in commit "));
        resultEl.appendChild(el("code", {}, String(r.commitSha || "").slice(0, 7)));
        if (r.commitUrl) {
          resultEl.appendChild(document.createTextNode(" "));
          resultEl.appendChild(el("a", { href: r.commitUrl, target: "_blank", rel: "noopener" }, "View commit"));
        }
        resultEl.appendChild(document.createTextNode(". Cloudflare Pages auto deploys to youmake.ai in about 15 seconds."));
        resultEl.hidden = false;
      }).catch(function () {
        busy = false;
        uploadBtn.disabled = false;
        setStatus("Could not reach the Dev Bridge.");
      });
    };
    reader.readAsDataURL(file);
  }

  function open(e) {
    if (e) e.preventDefault();
    injectCss();
    build();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.documentElement.style.overflow = "hidden";
    stripDevHash();
    setTimeout(stripDevHash, 0); /* host-page anchor handling may write #dev-login after our click handler runs */
    refresh();
  }

  /* A stale #dev-login in the URL (left by an earlier click/bookmark) must
     never pop the Bridge open on a fresh page load — strip it silently.
     Only a real click on the Dev key link opens the pop-up (and that click
     is preventDefault-ed, so it never writes the hash in the first place). */
  function stripDevHash() {
    if (location.hash !== "#dev-login") return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
    setFull(false);
    overlay.hidden = true;
    stripDevHash();
    document.documentElement.style.overflow = "";
    if (pwInput) pwInput.value = "";
    (lastFocus && lastFocus.focus ? lastFocus : (link || closeBtn)).focus();
  }

    function restyleLink(l) {
    l.textContent = "Developer Log-In";
    l.setAttribute("aria-label", "Developer Log-In");
  }

  function init() {
    injectCss();
    restyleLink(link);
    link.addEventListener("click", open);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay && !overlay.hidden) close();
    });
    document.addEventListener("hashchange", function () {
      /* Only reachable when the hash changes after load (e.g. a click that
         landed before the handler attached): open once, then consume it. */
      if (location.hash === "#dev-login") { open(); stripDevHash(); }
    });
    stripDevHash(); /* stale hash on a fresh load: clean it, do NOT open */
  }

  /* The footer link may not exist yet when this runs (the Perchance bridge
     mounts the mirrored footer asynchronously), so wait for it briefly. */
  function findLink() {
    var l = document.getElementById("ym-dev-login-link");
    if (!l) return false;
    link = l;
    init();
    return true;
  }
  if (!findLink()) {
    var mo = new MutationObserver(function () { if (findLink()) mo.disconnect(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 20000);
  }
})();
