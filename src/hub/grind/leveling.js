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

function barHtml(value, max, color, cls = "") {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return `<div class="lv-bar ${cls}" style="--bar:${color}"><span style="width:${pct.toFixed(1)}%"></span></div>`;
}

// Quest mingguan dirender sebagai "pip" kotak per sesi (bukan bar kontinu) - lebih kerasa kayak quest log game.
function pipsHtml(value, max, color) {
  const pips = Array.from({ length: max }, (_, i) => `<i class="${i < value ? "on" : ""}"></i>`).join("");
  return `<div class="lv-pips" style="--bar:${color}">${pips}</div>`;
}

function fmt(n) {
  return Math.round(n).toLocaleString("en-US");
}

// Sisa sesi minggu ini biar "streak safe" (minimum 75%: STREAK_GYM gym + STREAK_RUN run).
function streakNeedLabel(w) {
  const gym = Math.max(0, STREAK_GYM - w.gymDays);
  const run = Math.max(0, STREAK_RUN - w.runDays);
  const parts = [gym ? `${gym} gym` : "", run ? `${run} run` : ""].filter(Boolean);
  return `${svgIcon("flame", { size: 11 })}<span class="lv-stamp-k">Streak:</span> ${parts.join(" · ")}`;
}

// Kartu level gaya "RPG status window" - sengaja selalu gelap (nggak ikut light theme) biar kerasa
// kayak jendela sistem di game; warna pakai token lokal --sys-* (lihat GRIND_LEVEL_CSS).
export function grindLevelCardHtml(lv) {
  if (!lv) return "";
  const intoLevel = lv.totalXp - lv.levelFloor;
  const levelSpan = lv.levelCeil - lv.levelFloor;
  const w = lv.week || { gymDays: 0, runDays: 0, cleared: false, safe: false };
  const questStatus = w.cleared
    ? `<span class="lv-stamp lv-stamp-done">${svgIcon("check", { size: 11 })}Cleared +${XP.questClear} XP</span>`
    : w.safe
      ? `<span class="lv-stamp lv-stamp-safe">${svgIcon("shieldCheck", { size: 11 })}Streak safe</span>`
      : `<span class="lv-stamp lv-stamp-warn">${streakNeedLabel(w)}</span>`;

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

  return `<section class="card lv-card" id="grind-level-card" data-xp="${lv.totalXp}" data-level="${lv.level}">
    <i class="lv-corner lv-tl"></i><i class="lv-corner lv-tr"></i><i class="lv-corner lv-bl"></i><i class="lv-corner lv-br"></i>
    <div class="lv-win-title"><span>Status</span></div>

    <div class="lv-head">
      <div class="lv-hex"><small>LV</small><b class="tabular-nums">${lv.level}</b></div>
      <div class="lv-head-main">
        <div class="lv-title">${escapeHtml(lv.title)}</div>
        <div class="lv-xp-label tabular-nums"><span>EXP</span><span>${fmt(intoLevel)} / ${fmt(levelSpan)}</span></div>
        ${barHtml(intoLevel, levelSpan, "var(--sys-cyan)", "lv-bar-xp")}
        <div class="lv-meta tabular-nums"><span>${fmt(levelSpan - intoLevel)} XP to Lv ${lv.level + 1}</span><span>${fmt(lv.totalXp)} total</span></div>
      </div>
    </div>

    <div class="lv-stats">
      <div class="lv-stat" style="--st:var(--sys-run)"><span class="lv-stat-ico">${svgIcon("flame", { size: 15 })}</span><b class="tabular-nums">${lv.streak}w</b><small>Streak</small></div>
      <div class="lv-stat" style="--st:var(--sys-gold)"><span class="lv-stat-ico">${svgIcon("sparkle", { size: 15 })}</span><b class="tabular-nums">×${lv.multiplier.toFixed(2)}</b><small>XP boost</small></div>
      <div class="lv-stat" style="--st:var(--sys-blue)"><span class="lv-stat-ico">${svgIcon("shieldCheck", { size: 15 })}</span><b>${lv.freezeAvailable ? "1" : "0"}</b><small>Freeze</small></div>
    </div>

    <div class="lv-section">
      <div class="lv-section-head"><span class="lv-sec-title">Weekly Quest</span>${questStatus}</div>
      <div class="lv-quest-row"><span>${svgIcon("dumbbell", { size: 13 })}Gym</span>${pipsHtml(w.gymDays, QUEST_GYM, "var(--sys-gym)")}<b class="tabular-nums">${w.gymDays}/${QUEST_GYM}</b></div>
      <div class="lv-quest-row"><span>${svgIcon("activity", { size: 13 })}Run</span>${pipsHtml(w.runDays, QUEST_RUN, "var(--sys-run)")}<b class="tabular-nums">${w.runDays}/${QUEST_RUN}</b></div>
      <div class="lv-reward">Reward: +${XP.questClear} XP</div>
    </div>

    <div class="lv-section">
      <div class="lv-section-head"><span class="lv-sec-title">${escapeHtml(lv.year.year)} Challenge</span><span class="lv-dim">▏= on-track pace</span></div>
      <div class="lv-quest-row"><span>Gym</span><div class="lv-bar lv-bar-pace" style="--bar:var(--sys-gym)"><span style="width:${yearGymPct.toFixed(1)}%"></span><i style="left:${pacePct}%"></i></div><b class="tabular-nums">${lv.year.gym}/${YEAR_GYM_TARGET}</b></div>
      <div class="lv-quest-row"><span>Run</span><div class="lv-bar lv-bar-pace" style="--bar:var(--sys-run)"><span style="width:${yearKmPct.toFixed(1)}%"></span><i style="left:${pacePct}%"></i></div><b class="tabular-nums">${fmt(lv.year.km)}/${YEAR_RUN_KM_TARGET} km</b></div>
    </div>

    <details class="lv-section lv-details">
      <summary>${svgIcon("trophy", { size: 14 })}Achievements & XP rules</summary>
      ${badgeChips}
      <ul class="lv-rules">
        <li>Gym ${XP.gymBase} XP (+ up to ${XP.gymVolumeCap} for volume) · Run ${XP.runBase} + ${XP.runPerKm}/km · Other sport ${XP.otherSport}</li>
        <li>New PR +${XP.pr} · Full weekly quest (${QUEST_GYM} gym + ${QUEST_RUN} run) +${XP.questClear}</li>
        <li>Each streak week adds +5% XP (max ×${MULT_MAX}). Missing a week uses the monthly freeze; a second miss resets the streak.</li>
      </ul>
    </details>
  </section>`;
}

