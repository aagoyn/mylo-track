import { escapeHtml, svgIconLabel } from "../../shared/dashboard-layout.js";
import { BIG_LIFT_EXERCISES } from "./personal-best.js";

// Section progres di /hub/grind: heatmap konsistensi, grafik progres per gerakan gym, dan volume
// gym mingguan. Semua dihitung dari data yang udah di-query (allGymSessions dari
// getAllGymSessionsWithSets + sessionDays dari getSessionDaysSince) - deterministik, tanpa AI.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const HEATMAP_WEEKS = 16;
const STREAK_MIN_DAYS = 3; // minggu dihitung "nyambung" kalau ada >= 3 hari latihan

function addDays(key, n) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function shortDate(key) {
  const d = new Date(`${key}T00:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

function workingSets(session) {
  return (session.sets || []).filter((s) => s.setType !== "warmup" && Number(s.weightKg) > 0 && Number(s.reps) > 0);
}

function formatKg(kg) {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1);
}

function formatVolume(kg) {
  return kg >= 1000 ? `${(kg / 1000).toFixed(1)}t` : `${Math.round(kg)}kg`;
}

export function heatmapStartKey(weekStart) {
  return addDays(weekStart, -7 * (HEATMAP_WEEKS - 1));
}

// ---------- Heatmap konsistensi ----------

export function consistencyHeatmapHtml({ sessionDays, weekStart, todayKey }) {
  const countByDay = new Map();
  for (const s of sessionDays) {
    if (s.type === "REST") continue;
    countByDay.set(s.session_date, (countByDay.get(s.session_date) || 0) + 1);
  }

  const startKey = heatmapStartKey(weekStart);
  const cols = [];
  const weekActiveDays = [];
  for (let w = 0; w < HEATMAP_WEEKS; w++) {
    const cells = [];
    let active = 0;
    for (let d = 0; d < 7; d++) {
      const key = addDays(startKey, w * 7 + d);
      const count = countByDay.get(key) || 0;
      if (count) active++;
      const future = key > todayKey;
      const level = future ? "future" : count >= 2 ? "2" : count === 1 ? "1" : "0";
      const title = future ? "" : `${shortDate(key)}: ${count ? `${count} session${count > 1 ? "s" : ""}` : "no training"}`;
      cells.push(`<span class="hm-cell hm-l${level}${key === todayKey ? " hm-today" : ""}" title="${title}"></span>`);
    }
    weekActiveDays.push(active);
    const firstKey = addDays(startKey, w * 7);
    const d = new Date(`${firstKey}T00:00:00Z`);
    const label = w === 0 || d.getUTCDate() <= 7 ? MONTHS[d.getUTCMonth()] : "";
    cols.push(`<div class="hm-col"><span class="hm-month">${label}</span>${cells.join("")}</div>`);
  }

  // Streak mingguan: minggu ini ikut dihitung kalau udah >= STREAK_MIN_DAYS, kalau belum
  // mulai dari minggu lalu (minggu berjalan belum "gagal").
  let streak = 0;
  let i = HEATMAP_WEEKS - 1;
  if (weekActiveDays[i] < STREAK_MIN_DAYS) i--;
  for (; i >= 0 && weekActiveDays[i] >= STREAK_MIN_DAYS; i--) streak++;

  const last30Start = addDays(todayKey, -29);
  let active30 = 0;
  for (const key of countByDay.keys()) if (key >= last30Start && key <= todayKey) active30++;
  const thisWeek = weekActiveDays[HEATMAP_WEEKS - 1];

  return `<h2>${svgIconLabel("calendar", "Consistency", { size: 18 })}</h2>
  <div class="card glass-card hub-card hm-card" style="--fa:var(--c-grind)">
    <div class="hm-stats">
      <div><b>${thisWeek}</b><span>days this week</span></div>
      <div><b>${active30}</b><span>active days / 30d</span></div>
      <div><b>${streak}</b><span>week streak (${STREAK_MIN_DAYS}+ days)</span></div>
    </div>
    <div class="hm-grid">${cols.join("")}</div>
    <div class="hm-legend">Less <span class="hm-cell hm-l0"></span><span class="hm-cell hm-l1"></span><span class="hm-cell hm-l2"></span> More</div>
  </div>`;
}

// ---------- Progres per gerakan ----------

function liftSeries(allGymSessions) {
  const series = new Map(); // exerciseName -> [{ date, topKg, topReps, est1RM }]
  for (const session of allGymSessions) {
    const best = new Map();
    for (const set of workingSets(session)) {
      const kg = Number(set.weightKg);
      const reps = Number(set.reps);
      const est = kg * (1 + reps / 30);
      const cur = best.get(set.exerciseName) || { topKg: 0, topReps: 0, est1RM: 0 };
      if (kg > cur.topKg || (kg === cur.topKg && reps > cur.topReps)) {
        cur.topKg = kg;
        cur.topReps = reps;
      }
      if (est > cur.est1RM) cur.est1RM = est;
      best.set(set.exerciseName, cur);
    }
    for (const [name, b] of best) {
      if (!series.has(name)) series.set(name, []);
      series.get(name).push({ date: session.session_date, ...b });
    }
  }
  return series;
}

function liftChartSvg(points) {
  const W = 400, H = 110, top = 16, left = 8, right = 8;
  const values = points.flatMap((p) => [p.topKg, p.est1RM]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pad = Math.max(2.5, (max - min) * 0.15);
  const lo = Math.max(0, min - pad);
  const hi = max + pad;
  const x = (i) => (points.length === 1 ? W / 2 : left + (i / (points.length - 1)) * (W - left - right));
  const y = (v) => top + H - ((v - lo) / (hi - lo)) * H;
  const path = (key) => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");

  const dots = points
    .map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.topKg).toFixed(1)}" r="3" fill="var(--c-grind)"><title>${shortDate(p.date)}: ${formatKg(p.topKg)}kg × ${p.topReps} (e1RM ${p.est1RM.toFixed(1)}kg)</title></circle>`)
    .join("");
  const first = points[0];
  const last = points[points.length - 1];

  return `<svg class="trend-chart" viewBox="0 0 ${W} ${top + H + 22}" preserveAspectRatio="none" role="img" aria-label="Lift progress">
    <line class="trend-grid" x1="0" y1="${top}" x2="${W}" y2="${top}"/>
    <line class="trend-grid" x1="0" y1="${top + H / 2}" x2="${W}" y2="${top + H / 2}"/>
    <line class="trend-grid" x1="0" y1="${top + H}" x2="${W}" y2="${top + H}"/>
    <path d="${path("est1RM")}" fill="none" stroke="var(--c-pr)" stroke-width="2" stroke-dasharray="5 4" opacity=".8"/>
    <path d="${path("topKg")}" fill="none" stroke="var(--c-grind)" stroke-width="2.5" stroke-linejoin="round"/>
    ${dots}
    <text class="trend-lbl" x="${left}" y="${top + H + 16}" text-anchor="start">${shortDate(first.date)}</text>
    ${points.length > 1 ? `<text class="trend-lbl" x="${W - right}" y="${top + H + 16}" text-anchor="end">${shortDate(last.date)}</text>` : ""}
  </svg>`;
}

