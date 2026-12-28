import { supabase } from "../../shared/supabase-client.js";
import { getMonthBoundsWib as getCurrentMonthBoundsWib, getLastBalance } from "../../spending/supabase.js";

const SAVINGS_TYPES = ["deposit", "withdrawal", "opening_balance"];

// ===== Income =====

export async function saveIncome(phone, amount, note, accountId) {
  const { error } = await supabase.from("income_logs").insert({ phone, amount, note: note || null, ...(accountId ? { account_id: accountId } : {}) });
  if (error) throw error;
}

export async function getRecentIncomeLogs(phone, limit = 10) {
  const { data, error } = await supabase
    .from("income_logs")
    .select("amount, note, created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

export async function getMonthlyIncomeTotal(phone) {
  const { startISO, endISO } = getCurrentMonthBoundsWib();
  const { data, error } = await supabase
    .from("income_logs")
    .select("amount")
    .eq("phone", phone)
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;
  return data.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

export async function getAllTimeIncomeTotal(phone) {
  const { data, error } = await supabase.from("income_logs").select("amount").eq("phone", phone);
  if (error) throw error;
  return data.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

// ===== Savings =====

export async function saveSavingsEntry(phone, amount, type, note, accountId) {
  if (!SAVINGS_TYPES.includes(type)) {
    throw new Error(`Tipe savings tidak valid: "${type}"`);
  }
  const { error } = await supabase.from("savings_logs").insert({ phone, amount, type, note: note || null, ...(accountId ? { account_id: accountId } : {}) });
  if (error) throw error;
}

function netSavings(rows) {
  return rows.reduce((sum, row) => {
    const amount = Number(row.amount) || 0;
    return row.type === "withdrawal" ? sum - amount : sum + amount;
  }, 0);
}

export async function getSavingsTotal(phone) {
  const { data, error } = await supabase.from("savings_logs").select("amount, type").eq("phone", phone);
  if (error) throw error;
  return netSavings(data);
}

// opening_balance sengaja dikecualikan - itu saldo tabungan lama, bukan aktivitas nabung
// bulan ini, jadi ga boleh ikut ngurangin Monthly Remaining
export async function getMonthlySavingsNet(phone) {
  const { startISO, endISO } = getCurrentMonthBoundsWib();
  const { data, error } = await supabase
    .from("savings_logs")
    .select("amount, type")
    .eq("phone", phone)
    .in("type", ["deposit", "withdrawal"])
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;
  return netSavings(data);
}

// Cuma uang yang ditabung (tanpa dikurangi withdrawal) - buat progress Savings di Monthly plan
export async function getMonthlySavingsDeposited(phone) {
  const { startISO, endISO } = getCurrentMonthBoundsWib();
  const { data, error } = await supabase
    .from("savings_logs")
    .select("amount, type")
    .eq("phone", phone)
    .eq("type", "deposit")
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;
  return netSavings(data);
}

// Sama alasannya kayak getMonthlySavingsNet - opening_balance itu saldo tabungan lama (BUKAN
// hasil dari allTimeIncome yang ke-log), jadi harus dikecualikan dari running balance biar nggak
// bikin defisit palsu sebesar opening_balance yang pernah di-set.
export async function getAllTimeSavingsNet(phone) {
  const { data, error } = await supabase
    .from("savings_logs")
    .select("amount, type")
    .eq("phone", phone)
    .in("type", ["deposit", "withdrawal"]);
  if (error) throw error;
  return netSavings(data);
}

export async function getRecentSavingsLogs(phone, limit = 10) {
  const { data, error } = await supabase
    .from("savings_logs")
    .select("amount, type, note, created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// ===== Bills =====

export async function getBillTemplates(phone) {
  const { data, error } = await supabase
    .from("bill_templates")
    .select("*") // kolom cicilan ikut kalau sudah ada
    .eq("phone", phone)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

// dipakai buat verifikasi ownership sebelum update/delete/pay - id-nya dikirim dari form (input
// klien), sama alasannya kayak getFoodLogById di calorie/supabase.js
export async function getBillTemplateById(phone, id) {
  const { data, error } = await supabase
    .from("bill_templates")
    .select("*")
    .eq("phone", phone)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Cicilan yang sudah lunas nggak ditagih lagi
export function isBillPaidOff(template) {
  return template.installment_total > 0 && template.installment_paid >= template.installment_total;
}

// installment: { installment_total, installment_paid }, {} kalau bukan cicilan
export async function createBillTemplate(phone, name, defaultAmount, installment = {}) {
  const { error } = await supabase
    .from("bill_templates")
    .insert({ phone, name, default_amount: defaultAmount, ...installment });
  if (error) throw error;
}

export async function updateBillTemplate(phone, id, { name, defaultAmount, installment = {} }) {
  const { error } = await supabase
    .from("bill_templates")
    .update({ name, default_amount: defaultAmount, ...installment })
    .eq("phone", phone)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteBillTemplate(phone, id) {
  const { error } = await supabase.from("bill_templates").delete().eq("phone", phone).eq("id", id);
  if (error) throw error;
}

export async function payBill(phone, name, amount, accountId) {
  const { error } = await supabase.from("bill_payments").insert({ phone, name, amount, ...(accountId ? { account_id: accountId } : {}) });
  if (error) throw error;
}

export async function saveInstallmentPaid(phone, id, installmentPaid) {
  const { error } = await supabase
    .from("bill_templates")
    .update({ installment_paid: installmentPaid })
    .eq("phone", phone)
    .eq("id", id);
  if (error) throw error;
}

export async function getBillPaymentsThisMonth(phone) {
  const { startISO, endISO } = getCurrentMonthBoundsWib();
  const { data, error } = await supabase
    .from("bill_payments")
    .select("name, amount, created_at")
    .eq("phone", phone)
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;
  return data;
}

export async function getAllTimeBillsPaidTotal(phone) {
  const { data, error } = await supabase.from("bill_payments").select("amount").eq("phone", phone);
  if (error) throw error;
  return data.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

// ===== Other (one-off) expenses =====

export async function saveMiscExpense(phone, amount, note, accountId) {
  const { error } = await supabase.from("misc_expense_logs").insert({ phone, amount, note: note || null, ...(accountId ? { account_id: accountId } : {}) });
  if (error) throw error;
}

export async function getMonthlyMiscExpenseTotal(phone) {
  const { startISO, endISO } = getCurrentMonthBoundsWib();
  const { data, error } = await supabase
    .from("misc_expense_logs")
    .select("amount")
    .eq("phone", phone)
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;
  return data.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

export async function getAllTimeMiscExpenseTotal(phone) {
  const { data, error } = await supabase.from("misc_expense_logs").select("amount").eq("phone", phone);
  if (error) throw error;
  return data.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

export async function getRecentMiscExpenses(phone, limit = 10) {
  const { data, error } = await supabase
    .from("misc_expense_logs")
    .select("amount, note, created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// ===== Allocations (rencana bulanan) =====

export const ALLOCATION_SOURCES = ["bills", "topups", "misc", "savings", "buffer"];

function isMissingTable(error) {
  return error.code === "PGRST205" || error.code === "42P01";
}

// Return null kalau tabelnya belum dibuat di Supabase, biar halaman Vault tetap kebuka.
// select("*") biar tetap jalan walau kolom account_id belum ditambahkan.
export async function getAllocations(phone) {
  const { data, error } = await supabase
    .from("vault_allocations")
    .select("*")
    .eq("phone", phone)
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return data;
}

export async function createAllocation(phone, { name, amount, source, accountId }) {
  const { error } = await supabase.from("vault_allocations").insert({ phone, name, amount, source, ...(accountId ? { account_id: accountId } : {}) });
  if (error) throw error;
}

// update & delete return false kalau id-nya nggak ada / bukan punya user ini
// accountId undefined = fitur rekening belum aktif, null = labelnya dikosongkan
export async function updateAllocation(phone, id, { name, amount, source, accountId }) {
  const { data, error } = await supabase
    .from("vault_allocations")
    .update({ name, amount, source, ...(accountId !== undefined ? { account_id: accountId } : {}) })
    .eq("phone", phone)
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

export async function deleteAllocation(phone, id) {
  const { data, error } = await supabase
    .from("vault_allocations")
    .delete()
    .eq("phone", phone)
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

// ===== Accounts (saldo per rekening) =====

export const ACCOUNT_KINDS = ["main", "regular", "spending", "savings"];

// Return null kalau tabelnya belum dibuat di Supabase
export async function getAccounts(phone) {
  const { data, error } = await supabase
    .from("vault_accounts")
    .select("id, name, kind, starting_balance, created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return data;
}

async function getAccountRows(phone, table, columns) {
  const { data, error } = await supabase.from(table).select(columns).eq("phone", phone).not("account_id", "is", null);
  if (error) throw error;
  return data;
}

// Saldo main/regular = saldo awal + semua catatan yang ditandai rekening itu. Saldo spending &
// savings nggak dihitung ulang, langsung ikut saldo Spending dan total Savings.
export async function getAccountsWithBalance(phone) {
  const accounts = await getAccounts(phone);
  if (!accounts || !accounts.length) return accounts;

  const main = accounts.find((a) => a.kind === "main");
  const [income, bills, misc, savings, topups, transfers, savingsTotal, spendingBalance] = await Promise.all([
    getAccountRows(phone, "income_logs", "amount, account_id"),
    getAccountRows(phone, "bill_payments", "amount, account_id"),
    getAccountRows(phone, "misc_expense_logs", "amount, account_id"),
    getAccountRows(phone, "savings_logs", "amount, type, account_id"),
    getTopupRows(phone, accounts[0].created_at),
    getTransfers(phone),
    getSavingsTotal(phone),
    getLastBalance(phone),
  ]);

  const balances = new Map(accounts.map((a) => [a.id, Number(a.starting_balance) || 0]));
  const add = (id, amount) => {
    if (balances.has(id)) balances.set(id, balances.get(id) + (Number(amount) || 0));
  };
  income.forEach((r) => add(r.account_id, r.amount));
  bills.forEach((r) => add(r.account_id, -r.amount));
  misc.forEach((r) => add(r.account_id, -r.amount));
  savings.forEach((r) => add(r.account_id, r.type === "withdrawal" ? r.amount : -r.amount));
  transfers.forEach((r) => {
    add(r.from_account_id, -r.amount);
    add(r.to_account_id, r.amount);
  });
  // Belanja di Spending yang dibayar dari rekening ini juga ikut di sini (selalu punya account_id).
  // Topup dari halaman Spending / Telegram nggak punya rekening asal, jadi dianggap dari main.
  // Yang tercatat sebelum rekening main dibuat sudah termasuk di saldo awalnya.
  topups.forEach((r) => {
    if (r.type === "Transfer") add(r.account_id, r.amount);
    else if (r.account_id) add(r.account_id, -r.amount);
    else if (main && new Date(r.created_at) >= new Date(main.created_at)) add(main.id, -r.amount);
  });

  return accounts.map((a) => ({
    ...a,
    balance: a.kind === "spending" ? spendingBalance : a.kind === "savings" ? savingsTotal : balances.get(a.id),
  }));
}

// Semua yang keluar ke / balik dari Spending: topup sejak rekening dibuat + semua baris yang ditandai rekening
async function getTopupRows(phone, sinceISO) {
  const since = new Date(sinceISO).toISOString();
  const { data, error } = await supabase
    .from("expense_logs")
    .select("amount, type, account_id, created_at")
    .eq("phone", phone)
    .or(`account_id.not.is.null,and(type.eq.Income,category.eq.Topup,created_at.gte."${since}")`);
  if (error) throw error;
  return data;
}

async function getTransfers(phone) {
  const { data, error } = await supabase
    .from("vault_transfers")
    .select("from_account_id, to_account_id, amount")
    .eq("phone", phone);
  if (error) throw error;
  return data;
}

export async function getRecentTransfers(phone, limit = 10) {
  const { data, error } = await supabase
    .from("vault_transfers")
    .select("from_account_id, to_account_id, amount, note, created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
  return data;
}

export async function saveTransfer(phone, fromId, toId, amount, note, createdAt) {
  const { error } = await supabase
    .from("vault_transfers")
    .insert({
      phone,
      from_account_id: fromId,
      to_account_id: toId,
      amount,
      note: note || null,
      ...(createdAt ? { created_at: createdAt } : {}),
    });
  if (error) throw error;
}

export async function createAccount(phone, { name, kind, balance }) {
  const { error } = await supabase.from("vault_accounts").insert({ phone, name, kind, starting_balance: balance });
  if (error) throw error;
}

export async function updateAccount(phone, id, { name, startingBalance }) {
  const { error } = await supabase
    .from("vault_accounts")
    .update({ name, starting_balance: startingBalance })
    .eq("phone", phone)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteAccount(phone, id) {
  const { data, error } = await supabase.from("vault_accounts").delete().eq("phone", phone).eq("id", id).select("id");
  if (error) throw error;
  return data.length > 0;
}
