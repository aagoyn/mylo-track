import { supabase } from "../../shared/supabase-client.js";
import { parseTrainingPlanTsv, paceToSeconds, secondsToPace, detectSessionTimeFromInstructions } from "./parse.js";
import { presetExercisesForSplit, restSecForExerciseName } from "./gym-program.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// Satu-satunya sumber "jam berapa/tanggal berapa sekarang" buat seluruh modul Grind - jangan
// pernah pakai `new Date()` UTC server mentah atau `current_date` SQL buat nentuin "hari ini",
// karena server bisa di-deploy di region manapun (Render dsb nggak selalu UTC+7). Semua
// turunan (todayDateKeyWib, dayOfWeekWib, defaultSessionTimeWib, week/month bounds) derive dari sini.
export function getJakartaNow() {
  return new Date(Date.now() + WIB_OFFSET_MS);
}

export function todayDateKeyWib() {
  return getJakartaNow().toISOString().slice(0, 10);
}

export function tomorrowDateKeyWib() {
  return addDaysToKey(todayDateKeyWib(), 1);
}

// Senin=1 ... Minggu=7, konsisten sama convention di modul lain (clocked, spending)
export function dayOfWeekWib() {
  return getJakartaNow().getUTCDay() || 7;
}

function addDaysToKey(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getWeekDateBoundsWib() {
  const monday = addDaysToKey(todayDateKeyWib(), -(dayOfWeekWib() - 1));
  return { startKey: monday, endKey: addDaysToKey(monday, 6) };
}

export function getNextWeekDateBoundsWib() {
  const { endKey } = getWeekDateBoundsWib();
  const nextMonday = addDaysToKey(endKey, 1);
  return { startKey: nextMonday, endKey: addDaysToKey(nextMonday, 6) };
}

export function getMonthDateBoundsWib() {
  const wib = getJakartaNow();
  const y = wib.getUTCFullYear();
  const m = wib.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1));
  const end = new Date(Date.UTC(y, m + 1, 0));
  return { startKey: start.toISOString().slice(0, 10), endKey: end.toISOString().slice(0, 10) };
}

// dipakai buat default AM/PM di form Log Run/Badminton/Gym
export function defaultSessionTimeWib() {
  return getJakartaNow().getUTCHours() < 12 ? "AM" : "PM";
}

