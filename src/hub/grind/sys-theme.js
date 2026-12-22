// Tema "RPG status window" buat seluruh halaman /hub/grind (body.sys-theme) - sengaja selalu
// gelap, nggak ikut toggle light/dark. Caranya: timpa token warna global (--bg, --surface, --text,
// --glass-*, --modal-*, --c-*) di level body, jadi semua komponen yang udah pakai var() otomatis
// ikut; sisanya cuma skin tambahan (font mono, sudut tajam, glow cyan). Kartu Level sendiri
// stylenya di leveling.js (GRIND_LEVEL_CSS).
export const GRIND_SYS_CSS = `
  body.sys-theme {
    --sys-bg: #0a1120; --sys-bg2: #111c33; --sys-line: rgba(94, 231, 255, .28);
    --sys-cyan: #5ee7ff; --sys-gold: #ffd86b; --sys-text: #dce8ff; --sys-dim: #7d90b5;
    --sys-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;

    --bg: #070d19; --surface: #0f1a2e; --surface-hover: #152440;
    --border: rgba(94, 231, 255, .16); --border-hover: rgba(94, 231, 255, .32);
    --text: #dce8ff; --text-muted: #9fb2d6; --text-dim: #6f82a8;
    --accent: #5ee7ff; --accent-hover: #8ff0ff; --accent-light: #8ff0ff; --accent-deep: #12304a;
    --success: #4fe0c4; --success-bg: #0d3a35; --success-text: #b8fff0;
    --danger: #ff6b7d; --danger-light: #ff9aa6; --danger-bg: #3a0d18; --danger-text: #ffc7cf;
    --warning: #ffd86b;
    --gradient-mesh:
      radial-gradient(at 15% 0%, rgba(42, 111, 214, .22) 0px, transparent 50%),
      radial-gradient(at 90% 20%, rgba(94, 231, 255, .10) 0px, transparent 45%),
      radial-gradient(at 50% 100%, rgba(122, 76, 214, .14) 0px, transparent 55%);
    --glass-bg: rgba(13, 22, 40, .88);
    --glass-border: rgba(94, 231, 255, .22);
    --glass-shadow: 0 0 18px rgba(94, 231, 255, .08), inset 0 0 24px rgba(94, 231, 255, .04);
    --glass-list-bg: rgba(255, 255, 255, .03);
    --glass-list-border: rgba(94, 231, 255, .12);
    --fab-gradient: linear-gradient(135deg, #2a6fd6, #5ee7ff);
    --danger-tint-bg: #2a0f19;
    --modal-bg: #0d1628; --modal-border: rgba(94, 231, 255, .35); --modal-backdrop: rgba(3, 6, 14, .72);
    --modal-title: #5ee7ff; --modal-label: #9fb2d6; --modal-close-bg: #152440;
    --modal-input-bg: #070d19; --modal-input-border: rgba(94, 231, 255, .22); --modal-link: #5ee7ff;
    --modal-chip-bg: rgba(255,255,255,.04); --modal-chip-border: rgba(94, 231, 255, .2); --modal-chip-text: #9fb2d6;
    --modal-chip-active-bg: rgba(94, 231, 255, .14); --modal-chip-active-border: #5ee7ff; --modal-chip-active-text: #5ee7ff;

    --c-grind: #5ee7ff; --c-run: #ff9a62; --c-gym: #4fe0c4; --c-bad: #b48cff; --c-swim: #7fb2ff;
    --c-tennis: #c2f06a; --c-rest: #8a9bbd; --c-race: #ff7ab0; --c-pr: #ffd86b; --c-danger: #ff6b7d;
    --hub-track: rgba(255, 255, 255, .07); --hub-on-accent: #04101e; --hub-tint: 18%; --hub-glow: .14;

    color-scheme: dark;
    background: #060b16;
  }
  /* Background: layer fixed (bukan background-attachment: fixed, yg diabaikan di mobile & bikin
     blob radial melar sepanjang halaman). Glow biru lembut di atas + vignette gelap di pinggir. */
  body.sys-theme::before {
    content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none;
    background:
      radial-gradient(ellipse 90% 55% at 50% -8%, rgba(46, 120, 220, .30), transparent 70%),
      radial-gradient(ellipse 60% 40% at 100% 100%, rgba(94, 231, 255, .06), transparent 70%),
      radial-gradient(ellipse 120% 90% at 50% 40%, transparent 55%, rgba(0, 0, 0, .55) 100%),
      linear-gradient(180deg, #0a1428 0%, #060b16 60%, #04070f 100%);
  }
  /* Toggle light/dark nggak ada efeknya di halaman ini (tema selalu gelap). */
  body.sys-theme .theme-toggle { display: none; }

  /* ---- Heading: "◆ TITLE" mono cyan + garis ---- */
  body.sys-theme h1 { font-family: var(--sys-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--sys-cyan); text-shadow: 0 0 10px rgba(94,231,255,.5); }
  body.sys-theme h2 {
    display: flex; align-items: center; gap: 8px;
    font: 700 12px/1.2 var(--sys-mono); letter-spacing: .18em; color: var(--sys-cyan);
  }
  body.sys-theme h2::before { content: ""; width: 7px; height: 7px; flex-shrink: 0; background: var(--sys-cyan); transform: rotate(45deg); box-shadow: 0 0 6px var(--sys-cyan); }
  body.sys-theme h2::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, var(--sys-line), transparent); }
  body.sys-theme h2 .svg-icon, body.sys-theme h2 .inline-icon { display: none; }
  body.sys-theme .section-header h2 { flex: 1; }

  /* ---- Kartu: panel tajam, garis cyan tipis ---- */
  body.sys-theme .card, body.sys-theme .hub-card, body.sys-theme dialog.modal-dialog { border-radius: 4px !important; }
  body.sys-theme .glass-card { backdrop-filter: none; -webkit-backdrop-filter: none; }
  body.sys-theme .hub-card::before { height: 2px; background: linear-gradient(90deg, var(--fa, var(--sys-cyan)), transparent 70%); box-shadow: 0 0 8px var(--fa, var(--sys-cyan)); }
  /* Semua kartu disamain sama kartu Level (status window): panel navy + scanline + glow cyan +
     4 siku pojok. Siku digambar pakai background di ::after (nimpa blob glow .hub-card::after),
     soalnya .hub-card overflow:hidden jadi elemen pojok terpisah bakal kepotong. */
  body.sys-theme .card:not(.lv-card) {
    position: relative;
    background:
      repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, transparent 1px 3px),
      radial-gradient(120% 70% at 50% 0%, rgba(94,231,255,.09), transparent 60%),
      linear-gradient(180deg, #111c33, #0a1120) !important;
    border: 1px solid rgba(94, 231, 255, .3) !important;
    box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 0 18px rgba(94,231,255,.12), inset 0 0 26px rgba(94,231,255,.05);
  }
  body.sys-theme .card:not(.lv-card)::after {
    content: ""; position: absolute; inset: 0; width: auto; height: auto; border-radius: 0;
    opacity: 1; filter: drop-shadow(0 0 3px var(--sys-cyan)); pointer-events: none;
    --k: var(--sys-cyan);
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
  body.sys-theme .card-label, body.sys-theme .hm-stats span, body.sys-theme .card-sub { font-family: var(--sys-mono); letter-spacing: .04em; }
  body.sys-theme .card-label { text-transform: uppercase; font-size: 11px; }
  body.sys-theme .card-value, body.sys-theme .today-fact b, body.sys-theme .hm-stats b, body.sys-theme .race-hero-count b {
    font-family: var(--sys-mono); color: #fff;
  }
  body.sys-theme .race-hero-count b { color: var(--fa); text-shadow: 0 0 14px var(--fa); }
  body.sys-theme .race-hero-kicker, body.sys-theme .today-upnext-label { font-family: var(--sys-mono); letter-spacing: .16em; }
  body.sys-theme .race-hero-title { font-family: var(--sys-mono); letter-spacing: .04em; }

  /* ---- Tombol ---- */
  body.sys-theme button, body.sys-theme .btn-secondary, body.sys-theme .segmented-tab { border-radius: 3px; font-family: var(--sys-mono); letter-spacing: .04em; }
  /* Level card -> kartu Today di bawahnya jangan mepet */
  body.sys-theme .card.lv-card { margin-bottom: 26px; }
  /* Tombol aksi utama (Log Gym/Log Run/Complete...) - "command" RPG: warna aksen sport (--fa),
     sudut tajam, mono uppercase, glow. */
  body.sys-theme .btn-primary {
    --b: var(--fa, var(--sys-cyan));
    border-radius: 3px; font-family: var(--sys-mono); font-weight: 800; letter-spacing: .1em; text-transform: uppercase;
    background: linear-gradient(135deg, color-mix(in srgb, var(--b) 35%, #0a1428), color-mix(in srgb, var(--b) 80%, #0a1428)) !important;
    color: #fff !important; border: 1px solid var(--b) !important;
    box-shadow: 0 0 12px color-mix(in srgb, var(--b) 35%, transparent), inset 0 0 12px color-mix(in srgb, var(--b) 25%, transparent);
    text-shadow: 0 0 6px color-mix(in srgb, var(--b) 70%, transparent);
    transition: box-shadow .2s, filter .2s;
  }
  body.sys-theme .btn-primary:hover { filter: brightness(1.15); box-shadow: 0 0 20px color-mix(in srgb, var(--b) 55%, transparent), inset 0 0 14px color-mix(in srgb, var(--b) 35%, transparent); }
  body.sys-theme .btn-primary .svg-icon { filter: drop-shadow(0 0 3px var(--b)); }
  body.sys-theme form button[type="submit"]:not(.quick-log-tile):not(.btn-secondary):not(.link-btn):not(.btn-primary) {
    background: linear-gradient(135deg, #2a6fd6, var(--sys-cyan)); color: #04101e; font-weight: 800; text-transform: uppercase;
    border: none; box-shadow: 0 0 14px rgba(94,231,255,.35);
  }
  body.sys-theme .btn-secondary { border-color: var(--sys-line); color: var(--sys-cyan); }
  body.sys-theme .btn-secondary:hover:not(:disabled) { background: rgba(94,231,255,.08); color: #fff; }
  body.sys-theme .segmented-tabs { border-radius: 3px; border: 1px solid var(--border); background: rgba(0,0,0,.25); }
  body.sys-theme .segmented-tab { text-transform: uppercase; font-size: 11.5px; }
  body.sys-theme .segmented-tab.active { background: rgba(94,231,255,.12); color: var(--sys-cyan); box-shadow: inset 0 -2px 0 var(--sys-cyan); }
  body.sys-theme .link-btn { font-family: var(--sys-mono); }

  /* ---- Tile "Log a session": slot skill ---- */
  body.sys-theme .quick-log-tile {
    border-radius: 4px !important; background: rgba(255,255,255,.03) !important;
    border: 1px solid color-mix(in srgb, var(--fa) 40%, transparent) !important;
    box-shadow: inset 0 0 14px color-mix(in srgb, var(--fa) 12%, transparent);
    transition: box-shadow .2s, transform .15s;
  }
  body.sys-theme .quick-log-tile:hover { box-shadow: inset 0 0 18px color-mix(in srgb, var(--fa) 25%, transparent), 0 0 12px color-mix(in srgb, var(--fa) 35%, transparent); transform: translateY(-1px); }
  body.sys-theme .quick-log-tile .hub-ico { color: var(--fa) !important; filter: drop-shadow(0 0 5px var(--fa)); }
  body.sys-theme .quick-log-label { font-family: var(--sys-mono); text-transform: uppercase; font-size: 10.5px; letter-spacing: .06em; }

  /* ---- Heatmap: sel kotak menyala ---- */
  body.sys-theme .hm-cell { border-radius: 1px; }
  body.sys-theme .hm-l1 { box-shadow: 0 0 4px color-mix(in srgb, var(--c-grind) 50%, transparent); }
  body.sys-theme .hm-l2 { box-shadow: 0 0 6px var(--c-grind); }

  /* ---- Bottom nav & dialog ---- */
  body.sys-theme .bottom-nav { border-radius: 6px; border: 1px solid var(--sys-line) !important; box-shadow: 0 0 20px rgba(94,231,255,.15); }
  /* Tab di navbar ikut kotak (bukan pil oval) - tab aktif = panel cyan bergaris */
  body.sys-theme .bottom-nav a { border-radius: 3px; }
  body.sys-theme .bottom-nav a.active { border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(94,231,255,.45), 0 0 10px rgba(94,231,255,.18); }
  body.sys-theme dialog.modal-dialog { box-shadow: 0 0 30px rgba(94,231,255,.25); }
  body.sys-theme dialog.modal-dialog h3 { font-family: var(--sys-mono); letter-spacing: .1em; text-transform: uppercase; }
  body.sys-theme input, body.sys-theme select, body.sys-theme textarea { border-radius: 3px !important; }

  /* ---- Kartu ber-tab (Trends / Records) ---- */
  .sys-tab-row { display: flex; gap: 0; margin: 0 0 10px; border-bottom: 1px solid var(--border); overflow-x: auto; scrollbar-width: none; }
  .sys-tab-row::-webkit-scrollbar { display: none; }
  body.sys-theme .sys-tab {
    flex: 1 0 auto; padding: 9px 12px; background: transparent; border: none; border-bottom: 2px solid transparent; margin-bottom: -1px;
    color: var(--sys-dim); font: 700 11px/1 var(--sys-mono); letter-spacing: .12em; text-transform: uppercase; cursor: pointer; white-space: nowrap;
  }
  body.sys-theme .sys-tab:hover { color: var(--text); }
  body.sys-theme .sys-tab.active { color: var(--sys-cyan); border-bottom-color: var(--sys-cyan); text-shadow: 0 0 8px rgba(94,231,255,.6); }
  /* Judul asli section di dalam panel udah diwakili judul kartu + tab - sembunyiin. */
  .sys-tab-panel > h2:first-child, .sys-tab-panel > .section-header:first-child h2 { display: none; }
  .sys-tab-panel > .section-header:first-child { margin: 0 0 8px; justify-content: flex-end; }
  .sys-tab-panel > .section-header:first-child:not(:has(> :not(h2))) { display: none; }

  /* ---- Section terlipat (Consistency / Personal Bests / History) ---- */
  .sys-fold { margin-top: 32px; }
  .sys-fold > summary {
    display: flex; align-items: center; gap: 8px; cursor: pointer; list-style: none; padding: 10px 12px;
    font: 700 12px/1.2 var(--sys-mono); letter-spacing: .18em; text-transform: uppercase; color: var(--sys-cyan);
    background: rgba(255,255,255,.025); border: 1px solid var(--border); border-radius: 4px;
  }
  .sys-fold > summary::-webkit-details-marker { display: none; }
  .sys-fold > summary::before { content: ""; width: 7px; height: 7px; background: var(--sys-cyan); transform: rotate(45deg); box-shadow: 0 0 6px var(--sys-cyan); }
  .sys-fold > summary::after { content: "▸ OPEN"; margin-left: auto; font-size: 10px; letter-spacing: .1em; color: var(--sys-dim); }
  .sys-fold[open] > summary::after { content: "▾ CLOSE"; }
  .sys-fold > summary:hover { border-color: var(--border-hover); }
  /* Judul asli tiap section udah diwakili summary - sembunyiin biar nggak dobel. */
  .sys-fold-body > h2:first-child, .sys-fold-body > .section-header:first-child h2 { display: none; }
  .sys-fold-body > .section-header:first-child { margin: 0; }
  .sys-fold-body > .card:first-of-type, .sys-fold-body > h2:first-child + .card, .sys-fold-body > h2:first-child + .empty-state { margin-top: 10px; }
`;

