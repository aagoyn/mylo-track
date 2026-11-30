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
  getGymScheduleOverrides,
  setGymScheduleOverride,
  deleteGymScheduleOverride,
} from "./supabase.js";
import { renderGrindPage } from "./dashboard.js";
import { renderGymPage } from "./gym-page.js";
import {
  GYM_SPLITS,
  MOVED_NOTE_PREFIX,
  defaultSplitForDay,
  defaultGymPlanForDate,
  defaultBadmintonPlanForDate,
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
    if (req.query.complete && /^\d+$/.test(req.query.complete)) {
      const plan = await getPlanById(phone, req.query.complete);
      if (plan) {
        const sport = sportForSessionType(plan.session_type);
        if (sport) {
          openForm = sport;
          prefill = {
            planId: plan.id,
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
    const durationMinRaw = (req.body.duration_min || "").trim();
    const avgHrRaw = (req.body.avg_hr || "").trim();
    const distanceKm = distanceRaw ? (type === "SWIM" ? parseFloat(distanceRaw) / 1000 : parseFloat(distanceRaw)) : null;

    try {
      await createSession(req.user.phone, {
        planId: req.body.plan_id || null,
        sessionDate: todayDateKeyWib(),
        sessionTime: req.body.session_time === "PM" ? "PM" : "AM",
        type,
        subType: req.body.sub_type,
        distanceKm,
        durationMin: durationMinRaw ? parseInt(durationMinRaw, 10) : null,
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
    const durationMinRaw = (req.body.duration_min || "").trim();
    const avgHrRaw = (req.body.avg_hr || "").trim();

    try {
      await createSession(req.user.phone, {
        planId: req.body.plan_id || null,
        sessionDate: todayDateKeyWib(),
        sessionTime: req.body.session_time === "PM" ? "PM" : "AM",
        type,
        subType: req.body.sub_type,
        durationMin: durationMinRaw ? parseInt(durationMinRaw, 10) : null,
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
  const durationMinRaw = (req.body.duration_min || "").trim();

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
      sessionTime: req.body.session_time === "PM" ? "PM" : "AM",
      type: "GYM",
      subType: req.body.sub_type,
      durationMin: durationMinRaw ? parseInt(durationMinRaw, 10) : null,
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
  const durationMinRaw = (req.body.duration_min || "").trim();
  const avgHrRaw = (req.body.avg_hr || "").trim();
  // hidden field (historyRowHtml) biar tau cara konversi jarak - lihat registerDistanceSportRoute
  const distanceKm = distanceRaw ? (req.body.type === "SWIM" ? parseFloat(distanceRaw) / 1000 : parseFloat(distanceRaw)) : null;

  try {
    await updateSession(req.user.phone, req.params.id, {
      sessionDate: (req.body.session_date || "").trim(),
      distanceKm,
      durationMin: durationMinRaw ? parseInt(durationMinRaw, 10) : null,
      avgPace: (req.body.avg_pace || "").trim(),
      avgHr: avgHrRaw ? parseInt(avgHrRaw, 10) : null,
      notes: (req.body.notes || "").trim(),
    });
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
    // > default hari ini (Senin=Push dst, lihat gym-program.js) > tab pertama (Push).
    // Senin=Push, Rabu=Posterior Chain, Kamis=Pull, Jumat=Legs (lihat gym-program.js DEFAULT_GYM_SCHEDULE).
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
