import { detectCategory } from "./categorize.js";

const CASH_WORDS = ["cash", "tunai"];

// "to cash" / "ke bca" -> rekening tujuannya (Vault > Accounts), null kalau bukan pindah uang.
function findTransferTarget(description, accounts) {
  const match = description.trim().match(/^(?:to|ke)\s+(.+)$/i);
  if (!match) return null;
  const target = match[1].trim().toLowerCase();
  const names = CASH_WORDS.includes(target) ? CASH_WORDS : [target];
  const account = accounts.find((a) => names.includes(a.name.trim().toLowerCase()));
  if (!account && CASH_WORDS.includes(target)) throw new Error('Tambahkan rekening "Cash" dulu di Vault > Accounts.');
  return account || null;
}

// "kopi 25k" / "25k kopi" / "makan siang 50k, 2k parkir" -> array of expense dto.
// "100k to cash" -> dto Transfer (tarik tunai, bukan pengeluaran).
// overrides: lihat detectCategory di categorize.js. accounts: rekening main/regular di Vault.
export function parseExpenseInputs(text, overrides = [], accounts = []) {
  const content = /^spend\s+/i.test(text) ? text.replace(/^spend\s+/i, "") : text;
  const segments = content.split(/,|\n/);
  const results = [];

  for (let seg of segments) {
    seg = seg.trim();
    if (!seg) continue;

    let amountStr;
    let descStr;

    let match = seg.match(/^([0-9.,kK]+)\s+(.+)$/);
    if (match) {
      amountStr = match[1];
      descStr = match[2];
    } else {
      match = seg.match(/^(.+?)\s+([0-9.,kK]+)$/);
      if (match) {
        descStr = match[1];
        amountStr = match[2];
      } else {
        continue;
      }
    }

    const isK = amountStr.toLowerCase().endsWith("k");
    if (isK) amountStr = amountStr.slice(0, -1);
    let amount = parseInt(amountStr.replace(/[.,]/g, ""), 10);
    if (isNaN(amount) || amount <= 0) continue;
    if (isK) amount *= 1000;

    const target = findTransferTarget(descStr, accounts);
    if (target) {
      results.push({
        amount,
        description: `To ${target.name}`,
        category: "Transfer",
        type: "Transfer",
        accountId: target.id,
      });
      continue;
    }

    results.push({
      amount,
      description: descStr,
      category: detectCategory(descStr, overrides),
      type: "Expense",
    });
  }

  return results;
}