// Versi mini kartu level buat kartu Grind di /hub - panel "status window" kecil (selalu gelap,
// kayak lv-card) di atas isi kartu: LV hex, title, bar EXP, streak/boost, pip quest minggu ini.
export function grindHubLevelStripHtml(lv) {
  if (!lv) return "";
  const intoLevel = lv.totalXp - lv.levelFloor;
  const levelSpan = lv.levelCeil - lv.levelFloor;
  const w = lv.week || { gymDays: 0, runDays: 0 };
  const stamp = w.cleared ? "Cleared" : w.safe ? "Streak safe" : streakNeedLabel(w);
  const stampCls = w.cleared ? "done" : w.safe ? "safe" : "warn";
  return `<div class="lvm">
    <div class="lvm-head">
      <div class="lvm-hex"><small>LV</small><b>${lv.level}</b></div>
      <div class="lvm-main">
        <div class="lvm-top"><span class="lvm-title">${escapeHtml(lv.title)}</span><span class="lvm-xp">${fmt(intoLevel)}/${fmt(levelSpan)} XP</span></div>
        ${barHtml(intoLevel, levelSpan, "var(--sys-cyan)", "lv-bar-xp lvm-bar")}
        <div class="lvm-stats"><span style="--st:var(--sys-run)">${svgIcon("flame", { size: 12 })}${lv.streak}w</span><span style="--st:var(--sys-gold)">${svgIcon("sparkle", { size: 12 })}×${lv.multiplier.toFixed(2)}</span></div>
      </div>
    </div>
    <div class="lvm-quest">
      <span class="lvm-q"><em>Gym</em>${pipsHtml(w.gymDays, QUEST_GYM, "var(--sys-gym)")}</span>
      <span class="lvm-q"><em>Run</em>${pipsHtml(w.runDays, QUEST_RUN, "var(--sys-run)")}</span>
      <span class="lv-stamp lv-stamp-${stampCls}">${stamp}</span>
    </div>
  </div>`;
}

