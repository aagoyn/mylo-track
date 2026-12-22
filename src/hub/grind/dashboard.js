import { DASHBOARD_CSS, escapeHtml, navHeader, faviconLink, svgIcon, svgIconLabel, iconBadgeHtml, bottomNavHtml } from "../../shared/dashboard-layout.js";
import { BIG_LIFT_EXERCISES, formatDurationSec } from "./personal-best.js";
import { DEFAULT_GYM_SCHEDULE, DEFAULT_BADMINTON_SCHEDULE, MOVED_NOTE_PREFIX, GYM_SPLITS } from "./gym-program.js";
import { formatGymLogText, formatDurationMin, durationInputValue } from "./parse.js";
import { grindLevelCardHtml, grindLevelScript, GRIND_LEVEL_CSS } from "./leveling.js";
import { consistencyHeatmapHtml, liftProgressHtml, liftProgressScript, gymVolumeTrendHtml, PROGRESS_CSS } from "./progress.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SESSION_TYPE_BADGE = {
  EASY: `${svgIcon("activity", { size: 16 })}Easy`,
  QUALITY: `${svgIcon("activity", { size: 16 })}Quality`,
  "LONG RUN": `${svgIcon("activity", { size: 16 })}Long Run`,
  BADMINTON: `${svgIcon("racket", { size: 16 })}Badminton`,
  GYM: `${svgIcon("dumbbell", { size: 16 })}Gym`,
  REST: `${svgIcon("moon", { size: 16 })}Rest`,
  "RACE DAY": `${svgIcon("flag", { size: 16 })}Race Day`,
  SWIM: `${svgIcon("waves", { size: 16 })}Swim`,
  TENNIS: `${svgIcon("tennisBall", { size: 16 })}Tennis`,
};
const TYPE_ICON = {
  RUN: svgIcon("activity", { size: 16 }),
  BADMINTON: svgIcon("racket", { size: 16 }),
  GYM: svgIcon("dumbbell", { size: 16 }),
  REST: svgIcon("moon", { size: 16 }),
  SWIM: svgIcon("waves", { size: 16 }),
  TENNIS: svgIcon("tennisBall", { size: 16 }),
};

// Dipakai khusus hero "plan hari ini" (planHeroHtml) - icon-badge gede + label teks polos tanpa
// icon ketempel (beda sama SESSION_TYPE_BADGE yang gabungin icon+text jadi 1 string buat badge
// kecil di Schedule/History).
const SESSION_TYPE_ICON_NAME = {
  EASY: "activity", QUALITY: "activity", "LONG RUN": "activity", "RACE DAY": "flag",
  BADMINTON: "racket", GYM: "dumbbell", REST: "moon", SWIM: "waves", TENNIS: "tennisBall",
};
const SESSION_TYPE_LABEL_TEXT = {
  EASY: "Easy", QUALITY: "Quality", "LONG RUN": "Long Run", "RACE DAY": "Race Day",
  BADMINTON: "Badminton", GYM: "Gym", REST: "Rest", SWIM: "Swim", TENNIS: "Tennis",
};
const RUN_SUBTYPES = ["Easy", "Tempo", "Intervals", "Long Run", "Race"];
const BADMINTON_SUBTYPES = ["Fun", "Sparring", "Competitive"];
const TENNIS_SUBTYPES = ["Fun", "Sparring", "Competitive", "Coaching"];

// Opsi "ubah jenis sesi" di Edit plan (Schedule) - value-nya harus sama persis sama session_type
// yang dikenali sportForSessionType/SESSION_TYPE_BADGE di router.js & dashboard.js.
const SESSION_TYPE_OPTIONS = [
  { value: "EASY", label: "Easy Run" },
  { value: "QUALITY", label: "Quality (Tempo)" },
  { value: "LONG RUN", label: "Long Run" },
  { value: "RACE DAY", label: "Race Day" },
  { value: "SWIM", label: "Swim" },
  { value: "BADMINTON", label: "Badminton" },
  { value: "TENNIS", label: "Tennis" },
  { value: "GYM", label: "Gym" },
  { value: "REST", label: "Rest" },
];

// Warna aksen per jenis plan/sesi (variabel CSS-nya ada di shared DASHBOARD_CSS: --c-run dst).
const PLAN_ACCENT = {
  EASY: "var(--c-run)", QUALITY: "var(--c-run)", "LONG RUN": "var(--c-run)", "RACE DAY": "var(--c-race)",
  GYM: "var(--c-gym)", BADMINTON: "var(--c-bad)", SWIM: "var(--c-swim)", TENNIS: "var(--c-tennis)", REST: "var(--c-rest)",
};
const SESSION_ACCENT = {
  RUN: "var(--c-run)", GYM: "var(--c-gym)", BADMINTON: "var(--c-bad)", SWIM: "var(--c-swim)",
  TENNIS: "var(--c-tennis)", REST: "var(--c-rest)",
};
function planAccent(plan) {
  return PLAN_ACCENT[plan?.session_type] || "var(--c-grind)";
}
function sessionAccent(s) {
  if (s.type === "RUN" && /race/i.test(s.sub_type || "")) return "var(--c-race)";
  return SESSION_ACCENT[s.type] || "var(--c-grind)";
}

function dateLabel(dateKey) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

// "dd MMM yyyy" - dipakai di kartu Personal Bests (butuh tahun, beda dari dateLabel yang cuma
// "Weekday, D Mon" buat baris History harian yang konteksnya udah jelas "tahun ini").
function pbDateLabel(dateKey) {
  if (!dateKey) return "—";
  const d = new Date(`${dateKey}T00:00:00Z`);
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function daysUntil(dateKey) {
  const today = new Date(`${new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10)}T00:00:00Z`);
  const target = new Date(`${dateKey}T00:00:00Z`);
  return Math.round((target - today) / 86400000);
}

// Target Pace/HR yang di-import dari sheet kadang nempel sama catatan panjang dalam kurung
// (mis. "119-139 bpm (Zona 2 - pakai Metode Run/Walk kalau susah turun)") - di ringkasan plan
// cuma angka intinya yang relevan, catatan lengkapnya tetep utuh di plan.instructions (lihat
// todayPlanAndLoggerHtml/scheduleSessionRowHtml yang nampilin instructions terpisah).
function stripParenthetical(str) {
  return str ? str.replace(/\s*\([^)]*\)/g, "").trim() : str;
}

function planSummaryLine(plan) {
  const parts = [];
  if (plan.target_distance_km) parts.push(`${plan.target_distance_km}km`);
  if (plan.target_pace) parts.push(stripParenthetical(plan.target_pace));
  if (plan.target_hr) parts.push(stripParenthetical(plan.target_hr));
  return parts.join(" · ");
}

// "119-139 bpm (Zona 2 - pakai Metode Run/Walk kalau susah turun)" -> "Zone 2" doang (bukan
// seluruh catatannya, itu udah kepotong duluan sama stripParenthetical) - buat label kecil di
// bawah "Heart rate" pada planFactsGridHtml. null kalau nggak ada pola "Zona/Zone N" sama sekali.
function extractZone(str) {
  const m = String(str || "").match(/zon[ae]\s*(\d+)/i);
  return m ? `Zone ${m[1]}` : null;
}

// Hero "plan hari ini": icon-badge gede + angka jarak besar (buat sesi berbasis jarak) atau
// label jenis sesi polos (Gym/Rest/dst yang nggak punya target jarak).
function planHeroHtml(plan, trailing = "") {
  const iconName = SESSION_TYPE_ICON_NAME[plan.session_type] || "activity";
  // Lari default (virtual) pakai judulnya ("Interval Run"), bukan label tipe polos ("Quality")
  const label = (isVirtualRunPlan(plan) && plan.title) || SESSION_TYPE_LABEL_TEXT[plan.session_type] || plan.session_type;
  const hasDistance = plan.target_distance_km != null;
  return `<div class="plan-hero">
    <div class="icon-badge">${svgIcon(iconName, { size: 24 })}</div>
    <div class="plan-hero-value">${hasDistance ? `${plan.target_distance_km}<span class="plan-hero-unit">km</span>` : escapeHtml(label)}</div>${trailing}
  </div>
  ${hasDistance ? `<div class="plan-hero-subtype">${escapeHtml(label)}</div>` : ""}`;
}

// Grid 2 kolom pace/HR di bawah hero - cuma dirender kalau ada datanya (kebanyakan relevan buat
// sesi Run, sport lain biasanya nggak ngisi target_pace/target_hr).
function planFactsGridHtml(plan) {
  const facts = [];
  if (plan.target_pace) facts.push({ value: stripParenthetical(plan.target_pace), label: "Target pace" });
  if (plan.target_hr) {
    const zone = extractZone(plan.target_hr);
    facts.push({ value: stripParenthetical(plan.target_hr), label: zone ? `Heart rate · ${zone}` : "Heart rate" });
  }
  if (!facts.length) return "";
  return `<div class="plan-facts-grid">${facts
    .map((f) => `<div><div class="plan-fact-value">${escapeHtml(f.value)}</div><div class="plan-fact-label">${f.label}</div></div>`)
    .join("")}</div>`;
}

// Judul pendek buat Race Countdown Banner - "RACE DAY: UI ULTRA 7K. Ini race kecil..." jadi
// cuma "UI ULTRA 7K" (kalimat pertama sebelum titik, minus prefix "RACE DAY:").
function raceShortTitle(raceName) {
  if (!raceName) return "Race Day";
  const firstSentence = raceName.split(".")[0];
  const stripped = firstSentence.replace(/^RACE DAY:\s*/i, "").trim();
  return stripped || "Race Day";
}

function raceWhenLabel(diff) {
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff < 0) return `${Math.abs(diff)}d ago`;
  return `in ${diff} days`;
}

function shortDateLabel(dateKey) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

// Swim dicatat dalam meter (bukan km kayak Run) - distance_km di DB tetap kesimpen dalam km
// (konsisten 1 kolom buat semua sport jarak), cuma dikonversi ke meter pas ditampilkan/diisi di
// form. Pace-nya juga ngikut konvensi renang: per 100m, bukan per km.
function formatSessionDistance(s) {
  return s.type === "SWIM" ? `${Math.round(s.distance_km * 1000)}m` : `${s.distance_km}km`;
}

function formatSessionPace(s) {
  return s.type === "SWIM" ? `${s.avg_pace}/100m` : `${s.avg_pace}/km`;
}

function sessionFacts(s) {
  const facts = [];
  if (s.distance_km) facts.push(formatSessionDistance(s));
  if (s.avg_pace) facts.push(formatSessionPace(s));
  if (s.duration_min) facts.push(formatDurationMin(s.duration_min));
  if (s.avg_hr) facts.push(`${s.avg_hr}bpm`);
  return facts;
}

// Dipakai Hub buat masukin sesi Grind yang udah dilog hari ini ke list "Recent"
// (sebelumnya cuma Spending/Calorie/Mood/Journal yang nongol di situ).
export function grindActivityRow(s) {
  return {
    icon: TYPE_ICON[s.type] || svgIcon("activity", { size: 16 }),
    title: s.sub_type || s.type,
    subtitle: sessionFacts(s).join(" · ") || "Session logged",
    timestamp: s.created_at,
  };
}

// Sesi yang udah di-log hari ini di kartu Today - grid kecil (jam/durasi/jarak/HR), bukan 1 baris teks.
function todaySessionFactsHtml(s) {
  const facts = [];
  if (s.start_time) facts.push({ v: s.start_time, l: "started" });
  else if (s.end_time || s.session_time) facts.push({ v: s.end_time || s.session_time, l: s.end_time ? "finished" : "time" });
  if (s.distance_km) facts.push({ v: formatSessionDistance(s), l: "distance" });
  if (s.duration_min) facts.push({ v: formatDurationMin(s.duration_min), l: "duration" });
  if (s.avg_pace) facts.push({ v: formatSessionPace(s), l: "pace" });
  if (s.avg_hr) facts.push({ v: `${s.avg_hr} bpm`, l: "avg HR" });
  const cells = facts.slice(0, 3).map((f) => `<div class="today-fact"><b>${escapeHtml(String(f.v))}</b><span>${f.l}</span></div>`).join("");
  return `<div class="today-session" style="--fa:${sessionAccent(s)}">
    <div class="today-session-title">${TYPE_ICON[s.type] || ""}${escapeHtml(s.sub_type || s.type)}</div>
    ${cells ? `<div class="today-facts">${cells}</div>` : ""}
  </div>`;
}

function sessionLineHtml(s) {
  const facts = sessionFacts(s);
  return `<div class="card-sub">${TYPE_ICON[s.type] || "•"} ${s.session_time} ${escapeHtml(s.sub_type || s.type)}${facts.length ? " — " + facts.join(" · ") : ""}</div>`;
}

// ---------- Race countdown ribbon (header tipis di atas card TODAY, bukan card sendiri) ----------

function raceRibbonHtml(upcomingRace) {
  if (!upcomingRace) return "";
  const diff = daysUntil(upcomingRace.plan_date);
  const phaseLabel = upcomingRace.phase ? ` · Week ${upcomingRace.week_num || "?"} ${upcomingRace.phase}` : "";
  const detail = `${shortDateLabel(upcomingRace.plan_date)}${phaseLabel}`;
  return `<div class="race-ribbon" title="${escapeHtml(detail)}">
    <div class="race-ribbon-title">${svgIcon("flag", { size: 14 })}${escapeHtml(raceShortTitle(upcomingRace.race_name))}</div>
    <div class="race-ribbon-pill">${raceWhenLabel(diff)}</div>
  </div>`;
}

// Hero race di paling atas /hub/grind - countdown besar + judul race (catatan race sengaja nggak ditampilin; dulu kalimat sesudah judul di
// race_name). Ganti ribbon kecil yang dulu nempel di kartu Today halaman ini.
function raceHeroHtml(upcomingRace) {
  if (!upcomingRace) return "";
  const diff = daysUntil(upcomingRace.plan_date);
  if (diff < 0) return "";
  const title = raceShortTitle(upcomingRace.race_name);
  const phase = upcomingRace.phase ? ` · Week ${upcomingRace.week_num || "?"} ${upcomingRace.phase}` : "";
  const count =
    diff === 0 ? `<b>Today</b><span>race day</span>` : `<b>${diff}</b><span>day${diff === 1 ? "" : "s"} to go</span>`;
  return `<div class="card glass-card hub-card race-hero" style="--fa:var(--c-race)">
    <span class="race-hero-icon">${svgIcon("trophy", { size: 26 })}</span>
    <div class="race-hero-main">
      <div class="race-hero-kicker">Race · ${escapeHtml(dateLabel(upcomingRace.plan_date))}${escapeHtml(phase)}</div>
      <div class="race-hero-title">${escapeHtml(title)}</div>
    </div>
    <div class="race-hero-count">${count}</div>
  </div>`;
}

// Info ringkas race buat banner countdown di /hub (lihat hub/dashboard.js raceBannerHtml) -
// pakai helper yang sama kayak raceRibbonHtml biar judul/label-nya konsisten.
export function raceCountdownInfo(upcomingRace) {
  if (!upcomingRace) return null;
  const diff = daysUntil(upcomingRace.plan_date);
  return {
    title: raceShortTitle(upcomingRace.race_name),
    dateLabel: shortDateLabel(upcomingRace.plan_date),
    diff,
    whenLabel: raceWhenLabel(diff),
  };
}

// ---------- Hub card (ringkas, dipakai di /hub) ----------

// Di /hub/grind sendiri semua 5 olahraga dapet tile (grid 3 kolom x 2 baris bareng Rest).
const QUICK_ADD_SPORTS_FULL = [
  { form: "run", svg: "activity", label: "Run", accent: "var(--c-run)" },
  { form: "gym", svg: "dumbbell", label: "Gym", gymModal: true, accent: "var(--c-gym)" },
  { form: "badminton", svg: "racket", label: "Badminton", accent: "var(--c-bad)" },
  { form: "swim", svg: "waves", label: "Swim", accent: "var(--c-swim)" },
  { form: "tennis", svg: "tennisBall", label: "Tennis", accent: "var(--c-tennis)" },
];

