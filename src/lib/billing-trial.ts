import { isOfficerRole, type Calendar } from "./types";

export const BILLING_TRIAL_DAYS = 10;
export const BILLING_DECISION_DAY = 11;
export const BILLING_LAPSE_DAY = 12;
export const TRIAL_CALENDAR_LIMIT = 1;

export const TRIAL_SCOPE_NOTICE = `10일 무료 체험은 계정당 1회이며, 기능을 해제할 캘린더를 ${TRIAL_CALENDAR_LIMIT}개만 고를 수 있습니다. 소모임 콕콕권·방장 콕콕권·회장 콕콕권도 고른 그 캘린더에만 적용됩니다.`;

export const PAID_PLAN_SCOPE_NOTICE =
  "소모임 콕콕권, 방장 콕콕권, 회장 콕콕권은 선택한 그 캘린더에만 적용됩니다. 다른 캘린더는 13명까지 무료로 두고, 콕콕이 필요하면 그 캘린더를 따로 고릅니다.";

export const TRIAL_NOTICES = {
  twoDay: {
    kind: "2d" as const,
    day: 9,
    title: "유료화 2일 전입니다",
    body: "무료 체험 9일차입니다. 이틀 뒤 이용권을 이어갈지 결정해야 합니다. 반응이 없으면 권한이 회수됩니다.",
  },
  oneDay: {
    kind: "1d" as const,
    day: 10,
    title: "하루 전입니다",
    body: "무료 체험 10일차입니다. 내일 이용권 진행 여부를 결정해 주세요. 결제하지 않으면 권한이 회수됩니다.",
  },
  pay: {
    kind: "pay" as const,
    day: 11,
    title: "이용권 진행 여부를 결정해 주세요",
    body: "무료 체험 11일차입니다. 지금 결제하면 이용권이 이어집니다. 반응이 없으면 권한이 회수되고, 13명을 넘는 모임은 보기만 할 수 있습니다.",
  },
} as const;

export const REFUND_NOTICE =
  "결제 후에는 해당 월 이용권은 환불이 불가능합니다. 해지하면 이달 만료일까지는 그대로 쓸 수 있습니다.";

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
  "billingPlan" | "billingLastChargedAt" | "billingTrialStartedAt" | "billingWriteLocked"
>) {
  return Boolean(
    calendar.billingPlan &&
      calendar.billingTrialStartedAt &&
      !calendar.billingLastChargedAt &&
      !calendar.billingWriteLocked,
  );
}

export function isBillingCanceling(calendar: Pick<Calendar, "billingCancelAt" | "billingLastChargedAt">) {
  return Boolean(calendar.billingCancelAt && calendar.billingLastChargedAt);
}

export function isBillingWriteLocked(
  calendar: Pick<Calendar, "billingWriteLocked" | "isIcal" | "type"> | null | undefined,
) {
  return Boolean(calendar && !calendar.isIcal && calendar.billingWriteLocked);
}

export function canSeeTrialNotice(calendar: Calendar, userId: string) {
  if (!calendar.billingPlan || !calendar.billingTrialStartedAt || calendar.billingLastChargedAt) {
    return false;
  }
  const role = calendar.memberRoles?.[userId] ?? calendar.role;
  return isOfficerRole(role);
}

export function dueTrialNoticeKinds(startedAt: string, now = new Date()) {
  const day = trialElapsedDay(startedAt, now);
  const kinds: Array<(typeof TRIAL_NOTICES)[keyof typeof TRIAL_NOTICES]["kind"]> = [];
  if (day >= TRIAL_NOTICES.twoDay.day) kinds.push("2d");
  if (day >= TRIAL_NOTICES.oneDay.day) kinds.push("1d");
  if (day >= TRIAL_NOTICES.pay.day) kinds.push("pay");
  return kinds;
}

export function trialShouldLapse(startedAt: string, now = new Date()) {
  return trialElapsedDay(startedAt, now) >= BILLING_LAPSE_DAY;
}

export function trialNeedsDecision(
  calendar: Pick<Calendar, "billingTrialStartedAt" | "billingLastChargedAt" | "billingWriteLocked" | "billingPlan">,
  now = new Date(),
) {
  if (!isBillingTrial(calendar) || !calendar.billingTrialStartedAt) return false;
  return trialElapsedDay(calendar.billingTrialStartedAt, now) >= BILLING_DECISION_DAY;
}

export function noticeCopy(
  kind: (typeof TRIAL_NOTICES)[keyof typeof TRIAL_NOTICES]["kind"],
) {
  if (kind === "2d") return TRIAL_NOTICES.twoDay;
  if (kind === "1d") return TRIAL_NOTICES.oneDay;
  return TRIAL_NOTICES.pay;
}
