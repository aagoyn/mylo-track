import express from "express";
import multer from "multer";
import { TelegramClient } from "../shared/telegram.js";
import { analyzeReceiptImage } from "./gemini.js";
import { detectCategory, EXPENSE_CATEGORIES } from "./categorize.js";
import { parseExpenseInputs } from "./parse.js";
import { requireAuth } from "../shared/auth.js";
import { svgIcon } from "../shared/dashboard-layout.js";
import { getAllowedChatIds } from "../shared/users.js";
import { getAccounts } from "../hub/vault/supabase.js";
import { resolveAccount, getLedgerAccounts, saveSpendingEntries } from "../hub/vault/accounts.js";
import { getAutodebit, saveAutodebit, stopAutodebit } from "./autodebit.js";
import { renderSpendingDashboard, categoryColor } from "./dashboard.js";
import {
  saveExpenseLogsBatch,
  uploadReceiptImage,
  getLastBalance,
  deleteLastExpenseLog,
  updateLastCategory,
  updateExpenseLogCategory,
  updateExpenseLog,
  deleteExpenseLog,
  getCategoryOverrides,
  getAggregatedExpenses,
  getWeeklyBudget,
  safeToSpendPerDayFrom,
  searchExpenseLogs,
  searchTransactions,
  getRecentExpenseLogs,
  getWeekExpenseLogs,
  getFrequentExpenses,
  getDayBoundsWib,
  getWeekBoundsWib,
  getMonthBoundsWib,
  getCalendarMonthBoundsFor,
  currentCalendarMonthKeyWib,
  todayDateKeyWib,
} from "./supabase.js";

const { sendText, editText, answerCallbackQuery, setMyCommands, downloadPhoto } =
  new TelegramClient(process.env.TELEGRAM_BOT_TOKEN_SPENDING);

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

// jaga-jaga kalau Telegram retry webhook pas server baru bangun dari cold start
// (Render free tier), biar nggak keproses dua kali jadi transaksi dobel
const processedUpdateIds = new Map();
const UPDATE_ID_TTL_MS = 6 * 60 * 60 * 1000;

