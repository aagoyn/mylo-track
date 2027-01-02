import { supabase } from "../shared/supabase-client.js";

export async function uploadReceiptImage(phone, imageBuffer, mimeType) {
  const ext = mimeType.split("/")[1] || "jpg";
  const path = `${phone}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from("receipt-photos")
    .upload(path, imageBuffer, { contentType: mimeType });
  if (error) throw error;

  const { data } = supabase.storage.from("receipt-photos").getPublicUrl(path);
  return data.publicUrl;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function wibNow() {
  return new Date(Date.now() + WIB_OFFSET_MS);
}

function wibPartsToIso(year, month, day, hour = 0, minute = 0, second = 0) {
  return new Date(Date.UTC(year, month, day, hour, minute, second) - WIB_OFFSET_MS).toISOString();
}

export function getDayBoundsWib() {
  const now = wibNow();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  return {
    startISO: wibPartsToIso(y, m, d, 0, 0, 0),
    endISO: wibPartsToIso(y, m, d, 23, 59, 59),
  };
}

// minggu kalender Senin-Minggu, biar konsisten sama versi Google Apps Script sebelumnya
export function getWeekBoundsWib() {
  const now = wibNow();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  const dayOfWeek = now.getUTCDay() || 7; // Senin=1 ... Minggu=7
  const monday = d - dayOfWeek + 1;
  return {
    startISO: wibPartsToIso(y, m, monday, 0, 0, 0),
    endISO: wibPartsToIso(y, m, monday + 6, 23, 59, 59),
  };
}

// Payday = hari kerja terakhir tiap bulan (skip Sabtu/Minggu). Satu-satunya tempat yang tau
// definisi "kapan gajian" - semua fungsi siklus bulanan di bawah manggil ini, jangan hardcode
// ulang logicnya di tempat lain kalau aturan gajian berubah.
function getPaydayDateWib(year, month) {
  let day = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(); // tanggal terakhir kalender bulan itu
  while ([0, 6].includes(new Date(Date.UTC(year, month, day)).getUTCDay())) {
    day -= 1;
  }
  return day;
}

// Siklus bulanan = payday bulan ini s/d sehari sebelum payday bulan depan (bukan tanggal
// kalender 1-akhir bulan), biar align sama kapan gaji beneran cair - lihat getPaydayDateWib.
function getPaydayCycleBounds(year, month) {
  const startDay = getPaydayDateWib(year, month);
  const next = new Date(Date.UTC(year, month + 1, 1));
  const nextY = next.getUTCFullYear();
  const nextM = next.getUTCMonth();
  const endDay = getPaydayDateWib(nextY, nextM) - 1;
  return {
    startISO: wibPartsToIso(year, month, startDay, 0, 0, 0),
    endISO: wibPartsToIso(nextY, nextM, endDay, 23, 59, 59),
  };
}

// "Bulan label" siklus aktif sekarang - kalau hari ini SUDAH lewat/pas payday bulan ini, siklus
// aktif adalah bulan ini; kalau BELUM, siklus aktif masih yang dimulai payday bulan lalu.
function activeCycleYearMonth(now) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  if (d >= getPaydayDateWib(y, m)) return { y, m };
  const prev = new Date(Date.UTC(y, m - 1, 1));
  return { y: prev.getUTCFullYear(), m: prev.getUTCMonth() };
}

export function getMonthBoundsWib() {
  const { y, m } = activeCycleYearMonth(wibNow());
  return getPaydayCycleBounds(y, m);
}

// Versi KALENDER (tanggal 1 - akhir bulan) - KHUSUS buat tab "This Month" + month-selector di
// /dashboard/spending, beda konsep sama getMonthBoundsWib() di atas (yang payday-cycle, dipakai
// Vault/Bills). Sengaja dipisah: breakdown kategori "This Month" di sini user maunya kalender
// murni, bukan ikut cycle gajian.
export function getCalendarMonthBoundsFor(monthKey) {
  const [y, m] = monthKey.split("-").map(Number);
  return {
    startISO: wibPartsToIso(y, m - 1, 1, 0, 0, 0),
    endISO: wibPartsToIso(y, m, 0, 23, 59, 59), // tanggal 0 bulan depan = akhir bulan ini
  };
}

export function currentCalendarMonthKeyWib() {
  const now = wibNow();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

// "YYYY-MM-DD" hari ini (WIB) - dipakai default value <input type="date"> di form Log Expense.
export function todayDateKeyWib() {
  const now = wibNow();
  return now.toISOString().slice(0, 10);
}

// Autodebet harian (autodebit.js) cuma motong saldo. Sengaja disembunyiin dari semua daftar, total,
// dan chart - usernya mau lupa sama uang ini. category null tetap ikut kebaca.
export const AUTODEBIT_CATEGORY = "Autodebit";
const VISIBLE_ONLY = `category.is.null,category.neq.${AUTODEBIT_CATEGORY}`;

export async function getLastExpenseLog(phone) {
  const { data, error } = await supabase
    .from("expense_logs")
    .select("*")
    .eq("phone", phone)
    .order("seq", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getLastBalance(phone) {
  const last = await getLastExpenseLog(phone);
  return last ? Number(last.balance_after) || 0 : 0;
}

// hitung running balance tiap item di JS, insert semua sekaligus (1 query,
// bukan 2xN query kayak nyimpen satu-satu bergantian)
// `.select()` dibalikin sekalian (rows) buat caller yang butuh render item baru tanpa query lagi
// (lihat POST /hub/quick-expense) - caller lama yang cuma butuh balanceAfter nggak kepengaruh,
// cuma nambah 1 field di return value.
// Belanja yang dibayar dari rekening lain (account_id keisi) nggak motong saldo Spending/GoPay.
// Transfer = uang keluar dari GoPay ke rekening account_id (mis. tarik tunai), bukan pengeluaran.
function balanceDelta(type, amount, accountId) {
  if (type === "Income") return amount;
  if (type === "Transfer") return -amount;
  return accountId ? 0 : -amount;
}

export async function saveExpenseLogsBatch(phone, dtos) {
  let balance = await getLastBalance(phone);
  const rows = dtos.map((dto) => {
    balance += balanceDelta(dto.type, dto.amount, dto.accountId);
    return {
      phone,
      description: dto.description,
      category: dto.category,
      amount: dto.amount,
      type: dto.type,
      balance_after: balance,
      image_url: dto.imageUrl || null,
      // dto.createdAt dipakai buat "Log for a past date" (Log Expense di /dashboard/spending) -
      // kalau nggak diisi, kolom ini dilepas sama sekali biar jatuh ke default now() di DB.
      ...(dto.createdAt ? { created_at: dto.createdAt } : {}),
      // rekening asal topup ("Move money" di Vault) atau rekening yang dipakai bayar ("Paid with")
      ...(dto.accountId ? { account_id: dto.accountId } : {}),
    };
  });

  const { data, error } = await supabase
    .from("expense_logs")
    .insert(rows)
    .select("id, description, category, amount, type, created_at");
  if (error) throw error;

  return { balanceAfter: balance, rows: data || [] };
}

// Transaksi terakhir yang kelihatan user (buat undo / koreksi kategori di Telegram)
async function getLastVisibleExpenseLog(phone) {
  const { data, error } = await supabase
    .from("expense_logs")
    .select("*")
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .order("seq", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteLastExpenseLog(phone) {
  const last = await getLastVisibleExpenseLog(phone);
  if (!last) return null;

  // bisa ada autodebet setelahnya, jadi saldo berikutnya ikut dihitung ulang
  await deleteExpenseLog(phone, last.id);

  return { description: last.description, amount: last.amount, category: last.category };
}

export async function updateLastCategory(phone, newCategory) {
  const last = await getLastVisibleExpenseLog(phone);
  if (!last) return null;

  const { error } = await supabase
    .from("expense_logs")
    .update({ category: newCategory })
    .eq("id", last.id);
  if (error) throw error;

  // "Belajar" dari koreksi manual ini - deskripsi transaksi yang baru aja dikoreksi disimpan
  // sebagai keyword, biar transaksi berikutnya dengan deskripsi serupa langsung kebaca bener
  // tanpa nunggu di-hardcode di categorize.js. Lihat detectCategory().
  await saveCategoryOverride(phone, last.description, newCategory);

  return last.description;
}

export async function saveCategoryOverride(phone, keyword, category) {
  const normalized = String(keyword).toLowerCase().trim().replace(/\s+/g, " ");
  if (!normalized) return;

  const { error } = await supabase
    .from("category_overrides")
    .upsert(
      { phone, keyword: normalized, category, updated_at: new Date().toISOString() },
      { onConflict: "phone,keyword" }
    );
  if (error) throw error;
}

// Koreksi kategori dari web dashboard (row mana aja di tabel Recent Transactions, bukan cuma
// transaksi terakhir kayak updateLastCategory). filter phone+id karena id-nya dikirim dari
// form web, dianggap input klien.
export async function updateExpenseLogCategory(phone, id, newCategory) {
  const { data, error } = await supabase
    .from("expense_logs")
    .update({ category: newCategory })
    .eq("phone", phone)
    .eq("id", id)
    .select("description")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  await saveCategoryOverride(phone, data.description, newCategory);
  return data.description;
}

// balance_after itu running balance urut `seq` - kalau nominal/tipe satu row berubah atau row
// dihapus, semua row SETELAHNYA (seq >= fromSeq) harus dihitung ulang. Baseline-nya balance_after
// row terakhir sebelum fromSeq. Cuma row yang nilainya berubah yang di-upsert (chunk 500).
async function recomputeBalancesFrom(phone, fromSeq) {
  const { data: prev, error: prevErr } = await supabase
    .from("expense_logs")
    .select("balance_after")
    .eq("phone", phone)
    .lt("seq", fromSeq)
    .order("seq", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (prevErr) throw prevErr;

  const { data: rows, error } = await supabase
    .from("expense_logs")
    .select("*")
    .eq("phone", phone)
    .gte("seq", fromSeq)
    .order("seq", { ascending: true });
  if (error) throw error;

  let balance = prev ? Number(prev.balance_after) || 0 : 0;
  const changed = [];
  for (const r of rows || []) {
    const amount = Number(r.amount) || 0;
    balance += balanceDelta(r.type, amount, r.account_id);
    if (Number(r.balance_after) !== balance) changed.push({ ...r, balance_after: balance });
  }
  for (let i = 0; i < changed.length; i += 500) {
    const { error: upErr } = await supabase
      .from("expense_logs")
      .upsert(changed.slice(i, i + 500), { onConflict: "id" });
    if (upErr) throw upErr;
  }
}

// Edit transaksi dari web (deskripsi, nominal, tanggal). Tanggal cuma ganti created_at - urutan
// running balance tetap ikut seq (urutan input), sama kayak "Log for a past date".
// accountId: undefined = nggak diubah, null = balik ke saldo Spending.
export async function updateExpenseLog(phone, id, { description, amount, createdAt, accountId }) {
  const patch = { description, amount };
  if (accountId !== undefined) patch.account_id = accountId;
  if (createdAt) patch.created_at = createdAt;

  const { data, error } = await supabase
    .from("expense_logs")
    .update(patch)
    .eq("phone", phone)
    .eq("id", id)
    .select("seq")
    .maybeSingle();
  if (error) throw error;
  if (!data) return false;

  await recomputeBalancesFrom(phone, data.seq);
  return true;
}

export async function deleteExpenseLog(phone, id) {
  const { data, error } = await supabase
    .from("expense_logs")
    .delete()
    .eq("phone", phone)
    .eq("id", id)
    .select("seq")
    .maybeSingle();
  if (error) throw error;
  if (!data) return false;

  await recomputeBalancesFrom(phone, data.seq);
  return true;
}

export async function getCategoryOverrides(phone) {
  const { data, error } = await supabase
    .from("category_overrides")
    .select("keyword, category")
    .eq("phone", phone);
  if (error) throw error;
  return data || [];
}

// total = semua belanja. budgetSpent = cuma yang motong saldo Spending/GoPay (tanpa "Paid with"
// rekening lain), ini yang dibandingin sama budget mingguan.
export async function getAggregatedExpenses(phone, startISO, endISO) {
  const { data, error } = await supabase
    .from("expense_logs")
    .select("*") // account_id ikut kalau kolomnya sudah ada
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .eq("type", "Expense")
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;

  const categories = {};
  let total = 0;
  let budgetSpent = 0;
  for (const row of data) {
    const amount = Number(row.amount) || 0;
    total += amount;
    if (!row.account_id) budgetSpent += amount;
    categories[row.category] = (categories[row.category] || 0) + amount;
  }
  return { total, budgetSpent, categories, count: data.length };
}

export async function getWeekExpenseLogs(phone) {
  const { startISO, endISO } = getWeekBoundsWib();
  const { data, error } = await supabase
    .from("expense_logs")
    .select("amount, category, created_at")
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .eq("type", "Expense")
    .gte("created_at", startISO)
    .lte("created_at", endISO);
  if (error) throw error;
  return data;
}

export async function getRecentExpenseLogs(phone, limit = 20) {
  const { data, error } = await supabase
    .from("expense_logs")
    .select("*") // account_id ikut kalau kolomnya sudah ada
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// Frequent Chips (Quick Expense di /hub) - transaksi yang paling sering berulang persis dalam
// 30 hari terakhir, dikelompokkan dari kemiripan description (case-insensitive) + amount yang
// dibulatkan. Dihitung di JS (bukan SQL GROUP BY) karena datanya kecil per user & logic grouping-nya
// (normalize + round) lebih gampang dibaca di sini.
export async function getFrequentExpenses(phone, days = 30, limit = 5) {
  const sinceISO = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("expense_logs")
    .select("description, amount")
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .eq("type", "Expense")
    .gte("created_at", sinceISO);
  if (error) throw error;

  const counts = new Map();
  for (const row of data || []) {
    const amount = Math.round(Number(row.amount) || 0);
    if (!amount) continue;
    const key = `${String(row.description || "").toLowerCase().trim()}__${amount}`;
    const entry = counts.get(key) || { description: row.description, amount, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }

  return [...counts.values()]
    .filter((e) => e.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

// Search Recent Transactions di /dashboard/spending - cari minimal 30 hari ke belakang (bukan
// cuma transaksi bulan aktif yang lagi ditampilin), cocokin ke description ATAU category.
export async function searchTransactions(phone, keyword, days = 30, limit = 50) {
  const sinceISO = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("expense_logs")
    .select("*")
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .gte("created_at", sinceISO)
    .or(`description.ilike.%${keyword}%,category.ilike.%${keyword}%`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

export async function searchExpenseLogs(phone, keyword, limit = 10) {
  const { data, error } = await supabase
    .from("expense_logs")
    .select("description, category, amount, created_at")
    .eq("phone", phone)
    .or(VISIBLE_ONLY)
    .eq("type", "Expense")
    .ilike("description", `%${keyword}%`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// Dipakai bareng GET /hub, POST /hub/quick-expense, & /dashboard/spending - "remaining" dari
// getWeeklyBudget (total budget minggu ini, derived dari ledger) dikurangi yang udah kepake
// minggu ini, dibagi rata ke sisa hari (termasuk hari ini). Satu-satunya sumber formula ini biar
// /hub dan /dashboard/spending selalu nunjukkin angka Safe-to-Spend yang sama persis.
export function safeToSpendPerDayFrom(budget, spentThisWeek, now) {
  const remaining = budget - spentThisWeek;
  const dayOfWeek = now.getUTCDay() || 7; // Senin=1 ... Minggu=7
  const daysLeftInWeek = 8 - dayOfWeek; // termasuk hari ini
  return budget && remaining > 0 && daysLeftInWeek > 0 ? remaining / daysLeftInWeek : null;
}

// Weekly budget selalu diturunin langsung dari ledger (Running Balance + yang udah kepake
// minggu ini), bukan disimpan & di-rollover manual di kolom terpisah - "Weekly Topup" adalah
// satu-satunya jenis Income yang pernah di-insert (lihat handleTopup & POST .../topup), jadi
// Running Balance itu sendiri SAMA PERSIS dengan budget yang udah bener kalau di-rollover
// minggu demi minggu sejak awal - dengan derivasi ini nggak ada state anchor yang bisa basi/korup
export async function getWeeklyBudget(phone) {
  const { startISO, endISO } = getWeekBoundsWib();
  const [balance, { budgetSpent }] = await Promise.all([
    getLastBalance(phone),
    getAggregatedExpenses(phone, startISO, endISO),
  ]);
  return balance + budgetSpent;
}

// Total uang yang keluar dari pool Vault buat belanja harian: topup ke GoPay + belanja di Spending
// yang dibayar langsung dari rekening lain. Belanja dari GoPay nggak dihitung, uangnya sudah
// keluar waktu topup. Transfer dari GoPay ke rekening lain balik lagi ke pool, jadi dikurangi.
async function sumTopups(phone, applyRange = (query) => query) {
  const base = () => applyRange(supabase.from("expense_logs").select("amount, type").eq("phone", phone));
  let { data, error } = await base().or(
    "and(type.eq.Income,category.eq.Topup),type.eq.Transfer,and(type.eq.Expense,account_id.not.is.null)"
  );
  // kolom account_id belum ditambahkan di Supabase
  if (error?.code === "42703") ({ data, error } = await base().eq("type", "Income").eq("category", "Topup"));
  if (error) throw error;
  return data.reduce((sum, row) => {
    const amount = Number(row.amount) || 0;
    return row.type === "Transfer" ? sum - amount : sum + amount;
  }, 0);
}

export async function getTopupTotal(phone, startISO, endISO) {
  return sumTopups(phone, (query) => query.gte("created_at", startISO).lte("created_at", endISO));
}

// Versi all-time dari getTopupTotal (tanpa filter tanggal) - dipakai Vault buat running balance
// yang nge-carry defisit/surplus antar-cycle, bukan cuma cycle aktif.
export async function getTopupTotalAllTime(phone) {
  return sumTopups(phone);
}
