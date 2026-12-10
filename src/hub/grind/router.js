import express from "express";
import { requireAuth } from "../../shared/auth.js";
import {
  todayDateKeyWib,
  tomorrowDateKeyWib,
  dayOfWeekWib,
  getWeekDateBoundsWib,
  getNextWeekDateBoundsWib,
  getMonthDateBoundsWib,
  defaultSessionTimeWib,
  getPlanByDate,
  getPlanById,
  getPlanRange,
  getUpcomingRace,
  markPlanStatus,
  updatePlan,
  createPlan,
  movePlanToDate,
  getSessionsByDate,
  getSessionsInRange,
  getSessionsSince,
  createSession,
  updateSession,
  deleteSession,
  addGymSets,
  getGymTemplate,
  getRecentSessions,
  getMonthSummary,
  importTrainingPlan,
  getWeeklyRunTargetKm,
  setWeeklyRunTargetKm,
  getAllRunSessions,
  getAllGymSessionsWithSets,
  getSessionDaysSince,
  getGymScheduleOverrides,
  setGymScheduleOverride,
  deleteGymScheduleOverride,
  replaceGymSets,
  getKnownExerciseNames,
  sessionTimeFromEndTime,
  nowTimeWib,
} from "./supabase.js";
import { parseGymLogText, parseDurationMin } from "./parse.js";
import { renderGrindPage } from "./dashboard.js";
import { heatmapStartKey } from "./progress.js";
import { renderGymPage } from "./gym-page.js";
import {
  GYM_SPLITS,
  MOVED_NOTE_PREFIX,
  defaultSplitForDay,
  defaultGymPlanForDate,
  defaultBadmintonPlanForDate,
  defaultRunPlanForDate,
  injectDefaultGymPlans,
  markCompletedGymPlans,
  validateGymScheduleOverride,
} from "./gym-program.js";
import { computeRunningPBs, computeGymPRs } from "./personal-best.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// Sama persis sama SESSION_TYPE_OPTIONS di dashboard.js (dropdown "Jenis Sesi" di Edit plan) -
// validasi di sini biar nggak ada nilai session_type sembarangan yang kesimpen.
const VALID_SESSION_TYPES = ["EASY", "QUALITY", "LONG RUN", "RACE DAY", "SWIM", "BADMINTON", "TENNIS", "GYM", "REST"];

// Sama persis sama GYM_SPLITS di gym-program.js (pill selector Split di halaman Gym).
const VALID_GYM_SPLITS = GYM_SPLITS;

function redirectWithError(res, message) {
  res.redirect(`/hub/grind?err=${encodeURIComponent(message)}`);
}

function sportForSessionType(sessionType) {
  if (sessionType === "BADMINTON") return "badminton";
  if (sessionType === "TENNIS") return "tennis";
  if (sessionType === "GYM") return "gym";
  if (sessionType === "SWIM") return "swim";
  if (sessionType === "REST") return null;
  return "run";
}

// session_date dari form (field Date - buat nyatet sesi yang lupa di-log). Kosong = hari ini;
// tanggal ke depan ditolak.
function resolveSessionDate(raw) {
  const todayKey = todayDateKeyWib();
  const str = String(raw || "").trim();
  if (!str) return todayKey;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) throw new Error("Invalid date.");
  if (str > todayKey) throw new Error("Can't log a session for a future date.");
  return str;
}

// Kalau form nggak bawa plan_id (log manual, mis. buat kemarin), tautin otomatis ke plan PENDING
// di tanggal itu yang olahraganya sama - biar plan kemarin ikut jadi DONE. Plan virtual (Gym/
// Badminton default) nggak perlu, statusnya diturunin dari ada/nggaknya sesi (markCompletedGymPlans).
async function resolvePlanId(phone, rawPlanId, sessionDate, sport) {
  if (rawPlanId) return rawPlanId;
  const plans = await getPlanRange(phone, sessionDate, sessionDate);
  const match = plans.find((p) => p.status === "PENDING" && sportForSessionType(p.session_type) === sport);
  return match ? match.id : null;
}

const PLAN_TYPE_TO_SUBTYPE = { EASY: "Easy", QUALITY: "Tempo", "LONG RUN": "Long Run", "RACE DAY": "Race" };

