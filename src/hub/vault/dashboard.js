import { DASHBOARD_CSS, escapeHtml, navHeader, faviconLink, svgIcon, bottomNavHtml } from "../../shared/dashboard-layout.js";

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
  .vault-stat { padding: 14px; border-radius: 16px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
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

function billRowHtml(bill) {
  const status = bill.paid
    ? `<span class="bill-pill bill-pill-paid">${svgIcon("check", { size: 12 })}Paid</span>`
    : `<span class="bill-pill bill-pill-due">${svgIcon("clock", { size: 12 })}Unpaid</span>`;

  const meta = bill.paid
    ? `Paid ${formatRupiah(bill.paid.amount)}`
    : `Default ${bill.defaultAmount != null ? formatRupiah(bill.defaultAmount) : "—"}`;

  const payForm = !bill.paid
    ? `<form class="bill-pay" method="POST" action="/hub/vault/bills/${bill.id}/pay">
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
    ${payForm}
    <div class="bill-actions">
      <details>
        <summary>${svgIcon("edit", { size: 12 })}Edit</summary>
        <div class="bill-edit-body">
          <form method="POST" action="/hub/vault/bills/${bill.id}/update">
            <input type="text" name="name" value="${escapeHtml(bill.name)}" required>
            <input type="number" name="default_amount" placeholder="Default amount" value="${bill.defaultAmount ?? ""}">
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
    { key: "savings", label: "Savings (net)", value: monthlySavingsNet },
    { key: "topups", label: "Weekly topups", value: monthlyTopupTotal },
    { key: "bills", label: "Bills paid", value: monthlyBillsPaidTotal },
    { key: "other", label: "Other expenses", value: monthlyMiscExpenseTotal },
  ];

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

  return `${bar}<div class="vault-breakdown">${rows}</div>`;
}

export function renderVaultPage({
  monthlyIncome,
  monthlySavingsNet,
  monthlyTopupTotal,
  monthlyBillsPaidTotal,
  monthlyMiscExpenseTotal,
  remainingBalance,
  savingsTotal,
  bills,
  recentIncome,
  recentSavings,
  recentMiscExpenses,
  flash,
}) {
  const listOrEmpty = (rows, mapFn, emptyText) =>
    rows.length
      ? `<div class="activity-list recent-card-list vault-list">${rows.map(mapFn).join("")}</div>`
      : `<div class="empty-state">${emptyText}</div>`;

  const unpaidCount = bills.filter((b) => !b.paid).length;
  const billsSub = bills.length
    ? unpaidCount
      ? `${unpaidCount} of ${bills.length} unpaid this month`
      : `All ${bills.length} paid this month`
    : "Recurring monthly bills";

  const billRows = bills.length
    ? `<div>${bills.map(billRowHtml).join("")}</div>`
    : `<div class="empty-state">No bills set up yet.</div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vault</title>
${faviconLink("vault")}
<style>${DASHBOARD_CSS}</style>
<style>${VAULT_PAGE_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({
      title: "Vault",
      iconHtml: `<span class="icon-badge header-icon-badge">${svgIcon("shieldCheck", { size: 20 })}</span>`,
    })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

    <section class="glass-card vault-hero">
      <div class="vault-hero-label">Left this month</div>
      <div class="vault-hero-value ${remainingBalance < 0 ? "text-danger-soft" : ""}">${formatRupiahSigned(remainingBalance)}</div>
      <div class="vault-hero-sub">from ${formatRupiah(monthlyIncome)} income</div>
      ${breakdownHtml({ monthlyIncome, monthlySavingsNet, monthlyTopupTotal, monthlyBillsPaidTotal, monthlyMiscExpenseTotal, remainingBalance })}
    </section>

    <div class="vault-stats">
      <div class="glass-card vault-stat">
        ${badge("banknote")}
        <div>
          <div class="vault-stat-label">Income this month</div>
          <div class="vault-stat-value">${formatRupiah(monthlyIncome)}</div>
        </div>
      </div>
      <div class="glass-card vault-stat">
        ${badge("piggyBank")}
        <div>
          <div class="vault-stat-label">Total savings</div>
          <div class="vault-stat-value">${formatRupiah(savingsTotal)}</div>
        </div>
      </div>
    </div>

    <section class="glass-card vault-section">
      <div class="vault-section-head">
        ${badge("banknote")}
        <div>
          <div class="vault-section-title">Income</div>
          <div class="vault-section-sub">${formatRupiah(monthlyIncome)} this month</div>
        </div>
      </div>
      ${addToggle(
        "Log income",
        `<form method="POST" action="/hub/vault/income">
          <input type="number" name="amount" placeholder="Amount, e.g. 9500000" required>
          <input type="text" name="note" placeholder="Note, e.g. Salary September">
          <button type="submit">Save</button>
        </form>`
      )}
      ${listOrEmpty(recentIncome, incomeRow, "No income logged yet.")}
    </section>

    <section class="glass-card vault-section">
      <div class="vault-section-head">
        ${badge("piggyBank")}
        <div>
          <div class="vault-section-title">Savings</div>
          <div class="vault-section-sub">${formatRupiah(savingsTotal)} total</div>
        </div>
      </div>
      ${addToggle(
        "Add / withdraw",
        `<form method="POST" action="/hub/vault/savings">
          <input type="number" name="amount" placeholder="Amount" required>
          <input type="text" name="note" placeholder="Note (optional)">
          <div class="vault-btn-row">
            <button type="submit" name="type" value="deposit">Add</button>
            <button type="submit" name="type" value="withdrawal" class="vault-btn-ghost">Withdraw</button>
          </div>
        </form>
        <details class="vault-subtle-toggle">
          <summary>Already have savings from before?</summary>
          <form method="POST" action="/hub/vault/savings">
            <input type="number" name="amount" placeholder="Existing savings amount" required>
            <input type="text" name="note" placeholder="e.g. Starting balance">
            <input type="hidden" name="type" value="opening_balance">
            <button type="submit">Set starting balance</button>
          </form>
        </details>`
      )}
      ${listOrEmpty(recentSavings, savingsRow, "No savings activity yet.")}
    </section>

    <section class="glass-card vault-section">
      <div class="vault-section-head">
        ${badge("receipt")}
        <div>
          <div class="vault-section-title">Bills</div>
          <div class="vault-section-sub">${billsSub}</div>
        </div>
      </div>
      ${addToggle(
        "Add bill",
        `<form method="POST" action="/hub/vault/bills">
          <input type="text" name="name" placeholder="Name, e.g. Kos" required>
          <input type="number" name="default_amount" placeholder="Default amount (optional)">
          <button type="submit">Save</button>
        </form>`
      )}
      ${billRows}
    </section>

    <section class="glass-card vault-section">
      <div class="vault-section-head">
        ${badge("wallet")}
        <div>
          <div class="vault-section-title">Other expenses</div>
          <div class="vault-section-sub">${formatRupiah(monthlyMiscExpenseTotal)} this month</div>
        </div>
      </div>
      ${addToggle(
        "Log expense",
        `<form method="POST" action="/hub/vault/expenses">
          <input type="number" name="amount" placeholder="Amount" required>
          <input type="text" name="note" placeholder="Note, e.g. One-off purchase">
          <button type="submit">Save</button>
        </form>`
      )}
      ${listOrEmpty(recentMiscExpenses, expenseRow, "No other expenses logged yet.")}
    </section>
  </div>
  ${bottomNavHtml("/hub/vault")}
</body>
</html>`;
}
