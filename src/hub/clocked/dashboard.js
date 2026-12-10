import { DASHBOARD_CSS, escapeHtml, navHeader, faviconLink, svgIcon, svgIconLabel, bottomNavHtml } from "../../shared/dashboard-layout.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const CLOCK_OUT_AFTER_MS = 9 * 60 * 60 * 1000;

// CSS khusus halaman /hub/clocked (badge pill status, tombol Clock In/Out di-center, Duration
// nggak wrap 2 baris) - dipisah dari DASHBOARD_CSS karena cuma relevan di halaman ini.
const CLOCKED_PAGE_CSS = `
  .clocked-reminder-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .clocked-reminder-banner .card-label { display: flex; align-items: center; gap: 8px; }
  .clocked-action-row { margin: 12px auto 0; display: flex; justify-content: center; width: min(240px, 100%); }
  .clocked-action-row button { width: 100%; }
  .mode-pill {
    display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
    font-size: 12px; font-weight: 600; --pill: var(--c-clock);
    background: color-mix(in srgb, var(--pill) var(--hub-tint), transparent); color: var(--pill);
    white-space: nowrap;
  }
  .mode-pill .svg-icon { width: 13px; height: 13px; margin: 0; }
  .mode-pill.mode-wfh { --pill: var(--c-spend); }
  .mode-pill.mode-off { --pill: var(--c-rest); }
  .clocked-main-card { padding-top: 18px; padding-bottom: 18px; }

  /* ---------- Ringkasan bulan ini ---------- */
  .ck-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .ck-stat {
    background: var(--glass-list-bg); border: 1px solid var(--glass-list-border); border-radius: 12px;
    padding: 10px 12px; min-width: 0;
  }
  .ck-stat-label { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--text-dim); text-transform: uppercase; letter-spacing: .04em; }
  .ck-stat-label .svg-icon { width: 12px; height: 12px; margin: 0; }
  .ck-stat-value { font-size: 18px; font-weight: 700; margin-top: 2px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ck-stat-value small { font-size: 12px; font-weight: 500; color: var(--text-muted); margin-left: 2px; }
  @media (max-width: 520px) { .ck-stats { grid-template-columns: repeat(2, 1fr); } }

  /* ---------- History per minggu ---------- */
  .ck-week { margin-top: 18px; }
  .ck-week-head {
    display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
    padding: 0 4px 6px; font-size: 12.5px;
  }
  .ck-week-title { font-weight: 600; color: var(--text); }
  .ck-week-meta { color: var(--text-dim); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ck-list {
    background: var(--glass-list-bg); border: 1px solid var(--glass-list-border); border-radius: 14px; overflow: hidden;
  }
  .ck-row {
    --ck: var(--c-clock);
    display: flex; align-items: center; gap: 12px; padding: 10px 14px;
    border-top: 1px solid var(--glass-list-border);
  }
  .ck-row:first-child { border-top: none; }
  .ck-row.mode-wfh { --ck: var(--c-spend); }
  .ck-row.mode-off { --ck: var(--c-rest); }
  .ck-row.mode-off .ck-main, .ck-row.mode-off .ck-date { opacity: .7; }
  .ck-row.is-today { background: color-mix(in srgb, var(--ck) 8%, transparent); }
  .ck-date {
    flex-shrink: 0; width: 42px; height: 42px; border-radius: 10px; display: flex; flex-direction: column;
    align-items: center; justify-content: center; line-height: 1.05;
    background: color-mix(in srgb, var(--ck) var(--hub-tint), transparent); color: var(--ck);
  }
  .ck-dow { font-size: 9.5px; font-weight: 700; letter-spacing: .06em; }
  .ck-day { font-size: 16px; font-weight: 700; }
  .ck-main { flex: 1; min-width: 0; }
  .ck-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .ck-times { font-size: 13px; font-variant-numeric: tabular-nums; color: var(--text); white-space: nowrap; }
  .ck-times .ck-arrow { color: var(--text-dim); margin: 0 3px; }
  .ck-note { font-size: 12.5px; color: var(--text-muted); }
  .ck-warn { font-size: 12px; color: var(--warning); }
  .ck-bar { height: 5px; border-radius: 999px; background: var(--hub-track); overflow: hidden; margin-top: 7px; }
  .ck-bar span { display: block; height: 100%; border-radius: 999px; background: var(--ck); }
  .ck-bar.met span { background: var(--success); }
  .ck-dur { flex-shrink: 0; text-align: right; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ck-dur.muted { color: var(--text-dim); font-weight: 500; }
  .ck-dur.met { color: var(--success); }
  .ck-live { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--ck); font-weight: 600; }
  .ck-live::before {
    content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor;
    animation: ck-pulse 1.6s ease-in-out infinite;
  }
  @keyframes ck-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
  .ck-empty { padding: 18px; text-align: center; color: var(--text-dim); font-size: 13px; }
`;

