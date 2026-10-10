import type { BillingPlanId, Calendar } from "./types";

export interface BillingPlan {
  id: BillingPlanId;
  name: string;
  price: number;
  audience: string;
  pros: string[];
  cons: string[];
}

export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "seat14",
    name: "14인 이용권",
    price: 4900,
    audience: "14명부터 99명",
    pros: [
      "동호회와 계모임에 부담이 적은 월 요금",
      "회비, 참석 투표, 초대 링크를 그대로 사용",
    ],
    cons: ["한 캘린더에 99명까지", "100명이 넘으면 자리를 늘릴 수 없음"],
  },
  {
    id: "seat100",
    name: "100인 이용권",
    price: 9900,
    audience: "100명 이상",
    pros: [
      "큰 모임도 한 캘린더에서 운영",
      "100명으로 나누면 한 사람당 요금이 더 낮음",
    ],
    cons: ["월 요금이 4,900원보다 높음", "인원이 적은 모임에는 정원이 많이 남음"],
  },
];

export function billingPlanById(id: string | null | undefined) {
  return BILLING_PLANS.find((plan) => plan.id === id) ?? null;
}

/** 개인·구독·보기 권한은 유료 정원에서 빼 본다. */
export function billableMemberCount(calendar: Calendar) {
  if (calendar.type === "PERSONAL" || calendar.type === "ICAL" || calendar.isIcal) {
    return 0;
  }
  return calendar.memberIds.filter((id) => calendar.memberRoles?.[id] !== "VIEWER").length;
}

/** 워크스페이스 요금은 가장 큰 모임 캘린더의 유료 정원으로 정한다. */
export function workspaceBillableSeats(calendars: Calendar[]) {
  return calendars.reduce((max, calendar) => Math.max(max, billableMemberCount(calendar)), 0);
}

export function requiredPlanForSeats(seats: number): BillingPlanId | null {
  if (seats <= 13) return null;
  if (seats <= 99) return "seat14";
  return "seat100";
}

export function formatWon(amount: number) {
  return `${new Intl.NumberFormat("ko-KR").format(amount)}원`;
}