function liftSummaryHtml(points) {
  const first = points[0];
  const last = points[points.length - 1];
  const bestTop = points.reduce((m, p) => (p.topKg > m.topKg ? p : m), first);
  const delta = last.topKg - first.topKg;
  const deltaHtml =
    points.length > 1
      ? `<span class="${delta > 0 ? "lp-up" : delta < 0 ? "lp-down" : "lp-flat"}">${delta > 0 ? "+" : ""}${formatKg(delta)}kg</span> since ${shortDate(first.date)}`
      : "First session logged";
  return `<div class="lp-summary">
    <div><span>Last top set</span><b>${formatKg(last.topKg)}kg × ${last.topReps}</b></div>
    <div><span>Best</span><b>${formatKg(bestTop.topKg)}kg</b></div>
    <div><span>Est. 1RM</span><b>${last.est1RM.toFixed(1)}kg</b></div>
  </div>
  <div class="card-sub">${deltaHtml} · ${points.length} session${points.length > 1 ? "s" : ""}</div>`;
}

export function liftProgressHtml(allGymSessions) {
  const series = liftSeries(allGymSessions);
  const names = [...series.keys()].sort((a, b) => {
    const ai = BIG_LIFT_EXERCISES.indexOf(a);
    const bi = BIG_LIFT_EXERCISES.indexOf(b);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    return series.get(b).length - series.get(a).length || a.localeCompare(b);
  });

  const header = `<h2>${svgIconLabel("barChart", "Lift Progress", { size: 18 })}</h2>`;
  if (!names.length) {
    return `${header}<div class="card glass-card hub-card"><div class="empty-state">Log a gym session with weights to see progress.</div></div>`;
  }

  const options = names
    .map((n, i) => `<option value="${i}">${escapeHtml(n)} (${series.get(n).length})</option>`)
    .join("");
  const panels = names
    .map((n, i) => {
      const points = series.get(n);
      return `<div class="lp-panel" data-lp="${i}"${i ? " hidden" : ""}>${liftSummaryHtml(points)}${liftChartSvg(points)}</div>`;
    })
    .join("");

  return `${header}
  <div class="card glass-card hub-card lp-card" style="--fa:var(--c-grind)">
    <select id="lp-select" class="lp-select" aria-label="Exercise">${options}</select>
    ${panels}
    <div class="lp-legend"><span class="lp-key lp-key-top"></span>Top set <span class="lp-key lp-key-1rm"></span>Est. 1RM</div>
  </div>`;
}

