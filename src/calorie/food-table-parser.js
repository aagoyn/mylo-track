// Parser tabel makanan hasil copy-paste (mis. dari ChatGPT/Gemini), contoh:
//
//   Makanan    Kalori    Protein
//   Nasi putih 135 g    176 kcal    3,6 g
//   MamaSuka rumput laut    25 kcal    —
//   Total    449 kcal    40,8 g
//
// Deterministik, tanpa AI: angkanya disimpan PERSIS kayak di tabel. Return objek "analysis"
// (bentuknya sama kayak hasil analyzeFoodText) atau null kalau teksnya bukan tabel - caller
// fallback ke AI.

const MACRO_KEYWORDS = [
  ["protein", /protein|prot\b/i],
  ["carbs", /karbo|carb/i],
  ["fat", /lemak|fat\b|fats\b/i],
  ["sugar", /gula|sugar/i],
];
const CAL_HEADER = /kalori|kcal|calorie|energi|energy/i;
const TOTAL_ROW = /^\s*(total|jumlah|subtotal)\b/i;

function toNum(raw) {
  if (raw == null) return null;
  const m = /(\d+(?:[.,]\d+)?)/.exec(String(raw));
  return m ? parseFloat(m[1].replace(",", ".")) : null;
}

const round1 = (n) => Math.round(n * 10) / 10;

// urutan kolom makro dari baris header (posisi kata kunci di baris), mis. "Makanan Kalori Protein"
// -> ["protein"]. Tanpa header -> default protein, carbs, fat, sugar.
function macroOrderFromHeader(line) {
  return MACRO_KEYWORDS.map(([key, re]) => {
    const m = re.exec(line);
    return m ? { key, idx: m.index } : null;
  })
    .filter(Boolean)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.key);
}

// pisahin "Nasi putih 135 g" -> { name: "Nasi putih", weight_g: 135 }
function splitNameWeight(rawName) {
  const name = rawName.replace(/[\s:|–—-]+$/, "").trim();
  const m = /^(.*?)\s*(\d+(?:[.,]\d+)?)\s*(g|gr|gram)\.?$/i.exec(name);
  if (m && m[1].trim()) return { name: m[1].trim(), weight_g: toNum(m[2]) };
  return { name, weight_g: null };
}

function parseRow(line, macroOrder) {
  // Format utama: ada "<angka> kcal" -> nama = teks sebelumnya, makro = token setelahnya
  const kcal = /(\d+(?:[.,]\d+)?)\s*(kcal|kkal|cal)\b/i.exec(line);
  let namePart, calories, rest;
  if (kcal) {
    namePart = line.slice(0, kcal.index);
    calories = toNum(kcal[1]);
    rest = line.slice(kcal.index + kcal[0].length);
  } else {
    // tanpa satuan: wajib kepisah tab / 2+ spasi, kolom ke-2 = kalori
    const cells = line.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean);
    if (cells.length < 2 || toNum(cells[1]) == null || /[a-z]/i.test(cells[1].replace(/kcal|kkal/i, ""))) return null;
    namePart = cells[0];
    calories = toNum(cells[1]);
    rest = cells.slice(2).join("\t");
  }
  if (calories == null || !namePart.trim()) return null;

  // token makro berurutan: angka (opsional "g") atau strip/em-dash = kosong
  const tokens = [];
  const re = /(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram)?\b|[—–]|(?<=^|\s)-(?=\s|$)/gi;
  let m;
  while ((m = re.exec(rest))) tokens.push(m[1] != null ? toNum(m[1]) : null);

  const macros = { protein: 0, carbs: 0, fat: 0, sugar: 0 };
  macroOrder.forEach((key, i) => {
    if (tokens[i] != null) macros[key] = round1(tokens[i]);
  });

  const { name, weight_g } = splitNameWeight(namePart);
  return {
    name,
    weight_g,
    calories: Math.round(calories),
    protein_g: macros.protein,
    carbs_g: macros.carbs,
    fat_g: macros.fat,
    sugar_g: macros.sugar,
  };
}

export function parseFoodTable(text, { minLines = 1 } = {}) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[|*•-]\s+/, "").replace(/\|/g, "\t").trim())
    .filter((l) => l && !/^[-:\s\t]+$/.test(l)); // buang baris pemisah markdown (|---|)

  if (lines.length < minLines) return null;

  let macroOrder = ["protein", "carbs", "fat", "sugar"];
  const items = [];
  for (const line of lines) {
    if (!/\d/.test(line) && CAL_HEADER.test(line)) {
      macroOrder = macroOrderFromHeader(line);
      continue;
    }
    if (TOTAL_ROW.test(line)) continue;
    const item = parseRow(line, macroOrder);
    if (!item) return null; // ada baris yang nggak kebaca -> anggap bukan tabel, serahin ke AI
    items.push(item);
  }
  if (!items.length) return null;

  const sum = (k) => round1(items.reduce((s, it) => s + (it[k] || 0), 0));
  const names = items.map((it) => it.name);
  return {
    food_name: names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} +${names.length - 3}`,
    items,
    notes: "Pasted table",
    calories: items.reduce((s, it) => s + it.calories, 0),
    protein_g: sum("protein_g"),
    carbs_g: sum("carbs_g"),
    fat_g: sum("fat_g"),
    sugar_g: sum("sugar_g"),
  };
}
