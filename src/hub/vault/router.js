import express from "express";
import { requireAuth } from "../../shared/auth.js";
import {
  getTopupTotal,
  getTopupTotalAllTime,
  getMonthBoundsWib as currentMonthBoundsWib,
  saveExpenseLogsBatch,
} from "../../spending/supabase.js";
import {
  saveIncome,
  getRecentIncomeLogs,
  getMonthlyIncomeTotal,
  getAllTimeIncomeTotal,
  saveSavingsEntry,
  getSavingsTotal,
  getMonthlySavingsNet,
  getMonthlySavingsDeposited,
  getAllTimeSavingsNet,
  getRecentSavingsLogs,
  getBillTemplates,
  getBillTemplateById,
  createBillTemplate,
  updateBillTemplate,
  deleteBillTemplate,
  payBill,
  isBillPaidOff,
  saveInstallmentPaid,
  getBillPaymentsThisMonth,
  getAllTimeBillsPaidTotal,
  saveMiscExpense,
  getMonthlyMiscExpenseTotal,
  getAllTimeMiscExpenseTotal,
  getRecentMiscExpenses,
  ALLOCATION_SOURCES,
  getAllocations,
  createAllocation,
  updateAllocation,
  deleteAllocation,
  ACCOUNT_KINDS,
  getAccounts,
  getAccountsWithBalance,
  getRecentTransfers,
  saveTransfer,
  createAccount,
  updateAccount,
  deleteAccount,
} from "./supabase.js";
import { isLedgerAccount, resolveAccount } from "./accounts.js";
import { renderVaultPage } from "./dashboard.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function toWibDateLabel(isoString) {
  const wib = new Date(new Date(isoString).getTime() + WIB_OFFSET_MS);
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${MONTHS[wib.getUTCMonth()]} ${wib.getUTCDate()}`;
}

// pakai encodeURIComponent biar pesan error dinamis nggak bikin query string rusak
function redirectWithError(res, path, message) {
  res.redirect(`${path}?err=${encodeURIComponent(message)}`);
}

export const router = express.Router();

router.get("/hub/vault", requireAuth, async (req, res) => {
  try {
    const phone = req.user.phone;
    const { startISO, endISO } = currentMonthBoundsWib();

    const [
      monthlyIncome,
      monthlySavingsNet,
      monthlyTopupTotal,
      savingsTotal,
      billTemplates,
      billPaymentsThisMonth,
      recentIncome,
      recentSavings,
      monthlyMiscExpenseTotal,
      recentMiscExpenses,
      allTimeIncome,
      allTimeSavingsNet,
      allTimeTopupTotal,
      allTimeBillsPaidTotal,
      allTimeMiscExpenseTotal,
      allocations,
      monthlySavingsDeposited,
      accounts,
      recentTransfers,
    ] = await Promise.all([
      getMonthlyIncomeTotal(phone),
      getMonthlySavingsNet(phone),
      getTopupTotal(phone, startISO, endISO),
      getSavingsTotal(phone),
      getBillTemplates(phone),
      getBillPaymentsThisMonth(phone),
      getRecentIncomeLogs(phone, 10),
      getRecentSavingsLogs(phone, 10),
      getMonthlyMiscExpenseTotal(phone),
      getRecentMiscExpenses(phone, 10),
      getAllTimeIncomeTotal(phone),
      getAllTimeSavingsNet(phone),
      getTopupTotalAllTime(phone),
      getAllTimeBillsPaidTotal(phone),
      getAllTimeMiscExpenseTotal(phone),
      getAllocations(phone),
      getMonthlySavingsDeposited(phone),
      getAccountsWithBalance(phone),
      getRecentTransfers(phone, 10),
    ]);

    const paidByName = new Map(billPaymentsThisMonth.map((p) => [p.name, p]));
    const monthlyBillsPaidTotal = billPaymentsThisMonth.reduce(
      (sum, p) => sum + (Number(p.amount) || 0),
      0
    );
    const bills = billTemplates.map((t) => ({
      id: t.id,
      name: t.name,
      defaultAmount: t.default_amount,
      paid: paidByName.get(t.name) || null,
      installmentTotal: t.installment_total || null,
      installmentPaid: t.installment_paid || 0,
      paidOff: isBillPaidOff(t),
    }));

    // Running balance (all-time, bukan di-reset per cycle) - defisit/surplus bulan lalu ikut
    // kebawa ke sini. Pakai allTimeSavingsNet (BUKAN savingsTotal) - savingsTotal termasuk
    // opening_balance (saldo tabungan lama), yang kalau ikut dikurangin bikin defisit palsu
    // karena opening_balance itu nggak pernah tercatat sebagai allTimeIncome.
    const remainingBalance =
      allTimeIncome - allTimeSavingsNet - allTimeTopupTotal - allTimeBillsPaidTotal - allTimeMiscExpenseTotal;

    const flash = req.query.err
      ? { type: "error", text: req.query.err }
      : req.query.ok
        ? { type: "success", text: "Saved." }
        : null;

    res.send(
      renderVaultPage({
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
        recentTransfers: recentTransfers.map((r) => ({ ...r, dateLabel: toWibDateLabel(r.created_at) })),
        periodLabel: `${toWibDateLabel(startISO)} – ${toWibDateLabel(endISO)}`,
        recentIncome: recentIncome.map((r) => ({ ...r, dateLabel: toWibDateLabel(r.created_at) })),
        recentSavings: recentSavings.map((r) => ({ ...r, dateLabel: toWibDateLabel(r.created_at) })),
        recentMiscExpenses: recentMiscExpenses.map((r) => ({ ...r, dateLabel: toWibDateLabel(r.created_at) })),
        flash,
      })
    );
  } catch (err) {
    console.error(err);
    res.status(500).send(`Gagal load halaman vault: ${err.message}`);
  }
});

router.post("/hub/vault/income", requireAuth, async (req, res) => {
  const amount = parseFloat(req.body.amount);
  const note = (req.body.note || "").trim();
  if (isNaN(amount) || amount <= 0) {
    return redirectWithError(res, "/hub/vault", "Invalid income amount.");
  }

  try {
    const account = await resolveAccount(req.user.phone, req.body.account_id);
    if (account.error) return redirectWithError(res, "/hub/vault", account.error);
    await saveIncome(req.user.phone, amount, note, account.id);
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal simpan income: ${err.message}`);
  }
});

