import { DASHBOARD_CSS, escapeHtml, navHeader, stackedBarChartSvg, chartLegendHtml, faviconLink, svgIcon, svgIconLabel, progressFormScript, bottomNavHtml } from "../shared/dashboard-layout.js";

// Palet warm muted Mylo Track. Hex-nya dipakai stackedBarChartSvg (atribut fill SVG nggak bisa
// var()), terus di CSS di-override ke var(--m-*) biar di dark mode ikut versi yang lebih terang.
const MACRO_SERIES = [
  { key: "protein", name: "Protein", color: "#C97368" },
  { key: "carbs", name: "Carbs", color: "#D49B6A" },
  { key: "fat", name: "Fat", color: "#8B82B8" },
];

// Revamp ngikut pola /dashboard/spending & /hub/grind: hero .hub-card beraksen (--fa), layout
// 2 kolom di desktop, list log harian jadi 1 kartu grup. Warna makro per tema lewat --m-*.
const CALORIE_PAGE_CSS = `
  :root { --m-protein: #C0645A; --m-carbs: #C98A52; --m-fat: #7E74B0; --m-sugar: #5F927F; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) { --m-protein: #E0968C; --m-carbs: #E3B386; --m-fat: #A9A1D2; --m-sugar: #8DBBA9; }
  }
  :root[data-theme="dark"] { --m-protein: #E0968C; --m-carbs: #E3B386; --m-fat: #A9A1D2; --m-sugar: #8DBBA9; }

  .container { padding-bottom: calc(92px + env(safe-area-inset-bottom)); }
  @media (min-width: 920px) {
    .container { max-width: 1080px; }
    .cal-layout { display: grid; grid-template-columns: 1.1fr 1fr; gap: 0 22px; align-items: start; }
  }
  .cal-col > h2:first-child { margin-top: 8px; }
  .tnum { font-variant-numeric: tabular-nums; }

  /* ---------- Hero ---------- */
  .cal-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .cal-hero-label { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: var(--text-muted); }
  .cal-hero-value { font-size: 30px; font-weight: 700; line-height: 1.1; margin-top: 8px; font-variant-numeric: tabular-nums; }
  .cal-hero-value small { font-size: 14px; font-weight: 500; color: var(--text-dim); }
  .cal-hero-sub { font-size: 12.5px; color: var(--text-dim); margin-top: 2px; }
  .cal-left { text-align: right; }
  .cal-left-label { display: flex; align-items: center; justify-content: flex-end; gap: 6px; font-size: 11.5px; color: var(--text-dim); }
  .cal-left-value { font-size: 18px; font-weight: 700; color: var(--fa); margin-top: 6px; font-variant-numeric: tabular-nums; }
  .cal-left-value.is-over { color: var(--c-danger); }
  .cal-left-value small { font-size: 12px; font-weight: 500; color: var(--text-dim); }
  .cal-hero .icon-btn { width: 26px; height: 26px; }

  .cal-macros { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; margin-top: 16px; }
  .cal-macro-head { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-size: 12.5px; }
  .cal-macro-name { display: inline-flex; align-items: center; gap: 7px; font-weight: 600; }
  .cal-macro-name::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--m); }
  .cal-macro-val { color: var(--text-dim); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .cal-macro-val b { color: var(--text); font-weight: 600; }
  .cal-macro .hub-bar { margin: 6px 0 0; height: 6px; }
  .cal-macro .hub-bar > span { background: var(--m); }
  .cal-macro .hub-bar.is-over > span { background: var(--c-danger); }

  .cal-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 16px; }
  .cal-stat { background: color-mix(in srgb, var(--fa) 7%, transparent); border-radius: 12px; padding: 8px 10px; min-width: 0; }
  .cal-stat b { display: block; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cal-stat span { font-size: 11px; color: var(--text-dim); }

  /* ---------- Log food ---------- */
  .log-food-tabs .tab-panel[hidden], .tab-panel[hidden] { display: none; }
  .cal-log-row { display: flex; gap: 8px; align-items: stretch; }
  .cal-log-row input[type="text"] { flex: 1; margin-bottom: 0 !important; }
  .glass-card form .cal-log-row button { width: auto; padding: 0 18px; flex-shrink: 0; }
  /* textarea (bukan input) biar paste tabel multi-baris nggak digabung jadi 1 baris */
  .cal-food-textarea {
    display: block; width: 100%; margin-bottom: 8px; box-sizing: border-box; resize: vertical; overflow-y: auto; max-height: 320px;
    min-height: 76px; white-space: pre; tab-size: 4;
    padding: 9px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text);
    font-size: 14px; font-family: inherit; line-height: 1.4;
  }
  .cal-food-textarea::placeholder { color: var(--text-dim); }
  .manual-food-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; }
  .freq-chip-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
  .freq-chip {
    border: 1px solid var(--border); background: transparent; color: var(--text-muted); border-radius: 999px;
    padding: 5px 11px; font-size: 12px; font-family: inherit; cursor: pointer; max-width: 100%;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .freq-chip:hover { background: var(--surface-hover); color: var(--text); }

  /* ---------- Navigasi tanggal ---------- */
  .cal-datebar { display: flex; align-items: center; gap: 8px; margin: 0 0 14px; }
  .cal-date-btn {
    width: 34px; height: 34px; border-radius: 10px; display: inline-grid; place-items: center; flex-shrink: 0;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); text-decoration: none;
  }
  .cal-date-btn:hover { background: var(--surface-hover); }
  .cal-date-btn.is-disabled { opacity: .35; pointer-events: none; }
  .cal-date-btn .svg-icon { margin: 0; }
  .cal-date-flip { transform: scaleX(-1); display: inline-flex; }
  .cal-date-main { flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0; }
  .cal-date-title { font-size: 15px; font-weight: 600; white-space: nowrap; }
  .cal-date-input {
    border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 999px;
    padding: 5px 10px; font-size: 12.5px; font-family: inherit; cursor: pointer; margin-left: auto; color-scheme: light dark;
  }
  .cal-today-link {
    font-size: 12px; font-weight: 600; padding: 5px 11px; border-radius: 999px; text-decoration: none; white-space: nowrap;
    color: var(--c-cal); background: color-mix(in srgb, var(--c-cal) var(--hub-tint), transparent);
  }
  .cal-past-note {
    font-size: 12px; color: var(--text-muted); margin: -6px 0 14px; padding: 8px 12px; border-radius: 10px;
    background: color-mix(in srgb, var(--c-cal) 8%, transparent); border: 1px dashed color-mix(in srgb, var(--c-cal) 35%, transparent);
  }
  .cal-hint { font-size: 12px; color: var(--text-dim); margin: 8px 0 0; }

  /* ---------- Today's log: 1 kartu grup ---------- */
  .cal-group-head {
    display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 700; letter-spacing: .04em;
    text-transform: uppercase; color: var(--text-dim); margin: 0 4px 6px;
  }
  .cal-group-head span:last-child { font-variant-numeric: tabular-nums; text-transform: none; letter-spacing: 0; }
  .cal-group-card { background: var(--glass-list-bg); border: 1px solid var(--glass-list-border); border-radius: 14px; overflow: hidden; }
  .cal-log + .cal-log { border-top: 1px solid var(--glass-list-border); }
  .cal-log > summary {
    display: grid; grid-template-columns: 42px minmax(0, 1fr) auto 12px; gap: 10px; align-items: center;
    padding: 11px 14px; cursor: pointer; list-style: none;
  }
  .cal-log > summary::-webkit-details-marker { display: none; }
  .cal-log-time { font-size: 12px; color: var(--text-dim); font-variant-numeric: tabular-nums; }
  .cal-log-name { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cal-mini { display: flex; height: 4px; width: min(120px, 100%); border-radius: 99px; overflow: hidden; margin-top: 6px; background: var(--hub-track); }
  .cal-mini span { display: block; height: 100%; }
  .cal-log-kcal { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .cal-log-kcal small { font-size: 11px; font-weight: 400; color: var(--text-dim); }
  .cal-chev { color: var(--text-dim); transition: transform .15s ease; display: inline-flex; }
  .cal-log[open] .cal-chev { transform: rotate(90deg); }
  .cal-log-body { padding: 2px 14px 14px; border-top: 1px dashed var(--glass-list-border); }
  .cal-subhead { font-size: 11.5px; font-weight: 600; color: var(--text-muted); margin: 12px 0 6px; display: flex; align-items: center; gap: 6px; }
  .cal-btn {
    padding: 0 14px; border-radius: 10px; border: none; background: var(--fab-gradient); color: #fff;
    font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; min-height: 36px;
  }
  .cal-btn:hover { filter: brightness(1.08); }
  .cal-entry-actions { margin-top: 12px; display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
  .cal-time-form { display: flex; align-items: center; gap: 6px; margin-right: auto; }
  .cal-time-save { display: none; }
  .cal-time-form.is-dirty .cal-time-save { display: inline-flex; align-items: center; }

  /* Field input bergaya kartu: ikon/suffix di dalam kotak, focus ring warna Calorie */
  .cal-field {
    display: inline-flex; align-items: center; gap: 6px; min-width: 0; height: 38px; padding: 0 11px; margin: 0;
    border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    transition: border-color .15s, box-shadow .15s; cursor: text; box-sizing: border-box;
  }
  .cal-field:focus-within {
    border-color: color-mix(in srgb, var(--c-cal) 60%, var(--border));
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--c-cal) 16%, transparent);
  }
  .cal-field input {
    flex: 1; min-width: 0; width: 100%; border: 0 !important; outline: 0; background: transparent !important; padding: 0 !important;
    margin: 0 !important; color: var(--text); font-size: 14px; font-family: inherit; font-variant-numeric: tabular-nums;
    box-shadow: none !important; height: 100%; color-scheme: light dark;
  }
  .cal-field input::placeholder { color: var(--text-dim); }
  .cal-field input[type="number"] { -moz-appearance: textfield; appearance: textfield; }
  .cal-field input::-webkit-outer-spin-button, .cal-field input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .cal-field input[type="time"]::-webkit-calendar-picker-indicator { display: none; }
  .cal-field-ico { color: var(--text-dim); display: inline-flex; flex-shrink: 0; }
  .cal-field-ico .svg-icon { margin: 0; }
  .cal-field:focus-within .cal-field-ico { color: var(--c-cal); }
  .cal-field-suffix { font-size: 12px; color: var(--text-dim); flex-shrink: 0; }
  .cal-field-grow { flex: 1; }
  .cal-field-time { width: 104px; }
  .cal-log-row > .cal-btn { height: 38px; }

  /* Item breakdown: 1 baris per item, klik buat buka form edit */
  .cal-items { margin-top: 8px; }
  .cal-item { border-radius: 10px; }
  .cal-item + .cal-item { border-top: 1px solid var(--glass-list-border); }
  .cal-item > summary {
    display: flex; align-items: center; gap: 10px; padding: 9px 2px; cursor: pointer; list-style: none; font-size: 13px;
  }
  .cal-item > summary::-webkit-details-marker { display: none; }
  .cal-item-name { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cal-item-meta { color: var(--text-muted); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .cal-item-edit {
    width: 24px; height: 24px; border-radius: 7px; display: inline-grid; place-items: center; flex-shrink: 0;
    color: var(--text-dim); border: 1px solid transparent;
  }
  .cal-item-edit .svg-icon { margin: 0; }
  .cal-item > summary:hover .cal-item-edit, .cal-item[open] .cal-item-edit {
    color: var(--c-cal); background: color-mix(in srgb, var(--c-cal) var(--hub-tint), transparent);
  }
  .cal-item-form { display: flex; align-items: center; gap: 8px; padding: 2px 2px 4px; }
  .cal-item-form .cal-field { flex: 1; }
  .cal-item-form .cal-btn { height: 38px; flex-shrink: 0; }
  .cal-item-or { font-size: 11px; color: var(--text-dim); }
  .cal-item-hint { font-size: 11.5px; color: var(--text-dim); margin: 2px 2px 10px; }
  .cal-again-btn {
    display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; font-family: inherit;
    font-size: 12px; font-weight: 500; cursor: pointer; background: transparent; color: var(--text);
    border: 1px solid var(--border);
  }
  .cal-again-btn:hover { background: var(--surface-hover); }
  .cal-again-btn .svg-icon { margin: 0; }
  .cal-delete-btn {
    display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; font-family: inherit;
    font-size: 12px; font-weight: 500; cursor: pointer; background: transparent; color: var(--c-danger);
    border: 1px solid color-mix(in srgb, var(--c-danger) 40%, transparent);
  }
  .cal-delete-btn:hover { background: color-mix(in srgb, var(--c-danger) 10%, transparent); }
  .cal-delete-btn .svg-icon { margin: 0; }

  /* ---------- 7-day chart ---------- */
  .cal-card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; }
  .cal-card-head b { font-size: 18px; font-variant-numeric: tabular-nums; }
  .cal-card-head b small { font-size: 12px; font-weight: 500; color: var(--text-dim); }
  .cal-card-head span { font-size: 12px; color: var(--text-dim); text-align: right; }
  .cal-chart rect[fill="#C97368"] { fill: var(--m-protein); }
  .cal-chart rect[fill="#D49B6A"] { fill: var(--m-carbs); }
  .cal-chart rect[fill="#8B82B8"] { fill: var(--m-fat); }
  .cal-chart .chart-legend-dot[style*="#C97368"] { background: var(--m-protein) !important; }
  .cal-chart .chart-legend-dot[style*="#D49B6A"] { background: var(--m-carbs) !important; }
  .cal-chart .chart-legend-dot[style*="#8B82B8"] { background: var(--m-fat) !important; }

  /* ---------- Weight ---------- */
  .wt-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .wt-now { font-size: 26px; font-weight: 700; line-height: 1.1; margin-top: 6px; font-variant-numeric: tabular-nums; }
  .wt-now small { font-size: 13px; font-weight: 500; color: var(--text-dim); }
  .wt-delta {
    display: inline-block; font-size: 11.5px; font-weight: 600; padding: 3px 9px; border-radius: 999px; white-space: nowrap;
    color: var(--fa); background: color-mix(in srgb, var(--fa) var(--hub-tint), transparent); font-variant-numeric: tabular-nums;
  }
  .wt-spark { display: block; width: 100%; height: 64px; margin-top: 10px; }
  .wt-spark-meta { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-dim); margin-top: 2px; }
  .weight-input-row { display: flex; align-items: center; gap: 10px; width: 100%; margin-top: 14px; }
  .weight-input-wrap { flex: 1 1 auto; min-width: 0; position: relative; display: flex; align-items: center; }
  .weight-input-wrap input {
    width: 100%; height: 42px !important; padding: 0 36px 0 12px !important; margin-bottom: 0 !important;
    font-size: 16px; font-weight: 600;
  }
  .weight-input-suffix { position: absolute; right: 12px; color: var(--text-dim); font-size: 13px; pointer-events: none; }
  .glass-card form button.weight-save-btn { flex: 0 0 auto; width: auto; height: 42px; padding: 0 20px; }
  .wt-history { margin-top: 12px; }
  .wt-history-row { display: flex; justify-content: space-between; font-size: 13px; padding: 7px 2px; border-top: 1px solid var(--glass-list-border); }
  .wt-history-row span:last-child { font-variant-numeric: tabular-nums; color: var(--text-muted); }

  /* Dialog Edit Targets */
  #calorie-targets-dialog .macro-target-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; }
  #calorie-targets-dialog form + form { margin-top: 14px; }

  @media (max-width: 520px) {
    .cal-hero-value { font-size: 26px; }
    .cal-macros { gap: 10px 12px; }
  }
  /* Mobile: kolom ditumpuk - kasih jarak antar kolom */
  @media (max-width: 919px) {
    .cal-col + .cal-col { margin-top: 36px; }
  }
`;

