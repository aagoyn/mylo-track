import { DASHBOARD_CSS, escapeHtml, navHeader, faviconLink, svgIcon, svgIconLabel, themeToggleHtml, bottomNavHtml } from "../shared/dashboard-layout.js";
import { clockedHubCardHtml } from "./clocked/dashboard.js";
import { grindHubCardHtml, raceCountdownInfo } from "./grind/dashboard.js";
import { grindHubLevelStripHtml, grindLevelScript, GRIND_LEVEL_CSS, GRIND_HUB_LEVEL_CSS } from "./grind/leveling.js";
import { CLOCK_OUT_AFTER_MS } from "./clocked/supabase.js";

// Semua halaman/mini-app sekunder yang ada di src/ (selain Calories/Spending/Grind yang udah
// kebagian kartu bento + section tersendiri di atas) - lihat masing-masing src/hub/<nama>/router.js
// buat route persisnya. Grind sendiri nggak diulang di sini.
const MINI_APPS = [
  { icon: "shieldCheck", label: "Vault", href: "/hub/vault", accent: "var(--c-vault)" },
  { icon: "clock", label: "Clocked!", href: "/hub/clocked", accent: "var(--c-clock)" },
  { icon: "smile", label: "Mood", href: "/hub/mood", accent: "var(--c-mood)" },
  // jarang dipakai (cek data Des 2026) - disembunyikan di "More apps" biar Hub fokus
  { icon: "sparkle", label: "Skincare", href: "/hub/skincare", accent: "var(--c-skin)", more: true },
  { icon: "book", label: "Journal", href: "/hub/journal", accent: "var(--c-journal)", more: true },
  { icon: "heart", label: "Wishlist", href: "/hub/wishlist", accent: "var(--c-wish)", more: true },
];

// Launcher ala home screen HP - ikon bulat berwarna (warna per fitur) + label kecil di bawahnya.
function launcherTileHtml(app) {
  return `<a class="launcher-app" href="${app.href}" style="--fa:${app.accent}">
      <span class="launcher-icon">${svgIcon(app.icon, { size: 22 })}</span>
      <span class="launcher-label">${escapeHtml(app.label)}</span>
    </a>`;
}

function miniAppsGridHtml() {
  const mainTiles = MINI_APPS.filter((a) => !a.more).map(launcherTileHtml).join("");
  const moreApps = MINI_APPS.filter((a) => a.more);
  const moreHtml = moreApps.length
    ? `<details class="launcher-more">
        <summary>More apps (${moreApps.length})</summary>
        <div class="launcher-grid">${moreApps.map(launcherTileHtml).join("")}</div>
      </details>`
    : "";
  return `<div class="card glass-card hub-card launcher-card"><div class="launcher-grid">${mainTiles}</div>${moreHtml}</div>`;
}

// ---------- This Week strip (full-width, below the 2x2 bento grid, directly above GRIND) ----------
// Compact weekly snapshot pulling from the same source as Schedule This Week on /hub/grind
// (weekPlans = real plans merged with virtual default Gym/Badminton plans, see
// injectDefaultGymPlans) - rendered here as 7 day-dots + 3 metrics + an "Up Next" row, instead of
// repeating another 2x2 grid.
const WEEK_DOT_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

// "done" = solid accent fill, "skipped" = muted grey with a small strike mark, "planned" = dashed
// outline (upcoming), "empty" = bare outline (no plan that day at all).
function weekDayDotsHtml(dayStates, todayKey) {
  return dayStates
    .map((d, i) => {
      const isToday = d.dateKey === todayKey;
      const cls = ["week-day-dot", `week-day-dot-${d.state}`, isToday ? "week-day-dot-today" : ""]
        .filter(Boolean)
        .join(" ");
      const mark = d.state === "done" ? "✓" : d.state === "skipped" ? "–" : "";
      return `<span class="week-day ${isToday ? "week-day-is-today" : ""}" title="${d.dateKey}">
        <span class="week-day-letter">${WEEK_DOT_LETTERS[i]}</span>
        <span class="${cls}">${mark}</span>
      </span>`;
    })
    .join("");
}