// `sessionType` (opsional) WAJIB dikasih kalau tanggal itu bisa punya >1 plan (grind_plans sekarang
// unique per phone+plan_date+session_type, bukan per phone+plan_date doang - lihat schema.sql) -
// tanpa filter ini, .maybeSingle() bakal error kalau ternyata ada >1 row di tanggal itu. Kalau mau
// SEMUA plan di satu tanggal (apapun jenisnya), pakai getPlanRange(phone, dateKey, dateKey).
export async function getPlanByDate(phone, dateKey, sessionType) {
  let query = supabase.from("grind_plans").select("*").eq("phone", phone).eq("plan_date", dateKey);
  if (sessionType) query = query.eq("session_type", sessionType);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

export async function getPlanById(phone, id) {
  const { data, error } = await supabase
    .from("grind_plans")
    .select("*")
    .eq("phone", phone)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getPlanRange(phone, startKey, endKey) {
  const { data, error } = await supabase
    .from("grind_plans")
    .select("*")
    .eq("phone", phone)
    .gte("plan_date", startKey)
    .lte("plan_date", endKey)
    .order("plan_date", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getUpcomingRace(phone, fromDateKey) {
  const { data, error } = await supabase
    .from("grind_plans")
    .select("*")
    .eq("phone", phone)
    .eq("session_type", "RACE DAY")
    .gte("plan_date", fromDateKey)
    .order("plan_date", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function markPlanStatus(phone, planId, status) {
  const { error } = await supabase
    .from("grind_plans")
    .update({ status })
    .eq("phone", phone)
    .eq("id", planId);
  if (error) throw error;
}

export async function updatePlan(phone, id, { sessionType, targetDistanceKm, targetPace, targetHr, instructions }) {
  const { error } = await supabase
    .from("grind_plans")
    .update({
      session_type: sessionType,
      target_distance_km: targetDistanceKm ?? null,
      target_pace: targetPace || null,
      target_hr: targetHr || null,
      instructions: instructions || null,
    })
    .eq("phone", phone)
    .eq("id", id);
  if (error) throw error;
}

// "Add Plan" quick-add (dialog di Schedule, lihat dashboard.js: addPlanModalHtml) - bikin SATU plan
// baru PENDING di tanggal tertentu. grind_plans sekarang unique per (phone, plan_date,
// session_type) - boleh >1 plan di tanggal yang sama selama JENISNYA beda (mis. Gym + Tennis),
// jadi insert (BUKAN upsert kayak importTrainingPlan) - kalau tanggal itu udah ada plan dengan
// session_type yang SAMA, biarin Postgres nolak (unique_violation, code 23505) & router.js yang
// kasih pesan error ramah, daripada diam-diam nimpa plan yang udah ada.
export async function createPlan(phone, { planDate, sessionType, subType, targetDistanceKm, targetPace, targetHr, instructions, status }) {
  const { data, error } = await supabase
    .from("grind_plans")
    .insert({
      phone,
      plan_date: planDate,
      session_type: sessionType,
      sub_type: subType || null,
      target_distance_km: targetDistanceKm ?? null,
      target_pace: targetPace || null,
      target_hr: targetHr || null,
      instructions: instructions || null,
      status: status || "PENDING",
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

// Race "Quest" (dialog Register Race di /hub/grind) - tetap 1 baris grind_plans session_type
// RACE DAY biar race hero / countdown /hub / Schedule langsung kebaca. Update & delete di-scope
// ke RACE DAY biar nggak bisa nyentuh plan jenis lain lewat route race.
export async function createRace(phone, { planDate, raceName, targetDistanceKm, instructions }) {
  const { error } = await supabase.from("grind_plans").insert({
    phone,
    plan_date: planDate,
    session_type: "RACE DAY",
    sub_type: "Race",
    race_name: raceName,
    target_distance_km: targetDistanceKm ?? null,
    instructions: instructions || null,
    status: "PENDING",
  });
  if (error) throw error;
}

export async function updateRace(phone, id, { planDate, raceName, targetDistanceKm, instructions }) {
  const { error } = await supabase
    .from("grind_plans")
    .update({
      plan_date: planDate,
      race_name: raceName,
      target_distance_km: targetDistanceKm ?? null,
      instructions: instructions || null,
    })
    .eq("phone", phone)
    .eq("id", id)
    .eq("session_type", "RACE DAY");
  if (error) throw error;
}

export async function deleteRace(phone, id) {
  const { error } = await supabase
    .from("grind_plans")
    .delete()
    .eq("phone", phone)
    .eq("id", id)
    .eq("session_type", "RACE DAY");
  if (error) throw error;
}

const DEFAULT_WEEKLY_RUN_TARGET_KM = 21;

export async function getWeeklyRunTargetKm(phone) {
  const { data, error } = await supabase
    .from("grind_settings")
    .select("weekly_run_target_km")
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw error;
  return data ? Number(data.weekly_run_target_km) : DEFAULT_WEEKLY_RUN_TARGET_KM;
}

export async function setWeeklyRunTargetKm(phone, km) {
  const { error } = await supabase
    .from("grind_settings")
    .upsert(
      { phone, weekly_run_target_km: km, updated_at: new Date().toISOString() },
      { onConflict: "phone" }
    );
  if (error) throw error;
}

// ---------- Gym Schedule Override (jam "Tentative" di Schedule This Week, lihat gym-program.js) ----------

export async function getGymScheduleOverrides(phone, startKey, endKey) {
  const { data, error } = await supabase
    .from("grind_gym_schedule_overrides")
    .select("plan_date, start_time, end_time")
    .eq("phone", phone)
    .gte("plan_date", startKey)
    .lte("plan_date", endKey);
  if (error) throw error;
  return data || [];
}

// Dipanggil dari form "Edit jam" per tanggal - upsert by (phone, plan_date), jadi override lama
// di tanggal yang sama ikut terganti (ini memang satu-satunya cara user "ganti jam override-nya
// sendiri"), TAPI nggak pernah nimpa plan GYM asli di grind_plans (tabel beda sama sekali).
export async function setGymScheduleOverride(phone, planDate, startTime, endTime) {
  const { error } = await supabase
    .from("grind_gym_schedule_overrides")
    .upsert({ phone, plan_date: planDate, start_time: startTime, end_time: endTime }, { onConflict: "phone,plan_date" });
  if (error) throw error;
}

// "Reset to Tentative" - balik ke jam default DEFAULT_GYM_SCHEDULE buat tanggal itu.
export async function deleteGymScheduleOverride(phone, planDate) {
  const { error } = await supabase
    .from("grind_gym_schedule_overrides")
    .delete()
    .eq("phone", phone)
    .eq("plan_date", planDate);
  if (error) throw error;
}

export async function getSessionsByDate(phone, dateKey) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("*")
    .eq("phone", phone)
    .eq("session_date", dateKey)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getSessionsInRange(phone, startKey, endKey) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("*")
    .eq("phone", phone)
    .gte("session_date", startKey)
    .lte("session_date", endKey)
    .order("session_date", { ascending: true });
  if (error) throw error;
  return data || [];
}

// 24 jam terakhir (dari created_at, bukan session_date) - dipakai Smart Recovery Hint di form Gym
export async function getSessionsSince(phone, sinceISO) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("type, distance_km, sub_type, created_at")
    .eq("phone", phone)
    .gte("created_at", sinceISO)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

// planId datang dari hidden input form (lihat "Complete Plan" di dashboard.js) - nggak bisa
// dipercaya mentah-mentah dari client, jadi di-cek dulu di sini: harus plan milik phone yang
// sama dan masih PENDING, baru boleh ditautkan & bikin plan itu DONE. Kalau nggak valid, sesi
// tetap kesimpen tapi jadi sesi spontan (nggak nyambung ke plan manapun).
export async function createSession(
  phone,
  { planId, sessionDate, sessionTime, startTime, endTime, type, subType, durationMin, distanceKm, avgPace, avgHr, notes }
) {
  let linkedPlanId = null;
  if (planId) {
    const plan = await getPlanById(phone, planId);
    if (plan && plan.status === "PENDING") linkedPlanId = plan.id;
  }

  const { data, error } = await supabase
    .from("grind_sessions")
    .insert({
      phone,
      plan_id: linkedPlanId,
      session_date: sessionDate,
      session_time: sessionTime,
      ...(startTime ? { start_time: startTime } : {}),
      ...(endTime ? { end_time: endTime } : {}),
      type,
      sub_type: subType || null,
      duration_min: durationMin ?? null,
      distance_km: distanceKm ?? null,
      avg_pace: avgPace || null,
      avg_hr: avgHr ?? null,
      notes: notes || null,
    })
    .select("id")
    .single();
  if (error) throw error;

  if (linkedPlanId) await markPlanStatus(phone, linkedPlanId, "DONE");

  return data.id;
}

// Kalau sebuah plan_id udah nggak ditautkan sesi manapun lagi (sesi terakhirnya baru aja
// dihapus, atau tanggalnya digeser - lihat updateSession/deleteSession), plan itu nggak lagi
// "selesai" secara faktual - balikin ke PENDING biar muncul lagi tombol Complete/Skip-nya,
// bukan nyangkut DONE selamanya padahal buktinya udah ilang.
async function revertPlanIfOrphaned(phone, planId) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("id")
    .eq("plan_id", planId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) await markPlanStatus(phone, planId, "PENDING");
}

// sessionDate dianggap "koreksi hari sebenarnya" - kalau beda dari tanggal yang kesimpen
// sekarang, sesi itu dilepas dari plan_id lama-nya (plan itu dianggap belum tentu selesai lagi
// di hari aslinya) sebelum balik ngecek apakah plan lama jadi yatim (lihat revertPlanIfOrphaned).
export async function updateSession(phone, id, { sessionDate, startTime, subType, durationMin, distanceKm, avgPace, avgHr, notes }) {
  const { data: existing, error: fetchErr } = await supabase
    .from("grind_sessions")
    .select("plan_id, session_date")
    .eq("phone", phone)
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!existing) return;

  const dateChanged = sessionDate && sessionDate !== existing.session_date;

  const { error } = await supabase
    .from("grind_sessions")
    .update({
      session_date: sessionDate || existing.session_date,
      plan_id: dateChanged ? null : existing.plan_id,
      duration_min: durationMin ?? null,
      distance_km: distanceKm ?? null,
      avg_pace: avgPace || null,
      avg_hr: avgHr ?? null,
      notes: notes || null,
      // undefined = form nggak punya field jam mulai (sesi non-Gym) -> kolomnya nggak disentuh
      ...(startTime !== undefined ? { start_time: startTime || null } : {}),
      // undefined = split nggak diubah (sesi non-Gym / nilai nggak valid)
      ...(subType !== undefined ? { sub_type: subType } : {}),
      ...(sessionTimeFromEndTime(startTime) ? { session_time: sessionTimeFromEndTime(startTime) } : {}),
    })
    .eq("phone", phone)
    .eq("id", id);
  if (error) throw error;

  if (dateChanged && existing.plan_id) await revertPlanIfOrphaned(phone, existing.plan_id);
}

export async function deleteSession(phone, id) {
  const { data: existing, error: fetchErr } = await supabase
    .from("grind_sessions")
    .select("plan_id")
    .eq("phone", phone)
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  const { error } = await supabase.from("grind_sessions").delete().eq("phone", phone).eq("id", id);
  if (error) throw error;

  if (existing?.plan_id) await revertPlanIfOrphaned(phone, existing.plan_id);
}

const MOVE_PLAN_TEMP_DATE = "9999-12-30";

// "Move to Today"/"Move to Tomorrow" buat plan yang PENDING/SKIPPED (lihat scheduleSessionRowHtml).
// targetKey generic - bisa hari ini (geser dari hari lain) atau besok (geser plan hari ini ke
// besok). Konflik cuma dicek terhadap plan di targetKey yang SESSION_TYPE-nya SAMA (grind_plans sekarang unique per
// phone+plan_date+session_type, bukan per phone+plan_date doang - lihat schema.sql), jadi mindahin
// mis. plan Tennis ke hari yang udah ada Gym itu nggak masalah, nggak perlu ditukar sama sekali.
// Kalau ternyata hari ini UDAH ada plan dengan session_type yang sama, baru ditukar tanggal (bukan
// ditimpa) lewat tanggal sementara dulu.
export async function movePlanToDate(phone, planId, targetKey) {
  const plan = await getPlanById(phone, planId);
  if (!plan) throw new Error("Plan not found.");
  if (!["PENDING", "SKIPPED"].includes(plan.status)) throw new Error("This plan has already been processed, can't move it.");
  if (plan.plan_date === targetKey) return;

  const targetPlan = await getPlanByDate(phone, targetKey, plan.session_type);
  if (targetPlan && !["REST", "PENDING"].includes(targetPlan.status)) {
    throw new Error("Target date's plan of this type has already been processed, can't swap.");
  }

  if (targetPlan) {
    let { error } = await supabase.from("grind_plans").update({ plan_date: MOVE_PLAN_TEMP_DATE }).eq("phone", phone).eq("id", plan.id);
    if (error) throw error;

    ({ error } = await supabase.from("grind_plans").update({ plan_date: plan.plan_date }).eq("phone", phone).eq("id", targetPlan.id));
    if (error) throw error;

    ({ error } = await supabase
      .from("grind_plans")
      .update({ plan_date: targetKey, status: "PENDING" })
      .eq("phone", phone)
      .eq("id", plan.id));
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("grind_plans")
      .update({ plan_date: targetKey, status: "PENDING" })
      .eq("phone", phone)
      .eq("id", plan.id);
    if (error) throw error;
  }
}

export async function addGymSets(sessionId, sets) {
  if (!sets.length) return;
  const rows = sets.map((s) => ({
    session_id: sessionId,
    exercise_name: s.exerciseName,
    set_order: s.setOrder,
    weight_kg: s.weightKg ?? null,
    reps: s.reps ?? null,
    set_type: s.setType || "working",
    rpe: s.rpe ?? null,
  }));
  const { error } = await supabase.from("grind_gym_sets").insert(rows);
  if (error) throw error;
}

// Ganti SEMUA set sebuah sesi GYM (dipakai Edit -> "Workout log" di history). Kepemilikan sesi
// dicek dulu lewat phone, karena grind_gym_sets sendiri nggak punya kolom phone.
export async function replaceGymSets(phone, sessionId, sets) {
  const { data: session, error: fetchErr } = await supabase
    .from("grind_sessions")
    .select("id")
    .eq("phone", phone)
    .eq("id", sessionId)
    .eq("type", "GYM")
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!session) throw new Error("Gym session not found.");

  const { error } = await supabase.from("grind_gym_sets").delete().eq("session_id", session.id);
  if (error) throw error;
  await addGymSets(session.id, sets);
}

// Semua nama gerakan yang pernah dipakai user - buat nyocokin nama hasil paste log secara
// case-insensitive ("seated row" -> "Seated Row" yang udah ada) biar PREVIOUS/PR tetap nyambung.
export async function getKnownExerciseNames(phone) {
  const sessions = await getAllGymSessionsWithSets(phone);
  const names = new Set();
  for (const s of sessions) for (const set of s.sets) names.add(set.exerciseName);
  return [...names];
}

// "20:30" -> "PM", "07:15" -> "AM", selain format HH:MM -> null.
export function sessionTimeFromEndTime(endTime) {
  const m = String(endTime || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) < 12 ? "AM" : "PM";
}

// "HH:MM" jam WIB sekarang.
export function nowTimeWib() {
  return getJakartaNow().toISOString().slice(11, 16);
}

// ---------- Personal Best / Personal Record (lihat personal-best.js) ----------
// Dua query terpisah di bawah ini NGGAK pakai batas tanggal/limit (beda dari getRecentSessions)
// soalnya rekor "sepanjang masa" harus mindai SELURUH riwayat, bukan cuma N sesi terakhir -
// urutannya WAJIB kronologis ascending (session_date lalu created_at) biar sessionBadges/setBreaks
// (penanda "sesi mana yang mecahin rekor SAAT itu") kehitung bener.

export async function getAllRunSessions(phone) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("id, session_date, distance_km, avg_pace, duration_min")
    .eq("phone", phone)
    .eq("type", "RUN")
    .order("session_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

// Heatmap konsistensi di /hub/grind - cuma tanggal + tipe (ringan), semua jenis sesi.
export async function getSessionDaysSince(phone, sinceKey) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("session_date, type")
    .eq("phone", phone)
    .gte("session_date", sinceKey);
  if (error) throw error;
  return data || [];
}

// Grind Leveling (leveling.js) - semua sesi semua jenis, kolom secukupnya buat ngitung XP.
// Urut kronologis (penting buat deteksi PR lari & streak mingguan).
export async function getAllSessionsForXp(phone) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("id, session_date, type, distance_km")
    .eq("phone", phone)
    .order("session_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getAllGymSessionsWithSets(phone) {
  const { data: sessions, error } = await supabase
    .from("grind_sessions")
    .select("id, session_date")
    .eq("phone", phone)
    .eq("type", "GYM")
    .order("session_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  if (!sessions.length) return [];

  const { data: sets, error: setsErr } = await supabase
    .from("grind_gym_sets")
    .select("session_id, exercise_name, set_order, weight_kg, reps, set_type")
    .in("session_id", sessions.map((s) => s.id));
  if (setsErr) throw setsErr;

  const setsBySession = {};
  for (const s of sets || []) {
    (setsBySession[s.session_id] = setsBySession[s.session_id] || []).push({
      exerciseName: s.exercise_name,
      setOrder: s.set_order,
      weightKg: s.weight_kg,
      reps: s.reps,
      setType: s.set_type || "working",
    });
  }
  return sessions.map((s) => ({ id: s.id, session_date: s.session_date, sets: setsBySession[s.id] || [] }));
}

// "Clone Last Split" - ambil gerakan dari sesi GYM terakhir dengan sub_type yang sama, biar form
// baru auto-keisi sebagai referensi/nilai awal (dipakai getGymTemplate, endpoint GET
// /hub/grind/gym-template).
export async function getLastGymSplit(phone, subType) {
  const { data: session, error } = await supabase
    .from("grind_sessions")
    .select("id")
    .eq("phone", phone)
    .eq("type", "GYM")
    .eq("sub_type", subType)
    .order("session_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!session) return [];

  const { data: sets, error: setsErr } = await supabase
    .from("grind_gym_sets")
    .select("exercise_name, set_order, weight_kg, reps")
    .eq("session_id", session.id)
    .order("set_order", { ascending: true });
  if (setsErr) throw setsErr;
  return sets || [];
}

// Starter preset per split kalau user belum pernah nge-log split itu sama sekali - sumber datanya
// program 4-Day Hybrid Split (lihat gym-program.js), bukan di sini lagi biar nggak dobel sama
// jadwal mingguan default /hub/grind yang butuh data program yang sama persis.
function presetGymTemplate(split) {
  return presetExercisesForSplit(split);
}

// Smart pre-fill form Gym (lihat GET /hub/grind/gym-template) - prioritas 1: gerakan/set/beban/
// reps dari sesi GYM terakhir dengan split yang sama, dikelompokkan per gerakan (set_order di DB
// cuma urutan baris mentah pas disubmit, bukan per-gerakan - makanya dikelompokkan ulang di sini
// berdasarkan exercise_name, bukan diasumsikan udah berurutan rapi per gerakan). lastSummary
// diambil dari set TERBERAT gerakan itu (acuan "udah pernah angkat segini", bukan rata-rata).
// Prioritas 2 (belum pernah nge-log split ini sama sekali): starter preset generik.
export async function getGymTemplate(phone, split) {
  const lastSets = await getLastGymSplit(phone, split);
  if (!lastSets.length) {
    return { source: "preset", exercises: presetGymTemplate(split) };
  }

  const order = [];
  const byExercise = new Map();
  for (const s of lastSets) {
    if (!byExercise.has(s.exercise_name)) {
      byExercise.set(s.exercise_name, []);
      order.push(s.exercise_name);
    }
    byExercise.get(s.exercise_name).push({ setOrder: s.set_order, weightKg: s.weight_kg, reps: s.reps });
  }

  const exercises = order.map((exerciseName) => {
    const sets = byExercise.get(exerciseName);
    const heaviest = sets.reduce((max, s) => ((Number(s.weightKg) || 0) > (Number(max.weightKg) || 0) ? s : max), sets[0]);
    const lastSummary = heaviest.weightKg != null ? `Last: ${heaviest.weightKg}kg × ${heaviest.reps ?? "-"}` : null;
    return { exerciseName, lastSummary, restSec: restSecForExerciseName(exerciseName) || 90, sets };
  });

  return { source: "history", exercises };
}

// History log (30 terakhir) dengan gym sets ikut nempel per sesi GYM, buat tampilan detail
// expandable di /hub/grind.
export async function getRecentSessions(phone, limit = 30) {
  const { data, error } = await supabase
    .from("grind_sessions")
    .select("*")
    .eq("phone", phone)
    .order("session_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const sessions = data || [];

  const gymIds = sessions.filter((s) => s.type === "GYM").map((s) => s.id);
  if (!gymIds.length) return sessions.map((s) => ({ ...s, gymSets: [] }));

  const { data: sets, error: setsErr } = await supabase
    .from("grind_gym_sets")
    .select("*")
    .in("session_id", gymIds)
    // urutan insert (id) = urutan gerakan aslinya; set_order cuma nomor set per gerakan, kalau
    // di-sort pakai itu semua "Set 1" dari tiap gerakan jadi ngumpul di depan
    .order("id", { ascending: true });
  if (setsErr) throw setsErr;

  const setsBySession = {};
  for (const s of sets || []) {
    (setsBySession[s.session_id] ||= []).push(s);
  }
  return sessions.map((s) => ({ ...s, gymSets: setsBySession[s.id] || [] }));
}

// Sport Summary (bulan ini): Run (total km, rata-rata pace/HR), Badminton (sesi & jam), Gym
// (sesi & beban tertinggi per gerakan).
export async function getMonthSummary(phone, startKey, endKey) {
  const sessions = await getSessionsInRange(phone, startKey, endKey);

  const runs = sessions.filter((s) => s.type === "RUN");
  const totalKm = runs.reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);
  const paceSecs = runs.map((s) => paceToSeconds(s.avg_pace)).filter((v) => v != null);
  const avgPaceSec = paceSecs.length ? paceSecs.reduce((a, b) => a + b, 0) / paceSecs.length : null;
  const hrVals = runs.map((s) => s.avg_hr).filter((v) => v != null);
  const avgHr = hrVals.length ? Math.round(hrVals.reduce((a, b) => a + b, 0) / hrVals.length) : null;

  const badmintons = sessions.filter((s) => s.type === "BADMINTON");
  const badmintonMinutes = badmintons.reduce((sum, s) => sum + (Number(s.duration_min) || 0), 0);

  const tennisSessions = sessions.filter((s) => s.type === "TENNIS");
  const tennisMinutes = tennisSessions.reduce((sum, s) => sum + (Number(s.duration_min) || 0), 0);

  const swims = sessions.filter((s) => s.type === "SWIM");
  const swimKm = swims.reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);

  const gyms = sessions.filter((s) => s.type === "GYM");
  let topLifts = [];
  if (gyms.length) {
    const { data: sets, error } = await supabase
      .from("grind_gym_sets")
      .select("exercise_name, weight_kg, session_id")
      .in("session_id", gyms.map((s) => s.id));
    if (error) throw error;
    const maxBy = {};
    for (const s of sets || []) {
      const w = Number(s.weight_kg) || 0;
      if (!maxBy[s.exercise_name] || w > maxBy[s.exercise_name]) maxBy[s.exercise_name] = w;
    }
    topLifts = Object.entries(maxBy)
      .map(([exerciseName, maxWeight]) => ({ exerciseName, maxWeight }))
      .sort((a, b) => b.maxWeight - a.maxWeight)
      .slice(0, 5);
  }

  return {
    run: { totalKm, avgPace: avgPaceSec != null ? secondsToPace(avgPaceSec) : null, avgHr, count: runs.length },
    badminton: { count: badmintons.length, totalHours: Math.round((badmintonMinutes / 60) * 10) / 10 },
    tennis: { count: tennisSessions.length, totalHours: Math.round((tennisMinutes / 60) * 10) / 10 },
    swim: { totalKm: swimKm, count: swims.length },
    gym: { count: gyms.length, topLifts },
  };
}

function planSessionTypeToType(sessionType) {
  if (sessionType === "BADMINTON") return "BADMINTON";
  if (sessionType === "GYM") return "GYM";
  if (sessionType === "REST") return "REST";
  if (sessionType === "SWIM") return "SWIM";
  if (sessionType === "TENNIS") return "TENNIS";
  return "RUN";
}

const PLAN_TYPE_TO_SUBTYPE = { EASY: "Easy", QUALITY: "Tempo", "LONG RUN": "Long Run", "RACE DAY": "Race" };

// Bulk import TSV (paste dari Google Sheets/Excel) - upsert tiap baris ke grind_plans
// berdasarkan (phone, plan_date, session_type) - HARUS sama persis dengan unique constraint
// grind_plans di schema.sql (dulu (phone, plan_date), diganti waktu 1 tanggal boleh >1 plan). Baris berstatus "Selesai" dengan data aktual (atau sesi
// badminton yang selesai) otomatis bikin historical record di grind_sessions juga, source
// ditandai 'IMPORT' biar re-import nggak bikin duplikat (dicek per plan, bukan per tanggal -
// lihat source check di bawah).
//
// Safe re-import: kalau plan itu di database udah berstatus DONE (misal sebelumnya diselesain
// manual lewat web), status dari TSV TIDAK boleh menimpa balik ke PENDING/SKIPPED - sheet
// training plan sering di-paste ulang sebelum kolom "Status"-nya diupdate manual, jadi re-import
// nggak boleh "mengundo" progress yang udah tercatat.
const SHEET_SESSION_TYPES = ["EASY", "QUALITY", "LONG RUN", "RACE DAY", "REST"];

export async function importTrainingPlan(phone, tsvText) {
  const rows = parseTrainingPlanTsv(tsvText);
  if (!rows.length) return { imported: 0, sessionsCreated: 0 };

  const dates = rows.map((r) => r.planDate).sort();
  const existingPlans = await getPlanRange(phone, dates[0], dates[dates.length - 1]);
  const planKey = (date, type) => `${date}|${type}`;
  const existingStatusByKey = new Map(existingPlans.map((p) => [planKey(p.plan_date, p.session_type), p.status]));

  let imported = 0;
  let sessionsCreated = 0;

  for (const row of rows) {
    const finalStatus = existingStatusByKey.get(planKey(row.planDate, row.sessionType)) === "DONE" ? "DONE" : row.status;

    // Sheet = 1 baris per tanggal. Kalau jenis sesi tanggal itu diganti di sheet (mis. EASY -> REST),
    // plan lama hasil import yang masih PENDING dibuang biar nggak numpuk 2 plan. Cuma jenis-jenis
    // dari sheet lari - plan tambahan manual (Gym/Tennis/Badminton/Swim) nggak disentuh.
    const staleIds = existingPlans
      .filter(
        (p) =>
          p.plan_date === row.planDate &&
          p.session_type !== row.sessionType &&
          p.status === "PENDING" &&
          SHEET_SESSION_TYPES.includes(p.session_type) &&
          SHEET_SESSION_TYPES.includes(row.sessionType)
      )
      .map((p) => p.id);
    if (staleIds.length) {
      const { error: delErr } = await supabase.from("grind_plans").delete().eq("phone", phone).in("id", staleIds);
      if (delErr) throw delErr;
    }

    const { data: plan, error } = await supabase
      .from("grind_plans")
      .upsert(
        {
          phone,
          plan_date: row.planDate,
          week_num: row.weekNum,
          phase: row.phase,
          session_type: row.sessionType,
          race_name: row.raceName,
          target_distance_km: row.targetDistanceKm,
          target_pace: row.targetPace,
          target_hr: row.targetHr,
          instructions: row.instructions,
          status: finalStatus,
        },
        { onConflict: "phone,plan_date,session_type" }
      )
      .select("id")
      .single();
    if (error) throw error;
    imported++;

    const isCompletedBadminton = row.sessionType === "BADMINTON" && row.status === "DONE";
    const hasActual = row.actualDistanceKm != null || row.actualPace != null;
    if (row.status !== "DONE" || !(hasActual || isCompletedBadminton)) continue;

    const { data: existing, error: existErr } = await supabase
      .from("grind_sessions")
      .select("id")
      .eq("plan_id", plan.id)
      .eq("source", "IMPORT")
      .limit(1)
      .maybeSingle();
    if (existErr) throw existErr;
    if (existing) continue;

    const { error: insErr } = await supabase.from("grind_sessions").insert({
      phone,
      plan_id: plan.id,
      session_date: row.planDate,
      session_time: detectSessionTimeFromInstructions(row.instructions),
      type: planSessionTypeToType(row.sessionType),
      sub_type: PLAN_TYPE_TO_SUBTYPE[row.sessionType] || null,
      distance_km: row.actualDistanceKm,
      avg_pace: row.actualPace,
      notes: row.instructions,
      source: "IMPORT",
    });
    if (insErr) throw insErr;
    sessionsCreated++;
  }

  return { imported, sessionsCreated };
}
