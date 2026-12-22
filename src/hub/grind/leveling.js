// Grind Leveling - XP, level, week streak, weekly quest, badge & year challenge. SEMUANYA diturunin
// dari grind_sessions (+ grind_gym_sets) tiap request, nggak ada tabel/state baru: retroaktif ke
// semua history, dan kalau sesi dihapus/diedit XP-nya ikut kekoreksi otomatis.
import { escapeHtml, svgIcon } from "../../shared/dashboard-layout.js";
import { DEFAULT_GYM_SCHEDULE, DEFAULT_RUN_SCHEDULE } from "./gym-program.js";

// Target weekly quest = jumlah sesi di jadwal default (sekarang 4 gym + 4 run per minggu).
export const QUEST_GYM = DEFAULT_GYM_SCHEDULE.length;
export const QUEST_RUN = DEFAULT_RUN_SCHEDULE.length;
// Minggu dianggap "streak aman" kalau minimal 75% quest tiap jenis kepenuhi (sekarang 3 gym + 3 run).
const STREAK_GYM = Math.ceil(QUEST_GYM * 0.75);
const STREAK_RUN = Math.ceil(QUEST_RUN * 0.75);

const XP = {
  gymBase: 100,
  gymVolumeCap: 50, // +1 XP tiap 200 kg volume working set, maks 50
  runBase: 50,
  runPerKm: 20,
  runKmCap: 42,
  otherSport: 40, // Badminton / Swim / Tennis - XP kecil, nggak ngitung ke quest
  pr: 50, // sesi yang mecahin rekor (beban terberat gym / lari terjauh)
  questClear: 300, // full clear weekly quest
};
const MULT_STEP = 0.05; // +5% XP sesi per minggu streak
const MULT_MAX = 1.5;

// Kurva level: Lv L -> L+1 butuh LEVEL_BASE + LEVEL_STEP*(L-1) XP. Dikalibrasi biar konsisten
// full quest ~52 minggu nyampe kira-kira Lv 50.
const LEVEL_BASE = 500;
const LEVEL_STEP = 70;

const TITLES = [
  [50, "Legend"],
  [40, "Elite"],
  [30, "Beast"],
  [20, "Athlete"],
  [10, "Grinder"],
  [5, "Regular"],
  [1, "Rookie"],
];

const YEAR_GYM_TARGET = 150;
const YEAR_RUN_KM_TARGET = 500;

const BADGE_GROUPS = [
  { key: "gym", label: "Gym sessions", unit: "", tiers: [10, 50, 100, 150, 200, 300] },
  { key: "km", label: "Km run", unit: " km", tiers: [50, 100, 250, 500, 1000] },
  { key: "streak", label: "Week streak", unit: "w", tiers: [4, 12, 26, 52] },
];