// Dynamic Hybrid Training Guardrails (fitur #1 Dynamic Coach Notice) - "beban lari tinggi" dalam
// 3-4 hari terakhir dianggap kalau ada Long Run berat (>=8km) ATAU Run cukup sering (>=3x), jadi
// prioritas tertinggi di banner Gym (nyaranin kurangi volume gym, bukan cuma ganti fokus split).
function hasHighRunFatigue(recentSessions) {
  const runs = recentSessions.filter((s) => s.type === "RUN");
  if (runs.length >= 3) return true;
  return runs.some((s) => Number(s.distance_km) >= 8);
}

export const router = express.Router();

router.get("/hub/grind", requireAuth, async (req, res) => {
  try {
    const phone = req.user.phone;
    const todayKey = todayDateKeyWib();
    const { startKey: weekStart, endKey: weekEnd } = getWeekDateBoundsWib();
    const { startKey: nextWeekStart, endKey: nextWeekEnd } = getNextWeekDateBoundsWib();
    const { startKey: monthStart, endKey: monthEnd } = getMonthDateBoundsWib();

    const [
      todaySessions,
      upcomingRace,
      rawWeekPlans,
      rawNextWeekPlans,
      weekSessions,
      monthSummary,
      historyLogs,
      weekTargetKm,
      allRunSessions,
      allGymSessions,
      weekGymScheduleOverrides,
      nextWeekGymScheduleOverrides,
      sessionDays,
    ] = await Promise.all([
      getSessionsByDate(phone, todayKey),
      getUpcomingRace(phone, todayKey),
      getPlanRange(phone, weekStart, weekEnd),
      getPlanRange(phone, nextWeekStart, nextWeekEnd),
      getSessionsInRange(phone, weekStart, weekEnd),
      getMonthSummary(phone, monthStart, monthEnd),
      getRecentSessions(phone, 30),
      getWeeklyRunTargetKm(phone),
      getAllRunSessions(phone),
      getAllGymSessionsWithSets(phone),
      getGymScheduleOverrides(phone, weekStart, weekEnd),
      getGymScheduleOverrides(phone, nextWeekStart, nextWeekEnd),
      getSessionDaysSince(phone, heatmapStartKey(weekStart)),
    ]);

    // Personal Bests (lari) & Personal Records (gym) - dihitung dari SELURUH riwayat (bukan cuma
    // 30 sesi terakhir di historyLogs), biar rekor "sepanjang masa" akurat & badge PB/PR di History
    // tetap bener walau sesi yang mecahin rekornya udah lewat dari 30 sesi terakhir.
    const personalBests = {
      run: computeRunningPBs(allRunSessions),
      gym: computeGymPRs(allGymSessions),
    };

    // Jadwal gym default 4-Day Gym Split (Push/Posterior Chain/Pull/Legs) + Badminton default
    // Sabtu pagi - selalu digabung (BUKAN cuma nongol kalau tabel plan kosong) sama plan asli
    // minggu ini, kecuali tanggal itu udah ada plan GYM/BADMINTON asli sendiri; sesi lain yang
    // beda tanggal yang sama tetap tampil terpisah berdampingan. Auto-Complete: ditandain DONE
    // otomatis kalau udah ada log beneran di tanggal itu minggu ini (lihat gym-program.js
    // markCompletedGymPlans) - nggak pernah ditulis ke DB, semuanya tetap `virtual: true`.
    const weekPlans = markCompletedGymPlans(
      injectDefaultGymPlans(rawWeekPlans, weekStart, weekEnd, weekGymScheduleOverrides),
      weekSessions
    );
    const nextWeekPlans = injectDefaultGymPlans(rawNextWeekPlans, nextWeekStart, nextWeekEnd, nextWeekGymScheduleOverrides);

    // Plan hari ini: diturunin dari weekPlans (hari ini selalu masuk rentang minggu ini), BUKAN
    // query getPlanByDate terpisah - grind_plans sekarang boleh >1 plan per tanggal selama
    // session_type-nya beda (mis. Gym default + Tennis asli di hari yang sama), jadi "Today" bisa
    // nampilin lebih dari 1 plan. "Primary" (hero card) diprioritaskan yang masih PENDING; sisanya
    // dirender ringkas di bawahnya (lihat todayPlanAndLoggerHtml: otherTodayPlans).
    const todayPlansAll = weekPlans
      .filter((p) => p.plan_date === todayKey)
      .sort((a, b) => {
        if (!a.start_time && !b.start_time) return 0;
        if (!a.start_time) return 1;
        if (!b.start_time) return -1;
        return a.start_time < b.start_time ? -1 : a.start_time > b.start_time ? 1 : 0;
      });
    const todayPlan = todayPlansAll.find((p) => p.status === "PENDING") || todayPlansAll[0] || null;
    const otherTodayPlans = todayPlan ? todayPlansAll.filter((p) => p !== todayPlan) : [];

    let openForm = req.query.form || null;
    let prefill = null;
    // ?date=YYYY-MM-DD (tombol "Log" di jadwal yang udah lewat, mis. Badminton default kemarin)
    if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "") && req.query.date <= todayKey) {
      prefill = { sessionDate: req.query.date };
    }
    // ?subtype= (Log dari plan lari default, mis. "Long Run") - pre-select jenis di form Run
    if (typeof req.query.subtype === "string" && req.query.subtype) {
      prefill = { ...(prefill || {}), subType: req.query.subtype };
    }
    if (req.query.complete && /^\d+$/.test(req.query.complete)) {
      const plan = await getPlanById(phone, req.query.complete);
      if (plan) {
        const sport = sportForSessionType(plan.session_type);
        if (sport) {
          openForm = sport;
          prefill = {
            planId: plan.id,
            sessionDate: plan.plan_date <= todayKey ? plan.plan_date : todayKey,
            subType: PLAN_TYPE_TO_SUBTYPE[plan.session_type] || null,
            distanceKm: plan.target_distance_km,
          };
        }
      }
    }

    const flash = req.query.err
      ? { type: "error", text: req.query.err }
      : req.query.ok
        ? { type: "success", text: "Saved." }
        : null;

    res.send(
      renderGrindPage({
        allRunSessions,
        allGymSessions,
        sessionDays,
        todayPlan,
        otherTodayPlans,
        todaySessions,
        upcomingRace,
        weekPlans,
        nextWeekPlans,
        weekStart,
        weekEnd,
        nextWeekStart,
        nextWeekEnd,
        weekSessions,
        weekTargetKm,
        monthSummary,
        historyLogs,
        personalBests,
        flash,
        openForm,
        prefill,
        defaultTime: defaultSessionTimeWib(),
        todayKey,
      })
    );
  } catch (err) {
    console.error(err);
    res.status(500).send(`Failed to load Grind page: ${err.message}`);
  }
});

