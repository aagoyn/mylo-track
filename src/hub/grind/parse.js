// Parser murni (nggak nyentuh DB) buat import "Paste Training Plan" dari Google Sheets/Excel -
// konsumsinya ada di importTrainingPlan() (grind/supabase.js). Lihat juga spending/parse.js +
// spending/categorize.js buat pola split serupa (pure parsing vs DB orchestration).

const MONTHS_ID = {
  jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, jun: 5, jul: 6,
  agu: 7, ags: 7, sep: 8, okt: 9, nov: 10, des: 11,
};

// "9 Nov 2026" / "1 Des 2026" -> "2026-11-09". null kalau nggak cocok (dipakai buat skip
// baris header pas import, lihat parseTrainingPlanTsv).
export function parseIndoDate(raw) {
  const str = String(raw || "").trim();
  const m = str.match(/^(\d{1,2})\s+([a-zA-Z]+)\.?\s+(\d{4})$/);
  if (!m) return null;
  const month = MONTHS_ID[m[2].toLowerCase().slice(0, 3)];
  if (month === undefined) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${String(parseInt(m[1], 10)).padStart(2, "0")}`;
}

// "3,5" -> 3.5, "5.07km" -> 5.07. null kalau kosong/nggak ada angka sama sekali.
export function cleanNumber(raw) {
  if (raw == null) return null;
  const str = String(raw).trim().replace(",", ".");
  if (!str) return null;
  const match = str.match(/-?\d+(\.\d+)?/);
  return match ? parseFloat(match[0]) : null;
}

// "9'57\"" -> "09:57", "8:46" -> "08:46". String lain (mis. range target pace
// "8:30-9:15/km") dibalikin apa adanya - itu free text, bukan avg_pace aktual.
export function cleanPace(raw) {
  const str = String(raw || "").trim();
  if (!str) return null;
  let m = str.match(/^(\d{1,2}):(\d{2})$/);
  if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
  m = str.match(/(\d{1,2})['’]\s*(\d{1,2})/);
  if (m) return `${m[1].padStart(2, "0")}:${m[2].padStart(2, "0")}`;
  return str;
}

export function paceToSeconds(pace) {
  const m = String(pace || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

export function secondsToPace(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = Math.round(totalSec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const SESSION_TYPE_MAP = {
  easy: "EASY", "easy run": "EASY",
  quality: "QUALITY", tempo: "QUALITY", interval: "QUALITY", intervals: "QUALITY",
  "long run": "LONG RUN", longrun: "LONG RUN",
  badminton: "BADMINTON",
  gym: "GYM",
  rest: "REST",
  "race day": "RACE DAY", race: "RACE DAY", raceday: "RACE DAY",
  swim: "SWIM", renang: "SWIM",
  tennis: "TENNIS", tenis: "TENNIS",
};

export function normalizeSessionType(raw) {
  const key = String(raw || "").trim().toLowerCase();
  return SESSION_TYPE_MAP[key] || String(raw || "").trim().toUpperCase() || "REST";
}

const STATUS_MAP = { selesai: "DONE", dilewati: "SKIPPED", belum: "PENDING", rest: "PENDING" };

export function mapImportStatus(raw) {
  return STATUS_MAP[String(raw || "").trim().toLowerCase()] || "PENDING";
}

// Tebak AM/PM sesi historis dari kolom Deskripsi/Instruksi pas bulk import (kolom TSV nggak
// punya kolom jam sendiri) - "malam"/"after office" nunjukin latihan sore/malam (PM), selain itu
// ("pagi", "Long Run", atau nggak disebutkan sama sekali) dianggap AM.
export function detectSessionTimeFromInstructions(instructions) {
  const text = String(instructions || "").toLowerCase();
  if (text.includes("malam") || text.includes("after office")) return "PM";
  return "AM";
}

// Kolom (tab-separated, sesuai urutan yang di-paste user dari Google Sheets/Excel):
// Tanggal | Hari | Minggu Ke- | Fase | Jenis Sesi | Jarak Target (km) | Target Pace |
// Target HR | Deskripsi/Instruksi | Status | Jarak Aktual (km) | Avg Pace Aktual
//
// Baris yang kolom pertamanya bukan tanggal valid (mis. header) otomatis di-skip.
export function parseTrainingPlanTsv(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows = [];
  for (const line of lines) {
    const cols = line.split("\t");
    const planDate = parseIndoDate(cols[0]);
    if (!planDate) continue;

    const sessionType = normalizeSessionType(cols[4]);
    const instructions = (cols[8] || "").trim() || null;

    rows.push({
      planDate,
      weekNum: cols[2] ? parseInt(cols[2], 10) || null : null,
      phase: (cols[3] || "").trim() || null,
      sessionType,
      raceName: sessionType === "RACE DAY" ? instructions : null,
      targetDistanceKm: cleanNumber(cols[5]),
      targetPace: (cols[6] || "").trim() || null,
      targetHr: (cols[7] || "").trim() || null,
      instructions,
      status: mapImportStatus(cols[9]),
      actualDistanceKm: cleanNumber(cols[10]),
      actualPace: cleanPace(cols[11]),
    });
  }
  return rows;
}

// ---------- Paste log Gym (teks bebas) <-> sets ----------
// Format yang diterima (satu gerakan per blok, nama gerakan di baris sendiri, diikuti baris Set):
//   Full Squat
//   Set 1: 25 kg x 10 [Warm-up]
//   Set 2: 45 kg x 8 @ RPE 8
//   Lever Narrow Grip Seated Row
//   Set 1: 10 reps
//   Front Plank
//   Set 1: 45s
// Gerakan berbasis durasi (45s) disimpan di kolom reps sebagai detik - sama kayak mode SEC di
// gym-page.js. Tag opsional: [Warm-up] / [Failure] / [Working]. Nama gerakan yang diketik huruf
// kecil semua di-Title Case; router.js juga nyocokin case-insensitive ke nama yang udah pernah
// dipakai biar PREVIOUS/PR tetap nyambung.

const SET_LINE_RE = /^set\s*(\d+)\s*[:.)\-]?\s*(.*)$/i;

function parseSetType(tag) {
  const t = String(tag || "").toLowerCase().replace(/[^a-z]/g, "");
  if (t.startsWith("warm") || t === "wu") return "warmup";
  if (t.startsWith("fail")) return "failure";
  return "working";
}

function parseSetBody(body) {
  let rest = body;
  let setType = "working";
  const tagMatch = rest.match(/\[([^\]]+)\]/);
  if (tagMatch) {
    setType = parseSetType(tagMatch[1]);
    rest = rest.replace(tagMatch[0], " ");
  }

  let rpe = null;
  const rpeMatch = rest.match(/@?\s*rpe\s*(\d+(?:[.,]\d+)?)/i);
  if (rpeMatch) {
    rpe = parseFloat(rpeMatch[1].replace(",", "."));
    rest = rest.replace(rpeMatch[0], " ");
  }
  rest = rest.trim();

  let m = rest.match(/^(\d+(?:[.,]\d+)?)\s*kg\s*[x×*]\s*(\d+)\s*(?:reps?)?$/i);
  if (m) return { weightKg: parseFloat(m[1].replace(",", ".")), reps: parseInt(m[2], 10), setType, rpe };

  m = rest.match(/^(\d+)\s*(?:reps?|x)?$/i);
  if (m) return { weightKg: null, reps: parseInt(m[1], 10), setType, rpe };

  m = rest.match(/^(\d+)\s*(?:s|sec|secs|second|seconds|detik)$/i);
  if (m) return { weightKg: null, reps: parseInt(m[1], 10), setType, rpe };

  return null;
}

function tidyExerciseName(raw) {
  const name = raw.trim().replace(/[:\-–]+$/, "").trim();
  if (name && name === name.toLowerCase()) {
    return name.replace(/\b([a-z])/g, (c) => c.toUpperCase());
  }
  return name;
}

// Return { sets: [{exerciseName, setOrder, weightKg, reps, setType, rpe}], errors: [baris] }.
// errors != [] artinya ada baris yang nggak kebaca - router nolak simpan biar nggak ada set yang
// diam-diam hilang.
export function parseGymLogText(text) {
  const sets = [];
  const errors = [];
  let currentExercise = null;
  let autoOrder = 0;

  for (const rawLine of String(text || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const setMatch = line.match(SET_LINE_RE);
    if (setMatch) {
      if (!currentExercise) {
        errors.push(line);
        continue;
      }
      const parsed = parseSetBody(setMatch[2]);
      if (!parsed) {
        errors.push(line);
        continue;
      }
      autoOrder += 1;
      sets.push({
        exerciseName: currentExercise,
        setOrder: parseInt(setMatch[1], 10) || autoOrder,
        ...parsed,
      });
      continue;
    }

    currentExercise = tidyExerciseName(line);
    autoOrder = 0;
  }

  return { sets, errors };
}

function isTimedExerciseName(name) {
  return /plank/i.test(name || "");
}

const SET_TYPE_TAG = { warmup: " [Warm-up]", failure: " [Failure]" };

// Kebalikan parseGymLogText - dipakai buat prefill textarea Edit di history biar bisa diedit &
// disimpan ulang dengan format yang sama.
export function formatGymLogText(gymSets) {
  const order = [];
  const byExercise = new Map();
  for (const s of gymSets || []) {
    const name = s.exercise_name ?? s.exerciseName;
    if (!byExercise.has(name)) {
      byExercise.set(name, []);
      order.push(name);
    }
    byExercise.get(name).push(s);
  }

  return order
    .map((name) => {
      const lines = byExercise
        .get(name)
        .sort((a, b) => (a.set_order ?? a.setOrder) - (b.set_order ?? b.setOrder))
        .map((s) => {
          const weight = s.weight_kg ?? s.weightKg;
          const reps = s.reps;
          let body;
          if (weight != null) body = `${Number(weight)} kg x ${reps ?? 0}`;
          else if (isTimedExerciseName(name)) body = `${reps ?? 0}s`;
          else body = `${reps ?? 0} reps`;
          const tag = SET_TYPE_TAG[s.set_type ?? s.setType] || "";
          const rpe = s.rpe != null ? ` @ RPE ${Number(s.rpe)}` : "";
          return `Set ${s.set_order ?? s.setOrder}: ${body}${rpe}${tag}`;
        });
      return [name, ...lines].join("\n");
    })
    .join("\n\n");
}

// ---------- Durasi sesi (kolom duration_min, numeric menit pecahan) ----------
// Input yang diterima: "52" (menit), "51:55" / "51.55" (menit:detik - format jam olahraga),
// "1:05:30" (jam:menit:detik), "52.5" (menit desimal, kalau angka di belakang titik bukan 2 digit).
// Return menit (bisa pecahan), null kalau kosong, NaN kalau formatnya nggak kebaca.
export function parseDurationMin(raw) {
  const str = String(raw ?? "").trim().replace(",", ".");
  if (!str) return null;

  let m = str.match(/^(\d+):(\d{1,2}):(\d{1,2})$/);
  if (m) {
    if (+m[2] >= 60 || +m[3] >= 60) return NaN;
    return +m[1] * 60 + +m[2] + +m[3] / 60;
  }
  m = str.match(/^(\d+)[:.](\d{2})$/);
  if (m) {
    if (+m[2] >= 60) return NaN;
    return +m[1] + +m[2] / 60;
  }
  m = str.match(/^(\d+)(?::(\d))?$/);
  if (m) return +m[1] + (m[2] ? +m[2] / 60 : 0);
  m = str.match(/^\d+(\.\d+)?$/);
  if (m) return parseFloat(str);
  return NaN;
}

// 52 -> "52min", 51.9167 -> "51:55", 95.5 -> "1:35:30"
export function formatDurationMin(min) {
  const n = Number(min);
  if (!n) return "";
  const totalSec = Math.round(n * 60);
  const h = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  if (!ss) return h ? `${h}:${String(mm).padStart(2, "0")}:00` : `${mm}min`;
  return h ? `${h}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`;
}

// Nilai buat prefill input Edit: 52 -> "52", 51.9167 -> "51:55"
export function durationInputValue(min) {
  const n = Number(min);
  if (!n) return "";
  const totalSec = Math.round(n * 60);
  if (totalSec % 60 === 0) return String(totalSec / 60);
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
}
