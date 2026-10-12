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
    name: "내가 방장/부방장이다!",
    price: 4900,
    audience: "14~99명 모임",
    tagline: "이 캘린더의 방장·부방장이 켜는 기본 유료 이용권",
    highlights: ["14–99명", "방장·부방장만 결제", "멤버는 0원"],
    pros: [
      "이 캘린더에만 적용됩니다. 다른 동호회·계모임 요금과 섞이지 않습니다.",
      "14명부터 99명까지 초대할 수 있습니다.",
      "회비, 참석 투표, 초대 링크를 그대로 씁니다.",
      "일반 멤버는 결제하지 않습니다. 방장·부방장만 이 캘린더 이용권을 켭니다.",
      "인원이 13명 이하로 줄면 다음 달부터 이 캘린더는 무료로 돌아갑니다.",
    ],
  },
  {
    id: "seat100",
    name: "내가 회장 부회장이다!",
    price: 9900,
    audience: "100명 이상 대형 모임",
    tagline: "이 캘린더의 회장·부회장이 켜는 대형 모임 이용권",
    highlights: ["100명 이상", "회장·부회장만 결제", "멤버는 0원"],
    pros: [
      "「내가 방장/부방장이다!」의 모든 장점을 포함합니다.",
      "100명 이상도 이 캘린더 하나로 운영합니다.",
      "인원이 많을수록 1인당 요금이 방장/부방장 이용권보다 낮아집니다.",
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
  tagline: "기능은 같고, 인원만 작습니다",
  highlights: ["13명까지", "결제 없음", "투표·회비 그대로"],
};

export const PLAN_COMPARE_ROWS: Array<{
  label: string;
  values: [string | boolean, string | boolean, string | boolean];
}> = [
  { label: "인원", values: ["13명까지", "14–99명", "100명 이상"] },
  { label: "월 요금", values: ["0원", "4,900원", "9,900원"] },
  { label: "누가 내나", values: ["없음", "방장·부방장", "회장·부회장"] },
  { label: "일정·초대", values: [true, true, true] },
  { label: "참석 투표", values: [true, true, true] },
  { label: "회비 관리", values: [true, true, true] },
  { label: "일반 멤버 요금", values: ["없음", "없음", "없음"] },
];

export function billingPlanById(id: string | null | undefined) {
  return BILLING_PLANS.find((plan) => plan.id === id) ?? null;
}

export function isBillableCalendar(calendar: Calendar) {
  return calendar.type !== "PERSONAL" && calendar.type !== "ICAL" && !calendar.isIcal;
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