function isDuplicateUpdate(updateId) {
  if (updateId == null) return false;
  const now = Date.now();
  for (const [id, expiresAt] of processedUpdateIds) {
    if (expiresAt < now) processedUpdateIds.delete(id);
  }
  if (processedUpdateIds.has(updateId)) return true;
  processedUpdateIds.set(updateId, now + UPDATE_ID_TTL_MS);
  return false;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatRupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

function formatDateLabelWib(isoString) {
  const wib = new Date(new Date(isoString).getTime() + 7 * 60 * 60 * 1000);
  return `${wib.getUTCDate()} ${BULAN[wib.getUTCMonth()]}`;
}

function toWibDateKey(isoString) {
  const wib = new Date(new Date(isoString).getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

function formatWibLabelFromKey(dateKey) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}`;
}

// nunggu jawaban nominal kalau user cuma kirim nama barang tanpa harga (mis. "kopi")
const pendingDescriptions = new Map();
function setPendingDescription(chatId, desc) {
  pendingDescriptions.set(chatId, { desc, expiresAt: Date.now() + 5 * 60 * 1000 });
}
function takePendingDescription(chatId) {
  const entry = pendingDescriptions.get(chatId);
  if (!entry) return null;
  pendingDescriptions.delete(chatId);
  return entry.expiresAt >= Date.now() ? entry.desc : null;
}

// 12 kategori (disederhanakan dari versi awal yang punya 23 kategori)
const CATEGORY_KEYBOARD = [
  [{ text: "↩️ Undo", callback_data: "undo" }],
  [
    { text: "🍜 Food", callback_data: "cat_Food" },
    { text: "☕ Coffee", callback_data: "cat_Coffee" },
    { text: "🥤 Drink", callback_data: "cat_Drink" },
  ],
  [
    { text: "🛒 Groceries", callback_data: "cat_Groceries" },
    { text: "🚗 Transport", callback_data: "cat_Transport" },
    { text: "🛍️ Shopping", callback_data: "cat_Shopping" },
  ],
  [
    { text: "📱 Bills", callback_data: "cat_Bills" },
    { text: "🏥 Health", callback_data: "cat_Health" },
    { text: "🎮 Entertainment", callback_data: "cat_Entertainment" },
  ],
  [
    { text: "🎁 Social", callback_data: "cat_Social" },
    { text: "🐱 Pets", callback_data: "cat_Pets" },
    { text: "📦 Other", callback_data: "cat_Other" },
  ],
  [{ text: "❌ Tutup", callback_data: "dismiss" }],
];

async function reportText(chatId, period) {
  const bounds =
    period === "today"
      ? getDayBoundsWib()
      : period === "week"
        ? getWeekBoundsWib()
        : getMonthBoundsWib();

  const [{ total, categories }, balance] = await Promise.all([
    getAggregatedExpenses(chatId, bounds.startISO, bounds.endISO),
    getLastBalance(chatId),
  ]);

  const rangeLabel = `${formatDateLabelWib(bounds.startISO)} - ${formatDateLabelWib(bounds.endISO)}`;
  let text = `📊 <b>Report: ${period.toUpperCase()}</b>\n📅 ${rangeLabel}\n\n`;
  text += `Total Pengeluaran: <b>${formatRupiah(total)}</b>\n\n`;

  const sorted = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  if (sorted.length > 0) {
    text += `Breakdown Kategori:\n`;
    text += sorted.map(([cat, amt]) => `  ├ ${escapeHtml(cat)}: ${formatRupiah(amt)}`).join("\n");
    text += "\n\n";
  }
  text += `💳 <b>Current Balance: ${formatRupiah(balance)}</b>`;
  return text;
}

async function budgetText(chatId) {
  const weekBounds = getWeekBoundsWib();
  const [budget, { budgetSpent: spent }] = await Promise.all([
    getWeeklyBudget(chatId),
    getAggregatedExpenses(chatId, weekBounds.startISO, weekBounds.endISO),
  ]);

  if (!budget) {
    return `💰 Belum ada budget mingguan.\nSet dengan kirim <code>topup 500k</code>.`;
  }

  const remaining = budget - spent;
  const remainingLine =
    remaining >= 0
      ? `Sisa: <b>${formatRupiah(remaining)}</b>`
      : `Lebih: <b>${formatRupiah(Math.abs(remaining))}</b>`;

  return (
    `💰 <b>Budget Mingguan</b>\n` +
    `Budget: ${formatRupiah(budget)}\n` +
    `Terpakai: ${formatRupiah(spent)}\n` +
    `${remainingLine}`
  );
}

async function handleSearch(chatId, keyword) {
  const rows = await searchExpenseLogs(chatId, keyword);
  if (rows.length === 0) {
    await sendText(chatId, `🔍 Nggak ketemu transaksi dengan kata "${escapeHtml(keyword)}".`);
    return;
  }

  const lines = rows.map(
    (r) =>
      `${formatDateLabelWib(r.created_at)} — ${escapeHtml(r.description)} (${escapeHtml(r.category)}): ${formatRupiah(r.amount)}`
  );
  const total = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  await sendText(
    chatId,
    `🔍 <b>Hasil cari "${escapeHtml(keyword)}"</b>\n${lines.join("\n")}\n\nTotal: ${formatRupiah(total)}`
  );
}

async function saveDtosAndReport(chatId, dtos) {
  await saveSpendingEntries(chatId, dtos);
  const balanceAfter = await getLastBalance(chatId);

  const weekBounds = getWeekBoundsWib();
  const { total: weeklyTotal } = await getAggregatedExpenses(
    chatId,
    weekBounds.startISO,
    weekBounds.endISO
  );

  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const nowStr =
    `${String(now.getUTCHours()).padStart(2, "0")}:` +
    `${String(now.getUTCMinutes()).padStart(2, "0")}:` +
    `${String(now.getUTCSeconds()).padStart(2, "0")}`;

  let reply = `✅ <b>Tersimpan!</b> (🕒 ${nowStr})\n\n`;
  for (const d of dtos) {
    reply += `📝 ${escapeHtml(d.description)}\n📂 ${escapeHtml(d.category)}\n💰 <b>${formatRupiah(d.amount)}</b>\n\n`;
  }

  reply += `📉 Spent this week: ${formatRupiah(weeklyTotal)}\n`;
  reply += `💳 <b>Running Balance: ${formatRupiah(balanceAfter)}</b>\n`;

  await sendText(chatId, reply, CATEGORY_KEYBOARD);
}

async function handleSpend(chatId, text) {
  const [overrides, accounts] = await Promise.all([getCategoryOverrides(chatId), getLedgerAccounts(chatId)]);
  const dtos = parseExpenseInputs(text, overrides, accounts);
  if (dtos.length === 0) {
    await sendText(chatId, "❌ Format tidak valid.");
    return;
  }
  await saveDtosAndReport(chatId, dtos);
}

async function handleReceipt(chatId, { amount, description, imageUrl }) {
  const overrides = await getCategoryOverrides(chatId);
  const dto = {
    amount,
    description,
    category: detectCategory(description, overrides),
    type: "Expense",
    imageUrl,
  };
  await saveDtosAndReport(chatId, [dto]);
}

async function handleTopup(chatId, normalizedText) {
  const match = normalizedText.match(/^topup\s+([0-9.,kK]+)$/i);
  if (!match) {
    await sendText(chatId, "❌ Format tidak valid.\nContoh: <code>topup 500k</code>");
    return;
  }

  let amountStr = match[1].toLowerCase();
  const isK = amountStr.endsWith("k");
  if (isK) amountStr = amountStr.slice(0, -1);
  let amount = parseInt(amountStr.replace(/[.,]/g, ""), 10);
  if (isNaN(amount) || amount < 0) {
    await sendText(chatId, "❌ Nominal tidak valid.");
    return;
  }
  if (isK) amount *= 1000;

  const { balanceAfter } = await saveExpenseLogsBatch(chatId, [
    { description: "Weekly Topup", category: "Topup", amount, type: "Income" },
  ]);
  const newBudget = await getWeeklyBudget(chatId);

  await sendText(
    chatId,
    `🔄 <b>Budget & Balance Updated!</b>\n\n💰 Topup: ${formatRupiah(amount)}\n` +
      `💳 <b>New Balance: ${formatRupiah(balanceAfter)}</b>\n\n` +
      `(Target budget mingguan sekarang ${formatRupiah(newBudget)})`
  );
}

async function handleUndo(chatId) {
  const deleted = await deleteLastExpenseLog(chatId);
  if (!deleted) {
    await sendText(chatId, "⚠️ Data kosong.");
    return;
  }
  await sendText(
    chatId,
    `↩️ Dibatalkan:\n${escapeHtml(deleted.description)}\n${formatRupiah(deleted.amount)}`
  );
}

async function handleStart(chatId) {
  await sendText(
    chatId,
    "👋 <b>Halo! Kirimkan pengeluaran harian kamu</b>\n\n" +
      "Input format fleksibel:\n" +
      "<code>makan siang 50k, 2k parkir</code>\n\n" +
      "Bisa juga satu transaksi:\n" +
      "<code>kopi 25k</code>\n\n" +
      "Atau nama dulu:\n" +
      "<code>kopi</code>\n" +
      "kemudian bot akan tanya nominalnya.\n\n" +
      "Kirim foto struk juga bisa, bot bakal baca total & catat otomatis.\n\n" +
      "Command lain:\n" +
      "/today — rekap hari ini\n" +
      "/week — rekap minggu ini\n" +
      "/month — rekap bulan ini\n" +
      "/budget — cek budget mingguan & sisa\n" +
      "<code>cari kopi</code> — cari transaksi berdasarkan deskripsi\n" +
      "/undo — hapus transaksi terakhir\n" +
      "/topup 500k — set/update budget mingguan"
  );
}

async function handleCallback(chatId, cb) {
  const messageId = cb.message.message_id;
  const data = cb.data;

  await answerCallbackQuery(cb.id).catch(() => {});

  if (data === "dismiss") {
    await editText(chatId, messageId, escapeHtml(cb.message.text));
    return;
  }

  if (data === "undo") {
    const deleted = await deleteLastExpenseLog(chatId);
    if (deleted) {
      await editText(
        chatId,
        messageId,
        `↩️ <b>Dibatalkan:</b>\n${escapeHtml(deleted.description)}\n${formatRupiah(deleted.amount)}`
      );
    }
    return;
  }

  if (data.startsWith("cat_")) {
    const newCategory = data.slice(4);
    const description = await updateLastCategory(chatId, newCategory);
    if (description) {
      await editText(
        chatId,
        messageId,
        `${escapeHtml(cb.message.text)}\n\n✅ Dikoreksi menjadi kategori ${escapeHtml(newCategory)}`
      );
    }
  }
}

async function processMessage(chatId, rawText) {
  const text = rawText.trim();
  // dukung command lewat menu "/" Telegram atau diketik langsung
  const normalized = text.replace(/^\//, "").trim();
  const firstWord = (normalized.split(/\s+/)[0] || "").toLowerCase();

  if (firstWord === "start") return handleStart(chatId);
  if (firstWord === "today") return sendText(chatId, await reportText(chatId, "today"));
  if (firstWord === "week") return sendText(chatId, await reportText(chatId, "week"));
  if (firstWord === "month") return sendText(chatId, await reportText(chatId, "month"));
  if (firstWord === "undo") return handleUndo(chatId);
  if (firstWord === "topup") return handleTopup(chatId, normalized);
  if (firstWord === "budget") return sendText(chatId, await budgetText(chatId));

  if (firstWord === "cari") {
    const keyword = normalized.replace(/^cari\s*/i, "").trim();
    if (!keyword) {
      await sendText(chatId, "Contoh: <code>cari kopi</code>");
      return;
    }
    return handleSearch(chatId, keyword);
  }

  if (/^[0-9.,kK]+$/.test(normalized)) {
    const pending = takePendingDescription(chatId);
    if (pending) return handleSpend(chatId, `${pending} ${normalized}`);
    return handleSpend(chatId, normalized);
  }

  if (!/\d/.test(normalized)) {
    setPendingDescription(chatId, normalized);
    await sendText(
      chatId,
      `Berapa harga untuk "${escapeHtml(normalized)}"?\n<i>(Ketik angkanya aja, misal: 25k)</i>`
    );
    return;
  }

  return handleSpend(chatId, normalized);
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// pakai encodeURIComponent biar pesan error yang dinamis (isinya bisa ada ":", tanda kutip, dll)
// nggak bikin query string-nya rusak
function redirectWithError(res, path, message) {
  res.redirect(`${path}?err=${encodeURIComponent(message)}`);
}

export const router = express.Router();

// Pill kategori di tiap item Recent Transactions - submit onchange ke route yang udah ada
// (/dashboard/spending/log/:id/category), sama persis behaviour kayak sebelumnya, cuma beda
// markup/styling (lihat .category-select di shared/dashboard-layout.js).
function categoryPillHtml(r) {
  if (r.type !== "Expense") return `<span class="txn-cat-static">${escapeHtml(r.category)}</span>`;
  return `<form method="POST" action="/dashboard/spending/log/${r.id}/category" style="margin:0;">
    <select name="category" class="category-select" onchange="this.form.submit()" aria-label="Category">
      ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}" ${c === r.category ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
    </select>
  </form>`;
}

// Satu baris transaksi - titik warna kategori (sama kayak chart/breakdown) + deskripsi + jam,
// nominal & pill kategori di kanan. Dirender di dalam grup per hari (transactionListHtml).
function transactionItemHtml(r, accountNames) {
  const income = r.type === "Income";
  const paidWith = r.type === "Expense" && r.account_id ? ` · ${escapeHtml(accountNames.get(r.account_id) || "Deleted account")}` : "";
  return `<div class="txn-item" style="--cat:${income ? "var(--c-spend)" : categoryColor(r.category)}">
    <span class="txn-dot" aria-hidden="true"></span>
    <div class="txn-main">
      <div class="txn-title">${escapeHtml(r.description)}</div>
      <div class="txn-date">${formatTimeWib(r.created_at)}${paidWith}</div>
    </div>
    <div class="txn-side">
      <div class="txn-amount${income ? " txn-income" : ""}">${income ? "+" : "-"}${formatRupiah(r.amount)}</div>
      ${categoryPillHtml(r)}
    </div>
    <button type="button" class="icon-btn txn-edit-btn" aria-label="Edit transaction"
      data-id="${r.id}" data-desc="${attr(r.description)}" data-amount="${Number(r.amount) || 0}"
      data-date="${toWibDateKey(r.created_at)}" data-type="${r.type}" data-account="${r.account_id || ""}">${svgIcon("edit", { size: 14 })}</button>
  </div>`;
}

// escapeHtml nggak escape kutip - buat nilai di dalam atribut data-* perlu ditambah &quot;
function attr(str) {
  return escapeHtml(str ?? "").replace(/"/g, "&quot;");
}

function formatTimeWib(isoString) {
  const wib = new Date(new Date(isoString).getTime() + 7 * 60 * 60 * 1000);
  return `${String(wib.getUTCHours()).padStart(2, "0")}:${String(wib.getUTCMinutes()).padStart(2, "0")}`;
}

// Recent Transactions dikelompokkan per hari WIB (Today / Yesterday / "8 Des") + total pengeluaran
// hari itu - dipakai halaman utama MAUPUN hasil search AJAX biar tampilannya sama.
// Label grup hari di web dashboard (UI bahasa Inggris) - "Tue, 8 Dec"
function englishDayLabel(dateKey) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  const mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${wd}, ${d.getUTCDate()} ${mo}`;
}

