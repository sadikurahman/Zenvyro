/* Zenvyro Transaction Password (DEMO MODE).
   Asks for a separate password (at least 6 characters, anything the member likes) before Withdraw, Transfer and Exchange.
   API: window.ZenvyroTxPass { has(), require(purpose) -> Promise<boolean>, manage() -> Promise<boolean>, isOpen() }
   Stored per member as a PBKDF2 hash (never the password itself) in localStorage key zenvyro_txpass_v1.
   DEMO ONLY: localStorage can be edited in the browser. On the real server the same rules (6+ characters, 5 wrong tries =
   15 minute lock, reset only with the login password) must be checked on the server before any money moves. */
(() => {
  "use strict";
  const KEY = "zenvyro_txpass_v1", MIN = 6, MAX = 64, MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000, ITER = 150000;
  const PURPOSE = {
    withdraw: "Enter your transaction password to submit this withdrawal request.",
    transfer: "Enter your transaction password to send this transfer.",
    exchange: "Enter your transaction password to complete this exchange."
  };

  const uid = () => (window.ZENVYRO_USER && window.ZENVYRO_USER.memberId) || "guest";
  const readAll = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || "{}"); return d && typeof d === "object" ? d : {}; } catch (e) { return {}; } };
  const writeAll = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
  const rec = () => Object.assign({ salt: "", hash: "", fails: 0, until: 0 }, readAll()[uid()] || {});
  const put = r => { const a = readAll(); a[uid()] = r; return writeAll(a); };
  const has = () => !!rec().hash;

  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
  const unhex = h => Uint8Array.from((h.match(/../g) || []).map(x => parseInt(x, 16)));
  async function hashPw(pw, saltHex) {
    if (!(window.crypto && crypto.subtle)) throw new Error("secure");
    const salt = saltHex ? unhex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256);
    return { salt: hex(salt), hash: hex(bits) };
  }
  const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

  /* ---- wrong-attempt counter: 5 wrong tries lock everything for 15 minutes ---- */
  const lockLeft = () => Math.max(0, rec().until - Date.now());
  const lockText = () => "Too many wrong attempts. Try again in " + Math.max(1, Math.ceil(lockLeft() / 60000)) + " minute(s).";
  function wrong() {
    const r = rec(); r.fails = (r.fails || 0) + 1;
    let left = MAX_FAILS - r.fails;
    if (r.fails >= MAX_FAILS) { r.until = Date.now() + LOCK_MS; r.fails = 0; left = 0; }
    put(r); return left;
  }
  function right() { const r = rec(); r.fails = 0; r.until = 0; put(r); }

  /* ---- the popup ---- */
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  const CSS = `#zvTp{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:18px;background:#03020dd9;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
#zvTp .tp{width:min(100%,400px);max-height:92dvh;overflow:auto;background:linear-gradient(145deg,#17103d,#09091e);border:1px solid #5540a4;border-radius:24px;padding:22px 18px 18px;box-shadow:0 25px 90px #000a;color:#fff;font-family:inherit}
#zvTp .ti{width:52px;height:52px;border-radius:16px;margin:0 auto 12px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#a13dff,#5b2dff);box-shadow:0 0 22px #7b3fff77}
#zvTp .ti svg{width:26px;height:26px}
#zvTp h2{margin:0 0 6px;font-size:20px;text-align:center}
#zvTp .sub{margin:0 0 6px;font-size:12.5px;line-height:1.55;color:#c4c5ed;text-align:center}
#zvTp label{display:block;font-size:12px;color:#b8b9e9;margin:13px 0 7px}
#zvTp .fw{position:relative}
#zvTp input{width:100%;border:1px solid #3a3277;background:#08071c;color:#fff;border-radius:12px;padding:13px 62px 13px 13px;font:inherit;font-size:max(16px,1em);box-sizing:border-box}
#zvTp input:focus{outline:none;border-color:#a65bff;box-shadow:0 0 0 3px #8a3dff33}
#zvTp .eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#b8b9e9;font-size:12px;font-weight:700;padding:8px}
#zvTp .msg{min-height:18px;margin:10px 0 0;font-size:12.5px;line-height:1.45;color:#ff8a9b;text-align:center}
#zvTp .msg.good{color:#6ee7a8}
#zvTp .row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
#zvTp .row button{height:48px;border-radius:14px;font:inherit;font-size:14px;font-weight:700;border:1px solid #3a3277;background:#100d2c;color:#fff}
#zvTp .row button.go{border-color:#b283ff;background:linear-gradient(95deg,#a13dff,#5b2dff);box-shadow:0 6px 20px #6a2fff55}
#zvTp .row button:disabled{opacity:.55}
#zvTp .lk{display:block;width:100%;margin-top:12px;border:0;background:transparent;color:#c69aff;font:inherit;font-size:13px;font-weight:600;padding:6px}`;

  let ov = null, resolve = null, busy = false;
  const $ = id => document.getElementById(id);
  function css() { if ($("zvTpCss")) return; const s = document.createElement("style"); s.id = "zvTpCss"; s.textContent = CSS; document.head.appendChild(s); }
  function close(v) { if (ov) { ov.remove(); ov = null; } busy = false; const r = resolve; resolve = null; if (r) r(!!v); }
  const msg = (t, good) => { const e = $("tpMsg"); if (e) { e.textContent = t || ""; e.classList.toggle("good", !!good); } };
  const field = (id, label, auto) => `<label for="${id}">${label}</label><div class="fw"><input id="${id}" type="password" autocomplete="${auto}" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${MAX}"><button type="button" class="eye" data-eye="${id}">Show</button></div>`;
  const toast = t => { if (typeof window.toast === "function") window.toast(t); };

  /* mode: "enter" (ask for the password), "set" (create or reset, needs the LOGIN password), "change" (needs the old transaction password) */
  function show(mode, purpose) {
    css();
    if (ov) ov.remove();
    const isSet = mode === "set", isChange = mode === "change", first = !has();
    let title, sub, body, btn;
    if (isSet) {
      title = first ? "Create Transaction Password" : "Reset Transaction Password";
      sub = "Choose a password of at least " + MIN + " characters (letters, numbers or symbols). You will need it every time you withdraw, transfer or exchange.";
      body = field("tpLogin", "Your login password (to confirm it is you)", "current-password") + field("tpNew", "New transaction password", "new-password") + field("tpNew2", "Confirm new transaction password", "new-password");
      btn = "Save Password";
    } else if (isChange) {
      title = "Change Transaction Password";
      sub = "Enter your current transaction password, then choose a new one of at least " + MIN + " characters.";
      body = field("tpOld", "Current transaction password", "off") + field("tpNew", "New transaction password", "new-password") + field("tpNew2", "Confirm new transaction password", "new-password");
      btn = "Change Password";
    } else {
      title = "Transaction Password";
      sub = PURPOSE[purpose] || "Enter your transaction password to continue.";
      body = field("tpPw", "Transaction password", "off");
      btn = "Confirm";
    }
    ov = document.createElement("div"); ov.id = "zvTp"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = `<div class="tp"><div class="ti">${ICON}</div><h2>${title}</h2><p class="sub">${sub}</p>${body}<div class="msg" id="tpMsg" aria-live="polite"></div>
      <div class="row"><button type="button" id="tpCancel">Cancel</button><button type="button" class="go" id="tpGo">${btn}</button></div>
      ${!isSet && !(mode === "enter" && first) ? '<button type="button" class="lk" id="tpForgot">Forgot password?</button>' : ""}</div>`;
    document.body.appendChild(ov);

    ov.addEventListener("click", e => {
      const t = e.target.closest("button"); if (!t || busy && t.id !== "tpCancel") return;
      if (t.dataset.eye) { const i = $(t.dataset.eye), s = i.type === "password"; i.type = s ? "text" : "password"; t.textContent = s ? "Hide" : "Show"; return; }
      if (t.id === "tpCancel") return close(false);
      if (t.id === "tpForgot") return show("set", purpose);
      if (t.id === "tpGo") submit(mode, purpose);
    });
    ov.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); submit(mode, purpose); } });
    if (lockLeft() > 0) msg(lockText());
    setTimeout(() => { if (!ov || ov.contains(document.activeElement)) return; const f = ov.querySelector("input"); if (f) { try { f.focus(); } catch (e) {} } }, 60);   // never steal focus once the member has already tapped a field
  }

  function badNew(n, n2) {
    if (n.length < MIN) return "The new password must be at least " + MIN + " characters.";
    if (n.length > MAX) return "The new password is too long.";
    if (n !== n2) return "The two new passwords do not match.";
    return "";
  }

  async function submit(mode, purpose) {
    if (busy || !ov) return;
    const val = id => { const e = $(id); return e ? e.value : ""; };
    if (lockLeft() > 0) return msg(lockText());
    const go = $("tpGo"); busy = true; if (go) go.disabled = true; msg("");
    try {
      if (mode === "enter") {
        const pw = val("tpPw"); if (!pw) { msg("Enter your transaction password."); return; }
        const r = rec(), h = await hashPw(pw, r.salt);
        if (r.hash && same(h.hash, r.hash)) { right(); return close(true); }
        const left = wrong();
        msg(left > 0 ? "Wrong password. " + left + " attempt(s) left." : lockText()); return;
      }
      if (mode === "change") {
        const old = val("tpOld"), n = val("tpNew"), n2 = val("tpNew2");
        if (!old) { msg("Enter your current transaction password."); return; }
        const issue = badNew(n, n2); if (issue) { msg(issue); return; }
        const r = rec(), h = await hashPw(old, r.salt);
        if (!(r.hash && same(h.hash, r.hash))) { const left = wrong(); msg(left > 0 ? "Current password is wrong. " + left + " attempt(s) left." : lockText()); return; }
        if (same(old, n)) { msg("The new password must be different from the current one."); return; }
        const nh = await hashPw(n); right();
        const r2 = rec(); r2.salt = nh.salt; r2.hash = nh.hash; r2.setAt = Date.now();
        if (!put(r2)) { msg("Could not save the password. Please try again."); return; }
        toast("Transaction password changed"); return close(true);
      }
      /* set / reset: the member proves it is them with the LOGIN password */
      const lp = val("tpLogin"), n = val("tpNew"), n2 = val("tpNew2");
      if (!lp) { msg("Enter your login password."); return; }
      const issue = badNew(n, n2); if (issue) { msg(issue); return; }
      const auth = window.ZENVYRO_AUTH;
      if (!auth || typeof auth.verifyPassword !== "function") { msg("Login check is not available. Please reload the page."); return; }
      const ok = await auth.verifyPassword(lp);
      if (!ok) { const left = wrong(); msg(left > 0 ? "Login password is wrong. " + left + " attempt(s) left." : lockText()); return; }
      const nh = await hashPw(n); right();
      const r2 = rec(); r2.salt = nh.salt; r2.hash = nh.hash; r2.setAt = Date.now();
      if (!put(r2)) { msg("Could not save the password. Please try again."); return; }
      toast("Transaction password saved"); return close(true);
    } catch (x) {
      msg(x && x.message === "secure" ? "Your browser can't check passwords on this connection. Open the site over HTTPS." : "Something went wrong. Please try again.");
    } finally {
      busy = false; const g = $("tpGo"); if (g) g.disabled = false;
    }
  }

  window.ZenvyroTxPass = {
    has,
    isOpen: () => !!ov,
    /* resolves true only when the member created or entered the correct password; false when cancelled */
    require(purpose) {
      if (ov) return Promise.resolve(false);
      return new Promise(res => { resolve = res; show(has() ? "enter" : "set", purpose); });
    },
    /* used by Account > Transaction Password: create it the first time, change it afterwards */
    manage() {
      if (ov) return Promise.resolve(false);
      return new Promise(res => { resolve = res; show(has() ? "change" : "set", ""); });
    }
  };
})();
