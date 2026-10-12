import {
  billingPlanById,
  canManageCalendarBilling,
  isBillableCalendar,
} from "./billing-plans";
import type { BillingCheckoutRecord, CalendarBillingSecret } from "./billing-records";
import { nid } from "./events";
import { getAppState } from "./repository";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import {
  addOneMonth,
  cardLabel,
  chargeBilling,
  isTossConfigured,
  issueBillingKey,
  makeCustomerKey,
  makeOrderId,
  tossClientKey,
} from "./toss";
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

async function loadSecret(calendarId: string) {
  if (!isSupabaseConfigured()) return memory.getCalendarBillingSecret(calendarId);
  const { data, error } = await getSupabase()
    .from("calendars")
    .select(
      "id,billing_plan,toss_customer_key,toss_billing_key,billing_card_label,billing_next_charge_at,billing_last_charged_at,billing_last_payment_key,billing_payer_id",
    )
    .eq("id", calendarId)
    .maybeSingle();
  if (error) throw new Error(`이용권 조회 실패: ${error.message}`);
  if (!data?.toss_billing_key || !data.toss_customer_key || !data.billing_plan) return null;
  return {
    calendarId: data.id as string,
    plan: data.billing_plan as BillingPlanId,
    customerKey: data.toss_customer_key as string,
    billingKey: data.toss_billing_key as string,
    cardLabel: (data.billing_card_label as string) ?? "등록 카드",
    nextChargeAt: (data.billing_next_charge_at as string) ?? new Date().toISOString(),
    lastChargedAt: (data.billing_last_charged_at as string) ?? new Date().toISOString(),
    lastPaymentKey: (data.billing_last_payment_key as string) ?? "",
    payerId: (data.billing_payer_id as string) ?? "",
  } satisfies CalendarBillingSecret;
}

async function saveCheckout(record: BillingCheckoutRecord) {
  if (!isSupabaseConfigured()) {
    memory.putBillingCheckout(record);
    return;
  }
  const { error } = await getSupabase().from("billing_checkouts").upsert({
    customer_key: record.customerKey,
    calendar_id: record.calendarId,
    plan: record.plan,
    member_id: record.memberId,
    created_at: record.createdAt,
    completed_at: record.completedAt ?? null,
  });
  if (error) throw new Error(`결제 준비 저장 실패: ${error.message}`);
}

async function loadCheckout(customerKey: string) {
  if (!isSupabaseConfigured()) return memory.getBillingCheckout(customerKey);
  const { data, error } = await getSupabase()
    .from("billing_checkouts")
    .select("customer_key,calendar_id,plan,member_id,created_at,completed_at")
    .eq("customer_key", customerKey)
    .maybeSingle();
  if (error) throw new Error(`결제 준비 조회 실패: ${error.message}`);
  if (!data) return null;
  return {
    customerKey: data.customer_key as string,
    calendarId: data.calendar_id as string,
    plan: data.plan as BillingPlanId,
    memberId: (data.member_id as string) ?? "",
    createdAt: data.created_at as string,
    completedAt: (data.completed_at as string) ?? undefined,
  } satisfies BillingCheckoutRecord;
}

async function markCheckoutDone(customerKey: string) {
  if (!isSupabaseConfigured()) {
    memory.completeBillingCheckout(customerKey);
    return;
  }
  const { error } = await getSupabase()
    .from("billing_checkouts")
    .update({ completed_at: new Date().toISOString() })
    .eq("customer_key", customerKey);
  if (error) throw new Error(`결제 준비 완료 실패: ${error.message}`);
}

async function saveSecret(secret: CalendarBillingSecret) {
  if (!isSupabaseConfigured()) {
    memory.activateCalendarSubscription(secret);
    return;
  }
  const { error } = await getSupabase()
    .from("calendars")
    .update({
      billing_plan: secret.plan,
      billing_selected_at: secret.lastChargedAt,
      toss_customer_key: secret.customerKey,
      toss_billing_key: secret.billingKey,
      billing_card_label: secret.cardLabel,
      billing_next_charge_at: secret.nextChargeAt,
      billing_last_charged_at: secret.lastChargedAt,
      billing_last_payment_key: secret.lastPaymentKey,
      billing_payer_id: secret.payerId,
    })
    .eq("id", secret.calendarId);
  if (error) throw new Error(`이용권 결제 저장 실패: ${error.message}`);
}