router.post("/hub/grind/import", requireAuth, async (req, res) => {
  const tsv = (req.body.tsv || "").trim();
  if (!tsv) return redirectWithError(res, "Empty data.");

  try {
    const { imported, sessionsCreated } = await importTrainingPlan(req.user.phone, tsv);
    res.redirect(`/hub/grind?ok=${encodeURIComponent(`${imported} plan(s) imported, ${sessionsCreated} history session(s) created.`)}`);
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to import plan: ${err.message}`);
  }
});

router.post("/hub/grind/plan/:id/complete-rest", requireAuth, async (req, res) => {
  try {
    const plan = await getPlanById(req.user.phone, req.params.id);
    if (!plan) return redirectWithError(res, "Plan not found.");
    if (plan.status !== "PENDING") return redirectWithError(res, "This plan has already been processed.");

    await createSession(req.user.phone, {
      planId: plan.id,
      sessionDate: plan.plan_date,
      sessionTime: defaultSessionTimeWib(),
      type: "REST",
    });
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to complete: ${err.message}`);
  }
});

// Skip plan default (virtual Gym/Badminton/lari - belum punya row grind_plans, jadi nggak bisa
// lewat /plan/:id/skip). Dimaterialize jadi row asli berstatus SKIPPED di tanggal itu - karena
// tanggal itu sekarang udah punya plan asli dengan jenis yang sama, injectDefaultGymPlans nggak
// nyisipin versi virtual-nya lagi. HARUS didaftarin SEBELUM /hub/grind/plan/:id/skip (lihat
// Gotchas route order: "virtual" bakal ketangkep sebagai :id).
router.post("/hub/grind/plan/virtual/skip", requireAuth, async (req, res) => {
  try {
    const phone = req.user.phone;
    const planDate = String(req.body.plan_date || "");
    const sessionType = String(req.body.session_type || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate)) return redirectWithError(res, "Tanggal plan nggak valid.");

    const virtual =
      sessionType === "GYM"
        ? defaultGymPlanForDate(planDate)
        : sessionType === "BADMINTON"
          ? defaultBadmintonPlanForDate(planDate)
          : defaultRunPlanForDate(planDate);
    if (!virtual || virtual.session_type !== sessionType) {
      return redirectWithError(res, "Nggak ada jadwal default buat tanggal itu.");
    }
    const existing = await getPlanByDate(phone, planDate, sessionType);
    if (existing) return redirectWithError(res, "Plan ini udah bukan default lagi, pakai Skip biasa.");

    await createPlan(phone, {
      planDate,
      sessionType,
      subType: virtual.sub_type,
      instructions: virtual.instructions || virtual.title,
      status: "SKIPPED",
    });
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to skip plan: ${err.message}`);
  }
});

router.post("/hub/grind/plan/:id/skip", requireAuth, async (req, res) => {
  try {
    const plan = await getPlanById(req.user.phone, req.params.id);
    if (!plan) return redirectWithError(res, "Plan not found.");
    if (plan.status !== "PENDING") return redirectWithError(res, "This plan has already been processed.");

    await markPlanStatus(req.user.phone, plan.id, "SKIPPED");
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to skip plan: ${err.message}`);
  }
});