function addDaysToKey(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function mondayOf(dateKey) {
  const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay() || 7;
  return addDaysToKey(dateKey, -(dow - 1));
}

export function xpForLevel(level) {
  const n = level - 1;
  return n * LEVEL_BASE + (LEVEL_STEP * n * (n - 1)) / 2;
}

function levelForXp(xp) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

function titleForLevel(level) {
  return TITLES.find(([min]) => level >= min)[1];
}

function gymVolumeBySession(allGymSessions) {
  const out = new Map();
  for (const s of allGymSessions) {
    let vol = 0;
    for (const set of s.sets) {
      if (set.setType === "warmup") continue;
      vol += (Number(set.weightKg) || 0) * (Number(set.reps) || 0);
    }
    out.set(s.id, vol);
  }
  return out;
}

// Sesi gym yang ngangkat beban lebih berat dari rekor sebelumnya di gerakan yang SAMA (gerakan
// pertama kali dicoba nggak dihitung PR). allGymSessions udah urut kronologis (supabase.js).
function gymPrSessionIds(allGymSessions) {
  const best = new Map();
  const ids = new Set();
  for (const s of allGymSessions) {
    const sessionMax = new Map();
    for (const set of s.sets) {
      if (set.setType === "warmup") continue;
      const w = Number(set.weightKg) || 0;
      const name = (set.exerciseName || "").trim().toLowerCase();
      if (!name || w <= 0) continue;
      sessionMax.set(name, Math.max(sessionMax.get(name) || 0, w));
    }
    for (const [name, w] of sessionMax) {
      if (best.has(name) && w > best.get(name)) ids.add(s.id);
      best.set(name, Math.max(best.get(name) || 0, w));
    }
  }
  return ids;
}

function sessionBaseXp(s, gymVolume) {
  if (s.type === "GYM") {
    const vol = gymVolume.get(s.id) || 0;
    return XP.gymBase + Math.min(XP.gymVolumeCap, Math.floor(vol / 200));
  }
  if (s.type === "RUN") {
    const km = Math.min(XP.runKmCap, Number(s.distance_km) || 0);
    return XP.runBase + Math.round(km * XP.runPerKm);
  }
  return XP.otherSport;
}

// allSessions: semua grind_sessions (id, session_date, type, distance_km), urut kronologis.
// allGymSessions: getAllGymSessionsWithSets. todayKey: tanggal WIB hari ini.
export function computeGrindLeveling({ allSessions = [], allGymSessions = [], todayKey }) {
  const gymVolume = gymVolumeBySession(allGymSessions);
  const prIds = gymPrSessionIds(allGymSessions);

  // PR lari = lari terjauh sepanjang masa (lari pertama nggak dihitung).
  let longestRun = null;
  for (const s of allSessions) {
    if (s.type !== "RUN") continue;
    const km = Number(s.distance_km) || 0;
    if (longestRun !== null && km > longestRun) prIds.add(s.id);
    longestRun = Math.max(longestRun || 0, km);
  }

  // Kelompokin per minggu (Senin-Minggu).
  const weeks = new Map();
  for (const s of allSessions) {
    if (s.session_date > todayKey) continue;
    const wk = mondayOf(s.session_date);
    if (!weeks.has(wk)) weeks.set(wk, []);
    weeks.get(wk).push(s);
  }

  const currentWeek = mondayOf(todayKey);
  let totalXp = 0;
  let streak = 0;
  let bestStreak = 0;
  const freezeUsedMonths = new Set();
  let currentWeekInfo = null;
  let lastSessionXp = 0;

  const firstWeek = allSessions.length ? mondayOf(allSessions[0].session_date) : currentWeek;
  for (let wk = firstWeek; wk <= currentWeek; wk = addDaysToKey(wk, 7)) {
    const list = weeks.get(wk) || [];
    const multiplier = Math.min(MULT_MAX, 1 + streak * MULT_STEP);
    let weekXp = 0;
    for (const s of list) {
      const xp = Math.round((sessionBaseXp(s, gymVolume) + (prIds.has(s.id) ? XP.pr : 0)) * multiplier);
      weekXp += xp;
      lastSessionXp = xp;
    }
    const gymDays = new Set(list.filter((s) => s.type === "GYM").map((s) => s.session_date)).size;
    const runDays = new Set(list.filter((s) => s.type === "RUN").map((s) => s.session_date)).size;
    const cleared = gymDays >= QUEST_GYM && runDays >= QUEST_RUN;
    if (cleared) weekXp += XP.questClear;
    totalXp += weekXp;

    const safe = gymDays >= STREAK_GYM && runDays >= STREAK_RUN;
    const isCurrent = wk === currentWeek;
    if (isCurrent) {
      currentWeekInfo = { gymDays, runDays, cleared, safe, multiplier, weekXp, streakBefore: streak };
      if (safe) streak++;
    } else if (safe) {
      streak++;
    } else if (streak > 0) {
      // Streak freeze: 1x per bulan kalender (bulan dari hari Senin minggu itu).
      const month = wk.slice(0, 7);
      if (!freezeUsedMonths.has(month)) freezeUsedMonths.add(month);
      else streak = 0;
    }
    bestStreak = Math.max(bestStreak, streak);
  }

  const level = levelForXp(totalXp);
  const levelFloor = xpForLevel(level);
  const levelCeil = xpForLevel(level + 1);

  // Year challenge (tahun kalender berjalan).
  const year = todayKey.slice(0, 4);
  const yearSessions = allSessions.filter((s) => s.session_date.startsWith(year) && s.session_date <= todayKey);
  const yearGym = yearSessions.filter((s) => s.type === "GYM").length;
  const yearKm = yearSessions.filter((s) => s.type === "RUN").reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);
  const yearStart = Date.parse(`${year}-01-01T00:00:00Z`);
  const yearEnd = Date.parse(`${Number(year) + 1}-01-01T00:00:00Z`);
  const yearElapsed = Math.min(1, (Date.parse(`${todayKey}T00:00:00Z`) - yearStart + 86400000) / (yearEnd - yearStart));

  const totals = {
    gym: allSessions.filter((s) => s.type === "GYM").length,
    km: allSessions.filter((s) => s.type === "RUN").reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0),
    streak: bestStreak,
  };
  const badges = BADGE_GROUPS.map((g) => {
    const value = totals[g.key];
    const earned = g.tiers.filter((t) => value >= t);
    const next = g.tiers.find((t) => value < t) || null;
    return { ...g, value, earned, next };
  });

  return {
    totalXp,
    level,
    title: titleForLevel(level),
    levelFloor,
    levelCeil,
    streak,
    bestStreak,
    multiplier: Math.min(MULT_MAX, 1 + streak * MULT_STEP),
    freezeAvailable: !freezeUsedMonths.has(todayKey.slice(0, 7)),
    week: currentWeekInfo,
    year: { year, gym: yearGym, km: yearKm, elapsed: yearElapsed },
    badges,
    lastSessionXp,
  };
}

