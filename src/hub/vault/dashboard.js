import { DASHBOARD_CSS, escapeHtml, navHeader, faviconLink, svgIcon, bottomNavHtml } from "../../shared/dashboard-layout.js";
import { isLedgerAccount, accountSelect } from "./accounts.js";
import { ACCOUNT_KINDS } from "./supabase.js";

function formatRupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

// Beda sama formatRupiah biasa - tanda minus ditaruh di depan "Rp", bukan nyempil di antara "Rp"
// dan angkanya ("Rp-202.000" kebaca aneh, "-Rp202.000" kebaca normal kayak konvensi mata uang).
function formatRupiahSigned(amount) {
  return `${amount < 0 ? "-" : ""}${formatRupiah(Math.abs(amount))}`;
}

// CSS khusus halaman Vault - semua ikon SVG inline (svgIcon), nggak ada emoji/PNG lagi.
// Warna segmen breakdown di-hardcode (bukan var tema) biar tetap kebaca di light & dark.
const VAULT_PAGE_CSS = `
  .vault-hero { padding: 18px; border-radius: 18px; margin-bottom: 12px; }
  .vault-hero-label { font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: .06em; }
  .vault-hero-value { font-size: 30px; font-weight: 700; line-height: 1.15; margin: 4px 0 2px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .vault-hero-sub { font-size: 12px; color: var(--text-dim); }
  .vault-bar { display: flex; height: 10px; border-radius: 999px; overflow: hidden; background: var(--glass-list-border); margin: 14px 0 12px; }
  .vault-bar > span { display: block; height: 100%; }
  .vault-breakdown { display: flex; flex-direction: column; gap: 7px; }
  .vault-breakdown-row { display: flex; align-items: center; gap: 8px; font-size: 13px; }
  .vault-breakdown-row .lbl { flex: 1; color: var(--text-muted); }
  .vault-breakdown-row .amt { font-weight: 600; font-variant-numeric: tabular-nums; }
  .vault-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
  .seg-savings { background: #7c55c9; }
  .seg-topups { background: #2f72c4; }
  .seg-bills { background: #d0642f; }
  .seg-other { background: #c9485f; }
  .seg-left { background: #23905a; }

  .vault-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 8px; }
  .vault-stat { padding: 14px; border-radius: 16px; display: flex; align-items: center; gap: 12px; min-width: 0; color: var(--text); text-decoration: none; }
  .vault-stat > div { min-width: 0; }
  .vault-stat .icon-badge { flex-shrink: 0; }
  .vault-stat-sub { font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  a.vault-stat:hover { border-color: var(--border-hover) !important; }
  .vault-stat .icon-badge { width: 32px; height: 32px; border-radius: 10px; }
  .vault-stat-label { font-size: 12px; color: var(--text-muted); }
  .vault-stat-value { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }

  .vault-section { padding: 16px; border-radius: 18px; margin-top: 14px; }
  .vault-section-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
  .vault-section-head .icon-badge { width: 34px; height: 34px; border-radius: 10px; }
  .vault-section-title { font-size: 15px; font-weight: 600; }
  .vault-section-sub { font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }

  .vault-add { border: 1px dashed var(--border-hover); border-radius: 12px; padding: 0 12px; margin-bottom: 10px; }
  .vault-add > summary {
    list-style: none; cursor: pointer; display: flex; align-items: center; gap: 8px;
    padding: 10px 0; font-size: 13px; font-weight: 600; color: var(--accent-light);
  }
  .vault-add > summary::-webkit-details-marker { display: none; }
  .vault-add > summary .svg-icon { margin: 0; transition: transform .15s ease; }
  .vault-add[open] > summary .svg-icon { transform: rotate(45deg); }
  .vault-add[open] { padding-bottom: 12px; }
  .vault-add form { margin: 0; }
  .vault-add .vault-btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .glass-card form button.vault-btn-ghost { background: transparent; border: 1px solid var(--border); color: var(--text); font-weight: 500; }
  .vault-subtle-toggle { margin-top: 10px; }
  .vault-subtle-toggle > summary { list-style: none; cursor: pointer; font-size: 12px; color: var(--text-muted); }
  .vault-subtle-toggle > summary::-webkit-details-marker { display: none; }
  .vault-subtle-toggle > summary:hover { color: var(--text); }
  .vault-subtle-toggle[open] > summary { margin-bottom: 8px; }

  .vault-list { padding: 0; }
  .vault-amt-in { color: var(--success); }
  .vault-amt-out { color: var(--text); }

  .bill-row { padding: 12px 0; border-bottom: 1px solid rgba(140, 122, 107, 0.12); }
  .bill-row:last-child { border-bottom: none; padding-bottom: 0; }
  .bill-row:first-child { padding-top: 0; }
  .bill-head { display: flex; align-items: center; gap: 12px; }
  .bill-main { flex: 1; min-width: 0; }
  .bill-name { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
  .bill-meta { font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  .bill-installment { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .bill-installment label { font-size: 12px; color: var(--text-muted); }
  .bill-installment input { margin-top: 4px; }
  .bill-progress { margin-top: 10px; }
  .bill-pill { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .bill-pill .svg-icon { margin: 0; }
  .bill-pill-paid { background: var(--success-bg); color: var(--success-text); }
  .bill-pill-due { background: var(--danger-tint-bg); color: var(--warning); }
  .bill-pay { display: flex; gap: 8px; margin-top: 10px; }
  .bill-pay input[type="number"] { margin: 0 !important; flex: 1; min-width: 0; }
  .glass-card .bill-pay button { width: auto; white-space: nowrap; padding: 9px 14px; }
  .bill-actions { display: flex; gap: 14px; margin-top: 8px; }
  .bill-actions details { flex: 1; }
  .bill-actions summary { list-style: none; cursor: pointer; font-size: 12px; color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px; }
  .bill-actions summary::-webkit-details-marker { display: none; }
  .bill-actions summary .svg-icon { margin: 0; }
  .bill-edit-body { margin-top: 8px; }
  .glass-card .bill-delete button { background: transparent; border: 1px solid var(--danger-light); color: var(--danger); font-weight: 500; margin-top: 6px; }
  .glass-card .bill-delete button:hover { background: var(--danger-bg); filter: none; }

  .vault-actions { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
  .vault-action { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px; text-decoration: none; color: var(--text); font-size: 12px; font-weight: 600; text-align: center; }
  .vault-action .svg-icon { margin: 0; color: var(--accent-light); }
  .vault-section { scroll-margin-top: 12px; }
  .bill-row:last-child { margin-bottom: 14px; }
  .vault-help { font-size: 13px; color: var(--text-muted); margin: 0 0 12px; line-height: 1.45; }
  .vault-help-btn { margin-left: auto; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0; border: 1.5px solid var(--border); border-radius: 8px; background: transparent; color: var(--accent-light); font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
  .vault-guide { margin: 0; font-size: 13px; line-height: 1.5; }
  .vault-guide dt { font-weight: 700; color: var(--accent-light); }
  .vault-guide dd { margin: 2px 0 12px; color: var(--text); }
  .vault-guide dd span { display: block; color: var(--text-muted); }
  .vault-more > summary { list-style: none; cursor: pointer; padding: 8px 0; font-size: 13px; color: var(--text-muted); }
  .vault-more > summary::-webkit-details-marker { display: none; }
  .vault-more > summary::before { content: "▸ "; }
  .vault-more[open] > summary::before { content: "▾ "; }
  .vault-breakdown-total { border-top: 1px solid rgba(255, 255, 255, .15); padding-top: 8px; margin-top: 2px; }

  .alloc-warn { font-size: 13px; color: var(--danger); margin-bottom: 10px; }
  .alloc-group { padding: 12px 0; border-top: 1px dashed var(--border); }
  .alloc-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 14px; font-weight: 600; }
  .alloc-head .amt { font-size: 13px; white-space: nowrap; font-variant-numeric: tabular-nums; text-align: right; }
  .alloc-track { height: 8px; border-radius: 4px; overflow: hidden; background: var(--glass-list-border); margin: 8px 0 5px; }
  .alloc-track > span { display: block; height: 100%; }
  .alloc-status { font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  .alloc-status.over { color: var(--danger); }
  .alloc-item > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 8px; padding: 7px 0; font-size: 13px; }
  .alloc-item > summary::-webkit-details-marker { display: none; }
  .alloc-item > summary .svg-icon { margin: 0; color: var(--text-muted); }
  .alloc-item .nm { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .alloc-item .amt { font-variant-numeric: tabular-nums; }
  .acct-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 12px 0; }
  .acct-item { min-width: 0; border: 1.5px solid var(--border); border-radius: 8px; background: var(--surface-hover); }
  .acct-item.is-main, .acct-item[open] { grid-column: 1 / -1; }
  .acct-item.is-main, .acct-item[open], .acct-item:hover { border-color: var(--border-hover); }
  .acct-item > summary { list-style: none; cursor: pointer; padding: 12px; }
  .acct-item > summary::-webkit-details-marker { display: none; }
  .acct-item .svg-icon { margin: 0; }
  .acct-top { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; }
  .acct-top > .svg-icon:first-child { color: var(--accent-light); flex-shrink: 0; }
  .acct-top .nm { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .acct-top > .svg-icon:last-child { color: var(--text-muted); flex-shrink: 0; }
  .acct-amt { margin-top: 8px; font-family: var(--hx-title); font-size: 22px; line-height: 1.1; letter-spacing: .03em; overflow-wrap: anywhere; }
  .acct-item.is-main .acct-amt { font-size: 30px; color: var(--accent-light); }
  .acct-item .acct-amt.neg { color: var(--danger); }
  .acct-kind { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
  .acct-edit { padding: 0 12px 12px; }
  .acct-diff { margin: 0 0 12px; padding: 8px 12px; border-left: 3px solid var(--border-hover); background: var(--surface-hover); font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  .plan-moves { margin: 8px 0 12px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; font-size: 13px; }
  .plan-moves div { display: flex; justify-content: space-between; gap: 10px; padding: 3px 0; }
  .plan-moves .amt { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .glass-card .bill-pay { flex-wrap: wrap; }
  .glass-card.vault-section .bill-pay select { margin-bottom: 0; }
  .glass-card.vault-section form select {
    width: 100%; box-sizing: border-box; padding: 10px 30px 10px 12px; margin-bottom: 8px; font: inherit; font-size: 14px;
    background-color: var(--surface-hover); color: var(--text); border: 1.5px solid var(--border); border-radius: 6px;
  }
`;