// Plan Gym hari ini masih virtual (belum ada row grind_plans - lihat defaultGymPlanForDate), jadi
// nggak ada plan.id buat dipindah lewat movePlanToDate biasa. Di sini plan-nya dimaterialize dulu
// (insert row asli berstatus SKIPPED, bawa split/sub_type-nya) baru langsung dipindah ke besok -
// kalau besok udah ada split sendiri (real/virtual), ini bakal jadi SATU-SATUNYA plan GYM besok
// (grind_plans unique per phone+plan_date+session_type), jadi efeknya split hari ini "gantiin"
// split default besok, bukan numpuk jadi 2 sesi.
// HARUS didaftarin SEBELUM /hub/grind/plan/:id/move-to-tomorrow - kalau nggak, Express bakal
// nganggep "gym" sebagai :id (match duluan karena jumlah segmen sama), bikin movePlanToDate
// dipanggil dengan planId="gym" & meledak di query (invalid input syntax for type bigint).
router.post("/hub/grind/plan/gym/move-to-tomorrow", requireAuth, async (req, res) => {
  try {
    const phone = req.user.phone;
    const todayKey = todayDateKeyWib();

    const existing = await getPlanByDate(phone, todayKey, "GYM");
    if (existing) return redirectWithError(res, "Gym plan hari ini bukan virtual lagi, pakai Move to Tomorrow biasa.");

    const virtual = defaultGymPlanForDate(todayKey);
    if (!virtual) return redirectWithError(res, "Nggak ada jadwal Gym default hari ini.");

    const planId = await createPlan(phone, {
      planDate: todayKey,
      sessionType: "GYM",
      subType: virtual.sub_type,
      instructions: virtual.instructions,
      status: "SKIPPED",
    });
    await movePlanToDate(phone, planId, tomorrowDateKeyWib());

    // Row di atas barusan dipindah tanggalnya ke besok, jadi hari ini nggak kesisa jejak apapun -
    // virtual plan bakal auto ke-generate ulang pas halaman di-load lagi (defaultGymPlanForDate
    // cuma ngecek hari dalam seminggu, nggak tau soal history), keliatan kayak nggak kejadian
    // apa-apa. Row kedua ini DIBIARIN di hari ini (nggak ikut dipindah) - cuma penanda/catatan.
    await createPlan(phone, {
      planDate: todayKey,
      sessionType: "GYM",
      subType: virtual.sub_type,
      instructions: `${MOVED_NOTE_PREFIX} — ${virtual.instructions || virtual.sub_type}`,
      status: "SKIPPED",
    });

    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to move gym plan: ${err.message}`);
  }
});

// Sama persis pola-nya kayak /hub/grind/plan/gym/move-to-tomorrow di atas, buat plan Badminton
// virtual (default Sabtu pagi). HARUS didaftarin sebelum /hub/grind/plan/:id/move-to-tomorrow
// juga, alasan sama (lihat komentar di atas).
router.post("/hub/grind/plan/badminton/move-to-tomorrow", requireAuth, async (req, res) => {
  try {
    const phone = req.user.phone;
    const todayKey = todayDateKeyWib();

    const existing = await getPlanByDate(phone, todayKey, "BADMINTON");
    if (existing) return redirectWithError(res, "Badminton plan hari ini bukan virtual lagi, pakai Move to Tomorrow biasa.");

    const virtual = defaultBadmintonPlanForDate(todayKey);
    if (!virtual) return redirectWithError(res, "Nggak ada jadwal Badminton default hari ini.");

    const planId = await createPlan(phone, {
      planDate: todayKey,
      sessionType: "BADMINTON",
      instructions: virtual.instructions,
      status: "SKIPPED",
    });
    await movePlanToDate(phone, planId, tomorrowDateKeyWib());

    await createPlan(phone, {
      planDate: todayKey,
      sessionType: "BADMINTON",
      instructions: `${MOVED_NOTE_PREFIX} — ${virtual.title}`,
      status: "SKIPPED",
    });

    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to move badminton plan: ${err.message}`);
  }
});

