import {
  DASHBOARD_CSS,
  escapeHtml,
  flashToastHtml,
  themeToggleHtml,
  horizontalStackedBarChartSvg,
  chartLegendHtml,
  faviconLink,
  svgIcon,
  svgIconLabel,
  progressFormScript,
  bottomNavHtml,
  navHeader,
} from "../shared/dashboard-layout.js";
import { paymentSelect } from "../hub/vault/accounts.js";

function formatRupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

// Palet warm muted Mylo Track buat kategori yang sering muncul (ganti dari palet neon generik) -
// kategori lain yang nggak ada di map ini jatuh ke CATEGORY_COLOR_FALLBACK_PALETTE (urut dari
// total terbesar), biar kategori custom/jarang tetap kebagian warna yang senada.
const CATEGORY_COLORS = {
  Food: "#FF8A1F",
  Groceries: "#2FB55A",
  Transport: "#E8364F",
  Coffee: "#B0682C",
  Drink: "#1FB0D6",
  Shopping: "#E548A8",
  Bills: "#4B6BFF",
  Health: "#14B39B",
  Entertainment: "#8A4DFF",
  Social: "#E8B10C",
  Pets: "#C47A2C",
  Other: "#7C7F9E",
};

// Palet "arcade" - jenuh & kontras, kebaca di krem (light) maupun navy (dark).
// Warna satu kategori (dipakai juga router.js buat titik warna di Recent Transactions) - kategori
// di luar map dapet warna stabil dari hash namanya, biar nggak loncat-loncat antar render.
export function categoryColor(name) {
  const key = normalizeCategoryName(name);
  if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];
  let h = 0;
  for (const ch of String(key || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CATEGORY_COLOR_FALLBACK_PALETTE[h % CATEGORY_COLOR_FALLBACK_PALETTE.length];
}
const CATEGORY_COLOR_FALLBACK_PALETTE = ["#FF8A1F", "#2FB55A", "#E8364F", "#1FB0D6", "#8A4DFF", "#E548A8", "#4B6BFF", "#14B39B"];

// Beberapa sesi lama (sebelum categorize.js diperbaiki) kemungkinan nyimpen kategori dengan typo
// ("Trarisport") - dinormalisasi di sini (display layer) biar nggak perlu migrasi data, konsisten
// digabung sama baris "Transport" yang benar di chart/legend.
const CATEGORY_NAME_FIXES = { Trarisport: "Transport" };
function normalizeCategoryName(key) {
  return CATEGORY_NAME_FIXES[key] || key;
}

// Hasil getWeeklySpendingChartData (atau sejenisnya) bisa punya key kategori mentah dari DB -
// disamakan dulu di sini (sebelum dipakai buildCategorySeries MAUPUN horizontalStackedBarChartSvg)
// biar keduanya baca key yang SAMA persis, bukan cuma label tampilannya doang yang kebetulan mirip.
function normalizeWeekChartData(days) {
  return days.map((day) => {
    const values = {};
    for (const [key, value] of Object.entries(day.values)) {
      const normalized = normalizeCategoryName(key);
      values[normalized] = (values[normalized] || 0) + value;
    }
    return { ...day, values };
  });
}

// warna kategori: pakai palet tetap kalau namanya dikenal (Food/Groceries/dst), fallback ke
// palet warm muted generik urut dari total terbesar buat kategori lain.
function buildCategorySeries(days) {
  const totalsByCategory = {};
  for (const day of days) {
    for (const [key, value] of Object.entries(day.values)) {
      totalsByCategory[key] = (totalsByCategory[key] || 0) + value;
    }
  }
  return Object.entries(totalsByCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => ({
      key,
      name: key,
      color: categoryColor(key),
    }));
}

// CSS khusus halaman ini (month input, dkk) - BUKAN di shared/dashboard-layout.js biar nggak
// nular ke halaman lain, sama pola-nya kayak HUB_PAGE_CSS/GRIND_PAGE_CSS di /hub & /hub/grind.
const SPENDING_PAGE_CSS = `
  .container { padding-bottom: calc(92px + env(safe-area-inset-bottom)); }
  @media (min-width: 920px) {
    .container { max-width: 1080px; }
    .spend-layout { display: grid; grid-template-columns: 1.1fr 1fr; gap: 0 22px; align-items: start; }
  }
  .spend-col > h2:first-child { margin-top: 8px; }
  /* Mobile: kolom ditumpuk - kasih jarak antara Recent Transactions & Category Breakdown */
  @media (max-width: 919px) {
    .spend-col + .spend-col { margin-top: 36px; }
  }
  .month-input {
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    border-radius: 999px; padding: 6px 12px; font-size: 13px; font-family: inherit; cursor: pointer;
  }
  .log-expense-date {
    border: 1px solid var(--border); background: var(--bg); color: var(--text);
    border-radius: 8px; padding: 6px 8px; font-size: 12px; font-family: inherit; cursor: pointer; flex-shrink: 0;
  }

  /* Hero: hari ini + safe-to-spend + budget minggu ini */
  .spend-hero { margin-bottom: 4px; }
  .spend-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .spend-hero-label { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: var(--text-muted); }
  .spend-hero-value { font-size: 30px; font-weight: 700; line-height: 1.1; margin-top: 8px; font-variant-numeric: tabular-nums; }
  .spend-hero-sub { font-size: 12.5px; color: var(--text-dim); margin-top: 2px; }
  .spend-safe { text-align: right; }
  .spend-safe-label { display: flex; align-items: center; justify-content: flex-end; gap: 6px; font-size: 11.5px; color: var(--text-dim); }
  .spend-safe-value { font-size: 18px; font-weight: 700; color: var(--fa); margin-top: 6px; font-variant-numeric: tabular-nums; }
  .spend-safe-value.is-over { color: var(--c-danger); }
  .spend-safe-value small { font-size: 12px; font-weight: 500; color: var(--text-dim); }
  .spend-hero .icon-btn { width: 26px; height: 26px; }
  .spend-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
  .spend-stat { background: color-mix(in srgb, var(--fa) 7%, transparent); border-radius: 12px; padding: 8px 10px; min-width: 0; }
  .spend-stat b { display: block; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .spend-stat span { font-size: 11px; color: var(--text-dim); }

  /* Log expense */
  .spend-log-row { display: flex; gap: 8px; align-items: stretch; }
  .spend-log-row input[type="text"] { flex: 1; margin-bottom: 0 !important; }
  .glass-card form .spend-log-row button { width: auto; padding: 0 18px; flex-shrink: 0; }
  .freq-chip-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
  .freq-chip {
    border: 1px solid var(--border); background: transparent; color: var(--text-muted); border-radius: 999px;
    padding: 5px 11px; font-size: 12px; font-family: inherit; cursor: pointer;
  }
  .freq-chip:hover { background: var(--surface-hover); color: var(--text); }

  /* Category breakdown - warna kategori sama kayak chart & titik transaksi */
  .category-bar-name { display: inline-flex; align-items: center; gap: 7px; }
  .category-bar-name::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--cat); }
  .category-bar-pct { color: var(--text-dim); font-weight: 500; font-size: 12px; margin-right: 6px; }
  .category-bar-fill { background: var(--cat) !important; }

  /* Recent transactions - grup per hari, 1 kartu per hari (bukan 1 kartu per transaksi) */
  .txn-list { gap: 14px; }
  .txn-group-head {
    display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 700; letter-spacing: .04em;
    text-transform: uppercase; color: var(--text-dim); margin: 0 4px 6px;
  }
  .txn-group-head span:last-child { font-variant-numeric: tabular-nums; text-transform: none; letter-spacing: 0; }
  .txn-group-card { background: var(--glass-list-bg); border: 1px solid var(--glass-list-border); border-radius: 14px; overflow: hidden; }
  .txn-group-card .txn-item { background: none; border: 0; border-radius: 0; padding: 9px 14px; }
  .txn-group-card .txn-item + .txn-item { border-top: 1px solid var(--glass-list-border); }
  .txn-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--cat); flex-shrink: 0; }
  .txn-side { flex-direction: row; align-items: center; gap: 10px; }
  .txn-cat-static {
    font-size: 11.5px; font-weight: 600; color: var(--c-spend); padding: 3px 10px; border-radius: 999px;
    background: color-mix(in srgb, var(--c-spend) 14%, transparent);
  }
  .txn-edit-btn { width: 26px; height: 26px; margin-right: -4px; }
  .spend-log-row + select { margin: 8px 0 0; }
  .txn-edit-form { display: flex; flex-direction: column; gap: 10px; }
  .txn-edit-form label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; }
  .txn-delete-form { margin-top: 10px; }
  .txn-delete-btn {
    width: 100%; background: transparent; color: var(--danger); border: 1px solid color-mix(in srgb, var(--danger) 40%, transparent);
  }
  .txn-delete-btn.armed { background: var(--danger); color: #fff; border-color: var(--danger); }
  .txn-edit-note { margin: 10px 0 0; }
  @media (max-width: 520px) {
    .txn-side { flex-direction: column; align-items: flex-end; gap: 4px; }
    .spend-hero-value { font-size: 26px; }
  }
`;

// Tema "Arcade 8-bit" khusus /dashboard/spending - tiap core fitur punya genre game sendiri
// (Hub = Guild Hall fantasy, Grind = status window RPG, Spending = arcade). Kerangka layout &
// bottom nav tetap sama, yang diganti cuma "kulit": token warna, font pixel, border tegas +
// bayangan keras (tanpa blur kaca), bar bersegmen kayak HP/credit meter. Light = platformer retro
// (langit biru + awan pixel + strip bata), dark = kabinet CRT (indigo + neon + scanline tipis).
const SPENDING_ARCADE_CSS = `
  :root {
    --ar-bg: #fff3d6; --ar-panel: #fff8e6; --ar-panel-2: #fdecc4;
    --ar-ink: #2a1a12; --ar-line: #2a1a12; --ar-drop: #2a1a12;
    --ar-dim: #7b5b40; --ar-track: #f0dcae;
    --ar-pink: #d8402c; --ar-cyan: #1d6fd1; --ar-coin: #ffc21a; --ar-green: #23a046; --ar-red: #d8402c;
    --ar-score: #2a1a12; --ar-score-shadow: #ffc21a;
    --ar-grid: transparent;
    --fx-pixel: "Press Start 2P", ui-monospace, "Courier New", monospace;
    --fx-term: "VT323", ui-monospace, "Courier New", monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --ar-bg: #120f24; --ar-panel: #1b1736; --ar-panel-2: #221d44;
      --ar-ink: #f1ecff; --ar-line: #6d5cf6; --ar-drop: #05030d;
      --ar-dim: #a69fce; --ar-track: #2c2656;
      --ar-pink: #ff4fa3; --ar-cyan: #3ee6ff; --ar-coin: #ffd23f; --ar-green: #5dff9a; --ar-red: #ff5d5d;
      --ar-score: #ffd23f; --ar-score-shadow: #b3006b;
      --ar-grid: rgba(109, 92, 246, 0.1);
    }
  }
  :root[data-theme="dark"] {
    --ar-bg: #120f24; --ar-panel: #1b1736; --ar-panel-2: #221d44;
    --ar-ink: #f1ecff; --ar-line: #6d5cf6; --ar-drop: #05030d;
    --ar-dim: #a69fce; --ar-track: #2c2656;
    --ar-pink: #ff4fa3; --ar-cyan: #3ee6ff; --ar-coin: #ffd23f; --ar-green: #5dff9a; --ar-red: #ff5d5d;
    --ar-score: #ffd23f; --ar-score-shadow: #b3006b;
    --ar-grid: rgba(109, 92, 246, 0.1);
  }
  /* Di-scope ke body (bukan :root) biar menang dari blok dark DASHBOARD_CSS
     (:root:not([data-theme="light"]) lebih spesifik dari :root polos). */
  body {
    --bg: var(--ar-bg); --surface: var(--ar-panel); --surface-hover: var(--ar-panel-2);
    --text: var(--ar-ink); --text-muted: var(--ar-dim); --text-dim: var(--ar-dim);
    --border: var(--ar-line); --c-spend: var(--ar-green); --c-danger: var(--ar-red);
    --glass-bg: var(--ar-panel); --glass-border: var(--ar-line);
    --glass-list-bg: var(--ar-panel); --glass-list-border: var(--ar-line);
    --glass-shadow: 5px 5px 0 var(--ar-drop);
    --modal-bg: var(--ar-panel); --modal-border: var(--ar-line); --modal-title: var(--ar-ink); --modal-label: var(--ar-dim);
    --modal-input-bg: var(--ar-bg); --modal-input-border: var(--ar-line);
    --gradient-mesh:
      linear-gradient(var(--ar-grid) 1px, transparent 1px),
      linear-gradient(90deg, var(--ar-grid) 1px, transparent 1px);
  }
  body { background-size: 16px 16px; }
  /* Scanline CRT tipis - cuma dark mode */
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) body::after {
      content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 40;
      background: repeating-linear-gradient(0deg, rgba(0,0,0,.07) 0 1px, transparent 1px 3px);
    }
  }
  :root[data-theme="dark"] body::after {
    content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 40;
    background: repeating-linear-gradient(0deg, rgba(0,0,0,.07) 0 1px, transparent 1px 3px);
  }

  /* Header + judul section */
  header h1 { font-family: var(--fx-pixel); font-size: 17px; letter-spacing: 0; line-height: 1.4; text-transform: uppercase; }
  /* judul pixel lebar - kalender & toggle tema tetap sebaris sama "SPENDING", nggak turun */
  header { flex-wrap: nowrap; gap: 10px; }
  header h1 { min-width: 0; }
  header .nav-links { flex-wrap: nowrap; flex-shrink: 0; gap: 10px; }
  /* Toggle tema gaya saklar arcade: kotak, border tebal, knob koin, label DAY/NITE */
  .theme-toggle-track {
    width: 56px; height: 26px; border-radius: 0; box-sizing: border-box;
    background: var(--surface); border: 2px solid var(--ar-line); box-shadow: 3px 3px 0 var(--ar-drop);
  }
  .theme-toggle-track::before {
    content: "DAY"; position: absolute; right: 5px; top: 50%; transform: translateY(-50%);
    font: 400 14px/1 var(--fx-term); color: var(--ar-ink); letter-spacing: .04em;
  }
  .theme-toggle-thumb {
    top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 0; box-sizing: border-box;
    background: var(--ar-coin); border: 2px solid var(--ar-drop); box-shadow: inset -3px -3px 0 rgba(0,0,0,.22);
    font-size: 0; transition: transform .18s steps(3);
  }
  :root[data-theme="dark"] .theme-toggle-track { background: var(--bg); }
  :root[data-theme="dark"] .theme-toggle-track::before { content: "NITE"; left: 5px; right: auto; color: var(--ar-cyan); }
  :root[data-theme="dark"] .theme-toggle-thumb { transform: translateX(30px); background: var(--ar-pink); }
  @media (prefers-reduced-motion: reduce) { .theme-toggle-thumb { transition: none; } }
  @media (max-width: 480px) {
    header h1 { font-size: 12px; gap: 6px; }
    header .header-icon-badge { width: 30px; height: 30px; }
    header .month-input { padding: 4px 6px; max-width: 132px; font-size: 14px; }
  }
  .header-icon-badge { border-radius: 0; background: var(--ar-coin); color: #1f1b3a; box-shadow: 3px 3px 0 var(--ar-drop); border: 2px solid var(--ar-drop); }
  .month-input { border-radius: 0; border: 2px solid var(--ar-line); box-shadow: 3px 3px 0 var(--ar-drop); }
  h2 { font-family: var(--fx-pixel); color: var(--ar-pink); font-size: 12px; letter-spacing: 0; line-height: 1.5; display: flex; align-items: center; gap: 8px; }
  h2 .svg-icon { display: none; }
  h2::before { content: "▶"; font-size: 11px; color: var(--ar-cyan); animation: ar-blink 1.2s steps(2, start) infinite; }
  @keyframes ar-blink { to { visibility: hidden; } }
  @media (prefers-reduced-motion: reduce) { h2::before { animation: none; } }

  /* Panel: kotak tegas, bayangan keras, tanpa kaca/blur */
  .glass-card, .chart-card, .card {
    border-radius: 0 !important; border: 3px solid var(--ar-line) !important;
    background: var(--ar-panel) !important; box-shadow: 5px 5px 0 var(--ar-drop) !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .hub-card { border-radius: 0 !important; animation: none; }
  .hub-card::before, .hub-card::after { display: none; }
  .card-label { font-size: 13px; color: var(--ar-dim); letter-spacing: .03em; }

  /* Hero = papan skor */
  .spend-hero-label, .spend-safe-label { text-transform: uppercase; letter-spacing: .06em; font-weight: 700; }
  .spend-hero-label { color: var(--ar-cyan); font-size: 12.5px; }
  .spend-safe-label { color: var(--ar-pink); font-size: 12px; }
  .spend-hero .hub-ico { border-radius: 0; background: var(--ar-cyan); color: var(--ar-panel); width: 24px; height: 24px; }
  .spend-hero-value {
    font-family: var(--fx-pixel); font-size: 22px; font-weight: 400; line-height: 1.3; color: var(--ar-score);
    text-shadow: 2px 2px 0 var(--ar-score-shadow); letter-spacing: 0;
  }
  .spend-hero-sub { }
  .spend-safe-value { font-size: 20px; color: var(--ar-green); display: inline-flex; align-items: center; gap: 6px; }
  .spend-safe-value::before {
    content: ""; width: 14px; height: 14px; flex-shrink: 0; background: var(--ar-coin);
    box-shadow: inset -3px -3px 0 rgba(0,0,0,.25), inset 3px 3px 0 rgba(255,255,255,.45);
    clip-path: polygon(30% 0, 70% 0, 70% 15%, 85% 15%, 85% 30%, 100% 30%, 100% 70%, 85% 70%, 85% 85%, 70% 85%, 70% 100%, 30% 100%, 30% 85%, 15% 85%, 15% 70%, 0 70%, 0 30%, 15% 30%, 15% 15%, 30% 15%);
  }
  .spend-safe-value.is-over { color: var(--ar-red); }
  .spend-hero .icon-btn { border-radius: 0; }
  .spend-stat { border-radius: 0; background: var(--ar-panel-2); border: 2px solid var(--ar-line); }
  .spend-stat b { font-size: 15px; }
  .spend-stat span { text-transform: uppercase; letter-spacing: .05em; font-size: 10.5px; }

  @media (max-width: 520px) { .spend-hero-value { font-size: 18px; } }

  /* Bar bersegmen (credit/HP meter) */
  .hub-bar, .category-bar-track {
    border-radius: 0; background: var(--ar-track); border: 2px solid var(--ar-line); padding: 2px; box-sizing: border-box;
  }
  .hub-bar { height: 16px; }
  .category-bar-track { height: 14px; }
  .hub-bar > span, .category-bar-fill {
    border-radius: 0 !important;
    -webkit-mask: repeating-linear-gradient(90deg, #000 0 12px, transparent 12px 14px);
            mask: repeating-linear-gradient(90deg, #000 0 12px, transparent 12px 14px);
  }
  .hub-bar > span { background: var(--ar-green); }
  .hub-bar.is-over > span { background: var(--ar-red); }
  .hub-bar-meta { font-size: 12px; }

  /* Form & tombol */
  .glass-card form input[type="text"], .glass-card form input[type="number"], .glass-card form input[type="date"],
  .log-expense-date, .txn-filter input, .modal-dialog input, .glass-card form select[name="account_id"] {
    border-radius: 0 !important; border: 2px solid var(--ar-line) !important; background-color: var(--ar-bg) !important;
  }
  .glass-card form input:focus, .txn-filter input:focus, .log-expense-date:focus { outline: 2px solid var(--ar-cyan); outline-offset: 1px; }
  .glass-card form button, .inline-toggle-body button {
    border-radius: 0; background: var(--ar-coin); color: #1f1b3a; border: 2px solid var(--ar-drop);
    box-shadow: 3px 3px 0 var(--ar-drop); font-size: 14px; font-weight: 700;
    text-transform: uppercase; letter-spacing: .06em;
  }
  .glass-card form button:hover, .inline-toggle-body button:hover { background: var(--ar-coin); filter: brightness(1.06); }
  .glass-card form button:active, .inline-toggle-body button:active { transform: translate(3px, 3px); box-shadow: 0 0 0 var(--ar-drop); }
  .glass-card form button.txn-delete-btn { background: transparent; color: var(--ar-red); border-color: var(--ar-red); box-shadow: 3px 3px 0 var(--ar-drop); }
  .glass-card form button.txn-delete-btn.armed { background: var(--ar-red); color: #fff; }
  .freq-chip { border-radius: 0; border: 2px solid var(--ar-line); color: var(--ar-ink); }
  .freq-chip:hover { background: var(--ar-cyan); color: var(--ar-panel); }
  .inline-toggle > summary { }

  /* Tabs */
  .segmented-tabs { border-radius: 0; background: var(--ar-bg); border: 2px solid var(--ar-line); padding: 3px; }
  .segmented-tab { border-radius: 0; text-transform: uppercase; letter-spacing: .05em; font-size: 12.5px; }
  .segmented-tab.active { background: var(--ar-pink); color: #fff; box-shadow: none; }

  /* Category breakdown & transaksi */
  .category-bar-name::before, .txn-dot { border-radius: 0; }
  .category-bar-amount, .category-bar-pct { }
  .category-total-row { border-top: 2px dashed var(--ar-line); font-size: 15px; }
  .category-total-row span:last-child { color: var(--ar-score); text-shadow: 2px 2px 0 var(--ar-score-shadow); }
  :root[data-theme="light"] .category-total-row span:last-child { color: var(--ar-pink); text-shadow: none; }
  /* Chart "This Week": bar kotak + track ber-outline, bukan pil abu-abu */
  .chart-card svg rect { rx: 0; ry: 0; }
  .chart-card svg rect[fill^="rgba(140"] { fill: var(--bg); stroke: var(--ar-line); stroke-width: 1.5; }
  .chart-card svg .chart-axis-label, .chart-card svg .chart-total-label { font-family: var(--fx-term); font-size: 15px; fill: var(--ar-ink); }
  .txn-group-head { color: var(--ar-cyan); font-size: 12.5px; letter-spacing: .08em; }
  .txn-group-head span:last-child { color: var(--ar-ink); }
  .txn-group-card { border-radius: 0; border: 3px solid var(--ar-line); box-shadow: 4px 4px 0 var(--ar-drop); }
  .txn-group-card .txn-item + .txn-item { border-top: 2px dotted var(--ar-line); }
  .txn-amount { font-size: 15px; }
  .txn-cat-static { border-radius: 0; background: transparent; border: 2px solid currentColor; padding: 1px 8px; }
  .txn-edit-btn { border-radius: 0; }
  /* Dropdown kategori: chip lembut ber-tint warna kategori (bukan kotak border hitam tebal) */
  .txn-item .category-select {
    border-radius: 0 !important; color: var(--ar-ink) !important;
    border: 1.5px solid color-mix(in srgb, var(--cat, var(--ar-dim)) 45%, transparent) !important;
    background-color: color-mix(in srgb, var(--cat, var(--ar-dim)) 12%, transparent) !important;
    transition: border-color .15s ease, background-color .15s ease;
  }
  .txn-item .category-select:hover, .txn-item .category-select:focus-visible {
    border-color: var(--cat, var(--ar-line)) !important;
    background-color: color-mix(in srgb, var(--cat, var(--ar-dim)) 22%, transparent) !important;
  }
  .empty-state { }
  .flash { border-radius: 0; border: 2px solid currentColor; }

  /* Dialog */
  dialog.modal-dialog, dialog.modal-dialog.glass-card { border-radius: 0; border: 3px solid var(--ar-line) !important; box-shadow: 6px 6px 0 var(--ar-drop) !important; }
  .modal-dialog-header h3 { text-transform: uppercase; letter-spacing: .05em; }
  .modal-close-btn { border-radius: 0 !important; }

  /* Bottom nav = panel kabinet */
  .bottom-nav {
    border-radius: 0; background: var(--ar-panel) !important; border: 3px solid var(--ar-line) !important;
    box-shadow: 5px 5px 0 var(--ar-drop) !important; backdrop-filter: none; -webkit-backdrop-filter: none;
  }
  .bottom-nav a { border-radius: 0; letter-spacing: .03em; }
  .bottom-nav a.active { background: var(--ar-coin); color: #1f1b3a; }

  /* Teks UI = VT323 (terminal retro, ada huruf kecil, tetap kebaca). Glyph-nya kecil, jadi
     ukuran dinaikin ~30% dari aslinya. Teks isian user (nama transaksi, input) tetap system font. */
  .spend-hero-label, .spend-safe-label, .spend-hero-sub, .spend-safe-value, .spend-safe-value small,
  .spend-stat b, .spend-stat span, .hub-bar-meta, .card-label, .month-input, .log-expense-date,
  .glass-card form button, .inline-toggle-body button, .freq-chip, .inline-toggle > summary,
  .segmented-tab, .category-bar-name, .category-bar-amount, .category-bar-pct, .category-total-row,
  .txn-group-head, .txn-amount, .txn-date, .txn-item .category-select, .txn-cat-static, .empty-state, .flash,
  .modal-dialog-header h3, .bottom-nav a, .chart-legend {
    font-family: var(--fx-term); letter-spacing: .02em;
  }
  .spend-hero-label { font-size: 17px; font-weight: 400; }
  .spend-safe-label { font-size: 16px; font-weight: 400; }
  .spend-hero-sub { font-size: 16px; }
  .spend-safe-value { font-size: 26px; font-weight: 400; }
  .spend-safe-value small { font-size: 16px; }
  .spend-stat b { font-size: 20px; font-weight: 400; }
  .spend-stat span { font-size: 14px; }
  .hub-bar-meta { font-size: 15.5px; }
  .card-label { font-size: 17px; }
  .month-input, .log-expense-date { font-size: 16px; }
  .glass-card form button, .inline-toggle-body button { font-size: 19px; font-weight: 400; }
  .freq-chip { font-size: 15.5px; padding: 3px 10px; }
  .inline-toggle > summary { font-size: 15.5px; }
  .segmented-tab { font-size: 16px; font-weight: 400; }
  .segmented-tab.active { font-weight: 400; }
  .category-bar-head { font-size: 17px; }
  .category-bar-amount { font-weight: 400; }
  .category-bar-pct { font-size: 15.5px; font-weight: 400; }
  .category-total-row { font-size: 20px; font-weight: 400; }
  .txn-group-head { font-size: 16px; font-weight: 400; }
  .txn-amount { font-size: 19px; font-weight: 400; }
  .txn-date { font-size: 15px; }
  .txn-item .category-select, .txn-cat-static { font-size: 15px; }
  .empty-state { font-size: 17px; }
  .flash { font-size: 16px; }
  .modal-dialog-header h3 { font-size: 20px; font-weight: 400; }
  .bottom-nav a { font-size: 14.5px; font-weight: 400; }
  .chart-legend { font-size: 15px; }
  .txn-title, .txn-filter input { font-family: var(--fx-term); letter-spacing: .02em; }
  .txn-title { font-size: 19px; font-weight: 400; line-height: 1.15; }
  .txn-filter input { font-size: 17px; }
  /* ===== Light = "platformer retro": langit biru, awan pixel, panel ber-strip bata, tanah rumput.
     Orisinal (bukan aset game manapun); dark tetap kabinet CRT. ===== */
  :root[data-theme="light"] body {
    background-color: #8fd0ff;
    background-image: linear-gradient(180deg, #5cb6ff 0%, #9ad6ff 55%, #cdeeff 100%);
    background-size: auto; background-attachment: fixed;
  }
  :root[data-theme="light"] body::before {
    content: ""; position: absolute; left: 0; top: 0; width: 8px; height: 8px; z-index: -1; pointer-events: none;
    background: transparent; opacity: .85;
    box-shadow:
      calc(6vw + 32px) 70px 0 #fff,
      calc(6vw + 40px) 70px 0 #fff,
      calc(6vw + 48px) 70px 0 #fff,
      calc(6vw + 16px) 78px 0 #fff,
      calc(6vw + 24px) 78px 0 #fff,
      calc(6vw + 32px) 78px 0 #fff,
      calc(6vw + 40px) 78px 0 #fff,
      calc(6vw + 48px) 78px 0 #fff,
      calc(6vw + 56px) 78px 0 #fff,
      calc(6vw + 72px) 78px 0 #fff,
      calc(6vw + 80px) 78px 0 #fff,
      calc(6vw + 8px) 86px 0 #fff,
      calc(6vw + 16px) 86px 0 #fff,
      calc(6vw + 24px) 86px 0 #fff,
      calc(6vw + 32px) 86px 0 #fff,
      calc(6vw + 40px) 86px 0 #fff,
      calc(6vw + 48px) 86px 0 #fff,
      calc(6vw + 56px) 86px 0 #fff,
      calc(6vw + 64px) 86px 0 #fff,
      calc(6vw + 72px) 86px 0 #fff,
      calc(6vw + 80px) 86px 0 #fff,
      calc(6vw + 88px) 86px 0 #fff,
      calc(6vw + 0px) 94px 0 #fff,
      calc(6vw + 8px) 94px 0 #fff,
      calc(6vw + 16px) 94px 0 #fff,
      calc(6vw + 24px) 94px 0 #fff,
      calc(6vw + 32px) 94px 0 #fff,
      calc(6vw + 40px) 94px 0 #fff,
      calc(6vw + 48px) 94px 0 #fff,
      calc(6vw + 56px) 94px 0 #fff,
      calc(6vw + 64px) 94px 0 #fff,
      calc(6vw + 72px) 94px 0 #fff,
      calc(6vw + 80px) 94px 0 #fff,
      calc(6vw + 88px) 94px 0 #fff,
      calc(68vw + 32px) 40px 0 #fff,
      calc(68vw + 40px) 40px 0 #fff,
      calc(68vw + 48px) 40px 0 #fff,
      calc(68vw + 16px) 48px 0 #fff,
      calc(68vw + 24px) 48px 0 #fff,
      calc(68vw + 32px) 48px 0 #fff,
      calc(68vw + 40px) 48px 0 #fff,
      calc(68vw + 48px) 48px 0 #fff,
      calc(68vw + 56px) 48px 0 #fff,
      calc(68vw + 72px) 48px 0 #fff,
      calc(68vw + 80px) 48px 0 #fff,
      calc(68vw + 8px) 56px 0 #fff,
      calc(68vw + 16px) 56px 0 #fff,
      calc(68vw + 24px) 56px 0 #fff,
      calc(68vw + 32px) 56px 0 #fff,
      calc(68vw + 40px) 56px 0 #fff,
      calc(68vw + 48px) 56px 0 #fff,
      calc(68vw + 56px) 56px 0 #fff,
      calc(68vw + 64px) 56px 0 #fff,
      calc(68vw + 72px) 56px 0 #fff,
      calc(68vw + 80px) 56px 0 #fff,
      calc(68vw + 88px) 56px 0 #fff,
      calc(68vw + 0px) 64px 0 #fff,
      calc(68vw + 8px) 64px 0 #fff,
      calc(68vw + 16px) 64px 0 #fff,
      calc(68vw + 24px) 64px 0 #fff,
      calc(68vw + 32px) 64px 0 #fff,
      calc(68vw + 40px) 64px 0 #fff,
      calc(68vw + 48px) 64px 0 #fff,
      calc(68vw + 56px) 64px 0 #fff,
      calc(68vw + 64px) 64px 0 #fff,
      calc(68vw + 72px) 64px 0 #fff,
      calc(68vw + 80px) 64px 0 #fff,
      calc(68vw + 88px) 64px 0 #fff,
      calc(38vw + 32px) 150px 0 #fff,
      calc(38vw + 40px) 150px 0 #fff,
      calc(38vw + 48px) 150px 0 #fff,
      calc(38vw + 16px) 158px 0 #fff,
      calc(38vw + 24px) 158px 0 #fff,
      calc(38vw + 32px) 158px 0 #fff,
      calc(38vw + 40px) 158px 0 #fff,
      calc(38vw + 48px) 158px 0 #fff,
      calc(38vw + 56px) 158px 0 #fff,
      calc(38vw + 72px) 158px 0 #fff,
      calc(38vw + 80px) 158px 0 #fff,
      calc(38vw + 8px) 166px 0 #fff,
      calc(38vw + 16px) 166px 0 #fff,
      calc(38vw + 24px) 166px 0 #fff,
      calc(38vw + 32px) 166px 0 #fff,
      calc(38vw + 40px) 166px 0 #fff,
      calc(38vw + 48px) 166px 0 #fff,
      calc(38vw + 56px) 166px 0 #fff,
      calc(38vw + 64px) 166px 0 #fff,
      calc(38vw + 72px) 166px 0 #fff,
      calc(38vw + 80px) 166px 0 #fff,
      calc(38vw + 88px) 166px 0 #fff,
      calc(38vw + 0px) 174px 0 #fff,
      calc(38vw + 8px) 174px 0 #fff,
      calc(38vw + 16px) 174px 0 #fff,
      calc(38vw + 24px) 174px 0 #fff,
      calc(38vw + 32px) 174px 0 #fff,
      calc(38vw + 40px) 174px 0 #fff,
      calc(38vw + 48px) 174px 0 #fff,
      calc(38vw + 56px) 174px 0 #fff,
      calc(38vw + 64px) 174px 0 #fff,
      calc(38vw + 72px) 174px 0 #fff,
      calc(38vw + 80px) 174px 0 #fff,
      calc(38vw + 88px) 174px 0 #fff;
  }
  :root[data-theme="light"] body::after {
    content: ""; position: fixed; left: 0; right: 0; bottom: 0; height: 36px; z-index: -1; pointer-events: none;
    background:
      linear-gradient(180deg, #3fb94f 0 7px, #2a1a12 7px 9px, transparent 9px),
      linear-gradient(180deg, transparent 0 21px, #2a1a12 21px 23px, transparent 23px),
      repeating-linear-gradient(90deg, transparent 0 30px, #2a1a12 30px 32px),
      #c8732e;
  }
  :root[data-theme="light"] .glass-card, :root[data-theme="light"] .chart-card, :root[data-theme="light"] .card {
    background:
      linear-gradient(#2a1a12, #2a1a12) 0 10px / 100% 2px no-repeat,
      linear-gradient(180deg, transparent 0 4px, #2a1a12 4px 5px, transparent 5px) 0 0 / 100% 10px no-repeat,
      repeating-linear-gradient(90deg, #c8732e 0 18px, #2a1a12 18px 20px) 0 0 / 100% 10px no-repeat,
      var(--ar-panel) !important;
  }
  :root[data-theme="light"] header h1, :root[data-theme="light"] h2, :root[data-theme="light"] .txn-group-head, :root[data-theme="light"] .txn-group-head span:last-child {
    color: #fff; text-shadow: 2px 2px 0 #2a1a12;
  }
  :root[data-theme="light"] .txn-group-head, :root[data-theme="light"] .txn-group-head span:last-child { text-shadow: 1px 1px 0 #2a1a12, 2px 2px 0 #2a1a12; }
  /* Navbar light: bar HUD cokelat tua (tanpa strip bata), tab aktif = blok koin timbul */
  :root[data-theme="light"] .bottom-nav.glass-card {
    background: #2a1a12 !important; border: 3px solid #2a1a12 !important;
    box-shadow: inset 0 2px 0 rgba(255,255,255,.12), 4px 4px 0 rgba(42,26,18,.35) !important;
    padding: 5px; gap: 5px;
  }
  :root[data-theme="light"] .bottom-nav a { color: #f3dfb8; }
  :root[data-theme="light"] .bottom-nav a:hover { color: #fff; background: rgba(255,255,255,.07); }
  :root[data-theme="light"] .bottom-nav a.active {
    background: var(--ar-coin); color: #2a1a12;
    box-shadow: inset -3px -3px 0 rgba(0,0,0,.22), inset 3px 3px 0 rgba(255,255,255,.55);
  }
  :root[data-theme="light"] h2::before { color: var(--ar-coin); text-shadow: 2px 2px 0 #2a1a12; }
`;

// Satu panel tab Category Breakdown (Today/This Week/This Month) - micro-bar proporsi per
// kategori + baris Total. Semua 3 panel dirender sekaligus (yang nggak aktif disembunyiin lewat
// `hidden`), jadi ganti tab di client murni toggle visibility, nggak reload/fetch apa-apa.
function categoryTabPanelHtml(key, { total, categories }, active) {
  const sorted = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  const rows = sorted.length
    ? sorted
        .map(([cat, amt]) => {
          const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
          return `<div class="category-bar-row" style="--cat:${categoryColor(cat)}">
            <div class="category-bar-head">
              <span class="category-bar-name">${escapeHtml(normalizeCategoryName(cat))}</span>
              <span><span class="category-bar-pct">${pct}%</span><span class="category-bar-amount">${formatRupiah(amt)}</span></span>
            </div>
            <div class="category-bar-track"><div class="category-bar-fill" style="width:${pct}%"></div></div>
          </div>`;
        })
        .join("")
    : `<div class="empty-state">No data yet.</div>`;

  return `<div data-tab-panel="${key}" ${active ? "" : "hidden"}>
    ${rows}
    <div class="category-total-row"><span>Total</span><span>${formatRupiah(total)}</span></div>
  </div>`;
}

// Toggle tab Category Breakdown tanpa reload - konten semua tab udah ke-render, tinggal
// disembunyiin/ditampilin (lihat categoryTabPanelHtml).
function segmentedTabsScript() {
  return `<script>
    (function () {
      var tabs = document.querySelectorAll(".segmented-tab[data-tab-target]");
      var panels = document.querySelectorAll("[data-tab-panel]");
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          tabs.forEach(function (t) { t.classList.remove("active"); });
          tab.classList.add("active");
          var key = tab.dataset.tabTarget;
          panels.forEach(function (p) { p.hidden = p.dataset.tabPanel !== key; });
        });
      });
    })();
  </script>`;
}

// Search Recent Transactions - query ke GET /dashboard/spending/search (minimal 30 hari ke
// belakang, bukan cuma transaksi bulan aktif yang lagi ke-render), di-debounce 250ms biar nggak
// ngirim request tiap ketikan. Query kosong balikin ke daftar transaksi bulan aktif yang asli
// (disimpan di originalHtml saat halaman di-load).
function txnFilterScript() {
  return `<script>
    (function () {
      var input = document.getElementById("txn-filter-input");
      var list = document.getElementById("txn-list");
      if (!input || !list) return;
      var originalHtml = list.innerHTML;
      var debounceTimer = null;
      input.addEventListener("input", function () {
        var q = input.value.trim();
        if (debounceTimer) clearTimeout(debounceTimer);
        if (!q) {
          list.innerHTML = originalHtml;
          return;
        }
        debounceTimer = setTimeout(function () {
          fetch("/dashboard/spending/search?q=" + encodeURIComponent(q))
            .then(function (r) { return r.json(); })
            .then(function (data) {
              list.innerHTML = data.html || '<div class="empty-state">No transactions found.</div>';
            })
            .catch(function () {});
        }, 250);
      });
    })();
  </script>`;
}

// Klik chip transaksi yang sering -> isi kolom Log Expense (nggak langsung submit, biar bisa diedit dulu)
function freqChipScript() {
  return `<script>
    (function () {
      var input = document.querySelector("#log-expense-form input[name=text]");
      document.querySelectorAll(".freq-chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
          if (!input) return;
          input.value = chip.getAttribute("data-text");
          input.focus();
        });
      });
    })();
  </script>`;
}

function weeklyBudgetDialogScript() {
  return `<script>
    (function () {
      var btn = document.getElementById("edit-budget-btn");
      var dialog = document.getElementById("weekly-budget-dialog");
      var closeBtn = document.getElementById("weekly-budget-close");
      if (!btn || !dialog) return;
      btn.addEventListener("click", function () { dialog.showModal(); });
      if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
      dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    })();
  </script>`;
}

// Modal Edit Transaction - delegasi klik di document karena list transaksi bisa diganti
// innerHTML-nya sama hasil search AJAX. Hapus pakai tap dua kali (tanpa confirm() browser).
function txnEditDialogScript() {
  return `<script>
    (function () {
      var dialog = document.getElementById("txn-edit-dialog");
      var form = document.getElementById("txn-edit-form");
      var delForm = document.getElementById("txn-delete-form");
      var delBtn = document.getElementById("txn-delete-btn");
      var closeBtn = document.getElementById("txn-edit-close");
      if (!dialog || !form || !delForm) return;
      var delLabel = delBtn.innerHTML;
      var armed = false;
      document.addEventListener("click", function (e) {
        var btn = e.target.closest(".txn-edit-btn");
        if (!btn) return;
        var id = btn.getAttribute("data-id");
        form.action = "/dashboard/spending/log/" + id + "/update";
        delForm.action = "/dashboard/spending/log/" + id + "/delete";
        form.elements.description.value = btn.getAttribute("data-desc");
        form.elements.amount.value = btn.getAttribute("data-amount");
        form.elements.date.value = btn.getAttribute("data-date");
        form.elements.orig_date.value = btn.getAttribute("data-date");
        // topup & transfer nggak punya "Paid with"; select disabled nggak ikut terkirim
        var pay = form.elements.account_id;
        if (pay) {
          pay.value = btn.getAttribute("data-account") || "";
          pay.disabled = btn.getAttribute("data-type") !== "Expense" || pay.selectedIndex < 0;
          pay.hidden = pay.disabled;
        }
        armed = false;
        delBtn.classList.remove("armed");
        delBtn.innerHTML = delLabel;
        dialog.showModal();
      });
      delForm.addEventListener("submit", function (e) {
        if (armed) return;
        e.preventDefault();
        armed = true;
        delBtn.classList.add("armed");
        delBtn.textContent = "Tap again to delete";
      });
      if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
      dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    })();
  </script>`;
}

function shortRupiah(amount) {
  const a = Math.round(amount);
  if (Math.abs(a) >= 1000000) return `Rp${(a / 1000000).toFixed(1).replace(/\.0$/, "")}jt`;
  return formatRupiah(a);
}

function heroCardHtml({ today, week, month, monthLabel, weeklyBudget, weekSpent, safeToSpendPerDay, balance }) {
  const remaining = weeklyBudget ? weeklyBudget - weekSpent : null;
  const overBudget = remaining != null && remaining < 0;
  const usedPct = weeklyBudget ? Math.min(100, Math.max(0, (weekSpent / weeklyBudget) * 100)) : 0;
  const safe =
    safeToSpendPerDay != null
      ? `<div class="spend-safe-value ${overBudget ? "is-over" : ""}">${formatRupiah(safeToSpendPerDay)}<small>/day</small></div>`
      : `<div class="spend-safe-value" style="font-size:13px;">No budget</div>`;
  const budgetBlock = weeklyBudget
    ? `<div class="hub-bar ${overBudget ? "is-over" : ""}"><span style="width:${usedPct.toFixed(1)}%"></span></div>
       <div class="hub-bar-meta">
         <span>${overBudget ? `${formatRupiah(Math.abs(remaining))} over this week` : `${formatRupiah(remaining)} left this week`}</span>
         <span>${formatRupiah(weekSpent)} / ${formatRupiah(weeklyBudget)}</span>
       </div>`
    : `<div class="hub-bar-meta" style="margin-top:10px;"><span>Set a weekly budget to see your daily safe-to-spend.</span></div>`;
  return `<div class="card glass-card hub-card spend-hero" style="--fa:var(--c-spend)">
    <div class="spend-hero-top">
      <div>
        <div class="spend-hero-label"><span class="hub-ico">${svgIcon("calendar", { size: 15 })}</span>Spent today</div>
        <div class="spend-hero-value">${formatRupiah(today.total)}</div>
        <div class="spend-hero-sub">${today.count} transaction${today.count === 1 ? "" : "s"}</div>
      </div>
      <div class="spend-safe">
        <div class="spend-safe-label">Safe to spend
          <button type="button" class="icon-btn" id="edit-budget-btn" aria-label="Edit weekly budget">${svgIcon("edit", { size: 13 })}</button>
        </div>
        ${safe}
      </div>
    </div>
    ${budgetBlock}
    <div class="spend-stats">
      <div class="spend-stat"><b>${shortRupiah(week.total)}</b><span>this week</span></div>
      <div class="spend-stat"><b>${shortRupiah(month.total)}</b><span>${escapeHtml(monthLabel)}</span></div>
      <div class="spend-stat"><b>${shortRupiah(balance ?? 0)}</b><span>balance</span></div>
    </div>
  </div>`;
}

function frequentChipsHtml(frequentExpenses) {
  if (!frequentExpenses?.length) return "";
  const chips = frequentExpenses
    .map(
      (f) =>
        `<button type="button" class="freq-chip" data-text="${escapeHtml(f.description)} ${f.amount}">${escapeHtml(f.description)} · ${escapeHtml(shortRupiah(f.amount))}</button>`
    )
    .join("");
  return `<div class="freq-chip-row">${chips}</div>`;
}

// Sengaja ditaruh di dialog budget tanpa nominal/status, biar nggak keinget tiap buka halaman.
// undefined = tabelnya belum ada di Supabase, form-nya disembunyiin
function autodebitHtml(autodebit) {
  if (autodebit === undefined) return "";
  const active = Boolean(autodebit?.active);
  return `<details class="inline-toggle" style="margin-top:10px;">
        <summary>Auto-debit</summary>
        <div class="inline-toggle-body">
          <form method="POST" action="/dashboard/spending/autodebit">
            <input type="number" name="amount" min="1" inputmode="numeric" aria-label="Amount per day (Rp)" value="${Number(autodebit?.amount) || 15000}" required>
            <button type="submit">${active ? "Update amount" : "Turn on"}</button>
            ${active ? `<button type="submit" formaction="/dashboard/spending/autodebit/stop" formnovalidate>Turn off</button>` : ""}
          </form>
        </div>
      </details>`;
}

export function renderSpendingDashboard({
  monthKey,
  monthLabel,
  todayDateKey,
  weeklyBudget,
  weekSpent,
  safeToSpendPerDay,
  today,
  week,
  month,
  weekChartData,
  transactionItemsHtml,
  frequentExpenses = [],
  accounts = null,
  balance = null,
  autodebit,
  flash,
}) {
  const hasWeekSpend = weekChartData?.some((d) => Object.values(d.values).some((v) => v > 0));
  const trendHtml = hasWeekSpend
    ? (() => {
        const normalizedWeekChartData = normalizeWeekChartData(weekChartData);
        const series = buildCategorySeries(normalizedWeekChartData);
        return `<div class="chart-card glass-card">${horizontalStackedBarChartSvg(normalizedWeekChartData, series, {
          formatValue: (v) => (v ? `${Math.round(v / 1000)}k` : ""),
        })}${chartLegendHtml(series)}</div>`;
      })()
    : `<div class="card glass-card"><div class="empty-state">No spending this week yet.</div></div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Spending Tracker</title>
${faviconLink("spending")}
<style>${DASHBOARD_CSS}</style>
<style>${SPENDING_PAGE_CSS}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap">
<style>${SPENDING_ARCADE_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("wallet", { size: 20 })}</span>`,
      title: "Spending",
      extra: `<input type="month" class="month-input" value="${monthKey}" aria-label="Month" onchange="location.href='/dashboard/spending?month=' + this.value">`,
    })}

    <div class="spend-layout">
      <div class="spend-col">
        ${heroCardHtml({ today, week, month, monthLabel, weeklyBudget, weekSpent, safeToSpendPerDay, balance })}

        <h2>${svgIconLabel("plus", "Log Expense")}</h2>
        <div class="card glass-card">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px;">
            <div class="card-label" style="margin-bottom:0;">What did you spend on?</div>
            <input type="date" class="log-expense-date" name="date" form="log-expense-form" value="${todayDateKey}" max="${todayDateKey}" aria-label="Date">
          </div>
          <form method="POST" action="/dashboard/spending/expense-text" id="log-expense-form">
            <div class="spend-log-row">
              <input type="text" name="text" placeholder="e.g. kopi 25k, parkir 5k cash" required>
              <button type="submit">Save</button>
            </div>
            ${paymentSelect(accounts)}
          </form>
          ${frequentChipsHtml(frequentExpenses)}
          <details class="inline-toggle" style="margin-top:10px;">
            <summary>${svgIconLabel("receipt", "Upload a receipt photo instead")}</summary>
            <div class="inline-toggle-body">
              <form method="POST" action="/dashboard/spending/expense-photo" enctype="multipart/form-data" id="expense-photo-form">
                <input type="file" name="photo" accept="image/*" required>
                ${paymentSelect(accounts)}
                <button type="submit" id="expense-photo-submit">Save</button>
                <div class="upload-progress" id="expense-photo-progress" hidden>
                  <div class="upload-progress-bar"></div>
                </div>
              </form>
            </div>
          </details>
        </div>

        <h2>${svgIconLabel("receipt", "Recent Transactions")}</h2>
        <div class="txn-filter">
          ${svgIcon("search", { size: 15 })}
          <input type="text" id="txn-filter-input" placeholder="Search transactions...">
        </div>
        <div class="txn-list" id="txn-list">${transactionItemsHtml || `<div class="empty-state">No transactions yet.</div>`}</div>
      </div>

      <div class="spend-col">
        <h2>${svgIconLabel("tag", "Category Breakdown")}</h2>
        <div class="card glass-card">
          <div class="segmented-tabs">
            <button type="button" class="segmented-tab" data-tab-target="today">Today</button>
            <button type="button" class="segmented-tab active" data-tab-target="week">This Week</button>
            <button type="button" class="segmented-tab" data-tab-target="month">This Month</button>
          </div>
          ${categoryTabPanelHtml("today", today, false)}
          ${categoryTabPanelHtml("week", week, true)}
          ${categoryTabPanelHtml("month", month, false)}
        </div>

        <h2>${svgIconLabel("barChart", "This Week")}</h2>
        ${trendHtml}
      </div>
    </div>
  </div>

  ${flashToastHtml(flash)}
  ${bottomNavHtml("/dashboard/spending")}

  <dialog class="modal-dialog glass-card" id="weekly-budget-dialog">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3>${svgIconLabel("edit", "Set / Update Weekly Budget")}</h3>
        <button type="button" class="modal-close-btn" id="weekly-budget-close" aria-label="Close">${svgIcon("close", { size: 16 })}</button>
      </div>
      <p class="modal-dialog-caption">Top up nominal baru ditambahkan ke Running Balance, dan jadi acuan budget mingguan berikutnya.</p>
      <form method="POST" action="/dashboard/spending/topup">
        <input type="number" name="amount" placeholder="e.g. 500000" required>
        <button type="submit">Save</button>
      </form>
      ${autodebitHtml(autodebit)}
    </div>
  </dialog>

  <dialog class="modal-dialog glass-card" id="txn-edit-dialog">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3>${svgIconLabel("edit", "Edit Transaction")}</h3>
        <button type="button" class="modal-close-btn" id="txn-edit-close" aria-label="Close">${svgIcon("close", { size: 16 })}</button>
      </div>
      <form method="POST" id="txn-edit-form" class="txn-edit-form">
        <label>Description<input type="text" name="description" required></label>
        <label>Amount (Rp)<input type="number" name="amount" min="1" inputmode="numeric" required></label>
        <label>Date<input type="date" name="date" max="${todayDateKey}" required></label>
        ${paymentSelect(accounts)}
        <input type="hidden" name="orig_date">
        <button type="submit">Save changes</button>
      </form>
      <form method="POST" id="txn-delete-form" class="txn-delete-form">
        <button type="submit" class="txn-delete-btn" id="txn-delete-btn">${svgIconLabel("trash", "Delete transaction", { size: 15 })}</button>
      </form>
      <p class="modal-dialog-caption txn-edit-note">Running balance for later transactions is recalculated automatically.</p>
    </div>
  </dialog>

  ${progressFormScript([
    { formId: "expense-photo-form", submitId: "expense-photo-submit", progressId: "expense-photo-progress", loadingLabel: "Reading receipt..." },
  ])}
  ${segmentedTabsScript()}
  ${txnFilterScript()}
  ${freqChipScript()}
  ${weeklyBudgetDialogScript()}
  ${txnEditDialogScript()}
</body>
</html>`;
}
