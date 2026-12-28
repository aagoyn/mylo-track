import { supabase } from "../../shared/supabase-client.js";
import { getMonthBoundsWib as getCurrentMonthBoundsWib } from "../../spending/supabase.js";

const SAVINGS_TYPES = ["deposit", "withdrawal", "opening_balance"];

// ===== Income =====

export async function saveIncome(phone, amount, note) {
  const { error } = await supabase.from("income_logs").insert({ phone, amount, note: note || null });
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

export async function saveSavingsEntry(phone, amount, type, note) {
  if (!SAVINGS_TYPES.includes(type)) {
    throw new Error(`Tipe savings tidak valid: "${type}"`);
  }
  const { error } = await supabase.from("savings_logs").insert({ phone, amount, type, note: note || null });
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
    .select("id, name, default_amount, created_at")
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
    .select("id, name, default_amount")
    .eq("phone", phone)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createBillTemplate(phone, name, defaultAmount) {
  const { error } = await supabase
    .from("bill_templates")
    .insert({ phone, name, default_amount: defaultAmount });
  if (error) throw error;
}

export async function updateBillTemplate(phone, id, { name, defaultAmount }) {
  const { error } = await supabase
    .from("bill_templates")
    .update({ name, default_amount: defaultAmount })
    .eq("phone", phone)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteBillTemplate(phone, id) {
  const { error } = await supabase.from("bill_templates").delete().eq("phone", phone).eq("id", id);
  if (error) throw error;
}

export async function payBill(phone, name, amount) {
  const { error } = await supabase.from("bill_payments").insert({ phone, name, amount });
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

export async function saveMiscExpense(phone, amount, note) {
  const { error } = await supabase.from("misc_expense_logs").insert({ phone, amount, note: note || null });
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

// Return null kalau tabelnya belum dibuat di Supabase, biar halaman Vault tetap kebuka.
export async function getAllocations(phone) {
  const { data, error } = await supabase
    .from("vault_allocations")
    .select("id, name, amount, source")
    .eq("phone", phone)
    .order("created_at", { ascending: true });
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return null;
    throw error;
  }
  return data;
}

export async function createAllocation(phone, { name, amount, source }) {
  const { error } = await supabase.from("vault_allocations").insert({ phone, name, amount, source });
  if (error) throw error;
}

// update & delete return false kalau id-nya nggak ada / bukan punya user ini
export async function updateAllocation(phone, id, { name, amount, source }) {
  const { data, error } = await supabase
    .from("vault_allocations")
    .update({ name, amount, source })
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