router.post("/hub/grind/plan/:id/move-to-today", requireAuth, async (req, res) => {
  try {
    await movePlanToDate(req.user.phone, req.params.id, todayDateKeyWib());
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to move plan: ${err.message}`);
  }
});

router.post("/hub/grind/plan/:id/move-to-tomorrow", requireAuth, async (req, res) => {
  try {
    await movePlanToDate(req.user.phone, req.params.id, tomorrowDateKeyWib());
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to move plan: ${err.message}`);
  }
});

router.post("/hub/grind/plan/:id/update", requireAuth, async (req, res) => {
  const targetDistanceKmRaw = (req.body.target_distance_km || "").trim();
  if (!VALID_SESSION_TYPES.includes(req.body.session_type)) {
    return redirectWithError(res, "Invalid session type.");
  }

  try {
    await updatePlan(req.user.phone, req.params.id, {
      sessionType: req.body.session_type,
      targetDistanceKm: targetDistanceKmRaw ? parseFloat(targetDistanceKmRaw) : null,
      targetPace: (req.body.target_pace || "").trim(),
      targetHr: (req.body.target_hr || "").trim(),
      instructions: (req.body.instructions || "").trim(),
    });
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    if (err.code === "23505") {
      return redirectWithError(res, "That date already has a plan of this type.");
    }
    console.error(err);
    redirectWithError(res, `Failed to update plan: ${err.message}`);
  }
});

// "Add Plan" quick-add dialog (Schedule section, lihat dashboard.js: addPlanModalHtml) - bikin
// SATU plan custom baru di tanggal manapun (beda dari /hub/grind/import yang nge-upsert banyak
// baris TSV sekaligus). Quick-Add chips di dialog cuma ngisi instructions/session_type di client,
// jadi di sini tetep insert row biasa lewat createPlan.
router.post("/hub/grind/plan/add", requireAuth, async (req, res) => {
  const planDate = (req.body.plan_date || "").trim();
  const targetDistanceKmRaw = (req.body.target_distance_km || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate)) {
    return redirectWithError(res, "Invalid date.");
  }
  if (!VALID_SESSION_TYPES.includes(req.body.session_type)) {
    return redirectWithError(res, "Invalid session type.");
  }

  try {
    await createPlan(req.user.phone, {
      planDate,
      sessionType: req.body.session_type,
      targetDistanceKm: targetDistanceKmRaw ? parseFloat(targetDistanceKmRaw) : null,
      instructions: (req.body.instructions || "").trim(),
    });
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    if (err.code === "23505") {
      return redirectWithError(res, "That date already has a plan of this type - edit it from Schedule instead.");
    }
    console.error(err);
    redirectWithError(res, `Failed to add plan: ${err.message}`);
  }
});

router.post("/hub/grind/settings/weekly-target", requireAuth, async (req, res) => {
  const km = parseFloat((req.body.weekly_run_target_km || "").trim());
  if (isNaN(km) || km <= 0) {
    return redirectWithError(res, "Invalid weekly target.");
  }

  try {
    await setWeeklyRunTargetKm(req.user.phone, km);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to update weekly target: ${err.message}`);
  }
});

// Override jam "Tentative" di jadwal Gym default (lihat gym-program.js DEFAULT_GYM_SCHEDULE) buat
// satu tanggal spesifik - cuma nyimpen ke grind_gym_schedule_overrides, nggak pernah nyentuh/
// nimpa grind_plans (plan GYM asli tetap diprioritaskan, lihat injectDefaultGymPlans).
router.post("/hub/grind/gym-schedule/override", requireAuth, async (req, res) => {
  const planDate = (req.body.plan_date || "").trim();
  const startTime = (req.body.start_time || "").trim();
  const endTime = (req.body.end_time || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate)) {
    return redirectWithError(res, "Invalid date.");
  }

  const validationError = validateGymScheduleOverride(planDate, startTime, endTime);
  if (validationError) return redirectWithError(res, validationError);

  try {
    await setGymScheduleOverride(req.user.phone, planDate, startTime, endTime);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to save training time: ${err.message}`);
  }
});

