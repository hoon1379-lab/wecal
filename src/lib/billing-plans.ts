import { isOfficerRole, type BillingPlanId, type Calendar } from "./types";

export interface BillingPlan {
  id: BillingPlanId;
  name: string;
  price: number;
  audience: string;
  tagline: string;
  highlights: string[];
  pros: string[];
}

const PLAN_RANK: Record<BillingPlanId, number> = {
  seat4: 1,
  seat14: 2,
  seat100: 3,
};

export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "seat4",
    name: "소모임 콕콕권",
    price: 2900,
    audience: "4~13명 소모임",
    tagline: "원할 때 카톡 콕콕을 엽니다",
    highlights: [
      "고른 이 캘린더에만 적용됩니다",
      "13명까지 무료로 쓰다가 원할 때 켭니다",
      "미투표자에게 카톡 콕콕을 보냅니다",
      "미납자에게 회비 카톡 콕콕을 보냅니다",
      "통장 CSV·입금 알림을 회비에 맞춥니다",
      "연간 현황과 투표왕·참석왕이 열립니다",
    ],
    pros: [
      "4명부터 13명까지 원할 때 2,900원으로 미투표자·미납자 카톡 콕콕, CSV 매칭, 연간 현황을 켭니다.",
      "미투표자에게 카톡 콕콕을 보낼 수 있습니다.",
      "미납자에게 회비 카톡 콕콕을 보낼 수 있습니다.",
      "14번째 초대부터는 「방장 콕콕권」이 필요합니다.",
      "일반 멤버는 결제하지 않습니다. 방장·부방장만 이 캘린더 이용권을 켭니다.",
    ],
  },
  {
    id: "seat14",
    name: "방장 콕콕권",
    price: 4900,
    audience: "14~99명 모임",
    tagline: "카톡 콕콕을 열고 14–99명까지 초대합니다",
    highlights: [
      "고른 이 캘린더에만 적용됩니다",
      "미투표자·미납자 카톡 콕콕을 포함합니다",
      "14–99명까지 초대할 수 있습니다",
      "통장 CSV·입금 알림을 회비에 바로 맞춥니다",
      "연간·분기 현황과 투표왕·참석왕이 열립니다",
      "소모임 콕콕권보다 초대 한도가 넓습니다",
    ],
    pros: [
      "미투표자 카톡 콕콕, 미납자 회비 카톡 콕콕, CSV 매칭, 연간 현황을 포함합니다.",
      "14명부터 99명까지 초대할 수 있습니다.",
      "미투표자·미납자에게 카톡 콕콕을 보낼 수 있습니다.",
      "일반 멤버는 결제하지 않습니다. 방장·부방장만 이 캘린더 이용권을 켭니다.",
    ],
  },
  {
    id: "seat100",
    name: "회장 콕콕권",
    price: 9900,
    audience: "100명 이상 대형 모임",
    tagline: "카톡 콕콕을 열고 100명 이상도 운영합니다",
    highlights: [
      "고른 이 캘린더에만 적용됩니다",
      "미투표자·미납자 카톡 콕콕을 포함합니다",
      "100명 이상도 이 캘린더 하나로 운영합니다",
      "인원이 많을수록 1인당 요금이 더 낮아집니다",
      "통장 CSV·입금 알림 매칭을 그대로 씁니다",
      "연간 현황과 투표왕·참석왕이 열립니다",
    ],
    pros: [
      "소모임·방장 콕콕권의 투표 콕콕, 회비 콕콕, CSV 매칭을 모두 포함합니다.",
      "100명 이상도 이 캘린더 하나로 운영합니다.",
      "인원이 많을수록 1인당 요금이 방장 콕콕권보다 낮아집니다.",
      "러닝 크루와 계모임처럼 활동이 다른 캘린더는 각자 따로 고를 수 있습니다.",
      "일반 멤버는 결제하지 않고, 그 캘린더 회장·부회장만 이 이용권을 켭니다.",
    ],
  },
];

/** 계정당 첫 결제(실제로 돈이 나가는 첫 청구)에만 적용. 다음 달부터는 기존 월 요금. */
export const FIRST_PAYMENT_DISCOUNT_WON = 1900;
export const FIRST_PAYMENT_EVENT_LABEL = "첫결제 이벤트";

export function firstPaymentPrice(listPrice: number) {
  return Math.max(0, listPrice - FIRST_PAYMENT_DISCOUNT_WON);
}

export function chargeAmountForPlan(listPrice: number, firstPayment: boolean) {
  return firstPayment ? firstPaymentPrice(listPrice) : listPrice;
}

export const FREE_PLAN = {
  id: "free" as const,
  name: "무료",
  price: 0,
  audience: "13명까지 무료 초대",
  tagline: "13명까지 일정·투표·회비를 그대로 씁니다",
  highlights: [
    "13명까지 초대하고 일정·투표·회비를 봅니다",
    "운영진과 멤버 모두 0원입니다",
  ],
  limits: [
    "미투표자 카톡 콕콕은 이용권입니다",
    "미납자 회비 카톡 콕콕은 이용권입니다",
    "CSV·입금 알림 매칭은 이용권입니다",
    "14번째 초대부터는 방장 콕콕권이 필요합니다",
  ],
};

