/* Zenvyro — Login / Register (UI from the supplied design; SVG icons only, no emoji).
   IMPORTANT: this runs on GitHub Pages with no server. Accounts are stored ONLY in this browser
   (passwords are PBKDF2-hashed, never saved in plain text). That is enough to run the screens and the
   login gate, but it is NOT real account security: other devices can't log in, "one device = one account"
   and the referral code can't be verified, and Google/Telegram/password-reset need a backend. */
(() => {
  "use strict";
  const UKEY = "zenvyro_auth_users_v1", SKEY = "zenvyro_session_v1", DKEY = "zenvyro_device_v1",
        FKEY = "zenvyro_authfail_v1", REF_KEY = "zenvyro_ref_v1";
  const jget = (s, k, d) => { try { const v = JSON.parse(s.getItem(k) || "null"); return v === null ? d : v; } catch (e) { return d; } };
  const jset = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- icons (inline SVG) ----------
  const I = {
    user: '<circle cx="12" cy="7.6" r="4.2"/><path d="M3.8 21c0-4.4 3.7-7 8.2-7s8.2 2.6 8.2 7z"/>',
    mail: '<rect x="2.5" y="5" width="19" height="14" rx="2.6"/><path d="M3.6 7.2l8.4 6 8.4-6" fill="none" stroke="var(--zb)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    phone: '<path d="M6.6 3h3l1.5 4.1-2 1.5c1.2 2.4 3 4.2 5.5 5.5l1.5-2 4.1 1.5v3c0 1.1-.9 2-2 2C10.9 18.6 5.4 13.2 4.5 5.1 4.4 4 5.4 3 6.6 3z"/>',
    group: '<circle cx="12" cy="7.2" r="3.2"/><path d="M5.8 19v-1.6c0-2.5 2.6-4.4 6.2-4.4s6.2 1.9 6.2 4.4V19z"/><circle cx="4.9" cy="9.6" r="2.3"/><path d="M.8 17.2c0-1.8 1.7-3.2 4-3.5-.6.8-.9 1.7-.9 2.7V18H.8z"/><circle cx="19.1" cy="9.6" r="2.3"/><path d="M23.2 17.2c0-1.8-1.7-3.2-4-3.5.6.8.9 1.7.9 2.7V18h3.1z"/>',
    lock: '<rect x="4.8" y="10.2" width="14.4" height="10.8" rx="2.6"/><path d="M7.8 10.4V8a4.2 4.2 0 0 1 8.4 0v2.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15" r="1.5" fill="var(--zb)"/>',
    eyeoff: '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.6-6.5 9.5-6.5S21.5 12 21.5 12s-3.6 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></g>',
    eye: '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.6-6.5 9.5-6.5S21.5 12 21.5 12s-3.6 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></g>',
    info: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.5M12 7.6h.01"/></g>',
    check: '<path d="M5.5 12.6l4.2 4.2L18.8 7.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    back: '<path d="M19 12H5M11.5 5.5L5 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    userplus: '<circle cx="9.5" cy="7.6" r="4"/><path d="M2.5 20.5c0-3.7 3.1-6 7-6s7 2.3 7 6z"/><path d="M19 4.6v2.4h-2.4v1.9H19v2.4h1.9V8.9h2.4V7h-2.4V4.6z"/>',
    login: '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.5h4.5A2.5 2.5 0 0 1 21 6v12a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="M3.5 12h11M10.5 7.5L15 12l-4.5 4.5"/></g>',
    globe: '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4M12 2.8c2.6 2.6 3.9 5.7 3.9 9.2s-1.3 6.6-3.9 9.2c-2.6-2.6-3.9-5.7-3.9-9.2s1.3-6.6 3.9-9.2z"/></g>',
    chev: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const ic = (n, c) => `<svg class="zi ${c || ""}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${I[n]}</svg>`;
  const LOGO_Z = '<svg viewBox="0 0 80 56" aria-hidden="true"><defs><linearGradient id="zalg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9c4ff"/><stop offset=".5" stop-color="#9a4dff"/><stop offset="1" stop-color="#5a2fe0"/></linearGradient></defs><path d="M22 4H78L64 17 37 37H74L58 52H2L16 39 43 19H8Z" fill="url(#zalg)" stroke="#f3dcff" stroke-width="1" stroke-linejoin="round"/></svg>';
  const CROWN = '<svg viewBox="0 0 48 40" aria-hidden="true"><defs><linearGradient id="zcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe49a"/><stop offset="1" stop-color="#e29a1e"/></linearGradient></defs><path d="M4 12l9 8 11-16 11 16 9-8-4 24H8z" fill="url(#zcg)" stroke="#ffd36b" stroke-width="1.5" stroke-linejoin="round"/><circle cx="4" cy="12" r="3" fill="#ffd36b"/><circle cx="44" cy="12" r="3" fill="#ffd36b"/><circle cx="24" cy="4" r="3" fill="#ffd36b"/><circle cx="24" cy="26" r="2.6" fill="#8b3dff"/></svg>';
  const GOOGLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.87c2.27-2.09 3.57-5.17 3.57-8.81z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.86 8.87 4.75 12 4.75z"/></svg>';
  const TELEGRAM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#37aee2" d="M21.6 3.3 2.7 10.6c-1 .4-.9 1.8.1 2.1l4.8 1.5 1.8 5.7c.3.8 1.3 1 1.9.4l2.6-2.5 4.9 3.6c.7.5 1.7.1 1.9-.8L23 4.6c.2-1.100-.8-1.800-1.400-1.300z"/><path fill="#c8daea" d="M9.4 14.2l9-5.500-7.200 6.900-.3 3.300z"/><path fill="#a9c9dd" d="M10.9 15.600l-.3 3.200 1.900-1.900z"/></svg>';

  // ---------- CSS ----------
  const css = `
#zvAuth{--zb:#120a45;position:fixed;inset:0;z-index:25;overflow-y:auto;-webkit-overflow-scrolling:touch;display:none;color:#fff;background:radial-gradient(ellipse at 50% -8%,#33198a 0,#0b0726 46%,#04040e 100%)}
#zvAuth.open{display:block}
#zvAuth *{box-sizing:border-box}
#zvAuth .zi{width:1em;height:1em;display:block;flex-shrink:0}
#zvAuth .frame{position:relative;max-width:440px;margin:calc(10px + env(safe-area-inset-top,0px)) auto 14px;min-height:calc(100dvh - 24px - env(safe-area-inset-top,0px));border-radius:34px;border:1.5px solid #7b3fff;box-shadow:0 0 24px #7b3fff66,inset 0 0 34px #4a24c044;padding:16px 18px 22px;background:linear-gradient(180deg,#100a3de6,#07041ff2);overflow:hidden}
#zvAuth .frame:before{content:'';position:absolute;left:-40%;right:-40%;top:-30%;height:60%;background:radial-gradient(ellipse,#6a2fff40,transparent 65%);pointer-events:none}
#zvAuth .scr{display:none;position:relative}
#zvAuth .scr.on{display:block}
#zvAuth .bar{display:flex;justify-content:space-between;align-items:center;position:relative;z-index:1}
#zvAuth .bk{width:42px;height:42px;border-radius:50%;border:1px solid #6d3cff;background:#241673;color:#fff;display:grid;place-items:center;font-size:22px;padding:0}
#zvAuth .lang{display:inline-flex;align-items:center;gap:6px;border:1px solid #5b3cc4;border-radius:20px;background:#120c45cc;padding:7px 11px;font-size:13px;font-weight:600;color:#fff}
#zvAuth .lang .zi{font-size:17px}#zvAuth .lang .zi:last-child{font-size:14px}
#zvAuth .logo{text-align:center;margin-top:-20px;position:relative}
#zvAuth .logo svg{width:76px;height:54px;filter:drop-shadow(0 0 14px #8a3dff99)}
#zvAuth .logo b{display:block;font-size:27px;letter-spacing:8px;margin:4px 0 2px 8px;font-weight:800}
#zvAuth .logo small{display:block;color:#cfc4ff;font-size:13px;letter-spacing:2.6px}
#zvAuth .hero{display:block;width:min(74%,290px);height:auto;margin:6px auto 0;-webkit-mask-image:radial-gradient(ellipse 55% 55% at 50% 50%,#000 58%,transparent 100%);mask-image:radial-gradient(ellipse 55% 55% at 50% 50%,#000 58%,transparent 100%)}
#zvAuth h2{margin:0;text-align:center;font-size:26px;line-height:1.2;font-weight:800}
#zvAuth .sub{text-align:center;color:#e4ddff;font-size:14px;margin:5px 0 16px}
#zvAuth .fl{position:relative;display:flex;align-items:center;min-height:54px;border:1.5px solid #4a2fb4;border-radius:16px;background:linear-gradient(180deg,#160d52,#0d0838);margin-bottom:11px;color:#d9ccff}
#zvAuth .fl:focus-within{border-color:#a65bff;box-shadow:0 0 0 3px #8a3dff33,0 0 18px #8a3dff55}
#zvAuth .fl .li{width:52px;align-self:stretch;display:grid;place-items:center;font-size:24px;color:#d8c8ff;border-right:1px solid #2f2488;margin:10px 0;align-self:center;height:34px}
#zvAuth .fl input{flex:1;min-width:0;height:52px;background:none;border:0;outline:0;color:#fff;font:inherit;font-size:16px;padding:0 12px}
#zvAuth .fl input::placeholder{color:#b9aef0;opacity:1}
#zvAuth .fl select{flex:1;min-width:0;height:52px;background:none url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23d8c8ff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 14px center/16px;border:0;outline:0;color:#fff;font:inherit;font-size:16px;padding:0 40px 0 12px;-webkit-appearance:none;appearance:none;text-overflow:ellipsis}
#zvAuth .fl select option,#zvAuth .fl select optgroup{background:#0d0838;color:#fff}
#zvAuth .fl .eye{width:46px;height:44px;background:none;border:0;color:#d8c8ff;font-size:23px;display:grid;place-items:center;padding:0}
#zvAuth .fl.ref{min-height:64px;border-color:#d84bff;box-shadow:0 0 0 1px #ff4fd855,0 0 18px #c23cff55;background:linear-gradient(180deg,#1b0d5c,#0f0840)}
#zvAuth .fl.ref .rb{flex:1;min-width:0;padding:6px 0}
#zvAuth .fl.ref input{height:28px;padding:0 4px 0 12px}
#zvAuth .fl.ref .help{display:block;padding:0 12px;color:#ff4fd8;font-size:12.5px;line-height:1.2}
#zvAuth .fl.ref .inf{background:none;border:0;color:#d8c8ff;font-size:19px;padding:0 8px 0 0;display:grid;place-items:center;height:28px}
#zvAuth .fl.ref .ok{width:30px;height:30px;border-radius:50%;background:#7a3dff;margin-right:12px;display:none;place-items:center;font-size:18px;color:#fff;flex-shrink:0}
#zvAuth .fl.ref.valid .ok{display:grid}
#zvAuth .fl.ref .rr{display:flex;align-items:center}
#zvAuth .chk{display:flex;align-items:center;gap:11px;font-size:14px;color:#efeaff;margin:12px 2px}
#zvAuth .cb{width:28px;height:28px;border-radius:8px;border:1.5px solid #8a52ff;background:#150d4e;display:grid;place-items:center;color:#fff;font-size:19px;flex-shrink:0;padding:0}
#zvAuth .cb.on{background:linear-gradient(135deg,#a24bff,#5a2dff);border-color:#b98aff}
#zvAuth .cb .zi{opacity:0}#zvAuth .cb.on .zi{opacity:1}
#zvAuth .lk{color:#b98aff;background:none;border:0;padding:0;font:inherit;font-weight:600}
#zvAuth .row2{display:flex;justify-content:space-between;align-items:center;margin:2px 2px 14px}
#zvAuth .row2 .chk{margin:0}#zvAuth .row2 .lk{font-size:14px}#zvAuth .row2 .chk{font-size:14px}
#zvAuth .msg{min-height:20px;color:#ff7ab8;font-size:13px;text-align:center;margin:2px 4px 8px;line-height:1.4}
#zvAuth .msg.good{color:#2bf0b0}
#zvAuth .cta{width:100%;height:56px;border-radius:30px;border:1px solid #b283ff;background:linear-gradient(95deg,#a13dff,#5b2dff);color:#fff;font-size:18px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:12px;box-shadow:0 8px 26px #6a2fff66;padding:0}
#zvAuth .cta .zi{font-size:24px}#zvAuth .cta .zi:last-child{font-size:20px}
#zvAuth .cta[disabled]{opacity:.6}
#zvAuth .alt{text-align:center;font-size:15px;margin:16px 0 4px;color:#fff}
#zvAuth .alt .lk{color:#c06cff;font-weight:700}
#zvAuth .or{display:flex;align-items:center;gap:12px;color:#fff;font-size:14px;margin:16px 0 12px}
#zvAuth .or:before,#zvAuth .or:after{content:'';flex:1;height:1px;background:linear-gradient(90deg,transparent,#3d2fa0)}
#zvAuth .or:after{background:linear-gradient(270deg,transparent,#3d2fa0)}
#zvAuth .soc{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#zvAuth .soc button{height:52px;border-radius:26px;border:1.5px solid #3f2fa6;background:linear-gradient(180deg,#140c4d,#0b0733);color:#fff;font-size:16px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:10px;padding:0}
#zvAuth .soc svg{width:26px;height:26px}
#zvAuth .new{display:flex;align-items:center;gap:12px;border:1.5px solid #4a2fb4;border-radius:18px;background:linear-gradient(100deg,#1d0f6a,#0c0735);padding:12px 14px;margin-top:16px}
#zvAuth .new>svg{width:44px;height:38px;flex-shrink:0}
#zvAuth .new .t{flex:1;min-width:0}#zvAuth .new b{display:block;font-size:15px}#zvAuth .new small{color:#cdc2f7;font-size:12px;line-height:1.3;display:block}
#zvAuth .new button{background:none;border:0;color:#c06cff;font-weight:700;font-size:14px;display:flex;align-items:center;gap:5px;white-space:nowrap;padding:6px 0}
#zvAuth .new button .zi{font-size:17px}
#zvAuth .gap{height:8px}
#zvAuth.open{animation:zvaFade .6s ease}
@keyframes zvaFade{from{opacity:0}to{opacity:1}}
#zvAuth .scr.on>*{animation:zvaUp .6s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0)*65ms + .08s)}
@keyframes zvaUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
#zvAuth .scr.on>.logo{animation:zvaLogo .95s cubic-bezier(.2,.8,.2,1) both .05s}
@keyframes zvaLogo{0%{opacity:0;transform:scale(.7) translateY(-12px);filter:blur(8px)}100%{opacity:1;transform:none;filter:none}}
#zvAuth .logo svg{animation:zvaGlow 3.2s ease-in-out 1s infinite}
@keyframes zvaGlow{0%,100%{filter:drop-shadow(0 0 10px #8a3dff88)}50%{filter:drop-shadow(0 0 22px #c18bffcc)}}
#zvAuth .scr.on>.hero{animation:zvaHero .95s cubic-bezier(.2,.8,.2,1) both .22s,zvaFloat 5.2s ease-in-out 1.3s infinite}
@keyframes zvaHero{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}
@keyframes zvaFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
#zvAuth .cta{position:relative;overflow:hidden}
#zvAuth .cta:after{content:'';position:absolute;top:0;left:-60%;width:38%;height:100%;background:linear-gradient(100deg,transparent,#ffffff59,transparent);transform:skewX(-20deg);animation:zvaShine 3.8s ease-in-out 1.6s infinite;pointer-events:none}
@keyframes zvaShine{0%{left:-60%}55%,100%{left:130%}}
#zvAuth .pwm{margin:-3px 4px 11px}
#zvAuth .pwm .bars{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
#zvAuth .pwm .bars i{height:4px;border-radius:3px;background:#2a2470;transition:background .25s}
#zvAuth .pwm .bars i.s1{background:#ff5a7a}#zvAuth .pwm .bars i.s2{background:#ffb02e}#zvAuth .pwm .bars i.s3{background:#7be08a}#zvAuth .pwm .bars i.s4{background:#2bf0b0}
#zvAuth .pwm .pwt{display:block;margin-top:6px;font-size:12px;color:#b9aef0;line-height:1.35;min-height:16px}
@media(prefers-reduced-motion:reduce){#zvAuth *,#zvAuth *:after{animation:none!important;transition:none!important}}
@media(max-width:360px){#zvAuth .frame{padding:14px 12px 20px}#zvAuth h2{font-size:23px}#zvAuth .logo b{font-size:23px;letter-spacing:6px}}
`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  // ---------- markup ----------
  const field = (icon, id, ph, type, ac, extra) => `<div class="fl"><span class="li">${ic(icon)}</span><input id="${id}" type="${type}" placeholder="${ph}" autocomplete="${ac}" aria-label="${ph}" ${extra || ""}>${type === "password" ? `<button class="eye" type="button" data-eye="${id}" aria-label="Show password">${ic("eyeoff")}</button>` : ""}</div>`;
  const head = (back) => `<div class="bar"><button class="bk" type="button" data-go="${back}" aria-label="Back">${ic("back")}</button><span class="lang">${ic("globe")}English${ic("chev")}</span></div>
    <div class="logo">${LOGO_Z.replace(/zalg/g, "zalg_" + back)}<b>ZENVYRO</b><small>Your Crypto Future</small></div>`;
  const html = `<div class="frame">
  <form class="scr" id="zvaReg" novalidate>
    ${head("login")}
    <img class="hero" alt="" src="data:image/webp;base64,__WALLET__">
    <h2>Create Your Account</h2><div class="sub">Join Zenvyro and start earning today!</div>
    ${field("user", "rgName", "Full Name", "text", "name", 'maxlength="40"')}
    ${field("mail", "rgEmail", "Email Address", "email", "email", 'inputmode="email" autocapitalize="none" spellcheck="false"')}
    ${field("phone", "rgPhone", "Mobile Number", "tel", "tel", 'inputmode="tel" maxlength="20"')}
    <div class="fl"><span class="li">${ic("globe")}</span><select id="rgCountry" aria-label="Country" autocomplete="country-name">${window.ZenvyroCountries.optionsHtml("Select Country")}</select></div>
    <div class="fl ref" id="rgRefBox"><span class="li">${ic("group")}</span><div class="rb"><div class="rr"><input id="rgRef" type="text" placeholder="Refer Code *" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" aria-label="Refer Code (required)"><button class="inf" type="button" id="rgInfo" aria-label="About referral code">${ic("info")}</button></div><span class="help">Referral Code is mandatory</span></div><span class="ok">${ic("check")}</span></div>
    ${field("lock", "rgPass", "Password", "password", "new-password")}
    <div class="pwm" id="rgPwm"><div class="bars"><i></i><i></i><i></i><i></i></div><span class="pwt" id="rgPwt">Use 8+ characters with uppercase, lowercase, a number and a symbol.</span></div>
    ${field("lock", "rgPass2", "Confirm Password", "password", "new-password")}
    <div class="chk"><button class="cb" type="button" id="rgTerms" role="checkbox" aria-checked="false" aria-label="Agree to terms">${ic("check")}</button><span>I agree to the <button class="lk" type="button" data-doc="terms">Terms &amp; Conditions</button> and <button class="lk" type="button" data-doc="privacy">Privacy Policy</button></span></div>
    <div class="msg" id="rgMsg" role="alert"></div>
    <button class="cta" type="submit" id="rgBtn">${ic("userplus")}<span>Register Now</span>${ic("arrow")}</button>
    <div class="alt">Already have an account? <button class="lk" type="button" data-go="login">Login Here</button></div>
  </form>

  <form class="scr" id="zvaLog" novalidate>
    ${head("register")}
    <img class="hero" alt="" src="data:image/webp;base64,__SHIELD__">
    <h2>Welcome Back!</h2><div class="sub">Login to continue your journey</div>
    ${field("mail", "lgId", "Email Address or Mobile Number", "text", "username", 'autocapitalize="none" spellcheck="false"')}
    ${field("lock", "lgPass", "Password", "password", "current-password")}
    <div class="row2"><div class="chk"><button class="cb on" type="button" id="lgRem" role="checkbox" aria-checked="true" aria-label="Remember me">${ic("check")}</button><span>Remember Me</span></div><button class="lk" type="button" id="lgForgot">Forgot Password?</button></div>
    <div class="msg" id="lgMsg" role="alert"></div>
    <button class="cta" type="submit" id="lgBtn">${ic("login")}<span>Login Now</span>${ic("arrow")}</button>
    <div class="or">or continue with</div>
    <div class="soc"><button type="button" data-soc="Google">${GOOGLE}Google</button><button type="button" data-soc="Telegram">${TELEGRAM}Telegram</button></div>
    <div class="new">${CROWN}<div class="t"><b>New to Zenvyro?</b><small>Create your account and start earning!</small></div><button type="button" data-go="register">Register Now ${ic("arrow")}</button></div>
  </form></div>`;

  // ---------- helpers ----------
  let root = null, stack = [];
  const $ = id => document.getElementById(id);
  const say = (id, t, good) => { const e = $(id); if (e) { e.textContent = t || ""; e.classList.toggle("good", !!good); } };
  const users = () => jget(localStorage, UKEY, {});
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
  const unhex = h => Uint8Array.from((h.match(/../g) || []).map(x => parseInt(x, 16)));
  async function hashPw(pw, saltHex) {
    if (!(window.crypto && crypto.subtle)) throw new Error("secure");
    const salt = saltHex ? unhex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150000 }, key, 256);
    return { salt: hex(salt), hash: hex(bits) };
  }
  const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
  const normPhone = p => String(p).replace(/\D/g, "");
  const phoneKey = p => { const d = normPhone(p); return d.length > 10 ? d.slice(-10) : d; };
  const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
  function findUser(idv) {
    const all = users(), v = String(idv).trim();
    for (const k in all) {
      const u = all[k];
      if (v.includes("@") ? u.email === v.toLowerCase() : (phoneKey(v).length >= 7 && u.phone && phoneKey(u.phone) === phoneKey(v))) return { key: k, u };
    }
    return null;
  }
  const newId = all => window.ZenvyroId.make(id => Object.values(all).some(u => u.memberId === id));
  const deviceRec = () => { let d = jget(localStorage, DKEY, null); if (!d || !d.id) { d = { id: (crypto.getRandomValues ? hex(crypto.getRandomValues(new Uint8Array(8))) : String(Date.now())), user: null }; jset(localStorage, DKEY, d); } return d; };


  // ---------- password strength ----------
  const PW_COMMON = ["password", "12345678", "123456789", "qwerty", "11111111", "iloveyou", "admin123", "zenvyro", "letmein", "abc12345"];
  const pwChecks = p => ({ len: p.length >= 8, lower: /[a-z]/.test(p), upper: /[A-Z]/.test(p), num: /\d/.test(p), sym: /[^A-Za-z0-9]/.test(p) });
  function passwordIssue(p, ctx) {
    const c = pwChecks(p || "");
    if (!c.len) return "Password must be at least 8 characters.";
    if (!c.lower || !c.upper) return "Password needs both uppercase and lowercase letters.";
    if (!c.num) return "Password needs at least one number.";
    if (!c.sym) return "Password needs at least one symbol (for example ! @ # $).";
    const low = p.toLowerCase();
    if (PW_COMMON.some(w => low.includes(w))) return "That password is too common. Please choose a harder one.";
    if (ctx) {
      const bits = [];
      String(ctx.name || "").toLowerCase().split(/\s+/).forEach(w => { if (w.length >= 4) bits.push(w); });
      const em = String(ctx.email || "").toLowerCase().split("@")[0]; if (em.length >= 4) bits.push(em);
      if (bits.some(w => low.includes(w))) return "Password must not contain your name or email.";
    }
    return "";
  }
  function pwScore(p) {
    if (!p) return 0;
    const n = Object.values(pwChecks(p)).filter(Boolean).length;
    if (n <= 2) return 1;
    if (n < 5 || passwordIssue(p)) return 2;
    return p.length >= 12 ? 4 : 3;
  }
  function pwMeter() {
    const p = $("rgPass").value, s = pwScore(p), bars = $("rgPwm").querySelectorAll("i");
    say("rgMsg", "");
    bars.forEach((b, i) => { b.className = i < s ? "s" + s : ""; });
    const names = ["", "Weak", "Fair", "Good", "Strong"];
    $("rgPwt").textContent = !p ? "Use 8+ characters with uppercase, lowercase, a number and a symbol."
      : names[s] + (passwordIssue(p, { name: $("rgName").value, email: $("rgEmail").value }) ? " — " + passwordIssue(p, { name: $("rgName").value, email: $("rgEmail").value }) : "");
  }

  // ---------- session ----------
  const getSession = () => jget(localStorage, SKEY, null) || jget(sessionStorage, SKEY, null);
  const clearSession = () => { try { localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY); } catch (e) {} };
  function startSession(key, remember) {
    const u = users()[key]; if (!u) return false;
    const all0 = users(); // upgrade an old-format Member ID to the new 10-character ID
    if (all0[key] && !window.ZenvyroId.valid(all0[key].memberId)) { all0[key].memberId = newId(all0); jset(localStorage, UKEY, all0); u.memberId = all0[key].memberId; }
    clearSession();
    jset(remember ? localStorage : sessionStorage, SKEY, { k: key, ts: Date.now() });
    window.ZENVYRO_USER = Object.assign({}, window.ZENVYRO_USER, { name: u.name, title: "Member", memberId: u.memberId, email: u.email, phone: u.phone, country: u.country || "", verified: false });
    if (u.createdAt) window.ZENVYRO_JOINED = new Date(u.createdAt).toISOString();   // the Tasks welcome bonus counts 7 days from this day
    const h = document.querySelector(".welcome h1"); if (h) h.textContent = u.name + " ✦";
    close();
    return true;
  }
  const open = () => { if (!root) return; root.classList.add("open"); root.scrollTop = 0; document.documentElement.style.overflow = "hidden"; };
  const close = () => { if (root) root.classList.remove("open"); document.documentElement.style.overflow = ""; };
  function go(name, push) {
    const m = { login: "zvaLog", register: "zvaReg" };
    if (push !== false && stack.length < 5) stack.push(name === "login" ? "register" : "login");
    root.querySelectorAll(".scr").forEach(s => s.classList.remove("on"));
    $(m[name]).classList.add("on");
    say("rgMsg", ""); say("lgMsg", "");
    root.scrollTop = 0;
  }
  function back(target) { go(target, false); }

  // ---------- documents ----------
  function doc(kind) {
    const url = kind === "terms" ? window.ZENVYRO_TERMS_URL : window.ZENVYRO_PRIVACY_URL;
    if (url) { window.open(url, "_blank", "noopener"); return; }
    if (window.ZENVYRO_LEGAL) { window.ZENVYRO_LEGAL.open(kind); return; }
    const t = kind === "terms" ? "Terms & Conditions" : "Privacy Policy";
    if (typeof window.openModal === "function")
      window.openModal(t, `<div class="modal-note">The ${esc(t)} page has not been published yet. It will be added before launch.</div>`);
  }

  // ---------- actions ----------
  async function register(e) {
    e.preventDefault();
    const name = $("rgName").value.trim().replace(/\s+/g, " "), email = $("rgEmail").value.trim().toLowerCase(),
          phone = $("rgPhone").value.trim(), country = $("rgCountry").value, ref = $("rgRef").value.trim(), p1 = $("rgPass").value, p2 = $("rgPass2").value,
          agreed = $("rgTerms").classList.contains("on");
    const err = m => { say("rgMsg", m); return false; };
    if (name.length < 2) return err("Please enter your full name.");
    if (!isEmail(email)) return err("Please enter a valid email address.");
    const pd = normPhone(phone); if (pd.length < 10 || pd.length > 15) return err("Please enter a valid mobile number.");
    if (!window.ZenvyroCountries.list.some(c => c.name === country)) return err("Please select your country.");
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(ref)) return err("A valid Referral Code is required.");
    const promoList = jget(localStorage, "zenvyro_promo_v1", []), promo = Array.isArray(promoList) ? promoList.find(p => p && p.code === ref.toUpperCase()) : null;
    if (promo) { const nw = Date.now(); if (!promo.on || (promo.start && nw < promo.start) || (promo.end && nw > promo.end)) return err("This promo code is not active."); if (promo.max && (promo.used || 0) >= promo.max) return err("This promo code has reached its limit."); }
    const pi = passwordIssue(p1, { name, email }); if (pi) return err(pi);
    if (p1 !== p2) return err("Passwords do not match.");
    if (!agreed) return err("Please agree to the Terms & Conditions and Privacy Policy.");
    const all = users(), dev = deviceRec();
    if (dev.user && all[dev.user]) return err("This device already has an account. Please log in.");
    if (findUser(email) || findUser(phone)) return err("An account with this email or mobile number already exists.");
    const btn = $("rgBtn"); btn.disabled = true; say("rgMsg", "Creating your account…", true);
    try {
      const h = await hashPw(p1);
      const key = "u" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
      all[key] = { name, email, phone, salt: h.salt, hash: h.hash, memberId: newId(all), country, refCode: ref, promo: promo ? promo.code : "", createdAt: Date.now() };
      if (!jset(localStorage, UKEY, all)) throw new Error("store");
      if (promo) { promo.used = (promo.used || 0) + 1; jset(localStorage, "zenvyro_promo_v1", promoList); }
      dev.user = key; jset(localStorage, DKEY, dev);
      try { localStorage.setItem(REF_KEY, ref); } catch (x) {}
      startSession(key, true);
      ["rgPass", "rgPass2"].forEach(i => { $(i).value = ""; });
    } catch (x) {
      say("rgMsg", x.message === "secure" ? "Your browser can't create accounts on this connection. Open the site over HTTPS." : "Could not create the account. Please try again.");
    }
    btn.disabled = false;
  }

  async function login(e) {
    e.preventDefault();
    const idv = $("lgId").value.trim(), pw = $("lgPass").value;
    if (!idv || !pw) return say("lgMsg", "Enter your email or mobile number and password.");
    const f = jget(localStorage, FKEY, { n: 0, until: 0 });
    if (f.until > Date.now()) return say("lgMsg", "Too many attempts. Try again in " + Math.ceil((f.until - Date.now()) / 1000) + " seconds.");
    const btn = $("lgBtn"); btn.disabled = true; say("lgMsg", "");
    try {
      const hit = findUser(idv);
      let okay = false;
      if (hit) { const h = await hashPw(pw, hit.u.salt); okay = same(h.hash, hit.u.hash); }
      else await hashPw(pw); // keep timing similar
      if (!okay) {
        f.n = (f.n || 0) + 1; if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; }
        jset(localStorage, FKEY, f);
        say("lgMsg", "Incorrect email/mobile number or password.");
      } else {
        jset(localStorage, FKEY, { n: 0, until: 0 });
        startSession(hit.key, $("lgRem").classList.contains("on"));
        $("lgPass").value = "";
      }
    } catch (x) {
      say("lgMsg", x.message === "secure" ? "Your browser can't log in on this connection. Open the site over HTTPS." : "Could not log in. Please try again.");
    }
    btn.disabled = false;
  }

  // used by the Account page (account.js looks for window.ZENVYRO_AUTH)
  window.ZENVYRO_AUTH = {
    passwordIssue,
    async verifyPassword(pw) {   // true only when pw is the logged-in member's login password (used by the Transaction Password reset)
      const s = getSession(), all = users(), u = s && all[s.k];
      if (!u || !pw) return false;
      const h = await hashPw(String(pw), u.salt);
      return same(h.hash, u.hash);
    },
    logout() { clearSession(); stack = []; go("login", false); open(); return Promise.resolve(); },
    async changePassword(oldPw, newPw) {
      const s = getSession(), all = users(), u = s && all[s.k];
      if (!u) throw new Error("no session");
      const o = await hashPw(oldPw, u.salt);
      if (!same(o.hash, u.hash)) throw new Error("wrong password");
      const pi = passwordIssue(newPw, { name: u.name, email: u.email }); if (pi) throw new Error(pi);
      const n = await hashPw(newPw); u.salt = n.salt; u.hash = n.hash;
      if (!jset(localStorage, UKEY, all)) throw new Error("store");
    }
  };

  function init() {
    root = document.createElement("div"); root.id = "zvAuth";
    root.innerHTML = html.replace("__WALLET__", WALLET).replace("__SHIELD__", SHIELD);
    document.body.appendChild(root);

    root.addEventListener("click", e => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.go) { if (t.classList.contains("bk")) { if (stack.length) back(stack.pop()); } else go(t.dataset.go); return; }
      if (t.dataset.eye) { const i = $(t.dataset.eye), show = i.type === "password"; i.type = show ? "text" : "password"; t.innerHTML = ic(show ? "eye" : "eyeoff"); t.setAttribute("aria-label", show ? "Hide password" : "Show password"); return; }
      if (t.dataset.doc) { doc(t.dataset.doc); return; }
      if (t.dataset.soc) { say("lgMsg", t.dataset.soc + " sign-in isn't connected yet. Please log in with your email or mobile number."); return; }
      if (t.id === "rgTerms" || t.id === "lgRem") { const on = !t.classList.contains("on"); t.classList.toggle("on", on); t.setAttribute("aria-checked", on); return; }
      if (t.id === "rgInfo") { if (typeof window.openModal === "function") window.openModal("Referral Code", '<div class="modal-note">A referral code is required to register. Ask the member who invited you for the code shown on their Refer &amp; Earn page. You can also open their invite link and the code is filled in for you.</div>'); return; }
      if (t.id === "lgForgot") { if (typeof window.openModal === "function") window.openModal("Forgot Password", '<div class="modal-note">Resetting a password by email or SMS needs a server, which is not connected yet. For now, please contact support.</div>'); return; }
    });
    root.querySelectorAll(".scr").forEach(f => Array.from(f.children).forEach((c, i) => c.style.setProperty("--i", i)));
    $("rgPass").addEventListener("input", pwMeter);
    ["rgName", "rgEmail"].forEach(i => $(i).addEventListener("input", () => { if ($("rgPass").value) pwMeter(); }));
    $("zvaReg").addEventListener("submit", register);
    $("zvaLog").addEventListener("submit", login);
    $("rgRef").addEventListener("input", () => $("rgRefBox").classList.toggle("valid", /^[A-Za-z0-9_-]{3,32}$/.test($("rgRef").value.trim())));
    try {
      let r = new URLSearchParams(location.search).get("ref");
      if (!(r && /^[A-Za-z0-9_-]{3,32}$/.test(r))) r = localStorage.getItem(REF_KEY);
      if (r) { $("rgRef").value = r; $("rgRef").dispatchEvent(new Event("input")); }
    } catch (e) {}

    const s = getSession();
    if (s && users()[s.k]) { startSession(s.k, !!jget(localStorage, SKEY, null)); return; }
    clearSession();
    const none = !Object.keys(users()).length;
    let fromLink = false;
    try { const r = new URLSearchParams(location.search).get("ref"); fromLink = !!(r && /^[A-Za-z0-9_-]{3,32}$/.test(r)); } catch (e) {}
    go(fromLink || none ? "register" : "login", false); open(); // a referral link opens Register with the code filled in
  }
  const WALLET = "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", SHIELD = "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";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