// Bungkus section bawah jadi <details> terlipat (default tertutup) biar halaman nggak kepanjangan.
export function sysFoldHtml(title, innerHtml) {
  if (!innerHtml) return "";
  return `<details class="sys-fold"><summary>${title}</summary><div class="sys-fold-body">${innerHtml}</div></details>`;
}

// Gabungin beberapa section jadi SATU kartu ber-tab (judul + tab mono, panel lain hidden) - dipakai
// buat "Trends" (Lifts/Gym Vol/Run) & "Records" (This Month/PB). Tab yang html-nya kosong di-skip.
export function sysTabsHtml(id, title, tabs) {
  const list = tabs.filter((t) => t.html && t.html.trim());
  if (!list.length) return "";
  const buttons = list
    .map((t, i) => `<button type="button" class="sys-tab${i === 0 ? " active" : ""}" data-sys-tab="${i}">${t.label}</button>`)
    .join("");
  const panels = list.map((t, i) => `<div class="sys-tab-panel" data-sys-panel="${i}"${i ? " hidden" : ""}>${t.html}</div>`).join("");
  return `<section class="sys-tabs" id="sys-tabs-${id}">
    <h2>${title}</h2>
    <div class="sys-tab-row" role="tablist">${buttons}</div>
    ${panels}
  </section>`;
}

export function sysTabsScript() {
  return `<script>
  (function () {
    document.querySelectorAll(".sys-tabs").forEach(function (box) {
      var btns = box.querySelectorAll(":scope > .sys-tab-row > .sys-tab");
      var panels = box.querySelectorAll(":scope > .sys-tab-panel");
      btns.forEach(function (b) {
        b.addEventListener("click", function () {
          btns.forEach(function (x) { x.classList.toggle("active", x === b); });
          panels.forEach(function (p) { p.hidden = p.dataset.sysPanel !== b.dataset.sysTab; });
        });
      });
    });
  })();
  </script>`;
}