export const PLAN_COMPARE_ROWS: Array<{
  label: string;
  values: [string | boolean, string | boolean, string | boolean, string | boolean];
  paidPlus?: boolean;
}> = [
  { label: "월 요금", values: ["0원", "2,900원", "4,900원", "9,900원"] },
  {
    label: "첫결제 이벤트",
    values: [
      "-",
      `${formatWon(firstPaymentPrice(2900))}`,
      `${formatWon(firstPaymentPrice(4900))}`,
      `${formatWon(firstPaymentPrice(9900))}`,
    ],
    paidPlus: true,
  },
  { label: "14명 이상 초대", values: [false, false, true, true], paidPlus: true },
  { label: "100명 이상 운영", values: [false, false, false, true], paidPlus: true },
  { label: "일정·투표·회비 보기", values: [true, true, true, true] },
  { label: "미투표자 카톡 콕콕", values: [false, true, true, true], paidPlus: true },
  { label: "미납자 회비 카톡 콕콕", values: [false, true, true, true], paidPlus: true },
  { label: "CSV·입금 알림 매칭", values: [false, true, true, true], paidPlus: true },
  { label: "연간 현황·투표왕·참석왕", values: [false, true, true, true], paidPlus: true },
  { label: "멤버는 안 냄", values: [true, true, true, true] },
  { label: "고른 캘린더만 적용", values: [false, true, true, true] },
];

export const PAID_FEATURE_ERROR =
  "이 기능은 유료 이용권에서 쓸 수 있습니다. 방장·부방장이 이 캘린더 이용권을 켜 주세요.";

export function parseBillingPlan(value: string | null | undefined): BillingPlanId | null {
  return BILLING_PLANS.some((plan) => plan.id === value) ? (value as BillingPlanId) : null;
}

export function billingPlanById(id: string | null | undefined) {
  return BILLING_PLANS.find((plan) => plan.id === id) ?? null;
}

export function isBillableCalendar(calendar: Calendar) {
  return (
    calendar.type !== "PERSONAL" &&
    calendar.type !== "COUPLE" &&
    calendar.type !== "ICAL" &&
    !calendar.isIcal
  );
}

/** 소모임·방장·회장 콕콕권을 켠 공유 캘린더는 콕콕·매칭·연간 왕 현황을 씁니다. */
export function hasPaidBenefits(calendar: Calendar | null | undefined) {
  if (!calendar || !isBillableCalendar(calendar) || calendar.billingWriteLocked) return false;
  return parseBillingPlan(calendar.billingPlan) !== null;
}

export function paidFeatureDenied(calendar: Calendar | null | undefined) {
  if (hasPaidBenefits(calendar)) return null;
  return PAID_FEATURE_ERROR;
}

/** 개인·커플·구독·보기 권한은 유료 정원에서 빼 본다. */
export function billableMemberCount(calendar: Calendar) {
  if (!isBillableCalendar(calendar)) return 0;
  return calendar.memberIds.filter((id) => calendar.memberRoles?.[id] !== "VIEWER").length;
}

export function requiredPlanForSeats(seats: number): BillingPlanId | null {
  if (seats <= 13) return null;
  if (seats <= 99) return "seat14";
  return "seat100";
}

export function planCovers(
  have: BillingPlanId | null | undefined,
  need: BillingPlanId | null,
) {
  if (!need) return true;
  if (!have) return false;
  return PLAN_RANK[have] >= PLAN_RANK[need];
}

export function calendarPlanStatus(calendar: Calendar) {
  const seats = billableMemberCount(calendar);
  const need = requiredPlanForSeats(seats);
  const covered = planCovers(calendar.billingPlan, need);
  return { seats, need, covered, current: calendar.billingPlan ?? null };
}

export function billingGate(calendar: Calendar, extraMembers = 1) {
  if (!isBillableCalendar(calendar)) return null;
  const nextSeats = billableMemberCount(calendar) + extraMembers;
  const need = requiredPlanForSeats(nextSeats);
  if (planCovers(calendar.billingPlan, need)) return null;
  return {
    needsBilling: true as const,
    calendarId: calendar.id,
    requiredPlan: need,
  };
}

export function canManageCalendarBilling(calendar: Calendar) {
  return isBillableCalendar(calendar) && isOfficerRole(calendar.role);
}

export function formatWon(amount: number) {
  return `${new Intl.NumberFormat("ko-KR").format(amount)}원`;
}

export function workspaceBillableSeats(calendars: Calendar[]) {
  return calendars.reduce((max, calendar) => Math.max(max, billableMemberCount(calendar)), 0);
}