router.post("/hub/vault/expenses", requireAuth, async (req, res) => {
  const amount = parseFloat(req.body.amount);
  const note = (req.body.note || "").trim();
  if (isNaN(amount) || amount <= 0) {
    return redirectWithError(res, "/hub/vault", "Invalid expense amount.");
  }

  try {
    const account = await resolveAccount(req.user.phone, req.body.account_id);
    if (account.error) return redirectWithError(res, "/hub/vault", account.error);
    await saveMiscExpense(req.user.phone, amount, note, account.id);
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal simpan pengeluaran: ${err.message}`);
  }
});

router.post("/hub/vault/savings", requireAuth, async (req, res) => {
  const amount = parseFloat(req.body.amount);
  const type = req.body.type;
  const note = (req.body.note || "").trim();

  if (isNaN(amount) || amount <= 0 || !["deposit", "withdrawal", "opening_balance"].includes(type)) {
    return redirectWithError(res, "/hub/vault", "Invalid savings entry.");
  }

  try {
    if (type === "withdrawal") {
      const currentTotal = await getSavingsTotal(req.user.phone);
      if (amount > currentTotal) {
        return redirectWithError(
          res,
          "/hub/vault",
          `Can't withdraw more than your current savings (Rp${Math.round(currentTotal).toLocaleString("id-ID")}).`
        );
      }
    }
    const account = await resolveAccount(req.user.phone, req.body.account_id);
    if (account.error) return redirectWithError(res, "/hub/vault", account.error);
    await saveSavingsEntry(req.user.phone, amount, type, note, type === "opening_balance" ? undefined : account.id);
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal simpan savings: ${err.message}`);
  }
});

// Kolom cicilan dari form -> { values } atau { error }. values kosong kalau nggak diisi, biar form
// tetap jalan walau kolomnya belum ada di Supabase.
function parseInstallment(body, existing = {}) {
  const totalRaw = (body.installment_total || "").trim();
  const paidRaw = (body.installment_paid || "").trim();
  if (!totalRaw) return { values: existing.installment_total ? { installment_total: null, installment_paid: 0 } : {} };
  const total = Number(totalRaw);
  const paid = paidRaw ? Number(paidRaw) : 0;
  if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(paid) || paid < 0 || paid > total) {
    return { error: "Invalid number of payments." };
  }
  return { values: { installment_total: total, installment_paid: paid } };
}

router.post("/hub/vault/bills", requireAuth, async (req, res) => {
  const name = (req.body.name || "").trim();
  const defaultAmountRaw = (req.body.default_amount || "").trim();
  const defaultAmount = defaultAmountRaw ? parseFloat(defaultAmountRaw) : null;

  if (!name) return redirectWithError(res, "/hub/vault", "Bill name can't be empty.");
  const installment = parseInstallment(req.body);
  if (installment.error) return redirectWithError(res, "/hub/vault", installment.error);

  try {
    await createBillTemplate(req.user.phone, name, defaultAmount, installment.values);
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal simpan bill: ${err.message}`);
  }
});