function transactionListHtml(rows, accounts) {
  if (!rows.length) return "";
  const accountNames = new Map((accounts || []).map((a) => [a.id, a.name]));
  const todayKey = todayDateKeyWib();
  const yesterdayKey = new Date(Date.parse(`${todayKey}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
  const groups = [];
  for (const r of rows) {
    const key = toWibDateKey(r.created_at);
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      g = { key, rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  }
  return groups
    .map((g) => {
      const label = g.key === todayKey ? "Today" : g.key === yesterdayKey ? "Yesterday" : englishDayLabel(g.key);
      const spent = g.rows.filter((r) => r.type === "Expense").reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      return `<div class="txn-group">
        <div class="txn-group-head"><span>${label}</span>${spent ? `<span>-${formatRupiah(spent)}</span>` : ""}</div>
        <div class="txn-group-card">${g.rows.map((r) => transactionItemHtml(r, accountNames)).join("")}</div>
      </div>`;
    })
    .join("");
}

const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function monthLabelFromKey(monthKey) {
  const [y, m] = monthKey.split("-").map(Number);
  return `${MONTHS_FULL[m - 1]} ${y}`;
}

router.get("/dashboard/spending", requireAuth, async (req, res) => {
  try {
    const chatId = req.user.phone;
    const dayBounds = getDayBoundsWib();
    const weekBounds = getWeekBoundsWib();
    const monthKey = /^\d{4}-\d{2}$/.test(req.query.month || "") ? req.query.month : currentCalendarMonthKeyWib();
    const monthBounds = getCalendarMonthBoundsFor(monthKey);

    const [balance, weeklyBudget, today, week, month, transactions, weekLogs, frequentExpenses, accounts, autodebit] = await Promise.all([
      getLastBalance(chatId),
      getWeeklyBudget(chatId),
      getAggregatedExpenses(chatId, dayBounds.startISO, dayBounds.endISO),
      getAggregatedExpenses(chatId, weekBounds.startISO, weekBounds.endISO),
      getAggregatedExpenses(chatId, monthBounds.startISO, monthBounds.endISO),
      getRecentExpenseLogs(chatId, 30),
      getWeekExpenseLogs(chatId),
      getFrequentExpenses(chatId, 30, 6),
      getAccounts(chatId),
      getAutodebit(chatId),
    ]);

    const transactionItemsHtml = transactionListHtml(transactions, accounts);

    const byDay = {};
    for (const row of weekLogs) {
      const key = toWibDateKey(row.created_at);
      const categories = byDay[key] || {};
      categories[row.category] = (categories[row.category] || 0) + (Number(row.amount) || 0);
      byDay[key] = categories;
    }
    // Senin minggu ini s/d hari ini - hari tanpa transaksi tetap muncul (bar kosong), biar polanya
    // kebaca per hari, bukan cuma hari yang ada belanjaannya.
    const todayKeyForChart = todayDateKeyWib();
    const dow = new Date(`${todayKeyForChart}T00:00:00Z`).getUTCDay() || 7;
    const weekChartData = [];
    for (let i = dow - 1; i >= 0; i--) {
      const key = new Date(Date.parse(`${todayKeyForChart}T00:00:00Z`) - i * 86400000).toISOString().slice(0, 10);
      const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${key}T00:00:00Z`).getUTCDay()];
      weekChartData.push({ label: `${weekday} ${formatWibLabelFromKey(key).split(" ")[0]}`, values: byDay[key] || {} });
    }

    const flash = req.query.err
      ? { type: "error", text: req.query.err }
      : req.query.ok
        ? { type: "success", text: "Berhasil disimpan." }
        : null;

    res.send(
      renderSpendingDashboard({
        monthKey,
        monthLabel: monthLabelFromKey(monthKey),
        todayDateKey: todayDateKeyWib(),
        weeklyBudget,
        weekSpent: week.budgetSpent,
        safeToSpendPerDay: safeToSpendPerDayFrom(weeklyBudget, week.budgetSpent, new Date(Date.now() + 7 * 60 * 60 * 1000)),
        today,
        week,
        month,
        weekChartData,
        transactionItemsHtml,
        frequentExpenses,
        accounts,
        balance,
        autodebit,
        flash,
      })
    );
  } catch (err) {
    console.error(err);
    res.status(500).send(`Gagal load dashboard: ${escapeHtml(err.message)}`);
  }
});

