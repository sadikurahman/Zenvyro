/* Zenvyro Admin — Tasks.
   Two tabs, and no approval work for the admin at all:
     Tasks    : add, edit and delete tasks, and fix how many ZNV each task pays.
                How a task is verified (automatically, by the system):
                  Telegram join : the member joins your group or channel, presses Verify, the server checks it with Telegram. Joined: Claim appears. Not joined: nothing is completed.
                  Referral      : the member must really have N referrals.
                  Open page and wait : visit-only tasks, Claim unlocks after N seconds.
     Check-in : the 7-day welcome bonus (day 1 to day 7, day 1 = the day the member joined) and the amount for later days (0 = the bonus ends after day 7).
   Demo: saved in this browser's localStorage ("zenvyro_tasks_cfg_v1") and read by the member app on this device. With the backend connected these become database rows. */
(() => {
  "use strict";
  const CK = "zenvyro_tasks_cfg_v1";
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const toast = m => { const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2800); };
  const jg = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const js = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const num = n => { const s = (+n).toFixed(6).replace(/0+$/, ""); return s.endsWith(".") ? s.slice(0, -1) : s; };
  const log = m => { if (typeof window.ZVAdminLog === "function") window.ZVAdminLog(m); };

  const SCHEDULE = [0.003, 0.006, 0.009, 0.01, 0.02, 0.04, 0.06], AFTER = 0;
  const DEFAULTS = [   // the same defaults live in tasks.js
    { id: "invite", type: "once", icon: "user", title: "Invite a Friend", desc: "Get 1 friend to join with your referral link.", reward: 0.2, kind: "referral", need: 1, go: "invite" },
    { id: "community", type: "once", icon: "chat", title: "Join the Community", desc: "Open the community links and join us.", reward: 0.1, kind: "link", wait: 15, go: "community" },
    { id: "market", type: "once", icon: "gem", title: "Explore the NFT Marketplace", desc: "Open the marketplace and have a look.", reward: 0.05, kind: "link", wait: 15, go: "market" }
  ];
  const KIND = { telegram: "Telegram join (auto-checked)", referral: "Referral", link: "Open page and wait" };
  const GOS = ["invite", "community", "market", "board"];
  let tab = "tasks", editing = null;   // editing: null | "new" | a task id
  const TGCHAT = /^(@[A-Za-z0-9_]{4,32}|-100\d{5,})$/, TGLINK = /^https:\/\/t\.me\/\S+$/;

  const cfg = () => { const c = jg(CK, {}) || {}; return { tasks: Array.isArray(c.tasks) ? c.tasks.filter(t => t && t.kind !== "manual") : DEFAULTS.map(t => Object.assign({}, t)), schedule: Array.isArray(c.schedule) && c.schedule.length === 7 ? c.schedule.map(Number) : SCHEDULE.slice(), after: c.after != null ? +c.after : AFTER }; };
  const saveCfg = c => js(CK, { tasks: c.tasks, schedule: c.schedule, after: c.after, ts: Date.now() });
  const count = () => 0;   // nothing waits for the admin

  const head = () => { return `<div class="bg" style="grid-template-columns:repeat(2,1fr)">${[["tasks", "Tasks"], ["ci", "Check-in"]].map(([k, l]) => `<button class="sm${tab === k ? " ap" : ""}" data-at="tab" data-t="${k}">${l}</button>`).join("")}</div>`; };

  function listHtml() {
    const c = cfg();
    return head() + (c.tasks.length ? c.tasks.map(t => `<div class="li" style="display:block"><div><b>${esc(t.title)}</b> <span class="tag ok">+${num(t.reward)} ZNV</span>` +
      `<small>${t.type === "daily" ? "Daily" : "One-time"} · ${KIND[t.kind] || t.kind}${t.kind === "referral" ? " · " + (+t.need || 1) + " friend(s)" : ""}${t.kind === "link" ? " · wait " + (+t.wait || 15) + "s" : ""}${t.chat ? " · " + esc(t.chat) : ""}${t.go ? " · " + esc(t.go) : ""}</small>` +
      `<small style="color:#cfc4ff">${esc(t.desc || "")}</small></div><div class="bg" style="grid-template-columns:1fr 1fr;margin-top:8px"><button class="sm" data-at="edit" data-id="${esc(t.id)}">Edit</button><button class="sm red" data-at="del" data-id="${esc(t.id)}">Delete</button></div></div>`).join("") : '<div class="li">No tasks yet</div>') +
      '<button class="pr" data-at="new">+ Add task</button><p class="note">Nothing needs your approval. A member earns a task\'s reward only after the system sees it was really done: Telegram tasks are checked with Telegram, referral tasks with the real referral count, page tasks after the wait time. The 7-day welcome check-in is set in the Check-in tab. Saved on this device for now.</p>';
  }

  function formHtml() {
    const c = cfg(), t = editing === "new" ? { type: "once", icon: "chat", kind: "telegram", reward: 0.1, wait: 15, need: 1 } : (c.tasks.find(x => x.id === editing) || {});
    const sel = (id, opts, v) => `<select class="in" id="${id}">${opts.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${l}</option>`).join("")}</select>`;
    return head() + `<p class="sub">${editing === "new" ? "New task" : "Edit task"}</p>` +
      `<input class="in" id="atT" maxlength="60" placeholder="Task title" value="${esc(t.title || "")}" autocomplete="off">` +
      `<input class="in" id="atD" maxlength="140" placeholder="What the member has to do" value="${esc(t.desc || "")}" style="margin-top:8px" autocomplete="off">` +
      `<p class="sub">Reward (ZNV)</p><input class="in" id="atR" type="number" step="any" min="0" inputmode="decimal" value="${t.reward != null ? t.reward : ""}">` +
      `<p class="sub">How often</p>${sel("atY", [["once", "One-time"], ["daily", "Every day"]], t.type)}` +
      `<p class="sub">How it is verified</p>${sel("atK", [["telegram", "Telegram join (checked automatically)"], ["referral", "Referral (real friends)"], ["link", "Open page and wait (visit only)"]], t.kind)}` +
      `<p class="sub">Link the member opens (for Telegram: https://t.me/yourgroup; or invite / community / market / board)</p><input class="in" id="atG" placeholder="https://t.me/yourgroup" value="${esc(t.go || "")}" autocomplete="off" autocapitalize="off" spellcheck="false">` +
      `<p class="sub">Telegram group or channel to check (for Telegram tasks), like @yourgroup</p><input class="in" id="atH" placeholder="@yourgroup" value="${esc(t.chat || "")}" autocomplete="off" autocapitalize="off" spellcheck="false">` +
      `<p class="sub">Wait seconds (link tasks)</p><input class="in" id="atW" type="number" min="5" max="300" inputmode="numeric" value="${t.wait || 15}">` +
      `<p class="sub">Friends needed (referral tasks)</p><input class="in" id="atN" type="number" min="1" max="1000" inputmode="numeric" value="${t.need || 1}">` +
      `<p class="sub">Icon</p>${sel("atI", [["gem", "Gem"], ["user", "Person"], ["chat", "Chat"], ["cal", "Calendar"]], t.icon)}` +
      '<div class="bg" style="grid-template-columns:1fr 1fr;margin-top:12px"><button class="pr" data-at="save" style="margin:0">Save task</button><button class="sm" data-at="cancel">Cancel</button></div>';
  }

  function ciHtml() {
    const c = cfg();
    return head() + '<p class="sub">First week daily check-in (ZNV). Day 1 is the day the member joined.</p>' +
      c.schedule.map((v, i) => `<div style="display:flex;align-items:center;gap:10px;margin-top:8px"><span style="width:56px;font-size:14px">Day ${i + 1}</span><input class="in" id="atC${i}" type="number" step="any" min="0" inputmode="decimal" value="${v}"></div>`).join("") +
      `<p class="sub">After the first week (ZNV per day, 0 = the bonus ends)</p><input class="in" id="atCA" type="number" step="any" min="0" inputmode="decimal" value="${c.after}">` +
      '<button class="pr" data-at="cisave">Save check-in rewards</button><p class="note">A new member gets these amounts on the first 7 days, counted from the day they joined (0.003, 0.006, 0.009, 0.01, 0.02, 0.04, 0.06 to begin with). After day 7 the check-in ends, unless you put an amount in "After the first week" (0 = it ends). Saved on this device for now.</p>';
  }

  const body = () => (editing ? formHtml() : tab === "ci" ? ciHtml() : listHtml());
  const page = () => ["Tasks", body()];
  const paint = () => { const t = $("#shT"), b = $("#shB"); if (!t || !b) return; t.textContent = "Tasks"; b.innerHTML = body(); $("#sheet").dataset.k = "tasks"; };
  const val = id => { const e = $("#" + id); return e ? e.value.trim() : ""; };

  function saveTask() {
    const c = cfg(), title = val("atT");
    if (!title) return toast("Write a title");
    const reward = parseFloat(val("atR")); if (!(reward >= 0) || reward > 1e6) return toast("Enter the reward in ZNV");
    const kind = val("atK"), go = val("atG"), chat = val("atH");
    if (kind === "telegram" && !TGLINK.test(go)) return toast("Telegram tasks need the group link, like https://t.me/yourgroup");
    if (kind === "telegram" && !TGCHAT.test(chat)) return toast("Write the group or channel name to check, like @yourgroup");
    if (kind === "link" && !(/^https:\/\/\S+$/.test(go) || GOS.includes(go))) return toast("Page tasks need an https link or one of: " + GOS.join(", "));
    if (go && !(/^https:\/\/\S+$/.test(go) || GOS.includes(go))) return toast("Link must start with https:// or be one of: " + GOS.join(", "));
    const t = { id: editing === "new" ? "t" + Date.now().toString(36) : editing, type: val("atY") === "daily" ? "daily" : "once", icon: val("atI") || "gem", title: title.slice(0, 60), desc: val("atD").slice(0, 140), reward: Math.round(reward * 1e6) / 1e6, kind: ["telegram", "referral", "link"].includes(kind) ? kind : "link" };
    if (go) t.go = go;
    if (t.kind === "telegram") t.chat = chat;
    if (t.kind === "link") t.wait = Math.min(300, Math.max(5, parseInt(val("atW"), 10) || 15));
    if (t.kind === "referral") t.need = Math.min(1000, Math.max(1, parseInt(val("atN"), 10) || 1));
    const i = c.tasks.findIndex(x => x.id === t.id); if (i >= 0) c.tasks[i] = t; else c.tasks.push(t);
    if (!saveCfg(c)) return toast("Could not save");
    log("Task " + (i >= 0 ? "edited" : "added") + ": " + t.title + " (+" + t.reward + " ZNV)"); toast("Task saved. Members see it now");
    editing = null; paint();
  }
  function delTask(id) {
    const c = cfg(), t = c.tasks.find(x => x.id === id); if (!t) return;
    if (!confirm('Delete the task "' + t.title + '"?')) return;
    c.tasks = c.tasks.filter(x => x.id !== id); saveCfg(c); log("Task deleted: " + t.title); toast("Task deleted"); paint();
  }
  function saveCi() {
    const c = cfg(), v = [];
    for (let i = 0; i < 7; i++) { const x = parseFloat(val("atC" + i)); if (!(x >= 0) || x > 1e6) return toast("Check the Day " + (i + 1) + " amount"); v.push(x); }
    const a = parseFloat(val("atCA")); if (!(a >= 0) || a > 1e6) return toast("Check the amount after the first week");
    c.schedule = v; c.after = a; if (!saveCfg(c)) return toast("Could not save");
    log("Check-in rewards changed"); toast("Check-in rewards saved"); paint();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-at]"); if (!b) return; const a = b.dataset.at;
    if (a === "tab") { tab = b.dataset.t; editing = null; paint(); }
    else if (a === "new") { editing = "new"; paint(); } else if (a === "edit") { editing = b.dataset.id; paint(); }
    else if (a === "cancel") { editing = null; paint(); } else if (a === "save") saveTask();
    else if (a === "del") delTask(b.dataset.id); else if (a === "cisave") saveCi();
  });
  window.ZVAdminTasks = { page, count };
})();