const MODE_ICON = { WFO: "building", WFH: "home", OFF: "umbrella" };
const MODE_LABEL = { WFO: "WFO", WFH: "WFH", OFF: "Off" };
const MODE_DESCRIPTION = { WFO: "Work from office", WFH: "Work from home", OFF: "Day off" };

// variasi wording buat countdown - biar nggak monoton, dipilih sekali per page load (server-side),
// sama pola-nya kayak GREETINGS di hub/router.js / budgetFlavorText di spending
const COUNTDOWN_PHRASES = [
  "You can go home in",
  "Freedom in",
  "Hang tight —",
  "Counting down:",
  "Almost there,",
  "Clocking out in",
];

function pickCountdownPhrase() {
  return COUNTDOWN_PHRASES[Math.floor(Math.random() * COUNTDOWN_PHRASES.length)];
}

// rotating wording buat ajakan clock-in/mark WFH/off, sama pola-nya kayak COUNTDOWN_PHRASES
const MODE_PHRASES = {
  WFO: ["Scheduled WFO today", "Ready to clock in?", "Off to the office?", "Time to punch in", "Let's get to work"],
  WFH: ["Working from home today?", "Comfy clothes, let's go", "WFH mode: on", "Home office, engage"],
  OFF: ["Enjoy your day off!", "No work today?", "Take it easy today", "Well-deserved break?"],
};

function pickModePhrase(mode) {
  const options = MODE_PHRASES[mode] || [];
  return options[Math.floor(Math.random() * options.length)] || "";
}

function todayDefaultMode() {
  const day = dayOfWeekWib();
  if ([1, 2, 4].includes(day)) return "WFO";
  if (day === 6 || day === 7) return "OFF";
  return "WFH";
}

const MODE_ACTION = { WFO: "/hub/clocked/clock-in", WFH: "/hub/clocked/mark-day", OFF: "/hub/clocked/mark-day" };
const MODE_BUTTON_LABEL = { WFO: "Clock In", WFH: "Mark WFH", OFF: "Mark Day Off" };

// Tombol besar utama, dipakai bareng di kartu Hub & halaman /hub/clocked (state "belum ada log").
function bigActionButtonHtml(mode, { stopPropagation = false } = {}) {
  const hidden = mode !== "WFO" ? `<input type="hidden" name="mode" value="${mode}">` : "";
  return `<form method="POST" action="${MODE_ACTION[mode]}" class="clocked-action-row" ${stopPropagation ? `onclick="event.stopPropagation()"` : ""}>
    ${hidden}
    <button type="submit" class="btn-primary btn-wide-short">${svgIconLabel(MODE_ICON[mode], MODE_BUTTON_LABEL[mode])}</button>
  </form>`;
}

function toWibTime(isoString) {
  const wib = new Date(new Date(isoString).getTime() + WIB_OFFSET_MS);
  return wib.toISOString().slice(11, 16);
}