// Dipanggil AJAX dari txnFilterScript (dashboard.js) tiap user ngetik di kolom search Recent
// Transactions - nyari minimal 30 hari ke belakang, bukan cuma transaksi bulan aktif.
router.get("/dashboard/spending/search", requireAuth, async (req, res) => {
  try {
    const chatId = req.user.phone;
    const q = (req.query.q || "").trim();
    if (!q) return res.json({ html: "" });
    const [results, accounts] = await Promise.all([searchTransactions(chatId, q, 30, 50), getAccounts(chatId)]);
    const html = transactionListHtml(results, accounts) || `<div class="empty-state">No transactions found.</div>`;
    res.json({ html });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/dashboard/spending/expense-text", requireAuth, async (req, res) => {
  const text = (req.body.text || "").trim();
  if (!text) return res.redirect("/dashboard/spending?err=Input kosong.");

  // Form Log Expense sekarang gabungin "hari ini" & "tanggal lampau" jadi 1 field tanggal
  // (default-nya hari ini WIB) - kalau user nggak ganti tanggalnya, biarin created_at pakai jam
  // asli sekarang (bukan disamain ke tengah hari) biar urutan di Recent Transactions tetap akurat.
  const dateRaw = (req.body.date || "").trim();
  const todayKey = todayDateKeyWib();
  let createdAt;
  if (dateRaw && dateRaw !== todayKey && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
    const [y, m, d] = dateRaw.split("-").map(Number);
    createdAt = new Date(Date.UTC(y, m - 1, d, 5, 0, 0)).toISOString(); // jam 12:00 WIB (UTC+7)
  }

  try {
    const [overrides, accounts] = await Promise.all([
      getCategoryOverrides(req.user.phone),
      getLedgerAccounts(req.user.phone),
    ]);
    const dtos = parseExpenseInputs(text, overrides, accounts);
    if (dtos.length === 0) return res.redirect("/dashboard/spending?err=Format tidak valid.");

    const account = await resolveAccount(req.user.phone, req.body.account_id);
    if (account.error) return redirectWithError(res, "/dashboard/spending", account.error);
    await saveSpendingEntries(req.user.phone, dtos, { paidFromId: account.id, createdAt });
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal menyimpan pengeluaran: ${err.message}`);
  }
});

router.post(
  "/dashboard/spending/expense-photo",
  requireAuth,
  upload.single("photo"),
  async (req, res) => {
    if (!req.file) return res.redirect("/dashboard/spending?err=Foto belum dipilih.");

    try {
      const account = await resolveAccount(req.user.phone, req.body.account_id);
      if (account.error) return redirectWithError(res, "/dashboard/spending", account.error);
      const { amount, description } = await analyzeReceiptImage(req.file.buffer, req.file.mimetype);
      if (!amount || amount <= 0) {
        return res.redirect("/dashboard/spending?err=Nggak berhasil baca total di struk ini.");
      }

      const imageUrl = await uploadReceiptImage(req.user.phone, req.file.buffer, req.file.mimetype);
      const overrides = await getCategoryOverrides(req.user.phone);
      const dto = {
        amount,
        description,
        category: detectCategory(description, overrides),
        type: "Expense",
        imageUrl,
        accountId: account.id,
      };
      await saveExpenseLogsBatch(req.user.phone, [dto]);
      res.redirect("/dashboard/spending?ok=1");
    } catch (err) {
      console.error(err);
      redirectWithError(res, "/dashboard/spending", `Gagal menganalisis struk: ${err.message}`);
    }
  }
);

router.post("/dashboard/spending/log/:id/category", requireAuth, async (req, res) => {
  const newCategory = req.body.category;
  if (!EXPENSE_CATEGORIES.includes(newCategory)) {
    return res.redirect("/dashboard/spending?err=Kategori tidak valid.");
  }

  try {
    await updateExpenseLogCategory(req.user.phone, req.params.id, newCategory);
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal update kategori: ${err.message}`);
  }
});