router.post("/hub/vault/bills/:id/update", requireAuth, async (req, res) => {
  const name = (req.body.name || "").trim();
  const defaultAmountRaw = (req.body.default_amount || "").trim();
  const defaultAmount = defaultAmountRaw ? parseFloat(defaultAmountRaw) : null;

  if (!name) return redirectWithError(res, "/hub/vault", "Bill name can't be empty.");

  try {
    const existing = await getBillTemplateById(req.user.phone, req.params.id);
    if (!existing) return redirectWithError(res, "/hub/vault", "Bill not found.");

    const installment = parseInstallment(req.body, existing);
    if (installment.error) return redirectWithError(res, "/hub/vault", installment.error);

    await updateBillTemplate(req.user.phone, req.params.id, { name, defaultAmount, installment: installment.values });
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal update bill: ${err.message}`);
  }
});

router.post("/hub/vault/bills/:id/delete", requireAuth, async (req, res) => {
  try {
    const existing = await getBillTemplateById(req.user.phone, req.params.id);
    if (!existing) return redirectWithError(res, "/hub/vault", "Bill not found.");

    await deleteBillTemplate(req.user.phone, req.params.id);
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal hapus bill: ${err.message}`);
  }
});

router.post("/hub/vault/bills/:id/pay", requireAuth, async (req, res) => {
  const amountRaw = (req.body.amount || "").trim();

  try {
    const existing = await getBillTemplateById(req.user.phone, req.params.id);
    if (!existing) return redirectWithError(res, "/hub/vault", "Bill not found.");

    if (isBillPaidOff(existing)) return redirectWithError(res, "/hub/vault", "This bill is already paid off.");

    const amount = amountRaw ? parseFloat(amountRaw) : Number(existing.default_amount);
    if (isNaN(amount) || amount <= 0) {
      return redirectWithError(res, "/hub/vault", "Invalid payment amount.");
    }

    const account = await resolveAccount(req.user.phone, req.body.account_id);
    if (account.error) return redirectWithError(res, "/hub/vault", account.error);
    await payBill(req.user.phone, existing.name, amount, account.id);
    if (existing.installment_total) {
      await saveInstallmentPaid(req.user.phone, existing.id, (existing.installment_paid || 0) + 1);
    }
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal catat pembayaran: ${err.message}`);
  }
});

// Isi account.accountId buat label rekening di plan. Beda dari resolveAccount: semua jenis
// rekening boleh. undefined kalau fitur rekening belum aktif.
async function resolvePlanAccount(phone, accountId) {
  const accounts = await getAccounts(phone);
  if (!accounts) return {};
  if (!accountId) return { accountId: null };
  return accounts.some((a) => a.id === accountId) ? { accountId } : { error: "Account not found." };
}

// return { error } kalau input nggak valid
function parseAllocation(body) {
  const name = (body.name || "").trim();
  const amount = parseFloat(body.amount);
  const source = body.source;
  if (!name) return { error: "Allocation name can't be empty." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Invalid allocation amount." };
  if (!ALLOCATION_SOURCES.includes(source)) return { error: "Invalid allocation type." };
  return { name, amount, source };
}

router.post("/hub/vault/allocations", requireAuth, async (req, res) => {
  const allocation = parseAllocation(req.body);
  if (allocation.error) return redirectWithError(res, "/hub/vault", allocation.error);

  try {
    const label = await resolvePlanAccount(req.user.phone, req.body.account_id);
    if (label.error) return redirectWithError(res, "/hub/vault", label.error);
    await createAllocation(req.user.phone, { ...allocation, ...label });
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal simpan alokasi: ${err.message}`);
  }
});

router.post("/hub/vault/allocations/:id/update", requireAuth, async (req, res) => {
  const allocation = parseAllocation(req.body);
  if (allocation.error) return redirectWithError(res, "/hub/vault", allocation.error);

  try {
    const label = await resolvePlanAccount(req.user.phone, req.body.account_id);
    if (label.error) return redirectWithError(res, "/hub/vault", label.error);
    const found = await updateAllocation(req.user.phone, req.params.id, { ...allocation, ...label });
    if (!found) return redirectWithError(res, "/hub/vault", "Allocation not found.");
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal update alokasi: ${err.message}`);
  }
});

router.post("/hub/vault/allocations/:id/delete", requireAuth, async (req, res) => {
  try {
    const found = await deleteAllocation(req.user.phone, req.params.id);
    if (!found) return redirectWithError(res, "/hub/vault", "Allocation not found.");
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal hapus alokasi: ${err.message}`);
  }
});

