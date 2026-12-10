import {
  DASHBOARD_CSS,
  escapeHtml,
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

function formatRupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

// Palet warm muted Mylo Track buat kategori yang sering muncul (ganti dari palet neon generik) -
// kategori lain yang nggak ada di map ini jatuh ke CATEGORY_COLOR_FALLBACK_PALETTE (urut dari
// total terbesar), biar kategori custom/jarang tetap kebagian warna yang senada.
const CATEGORY_COLORS = {
  Food: "#D49B6A",
  Groceries: "#7BA382",
  Transport: "#C97368",
  Coffee: "#9E7B66",
  Drink: "#6FA3B8",
  Shopping: "#C98BB0",
  Bills: "#6E8B9E",
  Health: "#5FA39A",
  Entertainment: "#8B82B8",
  Social: "#D4B05A",
  Pets: "#B58B5A",
  Other: "#8E867E",
};

// Warna satu kategori (dipakai juga router.js buat titik warna di Recent Transactions) - kategori
// di luar map dapet warna stabil dari hash namanya, biar nggak loncat-loncat antar render.
export function categoryColor(name) {
  const key = normalizeCategoryName(name);
  if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];
  let h = 0;
  for (const ch of String(key || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CATEGORY_COLOR_FALLBACK_PALETTE[h % CATEGORY_COLOR_FALLBACK_PALETTE.length];
}
const CATEGORY_COLOR_FALLBACK_PALETTE = ["#D49B6A", "#7BA382", "#C97368", "#9E7B66", "#8B82B8", "#8E867E", "#B58B5A", "#6E8B7A"];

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
  balance = null,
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
${faviconLink("/icons/spending.png")}
<style>${DASHBOARD_CSS}</style>
<style>${SPENDING_PAGE_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("wallet", { size: 20 })}</span>`,
      title: "Spending",
      extra: `<input type="month" class="month-input" value="${monthKey}" aria-label="Month" onchange="location.href='/dashboard/spending?month=' + this.value">`,
    })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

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
              <input type="text" name="text" placeholder="e.g. kopi 25k, parkir 5k" required>
              <button type="submit">Save</button>
            </div>
          </form>
          ${frequentChipsHtml(frequentExpenses)}
          <details class="inline-toggle" style="margin-top:10px;">
            <summary>${svgIconLabel("receipt", "Upload a receipt photo instead")}</summary>
            <div class="inline-toggle-body">
              <form method="POST" action="/dashboard/spending/expense-photo" enctype="multipart/form-data" id="expense-photo-form">
                <input type="file" name="photo" accept="image/*" required>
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
