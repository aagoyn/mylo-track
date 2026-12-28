import express from "express";
import { requireAuth } from "../shared/auth.js";
import {
  getDayBoundsWib as getSpendingDayBoundsWib,
  getWeekBoundsWib as getSpendingWeekBoundsWib,
  getAggregatedExpenses,
  getRecentExpenseLogs,
  getWeeklyBudget,
  getFrequentExpenses,
  getCategoryOverrides,
  safeToSpendPerDayFrom,
} from "../spending/supabase.js";
import { parseExpenseInputs } from "../spending/parse.js";
import { getTodayCalories, getTodayMacros, getTodayFoodLogs, getDailyTarget } from "../calorie/supabase.js";
import { getRecentMoodLogs } from "./mood/supabase.js";
import { getJournalEntry, todayDateKeyWib } from "./journal/supabase.js";
import { getTopupTotalAllTime } from "../spending/supabase.js";
import {
  getAllTimeIncomeTotal,
  getAllTimeSavingsNet,
  getBillPaymentsThisMonth,
  getAllTimeBillsPaidTotal,
  getAllTimeMiscExpenseTotal,
  getBillTemplates,
  isBillPaidOff,
  getAccounts,
} from "./vault/supabase.js";
import { resolveAccount, getLedgerAccounts, saveSpendingEntries } from "./vault/accounts.js";
import { getTodayClockLog } from "./clocked/supabase.js";
import {
  getSessionsByDate,
  getUpcomingRace,
  getPlanRange,
  getSessionsInRange,
  getWeekDateBoundsWib as getGrindWeekDateBoundsWib,
  todayDateKeyWib as grindTodayDateKeyWib,
  getAllSessionsForXp,
  getAllGymSessionsWithSets,
} from "./grind/supabase.js";
import { computeGrindLeveling } from "./grind/leveling.js";
import { grindActivityRow } from "./grind/dashboard.js";
import { injectDefaultGymPlans, markCompletedGymPlans } from "./grind/gym-program.js";
import { renderHubDashboard } from "./dashboard.js";
import { svgIcon } from "../shared/dashboard-layout.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const MOOD_META = {
  terrible: { emoji: "😫", label: "Terrible" },
  bad: { emoji: "😕", label: "Bad" },
  okay: { emoji: "😐", label: "Okay" },
  good: { emoji: "🙂", label: "Good" },
  great: { emoji: "😍", label: "Great" },
};

function wibNow() {
  return new Date(Date.now() + WIB_OFFSET_MS);
}

function toWibDateKey(isoString) {
  const wib = new Date(new Date(isoString).getTime() + WIB_OFFSET_MS);
  return wib.toISOString().slice(0, 10);
}

function toWibTime(isoString) {
  const wib = new Date(new Date(isoString).getTime() + WIB_OFFSET_MS);
  return wib.toISOString().slice(11, 16);
}

function formatRupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

