import {
  billingPlanById,
  canManageCalendarBilling,
  isBillableCalendar,
} from "./billing-plans";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import { getAppState } from "./repository";
import type { BillingPlanId } from "./types";

export async function selectCalendarBillingPlan(calendarId: string, planId: string) {
  const plan = billingPlanById(planId);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (!isBillableCalendar(calendar)) {
    return { error: "개인 캘린더와 구독 캘린더는 이용권 대상이 아닙니다." };
  }
  if (!canManageCalendarBilling(calendar)) {
    return { error: "이 캘린더의 방장과 부관리자만 이용권을 바꿀 수 있습니다." };
  }
  const selectedAt = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    const saved = memory.setCalendarBillingPlan(calendarId, plan.id);
    if ("error" in saved && saved.error) return { error: saved.error };
    return {
      ok: true as const,
      plan: plan.id,
      calendarId,
      selectedAt,
      state: memory.getState(),
    };
  }
  const { error } = await getSupabase()
    .from("calendars")
    .update({
      billing_plan: plan.id satisfies BillingPlanId,
      billing_selected_at: selectedAt,
    })
    .eq("id", calendarId);
  if (error) throw new Error(`이용권 저장 실패: ${error.message}`);
  return {
    ok: true as const,
    plan: plan.id,
    calendarId,
    selectedAt,
    state: await getAppState(),
  };
}