// Skin "Heist / Safe-Cracker": noir, emas, merah alarm. Hero = pintu brankas (selalu gelap,
// dial berputar + laser scan), kartu = panel baja berpaku, tagihan lunas = cap "Paid". Temanya cuma visual, teks UI sengaja pakai istilah biasa.
const VAULT_HEIST_CSS = `
  :root {
    --hx-bg: #e7ebf0; --hx-grid: rgba(38, 92, 168, .10); --hx-card: #f8f9fb; --hx-card-2: #eef1f5;
    --hx-ink: #161a22; --hx-dim: #5b6372; --hx-edge: #bcc4cf; --hx-rivet: #9aa3b0;
    --hx-gold: #a87a0c; --hx-gold-2: #d4a52a; --hx-red: #d42b35; --hx-green: #1d8656;
    --hx-title: "Bebas Neue", "Oswald", Impact, sans-serif;
    --hx-type: "Special Elite", "Courier New", monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --hx-bg: #0b0d11; --hx-grid: rgba(242, 193, 78, .05); --hx-card: #151820; --hx-card-2: #1c2029;
      --hx-ink: #ece6d6; --hx-dim: #8f97a6; --hx-edge: #2b303c; --hx-rivet: #3c4350;
      --hx-gold: #f2c14e; --hx-gold-2: #ffd772; --hx-red: #ff4b55; --hx-green: #3ccf8e;
    }
  }
  :root[data-theme="dark"] {
    --hx-bg: #0b0d11; --hx-grid: rgba(242, 193, 78, .05); --hx-card: #151820; --hx-card-2: #1c2029;
    --hx-ink: #ece6d6; --hx-dim: #8f97a6; --hx-edge: #2b303c; --hx-rivet: #3c4350;
    --hx-gold: #f2c14e; --hx-gold-2: #ffd772; --hx-red: #ff4b55; --hx-green: #3ccf8e;
  }
  body {
    --bg: var(--hx-bg); --surface: var(--hx-card); --surface-hover: var(--hx-card-2);
    --text: var(--hx-ink); --text-muted: var(--hx-dim); --text-dim: var(--hx-dim);
    --border: var(--hx-edge); --border-hover: var(--hx-gold);
    --accent: var(--hx-gold); --accent-light: var(--hx-gold); --accent-deep: var(--hx-card-2);
    --success: var(--hx-green); --warning: var(--hx-red); --danger: var(--hx-red);
    --glass-list-bg: var(--hx-card); --glass-list-border: var(--hx-edge);
    background-image:
      linear-gradient(var(--hx-grid) 1px, transparent 1px),
      linear-gradient(90deg, var(--hx-grid) 1px, transparent 1px);
    background-size: 26px 26px;
  }

  /* Header */
  header h1 { font-family: var(--hx-title); font-weight: 400; font-size: 36px; letter-spacing: .08em; }
  .header-icon-badge {
    border-radius: 50% !important; background: radial-gradient(circle, #2a2f3a 0 45%, #11141a 46%) !important;
    color: var(--hx-gold-2) !important; border: 2px solid var(--hx-gold-2); box-shadow: 0 0 0 2px #11141a, 0 0 14px rgba(242, 193, 78, .35);
    animation: hx-spin-in 1.2s cubic-bezier(.3, .7, .3, 1) both;
  }

  /* Toggle = saklar lampu ON / OFF */
  .theme-toggle-track {
    width: 70px; height: 30px; border-radius: 6px; box-sizing: border-box; flex-shrink: 0;
    background: #f6f1e2; border: 2px solid #2a2f3a; box-shadow: inset 0 2px 0 rgba(0,0,0,.08);
  }
  .theme-toggle-track::before {
    content: "ON"; position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
    font: 400 16px/1 var(--hx-title); letter-spacing: .1em; color: #8a6a12;
  }
  .theme-toggle-thumb {
    top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 4px; font-size: 0;
    background: var(--hx-gold-2); box-shadow: 0 0 10px rgba(242, 193, 78, .9);
  }
  :root[data-theme="dark"] .theme-toggle-track { background: #11141a; border-color: #3c4350; }
  :root[data-theme="dark"] .theme-toggle-track::before { content: "OFF"; left: 8px; right: auto; color: #6f7684; }
  :root[data-theme="dark"] .theme-toggle-thumb { transform: translateX(40px); background: #3c4350; box-shadow: none; }

  /* Kartu = panel baja berpaku di 4 sudut */
  .glass-card:not(.bottom-nav) {
    background:
      radial-gradient(circle at 9px 9px, var(--hx-rivet) 2px, transparent 2.6px),
      radial-gradient(circle at calc(100% - 9px) 9px, var(--hx-rivet) 2px, transparent 2.6px),
      radial-gradient(circle at 9px calc(100% - 9px), var(--hx-rivet) 2px, transparent 2.6px),
      radial-gradient(circle at calc(100% - 9px) calc(100% - 9px), var(--hx-rivet) 2px, transparent 2.6px),
      var(--hx-card) !important;
    border: 1.5px solid var(--hx-edge) !important; border-radius: 10px !important;
    box-shadow: 0 12px 26px -16px rgba(0, 0, 0, .55) !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }

  .glass-card.vault-guide-dialog:not(.bottom-nav) { background: var(--hx-card) !important; border: 1.5px solid var(--hx-edge) !important; }

  /* Masuk berurutan dari bawah */
  .container > * { animation: hx-rise .6s cubic-bezier(.2, .8, .2, 1) both; }
  .container > *:nth-child(2) { animation-delay: .08s; }
  .container > *:nth-child(3) { animation-delay: .16s; }
  .container > *:nth-child(4) { animation-delay: .24s; }
  .container > *:nth-child(5) { animation-delay: .32s; }
  .container > *:nth-child(6) { animation-delay: .40s; }
  .container > *:nth-child(7) { animation-delay: .48s; }
  .container > *:nth-child(8) { animation-delay: .56s; }
  .container > *:nth-child(9) { animation-delay: .64s; }

  /* HERO = pintu brankas (gelap di kedua tema) */
  .vault-hero { position: relative; overflow: hidden; }
  .glass-card.vault-hero {
    background:
      radial-gradient(circle at 10px 10px, #4a4f5b 2.2px, transparent 2.8px),
      radial-gradient(circle at calc(100% - 10px) 10px, #4a4f5b 2.2px, transparent 2.8px),
      radial-gradient(circle at 10px calc(100% - 10px), #4a4f5b 2.2px, transparent 2.8px),
      radial-gradient(circle at calc(100% - 10px) calc(100% - 10px), #4a4f5b 2.2px, transparent 2.8px),
      repeating-linear-gradient(90deg, rgba(255,255,255,.018) 0 2px, transparent 2px 5px),
      linear-gradient(150deg, #232834 0%, #12151c 60%, #0c0e13 100%) !important;
    border: 2px solid #3a3424 !important;
    box-shadow: inset 0 0 0 4px #12151c, inset 0 0 0 5px rgba(242, 193, 78, .25), 0 16px 30px -14px rgba(0,0,0,.7) !important;
  }
  .vault-hero::after {
    content: ""; position: absolute; left: -10%; right: -10%; top: 0; height: 2px; pointer-events: none;
    background: linear-gradient(90deg, transparent, #ff3b47 20%, #ff3b47 80%, transparent);
    box-shadow: 0 0 10px 2px rgba(255, 59, 71, .6);
    animation: hx-laser 5s ease-in-out 1.6s infinite both;
  }
  .vault-hero-top { display: flex; align-items: center; gap: 14px; }
  .vault-hero-main { flex: 1; min-width: 0; }
  .vault-hero-label { font-family: var(--hx-type); color: #c9b88a; letter-spacing: .08em; }
  .vault-hero-value {
    font-family: var(--hx-title); font-weight: 400; font-size: 44px; letter-spacing: .03em; line-height: 1;
    color: #f5d77a; margin: 6px 0 4px; text-shadow: 0 0 18px rgba(242, 193, 78, .35);
  }
  .vault-hero-value.text-danger-soft { color: #ff6b73; text-shadow: 0 0 18px rgba(255, 75, 85, .4); animation: hx-alarm 1.4s ease-in-out infinite; }
  .vault-hero-sub { font-family: var(--hx-type); color: #9aa1ad; }
  .vault-hero .vault-breakdown-row .lbl { color: #b7bcc6; font-family: var(--hx-type); font-size: 12px; }
  .vault-hero .vault-breakdown-row .amt { color: #ece6d6; }
  .vault-hero .vault-breakdown-row { animation: hx-rise .45s ease both; }
  .vault-hero .vault-breakdown-row:nth-child(1) { animation-delay: .9s; }
  .vault-hero .vault-breakdown-row:nth-child(2) { animation-delay: 1s; }
  .vault-hero .vault-breakdown-row:nth-child(3) { animation-delay: 1.1s; }
  .vault-hero .vault-breakdown-row:nth-child(4) { animation-delay: 1.2s; }

  /* Dial kombinasi */
  .vault-dial { position: relative; width: 76px; height: 76px; flex-shrink: 0; }
  .vault-dial::before {
    content: ""; position: absolute; top: -7px; left: 50%; transform: translateX(-50%); z-index: 2;
    border: 6px solid transparent; border-top: 8px solid #ff3b47; filter: drop-shadow(0 0 4px rgba(255,59,71,.8));
  }
  .vault-dial-face {
    position: absolute; inset: 0; border-radius: 50%;
    background:
      radial-gradient(circle closest-side, #3a404c 0 30%, #0c0e13 31% 34%, #1b1f27 35% 66%, transparent 67%),
      repeating-conic-gradient(#f2c14e 0 2deg, transparent 2deg 12deg),
      #1b1f27;
    border: 3px solid #b99236;
    box-shadow: 0 0 0 3px #0c0e13, 0 0 0 4px rgba(242, 193, 78, .3), 0 8px 16px rgba(0,0,0,.6);
    animation: hx-dial 2.2s cubic-bezier(.35, .7, .3, 1) .3s both;
  }
  .vault-dial-face i {
    position: absolute; top: 50%; left: 50%; width: 46%; height: 6px; border-radius: 3px;
    background: linear-gradient(#ffd772, #b99236); transform: translate(-50%, -50%);
  }
  .vault-dial-face i::after {
    content: ""; position: absolute; top: 50%; left: 50%; width: 6px; height: 280%; border-radius: 3px;
    background: linear-gradient(90deg, #ffd772, #b99236); transform: translate(-50%, -50%);
  }
  .vault-dial-led {
    position: absolute; right: -2px; bottom: 2px; width: 11px; height: 11px; border-radius: 50%;
    border: 2px solid #0c0e13; background: #ff3b47; box-shadow: 0 0 8px #ff3b47;
    animation: hx-unlock .3s ease 2.5s both, hx-led 2s ease-in-out 2.8s infinite;
  }

  /* Bar = batangan emas yang tumbuh */
  .vault-bar { height: 14px; border-radius: 4px; background: #07080b; box-shadow: inset 0 0 0 1px #2b303c; padding: 2px; gap: 2px; box-sizing: border-box; }
  .vault-bar > span {
    border-radius: 2px; transform-origin: left center; animation: hx-grow .9s cubic-bezier(.2, .8, .2, 1) both;
    background-image: linear-gradient(180deg, rgba(255,255,255,.45), rgba(255,255,255,0) 50%, rgba(0,0,0,.25)) !important;
  }
  .vault-bar > span:nth-child(1) { animation-delay: .6s; }
  .vault-bar > span:nth-child(2) { animation-delay: .75s; }
  .vault-bar > span:nth-child(3) { animation-delay: .9s; }
  .vault-bar > span:nth-child(4) { animation-delay: 1.05s; }
  .vault-bar > span:nth-child(5) { animation-delay: 1.2s; }
  .seg-savings { background-color: #e0b03c; }
  .seg-topups { background-color: #5b8fd6; }
  .seg-bills { background-color: #e0703a; }
  .seg-other { background-color: #e04654; }
  .seg-left { background-color: #2fbf7c; }
  .vault-dot { border-radius: 2px; transform: rotate(45deg); }

  /* Stat = kotak deposit */
  .vault-stat-label { font-family: var(--hx-type); }
  .vault-stat-value { font-family: var(--hx-title); font-weight: 400; font-size: 24px; letter-spacing: .03em; color: var(--hx-gold); }
  .vault-stat .icon-badge, .vault-section-head .icon-badge {
    border-radius: 8px; background: var(--hx-card-2); color: var(--hx-gold); border: 1.5px solid var(--hx-edge);
  }
  .vault-stat .icon-badge { animation: hx-bob 3s ease-in-out infinite; }
  .vault-stat:nth-child(2) .icon-badge { animation-delay: -1.5s; }

  /* Section = berkas kasus */
  .vault-section-title { font-family: var(--hx-title); font-weight: 400; font-size: 24px; letter-spacing: .06em; line-height: 1; }
  .vault-section-sub { font-family: var(--hx-type); }

  /* Toggle tambah */
  .vault-add { border: 1.5px dashed var(--hx-edge); border-radius: 8px; transition: border-color .2s; }
  .vault-add:hover, .vault-add[open] { border-color: var(--hx-gold); }
  .vault-add > summary { color: var(--hx-gold); font-family: var(--hx-title); font-weight: 400; font-size: 17px; letter-spacing: .08em; }
  .vault-add[open] > form, .vault-add[open] > details { animation: hx-drop .35s ease both; }

  /* Input & tombol */
  .glass-card form input[type="text"], .glass-card form input[type="number"] {
    background: var(--hx-card-2); border: 1.5px solid var(--hx-edge); border-radius: 6px; color: var(--hx-ink);
    transition: border-color .2s, box-shadow .2s;
  }
  .glass-card form input[type="text"]:focus, .glass-card form input[type="number"]:focus {
    outline: none; border-color: var(--hx-gold); box-shadow: 0 0 0 3px color-mix(in srgb, var(--hx-gold) 22%, transparent);
  }
  .glass-card form button {
    position: relative; overflow: hidden; border-radius: 6px; color: #1a1406;
    background: linear-gradient(180deg, #ffd772, #d9a832) !important; box-shadow: inset 0 -2px 0 rgba(0,0,0,.2);
    font-family: var(--hx-title); font-weight: 400; font-size: 17px; letter-spacing: .1em;
    transition: transform .1s ease;
  }
  .glass-card form button::after {
    content: ""; position: absolute; top: 0; left: -60%; width: 40%; height: 100%; pointer-events: none;
    background: linear-gradient(100deg, transparent, rgba(255,255,255,.7), transparent); transform: skewX(-20deg);
  }
  .glass-card form button:hover::after, .glass-card form button:focus-visible::after { animation: hx-shine .7s ease; }
  .glass-card form button:active { transform: translateY(1px) scale(.98); }
  .glass-card form button.vault-btn-ghost, .glass-card .bill-delete button {
    background: transparent !important; box-shadow: none; border: 1.5px solid var(--hx-edge); color: var(--hx-ink);
  }
  .glass-card .bill-delete button { border-color: var(--hx-red); color: var(--hx-red); }

  /* List */
  .activity-icon { background: var(--hx-card-2); color: var(--hx-gold); border: 1.5px solid var(--hx-edge); border-radius: 8px; }
  .activity-title { font-weight: 600; font-variant-numeric: tabular-nums; }
  .activity-subtitle, .activity-time, .empty-state, .bill-meta { font-family: var(--hx-type); }
  .vault-amt-in { color: var(--hx-green); }
  .recent-card-list .activity-row, .bill-row { border-bottom: 1px dashed var(--hx-edge); }
  .recent-card-list .activity-row:last-child, .bill-row:last-child { border-bottom: none; }
  .recent-card-list .activity-row { transition: transform .2s ease; }
  .recent-card-list .activity-row:hover { transform: translateX(4px); }

  /* Tagihan: Unpaid = alarm berkedip, Paid = cap stempel */
  .bill-name { font-family: var(--hx-title); font-weight: 400; font-size: 19px; letter-spacing: .05em; }
  .bill-pill { font-family: var(--hx-type); font-weight: 400; text-transform: uppercase; letter-spacing: .08em; }
  .bill-pill-due { background: color-mix(in srgb, var(--hx-red) 12%, transparent); color: var(--hx-red); border: 1.5px solid var(--hx-red); border-radius: 4px; }
  .bill-pill-due .svg-icon { animation: hx-blink 1.1s steps(2, start) infinite; }
  .bill-pill-paid {
    background: transparent; color: var(--hx-green); border: 2px solid var(--hx-green); border-radius: 4px;
    transform: rotate(-8deg); animation: hx-stamp .5s cubic-bezier(.3, 1.6, .5, 1) .7s both;
  }
  .bill-actions summary { font-family: var(--hx-type); }

  .flash { border-radius: 6px; border-left: 4px solid var(--hx-gold); font-family: var(--hx-type); animation: hx-drop .4s ease both; }

  /* Bottom nav = panel baja gelap, tab aktif emas */
  .bottom-nav, .bottom-nav.glass-card {
    background: linear-gradient(180deg, #1b1f27, #0e1015) !important; border: 1.5px solid #3a3424 !important;
    border-radius: 12px !important; box-shadow: 0 10px 24px -10px rgba(0,0,0,.7) !important;
    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .bottom-nav a { color: #9aa1ad; }
  .bottom-nav a:hover { color: #ffd772; }
  .bottom-nav a.active { background: linear-gradient(180deg, #ffd772, #d9a832); color: #1a1406; border-radius: 8px; }

  @keyframes hx-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @keyframes hx-drop { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
  @keyframes hx-spin-in { from { transform: rotate(-270deg) scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes hx-dial {
    0% { transform: rotate(-420deg); }
    45% { transform: rotate(80deg); }
    70% { transform: rotate(-35deg); }
    88% { transform: rotate(12deg); }
    100% { transform: rotate(0deg); }
  }
  @keyframes hx-unlock { to { background: #3ccf8e; box-shadow: 0 0 10px #3ccf8e; } }
  @keyframes hx-led { 50% { box-shadow: 0 0 2px #3ccf8e; } }
  @keyframes hx-laser {
    0% { top: 0; opacity: 0; }
    10% { opacity: .9; }
    50% { top: calc(100% - 2px); opacity: .9; }
    60% { opacity: 0; }
    100% { top: calc(100% - 2px); opacity: 0; }
  }
  @keyframes hx-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @keyframes hx-alarm { 50% { text-shadow: 0 0 4px rgba(255, 75, 85, .2); opacity: .8; } }
  @keyframes hx-bob { 50% { transform: translateY(-3px); } }
  @keyframes hx-blink { to { visibility: hidden; } }
  @keyframes hx-stamp {
    from { transform: rotate(-8deg) scale(2.4); opacity: 0; }
    to { transform: rotate(-8deg) scale(1); opacity: 1; }
  }
  @keyframes hx-shine { to { left: 130%; } }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
    .vault-dial-led { background: #3ccf8e; box-shadow: 0 0 8px #3ccf8e; }
  }
`;