// Quick-action pill on the "Up Next" row - the plan there is always still PENDING (not completed
// yet, see findUpNextPlan in hub/router.js), so the button always reads as an action to take
// ("Log"/"Done"), never a checkmark. Virtual Gym/Badminton plans (no plan.id yet) link to their
// respective page/form, a real REST plan completes in place (POST, redirects to /hub/grind), any
// other plan type opens the quick-logger on /hub/grind to record the result.
function upNextActionHtml(plan) {
  if (plan.virtual && plan.session_type === "GYM") {
    return `<a class="week-strip-action-pill" href="/hub/grind?form=gym&split=${encodeURIComponent(plan.sub_type || "")}" onclick="event.stopPropagation()">Log →</a>`;
  }
  if (plan.virtual && ["EASY", "QUALITY", "LONG RUN"].includes(plan.session_type)) {
    return `<a class="week-strip-action-pill" href="/hub/grind?form=run&subtype=${encodeURIComponent(plan.sub_type || "")}#today-logger" onclick="event.stopPropagation()">Log →</a>`;
  }
  if (plan.virtual && plan.session_type === "BADMINTON") {
    return `<a class="week-strip-action-pill" href="/hub/grind?form=badminton#today-logger" onclick="event.stopPropagation()">Log →</a>`;
  }
  if (plan.session_type === "REST") {
    return `<form method="POST" action="/hub/grind/plan/${plan.id}/complete-rest" style="margin:0;" onclick="event.stopPropagation()"><button type="submit" class="week-strip-action-pill">Done →</button></form>`;
  }
  return `<a class="week-strip-action-pill" href="/hub/grind?complete=${plan.id}#today-logger" onclick="event.stopPropagation()">Log →</a>`;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function thisWeekStripHtml(thisWeek, todayKey) {
  const { weekRangeLabel, dayStates, sessionsLabel, kmLabel, spendLabel } = thisWeek;

  return `<div class="card glass-card hub-card week-strip" style="--fa:var(--accent); cursor:pointer;" onclick="location.href='/hub/grind'">
    <div class="week-strip-top">
      <span class="week-strip-label">${escapeHtml(weekRangeLabel)}</span>
    </div>
    <div class="week-day-dots">${weekDayDotsHtml(dayStates, todayKey)}</div>
    <div class="week-strip-metrics">
      <div class="week-stat"><b>${escapeHtml(sessionsLabel.replace(/ Sessions$/, ""))}</b><span>sessions</span></div>
      <div class="week-stat"><b>${escapeHtml(kmLabel)}</b><span>run</span></div>
      <div class="week-stat"><b>${escapeHtml(spendLabel)}</b><span>spent</span></div>
    </div>
  </div>`;
}

// Baris "Up Next" di bawah kartu Grind - sesi PENDING berikutnya minggu ini (plan yang udah tampil
// di kartu hari ini dikecualiin di router, lihat GET /hub). Hari ditulis kalau bukan hari ini.
const UPNEXT_TYPE_LABEL = {
  EASY: "Easy Run", QUALITY: "Quality Run", "LONG RUN": "Long Run", "RACE DAY": "Race Day",
  GYM: "Gym", BADMINTON: "Badminton", REST: "Rest", SWIM: "Swim", TENNIS: "Tennis",
};
function upNextRowHtml(upNextPlan, todayKey) {
  if (!upNextPlan) {
    return `<div class="week-strip-upnext">
      <span class="week-strip-upnext-label">Up Next</span>
      <span class="week-strip-upnext-title" style="color:var(--text-dim); font-weight:500;">All caught up this week</span>
    </div>`;
  }
  const day =
    upNextPlan.plan_date === todayKey
      ? "Today"
      : WEEKDAY_SHORT[new Date(`${upNextPlan.plan_date}T00:00:00Z`).getUTCDay()];
  return `<div class="week-strip-upnext">
    <span class="week-strip-upnext-label">Up Next</span>
    <span class="week-strip-upnext-title">${escapeHtml(upNextPlan.title || UPNEXT_TYPE_LABEL[upNextPlan.session_type] || upNextPlan.session_type)}${upNextPlan.target_distance_km ? ` · ${upNextPlan.target_distance_km} km` : ""}</span>
    <span class="week-strip-time-badge">${day}${upNextPlan.scheduled_time ? ` · ${upNextPlan.scheduled_time}` : ""}</span>
    ${upNextActionHtml(upNextPlan)}
  </div>`;
}

function formatRupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

const ACTIVITY_ACCENT = {
  spend: "var(--c-spend)",
  cal: "var(--c-cal)",
  mood: "var(--c-mood)",
  journal: "var(--c-journal)",
  grind: "var(--c-grind)",
};

// Recent sebagai timeline vertikal - titik warna sesuai fitur asal (lihat ACTIVITY_ACCENT).
function activityRow({ kind, title, subtitle, time }) {
  return `
    <div class="tl-row" style="--fa:${ACTIVITY_ACCENT[kind] || "var(--accent)"}">
      <div class="activity-main">
        <div class="activity-title">${escapeHtml(title || "")}</div>
        ${subtitle ? `<div class="activity-subtitle">${escapeHtml(subtitle)}</div>` : ""}
      </div>
      ${time ? `<div class="activity-time">${time}</div>` : ""}
    </div>`;
}

function formatRupiahSigned(amount) {
  const sign = amount < 0 ? "-" : "";
  return `${sign}${formatRupiah(Math.abs(amount))}`;
}

// Chips 1-tap buat transaksi yang sering berulang (lihat getFrequentExpenses di
// spending/supabase.js) - klik chip langsung submit tanpa perlu ngetik ulang, lihat
// quickExpenseScript. data-text formatnya "deskripsi jumlah" (langsung kebaca parseExpenseInputs).
function frequentChipsHtml(frequentExpenses) {
  if (!frequentExpenses.length) return "";
  const chips = frequentExpenses
    .map(
      (f) =>
        `<button type="button" class="freq-chip chip-btn" data-text="${escapeHtml(f.description)} ${f.amount}">${escapeHtml(f.description)} · ${formatRupiah(f.amount)}</button>`
    )
    .join("");
  return `<div class="freq-chip-row">${chips}</div>`;
}

// CSS khusus halaman /hub (FAB Quick Expense + dialog-nya) - sengaja ditaruh di sini, BUKAN di
// shared/dashboard-layout.js, biar nggak nular ke halaman lain yang nggak butuh FAB ini sama
// sekali (lihat juga grind/dashboard.js buat FAB Import Plan, pola yang sama tapi terpisah).
const HUB_PAGE_CSS = `
  /* Ruang kosong ekstra di bawah biar konten terakhir (nav bawah dst) nggak ketutupan FAB "+ Rp"
     yang posisinya fixed melayang di pojok kanan bawah. */
  .container { padding-bottom: calc(144px + env(safe-area-inset-bottom)); }

  /* Warna/blur FAB (gradasi + kaca) datang dari .fab-btn (shared) - di sini cuma posisi/ukuran. */
  .hub-fab {
    position: fixed; bottom: calc(84px + env(safe-area-inset-bottom)); right: 20px; z-index: 40;
    display: inline-flex; align-items: center; justify-content: center;
    padding: 14px 22px; border-radius: 999px;
    color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; font-family: inherit;
  }

  /* ---------- Header ---------- */
  .hub-greeting { font-family: "Fraunces", Georgia, "Times New Roman", serif; font-size: clamp(1.6rem, 6vw, 2.2rem); letter-spacing: -.01em; margin-top: 6px; }

  /* ---------- Layout: 1 kolom di HP, 2 kolom di desktop ----------
     .hub-col pakai display:contents di HP biar urutan section bisa diatur pakai order
     (Grind naik ke atas Recent), terus jadi kolom beneran mulai 900px. */
  .hub-layout { display: flex; flex-direction: column; }
  .hub-col { display: contents; }
  .hub-sec-today { order: 1; } .hub-sec-week { order: 2; } .hub-sec-grind { order: 3; }
  .hub-sec-recent { order: 4; } .hub-sec-mood { order: 5; } .hub-sec-apps { order: 6; }
  .hub-section h2 { margin-top: 26px; }
  .hub-sec-today h2 { margin-top: 0; }
  @media (min-width: 900px) {
    .container { max-width: 1080px; }
    .hub-layout { display: grid; grid-template-columns: 1.1fr 1fr; gap: 0 22px; align-items: start; }
    .hub-col { display: flex; flex-direction: column; }
    .hub-col-right .hub-section:first-child h2 { margin-top: 0; }
  }

  /* ---------- Kartu beraksen: override khusus hub (base .hub-card ada di shared) ---------- */
  .hub-card .card-label { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; margin-bottom: 0; }
  .hub-card .card-value { font-size: 21px; font-weight: 700; margin-top: 10px; letter-spacing: -.01em; }
  .hub-card .card-sub { color: var(--text-muted); }
  .hub-card .card-action-link { color: var(--fa); }
  .hub-card .btn-primary { background: var(--fa); border-color: var(--fa); color: var(--hub-on-accent); }


  .hub-ring-row { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
  .hub-ring { width: 58px; height: 58px; flex-shrink: 0; }
  .hub-ring circle { fill: none; stroke-width: 7; }
  .hub-ring .ring-bg { stroke: var(--hub-track); }
  .hub-ring .ring-fg { stroke: var(--fa); stroke-linecap: round; transform: rotate(-90deg); transform-origin: center; }
  .hub-ring text { fill: var(--text); font-size: 12px; font-weight: 700; }
  .hub-ring-row .card-value { margin-top: 0; font-size: 18px; }
  @media (max-width: 520px) {
    .hub-ring-row { flex-direction: column; align-items: flex-start; gap: 8px; }
    .hub-ring { width: 50px; height: 50px; }
  }

  .hub-pill-danger {
    display: inline-flex; align-items: center; gap: 5px; margin-top: 8px; padding: 3px 10px; border-radius: 999px;
    background: color-mix(in srgb, var(--c-danger) 14%, transparent); color: var(--c-danger); font-size: 12px; font-weight: 600;
  }
  .hub-pill-danger .svg-icon { margin: 0; }

  /* ---------- Status plan Grind (Done/Skipped) ---------- */
  .plan-status-pill {
    display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 4px 11px; border-radius: 999px;
    font-size: 12.5px; font-weight: 700;
  }
  .plan-status-pill .svg-icon { margin: 0; }
  .plan-status-done { background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); color: var(--fa); }
  .plan-status-skipped { background: var(--hub-track); color: var(--text-muted); }
  /* Kartu Grind versi padat (plan hari ini udah Done/Skipped) - hero kecil, pill sebaris judul */
  .grind-hub-compact .plan-hero { margin-bottom: 2px; }
  .grind-hub-compact .plan-hero .icon-badge { width: 38px; height: 38px; border-radius: 12px; }
  .grind-hub-compact .plan-hero-value { font-size: 20px; }
  .grind-hub-compact .plan-hero .plan-status-pill { margin: 0 0 0 auto; }
  .grind-hub-compact .plan-hero-subtype { margin: 2px 0 6px; }

  /* ---------- Banner countdown race (di bawah salam, cuma pas race week) ---------- */
  a.card.race-banner {
    display: flex; align-items: center; gap: 14px; margin: 4px 0 22px; padding: 14px 16px; text-decoration: none; color: var(--text);
  }
  .race-banner-icon {
    width: 44px; height: 44px; border-radius: 14px; flex-shrink: 0; display: grid; place-items: center;
    background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); color: var(--fa);
  }
  .race-banner-icon .svg-icon { margin: 0; }
  .race-banner-main { flex: 1; min-width: 0; }
  .race-banner-kicker { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--fa); }
  .race-banner-title { font-size: 15px; font-weight: 700; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .race-banner-count { text-align: right; flex-shrink: 0; }
  .race-banner-count b { display: block; font-size: 26px; line-height: 1; color: var(--fa); font-variant-numeric: tabular-nums; }
  .race-banner-count span { font-size: 11.5px; color: var(--text-dim); }

  /* ---------- Mood cepat ---------- */
  .mood-quick { display: flex; gap: 6px; margin-top: 12px; }
  .mood-quick form { flex: 1; margin: 0; }
  /* Selector-nya sengaja lebih spesifik dari ".glass-card form button" (shared) biar nggak ketimpa. */
  .glass-card .mood-quick form button {
    width: 100%; margin: 0; filter: none; color: inherit; font-family: inherit; font-size: 22px; line-height: 1; padding: 10px 0; border-radius: 14px; cursor: pointer;
    background: var(--glass-list-bg); border: 1px solid var(--glass-list-border); transition: transform .12s ease, background .12s ease;
  }
  .glass-card .mood-quick form button:hover { transform: scale(1.06); background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); }
  .glass-card .mood-quick form button.is-active { background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); border-color: var(--fa); }

  /* ---------- This Week (di bawah kartu Grind) ---------- */
  .week-strip { display: flex; flex-direction: column; gap: 12px; }
  .week-strip-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .week-strip-label { font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--text-dim); }
  .week-day-dots { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  .week-day { display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .week-day-letter { font-size: 11px; color: var(--text-dim); }
  .week-day-is-today .week-day-letter { color: var(--text); font-weight: 700; }
  .week-day-dot {
    width: 100%; max-width: 38px; aspect-ratio: 1; border-radius: 11px; display: grid; place-items: center;
    border: 1.5px solid var(--hub-track); font-size: 13px; font-weight: 700; color: var(--fa); box-sizing: border-box;
  }
  .week-day-dot-done { background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); border-color: var(--fa); }
  .week-day-dot-planned { border-style: dashed; border-color: color-mix(in srgb, var(--fa) 60%, transparent); }
  .week-day-dot-skipped { background: var(--hub-track); color: var(--text-dim); border-color: transparent; }
  .week-day-dot-today { box-shadow: 0 0 0 3px color-mix(in srgb, var(--fa) 28%, transparent); }
  .week-strip-metrics { display: flex; gap: 18px; }
  .week-stat b { display: block; font-size: 16px; color: var(--text); }
  .week-stat span { font-size: 11.5px; color: var(--text-dim); }
  .week-strip-upnext {
    display: flex; align-items: center; gap: 8px; font-size: 12.5px;
    margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--glass-list-border);
  }
  .week-strip-upnext-label { flex-shrink: 0; color: var(--text-dim); font-weight: 600; }
  .week-strip-upnext-title {
    flex: 1; min-width: 0; font-weight: 600; color: var(--text);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .week-strip-time-badge {
    flex-shrink: 0; font-size: 11px; font-weight: 600; color: var(--text-muted);
    padding: 2px 8px; border-radius: 999px; border: 1px dashed var(--border);
    font-variant-numeric: tabular-nums;
  }
  .week-strip-action-pill {
    flex-shrink: 0; display: inline-flex; align-items: center; gap: 3px;
    padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700;
    background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); color: var(--fa); cursor: pointer; border: none;
    text-decoration: none; font-family: inherit;
  }

  /* ---------- Panel "status window" RPG (kartu Grind + banner race) ----------
     Sengaja selalu gelap (nggak ikut light theme), sama kayak .lvm / halaman /hub/grind. Token warna
     ditimpa lokal di panel biar komponen bawaan (plan-hero, btn, up next) otomatis ikut. */
  .hub-sys-panel {
    --sys-cyan: #5ee7ff; --sys-gold: #ffd86b; --sys-dim: #7d90b5; --sys-race: #ff7ab0;
    --sys-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
    --fa: var(--sys-cyan); --text: #dce8ff; --text-muted: #9fb2d6; --text-dim: #6f82a8;
    --border: rgba(94, 231, 255, .22); --glass-list-border: rgba(94, 231, 255, .14);
    --hub-track: rgba(255, 255, 255, .07); --hub-tint: 18%;
    position: relative; color: var(--text); border-radius: 4px !important;
    backdrop-filter: none; -webkit-backdrop-filter: none;
    background:
      repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, transparent 1px 3px),
      radial-gradient(120% 70% at 50% 0%, rgba(94,231,255,.10), transparent 60%),
      linear-gradient(180deg, #111c33, #0a1120) !important;
    border: 1px solid rgba(94, 231, 255, .3) !important;
    box-shadow: 0 0 0 1px rgba(0,0,0,.35), 0 0 18px rgba(94,231,255,.14), inset 0 0 26px rgba(94,231,255,.05) !important;
  }
  .hub-sys-panel::before { height: 2px; background: linear-gradient(90deg, var(--fa), transparent 70%); box-shadow: 0 0 8px var(--fa); }
  /* 4 siku pojok - digambar pakai background di ::after (nimpa blob glow .hub-card::after). */
  .hub-sys-panel::after {
    content: ""; position: absolute; inset: 0; width: auto; height: auto; border-radius: 0; opacity: 1;
    pointer-events: none; filter: drop-shadow(0 0 3px var(--fa)); --k: var(--fa);
    background:
      linear-gradient(var(--k), var(--k)) left top / 12px 2px no-repeat,
      linear-gradient(var(--k), var(--k)) left top / 2px 12px no-repeat,
      linear-gradient(var(--k), var(--k)) right top / 12px 2px no-repeat,
      linear-gradient(var(--k), var(--k)) right top / 2px 12px no-repeat,
      linear-gradient(var(--k), var(--k)) left bottom / 12px 2px no-repeat,
      linear-gradient(var(--k), var(--k)) left bottom / 2px 12px no-repeat,
      linear-gradient(var(--k), var(--k)) right bottom / 12px 2px no-repeat,
      linear-gradient(var(--k), var(--k)) right bottom / 2px 12px no-repeat;
  }
  .hub-sys-panel.lv-flash { animation: lv-flash 1.4s ease-out; }

  /* Strip level di dalam panel: lepas bingkainya sendiri (biar nggak kotak di dalam kotak). */
  .hub-grind-sys .lvm { background: none; border: 0; border-radius: 0; box-shadow: none; padding: 0 0 12px; margin: 0 0 14px; border-bottom: 1px dashed rgba(94,231,255,.22); }
  .hub-grind-sys .lvm::before, .hub-grind-sys .lvm::after { display: none; }

  /* Plan hari ini = "quest" aktif: judul mono, ikon kotak tajam. */
  .hub-grind-sys .plan-hero .icon-badge {
    width: 42px; height: 42px; border-radius: 4px; color: var(--sys-cyan);
    background: rgba(94,231,255,.08); border: 1px solid rgba(94,231,255,.35); box-shadow: inset 0 0 12px rgba(94,231,255,.12);
  }
  .hub-grind-sys .plan-hero .icon-badge .svg-icon { filter: drop-shadow(0 0 4px var(--sys-cyan)); }
  .hub-grind-sys .plan-hero-value { font: 800 19px/1.15 var(--sys-mono); letter-spacing: .06em; text-transform: uppercase; color: #fff; }
  .hub-grind-sys .plan-hero-unit, .hub-grind-sys .plan-hero-subtype, .hub-grind-sys .card-sub { font-family: var(--sys-mono); }
  .hub-grind-sys .grind-hub-compact .plan-hero-value { font-size: 16px; }
  .hub-grind-sys .plan-status-pill { border-radius: 3px; font-family: var(--sys-mono); text-transform: uppercase; letter-spacing: .08em; font-size: 11px; }
  .hub-grind-sys .empty-state { font-family: var(--sys-mono); color: var(--text-dim); }

  /* Tombol = "command" RPG (sama kayak body.sys-theme .btn-primary di /hub/grind). */
  .hub-grind-sys .btn-primary {
    --b: var(--sys-cyan);
    border-radius: 3px; font-family: var(--sys-mono); font-weight: 800; letter-spacing: .1em; text-transform: uppercase;
    background: linear-gradient(135deg, color-mix(in srgb, var(--b) 35%, #0a1428), color-mix(in srgb, var(--b) 80%, #0a1428)) !important;
    color: #fff !important; border: 1px solid var(--b) !important;
    box-shadow: 0 0 12px color-mix(in srgb, var(--b) 35%, transparent), inset 0 0 12px color-mix(in srgb, var(--b) 25%, transparent);
    text-shadow: 0 0 6px color-mix(in srgb, var(--b) 70%, transparent);
  }
  .hub-grind-sys .btn-primary:hover { filter: brightness(1.15); }
  .hub-grind-sys .btn-primary .svg-icon { filter: drop-shadow(0 0 3px var(--b)); }
  .hub-grind-sys .btn-secondary { border-radius: 3px; font-family: var(--sys-mono); text-transform: uppercase; letter-spacing: .06em; border-color: rgba(94,231,255,.28); color: var(--sys-cyan); background: transparent; }

  /* Up Next = baris "next quest". */
  .hub-grind-sys .week-strip-upnext { border-top: 1px dashed rgba(94,231,255,.22); font-family: var(--sys-mono); }
  .hub-grind-sys .week-strip-upnext-label { font-size: 10px; letter-spacing: .14em; text-transform: uppercase; color: var(--sys-dim); }
  .hub-grind-sys .week-strip-upnext-label::before { content: "▸ "; color: var(--sys-cyan); }
  .hub-grind-sys .week-strip-time-badge { border-radius: 3px; border-color: rgba(94,231,255,.25); }
  .hub-grind-sys .week-strip-action-pill { border-radius: 3px; text-transform: uppercase; letter-spacing: .06em; font-family: var(--sys-mono); border: 1px solid rgba(94,231,255,.4); background: rgba(94,231,255,.1); }

  /* Banner race versi "quest notice". */
  a.card.race-banner.hub-sys-panel { color: var(--text); }
  .hub-sys-panel .race-banner-icon { border-radius: 4px; border: 1px solid color-mix(in srgb, var(--fa) 50%, transparent); box-shadow: inset 0 0 12px color-mix(in srgb, var(--fa) 20%, transparent); }
  .hub-sys-panel .race-banner-icon .svg-icon { filter: drop-shadow(0 0 4px var(--fa)); }
  .hub-sys-panel .race-banner-kicker { font-family: var(--sys-mono); letter-spacing: .12em; }
  .hub-sys-panel .race-banner-title { font-family: var(--sys-mono); letter-spacing: .04em; color: #fff; }
  .hub-sys-panel .race-banner-count b { font-family: var(--sys-mono); font-size: 24px; text-shadow: 0 0 12px var(--fa); }
  .hub-sys-panel .race-banner-count span { font-family: var(--sys-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .06em; }

  /* This Week: hari yang sesinya clear = "pip" kotak menyala cyan. */
  .week-day-dot-done {
    --dc: #5ee7ff; border-radius: 4px; color: color-mix(in srgb, var(--dc) 55%, var(--text));
    background: color-mix(in srgb, var(--dc) 18%, transparent); border-color: var(--dc);
    box-shadow: 0 0 10px color-mix(in srgb, var(--dc) 45%, transparent), inset 0 0 8px color-mix(in srgb, var(--dc) 25%, transparent);
  }
  .week-day-dot-done.week-day-dot-today { box-shadow: 0 0 0 3px color-mix(in srgb, var(--dc) 30%, transparent), 0 0 12px color-mix(in srgb, var(--dc) 50%, transparent); }

  /* ---------- Recent: timeline ---------- */
  .tl-list { position: relative; padding: 6px 16px 6px 34px; }
  .tl-list::before { content: ""; position: absolute; left: 20px; top: 18px; bottom: 18px; width: 2px; border-radius: 2px; background: var(--hub-track); }
  .tl-row { position: relative; display: flex; align-items: flex-start; gap: 10px; padding: 9px 0; }
  .tl-row::before {
    content: ""; position: absolute; left: -19px; top: 13px; width: 10px; height: 10px; border-radius: 50%;
    background: var(--fa); box-shadow: 0 0 0 3px color-mix(in srgb, var(--fa) 22%, transparent);
  }
  .tl-row .activity-main { flex: 1; min-width: 0; }

  dialog.qe-dialog {
    border: 1px solid var(--glass-border); border-radius: 16px; padding: 0; margin: auto; color: var(--text);
    max-width: 380px; width: calc(100% - 32px); box-shadow: var(--glass-shadow);
    background: var(--glass-bg); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
  }
  dialog.qe-dialog::backdrop { background: rgba(28,25,23,.45); backdrop-filter: blur(2px); }
  .qe-dialog-body { padding: 18px; }
  .qe-dialog-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
  .qe-dialog-header h3 { margin: 0; font-size: 15px; }
  .qe-close-btn {
    border: none; background: var(--bg); color: var(--text-muted); font-size: 16px; line-height: 1;
    cursor: pointer; width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0;
  }
  .qe-close-btn:hover { background: var(--surface-hover); color: var(--text); }
  .qe-dialog-body input[type="text"] {
    width: 100%; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--bg); color: var(--text); box-sizing: border-box; font-size: 14px; margin-bottom: 8px;
  }
  .qe-dialog-body button[type="submit"] {
    width: 100%; padding: 9px 10px; border-radius: 8px; border: none;
    background: var(--accent); color: #fff; font-size: 13px; cursor: pointer; font-family: inherit;
  }
  .qe-dialog-body button[type="submit"]:hover { background: var(--accent-hover); }
  .freq-chip-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .freq-chip {
    padding: 6px 12px; border-radius: 999px; background: var(--bg); border: 1px solid var(--border);
    color: var(--text); font-size: 12px; cursor: pointer; font-family: inherit;
  }
  .freq-chip:hover { background: var(--surface-hover); border-color: var(--border-hover); }

  .hub-toast {
    position: fixed; top: calc(16px + env(safe-area-inset-top)); left: 50%; transform: translate(-50%, 0);
    background: var(--text); color: var(--bg); padding: 10px 18px; border-radius: 999px; font-size: 13px;
    box-shadow: 0 8px 24px rgba(0,0,0,.2); z-index: 60; max-width: calc(100% - 40px); text-align: center;
    animation: hub-toast-slide-down 0.25s ease-out;
  }
  @keyframes hub-toast-slide-down {
    from { opacity: 0; transform: translate(-50%, -12px); }
    to { opacity: 1; transform: translate(-50%, 0); }
  }

  /* ---------- Apps launcher ---------- */
  .launcher-card { padding: 16px 10px; }
  .launcher-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px 6px; }
  .launcher-app { display: flex; flex-direction: column; align-items: center; gap: 7px; text-decoration: none; color: var(--text-muted); font-size: 11.5px; font-weight: 500; }
  .launcher-icon {
    width: 50px; height: 50px; border-radius: 16px; display: grid; place-items: center; color: var(--fa);
    background: linear-gradient(145deg, color-mix(in srgb, var(--fa) 30%, transparent), color-mix(in srgb, var(--fa) 10%, transparent));
    border: 1px solid color-mix(in srgb, var(--fa) 30%, transparent); transition: transform .15s ease;
  }
  .launcher-icon .svg-icon { margin: 0; }
  .launcher-app:hover .launcher-icon { transform: translateY(-2px) scale(1.04); }
  .launcher-app:active .launcher-icon { transform: scale(.94); }
  .launcher-label { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .launcher-more { margin-top: 12px; border-top: 1px solid var(--border, rgba(127,127,127,.18)); padding-top: 10px; }
  .launcher-more summary { cursor: pointer; list-style: none; text-align: center; font-size: 11.5px; color: var(--text-dim); user-select: none; }
  .launcher-more summary::-webkit-details-marker { display: none; }
  .launcher-more summary::after { content: " ▾"; }
  .launcher-more[open] summary::after { content: " ▴"; }
  .launcher-more[open] .launcher-grid { margin-top: 12px; }

  /* FAB "+ Rp" ikut warna Spending */
  .hub-fab { background: var(--c-spend) !important; color: var(--hub-on-accent) !important; border: none !important;
    box-shadow: 0 10px 28px color-mix(in srgb, var(--c-spend) 40%, transparent) !important; }
`;

// Dialog Quick Expense + wiring-nya: FAB buka dialog (autofocus input), chip 1-tap langsung
// submit, form submit fetch ke POST /hub/quick-expense (JSON) tanpa reload - sukses update card
// Spending & list Recent in-place, gagal nampilin pesan error di dalam dialog.
function quickExpenseDialogHtml(frequentExpenses) {
  return `<button type="button" class="hub-fab fab-btn" id="quick-expense-fab" aria-label="Quick Expense">+ Rp</button>
  <dialog class="qe-dialog" id="quick-expense-dialog">
    <div class="qe-dialog-body">
      <div class="qe-dialog-header">
        <h3>💸 Quick Expense</h3>
        <button type="button" class="qe-close-btn" id="quick-expense-close">✕</button>
      </div>
      ${frequentChipsHtml(frequentExpenses)}
      <form id="quick-expense-form">
        <input type="text" id="quick-expense-input" placeholder="kopi 25k, parkir 5k..." autocomplete="off" required>
        <div class="card-sub text-danger-soft" id="quick-expense-error" hidden></div>
        <button type="submit">Add</button>
      </form>
    </div>
  </dialog>
  <div class="hub-toast" id="hub-toast" hidden></div>`;
}

function quickExpenseScript() {
  return `<script>
    (function () {
      var fab = document.getElementById("quick-expense-fab");
      var dialog = document.getElementById("quick-expense-dialog");
      var closeBtn = document.getElementById("quick-expense-close");
      var form = document.getElementById("quick-expense-form");
      var input = document.getElementById("quick-expense-input");
      var errorBox = document.getElementById("quick-expense-error");
      var toast = document.getElementById("hub-toast");
      if (!fab || !dialog || !form || !input) return;

      function formatRupiah(n) { return "Rp" + Math.round(n).toLocaleString("id-ID"); }

      function showToast(msg) {
        if (!toast) return;
        toast.textContent = msg;
        toast.hidden = false;
        clearTimeout(window.__hubToastTimer);
        window.__hubToastTimer = setTimeout(function () { toast.hidden = true; }, 2500);
      }

      function updateSpendingCard(data) {
        var body = document.getElementById("spending-card-body");
        if (!body) return;
        var total = data.todayTotal || 0;
        var safe = data.safeToSpend;
        var barHtml = "";
        if (safe != null && safe > 0) {
          var pct = Math.round(Math.max(0, Math.min(1, total / safe)) * 100);
          barHtml =
            '<div class="hub-bar' + (total > safe ? " is-over" : "") + '"><span style="width:' + pct + '%"></span></div>' +
            '<div class="hub-bar-meta"><span>' + Math.round((total / safe) * 100) + '%</span><span>safe ' + formatRupiah(safe) + '</span></div>';
        }
        body.innerHTML =
          '<div class="card-value">' + (total > 0 ? formatRupiah(total) : "No spending yet") + '</div>' +
          '<div class="card-sub">' + data.todayCount + ' transaction' + (data.todayCount === 1 ? "" : "s") + ' today</div>' +
          barHtml;
      }

      function prependRecent(item) {
        var list = document.getElementById("recent-activity-list");
        if (!list) return;
        var empty = list.querySelector(".empty-state");
        if (empty) empty.remove();
        var row = document.createElement("div");
        row.className = "tl-row";
        row.style.setProperty("--fa", "var(--c-spend)");
        row.innerHTML =
          '<div class="activity-main"><div class="activity-title"></div><div class="activity-subtitle"></div></div>' +
          '<div class="activity-time"></div>';
        row.querySelector(".activity-title").textContent = item.description;
        row.querySelector(".activity-subtitle").textContent = formatRupiah(item.amount);
        row.querySelector(".activity-time").textContent = item.time;
        list.insertBefore(row, list.firstChild);
      }

      function submitQuickExpense(text) {
        text = (text || "").trim();
        if (!text) return;
        errorBox.hidden = true;
        fetch("/hub/quick-expense", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text }),
        })
          .then(function (r) { return r.json().then(function (data) { return { httpOk: r.ok, data: data }; }); })
          .then(function (result) {
            if (!result.httpOk || !result.data.ok) {
              throw new Error((result.data && result.data.error) || "Failed to save.");
            }
            dialog.close();
            input.value = "";
            updateSpendingCard(result.data);
            result.data.items.forEach(prependRecent);
            showToast("✓ Added " + result.data.items.length + " expense" + (result.data.items.length === 1 ? "" : "s"));
          })
          .catch(function (err) {
            errorBox.textContent = "⚠️ " + err.message;
            errorBox.hidden = false;
          });
      }

      fab.addEventListener("click", function () {
        errorBox.hidden = true;
        dialog.showModal();
        input.focus();
      });
      if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
      dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        submitQuickExpense(input.value);
      });
      document.querySelectorAll(".freq-chip").forEach(function (chip) {
        chip.addEventListener("click", function () { submitQuickExpense(chip.dataset.text); });
      });

      // Deep-link dari PWA App Shortcut "Quick Spend" (lihat public/manifest.json, url
      // "/hub?action=quick-expense") - buka dialog otomatis & autofocus biar keyboard HP langsung
      // nongol, lalu bersihin query string-nya (replaceState, bukan redirect) biar refresh manual
      // nggak numbuhin dialog ini lagi-lagi.
      function openFromUrlAction() {
        var action = new URLSearchParams(window.location.search).get("action");
        if (action !== "quick-expense") return;
        fab.click();
        window.history.replaceState({}, "", "/hub");
      }
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", openFromUrlAction);
      } else {
        openFromUrlAction();
      }
    })();
  </script>`;
}

const MOOD_QUICK = [
  { mood: "terrible", emoji: "😫", label: "Terrible" },
  { mood: "bad", emoji: "😕", label: "Bad" },
  { mood: "okay", emoji: "😐", label: "Okay" },
  { mood: "good", emoji: "🙂", label: "Good" },
  { mood: "great", emoji: "😍", label: "Great" },
];

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function cardLabel(icon, text) {
  return `<div class="card-label"><span class="hub-ico">${svgIcon(icon, { size: 15 })}</span>${escapeHtml(text)}</div>`;
}

// Isi kartu Spending - dipakai render awal DAN (versi JS-nya) di quickExpenseScript biar
// markup-nya sama persis setelah update in-place.
function spendingCardInnerHtml(spendingToday) {
  const total = spendingToday?.total || 0;
  const count = spendingToday?.count || 0;
  const safe = spendingToday?.safeToSpendPerDay;
  const bar =
    safe != null && safe > 0
      ? `<div class="hub-bar ${total > safe ? "is-over" : ""}"><span style="width:${Math.round(clamp01(total / safe) * 100)}%"></span></div>
         <div class="hub-bar-meta"><span>${Math.round((total / safe) * 100)}%</span><span>safe ${formatRupiah(safe)}</span></div>`
      : "";
  return `
    <div class="card-value">${total > 0 ? formatRupiah(total) : "No spending yet"}</div>
    <div class="card-sub">${count} transaction${count === 1 ? "" : "s"} today</div>
    ${bar}`;
}

function calorieCardHtml(calorieToday) {
  const kcal = Math.round(calorieToday?.calories || 0);
  const target = calorieToday?.target || null;
  const ratio = target ? kcal / target : 0;
  const circ = 2 * Math.PI * 24;
  const ring = `<svg class="hub-ring" viewBox="0 0 58 58" aria-hidden="true">
      <circle class="ring-bg" cx="29" cy="29" r="24"/>
      <circle class="ring-fg" cx="29" cy="29" r="24" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - clamp01(ratio))).toFixed(1)}"/>
      <text x="29" y="33" text-anchor="middle">${target ? `${Math.round(ratio * 100)}%` : "—"}</text>
    </svg>`;
  return `
    <div class="hub-ring-row">
      ${ring}
      <div>
        <div class="card-value">${kcal > 0 ? `${kcal.toLocaleString("en-US")} kcal` : "0 kcal"}</div>
        <div class="card-sub">${target ? `of ${Number(target).toLocaleString("en-US")} target` : "No target set"}${kcal > 0 && calorieToday?.protein_g ? ` · ${calorieToday.protein_g}g protein` : ""}</div>
      </div>
    </div>
    <div class="card-action-link">${svgIcon("plus", { size: 14 })}Log food</div>`;
}

// Progress bar menuju jam pulang (9 jam dari clock-in) - cuma kalau lagi WFO & belum clock out.
function clockedProgressHtml(clockedToday) {
  if (!clockedToday || clockedToday.work_mode !== "WFO" || !clockedToday.clock_in_at || clockedToday.clock_out_at) return "";
  const startMs = new Date(clockedToday.clock_in_at).getTime();
  const pct = Math.round(clamp01((Date.now() - startMs) / CLOCK_OUT_AFTER_MS) * 100);
  const outAt = new Date(startMs + CLOCK_OUT_AFTER_MS + 7 * 3600000).toISOString().slice(11, 16);
  return `<div class="hub-bar"><span style="width:${pct}%"></span></div>
    <div class="hub-bar-meta"><span>${pct}%</span><span>out at ${outAt}</span></div>`;
}

// Banner race - cuma tampil kalau race-nya 0-7 hari lagi, biar kelihatan tanpa scroll ke Grind.
function raceBannerHtml(upcomingRace) {
  const info = raceCountdownInfo(upcomingRace);
  if (!info || info.diff < 0 || info.diff > 7) return "";
  const count =
    info.diff === 0
      ? `<b>D-DAY</b><span>good luck!</span>`
      : `<b>D-${info.diff}</b><span>${info.diff === 1 ? "day" : "days"} to go</span>`;
  return `<a class="card hub-card hub-sys-panel race-banner" href="/hub/grind" style="--fa:var(--sys-race)">
    <span class="race-banner-icon">${svgIcon("trophy", { size: 22 })}</span>
    <span class="race-banner-main">
      <span class="race-banner-kicker">[ Quest ] Race week · ${escapeHtml(info.dateLabel)}</span>
      <span class="race-banner-title" style="display:block">${escapeHtml(info.title)}</span>
    </span>
    <span class="race-banner-count">${count}</span>
  </a>`;
}

function moodQuickHtml(moodToday) {
  const buttons = MOOD_QUICK.map(
    (m) => `<form method="POST" action="/hub/mood">
      <input type="hidden" name="mood" value="${m.mood}"><input type="hidden" name="from" value="hub">
      <button type="submit" class="${moodToday === m.mood ? "is-active" : ""}" title="${m.label}" aria-label="${m.label}">${m.emoji}</button>
    </form>`
  ).join("");
  return `<div class="card glass-card hub-card" style="--fa:var(--c-mood)">
    ${cardLabel("smile", moodToday ? "Feeling — tap to update" : "How are you feeling?")}
    <div class="mood-quick">${buttons}</div>
  </div>`;
}

export function renderHubDashboard({
  greeting,
  dateLabel,
  username,
  spendingToday,
  calorieToday,
  vaultSummary,
  clockedToday,
  grindToday,
  thisWeek,
  todayKey,
  recentActivity,
  frequentExpenses = [],
  moodToday = null,
}) {
  const { html: clockedCard, script: clockedScript } = clockedHubCardHtml(clockedToday);
  const grindCard = grindHubCardHtml(grindToday);

  const recentRows = recentActivity.length
    ? recentActivity.map((a) => activityRow(a)).join("")
    : `<div class="empty-state">No activity yet today.</div>`;

  const vaultNegative = !!vaultSummary && vaultSummary.remainingBalance < 0;
  const vaultCard = vaultSummary
    ? `<div class="card-value ${vaultNegative ? "text-danger-soft" : ""}">${formatRupiahSigned(vaultSummary.remainingBalance)}</div>
       <div class="card-sub">left</div>
       ${vaultSummary.unpaidBillsCount > 0 ? `<span class="hub-pill-danger">${svgIcon("alertCircle", { size: 13 })}${vaultSummary.unpaidBillsCount} unpaid bill${vaultSummary.unpaidBillsCount === 1 ? "" : "s"}</span>` : ""}`
    : `<div class="empty-state">Couldn't load vault.</div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mylo Hub</title>
${faviconLink("hub")}
<style>${DASHBOARD_CSS}</style>
<style>${HUB_PAGE_CSS}</style>
<style>${GRIND_LEVEL_CSS}${GRIND_HUB_LEVEL_CSS}</style>
</head>
<body>
  <div class="container">
    <header class="hub-header">
      <div class="hub-topbar">
        <span class="hub-date">${dateLabel}</span>
        <div class="hub-topbar-actions">
          ${themeToggleHtml()}
          <a class="logout" href="/logout">Log out</a>
        </div>
      </div>
      <h1 class="hub-greeting">${greeting}</h1>
      <p class="hub-sub">Here's your day so far, ${escapeHtml(username)}.</p>
      ${raceBannerHtml(grindToday?.upcomingRace)}
    </header>

    <div class="hub-layout">
      <div class="hub-col hub-col-left">
        <section class="hub-section hub-sec-today">
          <h2>Today</h2>
          <div class="grid-2-always">
            <a class="card glass-card hub-card bento-card" href="/dashboard/calorie" style="--fa:var(--c-cal)">
              ${cardLabel("flame", "Calories")}
              ${calorieCardHtml(calorieToday)}
            </a>
            <a class="card glass-card hub-card bento-card" href="/dashboard/spending" style="--fa:var(--c-spend); animation-delay:.04s">
              ${cardLabel("wallet", "Spending")}
              <div id="spending-card-body">${spendingCardInnerHtml(spendingToday)}</div>
            </a>
            <div class="card glass-card hub-card bento-card" onclick="location.href='/hub/clocked'" style="--fa:var(--c-clock); cursor:pointer; animation-delay:.08s">
              ${cardLabel("clock", "Clocked!")}
              ${clockedCard}
              ${clockedProgressHtml(clockedToday)}
            </div>
            <a class="card glass-card hub-card bento-card" href="/hub/vault" style="--fa:var(--c-vault); animation-delay:.12s">
              ${cardLabel("shieldCheck", "Vault")}
              ${vaultCard}
            </a>
          </div>
        </section>

        <section class="hub-section hub-sec-recent">
          <h2>Recent</h2>
          <div class="card glass-card hub-card tl-list" id="recent-activity-list">${recentRows}</div>
        </section>
      </div>

      <div class="hub-col hub-col-right">
        <section class="hub-section hub-sec-week">
          <h2>This Week</h2>
          ${thisWeekStripHtml(thisWeek, todayKey)}
        </section>

        <section class="hub-section hub-sec-grind">
          <h2>${svgIconLabel("activity", "Grind", { size: 14 })}</h2>
          <div class="card hub-card bento-card hub-sys-panel hub-grind-sys"${grindToday?.leveling ? ` id="grind-level-card" data-xp="${Math.round(grindToday.leveling.totalXp)}" data-level="${grindToday.leveling.level}"` : ""} onclick="location.href='/hub/grind'" style="cursor:pointer;">${grindHubLevelStripHtml(grindToday?.leveling)}${grindCard}${upNextRowHtml(thisWeek?.upNextPlan, todayKey)}</div>
        </section>

        <section class="hub-section hub-sec-mood">
          <h2>Mood</h2>
          ${moodQuickHtml(moodToday)}
        </section>

        <section class="hub-section hub-sec-apps">
          <h2>Apps</h2>
          ${miniAppsGridHtml()}
        </section>
      </div>
    </div>
  </div>
  ${bottomNavHtml("/hub")}
  ${quickExpenseDialogHtml(frequentExpenses)}
  ${clockedScript}
  ${quickExpenseScript()}
  ${grindLevelScript()}
</body>
</html>`;
}