router.post("/hub/grind/gym-schedule/reset", requireAuth, async (req, res) => {
  const planDate = (req.body.plan_date || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate)) {
    return redirectWithError(res, "Invalid date.");
  }

  try {
    await deleteGymScheduleOverride(req.user.phone, planDate);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to reset training time: ${err.message}`);
  }
});

// Handler generik buat sport jarak (Run/Swim) & sport durasi (Badminton/Tennis) - bedanya cuma
// field mana yang dipakai, sisanya sama persis (lihat distanceSportFormHtml/durationSportFormHtml
// di dashboard.js).
// Swim dicatat dalam meter di form (lihat distanceSportFormHtml unit "m"), tapi kolom DB tetap
// distance_km buat semua sport jarak - konversi meter->km di sini sebelum createSession.
function registerDistanceSportRoute(path, type) {
  router.post(path, requireAuth, async (req, res) => {
    const distanceRaw = (req.body.distance_km || "").trim();
    const avgHrRaw = (req.body.avg_hr || "").trim();
    const distanceKm = distanceRaw ? (type === "SWIM" ? parseFloat(distanceRaw) / 1000 : parseFloat(distanceRaw)) : null;

    try {
      const sessionDate = resolveSessionDate(req.body.session_date);
      await createSession(req.user.phone, {
        planId: await resolvePlanId(req.user.phone, req.body.plan_id, sessionDate, type === "SWIM" ? "swim" : "run"),
        sessionDate,
        sessionTime: req.body.session_time === "PM" ? "PM" : "AM",
        type,
        subType: req.body.sub_type,
        distanceKm,
        durationMin: readDurationMin(req.body.duration_min),
        avgPace: (req.body.avg_pace || "").trim(),
        avgHr: avgHrRaw ? parseInt(avgHrRaw, 10) : null,
        notes: (req.body.notes || "").trim(),
      });
      res.redirect("/hub/grind?ok=1");
    } catch (err) {
      console.error(err);
      redirectWithError(res, `Failed to save ${type.toLowerCase()}: ${err.message}`);
    }
  });
}

function registerDurationSportRoute(path, type) {
  router.post(path, requireAuth, async (req, res) => {
    const avgHrRaw = (req.body.avg_hr || "").trim();

    try {
      const sessionDate = resolveSessionDate(req.body.session_date);
      await createSession(req.user.phone, {
        planId: await resolvePlanId(req.user.phone, req.body.plan_id, sessionDate, type.toLowerCase()),
        sessionDate,
        sessionTime: req.body.session_time === "PM" ? "PM" : "AM",
        type,
        subType: req.body.sub_type,
        durationMin: readDurationMin(req.body.duration_min),
        avgHr: avgHrRaw ? parseInt(avgHrRaw, 10) : null,
        notes: (req.body.notes || "").trim(),
      });
      res.redirect("/hub/grind?ok=1");
    } catch (err) {
      console.error(err);
      redirectWithError(res, `Failed to save ${type.toLowerCase()}: ${err.message}`);
    }
  });
}

registerDistanceSportRoute("/hub/grind/sessions/run", "RUN");
registerDistanceSportRoute("/hub/grind/sessions/swim", "SWIM");
registerDurationSportRoute("/hub/grind/sessions/badminton", "BADMINTON");
registerDurationSportRoute("/hub/grind/sessions/tennis", "TENNIS");

router.post("/hub/grind/sessions/gym", requireAuth, async (req, res) => {

  const exerciseNames = [].concat(req.body["exercise_name[]"] || []);
  const setOrders = [].concat(req.body["set_order[]"] || []);
  const weights = [].concat(req.body["weight_kg[]"] || []);
  const reps = [].concat(req.body["reps[]"] || []);
  const setTypes = [].concat(req.body["set_type[]"] || []);
  const rpes = [].concat(req.body["rpe[]"] || []);

  try {
    const sessionId = await createSession(req.user.phone, {
      planId: req.body.plan_id || null,
      sessionDate: todayDateKeyWib(),
      // tombol Done sekali-tap di schedule nggak ngirim session_time - pakai jam WIB sekarang
      sessionTime: req.body.session_time ? (req.body.session_time === "PM" ? "PM" : "AM") : defaultSessionTimeWib(),
      type: "GYM",
      subType: req.body.sub_type,
      durationMin: readDurationMin(req.body.duration_min),
      notes: (req.body.notes || "").trim(),
    });

    const sets = exerciseNames
      .map((name, i) => ({
        exerciseName: (name || "").trim(),
        setOrder: parseInt(setOrders[i], 10) || i + 1,
        weightKg: weights[i] ? parseFloat(weights[i]) : null,
        reps: reps[i] ? parseInt(reps[i], 10) : null,
        setType: ["working", "warmup", "failure"].includes(setTypes[i]) ? setTypes[i] : "working",
        rpe: rpes[i] ? parseFloat(rpes[i]) : null,
      }))
      .filter((s) => s.exerciseName);

    await addGymSets(sessionId, sets);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to save gym session: ${err.message}`);
  }
});

