/* Zenvyro — Tasks page (the "Tasks" item in the bottom menu, where Mining used to be; Mining stays on Home under "Mining Overview").
   No admin approval is needed anywhere. A task is done only when the system itself sees it was really done:
     checkin  : the daily check-in, the welcome bonus. It starts the day the member JOINED (day 1 = sign-up day) and runs 7 days:
                0.003, 0.006, 0.009, 0.01, 0.02, 0.04, 0.06 ZNV. After day 7 it is finished (the admin can set a daily amount for later days; 0 = ends).
     referral : done when the member really has `need` referrals (read from the referral system).
     telegram : "Join" opens the Telegram group or channel, "Verify" asks the server whether this member really joined (Telegram getChatMember).
                Joined: the Claim button appears right on the task. Not joined: nothing is completed and no reward is paid.
     link     : visit-only tasks (open a page or link in the app). Claim unlocks after `wait` seconds.
   The admin adds, edits and removes tasks and fixes each task's ZNV reward in Admin > Tasks. The list is saved in this browser for now ("zenvyro_tasks_cfg_v1").
   Backend (Supabase) hooks, nothing on the page has to change:
     - window.ZENVYRO_TASKS_ENDPOINT : JSON URL, an array of tasks or { tasks, schedule, after } (polled every 60 s), or call ZenvyroTasks.set(...)
     - window.ZENVYRO_JOINED         : the member's sign-up date (ISO). The login code already sets it from the account's createdAt.
     - window.ZENVYRO_TG_VERIFY = async (taskId) => true | false   (or window.ZENVYRO_TG_ENDPOINT, a URL that gets POST { task, member } and answers { joined: true|false })
       The server must do the real check: the Telegram bot (an admin of the group or channel) calls getChatMember for the member's linked Telegram account.
       The bot token never goes in the browser. Until it is connected, Verify says so and the task stays open.
       window.ZENVYRO_TASKS_DEMO_VERIFY = true only simulates a successful check, to look at the screen. Never turn it on for real members.
     - window.ZENVYRO_TASK_CLAIM = async (id) => true | false   so the server pays the reward (the demo credit is skipped then)
   Task fields: id, type "daily" | "once", icon "cal" | "user" | "chat" | "gem", title, desc, reward (ZNV), kind "referral" | "telegram" | "link",
   need (referrals), wait (seconds), go "invite" | "community" | "market" | "board" | an https link, chat (Telegram group or channel, for the server). */