// ---------- UI ----------

function barHtml(value, max, color) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return `<div class="lv-bar"><span style="width:${pct.toFixed(1)}%;background:${color}"></span></div>`;
}

function fmt(n) {
  return Math.round(n).toLocaleString("en-US");
}

export function grindLevelCardHtml(lv) {
  if (!lv) return "";
  const intoLevel = lv.totalXp - lv.levelFloor;
  const levelSpan = lv.levelCeil - lv.levelFloor;
  const w = lv.week || { gymDays: 0, runDays: 0, cleared: false, safe: false };
  const questStatus = w.cleared
    ? `<span class="lv-tag lv-tag-done">${svgIcon("check", { size: 12 })}Cleared +${XP.questClear} XP</span>`
    : w.safe
      ? `<span class="lv-tag lv-tag-safe">${svgIcon("shieldCheck", { size: 12 })}Streak safe</span>`
      : `<span class="lv-tag">Need ${STREAK_GYM} gym + ${STREAK_RUN} run to keep streak</span>`;

  const yearGymPct = Math.min(100, (lv.year.gym / YEAR_GYM_TARGET) * 100);
  const yearKmPct = Math.min(100, (lv.year.km / YEAR_RUN_KM_TARGET) * 100);
  const pacePct = (lv.year.elapsed * 100).toFixed(1);

  const badgeChips = lv.badges
    .map((b) => {
      const top = b.earned.length ? b.earned[b.earned.length - 1] : null;
      const earnedHtml = top
        ? `<span class="lv-badge lv-badge-on">${svgIcon("trophy", { size: 12 })}${fmt(top)}${escapeHtml(b.unit)}</span>`
        : "";
      const nextHtml = b.next
        ? `<span class="lv-badge">${fmt(b.value)}/${fmt(b.next)}${escapeHtml(b.unit)}</span>`
        : "";
      return `<div class="lv-badge-row"><span class="lv-badge-label">${escapeHtml(b.label)}</span>${earnedHtml}${nextHtml}</div>`;
    })
    .join("");

  return `<section class="card glass-card lv-card" id="grind-level-card" data-xp="${lv.totalXp}" data-level="${lv.level}">
    <div class="lv-head">
      <div class="lv-badge-big">${lv.level}</div>
      <div class="lv-head-main">
        <div class="lv-title">Level ${lv.level} · ${escapeHtml(lv.title)}</div>
        ${barHtml(intoLevel, levelSpan, "var(--c-grind)")}
        <div class="lv-meta tabular-nums"><span>${fmt(intoLevel)} / ${fmt(levelSpan)} XP</span><span>${fmt(lv.totalXp)} total</span></div>
      </div>
    </div>

    <div class="lv-stats">
      <div class="lv-stat"><span class="lv-stat-ico" style="color:var(--c-run)">${svgIcon("flame", { size: 16 })}</span><div><b class="tabular-nums">${lv.streak}w</b><small>Week streak</small></div></div>
      <div class="lv-stat"><span class="lv-stat-ico" style="color:var(--c-pr)">${svgIcon("sparkle", { size: 16 })}</span><div><b class="tabular-nums">×${lv.multiplier.toFixed(2)}</b><small>XP boost</small></div></div>
      <div class="lv-stat"><span class="lv-stat-ico" style="color:var(--c-swim)">${svgIcon("shieldCheck", { size: 16 })}</span><div><b>${lv.freezeAvailable ? "1" : "0"}</b><small>Freeze this month</small></div></div>
    </div>

    <div class="lv-section">
      <div class="lv-section-head"><span>${svgIcon("target", { size: 14 })}Weekly Quest</span>${questStatus}</div>
      <div class="lv-quest-row"><span>${svgIcon("dumbbell", { size: 13 })}Gym</span>${barHtml(w.gymDays, QUEST_GYM, "var(--c-gym)")}<b class="tabular-nums">${w.gymDays}/${QUEST_GYM}</b></div>
      <div class="lv-quest-row"><span>${svgIcon("activity", { size: 13 })}Run</span>${barHtml(w.runDays, QUEST_RUN, "var(--c-run)")}<b class="tabular-nums">${w.runDays}/${QUEST_RUN}</b></div>
    </div>

    <div class="lv-section">
      <div class="lv-section-head"><span>${svgIcon("calendar", { size: 14 })}${escapeHtml(lv.year.year)} Challenge</span><span class="lv-dim">marker = on-track pace</span></div>
      <div class="lv-quest-row"><span>Gym</span><div class="lv-bar lv-bar-pace"><span style="width:${yearGymPct.toFixed(1)}%;background:var(--c-gym)"></span><i style="left:${pacePct}%"></i></div><b class="tabular-nums">${lv.year.gym}/${YEAR_GYM_TARGET}</b></div>
      <div class="lv-quest-row"><span>Run</span><div class="lv-bar lv-bar-pace"><span style="width:${yearKmPct.toFixed(1)}%;background:var(--c-run)"></span><i style="left:${pacePct}%"></i></div><b class="tabular-nums">${fmt(lv.year.km)}/${YEAR_RUN_KM_TARGET} km</b></div>
    </div>

    <details class="lv-section lv-details">
      <summary>${svgIcon("trophy", { size: 14 })}Badges & XP rules</summary>
      ${badgeChips}
      <ul class="lv-rules">
        <li>Gym ${XP.gymBase} XP (+ up to ${XP.gymVolumeCap} for volume) · Run ${XP.runBase} + ${XP.runPerKm}/km · Other sport ${XP.otherSport}</li>
        <li>New PR +${XP.pr} · Full weekly quest (${QUEST_GYM} gym + ${QUEST_RUN} run) +${XP.questClear}</li>
        <li>Each streak week adds +5% XP (max ×${MULT_MAX}). Missing a week uses the monthly freeze; a second miss resets the streak.</li>
      </ul>
    </details>
  </section>`;
}