export function liftProgressScript() {
  return `<script>
  (function () {
    var sel = document.getElementById("lp-select");
    if (!sel) return;
    sel.addEventListener("change", function () {
      document.querySelectorAll(".lp-panel").forEach(function (p) { p.hidden = p.getAttribute("data-lp") !== sel.value; });
    });
  })();
  </script>`;
}

// ---------- Volume gym mingguan ----------

export function gymVolumeTrendHtml({ allGymSessions, weekStart }) {
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const start = addDays(weekStart, -7 * i);
    const end = addDays(start, 6);
    let volume = 0;
    let sessions = 0;
    for (const s of allGymSessions) {
      if (s.session_date < start || s.session_date > end) continue;
      sessions++;
      for (const set of workingSets(s)) volume += Number(set.weightKg) * Number(set.reps);
    }
    weeks.push({ start, volume, sessions });
  }

  const header = `<h2>${svgIconLabel("dumbbell", "Weekly Gym Volume · last 8 weeks", { size: 18 })}</h2>`;
  if (!weeks.some((w) => w.volume > 0)) {
    return `${header}<div class="card glass-card hub-card"><div class="empty-state">No weighted gym sets in the last 8 weeks.</div></div>`;
  }

  const maxV = Math.max(...weeks.map((w) => w.volume), 1);
  const H = 96, top = 18, colW = 30, gap = 19;
  const bars = weeks
    .map((w, i) => {
      const x = 14 + i * (colW + gap);
      const isCurrent = i === weeks.length - 1;
      const h = Math.max(2, (w.volume / maxV) * H);
      const d = new Date(`${w.start}T00:00:00Z`);
      const lbl = i === 0 || d.getUTCDate() <= 7 ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : String(d.getUTCDate());
      return `<rect x="${x}" y="${(top + H - h).toFixed(1)}" width="${colW}" height="${h.toFixed(1)}" rx="6" fill="var(--c-grind)" opacity="${isCurrent ? 1 : 0.5}"><title>${w.sessions} session${w.sessions === 1 ? "" : "s"}</title></rect>
        <text class="trend-val" x="${x + colW / 2}" y="${(top + H - h - 5).toFixed(1)}" text-anchor="middle">${w.volume ? formatVolume(w.volume) : ""}</text>
        <text class="trend-lbl" x="${x + colW / 2}" y="${top + H + 16}" text-anchor="middle">${lbl}</text>`;
    })
    .join("");

  // Bandingin minggu lalu (lengkap) vs rata-rata 4 minggu sebelumnya - minggu berjalan belum selesai.
  const lastWeek = weeks[weeks.length - 2];
  const prior = weeks.slice(-6, -2).filter((w) => w.volume > 0);
  const priorAvg = prior.length ? prior.reduce((s, w) => s + w.volume, 0) / prior.length : 0;
  let sub = `Last week <b style="color:var(--text)">${formatVolume(lastWeek.volume)}</b> over ${lastWeek.sessions} session${lastWeek.sessions === 1 ? "" : "s"}`;
  if (priorAvg && lastWeek.volume) {
    const pct = Math.round(((lastWeek.volume - priorAvg) / priorAvg) * 100);
    sub += ` · <span class="${pct > 0 ? "lp-up" : pct < 0 ? "lp-down" : "lp-flat"}">${pct > 0 ? "+" : ""}${pct}%</span> vs 4-week avg`;
  }

  return `${header}
  <div class="card glass-card hub-card" style="--fa:var(--c-grind)">
    <svg class="trend-chart" viewBox="0 0 400 140" preserveAspectRatio="none" role="img" aria-label="Weekly gym volume, last 8 weeks">
      <line class="trend-grid" x1="0" y1="${top}" x2="400" y2="${top}"/>
      <line class="trend-grid" x1="0" y1="${top + H / 2}" x2="400" y2="${top + H / 2}"/>
      <line class="trend-grid" x1="0" y1="${top + H}" x2="400" y2="${top + H}"/>
      ${bars}
    </svg>
    <div class="card-sub">${sub}</div>
  </div>`;
}