// CSS strip mini di /hub - pakai ulang kelas bar/pip/stamp dari GRIND_LEVEL_CSS (di-include bareng).
export const GRIND_HUB_LEVEL_CSS = `
  .lvm {
    --sys-bg: #0a1120; --sys-bg2: #111c33; --sys-line: rgba(94, 231, 255, .35);
    --sys-cyan: #5ee7ff; --sys-gold: #ffd86b; --sys-text: #dce8ff; --sys-dim: #7d90b5;
    --sys-gym: #4fe0c4; --sys-run: #ff9a62; --sys-blue: #7fb2ff;
    --sys-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
    position: relative; margin: 0 0 14px; padding: 12px 12px 10px; color: var(--sys-text);
    background:
      repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, transparent 1px 3px),
      radial-gradient(120% 90% at 50% 0%, rgba(94,231,255,.12), transparent 60%),
      linear-gradient(180deg, var(--sys-bg2), var(--sys-bg));
    border: 1px solid var(--sys-line); border-radius: 4px;
    box-shadow: 0 0 14px rgba(94,231,255,.15), inset 0 0 20px rgba(94,231,255,.05);
  }
  .lvm::before, .lvm::after {
    content: ""; position: absolute; width: 10px; height: 10px; border: 2px solid var(--sys-cyan); filter: drop-shadow(0 0 3px var(--sys-cyan));
  }
  .lvm::before { top: -2px; left: -2px; border-right: 0; border-bottom: 0; }
  .lvm::after { bottom: -2px; right: -2px; border-left: 0; border-top: 0; }
  .lvm-head { display: flex; gap: 12px; align-items: center; }
  .lvm-hex {
    width: 44px; height: 50px; flex-shrink: 0; display: grid; place-content: center; text-align: center; position: relative;
    clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
    background: linear-gradient(160deg, var(--sys-cyan), #2a6fd6);
  }
  .lvm-hex::before { content: ""; position: absolute; inset: 2px; clip-path: inherit; background: linear-gradient(180deg, #13223f, var(--sys-bg)); }
  .lvm-hex > * { position: relative; }
  .lvm-hex small { font: 700 8px/1 var(--sys-mono); letter-spacing: .15em; color: var(--sys-dim); }
  .lvm-hex b { font: 800 18px/1.05 var(--sys-mono); color: #fff; text-shadow: 0 0 8px var(--sys-cyan); }
  .lvm-main { flex: 1; min-width: 0; }
  .lvm-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .lvm-title { font: 800 12.5px/1.2 var(--sys-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--sys-gold); text-shadow: 0 0 8px rgba(255,216,107,.45); }
  .lvm-xp { font: 600 10.5px/1 var(--sys-mono); color: var(--sys-cyan); white-space: nowrap; }
  .lvm .lvm-bar { height: 8px; margin: 6px 0 6px; }
  .lvm-stats { display: flex; gap: 12px; font: 700 11px/1 var(--sys-mono); color: #fff; }
  .lvm-stats span { display: inline-flex; align-items: center; gap: 4px; }
  .lvm-stats .svg-icon { margin: 0; color: var(--st); filter: drop-shadow(0 0 3px var(--st)); }
  .lvm-quest { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 10px; padding-top: 8px; border-top: 1px dashed rgba(255,255,255,.12); }
  .lvm-q { display: inline-flex; align-items: center; gap: 6px; }
  .lvm-q em { font: 700 10px/1 var(--sys-mono); font-style: normal; letter-spacing: .1em; text-transform: uppercase; color: var(--sys-dim); }
  .lvm-q .lv-pips { width: 56px; }
  .lvm-q .lv-pips > i { height: 8px; }
  .lvm .lv-stamp { margin-left: auto; font-size: 9.5px; padding: 3px 6px; }
`;

