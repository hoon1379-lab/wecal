import { createHash } from "node:crypto";

export const EXISTING_ACCOUNT_MESSAGE = "기존아이디가 있습니다.";

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const keep = local.slice(0, Math.min(2, local.length));
  return `${keep}***@${domain}`;
}

export function hashBillingKey(billingKey: string) {
  return createHash("sha256").update(billingKey).digest("hex");
}

export function normalizePersonName(raw: string) {
  return raw.trim().replace(/\s+/g, "").toLowerCase();
}

export function parseBirthDate(raw: string) {
  const value = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  const [year, month, day] = value.split("-").map(Number);
  if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) {
    return "";
  }
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (value > todayKey || year < 1920) return "";
  return value;
}

export function identityMatchCount(
  left: { name: string; birthDate: string; phone: string },
  right: { name: string; birthDate?: string | null; phone?: string | null },
) {
  let matches = 0;
  if (normalizePersonName(left.name) && normalizePersonName(left.name) === normalizePersonName(right.name ?? "")) {
    matches += 1;
  }
  if (left.birthDate && left.birthDate === (right.birthDate ?? "")) {
    matches += 1;
  }
  if (left.phone && left.phone === (right.phone ?? "")) {
    matches += 1;
  }
  return matches;
}

export function isDuplicateIdentity(
  incoming: { name: string; birthDate: string; phone: string },
  existing: Array<{ name: string; birthDate?: string | null; phone?: string | null }>,
) {
  return existing.some((row) => identityMatchCount(incoming, row) >= 2);
}
