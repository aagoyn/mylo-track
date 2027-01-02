import { supabase } from "../shared/supabase-client.js";
import { AUTODEBIT_CATEGORY, saveExpenseLogsBatch, todayDateKeyWib } from "./supabase.js";

// Autodebet harian GoPay -> tabungan di luar app. Cuma motong saldo Spending: barisnya disembunyiin
// dari history & total (VISIBLE_ONLY di supabase.js), dan nggak nyentuh Savings / rekening di Vault.

// Potongan paling awal (permintaan user): dinyalakan sebelum tanggal ini pun baru motong di sini
const FIRST_DATE = "2027-01-03";

const isMissingTable = (error) => error.code === "PGRST205" || error.code === "42P01";

function nextDateKey(dateKey) {
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
}

// undefined = tabelnya belum dibuat di Supabase, null = belum pernah diatur
export async function getAutodebit(phone) {
  const { data, error } = await supabase
    .from("spending_autodebits")
    .select("phone, amount, active, next_date")
    .eq("phone", phone)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return undefined;
    throw error;
  }
  return data;
}

async function chargeDue(row, today) {
  const dates = [];
  for (let d = row.next_date; d <= today; d = nextDateKey(d)) dates.push(d);
  if (!dates.length) return;

  // Klaim dulu (next_date harus masih sama) biar tick yang barengan / 2 server nggak motong dobel
  const claimedDate = nextDateKey(today);
  const { data: claimed, error } = await supabase
    .from("spending_autodebits")
    .update({ next_date: claimedDate })
    .eq("phone", row.phone)
    .eq("active", true)
    .eq("next_date", row.next_date)
    .select("phone");
  if (error) throw error;
  if (!claimed.length) return;

  try {
    await saveExpenseLogsBatch(
      row.phone,
      dates.map((date) => ({
        description: "Autodebet tabungan",
        category: AUTODEBIT_CATEGORY,
        amount: Number(row.amount),
        type: "Expense",
        createdAt: `${date}T00:00:00+07:00`,
      }))
    );
  } catch (err) {
    // gagal nyatet -> balikin tanggalnya biar dicoba lagi di tick berikutnya
    const { error: revertError } = await supabase
      .from("spending_autodebits")
      .update({ next_date: row.next_date })
      .eq("phone", row.phone)
      .eq("next_date", claimedDate);
    if (revertError) console.error("Gagal balikin next_date autodebet:", revertError);
    throw err;
  }
}

// Dipanggil scheduler tiap menit. Hari yang kelewat (server mati) ikut disusulin.
export async function runDueAutodebits() {
  const today = todayDateKeyWib();
  const { data, error } = await supabase
    .from("spending_autodebits")
    .select("phone, amount, active, next_date")
    .eq("active", true)
    .lte("next_date", today);
  if (error) {
    if (isMissingTable(error)) return;
    throw error;
  }
  for (const row of data) {
    await chargeDue(row, today).catch((err) => console.error("Autodebet gagal:", err));
  }
}

// next_date yang sudah lewat hari ini dipertahankan, jadi off -> on di hari yang sama nggak motong lagi
export async function saveAutodebit(phone, amount) {
  const today = todayDateKeyWib();
  const current = await getAutodebit(phone);
  if (current === undefined) throw new Error("Tabel spending_autodebits belum dibuat di Supabase.");
  if (current?.active) await chargeDue(current, today); // tunggakan pakai nominal lama

  const nextDate = [today, FIRST_DATE, current?.active ? nextDateKey(today) : current?.next_date || today].sort().at(-1);
  const row = { phone, amount, active: true, next_date: nextDate };
  const { error } = await supabase.from("spending_autodebits").upsert(row, { onConflict: "phone" });
  if (error) throw error;
  await chargeDue(row, today);
}

export async function stopAutodebit(phone) {
  const { error } = await supabase.from("spending_autodebits").update({ active: false }).eq("phone", phone);
  if (error) throw error;
}