function restTileHtml({ stopPropagation = false } = {}) {
  return `<form method="POST" action="/hub/grind/sessions/rest" style="margin:0;" ${stopPropagation ? `onclick="event.stopPropagation()"` : ""}>
      <button type="submit" class="sport-tile sport-btn">${iconBadgeHtml(svgIcon("moon", { size: 20 }))}<span class="sport-tile-label">Rest</span></button>
    </form>`;
}

// Dipakai di /hub/grind sendiri - tiap tile nge-trigger buka form yang pas di tempat (lihat
// quickAddScript), KECUALI Gym yang buka dialog Gym Done (gymDoneModalHtml) - gym dicatat di app
// external, di sini cuma log split/tanggal/jam (+ paste log opsional).
function quickAddTilesGrindPage() {
  const tileInner = (s) => `<span class="hub-ico quick-log-ico">${svgIcon(s.svg, { size: 18 })}</span><span class="quick-log-label">${s.label}</span>`;
  const tiles = QUICK_ADD_SPORTS_FULL.map((s) =>
    s.gymModal
      ? `<button type="button" class="quick-log-tile sport-btn" data-gym-done="" data-gym-date="" style="--fa:${s.accent}">${tileInner(s)}</button>`
      : `<button type="button" class="quick-log-tile sport-btn" data-target="form-${s.form}" style="--fa:${s.accent}">${tileInner(s)}</button>`
  ).join("");

  return `<h2>Log a session</h2>
  <div class="quick-log-row" id="today-logger">
    ${tiles}
    <form method="POST" action="/hub/grind/sessions/rest" class="quick-log-rest">
      <button type="submit" class="quick-log-tile sport-btn" style="--fa:var(--c-rest)">${tileInner({ svg: "moon", label: "Rest" })}</button>
    </form>
  </div>
  <button type="button" class="link-btn gym-log-link" data-gym-done="" data-gym-date="" data-gym-log="1">${svgIconLabel("dumbbell", "Log a past gym session (e.g. yesterday)", { size: 13 })}</button>`;
}

export function grindHubCardHtml({ todayPlan, todaySessions, upcomingRace }) {
  const raceLine = raceRibbonHtml(upcomingRace);

  let planBlock;
  if (!todayPlan) {
    planBlock = `<div class="empty-state">No plan for today.</div>`;
  } else {
    // Udah Done/Skipped: pill status sebaris sama judul (hero versi padat, lihat .grind-hub-compact)
    const compactPill =
      todayPlan.status === "PENDING"
        ? ""
        : todayPlan.status === "DONE"
          ? `<div class="plan-status-pill plan-status-done">${svgIconLabel("check", "Done", { size: 14 })}</div>`
          : `<div class="plan-status-pill plan-status-skipped">${svgIconLabel("skip", "Skipped", { size: 14 })}</div>`;
    planBlock = `${planHeroHtml(todayPlan, compactPill)}${planFactsGridHtml(todayPlan)}`;

    if (todayPlan.status === "PENDING") {
      if (todayPlan.virtual && todayPlan.session_type === "GYM") {
        // Plan gym default (jadwal 4-Day Gym Split, belum ada di DB) - tombol buka dialog Gym Done
        // dengan split hari itu (gym dicatat di app external), bukan flow complete/skip plan asli.
        planBlock += `<div class="button-row" style="margin-top:8px;">
          ${quickGymDoneButtonHtml(todayPlan.sub_type, { extraClass: "flex-3", label: "Log Gym", primary: true, startTime: todayPlan.start_time })}
        </div>`;
      } else if (isVirtualRunPlan(todayPlan)) {
        planBlock += `<div class="button-row" style="margin-top:8px;">
          <a class="btn-primary btn-sm flex-3" href="${virtualRunLogHref(todayPlan)}" onclick="event.stopPropagation()">${svgIconLabel("activity", "Log Run", { size: 14 })}</a>
        </div>`;
      } else if (todayPlan.virtual && todayPlan.session_type === "BADMINTON") {
        // Plan Badminton default (Sabtu pagi, belum ada di DB) - tombol buka form Log Badminton
        // di /hub/grind (lihat gym-program.js: defaultBadmintonPlanForDate), bukan halaman Gym.
        planBlock += `<div class="button-row" style="margin-top:8px;">
          <a class="btn-primary btn-sm flex-3" href="/hub/grind?form=badminton#today-logger" onclick="event.stopPropagation()">${svgIconLabel("racket", "Log Badminton", { size: 14 })}</a>
        </div>`;
      } else {
        const completeBtn =
          todayPlan.session_type === "REST"
            ? `<form method="POST" action="/hub/grind/plan/${todayPlan.id}/complete-rest" class="flex-3" style="margin:0;" onclick="event.stopPropagation()">
                 <button type="submit" class="btn-primary btn-sm">${svgIconLabel("check", "Complete", { size: 14 })}</button>
               </form>`
            : `<a class="btn-primary btn-sm flex-3" href="/hub/grind?complete=${todayPlan.id}#today-logger" onclick="event.stopPropagation()">${svgIconLabel("check", "Complete Plan", { size: 14 })}</a>`;
        planBlock += `<div class="button-row" style="margin-top:8px;">
          ${completeBtn}
          <form method="POST" action="/hub/grind/plan/${todayPlan.id}/skip" class="flex-1" style="margin:0;" onclick="event.stopPropagation()">
            <button type="submit" class="btn-secondary btn-sm">Skip</button>
          </form>
        </div>`;
      }
    }
  }

  const sessionsBlock = todaySessions.length ? todaySessions.map(sessionLineHtml).join("") : "";
  const compact = !!todayPlan && todayPlan.status !== "PENDING";

  return `<div class="${compact ? "grind-hub-compact" : ""}">${raceLine}${planBlock}${sessionsBlock}</div>`;
}

// ---------- Import / Paste Training Plan (FAB + dialog, khusus halaman ini) ----------

