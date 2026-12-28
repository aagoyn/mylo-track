import { escapeHtml } from "../../shared/dashboard-layout.js";
import { saveExpenseLogsBatch } from "../../spending/supabase.js";
import { getAccounts, saveTransfer } from "./supabase.js";

// Dipakai bareng Vault, Spending, dan Quick Expense di /hub.

// Rekening yang saldonya dihitung dari catatan (bukan ikut Spending / Savings)
export const isLedgerAccount = (account) => account.kind === "main" || account.kind === "regular";

// account_id dari form -> { id }. Kosong = id undefined (catatan tanpa rekening).
// Cuma rekening main/regular yang boleh, dan harus punya user ini.
export async function resolveAccount(phone, accountId) {
  if (!accountId) return {};
  const account = ((await getAccounts(phone)) || []).find((a) => a.id === accountId);
  if (!account || !isLedgerAccount(account)) return { error: "Account not found." };
  return { id: account.id };
}

// Rekening yang bisa jadi tujuan "100k to cash" di Spending
export async function getLedgerAccounts(phone) {
  return ((await getAccounts(phone)) || []).filter(isLedgerAccount);
}

// Simpan hasil parseExpenseInputs. paidFromId = pilihan "Paid with" di form (kosong = GoPay),
// kalah sama cara bayar yang diketik di teksnya (dto.payFrom).
// Transfer yang asalnya bukan GoPay nggak nyentuh Spending, jadi masuk vault_transfers.
export async function saveSpendingEntries(phone, dtos, { paidFromId, createdAt } = {}) {
  const entries = dtos.map((dto) => ({ dto, fromId: dto.payFrom === undefined ? paidFromId : dto.payFrom }));
  const viaVault = ({ dto, fromId }) => dto.type === "Transfer" && fromId;
  const transfers = entries.filter(viaVault);
  if (transfers.some(({ dto, fromId }) => dto.accountId === fromId)) throw new Error("Rekening asal dan tujuan sama.");

  const logs = entries.filter((entry) => !viaVault(entry));
  const rows = logs.length
    ? (await saveExpenseLogsBatch(phone, logs.map(({ dto, fromId }) => ({ ...dto, createdAt, accountId: dto.accountId || fromId })))).rows
    : [];
  for (const { dto, fromId } of transfers) await saveTransfer(phone, fromId, dto.accountId, dto.amount, null, createdAt);
  return rows;
}

// Pilihan rekening buat form. Kosong ("") kalau belum ada rekening, jadi form lama tetap sama.
// Default-nya rekening main; "none" = label opsi tanpa rekening.
export function accountSelect(accounts, { name = "account_id", label, none, selected, filter = isLedgerAccount }) {
  const options = (accounts || []).filter(filter);
  if (!options.length) return "";
  const current = selected !== undefined ? selected : options.find((a) => a.kind === "main")?.id;
  return `<select name="${name}" aria-label="${label}">
    ${options.map((a) => `<option value="${a.id}"${a.id === current ? " selected" : ""}>${label}: ${escapeHtml(a.name)}</option>`).join("")}
    ${none ? `<option value=""${current ? "" : " selected"}>${none}</option>` : ""}
  </select>`;
}

// "Paid with" di Spending. Value kosong = dipotong dari saldo Spending (GoPay), itu default-nya.
export function paymentSelect(accounts) {
  const ledger = (accounts || []).filter(isLedgerAccount);
  if (!ledger.length) return "";
  const spendingName = accounts.find((a) => a.kind === "spending")?.name || "Spending balance";
  return `<select name="account_id" aria-label="Paid with">
    <option value="">Paid with: ${escapeHtml(spendingName)}</option>
    ${ledger.map((a) => `<option value="${a.id}">Paid with: ${escapeHtml(a.name)}</option>`).join("")}
  </select>`;
}