// Edit transaksi dari modal Edit Transaction. Tanggal cuma diubah kalau beda dari tanggal asli
// (orig_date) - jamnya disamain ke 12:00 WIB, sama kayak "Log for a past date".
router.post("/dashboard/spending/log/:id/update", requireAuth, async (req, res) => {
  const description = (req.body.description || "").trim();
  const amount = parseInt(String(req.body.amount || "").replace(/\D/g, ""), 10);
  if (!description) return res.redirect("/dashboard/spending?err=Deskripsi kosong.");
  if (isNaN(amount) || amount <= 0) return res.redirect("/dashboard/spending?err=Nominal tidak valid.");

  const dateRaw = (req.body.date || "").trim();
  let createdAt;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateRaw) && dateRaw !== req.body.orig_date && dateRaw <= todayDateKeyWib()) {
    const [y, m, d] = dateRaw.split("-").map(Number);
    createdAt = new Date(Date.UTC(y, m - 1, d, 5, 0, 0)).toISOString();
  }

  try {
    const account = await resolveAccount(req.user.phone, req.body.account_id);
    if (account.error) return redirectWithError(res, "/dashboard/spending", account.error);
    // select-nya di-disable buat topup & nggak ada kalau belum punya rekening -> jangan diubah
    const accountId = req.body.account_id === undefined ? undefined : account.id || null;
    const ok = await updateExpenseLog(req.user.phone, req.params.id, { description, amount, createdAt, accountId });
    if (!ok) return res.redirect("/dashboard/spending?err=Transaksi tidak ditemukan.");
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal update transaksi: ${err.message}`);
  }
});

router.post("/dashboard/spending/log/:id/delete", requireAuth, async (req, res) => {
  try {
    const ok = await deleteExpenseLog(req.user.phone, req.params.id);
    if (!ok) return res.redirect("/dashboard/spending?err=Transaksi tidak ditemukan.");
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal hapus transaksi: ${err.message}`);
  }
});