// Tema "Monster Tamer" - cuma kulit, skeleton tetap. Kartu hero = kandang pet yang perutnya
// terisi sesuai kalori & ekspresinya ikut mood. Macro = stat monster (ATK/SPD/DEF/SWT).
// Gaya stiker kartun: outline tebal + bayangan keras. Light = kamar pastel berpolkadot,
// dark = kamar malam berbintang. Di-load cuma di /dashboard/calorie.
const CALORIE_PET_CSS = `
  :root {
    --pt-bg: #fff1e3; --pt-card: #ffffff; --pt-card-2: #fff6ec;
    --pt-ink: #3a2d4d; --pt-dim: #7e6f8f; --pt-line: #3a2d4d; --pt-soft: #eadfd3; --pt-track: #f1e6da;
    --pt-pink: #ff7fa8; --pt-pink-2: #ff5c91; --pt-lime: #7fd650; --pt-sky: #5fb8ff; --pt-sun: #ffc93d; --pt-lilac: #b28cff;
    --pt-red: #f0524f; --pt-on: #ffffff; --pt-dot: rgba(255, 127, 168, .16);
    --pt-pop: 0 4px 0 var(--pt-line);
    --pt-body: #b9bbc9; --pt-body-2: #9fa1b2;
    --fx-round: "Fredoka", "Nunito", system-ui, sans-serif;
    --fx-body: "Nunito", system-ui, sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --pt-bg: #211a33; --pt-card: #2e2645; --pt-card-2: #382f52;
      --pt-ink: #f6efff; --pt-dim: #b5a9cc; --pt-line: #0f0a1c; --pt-soft: #463c63; --pt-track: #1d1730;
      --pt-pink: #ff8fb6; --pt-pink-2: #ff6fa0; --pt-lime: #94e66a; --pt-sky: #73c3ff; --pt-sun: #ffd25e; --pt-lilac: #c3a2ff;
      --pt-red: #ff6a64; --pt-on: #1a1329; --pt-dot: rgba(255, 240, 200, .5);
      --pt-body: #b4b6c6; --pt-body-2: #989aad;
    }
  }
  :root[data-theme="dark"] {
    --pt-bg: #211a33; --pt-card: #2e2645; --pt-card-2: #382f52;
    --pt-ink: #f6efff; --pt-dim: #b5a9cc; --pt-line: #0f0a1c; --pt-soft: #463c63; --pt-track: #1d1730;
    --pt-pink: #ff8fb6; --pt-pink-2: #ff6fa0; --pt-lime: #94e66a; --pt-sky: #73c3ff; --pt-sun: #ffd25e; --pt-lilac: #c3a2ff;
    --pt-red: #ff6a64; --pt-on: #1a1329; --pt-dot: rgba(255, 240, 200, .5);
    --pt-body: #b4b6c6; --pt-body-2: #989aad;
  }
  /* Di-scope ke body biar menang dari blok dark DASHBOARD_CSS */
  body {
    --bg: var(--pt-bg); --surface: var(--pt-card); --surface-hover: var(--pt-card-2);
    --text: var(--pt-ink); --text-muted: var(--pt-dim); --text-dim: var(--pt-dim);
    --border: var(--pt-soft); --border-hover: var(--pt-pink);
    --accent: var(--pt-pink-2); --accent-hover: var(--pt-pink); --c-cal: var(--pt-pink-2);
    --success: var(--pt-lime); --warning: var(--pt-sun); --danger: var(--pt-red);
    --m-protein: var(--pt-red); --m-carbs: var(--pt-sky); --m-fat: var(--pt-sun); --m-sugar: var(--pt-lilac);
    --hub-track: var(--pt-track); --hub-tint: 18%; --hub-glow: 0;
    --glass-bg: var(--pt-card); --glass-border: var(--pt-line);
    --glass-list-bg: var(--pt-card); --glass-list-border: var(--pt-line);
    --glass-shadow: var(--pt-pop);
    --fab-gradient: var(--pt-pink-2);
    /* polkadot (light) / bintang (dark) */
    --gradient-mesh:
      radial-gradient(var(--pt-dot) 2px, transparent 2.5px) 0 0 / 28px 28px,
      radial-gradient(var(--pt-dot) 1.5px, transparent 2px) 14px 14px / 28px 28px;
    font-family: var(--fx-body);
  }
  :root[data-theme="dark"] body { --gradient-mesh: radial-gradient(var(--pt-dot) 1px, transparent 1.5px) 0 0 / 46px 46px, radial-gradient(rgba(255,255,255,.25) 1px, transparent 1.5px) 23px 31px / 61px 61px; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) body { --gradient-mesh: radial-gradient(var(--pt-dot) 1px, transparent 1.5px) 0 0 / 46px 46px, radial-gradient(rgba(255,255,255,.25) 1px, transparent 1.5px) 23px 31px / 61px 61px; }
  }

  /* Header */
  header h1 { font-family: var(--fx-round); font-weight: 700; font-size: 27px; letter-spacing: 0; }
  .header-icon-badge {
    border-radius: 14px !important; background: var(--pt-pink); color: #fff;
    border: 2.5px solid var(--pt-line); box-shadow: 0 3px 0 var(--pt-line);
  }
  h2 {
    display: inline-flex; align-items: center; gap: 7px; width: fit-content;
    font-family: var(--fx-round); font-weight: 600; font-size: 16px; letter-spacing: 0; text-transform: none;
    color: var(--pt-ink); background: var(--pt-card); padding: 5px 14px 5px 6px;
    border: 2.5px solid var(--pt-line); border-radius: 999px; box-shadow: 0 3px 0 var(--pt-line);
  }
  h2 .svg-icon {
    color: #fff !important; background: var(--pt-pink-2); border-radius: 50%;
    padding: 4px; width: 24px !important; height: 24px !important; box-sizing: border-box;
  }

  /* Toggle = pil Day / Night */
  .theme-toggle-track {
    width: 78px; height: 32px; border-radius: 999px; box-sizing: border-box; flex-shrink: 0;
    background: #ffe7a3; border: 2.5px solid var(--pt-line); box-shadow: 0 3px 0 var(--pt-line);
  }
  .theme-toggle-track::before {
    content: "Day"; position: absolute; right: 11px; top: 50%; transform: translateY(-50%);
    font: 700 12px/1 var(--fx-round); color: #7a5a10; white-space: nowrap;
  }
  .theme-toggle-thumb {
    top: 2px; left: 3px; width: 23px; height: 23px; border-radius: 50%; font-size: 0;
    background: var(--pt-sun); border: 2px solid var(--pt-line); box-sizing: border-box;
  }
  :root[data-theme="dark"] .theme-toggle-track { background: #3d3363; }
  :root[data-theme="dark"] .theme-toggle-track::before { content: "Night"; left: 9px; right: auto; color: #e3d8ff; }
  :root[data-theme="dark"] .theme-toggle-thumb { transform: translateX(45px); background: #efe6ff; }

  /* Kartu = stiker: outline tebal + bayangan keras */
  .glass-card, .card, .cal-group-card {
    border-radius: 22px !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .glass-card:not(.bottom-nav), .card:not(.bottom-nav), .cal-group-card {
    background: var(--pt-card) !important; border: 2.5px solid var(--pt-line) !important;
    box-shadow: 0 5px 0 var(--pt-line) !important;
  }
  .hub-card::before, .hub-card::after { display: none; }

  /* Angka bulat */
  .cal-hero-value, .cal-left-value, .wt-now, .cal-card-head b, .cal-stat b, .cal-date-title {
    font-family: var(--fx-round); font-weight: 700; letter-spacing: 0;
  }
  .cal-hero-label, .cal-left-label { font-family: var(--fx-round); font-weight: 600; }
  .cal-hero-value { color: var(--pt-ink); }
  .hub-ico { border-radius: 10px; background: var(--pt-pink) !important; color: #fff !important; border: 2px solid var(--pt-line); }

  /* Bar = bar HP tebal bergaris permen */
  .hub-bar {
    height: 16px; border-radius: 999px; background: var(--pt-track);
    border: 2.5px solid var(--pt-line); box-sizing: content-box;
  }
  .hub-bar > span {
    border-radius: 999px;
    background:
      repeating-linear-gradient(-45deg, rgba(255, 255, 255, .28) 0 6px, transparent 6px 12px),
      linear-gradient(180deg, rgba(255, 255, 255, .35), transparent 50%), var(--pt-lime);
    background-size: 17px 17px, auto, auto;
    animation: pt-stripe 1.2s linear infinite;
  }
  .hub-bar.is-over > span { background-color: var(--pt-red); background-image: repeating-linear-gradient(-45deg, rgba(255, 255, 255, .28) 0 6px, transparent 6px 12px), linear-gradient(180deg, rgba(255, 255, 255, .35), transparent 50%); }
  @keyframes pt-stripe { to { background-position: 17px 0, 0 0, 0 0; } }
  .cal-macro .hub-bar { height: 10px; border-width: 2px; }
  .cal-macro .hub-bar > span {
    background: linear-gradient(180deg, rgba(255, 255, 255, .4), transparent 55%), var(--m); animation: none;
  }

  /* Macro = stat monster */
  .cal-macro-name { font-family: var(--fx-round); font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
  .cal-macro-name::before {
    width: auto; height: auto; font: 700 9.5px/1 var(--fx-round); letter-spacing: .04em; padding: 3px 5px; border-radius: 6px;
    background: var(--m); color: #fff; border: 1.5px solid var(--pt-line);
  }
  .cal-macro:nth-child(1) .cal-macro-name::before { content: "ATK"; }
  .cal-macro:nth-child(2) .cal-macro-name::before { content: "SPD"; }
  .cal-macro:nth-child(3) .cal-macro-name::before { content: "DEF"; }
  .cal-macro:nth-child(4) .cal-macro-name::before { content: "SWT"; }

  /* Stat = gelembung warna-warni */
  .cal-stat { border: 2.5px solid var(--pt-line); border-radius: 16px; box-shadow: 0 3px 0 var(--pt-line); text-align: center; }
  .cal-stat:nth-child(1) { background: color-mix(in srgb, var(--pt-sky) 22%, var(--pt-card)); }
  .cal-stat:nth-child(2) { background: color-mix(in srgb, var(--pt-sun) 26%, var(--pt-card)); }
  .cal-stat:nth-child(3) { background: color-mix(in srgb, var(--pt-lime) 24%, var(--pt-card)); }
  .cal-stat span { font-family: var(--fx-round); font-weight: 500; }

  /* Tombol = tombol permen yang bisa "ditekan" */
  .glass-card form button:not(.btn-secondary):not(.freq-chip):not(.cal-again-btn):not(.cal-delete-btn), .cal-btn, .btn-primary {
    background: var(--pt-pink-2) !important; color: #fff; border-radius: 999px !important;
    border: 2.5px solid var(--pt-line) !important; box-shadow: 0 4px 0 var(--pt-line);
    font-family: var(--fx-round); font-weight: 600; letter-spacing: .01em;
    transition: transform .08s ease, box-shadow .08s ease;
  }
  .glass-card form button:not(.btn-secondary):not(.freq-chip):not(.cal-again-btn):not(.cal-delete-btn):active, .cal-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--pt-line); }
  .glass-card form button:not(.btn-secondary):disabled, .cal-btn:disabled { background: var(--pt-track) !important; color: var(--pt-dim); box-shadow: none; }
  .freq-chip, .cal-again-btn { background: var(--pt-card-2); border: 2px solid var(--pt-line); border-radius: 999px; }
  .freq-chip:hover, .cal-again-btn:hover { background: color-mix(in srgb, var(--pt-pink) 20%, var(--pt-card)); color: var(--pt-ink); }

  /* Input */
  .glass-card form input[type="text"], .glass-card form input[type="number"], .glass-card form input[type="date"],
  .cal-food-textarea, .cal-field, .cal-date-input, .cal-date-btn {
    background: var(--pt-card-2); border: 2px solid var(--pt-soft); border-radius: 14px;
  }
  .cal-food-textarea:focus, .cal-field:focus-within { border-color: var(--pt-pink-2); }

  /* Segmented tabs */
  .segmented-tabs { background: var(--pt-track); border: 2.5px solid var(--pt-line); border-radius: 999px; padding: 3px; }
  .segmented-tab { border-radius: 999px; font-family: var(--fx-round); font-weight: 600; }
  .segmented-tab.active { background: var(--pt-sun); color: #3a2d4d; box-shadow: inset 0 0 0 2px var(--pt-line); }

  /* Log harian = mangkuk makanan, kcal jadi pelet */
  .cal-group-head { font-family: var(--fx-round); font-weight: 600; color: var(--pt-pink-2); letter-spacing: 0; text-transform: none; }
  .cal-log + .cal-log { border-top: 2px dashed var(--pt-soft); }
  .cal-log-time {
    font-family: var(--fx-round); font-weight: 600; color: var(--pt-ink);
    background: var(--pt-card-2); border: 2px solid var(--pt-soft); border-radius: 10px; padding: 2px 6px;
  }
  .cal-log-kcal {
    font-family: var(--fx-round); font-weight: 700; white-space: nowrap; color: #2c4a14 !important;
    background: var(--pt-lime); border: 2px solid var(--pt-line); border-radius: 999px; padding: 2px 9px;
  }
  .cal-log-kcal small { color: inherit; opacity: .75; }
  .cal-mini { height: 6px; border-radius: 999px; background: var(--pt-track); }
  .cal-log-body { background: var(--pt-card-2); }
  .cal-past-note, .flash { border-radius: 14px; }
  .wt-delta { font-family: var(--fx-round); font-weight: 600; }

  /* ===== Kandang pet ===== */
  .pet-stage {
    display: flex; align-items: center; gap: 14px; margin: -2px -2px 14px; padding: 12px 14px 10px;
    border-radius: 18px; border: 2.5px solid var(--pt-line);
    background:
      linear-gradient(180deg, transparent 68%, color-mix(in srgb, var(--pt-lime) 45%, var(--pt-card)) 68%),
      linear-gradient(180deg, color-mix(in srgb, var(--pt-sky) 28%, var(--pt-card)), color-mix(in srgb, var(--pt-sky) 10%, var(--pt-card)));
  }
  .pet-wrap { position: relative; width: 92px; height: 92px; flex-shrink: 0; }
  .pet {
    position: absolute; left: 50%; bottom: 8px; width: 74px; height: 72px; margin-left: -37px;
    background: radial-gradient(circle at 35% 28%, rgba(255, 255, 255, .55), transparent 40%), var(--pt-body);
    border: 3px solid #3a2d4d; border-radius: 50% 50% 44% 44% / 58% 58% 42% 42%;
    transform-origin: 50% 100%; animation: pt-breathe 2.6s ease-in-out infinite;
    box-sizing: border-box;
  }
  .pet-shadow { position: absolute; left: 50%; bottom: 3px; width: 60px; height: 9px; margin-left: -30px; border-radius: 50%; background: rgba(40, 30, 60, .22); }
  /* Kucing abu: telinga segitiga (outline = segitiga gelap, isi = segitiga abu + pink di dalam) */
  .pet-ear { position: absolute; top: -15px; width: 26px; height: 24px; background: #3a2d4d; clip-path: polygon(50% 0, 100% 100%, 0 100%); z-index: -1; }
  .pet-ear::before { content: ""; position: absolute; left: 4.5px; right: 4.5px; top: 7px; bottom: 0; background: var(--pt-body); clip-path: polygon(50% 0, 100% 100%, 0 100%); }
  .pet-ear::after { content: ""; position: absolute; left: 9px; right: 9px; top: 12px; bottom: 2px; background: #ffb3c8; clip-path: polygon(50% 0, 100% 100%, 0 100%); }
  .pet-ear.l { left: 3px; transform: rotate(-14deg); }
  .pet-ear.r { right: 3px; transform: rotate(14deg); }
  /* garis tabby di dahi */
  .pet::before {
    content: ""; position: absolute; top: 4px; left: 50%; width: 16px; height: 10px; margin-left: -8px;
    background: repeating-linear-gradient(90deg, var(--pt-body-2) 0 3px, transparent 3px 6.5px);
    border-radius: 0 0 6px 6px;
  }
  .pet-nose { position: absolute; top: 29px; left: 50%; width: 8px; height: 5px; margin-left: -4px; background: #ff7fa0; clip-path: polygon(0 0, 100% 0, 50% 100%); }
  .pet-whisk { position: absolute; top: 33px; width: 15px; height: 2px; border-radius: 2px; background: #3a2d4d; }
  .pet-whisk::before, .pet-whisk::after { content: ""; position: absolute; left: 0; width: 15px; height: 2px; border-radius: 2px; background: #3a2d4d; }
  .pet-whisk.l { left: -8px; } .pet-whisk.r { right: -8px; }
  .pet-whisk.l::before { top: -5px; transform: rotate(12deg); } .pet-whisk.l::after { top: 5px; transform: rotate(-12deg); }
  .pet-whisk.r::before { top: -5px; transform: rotate(-12deg); } .pet-whisk.r::after { top: 5px; transform: rotate(12deg); }
  .pet-tail {
    position: absolute; right: -12px; bottom: 12px; width: 30px; height: 12px; box-sizing: border-box;
    background: var(--pt-body-2); border: 3px solid #3a2d4d; border-radius: 10px;
    transform-origin: 0 50%; transform: rotate(-40deg); animation: pt-tail 1.8s ease-in-out infinite;
  }
  @keyframes pt-tail { 0%, 100% { transform: rotate(-40deg); } 50% { transform: rotate(-15deg); } }
  .pet-eye { position: absolute; top: 20px; width: 9px; height: 12px; background: #3a2d4d; border-radius: 50%; animation: pt-blink 4.2s infinite; }
  .pet-eye::after { content: ""; position: absolute; top: 2px; left: 2px; width: 3px; height: 3px; border-radius: 50%; background: #fff; }
  .pet-eye.l { left: 18px; } .pet-eye.r { right: 18px; }
  .pet-cheek { position: absolute; top: 37px; width: 10px; height: 6px; border-radius: 50%; background: #ff5c91; opacity: .55; }
  .pet-cheek.l { left: 9px; } .pet-cheek.r { right: 9px; }
  .pet-mouth { position: absolute; top: 34px; left: 50%; width: 14px; height: 6px; margin-left: -7px; box-sizing: border-box; }
  .pet-mouth::before, .pet-mouth::after { content: ""; position: absolute; top: 0; width: 8px; height: 6px; border: 2.5px solid #3a2d4d; border-top: none; border-radius: 0 0 8px 8px; box-sizing: border-box; }
  .pet-mouth::before { left: 0; } .pet-mouth::after { right: 0; }
  .pet-hungry .pet-mouth::before, .pet-hungry .pet-mouth::after, .pet-asleep .pet-mouth::before, .pet-asleep .pet-mouth::after,
  .pet-stuffed .pet-mouth::before, .pet-stuffed .pet-mouth::after { display: none; }
  /* Perut = indikator kalori, terisi dari bawah */
  .pet-belly {
    position: absolute; left: 50%; bottom: 4px; width: 32px; height: 18px; margin-left: -16px;
    border-radius: 50%; background: #eeeff5; border: 2px solid #3a2d4d; overflow: hidden; box-sizing: border-box;
  }
  .pet-belly i { position: absolute; left: 0; right: 0; bottom: 0; height: var(--belly, 0%); background: #7fd650; }
  .pet-zz, .pet-hearts { position: absolute; top: -4px; right: -2px; font: 700 14px/1 var(--fx-round); color: #3a2d4d; display: none; }
  .pet-hearts { color: #ff5c91; }

  .pet-info { min-width: 0; flex: 1; }
  .pet-name { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .pet-name b { font: 700 19px/1.1 var(--fx-round); color: var(--pt-ink); }
  .pet-lv { font: 700 11px/1 var(--fx-round); padding: 3px 7px; border-radius: 999px; background: var(--pt-sun); color: #3a2d4d; border: 2px solid #3a2d4d; }
  .pet-mood { display: inline-block; margin-top: 5px; font: 600 11.5px/1 var(--fx-round); padding: 4px 8px; border-radius: 999px; background: #fff; color: #3a2d4d; border: 2px solid #3a2d4d; }
  .pet-bubble {
    position: relative; margin-top: 8px; padding: 6px 10px; border-radius: 14px; background: #fff; color: #3a2d4d;
    border: 2px solid #3a2d4d; font: 600 12.5px/1.3 var(--fx-body);
  }
  .pet-bubble::before { content: ""; position: absolute; left: -7px; top: 10px; width: 10px; height: 10px; background: #fff; border-left: 2px solid #3a2d4d; border-bottom: 2px solid #3a2d4d; transform: rotate(45deg); }

  /* Mood */
  .pet-hungry .pet-mouth { top: 35px; width: 9px; height: 9px; margin-left: -4.5px; border: 2.5px solid #3a2d4d; border-radius: 50%; }
  .pet-hungry .pet { animation: pt-wobble 1.8s ease-in-out infinite; }
  .pet-asleep .pet-eye { height: 3px; top: 25px; border-radius: 3px; animation: none; }
  .pet-asleep .pet-eye::after { display: none; }
  .pet-asleep .pet-mouth { width: 7px; height: 7px; margin-left: -3.5px; border-radius: 50%; border-top: 2.5px solid #3a2d4d; }
  .pet-asleep .pet-zz { display: block; animation: pt-float 2.4s ease-in-out infinite; }
  .pet-happy .pet { animation: pt-hop 1.6s ease-in-out infinite; }
  .pet-full .pet-eye { height: 8px; width: 11px; top: 21px; background: none; border: 3px solid #3a2d4d; border-bottom: none; border-radius: 10px 10px 0 0; animation: none; box-sizing: border-box; }
  .pet-full .pet-eye::after { display: none; }
  .pet-full .pet-mouth { width: 18px; margin-left: -9px; } .pet-full .pet-mouth::before, .pet-full .pet-mouth::after { width: 10px; height: 7px; }
  .pet-full .pet-hearts { display: block; animation: pt-float 2s ease-in-out infinite; }
  .pet-full .pet { animation: pt-hop 2.2s ease-in-out infinite; }
  .pet-stuffed .pet { width: 86px; margin-left: -43px; animation: pt-breathe 3.4s ease-in-out infinite; }
  .pet-stuffed .pet-belly { width: 44px; height: 24px; margin-left: -22px; }
  .pet-stuffed .pet-belly i { background: #f0524f; }
  .pet-stuffed .pet-eye { background: none; width: 11px; height: 11px; border: 2.5px dashed #3a2d4d; animation: pt-spin 2.5s linear infinite; box-sizing: border-box; }
  .pet-stuffed .pet-eye::after { display: none; }
  .pet-stuffed .pet-mouth { width: 14px; height: 3px; margin-left: -7px; border: none; border-radius: 3px; background: #3a2d4d; top: 37px; }

  @keyframes pt-breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.04, .95); } }
  @keyframes pt-hop { 0%, 60%, 100% { transform: translateY(0) scale(1, 1); } 30% { transform: translateY(-8px) scale(.97, 1.03); } 45% { transform: translateY(0) scale(1.06, .92); } }
  @keyframes pt-wobble { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
  @keyframes pt-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
  @keyframes pt-float { 0%, 100% { transform: translateY(0); opacity: .9; } 50% { transform: translateY(-5px); opacity: .5; } }
  @keyframes pt-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .pet, .pet-eye, .pet-zz, .pet-hearts, .pet-tail, .hub-bar > span { animation: none !important; }
  }

  /* Bottom nav = pil stiker tebal (kedua tema) */
  .bottom-nav, .bottom-nav.glass-card {
    background: #3a2d4d !important; border: 2.5px solid #1c1428 !important; border-radius: 24px !important;
    box-shadow: 0 5px 0 #1c1428 !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .bottom-nav a { color: #d9cdea; font-family: var(--fx-round); font-weight: 600; }
  .bottom-nav a:hover { color: #fff; }
  .bottom-nav a.active { background: #ff7fa8; color: #fff; border-radius: 16px; box-shadow: inset 0 0 0 2px #1c1428; }
`;