function formatDuration(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${h}h ${m}m ${s}s`;
}

// Format ringkas buat tabel HISTORY (tanpa detik) - biar kolom Duration selalu muat 1 baris,
// nggak kepotong jadi "9h 4m / 29s" kayak formatDuration() yang nyertain detik.
function formatDurationShort(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

// dayOfWeekWib: Senin=1 ... Minggu=7 (konsisten sama convention di fitur lain)
function dayOfWeekWib() {
  const wib = new Date(Date.now() + WIB_OFFSET_MS);
  return wib.getUTCDay() || 7;
}

function modeIconLabel(mode) {
  return `<span class="mode-pill mode-${String(mode).toLowerCase()}">${svgIcon(MODE_ICON[mode] || MODE_ICON.WFO, { size: 13 })}${MODE_LABEL[mode] || mode}</span>`;
}

function countdownScript(elId, btnId, targetMs) {
  return `<script>
    (function () {
      const el = document.getElementById(${JSON.stringify(elId)});
      const btn = ${btnId ? `document.getElementById(${JSON.stringify(btnId)})` : "null"};
      if (!el) return;
      const target = ${targetMs};
      function tick() {
        const diff = target - Date.now();
        if (diff <= 0) {
          el.textContent = "Ready to go home! 🎉";
          if (btn) btn.disabled = false;
          return false;
        }
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        el.textContent = h + "h " + m + "m " + s + "s";
        return true;
      }
      if (tick()) {
        const interval = setInterval(function () { if (!tick()) clearInterval(interval); }, 1000);
      }
    })();
  </script>`;
}

// ---------- Hub card: ringkas & interaktif (1 tombol default sesuai hari), TAPI kartu-nya
// sendiri bukan link kayak Calories/Spending - persis behavior awal. ----------

export function clockedHubCardHtml(todayLog) {
  if (!todayLog) {
    const mode = todayDefaultMode();
    return {
      html: `<div class="card-sub">${pickModePhrase(mode)}</div>
             ${bigActionButtonHtml(mode, { stopPropagation: true })}`,
      script: "",
    };
  }

  if (todayLog.work_mode !== "WFO") {
    const mode = todayLog.work_mode;
    return {
      html: `<div class="card-value">${MODE_LABEL[mode] || mode} today</div>
             <div class="card-sub">${svgIconLabel(MODE_ICON[mode] || MODE_ICON.WFO, MODE_DESCRIPTION[mode] || "")}</div>`,
      script: "",
    };
  }

  if (todayLog.clock_out_at) {
    const durationMs = new Date(todayLog.clock_out_at) - new Date(todayLog.clock_in_at);
    return {
      html: `<div class="card-value">✅ ${formatDuration(durationMs)}</div>
             <div class="card-sub">${toWibTime(todayLog.clock_in_at)} → ${toWibTime(todayLog.clock_out_at)}</div>`,
      script: "",
    };
  }

  const targetMs = new Date(todayLog.clock_in_at).getTime() + CLOCK_OUT_AFTER_MS;
  const ready = Date.now() >= targetMs;
  return {
    html: `
      <div class="card-value" id="clocked-hub-countdown">${ready ? "Ready to go home! 🎉" : formatDuration(targetMs - Date.now())}</div>
      <div class="card-sub">In at ${toWibTime(todayLog.clock_in_at)}</div>
      <form method="POST" action="/hub/clocked/clock-out" style="margin-top:6px;" onclick="event.stopPropagation()">
        <button type="submit" class="btn-primary btn-wide-short" id="clocked-hub-out-btn" ${ready ? "" : "disabled"}>Clock Out</button>
      </form>`,
    script: countdownScript("clocked-hub-countdown", "clocked-hub-out-btn", targetMs),
  };
}

// ---------- Halaman /hub/clocked: status (dipercantik, di-center) + section override yang
// SELALU ada (Clock In/Mark WFH/Mark Day Off) biar bisa diganti kapan aja - mis. salah pencet
// WFO padahal maunya WFH, atau WFO dadakan pas defaultnya WFH/libur. ----------

function overrideButton(mode, action, label) {
  const hidden = mode !== "WFO" ? `<input type="hidden" name="mode" value="${mode}">` : "";
  return `<form method="POST" action="${action}" style="margin:0;">
    ${hidden}
    <button type="submit" class="btn-secondary btn-sm">${label}</button>
  </form>`;
}

// Cuma nampilin opsi yang BEDA dari excludeMode (mode hari ini yang lagi aktif, atau default
// hari ini kalau belum ada log sama sekali - biar nggak dobel sama tombol besar di atasnya).
// Kalau semua 3 opsi ditampilin termasuk yang lagi aktif (di-disable), user bisa nyangka
// tombolnya error/nggak ngerespon pas diklik.
function overrideSectionHtml(excludeMode, { label = "Change today to" } = {}) {
  const options = [
    { mode: "WFO", label: svgIconLabel(MODE_ICON.WFO, "WFO") },
    { mode: "WFH", label: svgIconLabel(MODE_ICON.WFH, "WFH") },
    { mode: "OFF", label: svgIconLabel(MODE_ICON.OFF, "Off") },
  ].filter((o) => o.mode !== excludeMode);

  if (!options.length) return "";

  return `
    <div class="card-sub" style="margin-top:14px; margin-bottom:6px; text-align:center;">${label}</div>
    <div class="button-row" style="justify-content:center; gap:8px;">
      ${options.map((o) => overrideButton(o.mode, MODE_ACTION[o.mode], o.label)).join("")}
    </div>`;
}

export function clockedFullCardHtml(todayLog) {
  let statusHtml;
  let script = "";

  if (!todayLog) {
    const mode = todayDefaultMode();
    statusHtml = `
      <div style="text-align:center;">
        <div class="card-sub" style="margin-bottom:2px;">${pickModePhrase(mode)}</div>
        ${bigActionButtonHtml(mode)}
      </div>`;
    return { html: statusHtml + overrideSectionHtml(mode, { label: "Or, log today as" }), script };
  } else if (todayLog.work_mode !== "WFO") {
    statusHtml = `<div class="card-value" style="text-align:center;">${modeIconLabel(todayLog.work_mode)} today</div>`;
  } else if (todayLog.clock_out_at) {
    const durationMs = new Date(todayLog.clock_out_at) - new Date(todayLog.clock_in_at);
    statusHtml = `
      <div style="text-align:center;">
        <div class="card-value">✅ ${formatDuration(durationMs)}</div>
        <div class="card-sub">${toWibTime(todayLog.clock_in_at)} → ${toWibTime(todayLog.clock_out_at)}</div>
      </div>`;
  } else {
    const targetMs = new Date(todayLog.clock_in_at).getTime() + CLOCK_OUT_AFTER_MS;
    const ready = Date.now() >= targetMs;
    statusHtml = `
      <div style="text-align:center;">
        ${ready ? "" : `<div class="card-sub" style="margin-bottom:2px;">${pickCountdownPhrase()}</div>`}
        <div class="card-value" id="clocked-countdown">${ready ? "Ready to go home! 🎉" : formatDuration(targetMs - Date.now())}</div>
        <div class="card-sub" style="margin-top:2px;">In at ${toWibTime(todayLog.clock_in_at)}</div>
        <form method="POST" action="/hub/clocked/clock-out" class="clocked-action-row">
          <button type="submit" class="btn-primary btn-wide-short" id="clocked-out-btn" ${ready ? "" : "disabled"}>Clock Out</button>
        </form>
      </div>`;
    script = countdownScript("clocked-countdown", "clocked-out-btn", targetMs);
  }

  return { html: statusHtml + overrideSectionHtml(todayLog?.work_mode), script };
}

// ---------- History: ringkasan bulan ini + list dikelompokkan per minggu (Senin-Minggu) ----------

const WEEKDAYS_SHORT = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function todayKeyWib() {
  return new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function shiftDateKey(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function weekStartKey(dateKey) {
  const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay() || 7;
  return shiftDateKey(dateKey, 1 - dow);
}

// durasi kerja (ms) - hari ini yang belum clock out dihitung sampai sekarang
function workedMs(log, todayKey) {
  if (log.work_mode !== "WFO" || !log.clock_in_at) return 0;
  if (log.clock_out_at) return new Date(log.clock_out_at) - new Date(log.clock_in_at);
  if (log.work_date === todayKey) return Math.max(0, Date.now() - new Date(log.clock_in_at));
  return 0;
}

// menit sejak 00:00 WIB, buat rata-rata jam masuk
function wibMinutesOfDay(isoString) {
  const wib = new Date(new Date(isoString).getTime() + WIB_OFFSET_MS);
  return wib.getUTCHours() * 60 + wib.getUTCMinutes();
}

function statTileHtml(icon, label, value) {
  return `<div class="ck-stat">
    <div class="ck-stat-label">${svgIcon(icon, { size: 12 })}${label}</div>
    <div class="ck-stat-value">${value}</div>
  </div>`;
}

function monthSummaryHtml(logs, todayKey) {
  const monthPrefix = todayKey.slice(0, 7);
  const monthLogs = logs.filter((l) => l.work_date.startsWith(monthPrefix));
  const count = (mode) => monthLogs.filter((l) => l.work_mode === mode).length;
  const doneWfo = monthLogs.filter((l) => l.work_mode === "WFO" && l.clock_in_at && l.clock_out_at);
  const avgDay = doneWfo.length
    ? formatDurationShort(doneWfo.reduce((sum, l) => sum + workedMs(l, todayKey), 0) / doneWfo.length)
    : "—";
  const ins = monthLogs.filter((l) => l.work_mode === "WFO" && l.clock_in_at);
  let avgIn = "—";
  if (ins.length) {
    const mins = Math.round(ins.reduce((sum, l) => sum + wibMinutesOfDay(l.clock_in_at), 0) / ins.length);
    avgIn = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }
  const days = (n) => `${n}<small>day${n === 1 ? "" : "s"}</small>`;

  return `<div class="section-header"><h2>This Month · ${MONTHS_SHORT[Number(todayKey.slice(5, 7)) - 1]}</h2></div>
    <div class="ck-stats">
      ${statTileHtml(MODE_ICON.WFO, "Office", days(count("WFO")))}
      ${statTileHtml(MODE_ICON.WFH, "WFH", days(count("WFH")))}
      ${statTileHtml("clock", "Avg day", avgDay)}
      ${statTileHtml("arrowRight", "Avg in", avgIn)}
    </div>`;
}

function weekTitle(weekKey, todayKey) {
  const thisWeek = weekStartKey(todayKey);
  if (weekKey === thisWeek) return "This week";
  if (weekKey === shiftDateKey(thisWeek, -7)) return "Last week";
  const start = new Date(`${weekKey}T00:00:00Z`);
  const end = new Date(`${shiftDateKey(weekKey, 6)}T00:00:00Z`);
  const sm = MONTHS_SHORT[start.getUTCMonth()];
  const em = MONTHS_SHORT[end.getUTCMonth()];
  return sm === em
    ? `${start.getUTCDate()} – ${end.getUTCDate()} ${em}`
    : `${start.getUTCDate()} ${sm} – ${end.getUTCDate()} ${em}`;
}

function historyRowHtml(log, todayKey) {
  const d = new Date(`${log.work_date}T00:00:00Z`);
  const isToday = log.work_date === todayKey;
  const mode = log.work_mode;
  let mainHtml;
  let durHtml;

  if (mode !== "WFO") {
    mainHtml = `<div class="ck-top">${modeIconLabel(mode)}<span class="ck-note">${MODE_DESCRIPTION[mode] || ""}</span></div>`;
    durHtml = `<div class="ck-dur muted">—</div>`;
  } else {
    const ms = workedMs(log, todayKey);
    const inProgress = isToday && log.clock_in_at && !log.clock_out_at;
    const met = ms >= CLOCK_OUT_AFTER_MS;
    const pct = Math.min(100, Math.round((ms / CLOCK_OUT_AFTER_MS) * 100));
    const inTime = log.clock_in_at ? toWibTime(log.clock_in_at) : "—";
    const outTime = log.clock_out_at ? toWibTime(log.clock_out_at) : inProgress ? "now" : "—";
    const warn = !log.clock_out_at && !inProgress ? `<span class="ck-warn">No clock-out</span>` : "";

    mainHtml = `<div class="ck-top">
        ${modeIconLabel(mode)}
        <span class="ck-times">${inTime}<span class="ck-arrow">→</span>${outTime}</span>
        ${warn}
      </div>
      ${ms ? `<div class="ck-bar${met ? " met" : ""}"><span style="width:${pct}%"></span></div>` : ""}`;
    durHtml = inProgress
      ? `<div class="ck-dur"><span class="ck-live">${formatDurationShort(ms)}</span></div>`
      : ms
        ? `<div class="ck-dur${met ? " met" : ""}">${formatDurationShort(ms)}</div>`
        : `<div class="ck-dur muted">—</div>`;
  }

  return `<div class="ck-row mode-${mode.toLowerCase()}${isToday ? " is-today" : ""}">
    <div class="ck-date"><span class="ck-dow">${WEEKDAYS_SHORT[d.getUTCDay()]}</span><span class="ck-day">${d.getUTCDate()}</span></div>
    <div class="ck-main">${mainHtml}</div>
    ${durHtml}
  </div>`;
}

function historyHtml(logs, todayKey) {
  if (!logs.length) return `<div class="ck-list"><div class="ck-empty">No history yet.</div></div>`;

  const weeks = new Map();
  for (const log of logs) {
    const key = weekStartKey(log.work_date);
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(log);
  }

  return [...weeks.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([weekKey, weekLogs]) => {
      weekLogs.sort((a, b) => b.work_date.localeCompare(a.work_date));
      const office = weekLogs.filter((l) => l.work_mode === "WFO").length;
      const wfh = weekLogs.filter((l) => l.work_mode === "WFH").length;
      const total = weekLogs.reduce((sum, l) => sum + workedMs(l, todayKey), 0);
      const meta = [
        office ? `${office} office` : "",
        wfh ? `${wfh} WFH` : "",
        total ? formatDurationShort(total) : "",
      ].filter(Boolean).join(" · ");
      return `<div class="ck-week">
        <div class="ck-week-head"><span class="ck-week-title">${weekTitle(weekKey, todayKey)}</span><span class="ck-week-meta">${meta}</span></div>
        <div class="ck-list">${weekLogs.map((l) => historyRowHtml(l, todayKey)).join("")}</div>
      </div>`;
    })
    .join("");
}

export function renderClockedPage({ logs, flash, todayLog }) {
  const { html: cardHtml, script } = clockedFullCardHtml(todayLog);
  const todayKey = todayKeyWib();

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Clocked!</title>
${faviconLink("/icons/clocked.png")}
<style>${DASHBOARD_CSS}</style>
<style>${CLOCKED_PAGE_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("clock", { size: 20 })}</span>`,
      title: "Clocked!",
    })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

    <div class="card glass-card clocked-reminder-banner" style="margin-bottom:12px;">
      <div>
        <div class="card-label">${svgIconLabel("bell", "Reminder Clock In/Out", { size: 15 })}</div>
        <div class="card-sub" id="push-status">Checking notification status...</div>
      </div>
      <button type="button" class="btn-secondary btn-sm" id="push-toggle-btn" disabled>...</button>
    </div>

    <div class="card glass-card clocked-main-card">${cardHtml}</div>

    ${monthSummaryHtml(logs, todayKey)}

    <div class="section-header"><h2>History</h2></div>
    ${historyHtml(logs, todayKey)}
  </div>
  ${bottomNavHtml("/hub/clocked")}
  ${script}
  ${pushToggleScript()}