// CSS FAB "+ Plan" - sengaja ditaruh di sini (bukan shared/dashboard-layout.js) biar nggak nular
// ke halaman lain yang nggak butuh FAB ini sama sekali (lihat juga hub/dashboard.js buat FAB
// Quick Expense, pola yang sama tapi terpisah).
const GRIND_PAGE_CSS = `
  /* Ruang kosong ekstra di bawah biar konten terakhir (History dst) nggak ketutupan FAB "+ Plan"
     yang posisinya fixed melayang di pojok kanan bawah, di atas bottom-nav (lihat .grind-fab). */
  .container { padding-bottom: calc(144px + env(safe-area-inset-bottom)); }

  /* Warna/blur FAB (gradasi + kaca) datang dari .fab-btn (shared) - di sini cuma posisi/ukuran.
     Ditaruh di atas bottom-nav (bottom: 84px, bottom-nav sendiri di ~12px) biar nggak numpuk. */
  .grind-fab {
    position: fixed; bottom: calc(84px + env(safe-area-inset-bottom)); right: 20px; z-index: 40;
    display: inline-flex; align-items: center; justify-content: center;
    padding: 14px 22px; border-radius: 999px;
    color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; font-family: inherit;
  }

  /* Ikon check "Completed" otomatis (Auto-Complete Check) di item Schedule - warna var(--success)
     (warm sage, konsisten sama state "done" lain di app mis. set-row-done di gym-page.js). */
  .schedule-done-icon { display: inline-flex; vertical-align: middle; color: var(--success); }
  .schedule-done-badge { display: inline-flex; align-items: center; margin-left: 6px; }
  .schedule-done-text { display: inline-flex; align-items: center; gap: 4px; color: var(--success); font-weight: 600; }
  .schedule-skip-icon { display: inline-flex; align-items: center; gap: 2px; vertical-align: middle; color: var(--text-dim); }

  /* ---------- Day-Grouped Schedule Cards (1 Day = 1 Card) ---------- */
  /* Kartu per-tanggal: kolom kiri fixed-width (hari pendek + angka tanggal, stacked), kolom kanan
     stack sesi hari itu full-width (nggak ada tombol "+" nemplok di pojok lagi - Add Plan sekarang
     cuma lewat FAB "+ Plan" global, lihat .grind-fab). "Today" (WIB) dikasih aksen hangat biar
     langsung keliatan tanpa baca tanggal satu-satu. */
  .schedule-day-card {
    display: flex; gap: 12px; padding: 12px 14px;
    border-radius: 14px; margin-bottom: 8px; border: 1px solid transparent;
  }
  /* Highlight "Today" (WIB) - border + surface warm aksen harus kelihatan jelas tanpa baca
     tanggal satu-satu (dibanding versi pertama yang kurang kontras). */
  .schedule-day-card-today {
    border-color: rgba(201, 115, 104, .5); background: rgba(201, 115, 104, .1);
    box-shadow: inset 0 0 0 1px rgba(201, 115, 104, .12);
  }
  .schedule-day-left {
    flex-shrink: 0; width: 38px; display: flex; flex-direction: column; align-items: center;
    padding-top: 2px;
  }
  .schedule-day-short { font-size: 10.5px; font-weight: 700; letter-spacing: .04em; color: var(--text-dim); }
  .schedule-day-card-today .schedule-day-short { color: var(--accent); }
  .schedule-day-num { font-size: 18px; font-weight: 700; color: var(--text); line-height: 1.2; }
  .schedule-day-card-today .schedule-day-num { color: var(--accent); }
  .schedule-day-right { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .schedule-day-empty { font-size: 12.5px; color: var(--text-dim); padding: 4px 0; }

  /* Satu baris sesi di dalam kartu - ikon sport + judul di kiri, badge jam SELALU nempel di kanan
     pada baris yang SAMA (flex justify-between) buat SEMUA sesi (virtual Gym/Badminton maupun plan
     asli, termasuk sesi ke-2/ke-3 di hari yang sama) - sebelumnya title-row & time-badge jadi 2
     flex-item terpisah langsung di dalam <summary> (yang sendirinya flex-wrap), jadi posisi badge
     gampang "loncat" nggak konsisten. Sekarang dibungkus 1 div (.schedule-session-top-row) biar
     summary cuma punya 2 flex-item: panah ▸ bawaan + wrapper ini (full-width). Sengaja TANPA
     background/border sendiri (override .log-item shared) - biar nggak keliatan "kartu di dalam
     kartu"; kalau 1 hari ada >1 sesi, dipisahin garis tipis (bukan kartu terpisah-pisah numpuk). */
  .schedule-session-row { background: none; border: none; border-radius: 0; margin-bottom: 0; }
  .schedule-session-row:not(:first-child) { border-top: 1px solid var(--border); margin-top: 6px; padding-top: 6px; }
  .schedule-session-row summary { padding: 0; }
  .schedule-session-row summary::before { top: 3px; }
  .schedule-session-body { flex: 1; min-width: 0; }
  .schedule-session-top-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .schedule-session-title-row {
    display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: var(--text);
    min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .schedule-session-note-row { margin-top: 3px; min-width: 0; }
  /* Catatan/summary panjang (jarak/pace/HR) di-clamp 1 baris di tampilan ringkas - teks lengkapnya
     tetap utuh (nggak di-truncate) di dalam .log-detail-body pas kartu sesinya di-expand. */
  .schedule-session-note { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; display: block; }

  /* Badge jam compact dashed-border (ganti pill solid lama) - ikon jam/hourglass buat sesi
     tentative (jadwal default, BUKAN jadwal pasti - bisa berubah ngikutin jadwal aktual), ikon
     check/skip buat yang udah diproses. Teks "Tentative" sengaja dihapus (cukup ikon, biar nggak
     berkesan plan ini kaku/wajib - tinggal "Edit jam" kalau mau nge-pastiin). */
  .schedule-time-badge {
    display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600;
    color: var(--text-muted); padding: 2px 8px; border-radius: 999px;
    border: 1px dashed var(--border); font-variant-numeric: tabular-nums;
  }
  .schedule-time-badge-icon { display: inline-flex; color: var(--text-dim); }

  /* Plan tambahan hari ini (lihat todayPlanAndLoggerHtml: otherTodayPlans) - dirender compact
     pakai komponen Schedule yang sama (scheduleSessionRowHtml), dipisah garis tipis dari hero. */
  .today-other-plans { margin-top: 10px; border-top: 1px solid var(--border); padding-top: 10px; }

  /* Area expanded "Edit jam" - indent sejajar sama awal teks judul (bukan nempel ketimpa panah
     ▸ di summary), padding-left-nya ngikutin lebar arrow(~18px) + gap summary(~10px). */
  .schedule-detail-indent { padding-left: 42px; }
  /* summary baris sesi Schedule padding-nya 0 - tanpa ini border-top .log-detail-body nempel ke
     bawah icon badge pas di-expand */
  .schedule-session-row > .log-detail-body { margin-top: 8px; padding-top: 6px; }
  /* Toggle "Edit jam" di dalam kartu yang udah expanded - polos tanpa panah ▸/▾ sendiri (biar
     nggak keliatan "panah dobel" numpuk sama panah expand utama kartu). */
  .inline-toggle-plain > summary::before { content: none; }
  .inline-toggle-plain > summary { padding-left: 0; }

  /* Form "Edit Jam" - 2 kolom sejajar Mulai/Selesai, input time di-styling glassmorphism manual
     (browser default input[type=time] selalu putih polos, ga ngikut tema) + color-scheme: dark
     biar ikon jam bawaan browser nggak item/ilang pas dark mode. */
  .schedule-time-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
  .schedule-time-grid label { display: block; font-size: 11px; margin-bottom: 4px; }
  /* Samain sama input text/date (.glass-card form input) - dulu rgba putih transparan, di light
     mode jadi keliatan kayak field disabled. Di dalam dialog, warnanya ditimpa --modal-input-*. */
  .schedule-time-grid input[type="time"] {
    width: 100%; box-sizing: border-box; background: var(--bg);
    border: 1px solid var(--border); border-radius: 8px; color: var(--text);
    padding: 0 10px; font-size: 14px; font-variant-numeric: tabular-nums; font-family: inherit;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) .schedule-time-grid input[type="time"] { color-scheme: dark; }
  }
  :root[data-theme="dark"] .schedule-time-grid input[type="time"] { color-scheme: dark; }
  /* Tinggi seragam: picker jam bawaan browser bikin input time lebih tinggi dari input text */
  .schedule-time-grid input { height: 38px; margin-bottom: 0 !important; }

  /* .inline-toggle-body button (shared, dashboard-layout.js) nge-paksa semua <button> di dalamnya
     jadi aksen (var(--accent)) - override biar tombol "Reset" (btn-secondary) di form Edit Jam
     tetap keliatan sekunder/muted, beda jelas dari "Simpan Jam" (btn-primary, aksen warm brown). */
  .inline-toggle-body .btn-secondary {
    background: var(--surface); color: var(--text); border: 1px solid var(--border);
  }
  .inline-toggle-body .btn-secondary:hover { background: var(--surface-hover); }
  .inline-toggle-body .btn-sm { padding: 6px 10px; font-size: 12px; }

  /* ---------- Add Plan Dialog - Quick-Add Chips ---------- */
  /* 1-tap chip buat ngisi Jenis Sesi + Judul/Catatan otomatis (nyoba sinkron sama default split
     mingguan di gym-program.js - lihat QUICK_ADD_PLAN_PRESETS) - tetep cuma prefill, semua field
     bisa diubah manual sebelum Simpan, nggak ngunci apa-apa. */
  .quick-add-chip-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
  .quick-add-chip {
    font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
    padding: 6px 12px; border-radius: 999px; border: 1px solid var(--modal-chip-border);
    background: var(--modal-chip-bg); color: var(--modal-chip-text);
  }
  .quick-add-chip.active {
    border-color: var(--modal-chip-active-border); color: var(--modal-chip-active-text);
    background: var(--modal-chip-active-bg);
  }

  /* ---------- Personal Bests (PB lari & PR gym) ---------- */
  .pb-card { margin-bottom: 4px; }
  .pb-tabs { margin-bottom: 14px; }
  .pb-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .pb-stat-cell { background: var(--bg); border-radius: 12px; padding: 12px; text-align: center; }
  .pb-stat-label { font-size: 11px; color: var(--text-muted); margin-bottom: 4px; }
  .pb-stat-value { font-size: 17px; font-weight: 700; color: var(--text); }
  .pb-stat-date { font-size: 10.5px; color: var(--text-dim); margin-top: 2px; }
  .pb-gym-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pb-gym-card { background: var(--bg); border-radius: 12px; padding: 10px 12px; }
  .pb-gym-name { font-size: 12px; font-weight: 600; color: var(--text); margin-bottom: 4px; }
  .pb-gym-value { font-size: 15px; font-weight: 700; color: var(--text); }
  .pb-gym-sub { font-size: 10.5px; color: var(--text-dim); margin-top: 2px; }

  /* Badge PB/PR otomatis di History - warm amber/terracotta, konsisten sama badge NEW PR di
     halaman Gym standalone (lihat gym-page.js .summary-pr-badge). */
  .log-badge-pb, .log-badge-pr {
    display: inline-flex; align-items: center; flex-shrink: 0; padding: 1px 7px; margin-left: 6px;
    border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: .02em;
    background: linear-gradient(135deg, #D9A441, #C97368); color: #fff; vertical-align: middle;
  }
  /* History detail sesi Gym - dikelompokkan per gerakan, set jadi chip (lihat gymSetsHistoryHtml) */
  .gym-log { padding: 6px 0 10px; border-bottom: 1px solid var(--border); }
  .gym-log-ex { padding: 8px 0; }
  .gym-log-ex + .gym-log-ex { border-top: 1px dashed var(--border); }
  .gym-log-ex-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; }
  .gym-log-ex-name { font-size: 13px; font-weight: 600; color: var(--text); }
  .gym-log-ex-meta { font-size: 11px; color: var(--text-dim); white-space: nowrap; }
  .gym-log-sets { display: flex; flex-wrap: wrap; gap: 6px; }
  .gym-log-set {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px; border-radius: 999px;
    font-size: 12px; line-height: 1.3; background: var(--surface); border: 1px solid var(--border);
    color: var(--text); font-variant-numeric: tabular-nums;
  }
  .gym-log-set-no { font-size: 10px; font-weight: 700; color: var(--text-dim); }
  .gym-log-set-warmup { opacity: .65; }
  .gym-log-set-tag { font-size: 9px; font-weight: 700; letter-spacing: .04em; color: var(--text-dim); text-transform: uppercase; }
  .gym-log-set-pr { background: rgba(217, 164, 65, .16); border-color: rgba(217, 164, 65, .55); }
  .gym-log-set-pr .gym-log-set-tag { color: #D9A441; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) .gym-log-set-pr { background: rgba(232, 167, 158, .14); border-color: rgba(232, 167, 158, .5); }
  }
  :root[data-theme="dark"] .gym-log-set-pr { background: rgba(232, 167, 158, .14); border-color: rgba(232, 167, 158, .5); }
  .gym-log-link { display: block; margin: 10px auto 0; background: none; border: 0; padding: 4px; width: auto; color: var(--text-dim); font-size: 12px; text-decoration: underline; cursor: pointer; }

  /* ================= Redesign 2026-12: layout, warna per sport, komponen baru ================= */
  @media (min-width: 920px) {
    .container { max-width: 1080px; }
    .grind-layout { display: grid; grid-template-columns: 1.1fr 1fr; gap: 0 22px; align-items: start; }
  }
  .grind-col > h2:first-child, .grind-col > .section-header:first-child h2 { margin-top: 8px; }
  .hub-card .btn-primary { background: var(--fa); border-color: var(--fa); color: var(--hub-on-accent); }

  /* Race hero */
  .race-hero { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; margin-bottom: 4px; }
  .race-hero-icon {
    width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center;
    background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); color: var(--fa);
  }
  .race-hero-icon .svg-icon { margin: 0; }
  .race-hero-main { min-width: 0; }
  .race-hero-kicker { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--fa); }
  .race-hero-title { font-size: 18px; font-weight: 700; margin: 2px 0; }
  .race-hero-count { text-align: right; }
  .race-hero-count b { display: block; font-size: 38px; line-height: 1; color: var(--fa); font-variant-numeric: tabular-nums; }
  .race-hero-count span { font-size: 11.5px; color: var(--text-dim); }
  @media (max-width: 520px) {
    .race-hero { grid-template-columns: auto 1fr; }
    .race-hero-count { grid-column: 2; text-align: left; display: flex; align-items: baseline; gap: 6px; }
    .race-hero-count b { display: inline; font-size: 26px; }
  }

  /* Today */
  .today-card .icon-badge { background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent) !important; color: var(--fa) !important; }
  .plan-status-pill {
    display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 4px 11px; border-radius: 999px;
    font-size: 12.5px; font-weight: 700;
  }
  .plan-status-pill .svg-icon { margin: 0; }
  .plan-status-done { background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); color: var(--fa); }
  .plan-status-skipped { background: var(--hub-track); color: var(--text-muted); }
  .today-sessions { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
  .today-session {
    display: flex; align-items: center; flex-wrap: wrap; gap: 4px 12px; padding: 8px 12px; border-radius: 12px;
    background: color-mix(in srgb, var(--fa) 8%, transparent);
  }
  .today-session-title { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--fa); }
  .today-session-title .svg-icon { margin: 0; }
  .today-facts { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-left: auto; }
  .today-fact { display: inline-flex; align-items: baseline; gap: 4px; }
  .today-fact b { font-size: 14px; font-variant-numeric: tabular-nums; }
  .today-fact span { font-size: 11px; color: var(--text-dim); }
  /* Kartu Today versi padat (plan udah Done/Skipped) */
  .today-card-compact .plan-hero { margin-bottom: 2px; }
  .today-card-compact .plan-hero .icon-badge { width: 38px; height: 38px; border-radius: 12px; }
  .today-card-compact .plan-hero-value { font-size: 20px; }
  .today-card-compact .plan-hero .plan-status-pill { margin: 0 0 0 auto; }
  .today-card-compact .plan-hero-subtype { margin: 2px 0 6px; }
  .today-card-compact .today-upnext { margin-top: 12px; padding-top: 10px; }
  .today-upnext {
    display: flex; align-items: center; gap: 8px; margin-top: 14px; padding-top: 12px;
    border-top: 1px solid var(--glass-list-border); font-size: 13px;
  }
  .today-upnext-label { color: var(--text-dim); font-weight: 600; flex-shrink: 0; }
  .today-upnext-title { flex: 1; min-width: 0; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Log a session: 1 baris tile berwarna (gantiin tile + accordion dobel) */
  .quick-log-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
  @media (max-width: 520px) { .quick-log-row { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  .quick-log-rest { margin: 0; display: contents; }
  .quick-log-row .quick-log-tile {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; width: 100%;
    padding: 12px 6px; border-radius: 14px; cursor: pointer; text-decoration: none; font: inherit;
    font-size: 12px; font-weight: 600; color: var(--text); margin: 0;
    background: color-mix(in srgb, var(--fa) 7%, var(--glass-list-bg)); border: 1px solid var(--glass-list-border);
    transition: border-color .15s ease, transform .15s ease;
  }
  .quick-log-row .quick-log-tile:hover { border-color: var(--fa); transform: translateY(-1px); filter: none; }
  .quick-log-ico { width: 34px; height: 34px; border-radius: 11px; }
  .quick-log-label { white-space: nowrap; }
  /* Form log sport cuma muncul kalau dibuka dari tile (atau ?form=/?complete=) - nggak ada lagi
     4 kartu "Log Run/Badminton/..." yang selalu nongol di bawah tile. */
  .forms > details.form-card:not([open]) { display: none; }
  .forms { margin-top: 10px !important; }

  /* This Week */
  .week-top { display: flex; align-items: center; gap: 16px; }
  .week-ring { width: 92px; height: 92px; flex-shrink: 0; }
  .week-ring circle { fill: none; stroke-width: 9; }
  .week-ring .ring-bg { stroke: var(--hub-track); }
  .week-ring .ring-fg { stroke: var(--fa); stroke-linecap: round; transform: rotate(-90deg); transform-origin: center; }
  .week-ring .ring-main { fill: var(--text); font-size: 17px; font-weight: 800; }
  .week-ring .ring-sub { fill: var(--text-dim); font-size: 9px; font-weight: 600; }
  .week-stats { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .week-stats b { display: block; font-size: 18px; font-variant-numeric: tabular-nums; }
  .week-stats span { font-size: 11.5px; color: var(--text-dim); }
  .week-bars { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-top: 16px; }
  .week-bar { display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 11px; color: var(--text-dim); }
  .week-bar.is-today { color: var(--text); font-weight: 800; }
  .week-bar-col { height: 72px; width: 100%; max-width: 34px; display: flex; flex-direction: column-reverse; gap: 2px; }
  .week-bar-seg { display: block; width: 100%; border-radius: 6px; }
  .week-bar-ghost { display: block; width: 100%; border-radius: 6px; border: 1.5px dashed var(--border-hover); box-sizing: border-box; }
  .week-bar-empty { display: block; width: 100%; height: 4px; border-radius: 4px; background: var(--hub-track); }
  .week-legend { display: flex; flex-wrap: wrap; gap: 12px; margin: 10px 0 2px; font-size: 11.5px; color: var(--text-muted); }
  .week-legend i { display: inline-block; width: 9px; height: 9px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
  .week-legend i.is-ghost { border: 1.5px dashed var(--border-hover); box-sizing: border-box; }

  /* Schedule: 1 kartu berisi baris per hari */
  .schedule-list { padding: 4px 14px !important; }
  .schedule-list .schedule-day-card { border-radius: 0; margin: 0; padding: 12px 0; border: 0; border-bottom: 1px solid var(--glass-list-border); }
  .schedule-list .schedule-day-card:last-child { border-bottom: 0; }
  .schedule-list .schedule-day-card-today {
    margin: 0 -14px; padding: 12px 14px; box-shadow: none; border-color: var(--glass-list-border);
    background: linear-gradient(90deg, color-mix(in srgb, var(--c-grind) 10%, transparent), transparent);
  }
  .schedule-list .schedule-day-card-today .schedule-day-short,
  .schedule-list .schedule-day-card-today .schedule-day-num { color: var(--c-grind); }
  .schedule-list .schedule-day-card-race { margin: 0 -14px; padding: 12px 14px; background: color-mix(in srgb, var(--c-race) 9%, transparent); }
  .schedule-session-title-row > .svg-icon:first-child {
    width: 28px; height: 28px; padding: 6px; border-radius: 9px; flex-shrink: 0; margin: 0 4px 0 0; box-sizing: border-box;
    background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); color: var(--fa);
  }
  .schedule-session-note-row { padding-left: 36px; }
  .schedule-session-note { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .schedule-done-icon {
    width: 18px; height: 18px; border-radius: 50%; display: inline-grid; place-items: center;
    background: var(--fa, var(--success)); color: var(--hub-on-accent);
  }
  .schedule-done-icon .svg-icon { margin: 0; }
  .schedule-next-week > summary { margin: 10px 0 8px; }

  /* Weekly running trend */
  .trend-chart { width: 100%; height: 150px; display: block; }
  .trend-grid { stroke: var(--glass-list-border); }
  .trend-val { fill: var(--text-muted); font-size: 10px; font-weight: 700; }
  .trend-lbl { fill: var(--text-dim); font-size: 10px; }

  /* This Month */
  .sport-sum-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .sport-sum-wide { grid-column: 1 / -1; }
  .sport-sum-card .card-label { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; }
  .sport-sum-card .card-value { font-size: 21px; font-weight: 800; margin-top: 8px; }
  .sport-sum-card .card-sub { color: var(--text-muted); }
  .lift-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  .lift-chip { font-size: 12px; padding: 4px 9px; border-radius: 8px; background: color-mix(in srgb, var(--fa) 10%, transparent); }
  .lift-chip b { color: var(--fa); }

  /* PB: sel bertint emas, yang baru dapet outline + tag New */
  .pb-card .pb-stat-cell, .pb-card .pb-gym-card { background: color-mix(in srgb, var(--c-pr) 8%, transparent); }
  .pb-card .pb-new { outline: 1.5px solid var(--c-pr); }
  .pb-new-tag { margin-left: 6px; font-size: 9.5px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: var(--c-pr); }

  /* History: 1 kartu, header per minggu, ikon berwarna */
  .history-list { padding: 4px 0 10px !important; }
  .history-week { display: flex; justify-content: space-between; gap: 8px; padding: 12px 14px 6px; font-size: 11.5px; font-weight: 700; color: var(--text-dim); text-transform: uppercase; letter-spacing: .04em; }
  .history-list .history-row { background: none; border: 0; border-radius: 0; margin: 0; border-bottom: 1px solid var(--glass-list-border); }
  .history-list .history-row > summary { display: flex; align-items: center; gap: 10px; padding: 10px 14px; }
  .history-list .history-row > summary::before { display: none; }
  .history-list .history-row > .log-detail-body { padding: 0 14px 12px 56px; }
  .history-ico { width: 32px; height: 32px; border-radius: 10px; }
  .history-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .history-title { font-size: 14px; font-weight: 600; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 0; }
  .history-facts { font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  .history-when { font-size: 11.5px; color: var(--text-dim); text-align: right; white-space: nowrap; line-height: 1.35; }
  .history-list #history-show-all { width: calc(100% - 28px) !important; margin: 10px 14px 0 !important; }
  .log-badge-pb, .log-badge-pr { background: color-mix(in srgb, var(--c-pr) 18%, transparent) !important; color: var(--c-pr) !important; }

  /* FAB "+ Plan" ikut warna Grind */
  .grind-fab { background: var(--c-grind) !important; color: var(--hub-on-accent) !important; border: none !important;
    box-shadow: 0 10px 26px color-mix(in srgb, var(--c-grind) 38%, transparent) !important; }
`;

// Triggered from the "+ Plan" FAB (grindFabHtml opens the Add Plan dialog first; the link inside
// it, "Paste Training Plan (TSV)", opens this bulk-import dialog) - kept as a separate dialog so
// pasting many rows at once doesn't clutter the single-plan Quick-Add form.
function importModalHtml() {
  return `<dialog class="modal-dialog glass-card" id="import-plan-modal">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3>${svgIconLabel("clipboard", "Import / Paste Training Plan", { size: 16 })}</h3>
        <button type="button" class="modal-close-btn" id="import-plan-close" aria-label="Close">${svgIcon("close", { size: 16 })}</button>
      </div>
      <p class="modal-dialog-caption">Paste tab-separated rows from Google Sheets/Excel, column order:</p>
      <p class="modal-dialog-caption-cols">Date · Day · Week # · Phase · Session Type · Target Distance (km) · Target Pace · Target HR · Description/Instructions · Status · Actual Distance (km) · Actual Avg Pace</p>
      <form method="POST" action="/hub/grind/import">
        <textarea name="tsv" rows="8" placeholder="Paste data here..." required></textarea>
        <button type="submit">Import</button>
      </form>
    </div>
  </dialog>`;
}

function importModalScript() {
  return `<script>
    (function () {
      var modal = document.getElementById("import-plan-modal");
      var close = document.getElementById("import-plan-close");
      if (!modal) return;
      if (close) close.addEventListener("click", function () { modal.close(); });
      modal.addEventListener("click", function (e) { if (e.target === modal) modal.close(); });
    })();
  </script>`;
}

// ---------- Log Run/Badminton/Gym forms ----------

function subtypeOptions(options, selected) {
  return options.map((o) => `<option value="${o}" ${o === selected ? "selected" : ""}>${o}</option>`).join("");
}