function badge(icon, size = 17) {
  return `<span class="icon-badge">${svgIcon(icon, { size })}</span>`;
}

function rowHtml({ icon, title, titleClass = "", note, dateLabel }) {
  return `<div class="activity-row">
    <div class="activity-icon">${svgIcon(icon, { size: 17 })}</div>
    <div class="activity-main">
      <div class="activity-title ${titleClass}">${title}</div>
      ${note ? `<div class="activity-subtitle">${escapeHtml(note)}</div>` : ""}
    </div>
    <div class="activity-time">${dateLabel}</div>
  </div>`;
}

function incomeRow(entry) {
  return rowHtml({ icon: "arrowDownLeft", title: `+${formatRupiah(entry.amount)}`, titleClass: "vault-amt-in", note: entry.note, dateLabel: entry.dateLabel });
}

function expenseRow(entry) {
  return rowHtml({ icon: "arrowUpRight", title: `-${formatRupiah(entry.amount)}`, titleClass: "vault-amt-out", note: entry.note, dateLabel: entry.dateLabel });
}

const SAVINGS_TYPE_META = {
  withdrawal: { icon: "arrowUpRight", sign: "-", label: "Withdrawal" },
  deposit: { icon: "piggyBank", sign: "+", label: "Deposit" },
  opening_balance: { icon: "flag", sign: "+", label: "Starting balance" },
};