// Parse textarea "Workout log" (format "Nama Gerakan" + "Set 1: 45 kg x 8") jadi sets. Nama yang
// cocok case-insensitive sama gerakan yang pernah dicatat dipakai versi lamanya (biar PREVIOUS/PR
// nyambung). Throw kalau ada baris yang nggak kebaca, biar nggak ada set yang hilang diam-diam.
async function parseGymLogForUser(phone, text) {
  const { sets, errors } = parseGymLogText(text);
  if (errors.length) {
    throw new Error(`Couldn't read these lines: ${errors.slice(0, 3).map((l) => `"${l}"`).join(", ")}${errors.length > 3 ? ` (+${errors.length - 3} more)` : ""}`);
  }
  if (!sets.length) return sets;

  const known = new Map((await getKnownExerciseNames(phone)).map((n) => [n.toLowerCase(), n]));
  return sets.map((s) => ({ ...s, exerciseName: known.get(s.exerciseName.toLowerCase()) || s.exerciseName }));
}

// Durasi dari form - lihat parseDurationMin (terima "52", "51:55", "51.55", "1:05:30").
function readDurationMin(raw) {
  const min = parseDurationMin(raw);
  if (Number.isNaN(min)) throw new Error(`Couldn't read duration "${raw}" - use minutes (52) or min:sec (51:55).`);
  return min == null ? null : Math.round(min * 1000) / 1000;
}

function cleanEndTime(raw) {
  const str = String(raw || "").trim();
  return /^\d{1,2}:\d{2}$/.test(str) ? str : null;
}

// Dialog "Done" Gym di /hub/grind - nyatet sesi GYM hari ini tanpa harus lewat workout tracker:
// jam selesai (default jam WIB sekarang, bisa di-override), durasi opsional, & paste log opsional.
router.post("/hub/grind/sessions/gym/quick", requireAuth, async (req, res) => {
  const phone = req.user.phone;
  // hari yang udah lewat tanpa jam -> nggak ngarang jam sekarang, cukup AM/PM default
  const endTime = cleanEndTime(req.body.end_time) || (req.body.session_date && req.body.session_date !== todayDateKeyWib() ? null : nowTimeWib());

  try {
    const sessionDate = resolveSessionDate(req.body.session_date);
    const sets = await parseGymLogForUser(phone, req.body.gym_log);
    const sessionId = await createSession(phone, {
      planId: await resolvePlanId(phone, req.body.plan_id, sessionDate, "gym"),
      sessionDate,
      sessionTime: sessionTimeFromEndTime(endTime) || "AM",
      endTime,
      type: "GYM",
      subType: req.body.sub_type,
      durationMin: readDurationMin(req.body.duration_min),
      notes: (req.body.notes || "").trim(),
    });
    await addGymSets(sessionId, sets);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to save gym session: ${err.message}`);
  }
});

router.post("/hub/grind/sessions/rest", requireAuth, async (req, res) => {
  try {
    const todayKey = todayDateKeyWib();
    const todayRestPlan = await getPlanByDate(req.user.phone, todayKey, "REST");
    const planId = todayRestPlan?.status === "PENDING" ? todayRestPlan.id : null;

    await createSession(req.user.phone, {
      planId,
      sessionDate: todayKey,
      sessionTime: defaultSessionTimeWib(),
      type: "REST",
    });
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to save rest: ${err.message}`);
  }
});

