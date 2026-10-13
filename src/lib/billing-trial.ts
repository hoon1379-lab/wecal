import { isOfficerRole, type Calendar } from "./types";

export const BILLING_TRIAL_DAYS = 10;

export const TRIAL_NOTICES = {
  twoDay: {
    kind: "2d" as const,
    day: 9,
    title: "유료화 2일 전입니다",
    body: "무료 체험 9일차입니다. 이틀 뒤 등록하신 카드로 이용권이 결제됩니다. 결제 후 해당 월은 환불이 불가능합니다.",
  },
  oneDay: {
    kind: "1d" as const,
    day: 10,
    title: "하루 전입니다",
    body: "무료 체험 10일차입니다. 내일 등록하신 카드로 이용권이 결제됩니다. 결제 후 해당 월은 환불이 불가능합니다.",
  },
} as const;

export const REFUND_NOTICE =
  "결제 후에는 해당 월 이용권은 환불이 불가능합니다. 다음 달부터 자동 청구됩니다.";

export function addDaysIso(iso: string, days: number) {
  return new Date(new Date(iso).getTime() + days * 86_400_000).toISOString();
}

export function trialChargeAt(startedAt: string) {
  return addDaysIso(startedAt, BILLING_TRIAL_DAYS);
}

/** 체험 1일차는 카드를 등록한 시각부터입니다. */
export function trialElapsedDay(startedAt: string, now = new Date()) {
  const ms = now.getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(ms) || ms < 0) return 1;
  return Math.floor(ms / 86_400_000) + 1;
}

export function isBillingTrial(calendar: Pick<
  Calendar,
  "billingPlan" | "billingLastChargedAt" | "billingTrialStartedAt"
>) {
  return Boolean(calendar.billingPlan && calendar.billingTrialStartedAt && !calendar.billingLastChargedAt);
}

export function canSeeTrialNotice(calendar: Calendar, userId: string) {
  if (!isBillingTrial(calendar)) return false;
  const role = calendar.memberRoles?.[userId] ?? calendar.role;
  return isOfficerRole(role);
}

export function dueTrialNoticeKinds(startedAt: string, now = new Date()) {
  const day = trialElapsedDay(startedAt, now);
  const kinds: Array<(typeof TRIAL_NOTICES)[keyof typeof TRIAL_NOTICES]["kind"]> = [];
  if (day >= TRIAL_NOTICES.twoDay.day) kinds.push("2d");
  if (day >= TRIAL_NOTICES.oneDay.day) kinds.push("1d");
  return kinds;
}