function hiddenPlanId(prefill) {
  return prefill?.planId ? `<input type="hidden" name="plan_id" value="${prefill.planId}">` : "";
}

function sessionTimeRadios(name, defaultTime) {
  return `<div class="radio-row" style="margin-bottom:8px;">
    <label><input type="radio" name="${name}" value="AM" ${defaultTime === "AM" ? "checked" : ""}>AM</label>
    <label><input type="radio" name="${name}" value="PM" ${defaultTime === "PM" ? "checked" : ""}>PM</label>
  </div>`;
}

// Tanggal sesi (default hari ini, max hari ini) - biar bisa nyatet sesi yang lupa di-log kemarin
// dst. prefill.sessionDate diisi router dari ?complete=<planId> (tanggal plan-nya) atau ?date=.
function sessionDateFieldHtml(prefill, todayKey) {
  return `<label>Date</label>
      <input type="date" name="session_date" value="${escapeHtml(prefill?.sessionDate || todayKey)}" max="${todayKey}" required>`;
}

function sportFormSummaryHtml(iconSvg, label) {
  return `<summary class="sport-form-summary"><span class="sport-form-summary-icon">${svgIcon(iconSvg, { size: 18 })}</span>Log ${label}</summary>`;
}

// Dipakai Run & Swim - sama-sama jarak + durasi + pace (hybrid auto-calc/manual, lihat
// pacecalcScript). key = prefix id DOM ("run"/"swim"), dipakai jamak biar skrip bisa wire
// beberapa form sejenis dengan 1 fungsi generik. unit "km" (Run) atau "m" (Swim, dicatat dalam
// meter sesuai kebiasaan renang) - distance_km di DB tetap km, konversi meter<->km ditangani di
// sini (tampilan) dan di router (submit), lihat formatSessionDistance/registerDistanceSportRoute.
function distanceSportFormHtml({ key, iconSvg, label, action, subtypes, open, prefill, defaultTime, todayKey, unit = "km" }) {
  const isSwim = unit === "m";
  const distanceVal = isSwim
    ? prefill?.distanceKm != null
      ? Math.round(prefill.distanceKm * 1000)
      : ""
    : (prefill?.distanceKm ?? "");

  return `<details class="form-card" id="form-${key}" ${open ? "open" : ""}>
    ${sportFormSummaryHtml(iconSvg, label)}
    <form method="POST" action="${action}">
      ${hiddenPlanId(prefill)}
      ${sessionDateFieldHtml(prefill, todayKey)}
      ${sessionTimeRadios("session_time", defaultTime)}
      ${subtypes?.length ? `<label>Type</label><select name="sub_type">${subtypeOptions(subtypes, prefill?.subType)}</select>` : ""}
      <label>Distance (${isSwim ? "meters" : "km"})</label>
      <input type="number" step="${isSwim ? "1" : "0.01"}" name="distance_km" id="${key}-distance" value="${distanceVal}">
      <label>Duration (min or min:sec)</label>
      <input type="text" inputmode="decimal" placeholder="52 or 51:55" name="duration_min" id="${key}-duration">
      <label>Avg Pace (MM:SS/${isSwim ? "100m" : "km"})</label>
      <input type="text" name="avg_pace" id="${key}-pace" placeholder="auto from distance & duration, or enter manually">
      <label>Avg HR (bpm)</label>
      <input type="number" name="avg_hr">
      <label>Notes</label>
      <textarea name="notes" rows="2"></textarea>
      <button type="submit">Save</button>
    </form>
  </details>`;
}

function runFormHtml({ open, prefill, defaultTime, todayKey }) {
  return distanceSportFormHtml({
    key: "run", iconSvg: "activity", label: "Run", action: "/hub/grind/sessions/run",
    subtypes: RUN_SUBTYPES, open, prefill, defaultTime, todayKey,
  });
}

function swimFormHtml({ open, prefill, defaultTime, todayKey }) {
  return distanceSportFormHtml({
    key: "swim", iconSvg: "waves", label: "Swim", action: "/hub/grind/sessions/swim",
    subtypes: null, open, prefill, defaultTime, todayKey, unit: "m",
  });
}

// Dipakai Badminton & Tennis - sama-sama durasi + quick-chips 60/90/120 menit.
function durationSportFormHtml({ key, iconSvg, label, action, subtypes, open, prefill, defaultTime, todayKey }) {
  return `<details class="form-card" id="form-${key}" ${open ? "open" : ""}>
    ${sportFormSummaryHtml(iconSvg, label)}
    <form method="POST" action="${action}">
      ${hiddenPlanId(prefill)}
      ${sessionDateFieldHtml(prefill, todayKey)}
      ${sessionTimeRadios("session_time", defaultTime)}
      <label>Type</label>
      <select name="sub_type">${subtypeOptions(subtypes, prefill?.subType)}</select>
      <label>Duration (min or min:sec)</label>
      <div class="button-row" style="margin-bottom:8px;">
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('${key}-duration').value=60">60</button>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('${key}-duration').value=90">90</button>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('${key}-duration').value=120">120</button>
      </div>
      <input type="text" inputmode="decimal" placeholder="52 or 51:55" name="duration_min" id="${key}-duration">
      <label>Avg HR (bpm, optional)</label>
      <input type="number" name="avg_hr">
      <label>Notes</label>
      <textarea name="notes" rows="2"></textarea>
      <button type="submit">Save</button>
    </form>
  </details>`;
}

function badmintonFormHtml({ open, prefill, defaultTime, todayKey }) {
  return durationSportFormHtml({
    key: "badminton", iconSvg: "racket", label: "Badminton", action: "/hub/grind/sessions/badminton",
    subtypes: BADMINTON_SUBTYPES, open, prefill, defaultTime, todayKey,
  });
}

function tennisFormHtml({ open, prefill, defaultTime, todayKey }) {
  return durationSportFormHtml({
    key: "tennis", iconSvg: "tennisBall", label: "Tennis", action: "/hub/grind/sessions/tennis",
    subtypes: TENNIS_SUBTYPES, open, prefill, defaultTime, todayKey,
  });
}

// ---------- Today's Plan + Interactive Quick Logger (gabungan, biar nggak perlu scroll ke
// section terpisah buat nge-log - lihat quickAddScript buat wiring klik tile -> buka form) ----------

// Baris "Up Next" di bawah kartu Today - sesi PENDING berikutnya minggu ini (selain plan hari ini).
function upNextRowHtml(upNextPlan, todayKey) {
  if (!upNextPlan) {
    return `<div class="today-upnext"><span class="today-upnext-label">Up Next</span><span class="today-upnext-title" style="color:var(--text-dim);font-weight:500;">All caught up this week</span></div>`;
  }
  const day = upNextPlan.plan_date === todayKey ? "Today" : WEEKDAYS[new Date(`${upNextPlan.plan_date}T00:00:00Z`).getUTCDay()];
  const title = upNextPlan.title || SESSION_TYPE_LABEL_TEXT[upNextPlan.session_type] || upNextPlan.session_type;
  const dist = upNextPlan.target_distance_km ? ` · ${upNextPlan.target_distance_km} km` : "";
  return `<div class="today-upnext" style="--fa:${planAccent(upNextPlan)}">
    <span class="today-upnext-label">Up Next</span>
    <span class="today-upnext-title">${escapeHtml(title)}${dist}</span>
    <span class="schedule-time-badge">${day}${upNextPlan.scheduled_time ? ` · ${escapeHtml(upNextPlan.scheduled_time)}` : ""}</span>
  </div>`;
}

function todayPlanAndLoggerHtml({ todayPlan, otherTodayPlans = [], todaySessions, upNextPlan, openForm, prefill, defaultTime, todayKey }) {

  let body;
  // Plan udah DONE/SKIPPED/moved: kartu dipadetin (hero kecil, pill status sebaris sama judul)
  // - nggak ada tombol aksi lagi, jadi hero gede cuma makan tempat.
  const compact = !!todayPlan && todayPlan.status !== "PENDING";
  let statusPill = "";
  if (compact) {
    const moved = isMovedGymMarker(todayPlan);
    const statusText = moved
      ? svgIconLabel("arrowRight", "Moved to Tomorrow", { size: 14 })
      : todayPlan.status === "DONE"
        ? svgIconLabel("check", "Done", { size: 14 })
        : svgIconLabel("skip", "Skipped", { size: 14 });
    const pillCls = moved || todayPlan.status !== "DONE" ? "plan-status-skipped" : "plan-status-done";
    statusPill = `<div class="plan-status-pill ${pillCls}">${statusText}</div>`;
  }
  if (!todayPlan) {
    body = `<div class="empty-state">No plan scheduled for today.</div>`;
  } else {
    body = `${planHeroHtml(todayPlan, statusPill)}${planFactsGridHtml(todayPlan)}
      ${todayPlan.instructions ? `<div class="card-sub" style="margin-top:2px;">${escapeHtml(todayPlan.instructions)}</div>` : ""}`;

    if (todayPlan.status === "PENDING") {
      if (todayPlan.virtual && todayPlan.session_type === "GYM") {
        body += `<div class="button-row" style="margin-top:10px;">
          ${quickGymDoneButtonHtml(todayPlan.sub_type, { extraClass: "flex-3", label: "Log Gym", primary: true, startTime: todayPlan.start_time })}
        </div>
        <div class="button-row" style="margin-top:6px;">
          <form method="POST" action="/hub/grind/plan/gym/move-to-tomorrow" class="flex-3" style="margin:0;">
            <button type="submit" class="btn-secondary btn-sm">${svgIconLabel("arrowRight", "Move to Tomorrow", { size: 14 })}</button>
          </form>
          ${virtualSkipFormHtml(todayPlan, "flex-1")}
        </div>`;
      } else if (isVirtualRunPlan(todayPlan)) {
        body += `<div class="button-row" style="margin-top:10px;">
          <a class="btn-primary btn-sm flex-3" href="${virtualRunLogHref(todayPlan)}">${svgIconLabel("activity", "Log Run", { size: 14 })}</a>
          ${virtualSkipFormHtml(todayPlan, "flex-1")}
        </div>`;
      } else if (todayPlan.virtual && todayPlan.session_type === "BADMINTON") {
        body += `<div class="button-row" style="margin-top:10px;">
          <a class="btn-primary btn-sm flex-3" href="#form-badminton" onclick="document.getElementById('form-badminton').open=true;event.preventDefault();document.getElementById('form-badminton').scrollIntoView({behavior:'smooth'});">${svgIconLabel("racket", "Log Badminton", { size: 14 })}</a>
        </div>
        <div class="button-row" style="margin-top:6px;">
          <form method="POST" action="/hub/grind/plan/badminton/move-to-tomorrow" class="flex-3" style="margin:0;">
            <button type="submit" class="btn-secondary btn-sm">${svgIconLabel("arrowRight", "Move to Tomorrow", { size: 14 })}</button>
          </form>
          ${virtualSkipFormHtml(todayPlan, "flex-1")}
        </div>`;
      } else {
        const completeBtn =
          todayPlan.session_type === "REST"
            ? `<form method="POST" action="/hub/grind/plan/${todayPlan.id}/complete-rest" class="flex-3" style="margin:0;">
                 <button type="submit" class="btn-primary btn-sm">${svgIconLabel("check", "Complete", { size: 14 })}</button>
               </form>`
            : `<a class="btn-primary btn-sm flex-3" href="/hub/grind?complete=${todayPlan.id}#today-logger">${svgIconLabel("check", "Complete Plan", { size: 14 })}</a>`;
        body += `<div class="button-row" style="margin-top:10px;">
          ${completeBtn}
          <form method="POST" action="/hub/grind/plan/${todayPlan.id}/skip" class="flex-1" style="margin:0;">
            <button type="submit" class="btn-secondary btn-sm">Skip</button>
          </form>
        </div>
        <form method="POST" action="/hub/grind/plan/${todayPlan.id}/move-to-tomorrow" style="margin-top:6px;">
          <button type="submit" class="btn-secondary btn-sm">${svgIconLabel("arrowRight", "Move to Tomorrow", { size: 14 })}</button>
        </form>`;
      }
    }
  }

  // Hari ini bisa punya >1 plan sekarang (grind_plans unique per phone+plan_date+session_type,
  // bukan per phone+plan_date doang - lihat schema.sql), mis. Gym default + Tennis asli di tanggal
  // yang sama. Plan "primary" di atas tetep dapet hero besar; sisanya dirender ringkas di sini,
  // pakai komponen yang sama kayak Schedule (scheduleSessionRowHtml) biar nggak dobel logic.
  const otherPlansHtml = otherTodayPlans.length
    ? `<div class="today-other-plans">${otherTodayPlans.map((p) => scheduleSessionRowHtml(p, todayKey)).join("")}</div>`
    : "";

  const sessions = todaySessions.length
    ? `<div class="today-sessions">${todaySessions.map(todaySessionFactsHtml).join("")}</div>`
    : "";

  const prefillFor = (key) => (openForm === key ? prefill : null);
  const formsHtml = `<div class="forms" style="margin-top:12px;">
    ${runFormHtml({ open: openForm === "run", prefill: prefillFor("run"), defaultTime, todayKey })}
    ${badmintonFormHtml({ open: openForm === "badminton", prefill: prefillFor("badminton"), defaultTime, todayKey })}
    ${swimFormHtml({ open: openForm === "swim", prefill: prefillFor("swim"), defaultTime, todayKey })}
    ${tennisFormHtml({ open: openForm === "tennis", prefill: prefillFor("tennis"), defaultTime, todayKey })}
  </div>`;

  const todayHeading = `Today · ${dateLabel(todayKey)}`;
  return `<h2>${escapeHtml(todayHeading)}</h2>
  <div class="card glass-card hub-card today-card${compact ? " today-card-compact" : ""}" style="--fa:${planAccent(todayPlan)}">${body}${otherPlansHtml}${sessions}${upNextRowHtml(upNextPlan, todayKey)}</div>
  ${quickAddTilesGrindPage()}${formsHtml}`;
}

// Klik tile Run/Badminton/Gym -> buka <details class="form-card"> yang sesuai persis di bawah
// tile-nya (nggak navigate/reload) & tutup form lain yang lagi kebuka, biar cuma 1 form aktif
// dalam satu waktu kayak accordion.
function quickAddScript() {
  return `<script>
    document.querySelectorAll('.quick-log-tile[data-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.form-card[id^="form-"]').forEach(function (d) {
          if (d.id !== btn.dataset.target) d.open = false;
        });
        var target = document.getElementById(btn.dataset.target);
        if (!target) return;
        target.open = true;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  </script>`;
}

// ---------- Weekly Plan vs Actual ----------

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