export const GRIND_LEVEL_CSS = `
  .lv-card { display: flex; flex-direction: column; gap: 14px; }
  .lv-head { display: flex; gap: 14px; align-items: center; }
  .lv-badge-big {
    width: 52px; height: 52px; border-radius: 16px; flex-shrink: 0; display: grid; place-items: center;
    font-size: 22px; font-weight: 700; color: var(--c-grind);
    background: color-mix(in srgb, var(--c-grind) 16%, transparent);
    border: 1px solid color-mix(in srgb, var(--c-grind) 35%, transparent);
  }
  .lv-head-main { flex: 1; min-width: 0; }
  .lv-title { font-weight: 650; font-size: 15px; }
  .lv-bar { position: relative; flex: 1; height: 7px; border-radius: 999px; background: var(--hub-track); overflow: hidden; margin: 8px 0 4px; }
  .lv-bar > span { display: block; height: 100%; border-radius: inherit; transition: width .6s ease; }
  .lv-bar-pace { overflow: visible; }
  .lv-bar-pace > i { position: absolute; top: -3px; width: 2px; height: 13px; background: var(--text-muted); border-radius: 1px; }
  .lv-meta { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--text-dim); }
  .lv-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .lv-stat { display: flex; gap: 8px; align-items: center; padding: 8px 10px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); }
  .lv-stat b { display: block; font-size: 14px; }
  .lv-stat small { display: block; font-size: 10.5px; color: var(--text-dim); line-height: 1.2; }
  .lv-stat-ico { display: inline-grid; flex-shrink: 0; }
  .lv-section { display: flex; flex-direction: column; gap: 2px; }
  .lv-section-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; flex-wrap: wrap; }
  .lv-section-head > span:first-child, .lv-details summary { display: inline-flex; align-items: center; gap: 6px; }
  .lv-dim { font-size: 11px; color: var(--text-dim); font-weight: 400; }
  .lv-tag { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 500; color: var(--text-dim); }
  .lv-tag-done { color: var(--c-gym); }
  .lv-tag-safe { color: var(--c-swim); }
  .lv-quest-row { display: grid; grid-template-columns: 58px 1fr auto; align-items: center; gap: 10px; font-size: 12px; }
  .lv-quest-row > span { display: inline-flex; align-items: center; gap: 5px; color: var(--text-muted); }
  .lv-quest-row > b { font-size: 12px; font-weight: 600; min-width: 44px; text-align: right; }
  .lv-details summary { cursor: pointer; font-size: 12.5px; font-weight: 600; list-style: none; }
  .lv-details summary::-webkit-details-marker { display: none; }
  .lv-details[open] summary { margin-bottom: 8px; }
  .lv-badge-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; margin-bottom: 6px; }
  .lv-badge-label { color: var(--text-muted); min-width: 100px; }
  .lv-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 11px; border: 1px dashed var(--border); color: var(--text-dim); }
  .lv-badge-on { border-style: solid; color: var(--c-pr); border-color: color-mix(in srgb, var(--c-pr) 45%, transparent); background: color-mix(in srgb, var(--c-pr) 10%, transparent); }
  .lv-rules { margin: 6px 0 0; padding-left: 18px; font-size: 11.5px; color: var(--text-dim); line-height: 1.5; }
  .lv-toast {
    position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%) translateY(20px); opacity: 0; z-index: 60;
    padding: 10px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; color: #fff;
    background: var(--c-grind); box-shadow: 0 8px 24px rgba(0,0,0,.2); transition: opacity .3s, transform .3s; pointer-events: none;
  }
  .lv-toast.is-on { opacity: 1; transform: translateX(-50%) translateY(0); }
  @media (prefers-reduced-motion: reduce) { .lv-toast, .lv-bar > span { transition: none; } }
`;

// Toast "+N XP" / "Level up!" - XP terakhir yang dilihat disimpen di localStorage, dibandingin sama
// XP sekarang tiap buka halaman (tanpa state di server).
export function grindLevelScript() {
  return `<script>
  (function () {
    var card = document.getElementById("grind-level-card");
    if (!card) return;
    var xp = parseInt(card.dataset.xp, 10) || 0;
    var level = parseInt(card.dataset.level, 10) || 1;
    var key = "grindLevelSeen";
    var seen = null;
    try { seen = JSON.parse(localStorage.getItem(key) || "null"); } catch (e) {}
    try { localStorage.setItem(key, JSON.stringify({ xp: xp, level: level })); } catch (e) {}
    if (!seen || xp <= seen.xp) return;
    var msg = level > seen.level ? "Level up! Lv " + level + " \\u00b7 +" + (xp - seen.xp) + " XP" : "+" + (xp - seen.xp) + " XP";
    var t = document.createElement("div");
    t.className = "lv-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("is-on"); });
    setTimeout(function () { t.classList.remove("is-on"); setTimeout(function () { t.remove(); }, 400); }, 3200);
  })();
  </script>`;
}
