/* YouMake Developer Bridge: footer "Developer login" link, password modal and live docs/ editor.
   All password checks and GitHub commits happen server side in /api/dev-bridge.
   No password, hash or token is ever present in this file. */
(function () {
  "use strict";
  if (window.__ymDevBridge) return;
  window.__ymDevBridge = true;

  var API = "/api/dev-bridge";
  var QUICK = ["docs/index.html", "docs/assets/js/link-checker.js", "docs/assets/css/widgets.css", "docs/llms.txt", "docs/llm.txt"];
  var link = document.getElementById("ym-dev-login-link");
  if (!link) return;

  var overlay, modal, closeBtn, banner, loginView, editorView, pwInput, signInBtn, loginMsg;
  var quickSel, pathInput, loadBtn, editor, commitInput, saveBtn, signOutBtn, statusEl, resultEl, spinner;
  var current = { path: "", sha: "" };
  var lastFocus = null;
  var busy = false;

  var CSS =
    ".dev-login-link{color:#4b4560;text-decoration:none;font-size:.78rem;letter-spacing:.02em}" +
    ".dev-login-link:hover,.dev-login-link:focus-visible{color:var(--muted,#b9b4cc);text-decoration:underline}" +
    ".ym-dev-overlay{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.72);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto}" +
    ".ym-dev-overlay[hidden],.ym-dev-view[hidden],.ym-dev-banner[hidden],.ym-dev-spin[hidden],.ym-dev-result[hidden]{display:none!important}" +
    ".ym-dev-modal{position:relative;width:100%;max-width:860px;margin:4vh auto;background:#0d0a17;color:#ecebf5;border:1px solid #3b2d5f;border-radius:18px;padding:20px 18px 18px;box-shadow:0 18px 50px rgba(0,0,0,.6);font:15px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;text-align:left;box-sizing:border-box}" +
    ".ym-dev-modal *{box-sizing:border-box}" +
    ".ym-dev-title{margin:0 40px 12px 0;font-size:1.2rem;font-weight:700}" +
    ".ym-dev-close{position:absolute;top:10px;right:10px;width:36px;height:36px;border-radius:50%;border:1px solid #3b2d5f;background:#151023;color:#ecebf5;font-size:1.3rem;line-height:1;cursor:pointer}" +
    ".ym-dev-close:hover{border-color:#a78bfa}" +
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
    ".ym-dev-btn:focus-visible,.ym-dev-close:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}" +
    ".ym-dev-editor{width:100%;min-height:46vh;background:#000;color:#e6e1ff;border:1px solid #3b2d5f;border-radius:10px;padding:10px 12px;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;tab-size:2;white-space:pre;overflow:auto;resize:vertical}" +
    "@media (min-width:720px){.ym-dev-editor{min-height:52vh;font-size:14px}}" +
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
      else n.setAttribute(k, attrs[k]);
    }
    if (text != null) n.textContent = text;
    return n;
  }

  function injectCss() {
    if (document.getElementById("ym-dev-style")) return;
    var s = el("style", { id: "ym-dev-style" });
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function build() {
    if (overlay) return;
    overlay = el("div", { class: "ym-dev-overlay", id: "ym-dev-overlay" });
    overlay.hidden = true;
    modal = el("div", { class: "ym-dev-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ym-dev-title" });
    closeBtn = el("button", { type: "button", class: "ym-dev-close", "aria-label": "Close Developer login" }, "\u00d7");
    var title = el("h2", { class: "ym-dev-title", id: "ym-dev-title" }, "Developer Bridge");
    banner = el("div", { class: "ym-dev-banner", role: "status" });
    banner.hidden = true;

    loginView = el("div", { class: "ym-dev-view" });
    var form = el("form", { class: "ym-dev-login-form", autocomplete: "on" });
    var pwLabel = el("label", { class: "ym-dev-label", for: "ym-dev-password" }, "Admin password");
    var pwRow = el("div", { class: "ym-dev-row" });
    pwInput = el("input", { class: "ym-dev-input", id: "ym-dev-password", type: "password", name: "password", autocomplete: "current-password" });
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
    quickSel = el("select", { class: "ym-dev-select", id: "ym-dev-quick" });
    quickSel.appendChild(el("option", { value: "" }, "Choose a file"));
    QUICK.forEach(function (p) { quickSel.appendChild(el("option", { value: p }, p)); });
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
      if (quickSel.value) { pathInput.value = quickSel.value; loadFile(); }
    });
    loadBtn.addEventListener("click", loadFile);
    pathInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); loadFile(); } });

    editorView.appendChild(el("label", { class: "ym-dev-label", for: "ym-dev-editor" }, "File contents"));
    editor = el("textarea", { class: "ym-dev-editor", id: "ym-dev-editor", spellcheck: "false", autocapitalize: "off", autocomplete: "off", wrap: "off" });
    editorView.appendChild(editor);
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
    var note = el("p", { class: "ym-dev-note" }, "Edits commit straight to main on youmakesi/youmake-site. Cloudflare Pages then deploys them to youmake.ai automatically.");

    modal.appendChild(closeBtn);
    modal.appendChild(title);
    modal.appendChild(banner);
    modal.appendChild(loginView);
    modal.appendChild(editorView);
    modal.appendChild(statusRow);
    modal.appendChild(resultEl);
    modal.appendChild(note);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
  }

  function setStatus(text, spinning) {
    statusEl.textContent = text || "";
    spinner.hidden = !spinning;
  }

  function showBanner(html) {
    banner.textContent = "";
    if (!html) { banner.hidden = true; return; }
    html.forEach(function (part) {
      banner.appendChild(typeof part === "string" ? document.createTextNode(part) : el("code", {}, part.code));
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

  function showEditor() {
    loginView.hidden = true;
    editorView.hidden = false;
    setTimeout(function () { pathInput.focus(); }, 30);
  }

  function api(action, opts) {
    opts = opts || {};
    var url = API + "?action=" + encodeURIComponent(action) + (opts.query || "");
    var init = { method: opts.method || "GET", credentials: "same-origin", cache: "no-store", headers: {} };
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
    setStatus("Checking Developer Bridge...", true);
    return api("status").then(function (s) {
      setStatus("");
      if (!s.ok) {
        showBanner(["The Developer Bridge did not respond. Try again in a moment."]);
        showLogin(true);
        return;
      }
      if (!s.configured) {
        showBanner(["Developer Bridge is not configured yet. Add ", { code: "DEV_ADMIN_PASSWORD" }, " and ", { code: "DEV_GITHUB_TOKEN" }, " in Cloudflare Pages: Workers & Pages, youmake-site-git, Settings, Variables and Secrets, then redeploy."]);
        showLogin(true);
        return;
      }
      showBanner(null);
      if (s.authenticated) showEditor(); else showLogin(false);
    }).catch(function () {
      setStatus("");
      showBanner(["Could not reach the Developer Bridge. Check your connection and try again."]);
      showLogin(true);
    });
  }

  function login() {
    if (busy || signInBtn.disabled) return;
    var pw = pwInput.value;
    if (!pw) { loginMsg.textContent = "Enter the admin password."; return; }
    busy = true;
    loginMsg.textContent = "";
    setStatus("Signing in...", true);
    api("login", { method: "POST", body: { password: pw } }).then(function (r) {
      busy = false;
      pwInput.value = "";
      setStatus("");
      if (r.ok) { showEditor(); return; }
      if (r._status === 503) { refresh(); return; }
      loginMsg.textContent = r.error || "Sign in failed.";
      pwInput.focus();
    }).catch(function () {
      busy = false;
      setStatus("");
      loginMsg.textContent = "Could not reach the Developer Bridge.";
    });
  }

  function logout() {
    api("logout", { method: "POST" }).then(function () {
      current = { path: "", sha: "" };
      editor.value = "";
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
      commitInput.value = "";
      setStatus("Loaded " + r.path);
    }).catch(function () { setStatus("Could not reach the Developer Bridge."); });
  }

  function saveFile() {
    if (busy) return;
    if (!current.sha || !current.path) { setStatus("Load a file before saving."); return; }
    if (pathInput.value.trim() !== current.path) { setStatus("The path changed. Load it before saving."); return; }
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
      setStatus("Could not reach the Developer Bridge.");
    });
  }

  function open(e) {
    if (e) e.preventDefault();
    injectCss();
    build();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.documentElement.style.overflow = "hidden";
    refresh();
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.documentElement.style.overflow = "";
    if (pwInput) pwInput.value = "";
    (lastFocus && lastFocus.focus ? lastFocus : link).focus();
  }

  injectCss();
  link.addEventListener("click", open);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && overlay && !overlay.hidden) close();
  });
  if (location.hash === "#dev-login") open();
})();
