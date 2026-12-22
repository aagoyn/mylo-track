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

// Tema "Trading Card Game" - cuma kulit, skeleton tetap. Tiap panel = kartu dengan frame ganda,
// kartu hero = kartu holo (border foil), stat = kotak ATK/DEF, macro = elemen bergem warna.
// Light = kartu krem di atas meja linen. Dark = kartu foil plum di atas karpet card-back.
// Di-load cuma di /dashboard/calorie.
const CALORIE_TCG_CSS = `
  :root {
    --tc-bg: #ebe2cf; --tc-card: #fbf6ea; --tc-card-2: #f3ead7;
    --tc-ink: #2b2130; --tc-dim: #76695e; --tc-line: #dccdb0; --tc-track: #e7dbc3;
    --tc-frame: #7a2e3a; --tc-gold: #b0802a; --tc-gold-2: #d4a443; --tc-on: #fff8ea;
    --tc-green: #3f7d4e; --tc-red: #b3352f; --tc-pat: rgba(122, 46, 58, .06);
    --tc-shadow: 0 2px 0 rgba(122, 46, 58, .10), 0 10px 22px rgba(70, 45, 30, .12);
    --tc-holo: linear-gradient(135deg, #d4a443, #e98a9a 25%, #8fb8e8 50%, #9ed6a8 75%, #d4a443);
    --fx-serif: "Alegreya", Georgia, serif;
    --fx-sc: "Alegreya SC", "Alegreya", Georgia, serif;
    --fx-body: "Alegreya Sans", system-ui, sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --tc-bg: #17131f; --tc-card: #221c2d; --tc-card-2: #2b2438;
      --tc-ink: #efe6f5; --tc-dim: #a89cb6; --tc-line: #3b3149; --tc-track: #342b43;
      --tc-frame: #c25a6d; --tc-gold: #e2b65a; --tc-gold-2: #f3cd78; --tc-on: #1b1524;
      --tc-green: #74c98b; --tc-red: #ef6b5e; --tc-pat: rgba(226, 182, 90, .045);
      --tc-shadow: 0 2px 0 rgba(0, 0, 0, .25), 0 12px 26px rgba(0, 0, 0, .35);
      --tc-holo: linear-gradient(135deg, #e2b65a, #f08aa6 25%, #7fb2f0 50%, #8fe0b0 75%, #e2b65a);
    }
  }
  :root[data-theme="dark"] {
    --tc-bg: #17131f; --tc-card: #221c2d; --tc-card-2: #2b2438;
    --tc-ink: #efe6f5; --tc-dim: #a89cb6; --tc-line: #3b3149; --tc-track: #342b43;
    --tc-frame: #c25a6d; --tc-gold: #e2b65a; --tc-gold-2: #f3cd78; --tc-on: #1b1524;
    --tc-green: #74c98b; --tc-red: #ef6b5e; --tc-pat: rgba(226, 182, 90, .045);
    --tc-shadow: 0 2px 0 rgba(0, 0, 0, .25), 0 12px 26px rgba(0, 0, 0, .35);
    --tc-holo: linear-gradient(135deg, #e2b65a, #f08aa6 25%, #7fb2f0 50%, #8fe0b0 75%, #e2b65a);
  }
  /* Di-scope ke body biar menang dari blok dark DASHBOARD_CSS */
  body {
    --bg: var(--tc-bg); --surface: var(--tc-card); --surface-hover: var(--tc-card-2);
    --text: var(--tc-ink); --text-muted: var(--tc-dim); --text-dim: var(--tc-dim);
    --border: var(--tc-line); --border-hover: var(--tc-gold);
    --accent: var(--tc-frame); --accent-hover: var(--tc-gold); --c-cal: var(--tc-frame);
    --success: var(--tc-green); --warning: var(--tc-gold); --danger: var(--tc-red);
    --hub-track: var(--tc-track); --hub-tint: 14%; --hub-glow: 0;
    --glass-bg: var(--tc-card); --glass-border: var(--tc-line);
    --glass-list-bg: var(--tc-card); --glass-list-border: var(--tc-line);
    --glass-shadow: var(--tc-shadow);
    --fab-gradient: var(--tc-frame);
    /* motif belakang kartu: anyaman diamond tipis */
    --gradient-mesh:
      repeating-linear-gradient(45deg, var(--tc-pat) 0 1px, transparent 1px 22px),
      repeating-linear-gradient(-45deg, var(--tc-pat) 0 1px, transparent 1px 22px);
    font-family: var(--fx-body);
  }

  /* Header */
  header h1 { font-family: var(--fx-serif); font-weight: 800; font-size: 26px; letter-spacing: .01em; }
  .header-icon-badge {
    border-radius: 50% !important; background: var(--tc-frame); color: var(--tc-on);
    box-shadow: 0 0 0 2px var(--tc-gold), 0 0 0 4px var(--tc-card);
  }
  h2 { font-family: var(--fx-sc); font-weight: 700; font-size: 17px; letter-spacing: .03em; text-transform: none; color: var(--tc-ink); }
  h2 .svg-icon { color: var(--tc-gold); }

  /* Toggle tema = koin flip: SUN / MOON */
  .theme-toggle-track {
    width: 76px; height: 30px; border-radius: 999px; box-sizing: border-box; flex-shrink: 0;
    background: var(--tc-card); border: 2px solid var(--tc-gold);
  }
  .theme-toggle-track::before {
    content: "Sun"; position: absolute; right: 11px; top: 50%; transform: translateY(-50%);
    font: 700 12px/1 var(--fx-sc); letter-spacing: .04em; color: var(--tc-dim); white-space: nowrap;
  }
  .theme-toggle-thumb {
    top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; font-size: 0;
    background: radial-gradient(circle at 35% 35%, var(--tc-gold-2), var(--tc-gold));
    box-shadow: 0 1px 2px rgba(0, 0, 0, .25);
  }
  :root[data-theme="dark"] .theme-toggle-track { background: var(--tc-card); }
  :root[data-theme="dark"] .theme-toggle-track::before { content: "Moon"; left: 9px; right: auto; color: var(--tc-gold); }
  :root[data-theme="dark"] .theme-toggle-thumb { transform: translateX(46px); background: radial-gradient(circle at 35% 35%, #f3e9ff, #b9a6d6); }

  /* Kartu = frame ganda: garis frame luar + garis emas di dalam */
  .glass-card, .card, .cal-group-card {
    border-radius: 14px !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .glass-card:not(.bottom-nav), .card:not(.bottom-nav) {
    background: var(--tc-card) !important; border: 2px solid var(--tc-frame) !important;
    box-shadow: inset 0 0 0 4px var(--tc-card), inset 0 0 0 5px var(--tc-gold), var(--tc-shadow);
  }
  /* Kartu hero = kartu holo: border foil pelangi */
  .cal-hero.glass-card {
    border: 3px solid transparent !important;
    background: linear-gradient(var(--tc-card), var(--tc-card)) padding-box, var(--tc-holo) border-box !important;
    box-shadow: inset 0 0 0 4px var(--tc-card), inset 0 0 0 5px color-mix(in srgb, var(--tc-gold) 70%, transparent), var(--tc-shadow);
  }
  .hub-card::before, .hub-card::after { display: none; }

  /* Angka = angka stat kartu */
  .cal-hero-value, .cal-left-value, .wt-now, .cal-card-head b, .cal-stat b {
    font-family: var(--fx-serif); font-weight: 800; letter-spacing: 0;
  }
  .cal-hero-label, .cal-left-label { font-family: var(--fx-sc); font-weight: 700; letter-spacing: .03em; }
  .cal-hero-value { color: var(--tc-ink); }
  .hub-ico { border-radius: 50%; background: var(--tc-frame) !important; color: var(--tc-on) !important; }

  /* Bar = bar HP bulat dengan kilau */
  .hub-bar { height: 12px; border-radius: 999px; background: var(--tc-track); box-shadow: inset 0 1px 2px rgba(0, 0, 0, .15); }
  .hub-bar > span {
    border-radius: 999px;
    background: linear-gradient(180deg, rgba(255, 255, 255, .35), transparent 55%), var(--fa);
  }
  .cal-macro .hub-bar { height: 9px; }
  .cal-macro .hub-bar > span { background: linear-gradient(180deg, rgba(255, 255, 255, .35), transparent 55%), var(--m); }
  /* Macro = elemen: gem bulat warna di depan nama */
  .cal-macro-name { font-family: var(--fx-sc); font-weight: 700; display: inline-flex; align-items: center; gap: 6px; }
  .cal-macro-name::before {
    content: ""; width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
    background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, .7), var(--m) 55%);
    box-shadow: 0 0 0 1.5px var(--tc-gold);
  }
  /* Stat = kotak ATK / DEF */
  .cal-stat {
    background: var(--tc-card-2); border: 1.5px solid var(--tc-gold); border-radius: 10px; text-align: center;
  }
  .cal-stat span { font-family: var(--fx-sc); }

  /* Tombol = tombol frame merah dengan list emas */
  .glass-card form button:not(.btn-secondary):not(.freq-chip):not(.cal-again-btn):not(.cal-delete-btn), .cal-btn, .btn-primary {
    background: var(--tc-frame) !important; color: var(--tc-on); border-radius: 10px !important; border: none;
    font-family: var(--fx-sc); font-weight: 700; letter-spacing: .04em;
    box-shadow: inset 0 0 0 2px var(--tc-frame), inset 0 0 0 3px var(--tc-gold-2), 0 2px 0 rgba(0, 0, 0, .2);
  }
  .glass-card form button:not(.btn-secondary):not(.freq-chip):not(.cal-again-btn):not(.cal-delete-btn):hover, .cal-btn:hover { filter: brightness(1.08); }
  .glass-card form button:not(.btn-secondary):disabled, .cal-btn:disabled { background: var(--tc-track) !important; color: var(--tc-dim); box-shadow: none; }
  .freq-chip, .cal-again-btn { background: var(--tc-card-2); border-color: var(--tc-line); border-radius: 999px; }
  .freq-chip:hover, .cal-again-btn:hover { border-color: var(--tc-gold); color: var(--tc-ink); }

  /* Input */
  .glass-card form input[type="text"], .glass-card form input[type="number"], .glass-card form input[type="date"],
  .cal-food-textarea, .cal-field, .cal-date-input, .cal-date-btn {
    background: var(--tc-card-2); border-color: var(--tc-line); border-radius: 10px;
  }
  .cal-date-title { font-family: var(--fx-serif); font-weight: 800; font-size: 19px; }

  /* Segmented tabs */
  .segmented-tabs { background: var(--tc-card-2); border: 1.5px solid var(--tc-gold); border-radius: 999px; padding: 3px; }
  .segmented-tab { border-radius: 999px; font-family: var(--fx-sc); font-weight: 700; letter-spacing: .03em; }
  .segmented-tab.active { background: var(--tc-frame); color: var(--tc-on); }

  /* Log harian = kartu per meal, strip emas di atas */
  .cal-group-head { font-family: var(--fx-sc); font-weight: 700; color: var(--tc-frame); letter-spacing: .04em; }
  .cal-group-card {
    background: var(--tc-card); border: 2px solid var(--tc-frame); border-top: 5px solid var(--tc-gold);
    box-shadow: inset 0 0 0 3px var(--tc-card), inset 0 0 0 4px color-mix(in srgb, var(--tc-gold) 60%, transparent), var(--tc-shadow);
  }
  .cal-log + .cal-log { border-top: 1px solid var(--tc-line); }
  .cal-log-time { font-family: var(--fx-sc); font-weight: 700; color: var(--tc-gold); }
  .cal-log-kcal { font-family: var(--fx-serif); font-weight: 800; }
  .cal-mini { height: 5px; border-radius: 999px; background: var(--tc-track); }
  .cal-log-body { background: color-mix(in srgb, var(--tc-card-2) 70%, transparent); }
  .cal-past-note { border-radius: 10px; }

  .wt-delta { font-family: var(--fx-serif); font-weight: 700; }
  .flash { border-radius: 10px; }

  /* ===== Elemen khas TCG ===== */
  /* Meja kartu: spotlight di tengah atas */
  body {
    --gradient-mesh:
      radial-gradient(ellipse 80% 45% at 50% 0%, color-mix(in srgb, var(--tc-gold) 16%, transparent), transparent 70%),
      repeating-linear-gradient(45deg, var(--tc-pat) 0 1px, transparent 1px 22px),
      repeating-linear-gradient(-45deg, var(--tc-pat) 0 1px, transparent 1px 22px);
  }
  /* Judul section = pita banner nama kartu */
  h2 {
    display: inline-flex; align-items: center; gap: 6px; width: fit-content;
    padding: 5px 20px 5px 16px; color: #fff8ea !important;
    background: linear-gradient(180deg, color-mix(in srgb, var(--tc-frame) 82%, #fff), var(--tc-frame));
    border-top: 1.5px solid var(--tc-gold-2); border-bottom: 1.5px solid var(--tc-gold-2);
    clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 50%, 100% 100%, 0 100%, 8px 50%);
    text-shadow: 0 1px 0 rgba(0, 0, 0, .3);
  }
  h2 .svg-icon { color: var(--tc-gold-2) !important; }

  /* Name bar kartu hero + rarity */
  .tc-namebar {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    margin: -4px -4px 12px; padding: 6px 12px; border-radius: 8px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--tc-frame) 80%, #fff), var(--tc-frame));
    border: 1.5px solid var(--tc-gold-2); color: #fff8ea; position: relative; z-index: 1;
  }
  .tc-namebar b { font: 800 16px/1.1 var(--fx-serif); letter-spacing: .01em; text-shadow: 0 1px 0 rgba(0, 0, 0, .3); }
  .tc-rarity {
    font: 700 11.5px/1 var(--fx-sc); letter-spacing: .04em; white-space: nowrap;
    padding: 4px 9px; border-radius: 999px; background: rgba(0, 0, 0, .25); color: #f3cd78;
  }
  .tc-r-rare .tc-rarity { background: linear-gradient(90deg, #f3cd78, #fff1c2, #f3cd78); color: #4a2a10; box-shadow: 0 0 10px rgba(243, 205, 120, .6); }
  .tc-r-cursed .tc-rarity { background: #2a0f14; color: #ff8a7a; box-shadow: 0 0 10px rgba(239, 107, 94, .5); }
  .tc-r-blank .tc-rarity { color: rgba(255, 248, 234, .7); }
  .tc-r-cursed.cal-hero.glass-card { background: linear-gradient(var(--tc-card), var(--tc-card)) padding-box, linear-gradient(135deg, #5b1520, #ef6b5e, #2a0f14, #ef6b5e) border-box !important; }

  /* Type line + flavor text di kaki kartu */
  .tc-typeline {
    margin-top: 12px; padding-top: 9px; border-top: 1.5px solid color-mix(in srgb, var(--tc-gold) 55%, transparent);
    display: flex; flex-direction: column; gap: 3px; position: relative; z-index: 1;
  }
  .tc-typeline span { font: 700 12px/1.2 var(--fx-sc); color: var(--tc-frame); letter-spacing: .04em; }
  .tc-typeline i { font: italic 500 13px/1.35 var(--fx-serif); color: var(--tc-dim); }

  /* Kilau holo bergerak di kartu hero */
  .cal-hero { isolation: isolate; }
  .cal-hero > * { position: relative; z-index: 1; }
  .cal-hero.hub-card::after {
    display: block; content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
    background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, .22) 45%, rgba(180, 220, 255, .18) 50%, rgba(255, 190, 220, .16) 55%, transparent 65%);
    background-size: 250% 100%; mix-blend-mode: soft-light;
    animation: tc-holo 5s ease-in-out infinite;
  }
  .tc-r-rare.cal-hero.hub-card::after { mix-blend-mode: overlay; animation-duration: 3.2s; }
  @keyframes tc-holo { 0% { background-position: 130% 0; } 60%, 100% { background-position: -30% 0; } }

  /* Stat = kotak stat dengan gem ikon di atas */
  .cal-stat { position: relative; padding-top: 16px; overflow: visible; }
  .cal-stat::before {
    position: absolute; top: -10px; left: 50%; transform: translateX(-50%);
    width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center;
    font: 700 11px/1 var(--fx-serif); color: #fff8ea;
    background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--tc-frame) 55%, #fff), var(--tc-frame) 65%);
    box-shadow: 0 0 0 1.5px var(--tc-gold-2), 0 2px 4px rgba(0, 0, 0, .25);
  }
  .cal-stats { margin-top: 18px; }
  .cal-stat:nth-child(1)::before { content: "⚔"; }
  .cal-stat:nth-child(2)::before { content: "◎"; }
  .cal-stat:nth-child(3)::before { content: "♥"; }

  /* Log = kartu mini: kcal jadi gem cost */
  .cal-log-kcal {
    padding: 3px 9px; border-radius: 999px; color: #fff8ea !important; white-space: nowrap;
    background: radial-gradient(circle at 35% 25%, color-mix(in srgb, var(--tc-frame) 60%, #fff), var(--tc-frame) 70%);
    box-shadow: 0 0 0 1.5px var(--tc-gold-2);
  }
  .cal-log-kcal small { color: inherit; opacity: .8; }
  .cal-group-head span:first-child::before { content: "◆ "; color: var(--tc-gold); }

  /* Kartu terangkat sedikit saat disentuh */
  .glass-card:not(.bottom-nav) { transition: transform .18s ease, box-shadow .18s ease; }
  @media (hover: hover) { .glass-card:not(.bottom-nav):hover { transform: translateY(-2px); } }
  @media (prefers-reduced-motion: reduce) {
    .cal-hero.hub-card::after { animation: none; }
    .glass-card:not(.bottom-nav):hover { transform: none; }
  }

  /* Bottom nav = binder gelap dengan list emas (kedua tema) */
  .bottom-nav, .bottom-nav.glass-card {
    background: #241b2c !important; border: 1.5px solid #b0802a !important; border-radius: 16px !important;
    box-shadow: 0 10px 24px rgba(0, 0, 0, .3) !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .bottom-nav a { color: #c8bccf; font-family: var(--fx-sc); font-weight: 700; letter-spacing: .02em; }
  .bottom-nav a:hover { color: #fff; }
  .bottom-nav a.active { background: #e2b65a; color: #241b2c; border-radius: 10px; }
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

// Rarity kartu hero dari % target harian (flavor tema TCG)
function heroRarity(total, target) {
  if (!total) return { key: "blank", stars: "☆", label: "Blank", flavor: "An empty deck. Draw your first meal." };
  if (target == null) return { key: "common", stars: "★", label: "Common", flavor: "Set a target to reveal its true rarity." };
  const p = (total / target) * 100;
  if (p > 105) return { key: "cursed", stars: "✦", label: "Cursed", flavor: "Too much loot. The pack grows heavy." };
  if (p >= 85) return { key: "rare", stars: "★★★", label: "Rare", flavor: "Every gram in its place. A perfect draw." };
  if (p >= 50) return { key: "uncommon", stars: "★★", label: "Uncommon", flavor: "Fueled up, but the hunger still lingers." };
  return { key: "common", stars: "★", label: "Common", flavor: "A light hand so far. Keep drawing." };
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

  const rarity = heroRarity(total, target);
  return `<div class="card glass-card hub-card cal-hero tc-r-${rarity.key}" style="--fa:var(--c-cal)">
    <div class="tc-namebar"><b>Daily Ration</b><span class="tc-rarity">${rarity.stars} ${rarity.label}</span></div>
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
    <div class="tc-typeline"><span>Food Card · ${mealCount} meal${mealCount === 1 ? "" : "s"}</span><i>“${rarity.flavor}”</i></div>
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya:wght@700;800&family=Alegreya+SC:wght@700&family=Alegreya+Sans:wght@400;500;700&display=swap">
<style>${CALORIE_TCG_CSS}</style>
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