// ===== Accounts =====

router.post("/hub/vault/accounts", requireAuth, async (req, res) => {
  const name = (req.body.name || "").trim();
  const kind = req.body.kind;
  const balance = req.body.balance ? Number(req.body.balance) : 0;
  if (!name) return redirectWithError(res, "/hub/vault", "Account name can't be empty.");
  if (!ACCOUNT_KINDS.includes(kind)) return redirectWithError(res, "/hub/vault", "Invalid account type.");
  if (!Number.isFinite(balance)) return redirectWithError(res, "/hub/vault", "Invalid balance.");

  try {
    await createAccount(req.user.phone, { name, kind, balance: isLedgerAccount({ kind }) ? balance : 0 });
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    if (err.code === "23505") return redirectWithError(res, "/hub/vault", "You already have an account of that type.");
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal simpan rekening: ${err.message}`);
  }
});

// Literal "move" didaftarkan sebelum route :id
router.post("/hub/vault/accounts/move", requireAuth, async (req, res) => {
  const phone = req.user.phone;
  const amount = Number(req.body.amount);
  const note = (req.body.note || "").trim();
  if (!Number.isFinite(amount) || amount <= 0) return redirectWithError(res, "/hub/vault", "Invalid amount.");

  try {
    const accounts = (await getAccounts(phone)) || [];
    const from = accounts.find((a) => a.id === req.body.from);
    const to = accounts.find((a) => a.id === req.body.to);
    if (!from || !to) return redirectWithError(res, "/hub/vault", "Account not found.");
    if (from.id === to.id) return redirectWithError(res, "/hub/vault", "Pick two different accounts.");
    // GoPay <-> tabungan nggak langsung, harus lewat rekening main/regular
    if (!isLedgerAccount(from) && !isLedgerAccount(to)) {
      return redirectWithError(res, "/hub/vault", `Move it to your main account first, then to ${to.name}.`);
    }

    if (from.kind === "spending") {
      await saveExpenseLogsBatch(phone, [
        { description: note || `To ${to.name}`, category: "Transfer", amount, type: "Transfer", accountId: to.id },
      ]);
    } else if (from.kind === "savings") {
      if (amount > (await getSavingsTotal(phone))) {
        return redirectWithError(res, "/hub/vault", "Can't move more than your current savings.");
      }
      await saveSavingsEntry(phone, amount, "withdrawal", note, to.id);
    } else if (to.kind === "savings") {
      await saveSavingsEntry(phone, amount, "deposit", note, from.id);
    } else if (to.kind === "spending") {
      await saveExpenseLogsBatch(phone, [
        { description: note || "Weekly Topup", category: "Topup", amount, type: "Income", accountId: from.id },
      ]);
    } else {
      await saveTransfer(phone, from.id, to.id, amount, note);
    }
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal pindah uang: ${err.message}`);
  }
});

// Ganti nama dan/atau cocokkan saldo dengan saldo asli. Koreksinya masuk ke starting_balance,
// jadi Cash left nggak ikut berubah.
router.post("/hub/vault/accounts/:id/update", requireAuth, async (req, res) => {
  const name = (req.body.name || "").trim();
  const balanceRaw = (req.body.balance || "").trim();
  if (!name) return redirectWithError(res, "/hub/vault", "Account name can't be empty.");
  if (balanceRaw && !Number.isFinite(Number(balanceRaw))) return redirectWithError(res, "/hub/vault", "Invalid balance.");

  try {
    const account = ((await getAccountsWithBalance(req.user.phone)) || []).find((a) => a.id === req.params.id);
    if (!account) return redirectWithError(res, "/hub/vault", "Account not found.");

    let startingBalance = Number(account.starting_balance) || 0;
    if (balanceRaw && isLedgerAccount(account)) startingBalance += Number(balanceRaw) - account.balance;
    await updateAccount(req.user.phone, account.id, { name, startingBalance });
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal update rekening: ${err.message}`);
  }
});

router.post("/hub/vault/accounts/:id/delete", requireAuth, async (req, res) => {
  try {
    const found = await deleteAccount(req.user.phone, req.params.id);
    if (!found) return redirectWithError(res, "/hub/vault", "Account not found.");
    res.redirect("/hub/vault?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/hub/vault", `Gagal hapus rekening: ${err.message}`);
  }
});