(() => {
  "use strict";
  const KEY = "zenvyro_tasks_v1", CKEY = "zenvyro_tasks_cfg_v1";
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const r2 = n => Math.round(n * 100) / 100;
  const u = n => `calc(${r2(n)} * var(--u))`;
  const z = n => `max(10px, ${u(n)})`;
  const dnum = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const day = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  const fz = n => (+n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  const jg = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const js = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const SCHEDULE = [0.003, 0.006, 0.009, 0.01, 0.02, 0.04, 0.06], AFTER = 0;   // 7 days of welcome bonus, then it ends (the admin may set a later daily amount)
  const DEMO = [   // the same defaults live in admin-tasks.js
    { id: "invite", type: "once", icon: "user", title: "Invite a Friend", desc: "Get 1 friend to join with your referral link.", reward: 0.2, kind: "referral", need: 1, go: "invite" },
    { id: "community", type: "once", icon: "chat", title: "Join the Community", desc: "Open the community links and join us.", reward: 0.1, kind: "link", wait: 15, go: "community" },
    { id: "market", type: "once", icon: "gem", title: "Explore the NFT Marketplace", desc: "Open the marketplace and have a look.", reward: 0.05, kind: "link", wait: 15, go: "market" }
  ];
  let SRV = null;   // set by the backend (ZenvyroTasks.set / ZENVYRO_TASKS_ENDPOINT): { tasks, schedule, after }
  const cfg = () => {
    const c = jg(CKEY, {}) || {}, s = SRV || {}, w = Array.isArray(window.ZENVYRO_TASKS) && window.ZENVYRO_TASKS.length ? { tasks: window.ZENVYRO_TASKS } : {};
    const sch = [s, w, c].map(x => x.schedule).find(a => Array.isArray(a) && a.length === 7 && a.every(v => +v >= 0));
    const aft = [s, w, c].map(x => x.after).find(v => v != null && +v >= 0);
    return { tasks: [s, w, c].map(x => x.tasks).find(a => Array.isArray(a)) || DEMO, schedule: (sch || SCHEDULE).map(Number), after: aft != null ? +aft : AFTER };
  };
  const list = () => cfg().tasks.filter(t => t && t.id && t.title && ["referral", "telegram", "link"].includes(t.kind));
  let st = (() => { const o = jg(KEY, {}) || {}; return { done: o.done || {}, visited: o.visited || {}, verified: o.verified || {}, cidays: o.cidays || {}, first: o.first || 0 }; })();
  const save = () => js(KEY, st);
  let root = null, lastHtml = "", busy = false;

  /* ---- day numbers and the first-week check-in ---- */
  const joinDay = () => {
    if (window.ZENVYRO_JOINED) { const d = new Date(window.ZENVYRO_JOINED); if (!isNaN(d)) return dnum(d); }
    if (!st.first) { st.first = dnum(new Date()); save(); }
    return st.first;
  };
  const dayIdx = () => Math.max(1, dnum(new Date()) - joinDay() + 1);
  const ciReward = () => { const c = cfg(), i = dayIdx(); return i <= 7 ? c.schedule[i - 1] : c.after; };

  const refCount = () => (window.ZenvyroReferral && window.ZenvyroReferral.count ? +window.ZenvyroReferral.count() || 0 : 0);
  const isDone = t => { const r = st.done[t.id]; return !!r && (t.type !== "daily" || r.day === day()); };
  const visit = t => { const v = st.visited[t.id]; return v && (t.type !== "daily" || v.day === day()) ? v : null; };
  const waitLeft = t => { const v = visit(t); return v ? Math.max(0, Math.ceil(((+t.wait || 15) * 1000 - (Date.now() - v.ts)) / 1000)) : 0; };
  function stateOf(t) {
    if (isDone(t)) return "done";
    if (t.kind === "referral") return refCount() >= (+t.need || 1) ? "claim" : "go";
    if (t.kind === "telegram") { const v = st.verified[t.id]; if (v && (t.type !== "daily" || v.day === day())) return "claim"; return visit(t) ? "verify" : "go"; }
    if (!visit(t)) return "go";
    return waitLeft(t) > 0 ? "wait" : "claim";
  }

  const IC = {
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M9 15l2.2 2.2L15.5 13"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.5" cy="8" r="3.5"/><path d="M3 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M18.5 8v6M15.5 11h6"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4"/></svg>',
    gem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 5 3-5M12 9v11"/></svg>',
    coin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.4c-.4-.9-1.4-1.4-2.8-1.4-1.6 0-2.6.8-2.6 1.9 0 2.6 5.6 1.3 5.6 3.9 0 1.1-1.1 1.9-2.8 1.9-1.5 0-2.6-.6-3-1.6M12 6.5V8M12 16v1.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  function injectCss() {
    if ($("tkCss")) return;
    const s = document.createElement("style"); s.id = "tkCss";
    s.textContent = `
#zvTasks{--u:calc(min(100vw,560px)/414);position:fixed;inset:0;z-index:4;display:none;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;color:#fff;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;
padding:calc(${u(14)} + env(safe-area-inset-top,0px)) ${u(14)} calc(120px + env(safe-area-inset-bottom,0px));background:radial-gradient(ellipse at 50% 0,#211052 0,#09071c 44%,#050511 100%)}
#zvTasks.open{display:block}
#zvTasks *{box-sizing:border-box}
#zvTasks .tk{max-width:560px;margin:0 auto}
#zvTasks h1{margin:${u(6)} 0 0;font-size:${u(26)};line-height:${u(32)};font-weight:800;letter-spacing:-.3px}
#zvTasks .sub{margin:${u(4)} 0 ${u(16)};font-size:${z(13)};color:#b9aef0}
#zvTasks .bd{position:relative}
#zvTasks .bd:before{content:"";position:absolute;inset:0;border-radius:inherit;padding:${u(1.5)};background:var(--bd,linear-gradient(135deg,#b58cff,#3b1aa0 45%,#8a4dff));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;pointer-events:none}
#zvTasks .sm{display:flex;align-items:center;gap:${u(14)};padding:${u(14)} ${u(16)};border-radius:${u(22)};background:linear-gradient(120deg,#240a6a 0%,#0a0430 45%,#100650 100%);box-shadow:0 0 ${u(16)} #8a3dff55,inset 0 0 ${u(18)} #6a1be855;--bd:linear-gradient(120deg,#ffe0f0,#e060f8 18%,#8a3aff 40%,#4a22d0 65%,#ff9dff)}
#zvTasks .ring{position:relative;flex:none;width:${u(62)};height:${u(62)}}
#zvTasks .ring svg{width:100%;height:100%;transform:rotate(-90deg)}
#zvTasks .ring circle{fill:none;stroke-width:6;stroke-linecap:round}
#zvTasks .ring .tr{stroke:#2a1a78}#zvTasks .ring .pg{stroke:url(#tkg);transition:stroke-dashoffset .5s}
#zvTasks .ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:${z(15)};font-weight:800}
#zvTasks .sm .tx{flex:1;min-width:0}
#zvTasks .sm small{display:block;font-size:${z(11.5)};color:#b9aef0}
#zvTasks .sm strong{display:block;margin-top:${u(3)};font-size:${u(22)};line-height:${u(27)};font-weight:800;color:#ffc72c;white-space:nowrap}
#zvTasks .sm span{display:block;margin-top:${u(2)};font-size:${z(11.5)};color:#cfc8ee}
#zvTasks h2{margin:${u(22)} 0 ${u(10)} ${u(4)};font-size:${z(12)};letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:#a99bd9}
#zvTasks .c{display:flex;align-items:center;gap:${u(12)};margin:0 0 ${u(11)};padding:${u(12)} ${u(12)} ${u(12)} ${u(12)};border-radius:${u(18)};background:linear-gradient(150deg,#0b0538,#03011f 60%,#0a0440);box-shadow:0 0 ${u(12)} #5a2cd033,inset 0 0 ${u(14)} #4a1fc044;--bd:linear-gradient(135deg,#7a4ad0,#2a1070 40%,#4a22b0 70%,#9a62f0)}
#zvTasks .c.dn{opacity:.78}
#zvTasks .ti{flex:none;display:grid;place-items:center;width:${u(44)};height:${u(44)};border-radius:50%;color:#d9c2ff;background:radial-gradient(circle at 35% 28%,#4a2aa8,#1a0c5a 70%);border:1px solid #6a4ad8;box-shadow:0 0 ${u(12)} #6a3ce066}
#zvTasks .ti svg{width:${u(22)};height:${u(22)}}
#zvTasks .c.dn .ti{color:#4ef0b0;border-color:#1b8a64}
#zvTasks .m{flex:1;min-width:0}
#zvTasks .m b{display:block;font-size:${z(13.5)};line-height:1.25;font-weight:700}
#zvTasks .m span{display:block;margin-top:${u(3)};font-size:${z(11)};line-height:1.35;color:#b7a7f0}
#zvTasks .m em{display:inline-block;margin-top:${u(6)};padding:${u(2)} ${u(9)};border-radius:99px;border:1px solid #8a6a1b;background:#2d2208;font-style:normal;font-size:${z(10.5)};font-weight:700;color:#ffc72c}
#zvTasks .pb{height:${u(5)};margin-top:${u(7)};border-radius:99px;background:#1c1260;overflow:hidden}
#zvTasks .pb i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#8d42ff,#e060f8)}
#zvTasks .b{flex:none;min-width:${u(76)};height:${u(34)};padding:0 ${u(12)};border-radius:99px;border:0;font-family:inherit;font-size:${z(12)};font-weight:700;color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent;display:flex;align-items:center;justify-content:center;gap:${u(4)}}
#zvTasks .b svg{width:${u(14)};height:${u(14)}}
#zvTasks .b.go{background:#160a52;border:1.3px solid #6a4ad8}
#zvTasks .b.claim{background:linear-gradient(90deg,#e03ffc,#8c20fb 50%,#4e82fc);box-shadow:0 0 ${u(14)} #8a3dff77}
#zvTasks .b.done{background:#082d22;border:1.3px solid #1b8a64;color:#4ef0b0;pointer-events:none}
#zvTasks .b[disabled]{opacity:.6;pointer-events:none}
#zvTasks .nt{margin:${u(14)} ${u(4)} 0;font-size:${z(11)};line-height:1.5;color:#8f8bd0}
#zvTasks .zt{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-width:88vw;background:#211747;border:1px solid #6e42cc;color:#fff;padding:12px 18px;border-radius:14px;font-size:14px;line-height:1.4;text-align:center;display:none}
#zvTasks .wk{margin:0 0 ${u(4)};padding:${u(14)};border-radius:${u(22)};background:linear-gradient(150deg,#240a6a 0%,#0a0430 55%,#100650 100%);box-shadow:0 0 ${u(16)} #8a3dff55,inset 0 0 ${u(18)} #6a1be855;--bd:linear-gradient(135deg,#d8a0ff,#6a2cf0 45%,#e060f8)}
#zvTasks .wh{display:flex;align-items:center;justify-content:space-between;margin:0 0 ${u(4)}}
#zvTasks .wh b{font-size:${z(14.5)};font-weight:800}
#zvTasks .wh span{font-size:${z(11)};font-weight:700;color:#ffc72c}
#zvTasks .wk p{margin:0 0 ${u(10)};font-size:${z(11)};line-height:1.4;color:#b9aef0}
#zvTasks .wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:${u(5)};margin:0 0 ${u(12)}}
#zvTasks .d{display:flex;flex-direction:column;align-items:center;gap:${u(3)};min-width:0;padding:${u(8)} 0 ${u(7)};border-radius:${u(12)};border:1px solid #3a2a88;background:#0d0640;text-align:center}
#zvTasks .d small{font-size:${z(9.5)};color:#a99bd9;font-weight:600}
#zvTasks .d b{font-size:${z(10)};font-weight:800;color:#fff;white-space:nowrap}
#zvTasks .d i{width:${u(15)};height:${u(15)};display:grid;place-items:center;font-style:normal;color:#4ef0b0}
#zvTasks .d i svg{width:100%;height:100%}
#zvTasks .d.done{border-color:#1b8a64;background:#082d22}
#zvTasks .d.now{border-color:#e060f8;background:linear-gradient(160deg,#4a1a9a,#1c0a5a);box-shadow:0 0 ${u(10)} #b44cff88}
#zvTasks .d.miss{opacity:.4}#zvTasks .d.up{opacity:.85}
#zvTasks .wk .b{width:100%;height:${u(38)}}
#zvTasks .b.wait,#zvTasks .b.rv{background:#1c1260;border:1.3px solid #4a3a98;color:#b9aef0;pointer-events:none}
#zvTasks .b.sub{background:linear-gradient(90deg,#6a2cf0,#3a6aff);box-shadow:0 0 ${u(12)} #5a4cff77}
#zvTasks .m em.rj{margin-left:${u(6)};border-color:#a8283f;background:#2d0c14;color:#ff7a90}
.zv-tkf{display:block;width:100%;margin:12px 0 10px;padding:12px 14px;border-radius:14px;border:1px solid #5a3ad0;background:#06011d;color:#fff;font-family:inherit;font-size:16px;outline:0;box-sizing:border-box}
.zv-tkb{display:block;width:100%;height:44px;border:0;border-radius:99px;background:linear-gradient(90deg,#e03ffc,#8c20fb 50%,#4e82fc);color:#fff;font-family:inherit;font-size:15px;font-weight:700;cursor:pointer}
#zvTasks .zt.on{display:block}
#zvTasks .c.ck{flex-wrap:wrap}
#zvTasks .wk{display:flex;gap:${u(6)};flex-basis:100%;width:100%;margin-top:${u(10)}}
#zvTasks .wk i{flex:1;min-width:0;text-align:center;font-style:normal;padding:${u(6)} 0 ${u(5)};border-radius:${u(10)};border:1px solid #3a2a88;background:#0d0645;font-size:${z(9.5)};line-height:1.25;color:#b7a7f0}
#zvTasks .wk i b{display:block;margin-top:${u(2)};font-size:${z(10)};font-weight:800;color:#fff}
#zvTasks .wk i.on{border-color:#e060f8;background:#2a0f6e;box-shadow:0 0 ${u(10)} #b04dff77}
#zvTasks .wk i.ok{border-color:#1b8a64;background:#082d22;color:#4ef0b0}#zvTasks .wk i.ok b{color:#4ef0b0}
#zvTasks .wk i.ms{opacity:.45}
#zvTasks .b.wait{background:#160a52;border:1.3px solid #4a3a98;color:#b9aef0;pointer-events:none}`;
    document.head.appendChild(s);
  }

  function html() {
    const L = list(), c = cfg(), idx = dayIdx(), ciDone = isDone({ id: "checkin", type: "daily" }), rew = ciReward();
    const showCi = idx <= 7 || c.after > 0, total = L.length + (showCi ? 1 : 0), dn = L.filter(isDone).length + (showCi && ciDone ? 1 : 0), pct = total ? dn / total : 0;
    const earned = Object.keys(st.done).reduce((a, k) => { const r = st.done[k]; return a + (r && r.day === day() ? (+r.amt || 0) : 0); }, 0);
    const C = 2 * Math.PI * 26, off = C * (1 - pct);
    const week = idx <= 7 ? `<div class="wk">${c.schedule.map((v, i) => { const n = i + 1, cl = st.cidays[n] ? "ok" : n === idx ? "on" : n < idx ? "ms" : ""; return `<i class="${cl}">Day ${n}<b>${st.cidays[n] ? "✓" : "+" + v}</b></i>`; }).join("")}</div>` : "";
    const ci = `<article class="c bd ck${ciDone ? " dn" : ""}"><span class="ti">${IC.cal}</span><div class="m"><b>Daily Check-in</b><span>${idx <= 7 ? "Day " + idx + " of 7 · your welcome bonus" : "Check in once every day."}</span><em>+${fz(rew)} ZNV</em></div>` +
      (ciDone ? `<button class="b done" type="button" disabled>${IC.ok}Claimed</button>` : `<button class="b claim" type="button" data-tk="claim" data-id="checkin">Claim</button>`) + week + "</article>";
    const card = t => {
      const s = stateOf(t), need = +t.need || 1, rc = refCount(), tg = t.kind === "telegram";
      const lab = { go: tg ? "Join" : "Go", claim: "Claim", verify: "Verify" };
      const btn = s === "done" ? `<button class="b done" type="button" disabled>${IC.ok}Claimed</button>`
        : s === "wait" ? `<button class="b wait" type="button" disabled>Wait ${waitLeft(t)}s</button>`
        : `<button class="b ${s === "claim" ? "claim" : "go"}" type="button" data-tk="${s}" data-id="${esc(t.id)}">${lab[s]}</button>`;
      const bar = t.kind === "referral" && s !== "done" ? `<div class="pb"><i style="width:${Math.min(100, rc / need * 100)}%"></i></div>` : "";
      const hint = tg && s === "verify" ? " Join first, then press Verify." : tg && s === "claim" ? " Verified. You joined." : "";
      return `<article class="c bd${s === "done" ? " dn" : ""}"><span class="ti">${IC[t.icon] || IC.gem}</span><div class="m"><b>${esc(t.title)}</b><span>${esc(t.desc)}${t.kind === "referral" ? " (" + Math.min(rc, need) + " / " + need + ")" : ""}${hint}</span><em>+${fz(t.reward)} ZNV</em>${bar}</div>${btn}</article>`;
    };
    const daily = L.filter(t => t.type === "daily"), once = L.filter(t => t.type !== "daily");
    return `<div class="tk"><h1>Tasks</h1><p class="sub">Complete tasks and earn ZNV.</p>
      <div class="sm bd"><div class="ring"><svg viewBox="0 0 62 62"><defs><linearGradient id="tkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b46bff"/><stop offset="1" stop-color="#ff7ad8"/></linearGradient></defs><circle class="tr" cx="31" cy="31" r="26"/><circle class="pg" cx="31" cy="31" r="26" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/></svg><b>${Math.round(pct * 100)}%</b></div>
        <div class="tx"><small>Earned today</small><strong>+${fz(earned)} ZNV</strong><span>${dn} of ${total} tasks completed</span></div></div>
      ${showCi || daily.length ? "<h2>Daily tasks</h2>" : ""}${showCi ? ci : ""}${daily.map(card).join("")}${once.length ? "<h2>One-time tasks</h2>" + once.map(card).join("") : ""}
      <p class="nt">A task is completed only after the system sees it was really done. No one needs to approve it. Reward amounts are demo values for now.</p></div><div class="zt" id="tkToast" role="status"></div>`;
  }

  let tt = 0;
  const say = m => { const e = $("tkToast"); if (!e) { if (typeof window.toast === "function") window.toast(m); return; } e.textContent = m; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), 2600); };
  function render() {
    if (!root || !root.classList.contains("open")) return;
    const h = html(); if (h === lastHtml) return; lastHtml = h;
    const keep = root.scrollTop; root.innerHTML = h; root.scrollTop = keep;
  }
  function openTasks() {
    injectCss();
    if (!root) { root = document.createElement("div"); root.id = "zvTasks"; root.setAttribute("role", "region"); root.setAttribute("aria-label", "Tasks"); document.body.appendChild(root); }
    root.classList.add("open"); root.scrollTop = 0; lastHtml = ""; render();
  }
  function closeTasks() { if (root) root.classList.remove("open"); }

  function openTarget(t) {
    const g = t.go;
    if (g === "invite" && typeof window.zvhInvite === "function") window.zvhInvite();
    else if (g === "community" && typeof window.zvhCommunity === "function") window.zvhCommunity();
    else if (g === "market" && typeof window.zvOpenMarket === "function") window.zvOpenMarket();
    else if (g === "board" && typeof window.zvhBoard === "function") window.zvhBoard();
    else if (/^https:\/\//.test(g || "")) window.open(g, "_blank", "noopener");
  }
  function go(t) {
    openTarget(t);
    if ((t.kind === "link" || t.kind === "telegram") && !visit(t)) { st.visited[t.id] = { ts: Date.now(), day: day() }; save(); }   // the wait starts now
    render();
  }
  async function pay(id, amt) {   // the demo credit; with a backend the server pays instead
    if (typeof window.ZENVYRO_TASK_CLAIM === "function") return !!(await window.ZENVYRO_TASK_CLAIM(id));
    if (window.ZenvyroMining && window.ZenvyroMining.addZeny) window.ZenvyroMining.addZeny(+amt || 0);
    return true;
  }
  async function claim(id) {
    if (busy) return;
    const isCi = id === "checkin", t = isCi ? { id: "checkin", type: "daily", kind: "checkin" } : list().find(x => x.id === id);
    if (!t) return;
    if (isCi && !(ciReward() > 0)) return say("The welcome bonus has ended");
    if (isCi ? isDone(t) : stateOf(t) !== "claim") return say(isCi ? "Already checked in today" : "Finish the task first");   // never paid unless really done
    busy = true;
    try {
      const amt = isCi ? ciReward() : +t.reward || 0, di = dayIdx();
      if (!(await pay(id, amt))) return say("Could not claim. Please try again.");
      st.done[id] = { ts: Date.now(), day: day(), amt }; if (isCi) st.cidays[di] = true; save(); render();
      say("+" + fz(amt) + " ZNV added to your balance" + (isCi && di <= 7 ? " (Day " + di + ")" : ""));
    } catch (e) { say("Could not claim. Please try again."); }
    finally { busy = false; }
  }
  // Telegram: the server checks that this member really joined. Joined: Claim appears. Not joined, or no server yet: nothing is completed.
  async function tgCheck(t) {
    if (typeof window.ZENVYRO_TG_VERIFY === "function") return !!(await window.ZENVYRO_TG_VERIFY(t.id));
    if (window.ZENVYRO_TG_ENDPOINT) { const r = await fetch(window.ZENVYRO_TG_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: t.id, member: (window.ZENVYRO_USER && window.ZENVYRO_USER.memberId) || "" }) }); if (!r.ok) return null; const j = await r.json(); return !!(j && j.joined); }
    if (window.ZENVYRO_TASKS_DEMO_VERIFY === true) return true;   // screen test only
    return null;
  }
  async function verify(id) {
    if (busy) return;
    const t = list().find(x => x.id === id); if (!t || t.kind !== "telegram" || stateOf(t) !== "verify") return;
    busy = true; say("Checking Telegram...");
    try {
      const r = await tgCheck(t);
      if (r === true) { st.verified[t.id] = { ts: Date.now(), day: day() }; save(); render(); say("Verified! You can claim your reward now"); }
      else if (r === false) say("We could not find you in the group yet. Join it first, then press Verify again.");
      else say("The automatic Telegram check is not connected yet. It works once the server is connected.");
    } catch (e) { say("Could not check right now. Please try again."); }
    finally { busy = false; }
  }

  function set(x) { if (Array.isArray(x)) SRV = Object.assign({}, SRV, { tasks: x }); else if (x && typeof x === "object") SRV = Object.assign({}, SRV, x); render(); }
  async function pull() { const ep = window.ZENVYRO_TASKS_ENDPOINT; if (!ep) return; try { const r = await fetch(ep, { cache: "no-store", headers: { Accept: "application/json" } }); if (r.ok) set(await r.json()); } catch (e) {} }

  function init() {
    window.ZenvyroTasks = { set, list, open: openTasks, refresh: pull };
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("#zvTasks [data-tk]"); if (!b) return;
      const a = b.dataset.tk, id = b.dataset.id;
      if (a === "claim") claim(id);
      else if (a === "verify") verify(id);
      else { const t = list().find(x => x.id === id); if (t) go(t); }
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
    addEventListener("storage", () => render());
    addEventListener("load", () => {
      const o = window.showSection;
      window.showSection = function (name) { if (name === "tasks") { openTasks(); return; } closeTasks(); return typeof o === "function" ? o.apply(this, arguments) : undefined; };
      const n = window.navActive;
      window.navActive = function (el) { const r = typeof n === "function" ? n.apply(this, arguments) : undefined; if (el && !/Tasks/.test(el.textContent || "")) closeTasks(); return r; };
    });
    pull(); setInterval(pull, 60000);
    setInterval(() => { if (!document.hidden) render(); }, 1000);   // the "Wait 12s" countdown and the daily reset
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