// beberapa variasi per waktu, dipilih random tiap load - biar nggak monoton doang, bukan
// nge-track apa-apa jadi nggak ada tekanan buat "harus konsisten". Jam pakai WIB (lihat wibNow()
// - caller selalu lempar now.getUTCHours() dari Date yang udah di-shift +7).
const GREETINGS = {
  // 05:00 - 10:59 WIB
  morning: [
    "Good morning",
    "Rise and shine",
    "Morning",
    "Top of the morning to you",
    "Hey, early bird",
    "Fresh start, fresh day",
    "Coffee first?",
    "Ready for today?",
    "Rise and grind, mylo ☀️",
    "Fresh start, new pace 🏃",
    "Coffee first, world second ☕",
    "Early bird energy today ✨",
    "Let's set the tone for today 👋",
    "Morning check-in, mylo 🌤️",
    "Ready to clock in & crush it? 💪",
    "New day, clean slate 🌱",
    "Lace up or log in? 👟",
    "Fuel up and make it count 🍳",
    "Good morning! What's the game plan? 📋",
    "Sun's up, time to move 🌅",
  ],
  // 11:00 - 16:59 WIB
  afternoon: [
    "Good afternoon",
    "Hey there",
    "Afternoon",
    "Hope your day's going well",
    "Halfway through the day",
    "Keeping busy?",
    "Hey, how's it going",
    "Afternoon check-in",
    "Hope your day's going well 👋",
    "Keeping busy? 👋",
    "Midday pulse check ⚡",
    "Halfway through the day 🎯",
    "Stay sharp, stay hydrated 💧",
    "Powering through the afternoon 🚀",
    "How's the momentum today? 👀",
    "Afternoon cruise mode ⛵",
    "Don't forget to stretch & hydrate 🥤",
    "Steady pace wins the day 🧭",
    "Checking in on the grind 📈",
    "Keep the streak alive, mylo 🔥",
  ],
  // 17:00 - 20:59 WIB
  evening: [
    "Good evening",
    "Evening",
    "Winding down?",
    "Hey you",
    "How was today?",
    "Almost bedtime",
    "Evening wrap-up time",
    "Hey, welcome back",
    "Clocking out soon? 🌇",
    "Evening mode activated 🌙",
    "Time to switch gears 🏸",
    "Unwinding or grinding tonight? 🔥",
    "Golden hour check-in ✨",
    "Solid effort today, mylo 🙌",
    "Work's done, your time starts now 🎧",
    "Court, road, or iron tonight? 🏋️",
    "Cooling down from the rush 🍃",
    "How did today treat you? 🌆",
    "Evening debrief time 📝",
    "Wrapping up the hustle 🏁",
  ],
  // 21:00 - 04:59 WIB (muter lewat tengah malam)
  lateNight: [
    "Burning the midnight oil? 🦉",
    "Night owl check-in 🌌",
    "Wrapping things up for tonight 🛌",
    "Rest up for tomorrow's miles 🔋",
    "Quiet hours, clear mind ✨",
    "Still up, mylo? 🌠",
    "Recovery happens while you sleep 💤",
    "Closing out the day's tabs 📓",
    "Late night log-in 🕯️",
    "Recharge mode: almost on 🔌",
    "Tomorrow's pace starts tonight 🌙",
    "One last check before lights out 😴",
  ],
};

// Dicampur ke pool pilihan acak cuma kalau kondisinya kena (weekend / race dalam waktu dekat) -
// lihat greetingForHour. Nggak gantiin greeting biasa, cuma nambah variasi ekstra ke pool-nya.
const WEEKEND_BONUS_GREETINGS = [
  "Weekend mode: on 🌿",
  "No alarms, just vibes ☀️",
  "Long run or chill day? 🏃",
  "Weekend warrior check-in ⚡",
  "Slow mornings, strong miles ☕",
  "Smash some shuttles today? 🏸",
  "Recharge & reset weekend 🔋",
  "Out of office, into the zone 🎯",
];

// Aktif kalau ada plan RACE DAY dalam <= 7 hari ke depan (lihat isRaceWeek di handler GET /hub).
const RACE_WEEK_BONUS_GREETINGS = [
  "Race week energy loading 🏁",
  "Eyes on the finish line 🎯",
  "Trust the training, mylo 💪",
  "Taper time — keep the legs fresh 👟",
  "Countdown to race day is real ⏱️",
  "Built the base, ready to race 🔥",
  "Every easy mile counts now 🏃",
];

function greetingBucketForHour(hour) {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "lateNight";
}

function greetingForHour(hour, { isWeekend = false, isRaceWeek = false } = {}) {
  let pool = GREETINGS[greetingBucketForHour(hour)];
  if (isWeekend) pool = pool.concat(WEEKEND_BONUS_GREETINGS);
  if (isRaceWeek) pool = pool.concat(RACE_WEEK_BONUS_GREETINGS);
  return pool[Math.floor(Math.random() * pool.length)];
}

function daysUntilDateKey(dateKey, todayKey) {
  const target = new Date(`${dateKey}T00:00:00Z`);
  const today = new Date(`${todayKey}T00:00:00Z`);
  return Math.round((target - today) / 86400000);
}

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatDateLabelEn(wibDate) {
  return `${WEEKDAYS_EN[wibDate.getUTCDay()]}, ${MONTHS_EN[wibDate.getUTCMonth()]} ${wibDate.getUTCDate()}`;
}