// This Week: ring km lari vs target + statistik + bar per hari (segmen per sesi, warna per sport,
// tinggi ~ durasi). Hari yang masih ada plan PENDING dapet bar putus-putus ("planned").
function weeklyProgressHtml({ weekPlans, weekSessions, weekTargetKm, weekStart, weekEnd, todayKey }) {
  const actualKm = weekSessions.filter((s) => s.type === "RUN").reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);
  const activeDays = new Set(weekSessions.map((s) => s.session_date)).size;
  const trainable = weekPlans.filter((p) => p.session_type !== "REST");
  const doneCount = trainable.filter((p) => p.status === "DONE").length;
  const totalMin = weekSessions.reduce((sum, s) => sum + (Number(s.duration_min) || 0), 0);
  const hours = `${Math.floor(totalMin / 60)}:${String(Math.round(totalMin % 60)).padStart(2, "0")}`;

  const ratio = weekTargetKm > 0 ? Math.min(1, actualKm / weekTargetKm) : 0;
  const circ = 2 * Math.PI * 38;
  const ring = `<svg class="week-ring" viewBox="0 0 92 92" aria-hidden="true">
    <circle class="ring-bg" cx="46" cy="46" r="38"/>
    <circle class="ring-fg" cx="46" cy="46" r="38" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - ratio)).toFixed(1)}"/>
    <text x="46" y="48" text-anchor="middle" class="ring-main">${actualKm.toFixed(1)}</text>
    <text x="46" y="62" text-anchor="middle" class="ring-sub">of ${weekTargetKm.toFixed(0)} km</text>
  </svg>`;

  const dates = allDateKeysInRange(weekStart, weekEnd);
  const minutesOf = (s) => Number(s.duration_min) || 25;
  const dayTotals = dates.map((d) => weekSessions.filter((s) => s.session_date === d).reduce((sum, s) => sum + minutesOf(s), 0));
  const scale = 64 / Math.max(90, ...dayTotals);
  const bars = dates
    .map((d, i) => {
      const sessions = weekSessions.filter((s) => s.session_date === d);
      const pending = weekPlans.filter((p) => p.plan_date === d && p.status === "PENDING" && p.session_type !== "REST");
      let col;
      if (sessions.length) {
        col = sessions
          .map((s) => `<span class="week-bar-seg" style="height:${Math.max(8, Math.round(minutesOf(s) * scale))}px;background:${sessionAccent(s)}" title="${escapeHtml(s.sub_type || s.type)}"></span>`)
          .join("");
      } else if (pending.length) {
        const isRace = pending.some((p) => p.session_type === "RACE DAY");
        col = `<span class="week-bar-ghost" style="height:${isRace ? 56 : 30}px;${isRace ? "border-color:var(--c-race);" : ""}"></span>`;
      } else {
        col = `<span class="week-bar-empty"></span>`;
      }
      return `<div class="week-bar${d === todayKey ? " is-today" : ""}"><div class="week-bar-col">${col}</div>${DAY_LETTERS[i]}</div>`;
    })
    .join("");

  const typesThisWeek = [...new Set(weekSessions.map((s) => s.type))];
  const legend = typesThisWeek
    .map((t) => `<span><i style="background:${SESSION_ACCENT[t] || "var(--c-grind)"}"></i>${escapeHtml(SESSION_TYPE_LABEL_TEXT[t] || t.charAt(0) + t.slice(1).toLowerCase())}</span>`)
    .join("");

  return `<h2>This Week</h2>
  <div class="card glass-card hub-card week-card" style="--fa:var(--c-run)">
    <div class="week-top">
      ${ring}
      <div class="week-stats">
        <div><b>${activeDays}/7</b><span>active days</span></div>
        <div><b>${doneCount}/${trainable.length}</b><span>sessions done</span></div>
        <div><b>${hours}</b><span>hours trained</span></div>
      </div>
    </div>
    <div class="week-bars">${bars}</div>
    <div class="week-legend">${legend}<span><i class="is-ghost"></i>Planned</span></div>
    <details class="inline-toggle">
      <summary>Change weekly target</summary>
      <div class="inline-toggle-body">
        <form method="POST" action="/hub/grind/settings/weekly-target">
          <label>Weekly run target (km)</label>
          <input type="number" step="0.1" name="weekly_run_target_km" value="${weekTargetKm}">
          <button type="submit">Save</button>
        </form>
      </div>
    </details>
  </div>`;
}

// Tren lari mingguan 8 minggu terakhir (termasuk minggu ini) - dari allRunSessions (sudah di-query
// buat Personal Bests, jadi nggak nambah query). Minggu ini solid + garis putus-putus sampai target.
function weeklyRunTrendHtml({ allRunSessions, weekStart, weekTargetKm, longestRun }) {
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const start = addDaysToKey(weekStart, -7 * i);
    const end = addDaysToKey(start, 6);
    const km = allRunSessions
      .filter((s) => s.session_date >= start && s.session_date <= end)
      .reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);
    weeks.push({ start, km });
  }
  const maxKm = Math.max(weekTargetKm || 0, ...weeks.map((w) => w.km), 5);
  const H = 96, top = 18, colW = 30, gap = 19;
  const y = (km) => top + H - (km / maxKm) * H;
  const bars = weeks
    .map((w, i) => {
      const x = 14 + i * (colW + gap);
      const isCurrent = i === weeks.length - 1;
      const h = Math.max(2, (w.km / maxKm) * H);
      const d = new Date(`${w.start}T00:00:00Z`);
      const lbl = i === 0 || d.getUTCDate() <= 7 ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : String(d.getUTCDate());
      const target =
        isCurrent && weekTargetKm > w.km
          ? `<rect x="${x}" y="${y(weekTargetKm).toFixed(1)}" width="${colW}" height="${(y(w.km) - y(weekTargetKm)).toFixed(1)}" rx="6" fill="none" stroke="var(--c-run)" stroke-dasharray="4 3"/>`
          : "";
      const valY = isCurrent && weekTargetKm > w.km ? y(weekTargetKm) - 5 : y(w.km) - 5;
      const valText = isCurrent && weekTargetKm > w.km ? `${w.km.toFixed(1)} / ${weekTargetKm.toFixed(0)}` : w.km.toFixed(w.km < 10 && w.km % 1 ? 1 : 0);
      return `<rect x="${x}" y="${(top + H - h).toFixed(1)}" width="${colW}" height="${h.toFixed(1)}" rx="6" fill="var(--c-run)" opacity="${isCurrent ? 1 : 0.5}"/>
        ${target}
        <text class="trend-val" x="${x + colW / 2}" y="${valY.toFixed(1)}" text-anchor="middle">${valText}</text>
        <text class="trend-lbl" x="${x + colW / 2}" y="${top + H + 16}" text-anchor="middle">${lbl}</text>`;
    })
    .join("");
  const past = weeks.slice(0, -1);
  const avg = past.reduce((sum, w) => sum + w.km, 0) / past.length;
  return `<h2>Weekly Running · last 8 weeks</h2>
  <div class="card glass-card hub-card" style="--fa:var(--c-run)">
    <svg class="trend-chart" viewBox="0 0 400 140" preserveAspectRatio="none" role="img" aria-label="Weekly running distance, last 8 weeks">
      <line class="trend-grid" x1="0" y1="${top}" x2="400" y2="${top}"/>
      <line class="trend-grid" x1="0" y1="${top + H / 2}" x2="400" y2="${top + H / 2}"/>
      <line class="trend-grid" x1="0" y1="${top + H}" x2="400" y2="${top + H}"/>
      ${bars}
    </svg>
    <div class="card-sub">Avg <b style="color:var(--text)">${avg.toFixed(1)} km/week</b> over the previous 7 weeks${longestRun ? ` · longest run ${longestRun.km.toFixed(1)} km (${escapeHtml(dateLabel(longestRun.date))})` : ""}</div>
  </div>`;
}

// ---------- Schedule & Plan Viewer ----------

// Ikon check inline (pengganti emoji centang) - dipakai di item jadwal yang udah Completed, warna
// var(--success) biar konsisten sama state "done" di tempat lain (mis. set-row-done di gym-page.js).
function scheduleDoneIconHtml() {
  return `<span class="schedule-done-icon">${svgIcon("check", { size: 12 })}</span>`;
}

function scheduleSkipIconHtml() {
  return `<span class="schedule-skip-icon">${svgIcon("arrowRight", { size: 12 })}</span>`;
}

// Chip "Moved" buat marker row yang dibiarin di hari ini pas plan Gym virtual dipindah ke besok
// (lihat router.js: POST /hub/grind/plan/gym/move-to-tomorrow) - beda dari scheduleSkipIconHtml
// (ikon doang) karena marker ini perlu keliatan JELAS beda dari skip biasa.
function scheduleMovedBadgeHtml() {
  return `<span class="schedule-skip-icon">${svgIconLabel("arrowRight", "Moved", { size: 11 })}</span>`;
}

// Marker row ini dibedain dari SKIPPED biasa lewat prefix di instructions (satu-satunya tempat
// yang aman buat nandain tanpa nambah kolom status baru) - lihat MOVED_NOTE_PREFIX. Berlaku buat
// Gym & Badminton (satu-satunya 2 jenis plan yang punya versi "virtual"/default).
function isMovedGymMarker(plan) {
  return (
    !plan.virtual &&
    ["GYM", "BADMINTON"].includes(plan.session_type) &&
    typeof plan.instructions === "string" &&
    plan.instructions.startsWith(MOVED_NOTE_PREFIX)
  );
}