async function saveCharge(input: {
  calendarId: string;
  plan: BillingPlanId;
  amount: number;
  orderId: string;
  paymentKey?: string;
  status: "paid" | "failed";
  message?: string;
}) {
  if (!isSupabaseConfigured()) return;
  const { error } = await getSupabase().from("billing_charges").upsert({
    id: nid("chg"),
    calendar_id: input.calendarId,
    plan: input.plan,
    amount: input.amount,
    order_id: input.orderId,
    payment_key: input.paymentKey ?? null,
    status: input.status,
    message: input.message ?? null,
  });
  if (error) throw new Error(`결제 이력 저장 실패: ${error.message}`);
}

async function chargeAndActivate(input: {
  secret: Omit<CalendarBillingSecret, "lastChargedAt" | "lastPaymentKey" | "nextChargeAt"> &
    Partial<Pick<CalendarBillingSecret, "nextChargeAt">>;
  amount: number;
  orderName: string;
  customerName: string;
}) {
  const orderId = makeOrderId(input.secret.calendarId);
  const charged = await chargeBilling({
    billingKey: input.secret.billingKey,
    customerKey: input.secret.customerKey,
    amount: input.amount,
    orderId,
    orderName: input.orderName,
    customerName: input.customerName,
  });
  if ("error" in charged) {
    await saveCharge({
      calendarId: input.secret.calendarId,
      plan: input.secret.plan,
      amount: input.amount,
      orderId,
      status: "failed",
      message: charged.error,
    });
    return { error: charged.error };
  }
  const now = new Date().toISOString();
  const secret: CalendarBillingSecret = {
    ...input.secret,
    lastChargedAt: now,
    lastPaymentKey: charged.data.paymentKey,
    nextChargeAt: addOneMonth(now),
    cardLabel: cardLabel(charged.data.card) || input.secret.cardLabel,
  };
  await saveSecret(secret);
  await saveCharge({
    calendarId: secret.calendarId,
    plan: secret.plan,
    amount: input.amount,
    orderId,
    paymentKey: charged.data.paymentKey,
    status: "paid",
  });
  return { secret };
}

export async function startBillingCheckout(input: {
  calendarId: string;
  planId: string;
  origin: string;
}) {
  if (!isTossConfigured()) {
    return { error: "토스페이먼츠 키가 없습니다. 테스트 키를 환경 변수에 넣어 주세요." };
  }
  const plan = billingPlanById(input.planId);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === input.calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (!isBillableCalendar(calendar)) {
    return { error: "개인 캘린더와 구독 캘린더는 이용권 대상이 아닙니다." };
  }
  if (!canManageCalendarBilling(calendar)) {
    return { error: "이 캘린더의 방장과 부관리자만 이용권을 바꿀 수 있습니다." };
  }
  const me = state.members.find((member) => member.id === state.currentUserId);
  const customerName = me?.name ?? "WeCal";
  const existing = await loadSecret(calendar.id);
  if (existing?.billingKey && existing.plan === plan.id) {
    return {
      mode: "already" as const,
      calendarId: calendar.id,
      plan: plan.id,
      state,
    };
  }
  if (existing?.billingKey) {
    const charged = await chargeAndActivate({
      secret: {
        ...existing,
        plan: plan.id,
        payerId: state.currentUserId,
      },
      amount: plan.price,
      orderName: `WeCal ${plan.name} · ${calendar.name}`,
      customerName,
    });
    if ("error" in charged && charged.error) return { error: charged.error };
    return {
      mode: "charged" as const,
      calendarId: calendar.id,
      plan: plan.id,
      state: await getAppState(),
    };
  }
  const customerKey = makeCustomerKey();
  await saveCheckout({
    customerKey,
    calendarId: calendar.id,
    plan: plan.id,
    memberId: state.currentUserId,
    createdAt: new Date().toISOString(),
  });
  return {
    mode: "card" as const,
    clientKey: tossClientKey(),
    customerKey,
    customerName,
    successUrl: `${input.origin}/billing/toss/success`,
    failUrl: `${input.origin}/billing/toss/fail`,
    calendarId: calendar.id,
    plan: plan.id,
  };
}

export async function getPendingBillingCheckout(input: {
  customerKey: string;
  origin: string;
}) {
  if (!isTossConfigured()) {
    return { error: "토스페이먼츠 키가 없습니다." };
  }
  const checkout = await loadCheckout(input.customerKey);
  if (!checkout || checkout.completedAt) {
    return { error: "결제 준비를 찾지 못했습니다. 이용권 화면에서 다시 결제해 주세요." };
  }
  const state = await getAppState();
  const me =
    state.members.find((member) => member.id === checkout.memberId) ??
    state.members.find((member) => member.id === state.currentUserId);
  return {
    mode: "card" as const,
    clientKey: tossClientKey(),
    customerKey: checkout.customerKey,
    customerName: me?.name ?? "WeCal",
    successUrl: `${input.origin}/billing/toss/success`,
    failUrl: `${input.origin}/billing/toss/fail`,
    calendarId: checkout.calendarId,
    plan: checkout.plan,
  };
}