router.post("/dashboard/spending/topup", requireAuth, async (req, res) => {
  const amount = parseInt(req.body.amount, 10);
  if (isNaN(amount) || amount < 0) return res.redirect("/dashboard/spending?err=Nominal tidak valid.");

  try {
    await saveExpenseLogsBatch(req.user.phone, [
      { description: "Weekly Topup", category: "Topup", amount, type: "Income" },
    ]);
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal update budget: ${err.message}`);
  }
});

router.post("/dashboard/spending/autodebit", requireAuth, async (req, res) => {
  const amount = parseInt(req.body.amount, 10);
  if (!(amount > 0)) return res.redirect("/dashboard/spending?err=Nominal tidak valid.");

  try {
    await saveAutodebit(req.user.phone, amount);
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal menyimpan autodebet: ${err.message}`);
  }
});

router.post("/dashboard/spending/autodebit/stop", requireAuth, async (req, res) => {
  try {
    await stopAutodebit(req.user.phone);
    res.redirect("/dashboard/spending?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, "/dashboard/spending", `Gagal mematikan autodebet: ${err.message}`);
  }
});

router.post("/webhook/spending", async (req, res) => {
  res.sendStatus(200); // ack cepat, proses lanjut di belakang

  const update = req.body;
  if (!update) return;
  if (isDuplicateUpdate(update.update_id)) return;

  const chatId = update.callback_query
    ? String(update.callback_query.from.id)
    : update.message
      ? String(update.message.chat.id)
      : null;
  if (!chatId) return;

  try {
    const allowedChatIds = await getAllowedChatIds();
    if (allowedChatIds.length > 0 && !allowedChatIds.includes(chatId)) return;

    if (update.callback_query) {
      await handleCallback(chatId, update.callback_query);
      return;
    }

    const message = update.message;

    if (message.text) {
      await processMessage(chatId, message.text);
      return;
    }

    if (message.photo?.length) {
      await sendText(chatId, "🔍 Lagi baca struk, tunggu sebentar...");

      const largest = message.photo[message.photo.length - 1];
      const { buffer, mimeType } = await downloadPhoto(largest.file_id);
      const { amount, description } = await analyzeReceiptImage(buffer, mimeType);

      if (!amount || amount <= 0) {
        await sendText(
          chatId,
          "❌ Nggak berhasil baca total di struk ini, coba foto lebih jelas atau catat manual."
        );
        return;
      }

      const imageUrl = await uploadReceiptImage(chatId, buffer, mimeType);
      await handleReceipt(chatId, { amount, description, imageUrl });
    }
  } catch (err) {
    console.error(err);
    await sendText(chatId, `❌ Gagal proses pesan: ${err.message}`).catch(() => {});
  }
});

const BOT_COMMANDS = [
  { command: "start", description: "Mulai dan lihat panduan" },
  { command: "today", description: "Report pengeluaran hari ini" },
  { command: "week", description: "Report pengeluaran minggu ini" },
  { command: "month", description: "Report pengeluaran bulan ini" },
  { command: "budget", description: "Cek budget mingguan & sisa" },
  { command: "cari", description: "Cari transaksi berdasarkan deskripsi, mis. cari kopi" },
  { command: "topup", description: "Set/update budget mingguan & income" },
  { command: "undo", description: "Batalkan input terakhir" },
];

export function registerCommands() {
  return setMyCommands(BOT_COMMANDS);
}