function addDaysToKey(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Semua tanggal dalam 1 rentang minggu (Senin-Minggu, dari getWeekDateBoundsWib/
// getNextWeekDateBoundsWib di router.js) - dipakai buat bikin 1 Day Card per tanggal walau belum
// ada plan sama sekali di tanggal itu (spec: "Keep empty days visible... full 7-day week stays
// scannable", bukan cuma render tanggal yang kebetulan ada plan-nya).
function allDateKeysInRange(startKey, endKey) {
  const dates = [];
  let cursor = startKey;
  let guard = 0;
  while (guard < 31) {
    dates.push(cursor);
    if (cursor === endKey) break;
    cursor = addDaysToKey(cursor, 1);
    guard++;
  }
  return dates;
}

function shortDayLabel(dateKey) {
  return WEEKDAYS[new Date(`${dateKey}T00:00:00Z`).getUTCDay()].toUpperCase();
}

function dayNumLabel(dateKey) {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDate();
}

// Badge jam compact dashed-border (ganti pill solid + teks "Tentative" lama) - ikon clock buat
// sesi tentative (jadwal DEFAULT doang, bisa berubah ngikutin jadwal aktual - makanya teks
// "Tentative"-nya sengaja dihapus, cukup ikon biar nggak berkesan kaku/wajib), ikon check/skip
// buat yang statusnya udah diproses.
function scheduleTimeBadgeHtml(plan) {
  if (!plan.scheduled_time) return "";
  let icon = "";
  if (plan.status === "DONE") icon = svgIcon("check", { size: 11 });
  else if (plan.status === "SKIPPED") icon = svgIcon("arrowRight", { size: 11 });
  else if (plan.tentative) icon = svgIcon("clock", { size: 11 });
  return `<span class="schedule-time-badge tabular-nums">${icon ? `<span class="schedule-time-badge-icon">${icon}</span>` : ""}${plan.scheduled_time}</span>`;
}

// Tombol "Done" buat plan Gym virtual hari ini - buka dialog gymDoneModalHtml (jam selesai,
// durasi, paste log opsional) yang POST ke /hub/grind/sessions/gym/quick. Plan virtual otomatis
// jadi DONE lewat markCompletedGymPlans karena ada sesi GYM di tanggal itu. Selalu buat HARI INI
// (route-nya pakai todayDateKeyWib), jadi cuma dirender di plan hari ini.
// dateKey opsional - dipakai tombol "Log" di jadwal hari yang udah lewat (dialog kebuka dengan
// tanggal itu); kosong = hari ini.
// Plan lari default (virtual, lihat gym-program.js: DEFAULT_RUN_SCHEDULE) - belum ada plan.id, jadi
// "Log" buka form Run di /hub/grind dengan jenis (subtype) & tanggal (kalau udah lewat) ke-prefill.
function isVirtualRunPlan(plan) {
  return !!plan && plan.virtual && ["EASY", "QUALITY", "LONG RUN"].includes(plan.session_type);
}
function virtualRunLogHref(plan, todayKey) {
  const date = todayKey && plan.plan_date < todayKey ? `&date=${plan.plan_date}` : "";
  return `/hub/grind?form=run&subtype=${encodeURIComponent(plan.sub_type || "")}${date}#today-logger`;
}

// Tombol Skip buat plan default (virtual) - POST /hub/grind/plan/virtual/skip, yang nyimpen plan
// itu jadi row SKIPPED asli di tanggalnya (lihat router.js).
function virtualSkipFormHtml(plan, extraClass = "") {
  return `<form method="POST" action="/hub/grind/plan/virtual/skip" class="${extraClass}" style="margin:0;">
    <input type="hidden" name="plan_date" value="${escapeHtml(plan.plan_date)}">
    <input type="hidden" name="session_type" value="${escapeHtml(plan.session_type)}">
    <button type="submit" class="btn-secondary btn-sm">Skip</button>
  </form>`;
}

function quickGymDoneButtonHtml(split, { extraClass = "", dateKey = "", label = "Done", primary = false, startTime = "" } = {}) {
  return `<button type="button" class="${primary ? "btn-primary" : "btn-secondary"} btn-sm ${extraClass}" data-gym-done="${escapeHtml(split || "")}" data-gym-date="${escapeHtml(dateKey)}" data-gym-start="${escapeHtml(startTime || "")}">${svgIconLabel("check", label, { size: 14 })}</button>`;
}

const GYM_LOG_PLACEHOLDER = `Full Squat
Set 1: 25 kg x 10 [Warm-up]
Set 2: 45 kg x 8

Lever Narrow Grip Seated Row
Set 1: 10 reps

Front Plank
Set 1: 45s`;

function gymDoneModalHtml(todayKey) {
  return `<dialog class="modal-dialog glass-card" id="gym-done-modal">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3>${svgIcon("dumbbell", { size: 16 })}<span id="gym-done-title">Gym Done</span></h3>
        <button type="button" class="modal-close-btn" id="gym-done-close" aria-label="Close">${svgIcon("close", { size: 16 })}</button>
      </div>
      <form method="POST" action="/hub/grind/sessions/gym/quick">
        <label>Split</label>
        <select name="sub_type" id="gym-done-subtype">${GYM_SPLITS.map((sp) => `<option value="${escapeHtml(sp)}">${escapeHtml(sp)}</option>`).join("")}</select>
        <label>Date</label>
        <input type="date" name="session_date" id="gym-done-date" value="${todayKey}" max="${todayKey}" data-today="${todayKey}" required>
        <div class="schedule-time-grid">
          <div>
            <label>Started at</label>
            <input type="time" name="start_time" id="gym-done-starttime">
          </div>
          <div>
            <label>Duration (optional)</label>
            <input type="text" inputmode="decimal" placeholder="52 or 51:55" name="duration_min">
          </div>
        </div>
        <label>Workout log (optional)</label>
        <textarea name="gym_log" rows="10" placeholder="${escapeHtml(GYM_LOG_PLACEHOLDER)}"></textarea>
        <p class="modal-dialog-caption">One exercise per block, then <b>Set N: kg x reps</b>, <b>N reps</b>, or <b>Ns</b>. Optional tags: [Warm-up], [Failure], @ RPE 8. You can also add or edit it later from History.</p>
        <button type="submit">Save</button>
      </form>
    </div>
  </dialog>`;
}

function gymDoneModalScript() {
  return `<script>
    (function () {
      var modal = document.getElementById("gym-done-modal");
      if (!modal) return;
      function nowWib() {
        try {
          return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
        } catch (e) {
          var d = new Date();
          return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
        }
      }
      function yesterdayOf(key) {
        var d = new Date(key + "T00:00:00Z");
        if (isNaN(d.getTime())) return "";
        d.setUTCDate(d.getUTCDate() - 1);
        return d.toISOString().slice(0, 10);
      }
      document.querySelectorAll("[data-gym-done]").forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          var split = btn.getAttribute("data-gym-done") || "";
          if (split) document.getElementById("gym-done-subtype").value = split;
          var dateInput = document.getElementById("gym-done-date");
          var pastDate = btn.getAttribute("data-gym-date");
          // link "Log a gym session without the tracker" = nyatet sesi yang udah lewat -> default
          // kemarin (masih bisa diganti), judul "Log Gym Session" bukan "Gym Done"
          var isLog = btn.getAttribute("data-gym-log") === "1";
          if (isLog && !pastDate) pastDate = yesterdayOf(dateInput.getAttribute("data-today"));
          document.getElementById("gym-done-title").textContent = isLog ? "Log Gym Session" : "Gym Done";
          dateInput.value = pastDate || dateInput.getAttribute("data-today");
          // hari yang udah lewat: jam sekarang nggak relevan, biar diisi sendiri
          // default jam mulai = jam jadwal plan (data-gym-start); hari ini tanpa jadwal -> jam sekarang
          document.getElementById("gym-done-starttime").value = btn.getAttribute("data-gym-start") || (pastDate ? "" : nowWib());
          modal.showModal();
        });
      });
      document.getElementById("gym-done-close").addEventListener("click", function () { modal.close(); });
      modal.addEventListener("click", function (e) { if (e.target === modal) modal.close(); });
      // ?form=gym[&split=Push] (link "Log" dari /hub) - langsung buka dialog Gym Done hari ini
      var params = new URLSearchParams(location.search);
      if (params.get("form") === "gym") {
        var tile = document.querySelector(".quick-log-tile[data-gym-done]");
        if (tile) {
          tile.setAttribute("data-gym-done", params.get("split") || "");
          tile.click();
          tile.setAttribute("data-gym-done", "");
        }
      }
    })();
  </script>`;
}

// Satu baris sesi di dalam Day Card (dulu scheduleDayHtml - tanggalnya udah dipindah ke kolom kiri
// kartu/scheduleDayCardHtml, jadi fungsi ini cuma render SATU sesi; 1 hari bisa punya >1 sesi).
function scheduleSessionRowHtml(plan, todayKey) {
  const badge = SESSION_TYPE_BADGE[plan.session_type] || plan.session_type;
  const summary = planSummaryLine(plan);

  // Plan gym default (jadwal 4-Day Gym Split, belum ada plan GYM asli di DB di tanggal itu) -
  // cuma kebagian tombol "Start" langsung ke split terkait, nggak ada Edit/Move/Skip karena nggak
  // ada plan.id yang bisa di-update (lihat gym-program.js: defaultGymPlanForDate).
  if (plan.virtual && plan.session_type === "GYM") {
    const isDone = plan.status === "DONE";

    return `<details class="log-item schedule-session-row" style="--fa:${planAccent(plan)}">
      <summary>
        <div class="schedule-session-body">
          <div class="schedule-session-top-row">
            <div class="schedule-session-title-row">${svgIcon("dumbbell", { size: 16 })} ${escapeHtml(plan.title || badge)}${isDone ? `<span class="schedule-done-badge">${scheduleDoneIconHtml()}</span>` : ""}</div>
            ${scheduleTimeBadgeHtml(plan)}
          </div>
        </div>
      </summary>
      <div class="log-detail-body schedule-detail-indent">
        ${plan.instructions ? `<div class="card-sub">${escapeHtml(plan.instructions)}</div>` : ""}
        ${
          isDone
            ? `<div class="card-sub schedule-done-text" style="margin-top:8px;">${scheduleDoneIconHtml()} Completed</div>`
            : plan.plan_date < todayKey
              ? `<div class="button-row" style="margin-top:8px;">
          ${quickGymDoneButtonHtml(plan.sub_type, { dateKey: plan.plan_date, label: "Log", primary: true, startTime: plan.start_time })}
          ${virtualSkipFormHtml(plan)}
        </div>`
              : `<div class="button-row" style="margin-top:8px;">
          ${plan.plan_date === todayKey ? quickGymDoneButtonHtml(plan.sub_type, { label: "Log", primary: true, startTime: plan.start_time }) : ""}
          ${virtualSkipFormHtml(plan)}
        </div>`
        }
        <details class="inline-toggle inline-toggle-plain" style="margin-top:8px;">
          <summary>Edit time</summary>
          <div class="inline-toggle-body">
            <form method="POST" action="/hub/grind/gym-schedule/override">
              <input type="hidden" name="plan_date" value="${plan.plan_date}">
              <div class="schedule-time-grid">
                <div>
                  <label>Start</label>
                  <input type="time" name="start_time" value="${escapeHtml(plan.start_time || "")}" required>
                </div>
                <div>
                  <label>End</label>
                  <input type="time" name="end_time" value="${escapeHtml(plan.end_time || "")}" required>
                </div>
              </div>
              <div class="button-row">
                <button type="submit" class="btn-primary btn-sm flex-3">Save Time</button>
                ${
                  plan.tentative
                    ? ""
                    : `<button type="submit" form="schedule-reset-${plan.plan_date}" class="btn-secondary btn-sm flex-1">Reset</button>`
                }
              </div>
            </form>
            ${
              plan.tentative
                ? ""
                : `<form id="schedule-reset-${plan.plan_date}" method="POST" action="/hub/grind/gym-schedule/reset" style="display:none;">
                     <input type="hidden" name="plan_date" value="${plan.plan_date}">
                   </form>`
            }
          </div>
        </details>
      </div>
    </details>`;
  }

  // Plan Badminton default (Sabtu pagi, belum ada plan BADMINTON asli di DB di tanggal itu) -
  // versi ringkas dari blok Gym di atas: cuma tombol "Log" ke form Badminton di /hub/grind, nggak
  // ada Edit jam karena belum ada mekanisme override buat Badminton (lihat gym-program.js:
  // defaultBadmintonPlanForDate).
  if (plan.virtual && (plan.session_type === "BADMINTON" || isVirtualRunPlan(plan))) {
    const isDone = plan.status === "DONE";
    const isRun = isVirtualRunPlan(plan);
    const logHref = isRun
      ? virtualRunLogHref(plan, todayKey)
      : `/hub/grind?form=badminton${plan.plan_date < todayKey ? `&date=${plan.plan_date}` : ""}#today-logger`;

    return `<details class="log-item schedule-session-row" style="--fa:${planAccent(plan)}">
      <summary>
        <div class="schedule-session-body">
          <div class="schedule-session-top-row">
            <div class="schedule-session-title-row">${svgIcon(isRun ? "activity" : "racket", { size: 16 })} ${escapeHtml(plan.title || badge)}${isDone ? `<span class="schedule-done-badge">${scheduleDoneIconHtml()}</span>` : ""}</div>
            ${scheduleTimeBadgeHtml(plan)}
          </div>
        </div>
      </summary>
      <div class="log-detail-body schedule-detail-indent">
        ${
          isDone
            ? `<div class="card-sub schedule-done-text" style="margin-top:8px;">${scheduleDoneIconHtml()} Completed</div>`
            : `<div class="button-row" style="margin-top:8px;">
          <a class="btn-primary btn-sm" href="${logHref}">${svgIconLabel(isRun ? "activity" : "racket", "Log", { size: 14 })}</a>
          ${virtualSkipFormHtml(plan)}
        </div>`
        }
      </div>
    </details>`;
  }

  const isMoved = isMovedGymMarker(plan);
  const statusBadge = isMoved
    ? scheduleMovedBadgeHtml()
    : plan.status === "DONE"
      ? scheduleDoneIconHtml()
      : plan.status === "SKIPPED"
        ? scheduleSkipIconHtml()
        : "";
  const noteHtml = summary
    ? `<div class="schedule-session-note-row"><span class="card-sub schedule-session-note">${escapeHtml(summary)}</span></div>`
    : "";

  const actions =
    plan.status === "PENDING"
      ? `<div class="button-row" style="margin-top:8px;">
          ${
            plan.session_type === "REST"
              ? `<form method="POST" action="/hub/grind/plan/${plan.id}/complete-rest" style="margin:0;"><button type="submit" class="btn-primary btn-sm">${svgIconLabel("check", "Complete", { size: 14 })}</button></form>`
              : plan.session_type === "GYM"
                ? // nggak ada form Gym di /hub/grind - pakai dialog Done (auto-link ke plan ini lewat tanggal, lihat resolvePlanId)
                  quickGymDoneButtonHtml(plan.sub_type, { dateKey: plan.plan_date < todayKey ? plan.plan_date : "", label: "Complete", primary: true })
                : `<a class="btn-primary btn-sm" href="/hub/grind?complete=${plan.id}#today-logger">${svgIconLabel("check", "Complete", { size: 14 })}</a>`
          }
          <form method="POST" action="/hub/grind/plan/${plan.id}/skip" style="margin:0;"><button type="submit" class="btn-secondary btn-sm">Skip</button></form>
        </div>`
      : "";

  // Jadwal yang kelewat (SKIPPED) atau belum sempat dikerjakan (PENDING) bisa digeser - hari lain
  // ke hari ini, atau hari ini ke besok (kalau ternyata ngga sempet) - lihat movePlanToDate
  // (grind/supabase.js) buat logic tukar tanggalnya.
  const isToday = plan.plan_date === todayKey;
  const moveAction = isToday ? "move-to-tomorrow" : "move-to-today";
  const moveLabel = isToday ? "Move to Tomorrow" : "Move to Today";
  const moveToToday = ["PENDING", "SKIPPED"].includes(plan.status) && !isMoved
    ? `<form method="POST" action="/hub/grind/plan/${plan.id}/${moveAction}" style="margin-top:6px;">
          <button type="submit" class="btn-secondary btn-sm">${svgIconLabel("arrowRight", moveLabel, { size: 14 })}</button>
        </form>`
    : "";

  return `<details class="log-item schedule-session-row" style="--fa:${planAccent(plan)}">
    <summary>
      <div class="schedule-session-body">
        <div class="schedule-session-top-row">
          <div class="schedule-session-title-row">${badge}${statusBadge ? `<span class="schedule-done-badge">${statusBadge}</span>` : ""}</div>
          ${scheduleTimeBadgeHtml(plan)}
        </div>
        ${noteHtml}
      </div>
    </summary>
    <div class="log-detail-body">
      ${plan.instructions ? `<div class="card-sub" style="margin-top:4px;">${escapeHtml(plan.instructions)}</div>` : ""}
      ${actions}
      ${moveToToday}
      <details class="inline-toggle">
        <summary>Edit plan</summary>
        <div class="inline-toggle-body">
          <form method="POST" action="/hub/grind/plan/${plan.id}/update">
            <label>Session Type</label>
            <select name="session_type">${SESSION_TYPE_OPTIONS.map((o) => `<option value="${o.value}" ${o.value === plan.session_type ? "selected" : ""}>${o.label}</option>`).join("")}</select>
            <label>Target Distance (km)</label>
            <input type="number" step="0.01" name="target_distance_km" value="${plan.target_distance_km ?? ""}">
            <label>Target Pace</label>
            <input type="text" name="target_pace" value="${escapeHtml(plan.target_pace || "")}">
            <label>Target HR</label>
            <input type="text" name="target_hr" value="${escapeHtml(plan.target_hr || "")}">
            <label>Instructions</label>
            <textarea name="instructions" rows="2">${escapeHtml(plan.instructions || "")}</textarea>
            <button type="submit">Save</button>
          </form>
        </div>
      </details>
    </div>
  </details>`;
}

// Satu kartu = satu tanggal (Day-Grouped Schedule Card, spec "1 Day = 1 Card") - kolom kiri hari
// pendek + angka tanggal stacked, kolom kanan stack semua sesi hari itu (bisa >1, mis. Gym default
// + Run asli di tanggal sama). "Today" (WIB) dikasih aksen hangat biar langsung keliatan tanpa
// baca tanggal satu-satu. Hari kosong tetap dirender ("No sessions") biar 1 minggu penuh scannable.
function scheduleDayCardHtml(dateKey, plansForDay, todayKey) {
  const isToday = dateKey === todayKey;
  const isRaceDay = plansForDay.some((p) => p.session_type === "RACE DAY");
  const sessionsHtml = plansForDay.length
    ? plansForDay.map((p) => scheduleSessionRowHtml(p, todayKey)).join("")
    : `<div class="schedule-day-empty">No sessions</div>`;

  return `<div class="schedule-day-card${isToday ? " schedule-day-card-today" : ""}${isRaceDay ? " schedule-day-card-race" : ""}">
    <div class="schedule-day-left">
      <div class="schedule-day-short">${isToday ? "TODAY" : shortDayLabel(dateKey)}</div>
      <div class="schedule-day-num">${dayNumLabel(dateKey)}</div>
    </div>
    <div class="schedule-day-right">${sessionsHtml}</div>
  </div>`;
}

// Kelompokin plans (campuran virtual Gym/Badminton + plan asli) per plan_date, lalu render 1 kartu
// per tanggal di SELURUH rentang minggu (bukan cuma tanggal yang kebetulan ada di `plans`).
function scheduleWeekCardsHtml(plans, startKey, endKey, todayKey) {
  const byDate = new Map();
  plans.forEach((p) => {
    if (!byDate.has(p.plan_date)) byDate.set(p.plan_date, []);
    byDate.get(p.plan_date).push(p);
  });
  return allDateKeysInRange(startKey, endKey)
    .map((dateKey) => scheduleDayCardHtml(dateKey, byDate.get(dateKey) || [], todayKey))
    .join("");
}

function scheduleViewerHtml({ weekPlans, nextWeekPlans, weekStart, weekEnd, nextWeekStart, nextWeekEnd, todayKey }) {
  const thisWeek = scheduleWeekCardsHtml(weekPlans, weekStart, weekEnd, todayKey);
  const nextWeek = scheduleWeekCardsHtml(nextWeekPlans, nextWeekStart, nextWeekEnd, todayKey);

  // "Add Plan" dipicu dari FAB global (.grind-fab, lihat renderGrindPage) - bukan tombol di
  // header section ini ataupun tombol per-kartu lagi, biar konten Day Card bisa full-width.
  return `<h2>Schedule</h2>
  <div class="card glass-card schedule-list">${thisWeek}</div>
  <details class="schedule-next-week">
    <summary>Next Week (${nextWeekPlans.length})</summary>
    <div class="card glass-card schedule-list schedule-next-week-body">${nextWeek}</div>
  </details>`;
}

// ---------- Add Plan Dialog (Quick-Add chips + form, dipanggil dari tombol header "+ Plan" &
// tombol "+" tiap Day Card) ----------

// Preset Quick-Add disinkronin ke jadwal default yang beneran dipakai (DEFAULT_GYM_SCHEDULE &
// DEFAULT_BADMINTON_SCHEDULE di gym-program.js), bukan jam yang di-hardcode ulang di sini - kalau
// jadwal default berubah lagi nanti, chip-chip ini ikut berubah otomatis. Interval Run/Long Run/
// Easy Run belum punya "jadwal default" tersendiri di gym-program.js (cuma dicatat manual lewat
// form Run), jadi jam di bawah ini sekadar saran awal yang gampang diubah user di form - BUKAN
// jadwal baku (makanya semua field di dialog ini tetap bisa diedit bebas sebelum Simpan).
function timeRangeLabel(start, end) {
  return `${start}–${end}`;
}

function gymScheduleEntry(split) {
  return DEFAULT_GYM_SCHEDULE.find((e) => e.split === split) || null;
}

function buildQuickAddPlanPresets() {
  const push = gymScheduleEntry("Push");
  const posteriorChain = gymScheduleEntry("Posterior Chain");
  const pull = gymScheduleEntry("Pull");
  const legs = gymScheduleEntry("Legs");
  const badminton = DEFAULT_BADMINTON_SCHEDULE[0] || null;

  return [
    push && { label: "Push", sessionType: "GYM", title: push.title, time: timeRangeLabel(push.startTime, push.endTime) },
    { label: "Interval Run", sessionType: "QUALITY", title: "Interval Run", time: "06:00–07:00" },
    posteriorChain && {
      label: "Posterior Chain", sessionType: "GYM", title: posteriorChain.title,
      time: timeRangeLabel(posteriorChain.startTime, posteriorChain.endTime),
    },
    pull && { label: "Pull", sessionType: "GYM", title: pull.title, time: timeRangeLabel(pull.startTime, pull.endTime) },
    legs && { label: "Legs", sessionType: "GYM", title: legs.title, time: timeRangeLabel(legs.startTime, legs.endTime) },
    badminton && {
      label: "Badminton", sessionType: "BADMINTON", title: badminton.title,
      time: timeRangeLabel(badminton.startTime, badminton.endTime),
    },
    { label: "Long Run", sessionType: "LONG RUN", title: "Long Run", time: "06:00–08:00" },
    { label: "Easy Run", sessionType: "EASY", title: "Easy Run", time: null },
  ].filter(Boolean);
}

const QUICK_ADD_PLAN_PRESETS = buildQuickAddPlanPresets();

// FAB "+ Plan" - balik melayang fixed di pojok kanan bawah (di atas bottom-nav, lihat .grind-fab),
// bukan tombol inline di header section Schedule lagi, biar Day Card bisa full-width tanpa tombol
// "+" nemplok per-kartu. Buka Add Plan dialog yang sama persis (addPlanModalHtml), selalu default
// ke hari ini (nggak ada lagi prefill tanggal spesifik per-kartu).
function grindFabHtml() {
  return `<button type="button" class="grind-fab fab-btn" id="add-plan-fab" aria-label="Add Plan">${svgIconLabel("plus", "Plan", { size: 15 })}</button>`;
}

function addPlanModalHtml(todayKey) {
  const chips = QUICK_ADD_PLAN_PRESETS.map(
    (p) =>
      `<button type="button" class="quick-add-chip" data-session-type="${p.sessionType}" data-title="${escapeHtml(p.title)}" data-time="${escapeHtml(p.time || "")}">${escapeHtml(p.label)}</button>`
  ).join("");

  return `<dialog class="modal-dialog glass-card" id="add-plan-modal">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3>${svgIconLabel("plus", "Add Plan", { size: 16 })}</h3>
        <button type="button" class="modal-close-btn" id="add-plan-close" aria-label="Close">${svgIcon("close", { size: 16 })}</button>
      </div>
      <p class="modal-dialog-caption">1-tap to auto-fill (default schedule, still fully editable) or fill in manually:</p>
      <div class="quick-add-chip-row" id="add-plan-chips">${chips}</div>
      <form method="POST" action="/hub/grind/plan/add" id="add-plan-form">
        <label>Date</label>
        <input type="date" name="plan_date" id="add-plan-date" value="${todayKey}" required>
        <label>Session Type</label>
        <select name="session_type" id="add-plan-session-type">${SESSION_TYPE_OPTIONS.map((o) => `<option value="${o.value}">${o.label}</option>`).join("")}</select>
        <label>Title / Notes (optional)</label>
        <input type="text" name="instructions" id="add-plan-instructions" placeholder="e.g. Gym — Push · 06:00–07:15">
        <label>Target Distance (km, optional)</label>
        <input type="number" step="0.01" name="target_distance_km">
        <button type="submit">Save Plan</button>
      </form>
      <p class="modal-dialog-caption" style="margin-top:12px;">
        Want to import several at once? <a href="#" id="open-import-modal-link">Paste Training Plan (TSV)</a>
      </p>
    </div>
  </dialog>`;
}

function addPlanScript(todayKey) {
  return `<script>
    (function () {
      var modal = document.getElementById("add-plan-modal");
      var dateInput = document.getElementById("add-plan-date");
      var sessionTypeSelect = document.getElementById("add-plan-session-type");
      var instructionsInput = document.getElementById("add-plan-instructions");
      var closeBtn = document.getElementById("add-plan-close");
      var fabBtn = document.getElementById("add-plan-fab");
      var openImportLink = document.getElementById("open-import-modal-link");
      var importModal = document.getElementById("import-plan-modal");
      if (!modal || !dateInput) return;

      function openModal() {
        dateInput.value = ${JSON.stringify(todayKey)};
        modal.showModal();
      }

      if (fabBtn) fabBtn.addEventListener("click", openModal);
      if (closeBtn) closeBtn.addEventListener("click", function () { modal.close(); });
      modal.addEventListener("click", function (e) { if (e.target === modal) modal.close(); });

      document.querySelectorAll(".quick-add-chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
          document.querySelectorAll(".quick-add-chip").forEach(function (c) { c.classList.toggle("active", c === chip); });
          if (sessionTypeSelect) sessionTypeSelect.value = chip.dataset.sessionType;
          if (instructionsInput) {
            var title = chip.dataset.title || "";
            var time = chip.dataset.time || "";
            instructionsInput.value = time ? title + " · " + time : title;
          }
        });
      });

      if (openImportLink && importModal) {
        openImportLink.addEventListener("click", function (e) {
          e.preventDefault();
          modal.close();
          importModal.showModal();
        });
      }
    })();
  </script>`;
}

// ---------- Sport Summary (bulan ini) ----------

function sportSummaryCardHtml(iconSvg, label, valueHtml, subHtml, { hidden = false, accent = "var(--c-grind)", wide = false } = {}) {
  return `<div class="card glass-card hub-card sport-sum-card${wide ? " sport-sum-wide" : ""}" style="--fa:${accent}"${hidden ? ' hidden data-sport-summary-extra' : ""}>
    <div class="card-label"><span class="hub-ico">${svgIcon(iconSvg, { size: 15 })}</span>${escapeHtml(label)}</div>
    <div class="card-value card-value-compact">${valueHtml}</div>
    <div class="card-sub">${subHtml}</div>
  </div>`;
}

// Run/Badminton/Gym selalu nongol (3 olahraga yang rutin dilacak). Swim/Tennis otomatis ikut
// nongol kalau bulan ini ada sesinya (count > 0) - kalau masih 0 sesi, kartunya disembunyiin
// (bukan dihapus - lihat sportSummaryToggleScript) biar nggak pincang/kosong tiap bulan,
// tapi tetep bisa diintip lewat tombol "Show all sports" di header.
function sportSummaryHtml(monthSummary) {
  const { run, badminton, gym, swim, tennis } = monthSummary;

  const plural = (n) => `${n} session${n === 1 ? "" : "s"}`;
  // Sport yang 0 sesi bulan ini disembunyiin (masih bisa diintip lewat "Show all sports").
  const cards = [
    sportSummaryCardHtml(
      "activity", "Run", `${run.totalKm.toFixed(1)} km`,
      `${plural(run.count)}${run.avgPace ? ` · ${run.avgPace}/km` : ""}${run.avgHr ? ` · ${run.avgHr} bpm` : ""}`,
      { accent: "var(--c-run)", hidden: run.count === 0 }
    ),
    sportSummaryCardHtml("dumbbell", "Gym", plural(gym.count), gym.count ? "Strength sessions this month" : "No sessions yet", { accent: "var(--c-gym)", hidden: gym.count === 0 }),
    sportSummaryCardHtml("racket", "Badminton", plural(badminton.count), `${badminton.totalHours}h total`, { accent: "var(--c-bad)", hidden: badminton.count === 0 }),
    sportSummaryCardHtml("waves", "Swim", `${swim.totalKm.toFixed(1)} km`, plural(swim.count), { accent: "var(--c-swim)", hidden: swim.count === 0 }),
    sportSummaryCardHtml("tennisBall", "Tennis", plural(tennis.count), `${tennis.totalHours}h total`, { accent: "var(--c-tennis)", hidden: tennis.count === 0 }),
  ];
  const liftsCard = gym.topLifts.length
    ? `<div class="card glass-card hub-card sport-sum-card sport-sum-wide" style="--fa:var(--c-gym)">
        <div class="card-label">Top lifts</div>
        <div class="lift-chips">${gym.topLifts.map((l) => `<span class="lift-chip">${escapeHtml(l.exerciseName)} <b>${l.maxWeight}kg</b></span>`).join("")}</div>
      </div>`
    : "";
  const hasHiddenSports = [run, gym, badminton, swim, tennis].some((x) => x.count === 0);

  const toggle = hasHiddenSports
    ? `<button type="button" class="nav-link" id="sport-summary-toggle" data-more-label="Show all sports" data-less-label="Hide" style="background:none; border:none; padding:0; cursor:pointer; font:inherit;">Show all sports</button>`
    : "";

  return `<div class="section-header">
    <h2>This Month</h2>
    ${toggle}
  </div>
  <div class="sport-sum-grid">
    ${cards.join("")}
    ${liftsCard}
  </div>`;
}

// Toggle 2 arah (bukan sekali pakai) - "Show all sports" nampilin Swim/Tennis yang masih 0 sesi,
// klik lagi ("Hide") nyembunyiin balik. Lihat juga historyShowAllScript, pola sama.
function sportSummaryToggleScript() {
  return `<script>
    (function () {
      var btn = document.getElementById("sport-summary-toggle");
      if (!btn) return;
      var extraCards = document.querySelectorAll("[data-sport-summary-extra]");
      btn.addEventListener("click", function () {
        var willShow = extraCards.length ? extraCards[0].hidden : false;
        extraCards.forEach(function (c) { c.hidden = !willShow; });
        btn.textContent = willShow ? btn.dataset.lessLabel : btn.dataset.moreLabel;
      });
    })();
  </script>`;
}

// ---------- Personal Bests (PB lari & PR gym) ----------
// Section ditaruh tepat di atas History (lihat renderGrindPage) - datanya (personalBests) sudah
// dihitung sekali di router.js dari SELURUH riwayat (lihat personal-best.js), bukan di sini.

// PB/PR yang tercipta 14 hari terakhir ditandai "New".
function isRecentDate(dateKey) {
  return !!dateKey && daysUntil(dateKey) >= -14;
}

function pbStatCellHtml(label, valueHtml, dateHtml, isNew = false) {
  return `<div class="pb-stat-cell${isNew ? " pb-new" : ""}">
    <div class="pb-stat-label">${label}${isNew ? `<span class="pb-new-tag">New</span>` : ""}</div>
    <div class="pb-stat-value tabular-nums">${valueHtml}</div>
    <div class="pb-stat-date tabular-nums">${dateHtml}</div>
  </div>`;
}

function runPBsGridHtml(run) {
  const best5k = run.milestones["5K"];
  const best10k = run.milestones["10K"];
  return `<div class="pb-grid">
    ${pbStatCellHtml("Longest Distance", run.longestDistance ? `${run.longestDistance.km.toFixed(1)}km` : "—", run.longestDistance ? pbDateLabel(run.longestDistance.date) : "—", isRecentDate(run.longestDistance?.date))}
    ${pbStatCellHtml("Fastest Pace", run.fastestPace ? `${run.fastestPace.pace}/km` : "—", run.fastestPace ? pbDateLabel(run.fastestPace.date) : "—", isRecentDate(run.fastestPace?.date))}
    ${pbStatCellHtml("Best 5K", best5k ? formatDurationSec(best5k.timeSec) : "—", best5k ? pbDateLabel(best5k.date) : "—", isRecentDate(best5k?.date))}
    ${pbStatCellHtml("Best 10K", best10k ? formatDurationSec(best10k.timeSec) : "—", best10k ? pbDateLabel(best10k.date) : "—", isRecentDate(best10k?.date))}
  </div>`;
}

function gymPRCardHtml(exerciseName, rec) {
  const isNew = isRecentDate(rec.maxWeight.date);
  return `<div class="pb-gym-card${isNew ? " pb-new" : ""}">
    <div class="pb-gym-name">${escapeHtml(exerciseName)}${isNew ? `<span class="pb-new-tag">New</span>` : ""}</div>
    <div class="pb-gym-value tabular-nums">${rec.maxWeight.kg}kg × ${rec.maxWeight.reps}</div>
    <div class="pb-gym-sub">Est. 1RM ${Math.round(rec.best1RM.est)}kg · ${pbDateLabel(rec.maxWeight.date)}</div>
  </div>`;
}

function gymPRsListHtml(gym) {
  const entries = Object.entries(gym.records).filter(([, rec]) => rec.maxWeight);
  if (!entries.length) return `<div class="empty-state">No lift data yet.</div>`;

  const bigLiftEntries = entries.filter(([name]) => BIG_LIFT_EXERCISES.includes(name));
  const otherEntries = entries
    .filter(([name]) => !BIG_LIFT_EXERCISES.includes(name))
    .sort((a, b) => b[1].best1RM.est - a[1].best1RM.est);

  const bigLiftsHtml = bigLiftEntries.length
    ? `<div class="pb-gym-grid">${bigLiftEntries.map(([name, rec]) => gymPRCardHtml(name, rec)).join("")}</div>`
    : `<div class="empty-state">No records yet on the main lifts.</div>`;

  const othersHtml = otherEntries.length
    ? `<details class="inline-toggle" style="margin-top:10px;">
         <summary>Other exercises (${otherEntries.length})</summary>
         <div class="pb-gym-grid" style="margin-top:8px;">${otherEntries.map(([name, rec]) => gymPRCardHtml(name, rec)).join("")}</div>
       </details>`
    : "";

  return `${bigLiftsHtml}${othersHtml}`;
}

function personalBestsSectionHtml(personalBests) {
  const { run, gym } = personalBests;
  return `<div class="section-header">
    <h2>${svgIconLabel("trophy", "Personal Bests", { size: 18 })}</h2>
  </div>
  <div class="card glass-card hub-card pb-card" style="--fa:var(--c-pr)">
    <div class="segmented-tabs pb-tabs" id="pb-tabs">
      <button type="button" class="segmented-tab active" data-pb-tab="run">Run</button>
      <button type="button" class="segmented-tab" data-pb-tab="gym">Gym</button>
    </div>
    <div id="pb-panel-run">${runPBsGridHtml(run)}</div>
    <div id="pb-panel-gym" hidden>${gymPRsListHtml(gym)}</div>
  </div>`;
}

function personalBestsTabScript() {
  return `<script>
    (function () {
      var tabs = document.getElementById("pb-tabs");
      var runPanel = document.getElementById("pb-panel-run");
      var gymPanel = document.getElementById("pb-panel-gym");
      if (!tabs || !runPanel || !gymPanel) return;
      tabs.querySelectorAll(".segmented-tab").forEach(function (btn) {
        btn.addEventListener("click", function () {
          tabs.querySelectorAll(".segmented-tab").forEach(function (b) { b.classList.toggle("active", b === btn); });
          var isGym = btn.dataset.pbTab === "gym";
          runPanel.hidden = isGym;
          gymPanel.hidden = !isGym;
        });
      });
    })();
  </script>`;
}

// ---------- History Log ----------

// Field jarak/pace cuma relevan buat sport yang ngukur jarak (Run & Swim) - Badminton/Tennis/Gym/
// Rest nggak pernah punya nilai ini, jadi disembunyiin dari form Edit biar nggak nampilin field
// yang selalu kosong.
const DISTANCE_SPORT_TYPES = ["RUN", "SWIM"];

// Badge PB (Run)/PR (Gym) otomatis - personalBests dihitung sekali di router.js dari SELURUH
// riwayat (lihat personal-best.js), di sini cuma lookup by session id buat tau sesi mana yang
// mecahin rekor & baris set mana yang di-highlight (kolom "Gym Personal Records" di History).
function historyBadgeHtml(s, personalBests) {
  if (!personalBests) return "";
  if (s.type === "RUN") {
    const reasons = personalBests.run.sessionBadges[s.id];
    if (!reasons || !reasons.length) return "";
    return `<span class="log-badge-pb">PB · ${escapeHtml(reasons[0])}</span>`;
  }
  if (s.type === "GYM") {
    const prs = personalBests.gym.sessionPRs[s.id];
    if (!prs || !prs.length) return "";
    const first = prs[0];
    return `<span class="log-badge-pr">PR · ${escapeHtml(first.exerciseName)} ${first.kg}kg</span>`;
  }
  return "";
}

// "45 kg × 8" / "10 reps" / "45s" (Plank dkk, detik disimpan di kolom reps - lihat parse.js)
function gymSetValueText(g) {
  if (g.weight_kg != null) return `${g.weight_kg}kg × ${g.reps ?? "-"}`;
  if (/plank/i.test(g.exercise_name || "")) return `${g.reps ?? "-"}s`;
  return `${g.reps ?? "-"} reps`;
}

// Detail set sesi Gym di History: satu blok per gerakan (urutan asli), set jadi chip
// "1 · 45kg × 8". Warm-up diredupin + tag WU, set yang mecahin rekor dapet chip PR.
function gymSetsHistoryHtml(gymSets, brokenSets) {
  if (!gymSets?.length) return "";
  const order = [];
  const byExercise = new Map();
  for (const g of gymSets) {
    if (!byExercise.has(g.exercise_name)) {
      byExercise.set(g.exercise_name, []);
      order.push(g.exercise_name);
    }
    byExercise.get(g.exercise_name).push(g);
  }

  const blocks = order.map((name) => {
    const sets = byExercise.get(name).slice().sort((a, b) => a.set_order - b.set_order);
    const workingCount = sets.filter((g) => g.set_type !== "warmup").length;
    const chips = sets
      .map((g) => {
        const broke = brokenSets && brokenSets.has(`${g.exercise_name}|${g.set_order}`);
        const isWarmup = g.set_type === "warmup";
        const tag = broke ? "PR" : isWarmup ? "WU" : g.set_type === "failure" ? "F" : "";
        const cls = ["gym-log-set", broke ? "gym-log-set-pr" : "", isWarmup ? "gym-log-set-warmup" : ""].filter(Boolean).join(" ");
        return `<span class="${cls}"><span class="gym-log-set-no">${g.set_order}</span>${escapeHtml(gymSetValueText(g))}${tag ? `<span class="gym-log-set-tag">${tag}</span>` : ""}</span>`;
      })
      .join("");
    return `<div class="gym-log-ex">
        <div class="gym-log-ex-head"><span class="gym-log-ex-name">${escapeHtml(name)}</span><span class="gym-log-ex-meta">${workingCount} set${workingCount === 1 ? "" : "s"}${sets.length > workingCount ? ` + ${sets.length - workingCount} WU` : ""}</span></div>
        <div class="gym-log-sets">${chips}</div>
      </div>`;
  });

  return `<div class="gym-log">${blocks.join("")}</div>`;
}

// Opsi split buat form Edit sesi Gym di History. Kalau split yang kesimpen di luar GYM_SPLITS
// (data lama), tetap ditampilin sebagai opsi terpilih biar nggak ketimpa diam-diam pas Save.
function gymSplitOptionsHtml(current) {
  const splits = current && !GYM_SPLITS.includes(current) ? [current, ...GYM_SPLITS] : GYM_SPLITS;
  return splits
    .map((sp) => `<option value="${escapeHtml(sp)}"${sp === current ? " selected" : ""}>${escapeHtml(sp)}</option>`)
    .join("");
}

function historyRowHtml(s, personalBests) {
  const facts = sessionFacts(s);
  const isDistanceSport = DISTANCE_SPORT_TYPES.includes(s.type);
  const isSwim = s.type === "SWIM";
  const distanceValue = isSwim && s.distance_km != null ? Math.round(s.distance_km * 1000) : (s.distance_km ?? "");
  const brokenSets = (personalBests && personalBests.gym.setBreaks[s.id]) || null;

  const setsHtml = gymSetsHistoryHtml(s.gymSets, brokenSets);
  if (s.type === "GYM" && s.gymSets?.length) {
    const exCount = new Set(s.gymSets.map((g) => g.exercise_name || g.exerciseName || g.name)).size;
    if (exCount) facts.push(`${exCount} exercise${exCount === 1 ? "" : "s"}`);
  }

  return `<details class="log-item history-row" style="--fa:${sessionAccent(s)}">
    <summary>
      <span class="hub-ico history-ico">${TYPE_ICON[s.type] || svgIcon("activity", { size: 16 })}</span>
      <span class="history-main">
        <span class="history-title">${escapeHtml(s.sub_type || s.type)}${historyBadgeHtml(s, personalBests)}</span>
        <span class="history-facts">${facts.join(" · ")}</span>
      </span>
      <span class="history-when">${WEEKDAYS[new Date(`${s.session_date}T00:00:00Z`).getUTCDay()]}, ${new Date(`${s.session_date}T00:00:00Z`).getUTCDate()} ${MONTHS[new Date(`${s.session_date}T00:00:00Z`).getUTCMonth()]}<br>${escapeHtml(s.start_time || s.end_time || s.session_time || "")}</span>
    </summary>
    <div class="log-detail-body">
      ${s.notes ? `<div class="card-sub">${escapeHtml(s.notes)}</div>` : ""}
      ${setsHtml}
      <details class="inline-toggle">
        <summary>Edit</summary>
        <div class="inline-toggle-body">
          <form method="POST" action="/hub/grind/sessions/${s.id}/update">
            <input type="hidden" name="type" value="${s.type}">
            <label>Date</label>
            <input type="date" name="session_date" value="${s.session_date}">
            ${
              isDistanceSport
                ? `<label>Distance (${isSwim ? "meters" : "km"})</label>
            <input type="number" step="${isSwim ? "1" : "0.01"}" name="distance_km" value="${distanceValue}">`
                : ""
            }
            <label>Duration (min or min:sec)</label>
            <input type="text" inputmode="decimal" placeholder="52 or 51:55" name="duration_min" value="${durationInputValue(s.duration_min)}">
            ${
              isDistanceSport
                ? `<label>Avg Pace (MM:SS/${isSwim ? "100m" : "km"})</label>
            <input type="text" name="avg_pace" value="${escapeHtml(s.avg_pace || "")}">`
                : ""
            }
            <label>Avg HR</label>
            <input type="number" name="avg_hr" value="${s.avg_hr ?? ""}">
            <label>Notes</label>
            <textarea name="notes" rows="2">${escapeHtml(s.notes || "")}</textarea>
            ${
              s.type === "GYM"
                ? `<label>Split</label>
            <select name="sub_type">${gymSplitOptionsHtml(s.sub_type)}</select>
            <label>Started at</label>
            <input type="time" name="start_time" value="${escapeHtml(s.start_time || "")}">
            <label>Workout log</label>
            <textarea name="gym_log" rows="10" placeholder="${escapeHtml(GYM_LOG_PLACEHOLDER)}">${escapeHtml(formatGymLogText(s.gymSets))}</textarea>`
                : ""
            }
            <button type="submit">Save</button>
          </form>
        </div>
      </details>
      <form method="POST" action="/hub/grind/sessions/${s.id}/delete" style="margin-top:8px;" onsubmit="return confirm('Delete this session?')">
        <button type="submit" class="btn-secondary btn-sm">${svgIconLabel("trash", "Delete", { size: 14 })}</button>
      </form>
    </div>
  </details>`;
}

const HISTORY_VISIBLE_COUNT = 7;

// Senin (WIB date key) dari minggu tanggal itu - buat ngelompokkin History per minggu.
function mondayOf(dateKey) {
  const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay() || 7;
  return addDaysToKey(dateKey, -(dow - 1));
}

function historyWeekLabel(monday, todayKey) {
  const thisMonday = mondayOf(todayKey);
  if (monday === thisMonday) return "This week";
  if (monday === addDaysToKey(thisMonday, -7)) return "Last week";
  const end = addDaysToKey(monday, 6);
  const a = new Date(`${monday}T00:00:00Z`);
  const b = new Date(`${end}T00:00:00Z`);
  return a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`
    : `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]} – ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`;
}

// Render baris History dengan header per minggu (jumlah sesi & km lari minggu itu). `state`
// dibagi antara blok yang kelihatan & blok "Show all" biar header nggak dobel di perbatasannya.
function historyRowsWithWeeks(logs, allLogs, personalBests, todayKey, state) {
  return logs
    .map((s) => {
      const monday = mondayOf(s.session_date);
      let header = "";
      if (monday !== state.lastMonday) {
        state.lastMonday = monday;
        const inWeek = allLogs.filter((x) => mondayOf(x.session_date) === monday);
        const km = inWeek.filter((x) => x.type === "RUN").reduce((sum, x) => sum + (Number(x.distance_km) || 0), 0);
        header = `<div class="history-week"><span>${historyWeekLabel(monday, todayKey)}</span><span>${inWeek.length} session${inWeek.length === 1 ? "" : "s"}${km ? ` · ${km.toFixed(1)} km` : ""}</span></div>`;
      }
      return header + historyRowHtml(s, personalBests);
    })
    .join("");
}

function historyLogHtml(historyLogs, personalBests, todayKey) {
  if (!historyLogs.length) return `<h2>History</h2><div class="empty-state">No training history yet.</div>`;

  const state = { lastMonday: null };
  const visibleRows = historyRowsWithWeeks(historyLogs.slice(0, HISTORY_VISIBLE_COUNT), historyLogs, personalBests, todayKey, state);
  const restLogs = historyLogs.slice(HISTORY_VISIBLE_COUNT);
  const restRows = restLogs.length
    ? `<div id="history-rest" hidden>${historyRowsWithWeeks(restLogs, historyLogs, personalBests, todayKey, state)}</div>
       <button type="button" class="btn-secondary btn-sm" id="history-show-all"
         data-more-label="Show All (${restLogs.length} more)" data-less-label="Show Less"
         style="width:100%; margin-top:8px;">Show All (${restLogs.length} more)</button>`
    : "";

  return `<h2>History</h2><div class="card glass-card history-list">${visibleRows}${restRows}</div>`;
}

// Toggle 2 arah - sebelumnya cuma sekali pakai (klik -> tampil semua, nggak bisa balik ke
// collapsed tanpa reload halaman), sekarang klik lagi ("Show Less") nyembunyiin balik yang
// "rest"-nya tanpa reload.
function historyShowAllScript() {
  return `<script>
    (function () {
      var btn = document.getElementById("history-show-all");
      var rest = document.getElementById("history-rest");
      if (!btn || !rest) return;
      btn.addEventListener("click", function () {
        var willShow = rest.hidden;
        rest.hidden = !willShow;
        btn.textContent = willShow ? btn.dataset.lessLabel : btn.dataset.moreLabel;
      });
    })();
  </script>`;
}

// ---------- Client scripts ----------

// Hybrid auto-calc/manual pace, dipakai bareng Run & Swim (lihat distanceSportFormHtml) - tiap
// key dapet wiring sendiri-sendiri (nggak saling ganggu antar form).
// Bidirectional: cukup isi 2 dari 3 (jarak, durasi, pace), yang ketiga keisi otomatis. Field
// yang udah diedit manual langsung (durationManual/paceManual) dilindungi dari auto-overwrite -
// begitu user ngetik manual di salah satu, field itu berhenti ikut dihitung ulang otomatis.
// segment: Run pace itu per 1km (distance field udah dalam km), Swim pace per 100m (distance
// field dalam meter) - lihat distanceSportFormHtml unit "km"/"m".
function pacecalcScript() {
  return `<script>
    var GRIND_PACE_SEGMENT = { run: 1, swim: 100 };
    Object.keys(GRIND_PACE_SEGMENT).forEach(function (key) {
      var segment = GRIND_PACE_SEGMENT[key];
      var dist = document.getElementById(key + "-distance");
      var dur = document.getElementById(key + "-duration");
      var pace = document.getElementById(key + "-pace");
      if (!dist || !dur || !pace) return;
      var durationManual = false;
      var paceManual = false;

      function paceStrToSeconds(str) {
        var m = String(str || "").match(/^(\\d{1,2}):(\\d{2})$/);
        if (!m) return null;
        return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
      }
      // sama kayak parseDurationMin (parse.js): "52", "51:55", "51.55", "1:05:30"
      function durationStrToMinutes(str) {
        var s = String(str || "").trim().replace(",", ".");
        var m = s.match(/^(\\d+):(\\d{1,2}):(\\d{1,2})$/);
        if (m) return +m[1] * 60 + +m[2] + +m[3] / 60;
        m = s.match(/^(\\d+)[:.](\\d{2})$/);
        if (m) return +m[1] + +m[2] / 60;
        var f = parseFloat(s);
        return isNaN(f) ? null : f;
      }
      function secondsToPaceStr(sec) {
        var mm = Math.floor(sec / 60);
        var ss = Math.round(sec % 60);
        return String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
      }

      function calcPaceFromDuration() {
        if (paceManual) return;
        var d = parseFloat(dist.value);
        var m = durationStrToMinutes(dur.value);
        if (!d || !m) return;
        pace.value = secondsToPaceStr((m * 60 * segment) / d);
      }
      function calcDurationFromPace() {
        if (durationManual) return;
        var d = parseFloat(dist.value);
        var paceSec = paceStrToSeconds(pace.value);
        if (!d || !paceSec) return;
        dur.value = secondsToPaceStr(Math.round((d / segment) * paceSec));
      }

      dist.addEventListener("input", function () {
        calcPaceFromDuration();
        if (!dur.value) calcDurationFromPace();
      });
      dur.addEventListener("input", function () {
        durationManual = true;
        calcPaceFromDuration();
      });
      pace.addEventListener("input", function () {
        paceManual = true;
        if (!dur.value) calcDurationFromPace();
      });
    });
  </script>`;
}

// ---------- Page ----------

// Sesi PENDING berikutnya minggu ini, selain plan yang udah tampil di kartu Today.
function findUpNextPlan(weekPlans, todayPlan, otherTodayPlans, todayKey) {
  const shown = new Set([todayPlan, ...(otherTodayPlans || [])].filter(Boolean));
  return (
    weekPlans
      .filter((p) => !shown.has(p) && p.status === "PENDING" && p.plan_date >= todayKey && p.session_type !== "REST")
      .sort((a, b) => {
        if (a.plan_date !== b.plan_date) return a.plan_date < b.plan_date ? -1 : 1;
        return (a.start_time || "") < (b.start_time || "") ? -1 : 1;
      })[0] || null
  );
}

export function renderGrindPage({
  todayPlan,
  otherTodayPlans,
  todaySessions,
  upcomingRace,
  weekPlans,
  nextWeekPlans,
  weekStart,
  weekEnd,
  nextWeekStart,
  nextWeekEnd,
  weekSessions,
  weekTargetKm,
  monthSummary,
  historyLogs,
  personalBests,
  allRunSessions = [],
  allGymSessions = [],
  sessionDays = [],
  leveling = null,
  flash,
  openForm,
  prefill,
  defaultTime,
  todayKey,
}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grind</title>
${faviconLink("grind")}
<style>${DASHBOARD_CSS}</style>
<style>${GRIND_PAGE_CSS}</style>
<style>${PROGRESS_CSS}</style>
<style>${GRIND_LEVEL_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("activity", { size: 20 })}</span>`,
      title: "Grind",
    })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

    ${raceHeroHtml(upcomingRace)}

    <div class="grind-layout">
      <div class="grind-col">
        ${grindLevelCardHtml(leveling)}
        ${todayPlanAndLoggerHtml({ todayPlan, otherTodayPlans, todaySessions, upNextPlan: findUpNextPlan(weekPlans, todayPlan, otherTodayPlans, todayKey), openForm, prefill, defaultTime, todayKey })}
        ${weeklyProgressHtml({ weekPlans, weekSessions, weekTargetKm, weekStart, weekEnd, todayKey })}
        ${scheduleViewerHtml({ weekPlans, nextWeekPlans, weekStart, weekEnd, nextWeekStart, nextWeekEnd, todayKey })}
      </div>
      <div class="grind-col">
        ${consistencyHeatmapHtml({ sessionDays, weekStart, todayKey })}
        ${liftProgressHtml(allGymSessions)}
        ${gymVolumeTrendHtml({ allGymSessions, weekStart })}
        ${weeklyRunTrendHtml({ allRunSessions, weekStart, weekTargetKm, longestRun: personalBests?.run?.longestDistance })}
        ${sportSummaryHtml(monthSummary)}
        ${personalBestsSectionHtml(personalBests)}
        ${historyLogHtml(historyLogs, personalBests, todayKey)}
      </div>
    </div>
  </div>
  ${bottomNavHtml("/hub/grind")}
  ${grindFabHtml()}
  ${addPlanModalHtml(todayKey)}
  ${importModalHtml()}
  ${gymDoneModalHtml(todayKey)}
  ${pacecalcScript()}
  ${quickAddScript()}
  ${addPlanScript(todayKey)}
  ${importModalScript()}
  ${gymDoneModalScript()}
  ${sportSummaryToggleScript()}
  ${historyShowAllScript()}
  ${personalBestsTabScript()}
  ${liftProgressScript()}
  ${grindLevelScript()}
</body>
</html>`;
}
