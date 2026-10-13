import { formatWon } from "./billing-plans";

export function splitBill(total: number, people: number) {
  const amount = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const count = Math.max(0, Math.floor(Number.isFinite(people) ? people : 0));
  if (count < 1 || amount < 1) {
    return { perPerson: 0, remainder: amount };
  }
  const unit = amount >= 1000 ? 10 : 1;
  const perPerson = Math.floor(amount / count / unit) * unit;
  return { perPerson, remainder: amount - perPerson * count };
}

export function formatBankLine(input: {
  bankName?: string;
  bankAccount?: string;
  bankHolder?: string;
}) {
  const bank = input.bankName?.trim() ?? "";
  const account = input.bankAccount?.trim() ?? "";
  const holder = input.bankHolder?.trim() ?? "";
  return [bank, account, holder].filter(Boolean).join(" ");
}

export function splitPokeMessage(input: {
  eventTitle: string;
  senderName: string;
  total: number;
  people: number;
  perPerson: number;
  remainder: number;
  bankName?: string;
  bankAccount?: string;
  bankHolder?: string;
}) {
  const bank = formatBankLine(input);
  const remainder =
    input.remainder > 0 ? ` · 나머지 ${formatWon(input.remainder)}은 계산한 쪽이 맞춰 주세요` : "";
  return [
    `💸 [${input.eventTitle} 엔빵] ${input.senderName}님이 입금을 기다려요.`,
    `총 ${formatWon(input.total)} · ${input.people}명 · 1인당 ${formatWon(input.perPerson)}${remainder}`,
    bank ? `입금 계좌 ${bank}` : "입금 계좌를 일정에서 확인해 주세요.",
  ].join(" ");
}