export async function confirmBillingAuth(input: { authKey: string; customerKey: string }) {
  if (!isTossConfigured()) {
    return { error: "토스페이먼츠 키가 없습니다." };
  }
  if (!input.authKey || !input.customerKey) {
    return { error: "카드 등록 결과가 없습니다. 다시 결제해 주세요." };
  }
  const remembered = !isSupabaseConfigured() ? memory.peekAuthKey(input.authKey) : null;
  if (remembered) {
    return {
      ok: true as const,
      calendarId: remembered.calendarId,
      plan: remembered.plan,
      state: await getAppState(),
    };
  }
  const checkout = await loadCheckout(input.customerKey);
  if (!checkout) {
    return { error: "결제 준비를 찾지 못했습니다. 이용권 화면에서 다시 결제해 주세요." };
  }
  if (checkout.completedAt) {
    return {
      ok: true as const,
      calendarId: checkout.calendarId,
      plan: checkout.plan,
      state: await getAppState(),
    };
  }
  const plan = billingPlanById(checkout.plan);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === checkout.calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  const issued = await issueBillingKey(input.authKey, input.customerKey);
  if ("error" in issued) return { error: issued.error };
  const me = state.members.find((member) => member.id === state.currentUserId);
  const charged = await chargeAndActivate({
    secret: {
      calendarId: calendar.id,
      plan: plan.id,
      customerKey: issued.data.customerKey,
      billingKey: issued.data.billingKey,
      cardLabel: cardLabel(issued.data.card),
      payerId: checkout.memberId || state.currentUserId,
    },
    amount: plan.price,
    orderName: `WeCal ${plan.name} · ${calendar.name}`,
    customerName: me?.name ?? "WeCal",
  });
  if ("error" in charged && charged.error) return { error: charged.error };
  await markCheckoutDone(input.customerKey);
  if (!isSupabaseConfigured()) {
    memory.rememberAuthKey(input.authKey, { calendarId: calendar.id, plan: plan.id });
  }
  return {
    ok: true as const,
    calendarId: calendar.id,
    plan: plan.id,
    state: await getAppState(),
  };
}

export async function renewDueSubscriptions() {
  if (!isTossConfigured()) {
    return { error: "토스페이먼츠 키가 없습니다.", charged: 0, failed: 0 };
  }
  const now = new Date().toISOString();
  const due: CalendarBillingSecret[] = [];
  if (!isSupabaseConfigured()) {
    due.push(...memory.listDueBillingSecrets(now));
  } else {
    const { data, error } = await getSupabase()
      .from("calendars")
      .select(
        "id,billing_plan,toss_customer_key,toss_billing_key,billing_card_label,billing_next_charge_at,billing_last_charged_at,billing_last_payment_key,billing_payer_id",
      )
      .not("toss_billing_key", "is", null)
      .lte("billing_next_charge_at", now);
    if (error) throw new Error(`자동청구 대상 조회 실패: ${error.message}`);
    for (const row of data ?? []) {
      if (!row.toss_billing_key || !row.toss_customer_key || !row.billing_plan) continue;
      due.push({
        calendarId: row.id as string,
        plan: row.billing_plan as BillingPlanId,
        customerKey: row.toss_customer_key as string,
        billingKey: row.toss_billing_key as string,
        cardLabel: (row.billing_card_label as string) ?? "등록 카드",
        nextChargeAt: (row.billing_next_charge_at as string) ?? now,
        lastChargedAt: (row.billing_last_charged_at as string) ?? now,
        lastPaymentKey: (row.billing_last_payment_key as string) ?? "",
        payerId: (row.billing_payer_id as string) ?? "",
      });
    }
  }
  let charged = 0;
  let failed = 0;
  const errors: string[] = [];
  for (const secret of due) {
    const plan = billingPlanById(secret.plan);
    if (!plan) continue;
    const result = await chargeAndActivate({
      secret,
      amount: plan.price,
      orderName: `WeCal ${plan.name}`,
      customerName: "WeCal",
    });
    if ("error" in result && result.error) {
      failed += 1;
      errors.push(`${secret.calendarId}: ${result.error}`);
    } else {
      charged += 1;
    }
  }
  return { ok: true as const, charged, failed, errors };
}