export const PROGRESS_CSS = `
  .hm-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; text-align: center; }
  .hm-stats b { display: block; font-size: 20px; color: var(--text); }
  .hm-stats span { font-size: 11px; color: var(--text-dim); }
  .hm-grid { display: grid; grid-template-columns: repeat(${HEATMAP_WEEKS}, minmax(10px, 1fr)); gap: 3px; }
  .hm-col { display: grid; grid-template-rows: 14px repeat(7, auto); gap: 3px; }
  .hm-month { font-size: 9px; color: var(--text-dim); white-space: nowrap; line-height: 14px; overflow: visible; width: 0; }
  .hm-cell { display: block; aspect-ratio: 1; border-radius: 3px; min-width: 10px; }
  .hm-l0 { background: var(--glass-list-border); }
  .hm-l1 { background: color-mix(in srgb, var(--c-grind) 55%, transparent); }
  .hm-l2 { background: var(--c-grind); }
  .hm-lfuture { background: transparent; border: 1px dashed var(--glass-list-border); }
  .hm-today { outline: 1.5px solid var(--text); outline-offset: 1px; }
  .hm-legend { display: flex; align-items: center; justify-content: flex-end; gap: 3px; margin-top: 8px; font-size: 10.5px; color: var(--text-dim); }
  .hm-legend .hm-cell { width: 10px; min-width: 10px; }
  .hm-card .card-sub { margin-top: 4px; }
  .lp-select { width: 100%; margin-bottom: 10px; }
  .lp-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 4px; }
  .lp-summary span { display: block; font-size: 11px; color: var(--text-dim); }
  .lp-summary b { font-size: 15px; color: var(--text); }
  .lp-up { color: var(--c-grind); font-weight: 700; }
  .lp-down { color: var(--c-danger); font-weight: 700; }
  .lp-flat { color: var(--text-muted); font-weight: 700; }
  .lp-legend { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text-dim); margin-top: 4px; }
  .lp-key { display: inline-block; width: 16px; height: 0; border-top: 2.5px solid var(--c-grind); margin-left: 6px; }
  .lp-key-1rm { border-top: 2px dashed var(--c-pr); }
`;