export const GRIND_LEVEL_CSS = `
  .card.lv-card {
    --sys-bg: #0a1120; --sys-bg2: #111c33; --sys-line: rgba(94, 231, 255, .35);
    --sys-cyan: #5ee7ff; --sys-gold: #ffd86b; --sys-text: #dce8ff; --sys-dim: #7d90b5;
    --sys-gym: #4fe0c4; --sys-run: #ff9a62; --sys-blue: #7fb2ff;
    --sys-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
    position: relative; display: flex; flex-direction: column; gap: 16px;
    padding: 26px 18px 18px; margin-top: 14px; color: var(--sys-text);
    background:
      repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, transparent 1px 3px),
      radial-gradient(120% 80% at 50% 0%, rgba(94,231,255,.12), transparent 60%),
      linear-gradient(180deg, var(--sys-bg2), var(--sys-bg));
    border: 1px solid var(--sys-line); border-radius: 6px;
    box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 0 24px rgba(94,231,255,.18), inset 0 0 30px rgba(94,231,255,.06);
    backdrop-filter: none; -webkit-backdrop-filter: none; overflow: visible;
  }
  .lv-corner { position: absolute; width: 12px; height: 12px; border: 2px solid var(--sys-cyan); filter: drop-shadow(0 0 4px var(--sys-cyan)); }
  .lv-tl { top: -2px; left: -2px; border-right: 0; border-bottom: 0; }
  .lv-tr { top: -2px; right: -2px; border-left: 0; border-bottom: 0; }
  .lv-bl { bottom: -2px; left: -2px; border-right: 0; border-top: 0; }
  .lv-br { bottom: -2px; right: -2px; border-left: 0; border-top: 0; }
  .lv-win-title { position: absolute; top: -11px; left: 50%; transform: translateX(-50%); }
  .lv-win-title span {
    display: inline-block; padding: 3px 14px; font: 700 11px/1.2 var(--sys-mono); letter-spacing: .22em; text-transform: uppercase;
    color: var(--sys-cyan); background: var(--sys-bg); border: 1px solid var(--sys-line); text-shadow: 0 0 8px var(--sys-cyan);
  }
  .lv-win-title span::before { content: "[ "; } .lv-win-title span::after { content: " ]"; }

  .lv-head { display: flex; gap: 14px; align-items: center; }
  .lv-hex {
    width: 64px; height: 72px; flex-shrink: 0; display: grid; place-content: center; text-align: center;
    clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
    background: linear-gradient(160deg, var(--sys-cyan), #2a6fd6); position: relative;
  }
  .lv-hex::before { content: ""; position: absolute; inset: 2px; clip-path: inherit; background: linear-gradient(180deg, #13223f, var(--sys-bg)); }
  .lv-hex > * { position: relative; }
  .lv-hex small { font: 700 10px/1 var(--sys-mono); letter-spacing: .15em; color: var(--sys-dim); }
  .lv-hex b { font: 800 26px/1.05 var(--sys-mono); color: #fff; text-shadow: 0 0 10px var(--sys-cyan); }
  .lv-head-main { flex: 1; min-width: 0; }
  .lv-title { font: 800 15px/1.2 var(--sys-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--sys-gold); text-shadow: 0 0 10px rgba(255,216,107,.45); }
  .lv-xp-label { display: flex; justify-content: space-between; margin-top: 8px; font: 600 11px/1 var(--sys-mono); color: var(--sys-cyan); letter-spacing: .08em; }

  .lv-bar { position: relative; flex: 1; height: 8px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.08); overflow: hidden; margin: 6px 0 4px; }
  .lv-bar > span { display: block; height: 100%; background: var(--bar); box-shadow: 0 0 10px var(--bar); transition: width .8s cubic-bezier(.2,.8,.2,1); }
  .lv-bar-xp { height: 12px; }
  .lv-bar-xp > span { background: linear-gradient(90deg, #2a6fd6, var(--sys-cyan)); position: relative; overflow: hidden; }
  .lv-bar-xp > span::after {
    content: ""; position: absolute; inset: 0; transform: translateX(-100%);
    background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent); animation: lv-shine 2.8s ease-in-out infinite;
  }
  .lv-bar-xp::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 2px), var(--sys-bg) calc(10% - 2px) 10%);
  }
  @keyframes lv-shine { 0%, 40% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
  .lv-bar-pace { overflow: visible; }
  .lv-bar-pace > i { position: absolute; top: -4px; width: 2px; height: 14px; background: #fff; box-shadow: 0 0 6px #fff; }
  .lv-meta { display: flex; justify-content: space-between; font: 500 10.5px/1.3 var(--sys-mono); color: var(--sys-dim); }

  .lv-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .lv-stat {
    display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: 7px; align-items: center;
    padding: 8px 10px; background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.08); border-left: 2px solid var(--st);
  }
  .lv-stat-ico { grid-row: span 2; display: inline-grid; color: var(--st); filter: drop-shadow(0 0 4px var(--st)); }
  .lv-stat b { font: 700 14px/1.1 var(--sys-mono); color: #fff; }
  .lv-stat small { font: 500 9.5px/1.2 var(--sys-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--sys-dim); }

  .lv-section { display: flex; flex-direction: column; gap: 4px; }
  .lv-section-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
  .lv-sec-title { display: inline-flex; align-items: center; gap: 8px; font: 700 11.5px/1 var(--sys-mono); letter-spacing: .16em; text-transform: uppercase; color: var(--sys-cyan); }
  .lv-sec-title::before { content: ""; width: 6px; height: 6px; background: var(--sys-cyan); transform: rotate(45deg); box-shadow: 0 0 6px var(--sys-cyan); }
  .lv-dim { font: 400 10.5px/1 var(--sys-mono); color: var(--sys-dim); }
  .lv-stamp { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; font: 700 10px/1 var(--sys-mono); letter-spacing: .08em; text-transform: uppercase; border: 1px solid currentColor; }
  .lv-stamp-done { color: var(--sys-gold); box-shadow: 0 0 8px rgba(255,216,107,.35); }
  .lv-stamp-safe { color: var(--sys-gym); }
  .lv-stamp-warn { color: var(--sys-run); border-style: dashed; }
  .lv-quest-row { display: grid; grid-template-columns: 58px 1fr auto; align-items: center; gap: 10px; font: 500 12px/1.2 var(--sys-mono); }
  .lv-quest-row > span { display: inline-flex; align-items: center; gap: 5px; color: var(--sys-text); }
  .lv-quest-row > b { font: 700 12px/1 var(--sys-mono); min-width: 44px; text-align: right; color: #fff; }
  .lv-pips { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; }
  .lv-pips > i { height: 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); transform: skewX(-18deg); }
  .lv-pips > i.on { background: var(--bar); border-color: var(--bar); box-shadow: 0 0 8px var(--bar); }
  .lv-reward { font: 500 10.5px/1 var(--sys-mono); color: var(--sys-gold); opacity: .8; text-align: right; margin-top: 2px; }

  .lv-details { border-top: 1px dashed rgba(255,255,255,.12); padding-top: 12px; }
  .lv-details summary { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; list-style: none; font: 700 11.5px/1 var(--sys-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--sys-gold); }
  .lv-details summary::-webkit-details-marker { display: none; }
  .lv-details summary::after { content: "▸"; margin-left: 4px; transition: transform .2s; }
  .lv-details[open] summary::after { transform: rotate(90deg); }
  .lv-details[open] summary { margin-bottom: 10px; }
  .lv-badge-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font: 500 11.5px/1.2 var(--sys-mono); margin-bottom: 6px; }
  .lv-badge-label { color: var(--sys-dim); min-width: 100px; }
  .lv-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; font-size: 11px; border: 1px dashed rgba(255,255,255,.18); color: var(--sys-dim); }
  .lv-badge-on { border-style: solid; color: var(--sys-gold); border-color: rgba(255,216,107,.5); background: rgba(255,216,107,.08); box-shadow: 0 0 8px rgba(255,216,107,.2); }
  .lv-rules { margin: 6px 0 0; padding-left: 18px; font: 400 11px/1.55 var(--sys-mono); color: var(--sys-dim); }

  .lv-toast {
    position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%) translateY(20px) scale(.96); opacity: 0; z-index: 60;
    padding: 12px 20px; font: 700 13px/1.2 ui-monospace, "SF Mono", Consolas, monospace; letter-spacing: .1em; text-transform: uppercase;
    color: #5ee7ff; background: #0a1120; border: 1px solid rgba(94,231,255,.5);
    box-shadow: 0 0 24px rgba(94,231,255,.35); text-shadow: 0 0 8px #5ee7ff; transition: opacity .3s, transform .3s; pointer-events: none;
  }
  .lv-toast.lv-toast-up { color: #ffd86b; border-color: rgba(255,216,107,.6); box-shadow: 0 0 32px rgba(255,216,107,.45); text-shadow: 0 0 10px #ffd86b; }
  .lv-toast.is-on { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
  .lv-card.lv-flash { animation: lv-flash 1.4s ease-out; }
  @keyframes lv-flash { 0% { box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 0 60px rgba(255,216,107,.7); } 100% { box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 0 24px rgba(94,231,255,.18); } }
  @media (prefers-reduced-motion: reduce) {
    .lv-toast, .lv-bar > span { transition: none; }
    .lv-bar-xp > span::after, .lv-card.lv-flash { animation: none; }
  }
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
    var up = level > seen.level;
    var msg = up ? "[ Level up! ] Lv " + level + " \\u00b7 +" + (xp - seen.xp) + " XP" : "[ System ] +" + (xp - seen.xp) + " XP";
    var t = document.createElement("div");
    t.className = "lv-toast" + (up ? " lv-toast-up" : "");
    if (up) card.classList.add("lv-flash");
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("is-on"); });
    setTimeout(function () { t.classList.remove("is-on"); setTimeout(function () { t.remove(); }, 400); }, 3200);
  })();
  </script>`;
}