router.post("/hub/grind/sessions/:id/update", requireAuth, async (req, res) => {
  const distanceRaw = (req.body.distance_km || "").trim();
  const avgHrRaw = (req.body.avg_hr || "").trim();
  // hidden field (historyRowHtml) biar tau cara konversi jarak - lihat registerDistanceSportRoute
  const distanceKm = distanceRaw ? (req.body.type === "SWIM" ? parseFloat(distanceRaw) / 1000 : parseFloat(distanceRaw)) : null;

  const isGym = req.body.type === "GYM";

  try {
    // parse duluan - kalau log-nya ada baris yang nggak kebaca, batal semua (nggak setengah kesimpen)
    const gymSets = isGym && req.body.gym_log !== undefined ? await parseGymLogForUser(req.user.phone, req.body.gym_log) : null;

    await updateSession(req.user.phone, req.params.id, {
      sessionDate: (req.body.session_date || "").trim(),
      endTime: isGym && req.body.end_time !== undefined ? cleanEndTime(req.body.end_time) : undefined,
      // Split Gym cuma diganti kalau nilainya valid (GYM_SPLITS) - selain itu kolomnya nggak disentuh.
      subType: isGym && GYM_SPLITS.includes(req.body.sub_type) ? req.body.sub_type : undefined,
      distanceKm,
      durationMin: readDurationMin(req.body.duration_min),
      avgPace: (req.body.avg_pace || "").trim(),
      avgHr: avgHrRaw ? parseInt(avgHrRaw, 10) : null,
      notes: (req.body.notes || "").trim(),
    });
    if (gymSets) await replaceGymSets(req.user.phone, req.params.id, gymSets);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to update session: ${err.message}`);
  }
});

router.post("/hub/grind/sessions/:id/delete", requireAuth, async (req, res) => {
  try {
    await deleteSession(req.user.phone, req.params.id);
    res.redirect("/hub/grind?ok=1");
  } catch (err) {
    console.error(err);
    redirectWithError(res, `Failed to delete session: ${err.message}`);
  }
});

// Halaman standalone Gym Workout Tracker (lihat gym-page.js) - menggantikan accordion "Log Gym"
// yang dulu nempel di /hub/grind. Recovery hint ("baru aja Run berat, fokus upper body") yang
// dulu ada di accordion itu ikut dipindah ke sini.
router.get("/hub/grind/gym", requireAuth, async (req, res) => {
  try {
    const phone = req.user.phone;

    // Running Fatigue Check (fitur #1 Dynamic Coach Notice) - satu-satunya banner rekomendasi di
    // halaman Gym sekarang (banner "Smart Recovery Hint" 24 jam lama udah dihapus biar nggak
    // dobel peringatan, lihat buildCoachNotice di gym-page.js).
    const since4dISO = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString();
    const recentSessions4d = await getSessionsSince(phone, since4dISO);

    // Prioritas split yang dibuka: ?split= dari query (mis. tombol "Start Gym" di jadwal mingguan)
    // > default hari ini (Senin=Pull dst, lihat gym-program.js) > tab pertama (Push).
    // Senin=Pull, Rabu=Posterior Chain, Kamis=Push, Jumat=Legs (lihat gym-program.js DEFAULT_GYM_SCHEDULE).
    const defaultSplit = VALID_GYM_SPLITS.includes(req.query.split)
      ? req.query.split
      : defaultSplitForDay(dayOfWeekWib()) || GYM_SPLITS[0];

    res.send(
      renderGymPage({
        defaultTime: defaultSessionTimeWib(),
        defaultSplit,
        runFatigue: hasHighRunFatigue(recentSessions4d),
      })
    );
  } catch (err) {
    console.error(err);
    res.status(500).send(`Failed to load Gym page: ${err.message}`);
  }
});

// Auto-load template form Gym (lihat gym-page.js) - dipanggil tiap user pilih/ganti Split,
// prioritas sesi terakhir dengan split sama, fallback starter preset kalau belum pernah (lihat
// getGymTemplate).
router.get("/hub/grind/gym-template", requireAuth, async (req, res) => {
  if (!VALID_GYM_SPLITS.includes(req.query.split)) {
    return res.status(400).json({ error: "Invalid split." });
  }

  try {
    const template = await getGymTemplate(req.user.phone, req.query.split);
    res.json(template);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});