function addDaysToKey(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function allDateKeysInRange(startKey, endKey) {
  const dates = [];
  let cursor = startKey;
  let guard = 0;
  while (guard < 31) {
    dates.push(cursor);
    if (cursor === endKey) break;
    cursor = addDaysToKey(cursor, 1);
    guard++;
  }
  return dates;
}

// "23–29 Nov" - dipakai label header "This Week" strip di /hub.
function weekRangeLabelEn(startKey, endKey) {
  const s = new Date(`${startKey}T00:00:00Z`);
  const e = new Date(`${endKey}T00:00:00Z`);
  const startMonth = MONTHS_EN[s.getUTCMonth()].slice(0, 3);
  const endMonth = MONTHS_EN[e.getUTCMonth()].slice(0, 3);
  return startMonth === endMonth
    ? `${s.getUTCDate()}–${e.getUTCDate()} ${endMonth}`
    : `${s.getUTCDate()} ${startMonth}–${e.getUTCDate()} ${endMonth}`;
}

// Satu dot per tanggal (Senin-Minggu) buat "This Week" strip - priority: "done" (ada log sesi ATAU
// plan yang udah auto-complete) > "planned" (masih ada plan PENDING, termasuk jadwal default Gym/
// Badminton - tetap diprioritaskan di atas skipped, karena user masih bisa ngerjain) > "skipped"
// (plan hari itu di-skip & nggak ada yang PENDING/DONE lagi) > "empty" (nggak ada plan sama sekali).
function buildWeekDayStates(weekPlans, weekSessions, startKey, endKey) {
  const loggedDates = new Set(weekSessions.map((s) => s.session_date));
  return allDateKeysInRange(startKey, endKey).map((dateKey) => {
    const plansForDay = weekPlans.filter((p) => p.plan_date === dateKey);
    const isDone = loggedDates.has(dateKey) || plansForDay.some((p) => p.status === "DONE");
    const isPlanned = plansForDay.some((p) => p.status === "PENDING");
    const isSkipped = plansForDay.some((p) => p.status === "SKIPPED");
    const state = isDone ? "done" : isPlanned ? "planned" : isSkipped ? "skipped" : "empty";
    return { dateKey, state };
  });
}

// Sesi PENDING paling dekat dari hari ini dan seterusnya (virtual Gym/Badminton default ikutan
// dihitung) - diurut tanggal dulu, baru jam mulai dalam hari yang sama.
function findUpNextPlan(weekPlans, todayKey) {
  return (
    weekPlans
      .filter((p) => p.status === "PENDING" && p.plan_date >= todayKey)
      .sort((a, b) => {
        if (a.plan_date !== b.plan_date) return a.plan_date < b.plan_date ? -1 : 1;
        if (a.start_time && b.start_time) return a.start_time < b.start_time ? -1 : a.start_time > b.start_time ? 1 : 0;
        if (a.start_time && !b.start_time) return 1;
        if (!a.start_time && b.start_time) return -1;
        return 0;
      })[0] || null
  );
}

export const router = express.Router();

router.get("/hub", requireAuth, async (req, res) => {
  const phone = req.user.phone;
  const now = wibNow();
  const todayKey = now.toISOString().slice(0, 10);

  const [
    spendingResult,
    weeklyBudgetResult,
    calorieResult,
    recentSpendingResult,
    recentCalorieResult,
    recentMoodResult,
    journalResult,
    vaultResult,
    clockedResult,
    grindResult,
    weekGrindResult,
    frequentExpensesResult,
    accountsResult,
  ] = await Promise.allSettled([
    (async () => {
      const { startISO, endISO } = getSpendingDayBoundsWib();
      return getAggregatedExpenses(phone, startISO, endISO);
    })(),
    (async () => {
      const { startISO, endISO } = getSpendingWeekBoundsWib();
      const [budget, { total: spentThisWeek, budgetSpent }] = await Promise.all([
        getWeeklyBudget(phone),
        getAggregatedExpenses(phone, startISO, endISO),
      ]);
      return { budget, spentThisWeek, budgetSpent };
    })(),
    Promise.all([getTodayCalories(phone), getTodayMacros(phone), getDailyTarget(phone).catch(() => null)]),
    getRecentExpenseLogs(phone, 20),
    getTodayFoodLogs(phone),
    getRecentMoodLogs(phone, 10),
    getJournalEntry(phone, todayDateKeyWib()),
    (async () => {
      // Remaining balance = running balance all-time (BUKAN di-reset per cycle) - lihat
      // alasannya di hub/vault/router.js. unpaidBillsCount tetap per-cycle aktif (bill yang
      // belum dibayar cycle ini), itu memang konsep yang beda dari remaining balance.
      const [allTimeIncome, allTimeSavingsNet, allTimeTopupTotal, billPayments, allTimeMiscExpenseTotal, allTimeBillsPaidTotal, billTemplates] =
        await Promise.all([
          getAllTimeIncomeTotal(phone),
          getAllTimeSavingsNet(phone),
          getTopupTotalAllTime(phone),
          getBillPaymentsThisMonth(phone),
          getAllTimeMiscExpenseTotal(phone),
          getAllTimeBillsPaidTotal(phone),
          getBillTemplates(phone),
        ]);
      const paidNames = new Set(billPayments.map((p) => p.name));
      const unpaidBillsCount = billTemplates.filter((t) => !paidNames.has(t.name) && !isBillPaidOff(t)).length;
      return {
        remainingBalance: allTimeIncome - allTimeSavingsNet - allTimeTopupTotal - allTimeBillsPaidTotal - allTimeMiscExpenseTotal,
        unpaidBillsCount,
      };
    })(),
    getTodayClockLog(phone),
    // Plan hari ini buat kartu ringkas /hub (grindHubCardHtml) - lewat getPlanRange (BUKAN
    // getPlanByDate) karena grind_plans sekarang boleh >1 plan per tanggal selama session_type-nya
    // beda (lihat schema.sql: unique per phone+plan_date+session_type). Kartu ringkas ini cuma
    // nampilin SATU plan (prioritas yang masih PENDING) - kalau ada plan tambahan hari itu, detail
    // lengkapnya tetap ada di /hub/grind (lihat grind/router.js: otherTodayPlans).
    (async () => {
      const dateKey = grindTodayDateKeyWib();
      const [rawTodayPlans, todaySessions, upcomingRace, leveling] = await Promise.all([
        getPlanRange(phone, dateKey, dateKey),
        getSessionsByDate(phone, dateKey),
        getUpcomingRace(phone, dateKey),
        // Strip level mini di kartu Grind - gagal ambil data XP nggak boleh bikin kartu Grind ikut gagal.
        Promise.all([getAllSessionsForXp(phone), getAllGymSessionsWithSets(phone)])
          .then(([allSessions, allGymSessions]) => computeGrindLeveling({ allSessions, allGymSessions, todayKey: dateKey }))
          .catch(() => null),
      ]);
      // markCompletedGymPlans: plan Gym/Badminton virtual yang sesinya udah di-log hari ini jadi
      // DONE - tanpa ini kartu Grind /hub tetap nampilin "Start Gym" padahal udah selesai.
      const todayPlansAll = markCompletedGymPlans(injectDefaultGymPlans(rawTodayPlans, dateKey, dateKey), todaySessions);
      const todayPlan = todayPlansAll.find((p) => p.status === "PENDING") || todayPlansAll[0] || null;
      return { todayPlan, todaySessions, upcomingRace, leveling };
    })(),
    // "This Week" strip (bento grid /hub) - sumbernya persis sama kayak Schedule This Week di
    // /hub/grind (weekPlans gabungan plan asli + virtual Gym/Badminton default, lihat
    // injectDefaultGymPlans), cuma dirender ringkas di sini (7 day-dots + 3 metrik + Up Next).
    (async () => {
      const { startKey, endKey } = getGrindWeekDateBoundsWib();
      const [rawWeekPlans, weekSessions] = await Promise.all([
        getPlanRange(phone, startKey, endKey),
        getSessionsInRange(phone, startKey, endKey),
      ]);
      const weekPlans = markCompletedGymPlans(injectDefaultGymPlans(rawWeekPlans, startKey, endKey), weekSessions);
      return { startKey, endKey, weekPlans, weekSessions };
    })(),
    getFrequentExpenses(phone, 30, 5),
    getAccounts(phone),
  ]);

  const spendingTotalToday = spendingResult.status === "fulfilled" ? spendingResult.value.total : null;
  const spendingCountToday =
    recentSpendingResult.status === "fulfilled"
      ? recentSpendingResult.value.filter((r) => toWibDateKey(r.created_at) === todayKey).length
      : 0;

  const safeToSpendPerDay =
    weeklyBudgetResult.status === "fulfilled"
      ? safeToSpendPerDayFrom(weeklyBudgetResult.value.budget, weeklyBudgetResult.value.budgetSpent, now)
      : null;

  const spendingToday =
    spendingTotalToday != null ? { total: spendingTotalToday, count: spendingCountToday, safeToSpendPerDay } : null;

  const calorieToday =
    calorieResult.status === "fulfilled"
      ? { calories: calorieResult.value[0], protein_g: calorieResult.value[1].protein_g, target: calorieResult.value[2] }
      : null;

  const journalToday = journalResult.status === "fulfilled" ? journalResult.value : null;

  const vaultSummary = vaultResult.status === "fulfilled" ? vaultResult.value : null;

  const clockedToday = clockedResult.status === "fulfilled" ? clockedResult.value : null;

  const grindToday =
    grindResult.status === "fulfilled"
      ? grindResult.value
      : { todayPlan: null, todaySessions: [], upcomingRace: null };

  const weekGrind =
    weekGrindResult.status === "fulfilled"
      ? weekGrindResult.value
      : { startKey: todayKey, endKey: todayKey, weekPlans: [], weekSessions: [] };
  const weekKm = weekGrind.weekSessions
    .filter((s) => s.type === "RUN")
    .reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);
  const weekActiveDays = new Set(weekGrind.weekSessions.map((s) => s.session_date)).size;
  const weekSpendTotal = weeklyBudgetResult.status === "fulfilled" ? weeklyBudgetResult.value.spentThisWeek : null;

  const thisWeek = {
    weekRangeLabel: weekRangeLabelEn(weekGrind.startKey, weekGrind.endKey),
    dayStates: buildWeekDayStates(weekGrind.weekPlans, weekGrind.weekSessions, weekGrind.startKey, weekGrind.endKey),
    sessionsLabel: `${weekActiveDays}/7 Sessions`,
    kmLabel: `${weekKm.toFixed(1)} km`,
    spendLabel: weekSpendTotal != null ? formatRupiah(weekSpendTotal) : "— spend",
    // Plan yang udah tampil di kartu Grind hari ini nggak diulang jadi "Up Next".
    upNextPlan: findUpNextPlan(
      weekGrind.weekPlans.filter(
        (p) =>
          !(
            grindToday.todayPlan &&
            p.plan_date === grindToday.todayPlan.plan_date &&
            p.session_type === grindToday.todayPlan.session_type
          )
      ),
      todayKey
    ),
  };

  const recentActivity = [];
  if (recentSpendingResult.status === "fulfilled") {
    for (const r of recentSpendingResult.value) {
      recentActivity.push({
        kind: "spend",
        icon: svgIcon("wallet", { size: 16 }),
        title: r.description,
        subtitle: formatRupiah(r.amount),
        timestamp: r.created_at,
      });
    }
  }
  if (recentCalorieResult.status === "fulfilled") {
    for (const r of recentCalorieResult.value) {
      recentActivity.push({
        kind: "cal",
        icon: svgIcon("flame", { size: 16 }),
        title: r.food_name,
        subtitle: `${r.calories} kcal`,
        timestamp: r.created_at,
      });
    }
  }
  if (recentMoodResult.status === "fulfilled") {
    for (const r of recentMoodResult.value) {
      const meta = MOOD_META[r.mood] || { emoji: "😐", label: r.mood };
      recentActivity.push({
        kind: "mood",
        icon: meta.emoji,
        title: meta.label,
        subtitle: r.note || "",
        timestamp: r.created_at,
      });
    }
  }
  if (journalToday) {
    const preview =
      journalToday.content.length > 60 ? `${journalToday.content.slice(0, 60)}…` : journalToday.content;
    recentActivity.push({
      kind: "journal",
      icon: svgIcon("book", { size: 16 }),
      title: "Journal",
      subtitle: `"${preview}"`,
      timestamp: journalToday.updated_at,
    });
  }
  for (const s of grindToday.todaySessions) {
    recentActivity.push({ ...grindActivityRow(s), kind: "grind" });
  }
  recentActivity.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  // Mood terakhir hari ini (kalau ada) - buat nandain emoji yang aktif di kartu Mood cepat /hub.
  const moodToday =
    recentMoodResult.status === "fulfilled"
      ? recentMoodResult.value.find((r) => toWibDateKey(r.created_at) === todayKey)?.mood || null
      : null;

  const frequentExpenses = frequentExpensesResult.status === "fulfilled" ? frequentExpensesResult.value : [];

  const isWeekend = now.getUTCDay() === 0 || now.getUTCDay() === 6; // Minggu/Sabtu (now udah di-shift ke WIB)
  const isRaceWeek = !!grindToday.upcomingRace && daysUntilDateKey(grindToday.upcomingRace.plan_date, todayKey) <= 7;

  res.send(
    renderHubDashboard({
      greeting: greetingForHour(now.getUTCHours(), { isWeekend, isRaceWeek }),
      dateLabel: formatDateLabelEn(now),
      username: req.user.username,
      spendingToday,
      calorieToday,
      vaultSummary,
      clockedToday,
      grindToday,
      thisWeek,
      todayKey,
      recentActivity: recentActivity.slice(0, 4).map((a) => ({ ...a, time: toWibTime(a.timestamp) })),
      frequentExpenses,
      accounts: accountsResult.status === "fulfilled" ? accountsResult.value : null,
      moodToday,
    })
  );
});