function addDaysKey(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// hidden input "date" buat semua form log - kosong kalau lagi lihat hari ini
const dateHiddenHtml = (dateKey, isToday) => (isToday ? "" : `<input type="hidden" name="date" value="${dateKey}">`);

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString("en-US");
const pct = (cur, tgt) => (tgt ? Math.min(100, Math.max(0, (cur / tgt) * 100)) : 0);

// isi salah satu field (weight ATAU calories), yang lain ikut ke-scale proporsional di server -
// makanya placeholder nampilin nilai sekarang, bukan value= (biar field kosong = "nggak diubah")
function itemRowHtml(logId, idx, item, dateHidden) {
  const uid = `${logId}-${idx}`;
  return `<details class="cal-item">
    <summary>
      <span class="cal-item-name">${escapeHtml(item.name)}</span>
      <span class="cal-item-meta">${item.weight_g != null ? `${item.weight_g} g · ` : ""}${fmt(item.calories)} kcal</span>
      <span class="cal-item-edit" aria-hidden="true">${svgIcon("edit", { size: 12 })}</span>
    </summary>
    <form class="cal-item-form" method="POST" action="/dashboard/calorie/item-edit">
      ${dateHidden}
      <input type="hidden" name="id" value="${logId}">
      <input type="hidden" name="item_index" value="${idx}">
      <label class="cal-field" for="weight-${uid}">
        <input type="number" step="1" min="0" inputmode="numeric" id="weight-${uid}" name="weight" placeholder="${item.weight_g ?? "Weight"}">
        <span class="cal-field-suffix">g</span>
      </label>
      <span class="cal-item-or">or</span>
      <label class="cal-field" for="calories-${uid}">
        <input type="number" step="1" min="0" inputmode="numeric" id="calories-${uid}" name="calories" placeholder="${item.calories ?? "Calories"}">
        <span class="cal-field-suffix">kcal</span>
      </label>
      <button type="submit" class="cal-btn">Save</button>
    </form>
    <p class="cal-item-hint">Change one; the other values scale proportionally.</p>
  </details>`;
}

// Proporsi kalori dari makro (protein/karbo 4 kcal/g, lemak 9 kcal/g) buat mini-bar per log
function macroMiniBarHtml(entry) {
  const p = (entry.protein || 0) * 4;
  const c = (entry.carbs || 0) * 4;
  const f = (entry.fat || 0) * 9;
  const sum = p + c + f;
  if (!sum) return "";
  const seg = (v, color) => (v ? `<span style="width:${((v / sum) * 100).toFixed(1)}%;background:var(${color})"></span>` : "");
  return `<div class="cal-mini">${seg(p, "--m-protein")}${seg(c, "--m-carbs")}${seg(f, "--m-fat")}</div>`;
}

function logEntryHtml(entry, expandedId, dateHidden) {
  const itemsHtml = entry.items.length
    ? entry.items.map((item, idx) => itemRowHtml(entry.id, idx, item, dateHidden)).join("")
    : `<div class="empty-state">No item breakdown available for this log.</div>`;

  return `<details class="cal-log" ${String(entry.id) === String(expandedId) ? "open" : ""}>
    <summary>
      <span class="cal-log-time">${entry.time}</span>
      <div style="min-width:0">
        <div class="cal-log-name">${escapeHtml(entry.foodName)}</div>
        ${macroMiniBarHtml(entry)}
      </div>
      <span class="cal-log-kcal">${fmt(entry.calories)} <small>kcal</small></span>
      <span class="cal-chev">${svgIcon("arrowRight", { size: 13 })}</span>
    </summary>
    <div class="cal-log-body">
      <div class="cal-items">${itemsHtml}</div>
      <div class="cal-subhead">${svgIconLabel("refresh", "Re-analyze with AI", { size: 13 })}</div>
      <form class="cal-reanalyze" method="POST" action="/dashboard/calorie/food-reanalyze" id="food-reanalyze-form-${entry.id}">
        <input type="hidden" name="id" value="${entry.id}">
        ${dateHidden}
        <div class="cal-log-row">
          <label class="cal-field cal-field-grow">
            <span class="cal-field-ico">${svgIcon("sparkle", { size: 14 })}</span>
            <input type="text" name="description" placeholder="e.g. 150g rice, 2 fried eggs" value="${escapeHtml(entry.foodName)}" required>
          </label>
          <button type="submit" class="cal-btn" id="food-reanalyze-submit-${entry.id}">Re-analyze</button>
        </div>
        <div class="upload-progress" id="food-reanalyze-progress-${entry.id}" hidden>
          <div class="upload-progress-bar"></div>
        </div>
      </form>
      <div class="cal-entry-actions">
        <form class="cal-time-form" method="POST" action="/dashboard/calorie/log-time">
          <input type="hidden" name="id" value="${entry.id}">
          ${dateHidden}
          <label class="cal-field cal-field-time">
            <span class="cal-field-ico">${svgIcon("clock", { size: 14 })}</span>
            <input type="time" name="time" value="${entry.time}" data-orig="${entry.time}" required aria-label="Log time">
          </label>
          <button type="submit" class="cal-btn cal-time-save">Save</button>
        </form>
        <form method="POST" action="/dashboard/calorie/relog">
          <input type="hidden" name="id" value="${entry.id}">
          ${dateHidden}
          <button type="submit" class="cal-again-btn">${svgIconLabel("plus", "Log again", { size: 13 })}</button>
        </form>
        <form class="delete-form" method="POST" action="/dashboard/calorie/food-delete">
          <input type="hidden" name="id" value="${entry.id}">
          ${dateHidden}
          <button type="submit" class="cal-delete-btn">${svgIconLabel("trash", "Delete log", { size: 13 })}</button>
        </form>
      </div>
    </div>
  </details>`;
}

function macroRowHtml(name, color, current, target) {
  const cur = Math.round((Number(current) || 0) * 10) / 10;
  const over = target && cur > target;
  return `<div class="cal-macro" style="--m:var(${color})">
    <div class="cal-macro-head">
      <span class="cal-macro-name">${name}</span>
      <span class="cal-macro-val"><b>${cur}</b>${target ? ` / ${target}` : ""} g</span>
    </div>
    <div class="hub-bar ${over ? "is-over" : ""}"><span style="width:${target ? pct(cur, target).toFixed(1) : 0}%"></span></div>
  </div>`;
}

// Mood pet di kartu hero dari % target harian (tema Monster Tamer)
function petMood(total, target, isToday) {
  if (!total) return { key: "asleep", label: "Sleepy", say: isToday ? "Zzz... wake me up with a snack!" : "Nothing logged this day.", belly: 0 };
  if (target == null) return { key: "happy", label: "Happy", say: "Set a target so I know how much to eat!", belly: 50 };
  const p = (total / target) * 100;
  const belly = Math.min(100, p);
  if (p > 105) return { key: "stuffed", label: "Stuffed", say: "Ugh... too much... no more please.", belly };
  if (p >= 85) return { key: "full", label: "Content", say: "So full and cozy. Perfect day!", belly };
  if (p >= 50) return { key: "happy", label: "Happy", say: "Yum! I could eat a little more.", belly };
  return { key: "hungry", label: "Hungry", say: "My tummy is rumbling... more food?", belly };
}

function petStageHtml(mood, mealCount) {
  return `<div class="pet-stage pet-${mood.key}" style="--belly:${mood.belly.toFixed(0)}%">
      <div class="pet-wrap" aria-hidden="true">
        <div class="pet-shadow"></div>
        <span class="pet-tail"></span>
        <div class="pet">
          <span class="pet-ear l"></span><span class="pet-ear r"></span>
          <span class="pet-eye l"></span><span class="pet-eye r"></span>
          <span class="pet-cheek l"></span><span class="pet-cheek r"></span>
          <span class="pet-nose"></span><span class="pet-mouth"></span>
          <span class="pet-whisk l"></span><span class="pet-whisk r"></span>
          <span class="pet-belly"><i></i></span>
        </div>
        <span class="pet-zz">z Z</span><span class="pet-hearts">♥ ♥</span>
      </div>
      <div class="pet-info">
        <div class="pet-name"><b>Meo</b><span class="pet-lv">Fed ×${mealCount}</span></div>
        <span class="pet-mood">${mood.label}</span>
        <div class="pet-bubble">${mood.say}</div>
      </div>
    </div>`;
}

function heroCardHtml({ target, total, macroTargets, todayMacros, mealCount, weekAvg, latestWeight, isToday, dateLabel }) {
  const remaining = target != null ? target - total : null;
  const over = remaining != null && remaining < 0;
  const leftHtml =
    remaining != null
      ? `<div class="cal-left-value ${over ? "is-over" : ""}">${fmt(Math.abs(remaining))}<small> kcal ${over ? "over" : ""}</small></div>`
      : `<div class="cal-left-value" style="font-size:13px;">No target</div>`;
  const barBlock =
    target != null
      ? `<div class="hub-bar ${over ? "is-over" : ""}"><span style="width:${pct(total, target).toFixed(1)}%"></span></div>
         <div class="hub-bar-meta">
           <span>${Math.round(pct(total, target))}% of daily target</span>
           <span class="tnum">${fmt(total)} / ${fmt(target)} kcal</span>
         </div>`
      : `<div class="hub-bar-meta" style="margin-top:10px;"><span>Set a daily target to see what's left.</span></div>`;

  return `<div class="card glass-card hub-card cal-hero" style="--fa:var(--c-cal)">
    ${petStageHtml(petMood(total, target, isToday), mealCount)}
    <div class="cal-hero-top">
      <div>
        <div class="cal-hero-label"><span class="hub-ico">${svgIcon("flame", { size: 15 })}</span>${isToday ? "Eaten today" : `Eaten · ${escapeHtml(dateLabel)}`}</div>
        <div class="cal-hero-value">${fmt(total)}<small> kcal</small></div>
        <div class="cal-hero-sub">${mealCount} meal${mealCount === 1 ? "" : "s"} logged</div>
      </div>
      <div class="cal-left">
        <div class="cal-left-label">${over ? "Over target" : isToday ? "Left today" : "Left"}
          <button type="button" class="icon-btn" id="open-targets-dialog" aria-label="Edit targets">${svgIcon("edit", { size: 13 })}</button>
        </div>
        ${leftHtml}
      </div>
    </div>
    ${barBlock}
    <div class="cal-macros">
      ${macroRowHtml("Protein", "--m-protein", todayMacros.protein_g, macroTargets.protein_target_g)}
      ${macroRowHtml("Carbs", "--m-carbs", todayMacros.carbs_g, macroTargets.carbs_target_g)}
      ${macroRowHtml("Fat", "--m-fat", todayMacros.fat_g, macroTargets.fat_target_g)}
      ${macroRowHtml("Sugar", "--m-sugar", todayMacros.sugar_g, macroTargets.sugar_target_g)}
    </div>
    <div class="cal-stats">
      <div class="cal-stat"><b>${weekAvg != null ? fmt(weekAvg) : "–"}</b><span>7-day avg kcal</span></div>
      <div class="cal-stat"><b>${target != null ? fmt(target) : "–"}</b><span>daily target</span></div>
      <div class="cal-stat"><b>${latestWeight != null ? `${latestWeight} kg` : "–"}</b><span>weight</span></div>
    </div>
  </div>`;
}

function logFoodCardHtml(dateHidden) {
  return `<div class="card glass-card">
    <div class="segmented-tabs log-food-tabs">
      <button type="button" class="segmented-tab active" data-tab-target="manual">Manual</button>
      <button type="button" class="segmented-tab" data-tab-target="text">AI</button>
      <button type="button" class="segmented-tab" data-tab-target="photo">Photo</button>
    </div>

    <div class="tab-panel" data-tab-panel="text" hidden>
      <form method="POST" action="/dashboard/calorie/food-text" id="food-text-form">
        ${dateHidden}
        <div class="cal-log-row">
          <input type="text" name="description" placeholder="e.g. fried rice 1 serving + iced tea" required>
          <button type="submit" id="food-text-submit">Log</button>
        </div>
        <div class="upload-progress" id="food-text-progress" hidden>
          <div class="upload-progress-bar"></div>
        </div>
      </form>
      <p class="cal-hint">Describe what you ate and Gemini estimates calories & macros.</p>
    </div>

    <div class="tab-panel" data-tab-panel="photo" hidden>
      <form method="POST" action="/dashboard/calorie/food-photo" enctype="multipart/form-data" id="food-photo-form">
        ${dateHidden}
        <input type="file" name="photo" accept="image/*" required>
        <button type="submit" id="food-photo-submit">${svgIconLabel("camera", "Analyze photo", { size: 14 })}</button>
        <div class="upload-progress" id="food-photo-progress" hidden>
          <div class="upload-progress-bar"></div>
        </div>
      </form>
    </div>

    <div class="tab-panel" data-tab-panel="manual">
      <form method="POST" action="/dashboard/calorie/food-paste">
        ${dateHidden}
        <textarea name="table" rows="3" class="cal-food-textarea" required
          placeholder="Paste your food table here&#10;Makanan    Kalori    Protein&#10;Nasi putih 135 g    176 kcal    3,6 g"></textarea>
        <button type="submit">${svgIconLabel("clipboard", "Save pasted table", { size: 14 })}</button>
      </form>
      <p class="cal-hint" style="margin-bottom:12px;">Numbers are saved exactly as written (no AI). The Total row is skipped and columns are read from the header.</p>
      <details class="inline-toggle cal-manual-toggle">
        <summary>${svgIconLabel("edit", "Or fill in a single item", { size: 13 })}</summary>
      <form method="POST" action="/dashboard/calorie/food-manual" style="margin-top:10px;">
        ${dateHidden}
        <input type="text" name="food_name" placeholder="Food name" required>
        <div class="manual-food-grid">
          <input type="number" min="0" step="1" inputmode="numeric" name="calories" placeholder="Calories (kcal)" required>
          <input type="number" min="0" step="0.1" inputmode="decimal" name="weight" placeholder="Weight g (optional)">
          <input type="number" min="0" step="0.1" inputmode="decimal" name="protein" placeholder="Protein g" required>
          <input type="number" min="0" step="0.1" inputmode="decimal" name="carbs" placeholder="Carbs g (optional)">
          <input type="number" min="0" step="0.1" inputmode="decimal" name="fat" placeholder="Fat g (optional)">
          <input type="number" min="0" step="0.1" inputmode="decimal" name="sugar" placeholder="Sugar g (optional)">
        </div>
        <button type="submit">Save</button>
      </form>
      </details>
    </div>
  </div>`;
}

function weekCardHtml(weekChartData, weekTotals, target) {
  if (!weekChartData?.length) {
    return `<div class="card glass-card"><div class="empty-state">No logs in the last 7 days yet.</div></div>`;
  }
  const avg = Math.round(weekTotals.reduce((a, b) => a + b, 0) / weekTotals.length);
  const onTarget = target != null ? weekTotals.filter((t) => t <= target).length : null;
  return `<div class="card glass-card hub-card cal-chart" style="--fa:var(--c-cal)">
    <div class="cal-card-head">
      <b>${fmt(avg)}<small> kcal/day avg</small></b>
      <span>${onTarget != null ? `${onTarget}/${weekTotals.length} days within target` : `${weekTotals.length} days logged`}</span>
    </div>
    ${stackedBarChartSvg(weekChartData, MACRO_SERIES, { formatValue: fmt })}
    ${chartLegendHtml(MACRO_SERIES, { center: true })}
  </div>`;
}

// Sparkline berat badan - points terbaru duluan, digambar kiri (lama) ke kanan (baru)
function weightSparkSvg(points) {
  const series = [...points].reverse();
  if (series.length < 2) return "";
  const w = 300, h = 64, pad = 6;
  const vals = series.map((p) => p.kg);
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const xy = series.map((p, i) => [
    (i / (series.length - 1)) * w,
    pad + (1 - (p.kg - min) / range) * (h - pad * 2),
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = xy[xy.length - 1];
  return `<svg class="wt-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Weight trend">
    <defs><linearGradient id="wt-fill" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" style="stop-color:var(--fa);stop-opacity:.28"/><stop offset="1" style="stop-color:var(--fa);stop-opacity:0"/>
    </linearGradient></defs>
    <path d="${line} L${w},${h} L0,${h} Z" style="fill:url(#wt-fill)"/>
    <path d="${line}" style="fill:none;stroke:var(--fa);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke"/>
    <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.5" style="fill:var(--fa)"/>
  </svg>
  <div class="wt-spark-meta"><span>${escapeHtml(series[0].label)}</span><span>${escapeHtml(series[series.length - 1].label)}</span></div>`;
}

function weightCardHtml(points) {
  const latest = points[0];
  const oldest = points[points.length - 1];
  const delta = latest && oldest && points.length > 1 ? Math.round((latest.kg - oldest.kg) * 10) / 10 : null;
  const deltaHtml =
    delta != null
      ? `<span class="wt-delta">${delta > 0 ? "▲" : delta < 0 ? "▼" : "•"} ${Math.abs(delta)} kg</span>`
      : "";
  const history = points.length
    ? `<details class="inline-toggle wt-history">
        <summary>${svgIconLabel("calendar", "History", { size: 13 })}</summary>
        <div>${points
          .map((p) => `<div class="wt-history-row"><span>${escapeHtml(p.label)}</span><span>${p.kg} kg</span></div>`)
          .join("")}</div>
      </details>`
    : "";

  return `<div class="card glass-card hub-card" style="--fa:var(--c-grind)">
    <div class="wt-top">
      <div>
        <div class="cal-hero-label"><span class="hub-ico">${svgIcon("scale", { size: 15 })}</span>${latest ? `Latest · ${escapeHtml(latest.label)}` : "No weight logged yet"}</div>
        ${latest ? `<div class="wt-now">${latest.kg}<small> kg</small></div>` : ""}
      </div>
      ${deltaHtml}
    </div>
    ${weightSparkSvg(points)}
    <form method="POST" action="/dashboard/calorie/weight" class="weight-input-row">
      <div class="weight-input-wrap">
        <input type="number" step="0.1" inputmode="decimal" name="weight" placeholder="${latest ? latest.kg : "60.0"}" required>
        <span class="weight-input-suffix">kg</span>
      </div>
      <button type="submit" class="weight-save-btn">Save</button>
    </form>
    ${history}
  </div>`;
}

function targetsDialogHtml(target, macroTargets) {
  return `<dialog id="calorie-targets-dialog" class="modal-dialog glass-card">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3>${svgIconLabel("target", "Edit Targets", { size: 17 })}</h3>
        <button type="button" class="modal-close-btn" aria-label="Close" onclick="document.getElementById('calorie-targets-dialog').close()">${svgIcon("close", { size: 16 })}</button>
      </div>
      <form method="POST" action="/dashboard/calorie/target">
        <label for="daily-target-input">Daily calorie target (kcal)</label>
        <input type="number" id="daily-target-input" name="target" placeholder="e.g. 2000" value="${target ?? ""}" required>
        <button type="submit">Save calorie target</button>
      </form>
      <form method="POST" action="/dashboard/calorie/target-macro">
        <label>Macro targets (g)</label>
        <div class="macro-target-grid">
          <input type="number" step="0.1" name="protein" placeholder="Protein" value="${macroTargets.protein_target_g ?? ""}" required>
          <input type="number" step="0.1" name="carbs" placeholder="Carbs" value="${macroTargets.carbs_target_g ?? ""}" required>
          <input type="number" step="0.1" name="fat" placeholder="Fat" value="${macroTargets.fat_target_g ?? ""}" required>
          <input type="number" step="0.1" name="sugar" placeholder="Sugar (optional)" value="${macroTargets.sugar_target_g ?? ""}">
        </div>
        <button type="submit">Save macro targets</button>
      </form>
    </div>
  </dialog>`;
}

function pageScript() {
  return `<script>
    (function () {
      var tabs = document.querySelectorAll(".log-food-tabs .segmented-tab[data-tab-target]");
      var panels = document.querySelectorAll(".tab-panel[data-tab-panel]");
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          tabs.forEach(function (t) { t.classList.remove("active"); });
          tab.classList.add("active");
          var key = tab.dataset.tabTarget;
          panels.forEach(function (p) { p.hidden = p.dataset.tabPanel !== key; });
        });
      });

      // textarea paste tabel (tab Manual): tinggi ikut isi
      var ta = document.querySelector(".cal-food-textarea");
      if (ta) {
        var grow = function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight + 2, 320) + "px"; };
        ta.addEventListener("input", grow);
      }

      // tombol Save jam baru muncul kalau jamnya diubah
      document.querySelectorAll(".cal-time-form").forEach(function (form) {
        var input = form.querySelector("input[type=time]");
        var sync = function () { form.classList.toggle("is-dirty", input.value && input.value !== input.dataset.orig); };
        input.addEventListener("input", sync);
        input.addEventListener("change", sync);
      });

      var openBtn = document.getElementById("open-targets-dialog");
      var dialog = document.getElementById("calorie-targets-dialog");
      if (openBtn && dialog) openBtn.addEventListener("click", function () { dialog.showModal(); });
      if (dialog) dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    })();
  </script>`;
}

export function renderCalorieDashboard({
  target,
  total,
  macroTargets,
  todayMacros,
  todayLogEntries,
  expandedId,
  weekTotals = [],
  weekChartData,
  weightPoints = [],
  dateKey,
  todayKey,
  dateLabel = "",
  flash,
}) {
  const isToday = !dateKey || dateKey === todayKey;
  const dateHidden = dateHiddenHtml(dateKey, isToday);
  const prevKey = dateKey ? addDaysKey(dateKey, -1) : null;
  const nextKey = dateKey && !isToday ? addDaysKey(dateKey, 1) : null;
  const dayUrl = (k) => (k === todayKey ? "/dashboard/calorie" : `/dashboard/calorie?date=${k}`);
  const dateBar = dateKey
    ? `<div class="cal-datebar">
        <a class="cal-date-btn" href="${dayUrl(prevKey)}" aria-label="Previous day"><span class="cal-date-flip">${svgIcon("arrowRight", { size: 15 })}</span></a>
        <div class="cal-date-main">
          <span class="cal-date-title">${isToday ? "Today" : escapeHtml(dateLabel)}</span>
          ${isToday ? "" : `<a class="cal-today-link" href="/dashboard/calorie">Back to today</a>`}
          <input type="date" class="cal-date-input" value="${dateKey}" max="${todayKey}" aria-label="Pick a date"
            onchange="if (this.value) location.href = this.value === '${todayKey}' ? '/dashboard/calorie' : '/dashboard/calorie?date=' + this.value">
        </div>
        <a class="cal-date-btn ${nextKey ? "" : "is-disabled"}" href="${nextKey ? dayUrl(nextKey) : "#"}" aria-label="Next day">${svgIcon("arrowRight", { size: 15 })}</a>
      </div>
      ${isToday ? "" : `<div class="cal-past-note">You're viewing ${escapeHtml(dateLabel)}. Anything you log here is saved to that day.</div>`}`
    : "";

  const weekAvg = weekTotals.length ? Math.round(weekTotals.reduce((a, b) => a + b, 0) / weekTotals.length) : null;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Calorie Tracker</title>
${faviconLink("calorie")}
<style>${DASHBOARD_CSS}</style>
<style>${CALORIE_PAGE_CSS}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;500;600;700&display=swap">
<style>${CALORIE_PET_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("flame", { size: 20 })}</span>`,
      title: "Calorie",
    })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

    ${dateBar}

    <div class="cal-layout">
      <div class="cal-col">
        ${heroCardHtml({
          target,
          total,
          macroTargets,
          todayMacros,
          mealCount: todayLogEntries.length,
          weekAvg,
          latestWeight: weightPoints[0]?.kg ?? null,
          isToday,
          dateLabel,
        })}

        <h2>${svgIconLabel("plus", "Log Food")}</h2>
        ${logFoodCardHtml(dateHidden)}

        <h2>${svgIconLabel("receipt", isToday ? "Today's Log" : `Log · ${escapeHtml(dateLabel)}`)}</h2>
        ${
          todayLogEntries.length
            ? `<div class="cal-group-head"><span>${todayLogEntries.length} meal${todayLogEntries.length === 1 ? "" : "s"}</span><span>${fmt(total)} kcal</span></div>
               <div class="cal-group-card">${todayLogEntries.map((entry) => logEntryHtml(entry, expandedId, dateHidden)).join("")}</div>`
            : `<div class="card glass-card"><div class="empty-state">${isToday ? "No logs yet today." : "Nothing logged on this day."}</div></div>`
        }
      </div>

      <div class="cal-col">
        <h2>${svgIconLabel("barChart", isToday ? "Last 7 Days" : `7 Days to ${escapeHtml(dateLabel)}`)}</h2>
        ${weekCardHtml(weekChartData, weekTotals, target)}

        <h2>${svgIconLabel("scale", "Weight")}</h2>
        ${weightCardHtml(weightPoints)}
      </div>
    </div>
  </div>
  ${bottomNavHtml("/dashboard/calorie")}
  ${targetsDialogHtml(target, macroTargets)}
  ${progressFormScript([
    { formId: "food-text-form", submitId: "food-text-submit", progressId: "food-text-progress", loadingLabel: "Analyzing..." },
    { formId: "food-photo-form", submitId: "food-photo-submit", progressId: "food-photo-progress", loadingLabel: "Analyzing..." },
    ...todayLogEntries.map((entry) => ({
      formId: `food-reanalyze-form-${entry.id}`,
      submitId: `food-reanalyze-submit-${entry.id}`,
      progressId: `food-reanalyze-progress-${entry.id}`,
      loadingLabel: "Re-analyzing...",
    })),
  ])}
  ${pageScript()}
</body>
</html>`;
}
