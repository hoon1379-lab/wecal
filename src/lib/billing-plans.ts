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

export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "seat14",
    name: "내가 방장 부방장이다!",
    price: 4900,
    audience: "14~99명 모임",
    tagline: "인원도 늘리고, 방장이 쓰는 운영 도구가 열립니다",
    highlights: [
      "14–99명까지 초대할 수 있습니다",
      "미투표·미납 멤버에게 콕콕 찌르기를 보냅니다",
      "통장 CSV·입금 알림을 회비에 바로 맞춥니다",
      "연간·분기 현황과 투표왕·참석왕이 열립니다",
      "일반 멤버는 한 푼도 내지 않습니다",
    ],
    pros: [
      "이 캘린더에만 적용됩니다. 다른 동호회·계모임 요금과 섞이지 않습니다.",
      "14명부터 99명까지 초대할 수 있습니다.",
      "미투표자·미납자에게 콕콕 찌르기를 보낼 수 있습니다.",
      "통장 CSV와 입금 알림을 회비 명단에 맞출 수 있습니다.",
      "연간·분기 참석 현황과 투표왕·참석왕을 봅니다.",
      "일반 멤버는 결제하지 않습니다. 방장·부방장만 이 캘린더 이용권을 켭니다.",
    ],
  },
  {
    id: "seat100",
    name: "내가 회장 부회장이다!",
    price: 9900,
    audience: "100명 이상 대형 모임",
    tagline: "대형 모임 인원과 방장 이용권의 운영 도구를 함께 씁니다",
    highlights: [
      "방장 이용권의 콕콕·매칭·연간 현황을 모두 포함합니다",
      "100명 이상도 이 캘린더 하나로 운영합니다",
      "인원이 많을수록 1인당 요금이 더 낮아집니다",
      "대형 모임 회비·투표를 한곳에서 돌립니다",
      "일반 멤버는 한 푼도 내지 않습니다",
    ],
    pros: [
      "「내가 방장 부방장이다!」의 콕콕, CSV·입금 매칭, 연간 현황을 모두 포함합니다.",
      "100명 이상도 이 캘린더 하나로 운영합니다.",
      "인원이 많을수록 1인당 요금이 방장 부방장 이용권보다 낮아집니다.",
      "러닝 크루와 계모임처럼 활동이 다른 캘린더는 각자 따로 고를 수 있습니다.",
      "일반 멤버는 결제하지 않고, 그 캘린더 회장·부회장만 이 이용권을 켭니다.",
    ],
  },
];

export const FREE_PLAN = {
  id: "free" as const,
  name: "무료",
  price: 0,
  audience: "13명까지",
  tagline: "일정·투표·회비는 그대로, 운영 도구는 유료에서",
  highlights: [
    "13명까지 일정·투표·회비를 그대로 씁니다",
    "운영진과 멤버 모두 0원입니다",
  ],
  limits: [
    "콕콕 찌르기는 이용권이 필요합니다",
    "CSV·입금 알림 매칭은 이용권이 필요합니다",
    "연간 현황·투표왕·참석왕은 이용권이 필요합니다",
    "14번째 초대부터는 이용권이 필요합니다",
  ],
};

export const PLAN_COMPARE_ROWS: Array<{
  label: string;
  values: [string | boolean, string | boolean, string | boolean];
  paidPlus?: boolean;
}> = [
  { label: "월 요금", values: ["0원", "4,900원", "9,900원"] },
  { label: "14명 이상 초대", values: [false, true, true], paidPlus: true },
  { label: "100명 이상 운영", values: [false, false, true], paidPlus: true },
  { label: "일정·투표·회비", values: [true, true, true] },
  { label: "콕콕 찌르기", values: [false, true, true], paidPlus: true },
  { label: "CSV·입금 알림 매칭", values: [false, true, true], paidPlus: true },
  { label: "연간 현황·투표왕·참석왕", values: [false, true, true], paidPlus: true },
  { label: "멤버는 안 냄", values: [true, true, true] },
  { label: "이 캘린더만 결제", values: [false, true, true] },
];

export const PAID_FEATURE_ERROR =
  "이 기능은 유료 이용권에서 쓸 수 있습니다. 방장·부방장이 이 캘린더 이용권을 켜 주세요.";

export function billingPlanById(id: string | null | undefined) {
  return BILLING_PLANS.find((plan) => plan.id === id) ?? null;
}

export function isBillableCalendar(calendar: Calendar) {
  return calendar.type !== "PERSONAL" && calendar.type !== "ICAL" && !calendar.isIcal;
}

/** 방장·회장 이용권을 켠 공유 캘린더만 콕콕·매칭·연간 왕 현황을 씁니다. */
export function hasPaidBenefits(calendar: Calendar | null | undefined) {
  if (!calendar || !isBillableCalendar(calendar)) return false;
  return calendar.billingPlan === "seat14" || calendar.billingPlan === "seat100";
}

export function paidFeatureDenied(calendar: Calendar | null | undefined) {
  if (hasPaidBenefits(calendar)) return null;
  return PAID_FEATURE_ERROR;
}

/** 개인·구독·보기 권한은 유료 정원에서 빼 본다. */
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
  if (need === "seat14") return have === "seat14" || have === "seat100";
  return have === "seat100";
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
