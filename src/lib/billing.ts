import { billingPlanById } from "./billing-plans";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import type { BillingPlanId } from "./types";

async function workspaceId() {
  const { data, error } = await getSupabase()
    .from("workspaces")
    .select("id")
    .eq("slug", "wecal-demo")
    .single();
  if (error) throw new Error(`워크스페이스 조회 실패: ${error.message}`);
  return data.id as string;
}

export async function selectBillingPlan(planId: string) {
  const plan = billingPlanById(planId);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const selectedAt = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    memory.setBillingPlan(plan.id);
    return { ok: true as const, plan: plan.id, selectedAt };
  }
  const { error } = await getSupabase()
    .from("workspace_settings")
    .update({
      billing_plan: plan.id satisfies BillingPlanId,
      billing_selected_at: selectedAt,
      updated_at: selectedAt,
    })
    .eq("workspace_id", await workspaceId());
  if (error) throw new Error(`이용권 저장 실패: ${error.message}`);
  return { ok: true as const, plan: plan.id, selectedAt };
}
