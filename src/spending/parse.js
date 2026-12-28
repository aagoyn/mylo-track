import { detectCategory } from "./categorize.js";

const CASH_WORDS = ["cash", "tunai"];

const GOPAY_WORDS = ["gopay", "gp"];

function findAccountByName(name, accounts) {
  const target = name.trim().toLowerCase();
  const names = CASH_WORDS.includes(target) ? CASH_WORDS : [target];
  const account = accounts.find((a) => names.includes(a.name.trim().toLowerCase()));
  if (!account && CASH_WORDS.includes(target)) throw new Error('Tambahkan rekening "Cash" dulu di Vault > Accounts.');
  return account || null;
}

// "to cash" / "ke bca" -> rekening tujuannya (Vault > Accounts), null kalau bukan pindah uang.
function findTransferTarget(description, accounts) {
  const match = description.trim().match(/^(?:to|ke)\s+(.+)$/i);
  if (!match) return null;
  if (accounts.length && GOPAY_WORDS.includes(match[1].trim().toLowerCase())) {
    throw new Error("Isi GoPay lewat Top up, bukan di sini.");
  }
  return findAccountByName(match[1], accounts);
}

// Kata terakhir = cara bayar: "parkir wfo cash", "parkir wfo gp", "makan pakai bca".
// payFrom: id rekening, null = GoPay (saldo Spending). Return null kalau nggak ada cara bayarnya.
function splitPayment(text, accounts) {
  if (!accounts.length) return null;
  const lower = text.toLowerCase();
  const words = [...GOPAY_WORDS, ...CASH_WORDS, ...accounts.map((a) => a.name.trim().toLowerCase())];
  const word = words.filter((w) => w && lower.endsWith(` ${w}`)).sort((a, b) => b.length - a.length)[0];
  if (!word) return null;
  const rest = text.slice(0, -word.length).trim().replace(/\s+(?:pakai|pake|via)$/i, "");
  return { rest, payFrom: GOPAY_WORDS.includes(word) ? null : findAccountByName(word, accounts).id };
}

// "25k kopi" / "kopi 25k" -> { amountStr, descStr }
function splitAmount(seg) {
  let match = seg.match(/^([0-9.,kK]+)\s+(.+)$/);
  if (match) return { amountStr: match[1], descStr: match[2] };
  match = seg.match(/^(.+?)\s+([0-9.,kK]+)$/);
  return match ? { amountStr: match[2], descStr: match[1] } : null;
}

// "kopi 25k" / "25k kopi" / "makan siang 50k, 2k parkir" -> array of expense dto.
// "10k parkir cash" / "10k parkir gp" -> dto.payFrom, menang dari pilihan "Paid with" di form.
// "100k to cash" -> dto Transfer (tarik tunai, bukan pengeluaran).
// overrides: lihat detectCategory di categorize.js. accounts: rekening main/regular di Vault.
export function parseExpenseInputs(text, overrides = [], accounts = []) {
  const content = /^spend\s+/i.test(text) ? text.replace(/^spend\s+/i, "") : text;
  const segments = content.split(/,|\n/);
  const results = [];

  for (let seg of segments) {
    seg = seg.trim();
    if (!seg) continue;

    let payFrom;
    let parts = splitAmount(seg);
    if (!parts) {
      // cara bayar ditulis setelah nominal: "parkir 10k cash"
      const payment = splitPayment(seg, accounts);
      parts = payment && splitAmount(payment.rest);
      if (!parts) continue;
      payFrom = payment.payFrom;
    }
    let { amountStr, descStr } = parts;

    const isK = amountStr.toLowerCase().endsWith("k");
    if (isK) amountStr = amountStr.slice(0, -1);
    let amount = parseInt(amountStr.replace(/[.,]/g, ""), 10);
    if (isNaN(amount) || amount <= 0) continue;
    if (isK) amount *= 1000;

    let target = findTransferTarget(descStr, accounts);
    if (!target && payFrom === undefined) {
      const payment = splitPayment(descStr, accounts);
      if (payment) {
        descStr = payment.rest;
        payFrom = payment.payFrom;
        target = findTransferTarget(descStr, accounts);
      }
    }
    if (target) {
      results.push({
        amount,
        description: `To ${target.name}`,
        category: "Transfer",
        type: "Transfer",
        accountId: target.id,
        payFrom,
      });
      continue;
    }

    results.push({
      amount,
      description: descStr,
      category: detectCategory(descStr, overrides),
      type: "Expense",
      payFrom,
    });
  }

  return results;
}