// FAB "+ Rp" di /hub (lihat hub/dashboard.js quickExpenseDialogHtml) - sama persis logic parsing
// & auto-learn kategorisasi kayak POST /dashboard/spending/expense-text, cuma responnya JSON
// (bukan redirect) biar dialog-nya bisa update UI in-place tanpa reload halaman.
router.post("/hub/quick-expense", requireAuth, async (req, res) => {
  const text = (req.body.text || "").trim();
  if (!text) return res.status(400).json({ ok: false, error: "Input kosong." });

  try {
    const phone = req.user.phone;
    const [overrides, accounts] = await Promise.all([getCategoryOverrides(phone), getLedgerAccounts(phone)]);
    const dtos = parseExpenseInputs(text, overrides, accounts);
    if (!dtos.length) return res.status(400).json({ ok: false, error: "Format tidak dikenali." });

    const account = await resolveAccount(phone, req.body.account_id);
    if (account.error) return res.status(400).json({ ok: false, error: account.error });

    const rows = await saveSpendingEntries(phone, dtos, { paidFromId: account.id });

    const now = wibNow();
    const todayKey = now.toISOString().slice(0, 10);
    const { startISO: dayStart, endISO: dayEnd } = getSpendingDayBoundsWib();
    const { startISO: weekStart, endISO: weekEnd } = getSpendingWeekBoundsWib();

    const [{ total: todayTotal }, budget, { budgetSpent }, recentLogs] = await Promise.all([
      getAggregatedExpenses(phone, dayStart, dayEnd),
      getWeeklyBudget(phone),
      getAggregatedExpenses(phone, weekStart, weekEnd),
      getRecentExpenseLogs(phone, 20),
    ]);
    const todayCount = recentLogs.filter((r) => toWibDateKey(r.created_at) === todayKey).length;

    res.json({
      ok: true,
      items: rows.map((r) => ({
        description: r.description,
        category: r.category,
        amount: Number(r.amount),
        time: toWibTime(r.created_at),
      })),
      todayTotal,
      todayCount,
      safeToSpend: safeToSpendPerDayFrom(budget, budgetSpent, now),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});
