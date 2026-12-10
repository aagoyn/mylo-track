// "Mylo says" - satu kalimat santai di header /hub yang dirangkai dari data hari itu (Spending,
// Grind, Mood, Journal). Sengaja deterministik & tanpa AI: tiap kandidat punya prioritas, diambil
// grup prioritas tertinggi, terus dipilih pakai seed tanggal+jam biar nggak gonta-ganti tiap
// refresh tapi tetap terasa "hidup" sepanjang hari. Vault sengaja nggak dipakai.

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function rupiahShort(n) {
  const v = Math.round(Number(n) || 0);
  if (v >= 1000000) return `Rp${(v / 1000000).toFixed(1).replace(/\.0$/, "").replace(".", ",")}jt`;
  if (v >= 1000) return `Rp${Math.round(v / 1000)}k`;
  return `Rp${v}`;
}

function hhmmToMinutes(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}

function planLabel(plan) {
  if (plan.title) return plan.title.replace(/\s+—\s+/, " ");
  if (plan.session_type === "GYM" && plan.sub_type) return `Gym ${plan.sub_type}`;
  const t = String(plan.session_type || "").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function daysBetweenKeys(fromKey, toKey) {
  return Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86400000);
}

// ctx: { now (Date sudah di-shift WIB), todayKey, spendingToday {total,count,safeToSpendPerDay},
// weeklyBudget, spentThisWeek, grindToday {todayPlan,todaySessions,upcomingRace}, weekSessions,
// weekKm, moodToday, journalToday }
export function buildMyloSays(ctx) {
  const { now, todayKey, spendingToday, weeklyBudget, spentThisWeek, grindToday, weekSessions = [], weekKm = 0, moodToday, journalToday } = ctx;
  const hour = now.getUTCHours();
  const nowMin = hour * 60 + now.getUTCMinutes();
  const dayIndex = now.getUTCDay() || 7; // Senin=1 ... Minggu=7
  const out = [];
  const add = (priority, text) => out.push({ priority, text });

  // ---- Spending ----
  let spendGood = false;
  let spendBad = false;
  if (spendingToday) {
    const { total, count, safeToSpendPerDay: safe } = spendingToday;
    if (safe != null && safe > 0 && total > safe) {
      spendBad = true;
      add(60, `Hari ini udah ${rupiahShort(total)}, lewat jatah harian ${rupiahShort(safe)}. Rem dikit ya 🫣`);
    } else if (safe != null && safe > 0 && hour >= 17 && total <= safe * 0.5) {
      spendGood = true;
      add(40, `Baru ${rupiahShort(total)} hari ini, jauh di bawah jatah. Dompet tenang 😌`);
    }
    if (count === 0 && hour >= 20) {
      add(35, "Belum ada pengeluaran yang dicatat hari ini. Beneran nggak jajan, atau lupa nyatet? 👀");
    }
  }
  if (weeklyBudget > 0 && spentThisWeek != null) {
    const pace = (weeklyBudget * dayIndex) / 7;
    if (spentThisWeek > weeklyBudget) {
      spendBad = true;
      add(55, `Budget minggu ini udah jebol ${rupiahShort(spentThisWeek - weeklyBudget)}. Minggu depan kita balas dendam 💸`);
    } else if (!spendBad && dayIndex >= 3 && spentThisWeek <= pace * 0.85) {
      // !spendBad: hari ini udah lewat jatah harian -> jangan dipuji "rapi" walau mingguannya aman
      spendGood = true;
      add(30, "Spending minggu ini lagi rapi banget 👏");
    }
  }

  // ---- Grind ----
  const todaySessions = grindToday?.todaySessions || [];
  const plan = grindToday?.todayPlan || null;
  let grindDone = todaySessions.length > 0;
  let grindPending = false;

  const race = grindToday?.upcomingRace;
  if (race) {
    const d = daysBetweenKeys(todayKey, race.plan_date);
    if (d === 0) add(100, "HARI INI RACE DAY! Gas pol, nikmatin tiap km-nya 🏁");
    else if (d > 0 && d <= 7) add(70, `${d} hari lagi race. Tidur cukup, jangan aneh-aneh dulu ya 🏃`);
  }

  if (grindDone) {
    const km = todaySessions.filter((s) => s.type === "RUN").reduce((sum, s) => sum + (Number(s.distance_km) || 0), 0);
    add(45, km > 0 ? `${km.toFixed(1)} km hari ini udah masuk. Kaki aman? 🦵` : "Latihan hari ini udah beres 💪 Sisanya santai.");
  } else if (plan && plan.status === "PENDING" && plan.session_type !== "REST") {
    grindPending = true;
    const label = planLabel(plan);
    const start = hhmmToMinutes(plan.start_time);
    const end = hhmmToMinutes(plan.end_time);
    if (start != null && nowMin < start) {
      add(42, `Nanti jam ${plan.start_time.slice(0, 5)} ada ${label}. Siapin baju dari sekarang 🎒`);
    } else if (end != null && nowMin > end) {
      add(48, `${label} hari ini kelewat nih. Masih sempet nyusul, atau geser ke besok? 🤔`);
    } else {
      add(44, `${label} nunggu kamu hari ini 💪`);
    }
  } else if (plan && plan.session_type === "REST") {
    add(25, "Rest day. Otot tumbuh pas istirahat, jadi rebahan itu produktif 😌");
  }

  if (!grindDone) {
    const dates = weekSessions.map((s) => s.session_date).filter((d) => d < todayKey).sort();
    const last = dates[dates.length - 1];
    if (last) {
      const gap = daysBetweenKeys(last, todayKey);
      if (gap >= 3) add(50, `Udah ${gap} hari nggak latihan. Yuk gerak dikit hari ini 👟`);
    } else if (dayIndex >= 4) {
      add(50, "Minggu ini belum ada sesi latihan sama sekali. Mulai dari yang ringan aja 👟");
    }
  }
  if (weekKm >= 15) add(28, `Udah ${weekKm.toFixed(1)} km minggu ini. Konsisten banget 🔥`);

  // ---- Kombinasi (paling "Mylo") ----
  if (grindDone && spendGood) add(80, "Udah latihan DAN spending aman. Hari yang rapi banget 👏");
  if (grindDone && spendBad) add(65, "Latihan beres, tapi dompet lagi kebobolan. Satu-satu ya 😅");
  if (!grindDone && grindPending && spendGood) add(62, "Belum latihan, tapi spending lagi rapi banget. Tinggal satu lagi biar sempurna 😉");

  // ---- Mood & Journal ----
  if (!moodToday && hour >= 19) add(20, "Mood hari ini belum diisi. Gimana rasanya hari ini? 🙂");
  if (!journalToday && hour >= 21) add(18, "Tulis journal bentar sebelum tidur? Dua kalimat juga cukup ✍️");

  // ---- Fallback ----
  if (!out.length) {
    if (hour < 11) add(1, "Pagi! Satu langkah kecil dulu hari ini ☀️");
    else if (hour < 15) add(1, "Jangan lupa makan siang & minum air ya 🥤");
    else if (hour < 19) add(1, "Sore-sore gini enaknya jalan sebentar 🌇");
    else add(1, "Hari udah mau selesai. Apapun hasilnya, kamu udah hadir 🌙");
  }

  const top = Math.max(...out.map((c) => c.priority));
  const pool = out.filter((c) => c.priority === top);
  return pool[hashString(`${todayKey}-${hour}`) % pool.length].text;
}