</body>
</html>`;
}

// Tombol aktifin/matiin reminder push (Clock In pagi & Clock Out 9 jam). Subscription browser
// disimpan via /push/subscribe-/push/unsubscribe (lihat src/shared/push-router.js), reminder-nya
// sendiri dikirim dari server oleh src/shared/push-scheduler.js.
function pushToggleScript() {
  return `<script>
    (function () {
      function urlBase64ToUint8Array(base64String) {
        const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
        const rawData = atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
        return outputArray;
      }

      const statusEl = document.getElementById("push-status");
      const btn = document.getElementById("push-toggle-btn");

      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        statusEl.textContent = "This browser doesn't support push notifications.";
        return;
      }

      function render(subscribed) {
        statusEl.textContent = subscribed ? "Reminders are on for this device." : "Reminders are off on this device.";
        btn.textContent = subscribed ? "Turn off" : "Turn on";
      }

      navigator.serviceWorker.ready.then(function (reg) {
        let currentSub = null;
        reg.pushManager.getSubscription().then(function (sub) {
          currentSub = sub;
          render(!!sub);
          btn.disabled = false;
        });

        btn.addEventListener("click", function () {
          btn.disabled = true;
          if (currentSub) {
            const endpoint = currentSub.endpoint;
            currentSub.unsubscribe()
              .then(function () {
                return fetch("/push/unsubscribe", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ endpoint: endpoint }),
                });
              })
              .then(function () {
                currentSub = null;
                render(false);
                btn.disabled = false;
              });
            return;
          }

          if (Notification.permission === "denied") {
            statusEl.textContent = "Notifications are blocked. Tap the lock/settings icon next to the URL bar → Permissions → Notifications → Allow, then refresh.";
            btn.disabled = false;
            return;
          }

          navigator.serviceWorker.register("/sw.js")
            .then(function () {
              return Notification.requestPermission();
            })
            .then(function (permission) {
              if (permission === "denied") {
                statusEl.textContent = "Notifications are blocked. Tap the lock/settings icon next to the URL bar → Permissions → Notifications → Allow, then refresh.";
                btn.disabled = false;
                return Promise.reject(null);
              }
              if (permission !== "granted") throw new Error("Notification permission denied.");
              return fetch("/push/public-key").then(function (r) { return r.json(); });
            })
            .then(function (data) {
              // publicKey kosong berarti server belum disetel buat push (VAPID_PUBLIC_KEY/
              // VAPID_PRIVATE_KEY belum di-set di environment) - bedain dari "izin ditolak" biar
              // pesan errornya nggak nyesatin pas penyebabnya sebenarnya di server, bukan di HP.
              if (!data.publicKey) throw new Error("Server isn't configured for push notifications (missing VAPID key).");
              return reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(data.publicKey),
              });
            })
            .then(function (sub) {
              currentSub = sub;
              return fetch("/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(sub),
              });
            })
            .then(function () {
              render(true);
              btn.disabled = false;
            })
            .catch(function (err) {
              if (!err) return;
              console.error(err);
              statusEl.textContent = "Couldn't turn on reminders: " + err.message;
              btn.disabled = false;
            });
        });
      });
    })();
  </script>`;
}