function savingsRow(entry) {
  const meta = SAVINGS_TYPE_META[entry.type] || SAVINGS_TYPE_META.deposit;
  return rowHtml({
    icon: meta.icon,
    title: `${meta.sign}${formatRupiah(entry.amount)} <span style="color:var(--text-muted);font-weight:400;">· ${meta.label}</span>`,
    note: entry.note,
    dateLabel: entry.dateLabel,
  });
}

const attr = (value) => escapeHtml(String(value ?? "")).replace(/"/g, "&quot;");

function billRowHtml(bill, accounts) {
  const status = bill.paidOff
    ? `<span class="bill-pill bill-pill-paid">${svgIcon("check", { size: 12 })}Paid off</span>`
    : bill.paid
    ? `<span class="bill-pill bill-pill-paid">${svgIcon("check", { size: 12 })}Paid</span>`
    : `<span class="bill-pill bill-pill-due">${svgIcon("alertCircle", { size: 12 })}Unpaid</span>`;

  const meta = bill.paid
    ? `Paid ${formatRupiah(bill.paid.amount)}`
    : `Usually ${bill.defaultAmount != null ? formatRupiah(bill.defaultAmount) : "—"}`;

  const left = bill.installmentTotal - bill.installmentPaid;
  const progress = bill.installmentTotal
    ? `<div class="bill-progress">
        <div class="alloc-track" role="img" aria-label="${bill.installmentPaid} of ${bill.installmentTotal} payments made"><span class="seg-left" style="width:${((bill.installmentPaid / bill.installmentTotal) * 100).toFixed(2)}%"></span></div>
        <div class="alloc-status">${bill.installmentPaid}/${bill.installmentTotal} paid${left > 0 ? ` · ${bill.defaultAmount ? `${formatRupiah(left * bill.defaultAmount)} left · ` : ""}${left} more month${left === 1 ? "" : "s"}` : ""}</div>
      </div>`
    : "";

  const payForm = !bill.paid && !bill.paidOff
    ? `<form class="bill-pay" method="POST" action="/hub/vault/bills/${bill.id}/pay">
         ${accountSelect(accounts, { label: "Pay from" })}
         <input type="number" id="pay-${bill.id}" name="amount" aria-label="Amount paid (Rp)" placeholder="Amount paid, e.g. ${bill.defaultAmount ?? "0"}">
         <button type="submit">Mark paid</button>
       </form>`
    : "";

  return `<div class="bill-row">
    <div class="bill-head">
      <div class="activity-icon">${svgIcon("receipt", { size: 17 })}</div>
      <div class="bill-main">
        <div class="bill-name">${escapeHtml(bill.name)}</div>
        <div class="bill-meta">${meta}</div>
      </div>
      ${status}
    </div>
    ${progress}
    ${payForm}
    <div class="bill-actions">
      <details>
        <summary>${svgIcon("edit", { size: 12 })}Edit</summary>
        <div class="bill-edit-body">
          <form method="POST" action="/hub/vault/bills/${bill.id}/update">
            <input type="text" name="name" value="${escapeHtml(bill.name)}" required>
            <input type="number" name="default_amount" placeholder="Default amount" value="${bill.defaultAmount ?? ""}">
            <div class="bill-installment">
              <label>Total payments<input type="number" name="installment_total" min="1" step="1" aria-label="Total payments" placeholder="e.g. 15" value="${bill.installmentTotal ?? ""}"></label>
              <label>Already paid<input type="number" name="installment_paid" min="0" step="1" aria-label="Payments already made" placeholder="e.g. 1" value="${bill.installmentTotal ? bill.installmentPaid : ""}"></label>
            </div>
            <button type="submit">Save</button>
          </form>
          <form class="bill-delete" method="POST" action="/hub/vault/bills/${bill.id}/delete">
            <button type="submit">Delete bill</button>
          </form>
        </div>
      </details>
    </div>
  </div>`;
}

function addToggle(label, innerHtml) {
  return `<details class="vault-add">
    <summary>${svgIcon("plus", { size: 16 })}${label}</summary>
    ${innerHtml}
  </details>`;
}

function breakdownHtml({ monthlyIncome, monthlySavingsNet, monthlyTopupTotal, monthlyBillsPaidTotal, monthlyMiscExpenseTotal, remainingBalance }) {
  const items = [
    { key: "savings", label: monthlySavingsNet < 0 ? "Taken from savings" : "Moved to savings", value: monthlySavingsNet },
    { key: "topups", label: "Daily spending", value: monthlyTopupTotal },
    { key: "bills", label: "Bills paid", value: monthlyBillsPaidTotal },
    { key: "other", label: "Other expenses", value: monthlyMiscExpenseTotal },
  ];
  // remainingBalance itu all-time, jadi selisihnya = sisa/minus bawaan siklus sebelumnya
  const carriedOver = remainingBalance - (monthlyIncome - items.reduce((sum, i) => sum + i.value, 0));
  const plainRow = (label, value, cls = "") => `<div class="vault-breakdown-row ${cls}">
        <span class="lbl">${label}</span>
        <span class="amt">${value > 0 ? "+" : ""}${formatRupiahSigned(value)}</span>
      </div>`;

  // Bar proporsional terhadap income - savings net bisa negatif (net withdraw), di-clamp 0 buat bar.
  let bar = "";
  if (monthlyIncome > 0) {
    const segs = [...items, { key: "left", value: remainingBalance }]
      .map((i) => ({ key: i.key, pct: Math.max(0, (i.value / monthlyIncome) * 100) }))
      .filter((s) => s.pct > 0);
    bar = `<div class="vault-bar" role="img" aria-label="Breakdown of this month's income">${segs
      .map((s) => `<span class="seg-${s.key}" style="width:${Math.min(100, s.pct).toFixed(2)}%"></span>`)
      .join("")}</div>`;
  }

  const rows = items
    .map(
      (i) => `<div class="vault-breakdown-row">
        <span class="vault-dot seg-${i.key}"></span>
        <span class="lbl">${i.label}</span>
        <span class="amt">${i.value < 0 ? "+" : "-"}${formatRupiah(Math.abs(i.value))}</span>
      </div>`
    )
    .join("");

  return `${bar}<div class="vault-breakdown">
    ${carriedOver ? plainRow("Carried over from last month", carriedOver) : ""}
    ${plainRow("Income", monthlyIncome)}
    ${rows}
    <div class="vault-breakdown-row vault-breakdown-total"><span class="lbl">Cash left</span><span class="amt">${formatRupiahSigned(remainingBalance)}</span></div>
  </div>`;
}

// Realisasi cuma ada per sumber (Vault nggak nyatet pengeluaran per pos), jadi pos yang
// sumbernya sama digabung di satu progress bar.
const ALLOCATION_GROUPS = [
  { source: "bills", label: "Bills", option: "Bills", seg: "bills", verb: "paid" },
  { source: "topups", label: "Daily needs", option: "Daily needs (Spending)", seg: "topups", verb: "topped up" },
  { source: "misc", label: "Fun & other", option: "Fun & other (Other expenses)", seg: "other", verb: "spent" },
  { source: "savings", label: "Savings", option: "Savings", seg: "savings", verb: "saved" },
  { source: "buffer", label: "Buffer", option: "Buffer (covers overspending)", seg: "left", verb: "used" },
];

// "Rp1.177.000 / 1.500.000" - Rp cukup sekali biar muat sebaris di HP
function formatProgress(actual, planned) {
  return `${formatRupiahSigned(actual)} / ${Math.round(planned).toLocaleString("id-ID")}`;
}

function allocationFields(accounts, item = {}) {
  const name = escapeHtml(item.name ?? "").replace(/"/g, "&quot;");
  return `<input type="text" name="name" aria-label="Allocation name" placeholder="Name, e.g. Food" value="${name}" required>
    <input type="number" name="amount" aria-label="Planned amount (Rp)" placeholder="Planned amount" min="1" step="any" value="${item.amount ?? ""}" required>
    <select name="source" aria-label="Tracked against">${ALLOCATION_GROUPS.map(
      (g) => `<option value="${g.source}"${g.source === item.source ? " selected" : ""}>${g.option}</option>`
    ).join("")}</select>
    ${accountSelect(accounts, { label: "Keep in", none: "No account", selected: item.account_id ?? "", filter: () => true })}`;
}

function allocationItemHtml(item, accounts) {
  return `<details class="alloc-item">
    <summary><span class="nm">${escapeHtml(item.name)}</span><span class="amt">${formatRupiah(item.amount)}</span>${svgIcon("edit", { size: 12 })}</summary>
    <form method="POST" action="/hub/vault/allocations/${item.id}/update">
      ${allocationFields(accounts, item)}
      <button type="submit">Save</button>
    </form>
    <form class="bill-delete" method="POST" action="/hub/vault/allocations/${item.id}/delete">
      <button type="submit">Remove from plan</button>
    </form>
  </details>`;
}

function allocationGroupHtml(group, items, actual, withdrawn, accounts) {
  const planned = items.reduce((sum, i) => sum + Number(i.amount), 0);
  const pct = Math.min(100, Math.max(0, (actual / planned) * 100));
  const diff = planned - actual;
  // nabung lebih dari rencana itu bagus, bukan "over budget"
  const over = diff < 0 && group.source !== "savings";
  const status = diff > 0
    ? `${formatRupiah(diff)} ${group.source === "savings" ? "to go" : "left"}`
    : diff === 0 ? "Right on plan" : `${formatRupiah(-diff)} over plan`;
  const amounts = formatProgress(actual, planned);
  const progress = `<div class="alloc-track" role="img" aria-label="${Math.round(pct)}% of plan ${group.verb}"><span class="seg-${group.seg}" style="width:${pct.toFixed(2)}%"></span></div>
    <div class="alloc-status${over ? " over" : ""}">${status}</div>
    ${withdrawn > 0 ? `<div class="alloc-status">${formatRupiah(withdrawn)} taken out</div>` : ""}`;

  return `<div class="alloc-group">
    <div class="alloc-head"><span>${group.label}</span><span class="amt">${amounts}</span></div>
    ${progress}
    <details class="vault-more">
      <summary>${items.length === 1 ? escapeHtml(items[0].name) : `${items.length} items`} · view or edit</summary>
      ${items.map((i) => allocationItemHtml(i, accounts)).join("")}
    </details>
  </div>`;
}

// Daftar transfer tiap gajian: total rencana per rekening, di luar rekening main
function paydayMovesHtml(allocations, accounts) {
  const main = (accounts || []).find((a) => a.kind === "main");
  if (!main) return "";
  const moves = accounts
    .filter((a) => a.id !== main.id)
    .map((a) => ({
      name: a.name,
      total: allocations.filter((i) => i.account_id === a.id).reduce((sum, i) => sum + Number(i.amount), 0),
    }))
    .filter((m) => m.total > 0);
  if (!moves.length) return "";
  return `<div class="plan-moves">
    <strong>On payday, move from ${escapeHtml(main.name)}</strong>
    ${moves.map((m) => `<div><span>To ${escapeHtml(m.name)}</span><span class="amt">${formatRupiah(m.total)}</span></div>`).join("")}
  </div>`;
}

const ACCOUNT_KIND_META = {
  main: { icon: "banknote", hint: "Main account", option: "Main (salary comes in here)" },
  regular: { icon: "wallet", hint: "Bank or cash", option: "Other bank or cash" },
  spending: { icon: "arrowUpRight", hint: "From Spending", option: "Daily spending, e.g. GoPay (uses Spending balance)" },
  savings: { icon: "piggyBank", hint: "From Savings", option: "Savings (uses total savings)" },
};

function accountItemHtml(account) {
  const { icon, hint } = ACCOUNT_KIND_META[account.kind];
  return `<details class="acct-item${account.kind === "main" ? " is-main" : ""}">
    <summary>
      <div class="acct-top">${svgIcon(icon, { size: 16 })}<span class="nm">${escapeHtml(account.name)}</span>${svgIcon("edit", { size: 12 })}</div>
      <div class="acct-amt${account.balance < 0 ? " neg" : ""}">${formatRupiahSigned(account.balance)}</div>
      <div class="acct-kind">${hint}</div>
    </summary>
    <div class="acct-edit">
    <form method="POST" action="/hub/vault/accounts/${account.id}/update">
      <input type="text" name="name" aria-label="Account name" value="${attr(account.name)}" required>
      ${isLedgerAccount(account) ? `<input type="number" name="balance" step="any" aria-label="Real balance (Rp)" placeholder="Real balance, if different">` : ""}
      <button type="submit">Save</button>
    </form>
    <form class="bill-delete" method="POST" action="/hub/vault/accounts/${account.id}/delete" onsubmit="return confirm('Delete this account? Its balance tracking will be lost.')">
      <button type="submit">Delete account</button>
    </form>
    </div>
  </details>`;
}

function accountsSectionHtml(accounts, remainingBalance, transfersHtml) {
  let sub = "Balance per account";
  let body;
  if (!accounts) {
    body = `<div class="empty-state">Table vault_accounts is missing. Run supabase/schema.sql in Supabase first.</div>`;
  } else {
    const usedKinds = new Set(accounts.map((a) => a.kind));
    const kinds = Object.entries(ACCOUNT_KIND_META).filter(([kind]) => kind === "regular" || !usedKinds.has(kind));
    const ledger = accounts.filter(isLedgerAccount);
    const sorted = ACCOUNT_KINDS.flatMap((kind) => accounts.filter((a) => a.kind === kind));
    if (accounts.length) sub = `${formatRupiahSigned(accounts.reduce((sum, a) => sum + a.balance, 0))} total`;

    // Kalau semua tercatat, jumlah rekening main + regular = Cash left
    const diff = Math.round(ledger.reduce((sum, a) => sum + a.balance, 0) - remainingBalance);
    const diffNote = ledger.length && diff
      ? `<div class="acct-diff">${ledger.map((a) => escapeHtml(a.name)).join(" + ")} is ${formatRupiah(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than Cash left</div>`
      : "";

    const move = ledger.length && accounts.length > 1
      ? addToggle(
          "Move money",
          `<form method="POST" action="/hub/vault/accounts/move">
            ${accountSelect(accounts, { name: "from", label: "From", filter: () => true })}
            ${accountSelect(accounts, { name: "to", label: "To", selected: accounts.find((a) => a.kind !== "main")?.id, filter: () => true })}
            <input type="number" name="amount" aria-label="Amount (Rp)" placeholder="Amount" min="1" step="any" required>
            <input type="text" name="note" aria-label="Note" placeholder="Note (optional)">
            <button type="submit">Move</button>
          </form>`
        )
      : "";

    body = `${move}
      ${accounts.length ? `<div class="acct-grid">${sorted.map(accountItemHtml).join("")}</div>` : `<div class="empty-state">No accounts yet. Start with the one your salary goes into.</div>`}
      ${diffNote}
      ${transfersHtml}
      ${addToggle(
        "Add an account",
        `<form method="POST" action="/hub/vault/accounts">
          <input type="text" name="name" aria-label="Account name" placeholder="Name, e.g. BCA" required>
          <select name="kind" aria-label="Account type">${kinds.map(([kind, m]) => `<option value="${kind}">${m.option}</option>`).join("")}</select>
          <input type="number" name="balance" step="any" aria-label="Balance now (Rp)" placeholder="Balance now (main, bank or cash only)">
          <button type="submit">Save</button>
        </form>`
      )}`;
  }

  return `<section class="glass-card vault-section" id="accounts">
    <div class="vault-section-head">
      ${badge("wallet")}
      <div>
        <div class="vault-section-title">Accounts</div>
        <div class="vault-section-sub">${sub}</div>
      </div>
      ${guideButton("accounts")}
    </div>
    ${body}
  </section>`;
}

function allocationSectionHtml(allocations, monthlyIncome, actuals, savingsWithdrawn, accounts) {
  let sub = "Plan this month's money";
  let body;

  if (!allocations) {
    body = `<div class="empty-state">Table vault_allocations is missing. Run supabase/schema.sql in Supabase first.</div>`;
  } else {
    const total = allocations.reduce((sum, a) => sum + Number(a.amount), 0);
    const unallocated = monthlyIncome - total;
    if (allocations.length) {
      sub = monthlyIncome > 0
        ? `${formatProgress(total, monthlyIncome)} planned`
        : `${formatRupiah(total)} planned · no income logged yet`;
    }
    const warning = monthlyIncome > 0 && unallocated < 0
      ? `<div class="alloc-warn" role="alert">Plan is ${formatRupiah(-unallocated)} over this month's income.</div>`
      : "";
    const free = monthlyIncome > 0 && unallocated > 0 && allocations.length
      ? `<div class="alloc-status">${formatRupiah(unallocated)} not allocated yet</div>`
      : "";
    // Buffer kepake = total yang lewat dari rencana di Bills, Daily needs, dan Fun & other
    const bufferUsed = ["bills", "topups", "misc"].reduce((sum, source) => {
      const planned = allocations.filter((a) => a.source === source).reduce((t, a) => t + Number(a.amount), 0);
      return sum + Math.max(0, (actuals[source] || 0) - planned);
    }, 0);
    const actualFor = { ...actuals, buffer: bufferUsed };
    const groups = ALLOCATION_GROUPS.map((g) => {
      const items = allocations.filter((a) => a.source === g.source);
      return items.length ? allocationGroupHtml(g, items, actualFor[g.source] || 0, g.source === "savings" ? savingsWithdrawn : 0, accounts) : "";
    }).join("");

    body = `<p class="vault-help">Each bar shows how much of the plan is done this month.</p>
      ${warning}
      ${addToggle(
        "Add to plan",
        `<form method="POST" action="/hub/vault/allocations">
          ${allocationFields(accounts)}
          <button type="submit">Save</button>
        </form>`
      )}
      ${free}
      ${paydayMovesHtml(allocations, accounts)}
      ${groups || `<div class="empty-state">No plan yet. Add how much you want to spend or save each month.</div>`}`;
  }

  return `<section class="glass-card vault-section">
    <div class="vault-section-alloc">
      <div class="vault-section-head">
        ${badge("target")}
        <div>
          <div class="vault-section-title">Monthly plan</div>
          <div class="vault-section-sub">${sub}</div>
        </div>
        ${guideButton("plan")}
      </div>
      ${body}
    </div>
  </section>`;
}

// Panduan per section. Sengaja bahasa Indonesia (beda dari UI lain) biar gampang dimengerti,
// nama tombol tetap ditulis persis kayak yang tampil di halaman.
const VAULT_GUIDES = {
  accounts: {
    icon: "wallet",
    title: "Cara pakai Accounts",
    items: [
      ["Untuk apa?", "Melihat saldo tiap rekening, dan mencocokkannya dengan saldo asli.", ""],
      ["Mulai", "Add an account untuk tiap rekening, isi saldo aslinya saat ini.", "Rekening gaji pilih Main. GoPay pilih Daily spending dan tabungan pilih Savings, saldonya terisi otomatis."],
      ["Move money", "Catat setiap kali kamu transfer antar-rekening, isi GoPay, menabung, atau tarik tunai.", "Ke GoPay otomatis jadi top-up di Spending, ke tabungan otomatis masuk Savings. Jangan dicatat lagi di sana."],
      ["Tarik tunai dari GoPay", "Di Spending, ketik “100k to cash”.", "GoPay turun, Cash naik, dan tidak dihitung sebagai pengeluaran. Berlaku juga untuk rekening lain, misalnya “100k to bca”."],
      ["Bayar tagihan, belanja, dan gaji", "Pilih rekeningnya di form masing-masing.", "Saldo rekening itu langsung ikut berubah."],
      ["Belanja harian", "Catat di Spending, lalu pilih Paid with atau tulis di belakangnya, misalnya “10k parkir cash” atau “10k parkir gp”.", "GoPay memotong saldo Spending. Rekening lain atau cash memotong saldo rekening itu."],
      ["Saldo tidak cocok", "Klik rekeningnya, isi Real balance dengan saldo asli.", "Ini hanya membetulkan saldo rekening, Cash left tidak berubah."],
      ["“more / less than Cash left”", "Selisih antara saldo rekening dan catatan Cash left.", "Kalau “less”, catat selisihnya di Other expenses dengan pilihan No account. Kalau “more”, catat di Income dengan No account."],
    ],
    notes: ["Top-up dari halaman Spending atau Telegram dianggap diambil dari rekening Main."],
  },
  plan: {
    icon: "target",
    title: "Cara pakai Monthly plan",
    items: [
      ["Untuk apa?", "Membagi gaji ke beberapa jatah, lalu melihat jatah mana yang masih sisa atau sudah lewat.", "Ini cuma rencana. Mengubahnya tidak mengurangi uangmu."],
      ["Cara baca angkanya", "Angka sebelum “/” = yang sudah tercatat bulan ini, sesudahnya = yang direncanakan.", "“left” = sisa jatah. “over plan” = sudah lewat dari rencana. Di Savings, “to go” = yang masih harus ditabung."],
      ["Angkanya dari mana?", "Terisi otomatis dari catatanmu.", "Bills dari tagihan yang dibayar, Daily needs dari top-up ke Spending ditambah belanja di Spending yang dibayar dari rekening lain, Fun & other dari Other expenses, Savings dari Add (uang yang diambil ditulis terpisah). Buffer dari total yang “over plan” di bagian lain."],
      ["Buffer itu apa?", "Uang jaga-jaga untuk kejutan kecil, misalnya ban bocor atau obat. Bukan untuk belanja keinginan.", "Catat pengeluarannya seperti biasa, nanti Buffer terpakai otomatis kalau ada jatah yang lewat. Kalau akhir bulan masih sisa, pindahkan ke Savings lewat Add."],
      ["Mengubah jatah", "Klik “view or edit” di bawah bar, lalu pilih posnya.", "Untuk pos baru, pakai Add to plan."],
    ],
    notes: ["Hitungannya mulai dari nol lagi tiap gajian (hari kerja terakhir tiap bulan). Rencananya tetap tersimpan."],
  },
  bills: {
    icon: "receipt",
    title: "Cara pakai Bills",
    items: [
      ["Untuk apa?", "Tagihan yang dibayar tiap bulan, seperti kost, listrik, atau kiriman ke orang tua.", ""],
      ["Mark paid", "Klik setelah kamu benar-benar membayar.", "Cash left turun. Kolom nominal boleh dikosongkan kalau jumlahnya sama seperti biasa."],
      ["Cicilan atau utang", "Klik Edit, isi Total payments dan Already paid, misalnya 15 dan 1.", "Muncul “1/15 paid” beserta sisanya. Angkanya naik sendiri tiap Mark paid, dan tagihan berhenti muncul sebagai Unpaid setelah lunas."],
      ["Edit", "Ganti nama atau nominal biasa, misalnya saat harga kost naik.", "Pembayaran yang sudah tercatat tidak ikut berubah."],
      ["Delete bill", "Hapus tagihan yang sudah tidak ada, misalnya cicilan yang lunas.", "Catatan pembayaran lamanya tetap dihitung."],
    ],
    notes: [
      "Tiap gajian, semua tagihan kembali jadi Unpaid.",
      "Pembayaran tidak bisa dibatalkan, jadi cek nominalnya sebelum klik Mark paid.",
    ],
  },
  savings: {
    icon: "piggyBank",
    title: "Cara pakai Savings",
    items: [
      ["Add", "Saat kamu menabung, atau mengembalikan uang yang dipinjam dari tabungan.", "Tabungan naik, Cash left turun."],
      ["Withdraw", "Saat kamu mengambil uang dari tabungan.", "Tabungan turun, Cash left naik. Kalau uangnya dibelanjakan, catat juga di Other expenses."],
      ["Add existing savings", "Untuk tabungan lama yang belum pernah dicatat di sini.", "Tabungan naik, Cash left tetap. Nominalnya ditambahkan ke total, bukan menggantikan."],
    ],
    notes: [
      "Contoh: pinjam tabungan Rp500.000 untuk beli sepatu. Withdraw 500000, lalu catat 500000 di Other expenses. Saat mengembalikan, pakai Add.",
      "Catatan tidak bisa diedit atau dihapus, jadi cek nominalnya sebelum simpan.",
    ],
  },
  expenses: {
    icon: "wallet",
    title: "Cara pakai Other expenses",
    items: [
      ["Catat di sini", "Belanja yang dibayar langsung dari rekening dan bukan tagihan bulanan, misalnya baju, skincare, atau tiket.", "Cash left turun."],
      ["Jangan catat di sini", "Belanja yang sudah dicatat di Spending, misalnya makan dan transport.", "Kalau dicatat lagi di sini, jadi terhitung dua kali."],
      ["Tagihan bulanan", "Bayar lewat Bills, bukan di sini.", ""],
      ["Uang hilang jejak", "Kalau Cash left lebih besar dari uang aslimu, catat selisihnya di sini dengan catatan “Lost Track”.", "Cek seminggu sekali supaya selisihnya tidak menumpuk."],
    ],
    notes: ["Catatan tidak bisa diedit atau dihapus, jadi cek nominalnya sebelum simpan."],
  },
};

function guideButton(key) {
  return `<button type="button" class="vault-help-btn" aria-haspopup="dialog" aria-label="${VAULT_GUIDES[key].title}" title="${VAULT_GUIDES[key].title}" onclick="document.getElementById('guide-${key}').showModal()"><span aria-hidden="true">?</span></button>`;
}

// klik di backdrop (di luar .modal-dialog-body) ikut nutup dialog
function guideDialogHtml([key, guide]) {
  const items = guide.items
    .map(([term, text, effect]) => `<dt>${term}</dt><dd>${text}${effect ? `<span>${effect}</span>` : ""}</dd>`)
    .join("");
  return `<dialog id="guide-${key}" lang="id" class="modal-dialog glass-card vault-guide-dialog" aria-labelledby="guide-${key}-title" onclick="if (event.target === this) this.close()">
    <div class="modal-dialog-body">
      <div class="modal-dialog-header">
        <h3 id="guide-${key}-title">${svgIcon(guide.icon, { size: 17 })}${guide.title}</h3>
        <button type="button" class="modal-close-btn" aria-label="Tutup" onclick="this.closest('dialog').close()">${svgIcon("close", { size: 16 })}</button>
      </div>
      <dl class="vault-guide">${items}</dl>
      ${guide.notes.map((n) => `<p class="modal-dialog-caption">${n}</p>`).join("")}
    </div>
  </dialog>`;
}

export function renderVaultPage({
  monthlyIncome,
  monthlySavingsNet,
  monthlySavingsDeposited,
  monthlyTopupTotal,
  monthlyBillsPaidTotal,
  monthlyMiscExpenseTotal,
  remainingBalance,
  savingsTotal,
  bills,
  allocations,
  accounts,
  recentTransfers,
  periodLabel,
  recentIncome,
  recentSavings,
  recentMiscExpenses,
  flash,
}) {
  const history = (rows, mapFn, emptyText) =>
    rows.length
      ? `<details class="vault-more"><summary>Recent history (${rows.length})</summary>
          <div class="activity-list recent-card-list vault-list">${rows.map(mapFn).join("")}</div>
        </details>`
      : `<div class="empty-state">${emptyText}</div>`;

  const sectionHead = (icon, title, sub, extra = "") => `<div class="vault-section-head">
        ${badge(icon)}
        <div>
          <div class="vault-section-title">${title}</div>
          <div class="vault-section-sub">${sub}</div>
        </div>
        ${extra}
      </div>`;

  const action = (target, icon, label) =>
    `<a class="glass-card vault-action" href="#${target}" data-open="${target}">${svgIcon(icon, { size: 20 })}<span>${label}</span></a>`;

  // yang belum dibayar ditaruh di atas; cicilan lunas dianggap sudah beres
  const isSettled = (b) => !!b.paid || b.paidOff;
  const sortedBills = [...bills].sort((a, b) => Number(isSettled(a)) - Number(isSettled(b)));
  const unpaidCount = bills.filter((b) => !isSettled(b)).length;
  const unpaidTotal = bills.reduce((sum, b) => sum + (isSettled(b) ? 0 : Number(b.defaultAmount) || 0), 0);
  const billsSub = bills.length
    ? unpaidCount
      ? `${unpaidCount} of ${bills.length} not paid yet`
      : `All ${bills.length} paid`
    : "None set up";

  const billRows = bills.length
    ? `<div>${sortedBills.map((b) => billRowHtml(b, accounts)).join("")}</div>`
    : `<div class="empty-state">No bills set up yet.</div>`;

  const accountName = (id) => escapeHtml((accounts || []).find((a) => a.id === id)?.name || "Deleted account");
  const transferRow = (t) => rowHtml({
    icon: "arrowUpRight",
    title: `${formatRupiah(t.amount)} <span style="color:var(--text-muted);font-weight:400;">· ${accountName(t.from_account_id)} → ${accountName(t.to_account_id)}</span>`,
    note: t.note,
    dateLabel: t.dateLabel,
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vault</title>
${faviconLink("vault")}
<style>${DASHBOARD_CSS}</style>
<style>${VAULT_PAGE_CSS}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Special+Elite&display=swap">
<style>${VAULT_HEIST_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      title: "Vault",
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("shieldCheck", { size: 20 })}</span>`,
    })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

    <section class="glass-card vault-hero">
      <div class="vault-hero-top">
        <div class="vault-hero-main">
          <div class="vault-hero-label">Cash left</div>
          <div class="vault-hero-value ${remainingBalance < 0 ? "text-danger-soft" : ""}" data-count="${remainingBalance}">${formatRupiahSigned(remainingBalance)}</div>
          <div class="vault-hero-sub">Not counting savings or Spending balance</div>
          <div class="vault-hero-sub">${periodLabel || ""}</div>
        </div>
        <div class="vault-dial" aria-hidden="true"><span class="vault-dial-face"><i></i></span><span class="vault-dial-led"></span></div>
      </div>
      ${breakdownHtml({ monthlyIncome, monthlySavingsNet, monthlyTopupTotal, monthlyBillsPaidTotal, monthlyMiscExpenseTotal, remainingBalance })}
    </section>

    <nav class="vault-actions" aria-label="Quick actions">
      ${action("income", "arrowDownLeft", "Got paid")}
      ${action("bills", "receipt", "Pay bill")}
      ${action("savings", "piggyBank", "Save")}
      ${action("expenses", "arrowUpRight", "Spent")}
    </nav>

    <div class="vault-stats">
      <a class="glass-card vault-stat" href="#savings">
        ${badge("piggyBank")}
        <div>
          <div class="vault-stat-label">Total savings</div>
          <div class="vault-stat-value" data-count="${savingsTotal}">${formatRupiah(savingsTotal)}</div>
          <div class="vault-stat-sub">${monthlySavingsNet > 0 ? "+" : ""}${formatRupiahSigned(monthlySavingsNet)} this month</div>
        </div>
      </a>
      <a class="glass-card vault-stat" href="#bills">
        ${badge("receipt")}
        <div>
          <div class="vault-stat-label">Bills</div>
          <div class="vault-stat-value">${bills.length ? (unpaidCount ? `${unpaidCount} unpaid` : "All paid") : "None"}</div>
          <div class="vault-stat-sub">${unpaidTotal > 0 ? `${formatRupiah(unpaidTotal)} to pay` : `${formatRupiah(monthlyBillsPaidTotal)} paid`}</div>
        </div>
      </a>
    </div>

    ${accountsSectionHtml(accounts, remainingBalance, recentTransfers.length ? history(recentTransfers, transferRow, "") : "")}

    ${allocationSectionHtml(allocations, monthlyIncome, {
      bills: monthlyBillsPaidTotal,
      topups: monthlyTopupTotal,
      misc: monthlyMiscExpenseTotal,
      savings: monthlySavingsDeposited,
    }, monthlySavingsDeposited - monthlySavingsNet, accounts)}

    <section class="glass-card vault-section" id="bills">
      ${sectionHead("receipt", "Bills", billsSub, guideButton("bills"))}
      <p class="vault-help">Things you pay every month. Leave the amount empty to use the usual one.</p>
      ${billRows}
      ${addToggle(
        "Add a monthly bill",
        `<form method="POST" action="/hub/vault/bills">
          <input type="text" name="name" placeholder="Name, e.g. Kos" required>
          <input type="number" name="default_amount" placeholder="Usual amount (optional)">
            <p class="vault-help">Paying off a debt? Fill in how many payments. Otherwise leave empty.</p>
            <div class="bill-installment">
              <label>Total payments<input type="number" name="installment_total" min="1" step="1" aria-label="Total payments" placeholder="e.g. 15"></label>
              <label>Already paid<input type="number" name="installment_paid" min="0" step="1" aria-label="Payments already made" placeholder="e.g. 1"></label>
            </div>
          <button type="submit">Save</button>
        </form>`
      )}
    </section>

    <section class="glass-card vault-section" id="savings">
      ${sectionHead("piggyBank", "Savings", `${formatRupiah(savingsTotal)} total`, guideButton("savings"))}
      <p class="vault-help">Money you set aside. Adding lowers your cash left, withdrawing raises it.</p>
      ${addToggle(
        "Add or withdraw savings",
        `<form method="POST" action="/hub/vault/savings">
          <input type="number" name="amount" placeholder="Amount" required>
          <input type="text" name="note" placeholder="Note (optional)">
          ${accountSelect(accounts, { label: "Account", none: "No account" })}
          <div class="vault-btn-row">
            <button type="submit" name="type" value="deposit">Add</button>
            <button type="submit" name="type" value="withdrawal" class="vault-btn-ghost">Withdraw</button>
          </div>
        </form>
        <details class="vault-subtle-toggle">
          <summary>Have older savings not recorded here?</summary>
          <form method="POST" action="/hub/vault/savings">
            <input type="number" name="amount" placeholder="Existing savings amount" required>
            <input type="text" name="note" placeholder="e.g. Starting balance">
            <input type="hidden" name="type" value="opening_balance">
            <button type="submit">Add existing savings</button>
          </form>
        </details>`
      )}
      ${history(recentSavings, savingsRow, "No savings activity yet.")}
    </section>

    <section class="glass-card vault-section" id="expenses">
      ${sectionHead("wallet", "Other expenses", `${formatRupiah(monthlyMiscExpenseTotal)} this month`, guideButton("expenses"))}
      <p class="vault-help">Paid straight from your account: not a monthly bill, not from your Spending balance.</p>
      ${addToggle(
        "Add an expense",
        `<form method="POST" action="/hub/vault/expenses">
          <input type="number" name="amount" placeholder="Amount" required>
          <input type="text" name="note" placeholder="Note, e.g. New shoes">
          ${accountSelect(accounts, { label: "Paid from", none: "No account" })}
          <button type="submit">Save</button>
        </form>`
      )}
      ${history(recentMiscExpenses, expenseRow, "No other expenses logged yet.")}
    </section>

    <section class="glass-card vault-section" id="income">
      ${sectionHead("banknote", "Income", `${formatRupiah(monthlyIncome)} this month`)}
      ${addToggle(
        "Add income",
        `<form method="POST" action="/hub/vault/income">
          <input type="number" name="amount" placeholder="Amount, e.g. 9500000" required>
          <input type="text" name="note" placeholder="Note, e.g. Salary September">
          ${accountSelect(accounts, { label: "Goes into", none: "No account" })}
          <button type="submit">Save</button>
        </form>`
      )}
      ${history(recentIncome, incomeRow, "No income logged yet.")}
    </section>
  </div>
  ${Object.entries(VAULT_GUIDES).map(guideDialogHtml).join("")}
  ${bottomNavHtml("/hub/vault")}
  <script>
    // Tombol cepat: lompat ke section-nya + langsung buka form (Bills nggak perlu, tombol bayarnya kelihatan)
    document.querySelectorAll("[data-open]").forEach(function (link) {
      link.addEventListener("click", function () {
        var id = link.getAttribute("data-open");
        if (id === "bills") return;
        var form = document.querySelector("#" + id + " .vault-add");
        if (form) form.open = true;
      });
    });

    // Angka "dihitung" naik dari 0 kayak brankas dibuka (teks final sudah dirender server).
    (function () {
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      function fmt(v) { return (v < 0 ? "-" : "") + "Rp" + Math.round(Math.abs(v)).toLocaleString("id-ID"); }
      document.querySelectorAll("[data-count]").forEach(function (el) {
        var target = Number(el.getAttribute("data-count"));
        if (!isFinite(target) || target === 0) return;
        var d = 1400, delay = 300, t0 = null;
        el.textContent = fmt(0);
        function step(t) {
          if (t0 === null) t0 = t + delay;
          var p = Math.min(1, Math.max(0, (t - t0) / d));
          el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    })();
  </script>
</body>
</html>`;
}
