import { getSubscribedPhones, sendPushToPhone } from "./push.js";
import {
  dayOfWeekWib,
  getTodayClockLog,
  markClockoutReminderSent,
  CLOCK_OUT_AFTER_MS,
} from "../hub/clocked/supabase.js";
import {
  todayDateKeyWib as grindTodayDateKeyWib,
  getPlanRange,
  getSessionsByDate,
  getGymScheduleOverrides,
} from "../hub/grind/supabase.js";
import { runDueAutodebits } from "../spending/autodebit.js";
import { injectDefaultGymPlans, markCompletedGymPlans } from "../hub/grind/gym-program.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const CLOCK_IN_REMINDER_HOUR = 9;
const CLOCK_IN_REMINDER_DAYS = [1, 2, 4]; // Senin, Selasa, Kamis - sama kayak hari default WFO

let clockInReminderSentDateKey = null;

function wibNow() {
  return new Date(Date.now() + WIB_OFFSET_MS);
}

async function checkClockInReminder(phones) {
  const wib = wibNow();
  const dateKey = wib.toISOString().slice(0, 10);
  if (wib.getUTCHours() !== CLOCK_IN_REMINDER_HOUR || wib.getUTCMinutes() !== 0) return;
  if (!CLOCK_IN_REMINDER_DAYS.includes(dayOfWeekWib())) return;
  if (clockInReminderSentDateKey === dateKey) return;
  clockInReminderSentDateKey = dateKey;

  for (const phone of phones) {
    const log = await getTodayClockLog(phone);
    if (log) continue;
    await sendPushToPhone(phone, {
      title: "Yuk Clock In 👋",
      body: "Jangan lupa Clock In hari ini.",
      url: "/hub/clocked",
    });
  }
}

async function checkClockOutReminder(phones) {
  for (const phone of phones) {
    const log = await getTodayClockLog(phone);
    if (!log || log.work_mode !== "WFO" || !log.clock_in_at || log.clock_out_at) continue;
    if (log.clockout_reminder_sent_at) continue;

    const elapsedMs = Date.now() - new Date(log.clock_in_at).getTime();
    if (elapsedMs < CLOCK_OUT_AFTER_MS) continue;

    await sendPushToPhone(phone, {
      title: "Udah 9 jam! 🎉",
      body: "Saatnya Clock Out.",
      url: "/hub/clocked",
    });
    await markClockoutReminderSent(log.id);
  }
}

// Pengingat Grind: plan hari ini (asli + virtual default) yang masih PENDING dikirimin push
// GRIND_REMINDER_LEAD_MIN menit sebelum jam mulainya. Plan tanpa jam (plan asli lama) diingetin
// sekali jam GRIND_NO_TIME_REMINDER_HOUR. REST dilewati. Dedupe in-memory per phone+tanggal+plan -
// kalau server restart di dalam window, paling apes kekirim 2x, sama kayak clock-in reminder.
const GRIND_REMINDER_LEAD_MIN = 30;
const GRIND_NO_TIME_REMINDER_HOUR = 17;
const grindReminderSent = new Set();
let grindReminderDateKey = null;

// Cache plan Grind hari ini per phone biar ga query 3 tabel tiap menit. TTL 10 menit masih
// aman karena window pengingatnya 30 menit sebelum jam mulai; cache direset tiap ganti hari.
const GRIND_PLAN_CACHE_TTL_MS = 10 * 60 * 1000;
const grindPlanCache = new Map(); // phone -> { fetchedAt, plans }

async function getTodayGrindPlans(phone, dateKey) {
  const cached = grindPlanCache.get(phone);
  if (cached && Date.now() - cached.fetchedAt < GRIND_PLAN_CACHE_TTL_MS) return cached.plans;
  const [rawPlans, sessions, overrides] = await Promise.all([
    getPlanRange(phone, dateKey, dateKey),
    getSessionsByDate(phone, dateKey),
    getGymScheduleOverrides(phone, dateKey, dateKey),
  ]);
  const plans = markCompletedGymPlans(injectDefaultGymPlans(rawPlans, dateKey, dateKey, overrides), sessions);
  grindPlanCache.set(phone, { fetchedAt: Date.now(), plans });
  return plans;
}

function hhmmToMinutes(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}

function grindPlanLabel(plan) {
  if (plan.title) return plan.title;
  if (plan.session_type === "GYM" && plan.sub_type) return `Gym · ${plan.sub_type}`;
  const type = String(plan.session_type || "").toLowerCase();
  return type.charAt(0).toUpperCase() + type.slice(1);
}

async function checkGrindReminder(phones) {
  const wib = wibNow();
  const dateKey = grindTodayDateKeyWib();
  if (grindReminderDateKey !== dateKey) {
    grindReminderDateKey = dateKey;
    grindReminderSent.clear();
    grindPlanCache.clear();
  }
  const nowMin = wib.getUTCHours() * 60 + wib.getUTCMinutes();

  for (const phone of phones) {
    const plans = await getTodayGrindPlans(phone, dateKey);

    for (const plan of plans) {
      if (plan.status !== "PENDING" || plan.session_type === "REST") continue;
      const key = `${phone}|${dateKey}|${plan.id || "v"}|${plan.session_type}`;
      if (grindReminderSent.has(key)) continue;

      const startMin = hhmmToMinutes(plan.start_time);
      const due =
        startMin != null
          ? nowMin >= startMin - GRIND_REMINDER_LEAD_MIN && nowMin < startMin
          : wib.getUTCHours() === GRIND_NO_TIME_REMINDER_HOUR;
      if (!due) continue;

      grindReminderSent.add(key);
      const label = grindPlanLabel(plan);
      await sendPushToPhone(phone, {
        title: `${label} sebentar lagi 💪`,
        body: plan.scheduled_time ? `Jadwal ${plan.scheduled_time}. Siap-siap ya!` : "Jangan lupa latihan hari ini.",
        url: plan.session_type === "GYM" ? "/hub/grind?form=gym" : "/hub/grind",
      });
    }
  }
}

export function startPushScheduler() {
  // Daftar subscriber diambil sekali per tick, dipakai bareng sama semua pengecekan.
  const tick = async () => {
    // di luar urusan push, jadi tetap jalan walau nggak ada subscriber
    runDueAutodebits().catch((err) => console.error("runDueAutodebits gagal:", err));
    let phones;
    try {
      phones = await getSubscribedPhones();
    } catch (err) {
      console.error("getSubscribedPhones gagal:", err);
      return;
    }
    if (!phones.length) return;
    checkClockInReminder(phones).catch((err) => console.error("checkClockInReminder gagal:", err));
    checkClockOutReminder(phones).catch((err) => console.error("checkClockOutReminder gagal:", err));
    checkGrindReminder(phones).catch((err) => console.error("checkGrindReminder gagal:", err));
  };
  tick();
  setInterval(tick, 60 * 1000);
}
