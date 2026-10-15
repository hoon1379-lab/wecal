import {
  billingKeyAlreadyTried,
  claimTrialBillingKey,
  hasUsedFirstPayment,
  hasUsedTrial,
  markFirstPaid,
  markTrialUsed,
} from "./accounts";
import {
  billingPlanById,
  canManageCalendarBilling,
  chargeAmountForPlan,
  FIRST_PAYMENT_EVENT_LABEL,
  isBillableCalendar,
} from "./billing-plans";
import type { BillingCheckoutRecord, CalendarBillingSecret } from "./billing-records";
import {
  BILLING_DECISION_DAY,
  dueTrialNoticeKinds,
  isBillingTrial,
  noticeCopy,
  trialChargeAt,
  trialElapsedDay,
  trialShouldLapse,
} from "./billing-trial";
import { nid } from "./events";
import { sendPushToMembers } from "./push";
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
import { isOfficerRole, type BillingPlanId } from "./types";

export async function selectCalendarBillingPlan(calendarId: string, planId: string) {
  const plan = billingPlanById(planId);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (!isBillableCalendar(calendar)) {
    return { error: "개인·커플·구독 캘린더는 이용권 대상이 아닙니다." };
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

async function firstChargeQuote(listPrice: number, payerId: string) {
  const firstPayment = !(await hasUsedFirstPayment(payerId));
  return {
    amount: chargeAmountForPlan(listPrice, firstPayment),
    firstPayment,
  };
}

function chargeOrderName(planName: string, calendarName: string | undefined, firstPayment: boolean) {
  const base = calendarName ? `WeCal ${planName} · ${calendarName}` : `WeCal ${planName}`;
  return firstPayment ? `${base} · ${FIRST_PAYMENT_EVENT_LABEL}` : base;
}

async function loadSecret(calendarId: string) {
  if (!isSupabaseConfigured()) return memory.getCalendarBillingSecret(calendarId);
  const { data, error } = await getSupabase()
    .from("calendars")
    .select(
      "id,billing_plan,toss_customer_key,toss_billing_key,billing_card_label,billing_next_charge_at,billing_last_charged_at,billing_last_payment_key,billing_payer_id,billing_trial_started_at,billing_trial_notice_2d_at,billing_trial_notice_1d_at,billing_decision_notice_at,billing_cancel_at,billing_write_locked,billing_lapsed_at",
    )
    .eq("id", calendarId)
    .maybeSingle();
  if (error) throw new Error(`이용권 조회 실패: ${error.message}`);
  if (!data?.toss_billing_key || !data.toss_customer_key || !data.billing_plan) return null;
  return rowToSecret(data as Record<string, unknown>);
}

function rowToSecret(data: Record<string, unknown>): CalendarBillingSecret {
  return {
    calendarId: data.id as string,
    plan: data.billing_plan as BillingPlanId,
    customerKey: data.toss_customer_key as string,
    billingKey: data.toss_billing_key as string,
    cardLabel: (data.billing_card_label as string) ?? "등록 카드",
    nextChargeAt: (data.billing_next_charge_at as string) ?? new Date().toISOString(),
    lastChargedAt: (data.billing_last_charged_at as string) ?? "",
    lastPaymentKey: (data.billing_last_payment_key as string) ?? "",
    payerId: (data.billing_payer_id as string) ?? "",
    trialStartedAt: (data.billing_trial_started_at as string) ?? undefined,
    trialNotice2dAt: (data.billing_trial_notice_2d_at as string) ?? undefined,
    trialNotice1dAt: (data.billing_trial_notice_1d_at as string) ?? undefined,
    decisionNoticeAt: (data.billing_decision_notice_at as string) ?? undefined,
    cancelAt: (data.billing_cancel_at as string) ?? undefined,
    writeLocked: Boolean(data.billing_write_locked),
    lapsedAt: (data.billing_lapsed_at as string) ?? undefined,
  };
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
      billing_selected_at: secret.lastChargedAt || secret.trialStartedAt || new Date().toISOString(),
      toss_customer_key: secret.customerKey,
      toss_billing_key: secret.billingKey,
      billing_card_label: secret.cardLabel,
      billing_next_charge_at: secret.nextChargeAt,
      billing_last_charged_at: secret.lastChargedAt || null,
      billing_last_payment_key: secret.lastPaymentKey || null,
      billing_payer_id: secret.payerId,
      billing_trial_started_at: secret.trialStartedAt || null,
      billing_trial_notice_2d_at: secret.trialNotice2dAt || null,
      billing_trial_notice_1d_at: secret.trialNotice1dAt || null,
      billing_decision_notice_at: secret.decisionNoticeAt || null,
      billing_cancel_at: secret.cancelAt || null,
      billing_write_locked: Boolean(secret.writeLocked),
      billing_lapsed_at: secret.lapsedAt || null,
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
    Partial<Pick<CalendarBillingSecret, "nextChargeAt" | "lastChargedAt">>;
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
  const wasTrial = !input.secret.lastChargedAt && Boolean(input.secret.trialStartedAt);
  const secret: CalendarBillingSecret = {
    ...input.secret,
    lastChargedAt: now,
    lastPaymentKey: charged.data.paymentKey,
    nextChargeAt: addOneMonth(now),
    cardLabel: cardLabel(charged.data.card) || input.secret.cardLabel,
    cancelAt: undefined,
    writeLocked: false,
    lapsedAt: undefined,
  };
  await saveSecret(secret);
  await markFirstPaid(secret.payerId);
  await saveCharge({
    calendarId: secret.calendarId,
    plan: secret.plan,
    amount: input.amount,
    orderId,
    paymentKey: charged.data.paymentKey,
    status: "paid",
  });
  if (wasTrial) {
    const recipients = await trialNoticeRecipients(secret.calendarId, secret.payerId);
    try {
      await sendPushToMembers(recipients, {
        title: "이용권이 결제되었습니다",
        body: "결제 후에는 해당 월 이용권은 환불이 불가능합니다. 다음 달부터 같은 카드로 자동 청구됩니다.",
        url: `/billing?calendar=${encodeURIComponent(secret.calendarId)}&paid=1`,
      });
    } catch {
      // 결제 저장은 남기고 안내 푸시 실패는 무시한다.
    }
  }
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
    return { error: "개인·커플·구독 캘린더는 이용권 대상이 아닙니다." };
  }
  if (!canManageCalendarBilling(calendar)) {
    return { error: "이 캘린더의 방장과 부관리자만 이용권을 바꿀 수 있습니다." };
  }
  const me = state.members.find((member) => member.id === state.currentUserId);
  const customerName = me?.name ?? "WeCal";
  const existing = await loadSecret(calendar.id);
  const trialOpen = Boolean(
    existing?.billingKey && existing.trialStartedAt && !existing.lapsedAt && !existing.lastChargedAt,
  );
  const trialDay =
    existing?.trialStartedAt && trialOpen ? trialElapsedDay(existing.trialStartedAt) : 0;
  if (
    existing?.billingKey &&
    existing.plan === plan.id &&
    existing.lastChargedAt &&
    !existing.lapsedAt
  ) {
    return {
      mode: "already" as const,
      calendarId: calendar.id,
      plan: plan.id,
      state,
    };
  }
  if (trialOpen && existing && trialDay < BILLING_DECISION_DAY) {
    if (existing.plan !== plan.id) {
      await saveSecret({
        ...existing,
        plan: plan.id,
        payerId: state.currentUserId,
      });
    }
    return {
      mode: "trial" as const,
      calendarId: calendar.id,
      plan: plan.id,
      state: await getAppState(),
    };
  }
  if (existing?.billingKey) {
    const quote = await firstChargeQuote(plan.price, state.currentUserId);
    const charged = await chargeAndActivate({
      secret: {
        ...existing,
        plan: plan.id,
        payerId: state.currentUserId,
      },
      amount: quote.amount,
      orderName: chargeOrderName(plan.name, calendar.name, quote.firstPayment),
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
    const state = await getAppState();
    const calendar = state.calendars.find((item) => item.id === remembered.calendarId);
    return {
      ok: true as const,
      trial: calendar ? isBillingTrial(calendar) : true,
      calendarId: remembered.calendarId,
      plan: remembered.plan,
      state,
    };
  }
  const checkout = await loadCheckout(input.customerKey);
  if (!checkout) {
    return { error: "결제 준비를 찾지 못했습니다. 이용권 화면에서 다시 결제해 주세요." };
  }
  if (checkout.completedAt) {
    const state = await getAppState();
    const calendar = state.calendars.find((item) => item.id === checkout.calendarId);
    return {
      ok: true as const,
      trial: calendar ? isBillingTrial(calendar) : true,
      calendarId: checkout.calendarId,
      plan: checkout.plan,
      state,
    };
  }
  const plan = billingPlanById(checkout.plan);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === checkout.calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  const issued = await issueBillingKey(input.authKey, input.customerKey);
  if ("error" in issued) return { error: issued.error };
  const payerId = checkout.memberId || state.currentUserId;
  const me = state.members.find((member) => member.id === payerId);
  const skipTrial =
    (await hasUsedTrial(payerId)) || (await billingKeyAlreadyTried(issued.data.billingKey));

  if (skipTrial) {
    const quote = await firstChargeQuote(plan.price, payerId);
    const charged = await chargeAndActivate({
      secret: {
        calendarId: calendar.id,
        plan: plan.id,
        customerKey: issued.data.customerKey,
        billingKey: issued.data.billingKey,
        cardLabel: cardLabel(issued.data.card),
        payerId,
      },
      amount: quote.amount,
      orderName: chargeOrderName(plan.name, calendar.name, quote.firstPayment),
      customerName: me?.name ?? "WeCal",
    });
    if ("error" in charged && charged.error) return { error: charged.error };
    await markTrialUsed(payerId);
    await claimTrialBillingKey(issued.data.billingKey, payerId);
    await markCheckoutDone(input.customerKey);
    if (!isSupabaseConfigured()) {
      memory.rememberAuthKey(input.authKey, { calendarId: calendar.id, plan: plan.id });
    }
    return {
      ok: true as const,
      trial: false as const,
      calendarId: calendar.id,
      plan: plan.id,
      state: await getAppState(),
    };
  }

  const now = new Date().toISOString();
  const secret: CalendarBillingSecret = {
    calendarId: calendar.id,
    plan: plan.id,
    customerKey: issued.data.customerKey,
    billingKey: issued.data.billingKey,
    cardLabel: cardLabel(issued.data.card),
    payerId,
    trialStartedAt: now,
    lastChargedAt: "",
    lastPaymentKey: "",
    nextChargeAt: trialChargeAt(now),
  };
  await saveSecret(secret);
  await markTrialUsed(payerId);
  await claimTrialBillingKey(issued.data.billingKey, payerId);
  await markCheckoutDone(input.customerKey);
  if (!isSupabaseConfigured()) {
    memory.rememberAuthKey(input.authKey, { calendarId: calendar.id, plan: plan.id });
  }
  return {
    ok: true as const,
    trial: true as const,
    calendarId: calendar.id,
    plan: plan.id,
    chargeAt: secret.nextChargeAt,
    state: await getAppState(),
  };
}

export async function renewDueSubscriptions() {
  const now = new Date();
  const nowIso = now.toISOString();
  const lapsedTrials = await lapseOverdueTrials(now);
  const lapsedCancels = await lapseCanceledSubscriptions(nowIso);
  if (!isTossConfigured()) {
    const notices = await dispatchTrialNotices(now);
    return {
      error: "토스페이먼츠 키가 없습니다.",
      charged: 0,
      failed: 0,
      lapsed: lapsedTrials + lapsedCancels,
      notices: notices.sent,
    };
  }
  const due: CalendarBillingSecret[] = [];
  if (!isSupabaseConfigured()) {
    due.push(...memory.listDueBillingSecrets(nowIso));
  } else {
    const { data, error } = await getSupabase()
      .from("calendars")
      .select(
        "id,billing_plan,toss_customer_key,toss_billing_key,billing_card_label,billing_next_charge_at,billing_last_charged_at,billing_last_payment_key,billing_payer_id,billing_trial_started_at,billing_trial_notice_2d_at,billing_trial_notice_1d_at,billing_decision_notice_at,billing_cancel_at,billing_write_locked,billing_lapsed_at",
      )
      .not("toss_billing_key", "is", null)
      .is("billing_lapsed_at", null)
      .lte("billing_next_charge_at", nowIso);
    if (error) throw new Error(`자동청구 대상 조회 실패: ${error.message}`);
    for (const row of data ?? []) {
      if (!row.toss_billing_key || !row.toss_customer_key || !row.billing_plan) continue;
      due.push(rowToSecret(row as Record<string, unknown>));
    }
  }
  let charged = 0;
  let failed = 0;
  const errors: string[] = [];
  for (const secret of due) {
    if (secret.cancelAt || secret.lapsedAt) continue;
    if (secret.trialStartedAt && !secret.lastChargedAt) continue;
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
  const notices = await dispatchTrialNotices(now);
  return {
    ok: true as const,
    charged,
    failed,
    errors,
    lapsed: lapsedTrials + lapsedCancels,
    notices: notices.sent,
  };
}

export async function chargeSavedBilling(calendarId: string) {
  if (!isTossConfigured()) {
    return { error: "토스페이먼츠 키가 없습니다." };
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (!canManageCalendarBilling(calendar)) {
    return { error: "이 캘린더의 방장과 부관리자만 이용권을 결제할 수 있습니다." };
  }
  const secret = await loadSecret(calendarId);
  if (!secret?.billingKey) {
    return { error: "등록된 카드가 없습니다. 카드를 먼저 등록해 주세요." };
  }
  const plan = billingPlanById(secret.plan);
  if (!plan) return { error: "이용권을 다시 선택해 주세요." };
  const me = state.members.find((member) => member.id === state.currentUserId);
  const quote = await firstChargeQuote(plan.price, state.currentUserId);
  const charged = await chargeAndActivate({
    secret: { ...secret, cancelAt: undefined, lapsedAt: undefined, writeLocked: false },
    amount: quote.amount,
    orderName: chargeOrderName(plan.name, calendar.name, quote.firstPayment),
    customerName: me?.name ?? "WeCal",
  });
  if ("error" in charged && charged.error) return { error: charged.error };
  return {
    ok: true as const,
    mode: "charged" as const,
    calendarId,
    plan: plan.id,
    state: await getAppState(),
  };
}

export async function cancelCalendarBilling(calendarId: string) {
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (!canManageCalendarBilling(calendar)) {
    return { error: "이 캘린더의 방장과 부관리자만 이용권을 해지할 수 있습니다." };
  }
  const secret = await loadSecret(calendarId);
  if (!secret?.lastChargedAt || secret.lapsedAt) {
    return { error: "결제된 이용권이 없습니다." };
  }
  if (secret.cancelAt) {
    return { ok: true as const, already: true as const, state, calendarId };
  }
  await saveSecret({ ...secret, cancelAt: new Date().toISOString() });
  return { ok: true as const, state: await getAppState(), calendarId };
}

async function lapseSecret(secret: CalendarBillingSecret, seats: number, nowIso: string) {
  const lockWrites = seats > 13;
  await saveSecret({
    ...secret,
    lapsedAt: nowIso,
    writeLocked: lockWrites,
    cancelAt: secret.cancelAt || nowIso,
  });
  const recipients = await trialNoticeRecipients(secret.calendarId, secret.payerId);
  try {
    await sendPushToMembers(recipients, {
      title: lockWrites ? "이용권이 만료되어 보기만 가능합니다" : "이용권이 만료되었습니다",
      body: lockWrites
        ? "13명을 넘는 모임은 방장·부관리자·멤버 모두 보기만 할 수 있습니다. 이후 일정 권한은 이용권을 결제하면 다시 열립니다."
        : "유료 권한이 회수되었습니다. 13명까지는 무료로 일정을 볼 수 있습니다.",
      url: `/billing?calendar=${encodeURIComponent(secret.calendarId)}`,
    });
  } catch {
    // 권한 회수는 남기고 안내 푸시 실패는 무시한다.
  }
}

async function seatCountFor(calendarId: string) {
  if (!isSupabaseConfigured()) return memory.calendarSeatCount(calendarId);
  const { data, error } = await getSupabase()
    .from("calendar_members")
    .select("role")
    .eq("calendar_id", calendarId);
  if (error) throw new Error(`멤버 수 조회 실패: ${error.message}`);
  return (data ?? []).filter((row) => row.role !== "VIEWER").length;
}

async function lapseOverdueTrials(now: Date) {
  const secrets = await listTrialSecrets();
  let count = 0;
  const nowIso = now.toISOString();
  for (const secret of secrets) {
    if (!secret.trialStartedAt || secret.lastChargedAt || secret.lapsedAt) continue;
    if (!trialShouldLapse(secret.trialStartedAt, now)) continue;
    await lapseSecret(secret, await seatCountFor(secret.calendarId), nowIso);
    count += 1;
  }
  return count;
}

async function lapseCanceledSubscriptions(nowIso: string) {
  const secrets = isSupabaseConfigured()
    ? await listCanceledDue(nowIso)
    : memory.listDueBillingSecrets(nowIso).filter((item) => item.cancelAt && item.lastChargedAt);
  let count = 0;
  for (const secret of secrets) {
    if (!secret.cancelAt || secret.lapsedAt) continue;
    await lapseSecret(secret, await seatCountFor(secret.calendarId), nowIso);
    count += 1;
  }
  return count;
}

async function listCanceledDue(nowIso: string) {
  const { data, error } = await getSupabase()
    .from("calendars")
    .select(
      "id,billing_plan,toss_customer_key,toss_billing_key,billing_card_label,billing_next_charge_at,billing_last_charged_at,billing_last_payment_key,billing_payer_id,billing_trial_started_at,billing_trial_notice_2d_at,billing_trial_notice_1d_at,billing_decision_notice_at,billing_cancel_at,billing_write_locked,billing_lapsed_at",
    )
    .not("billing_cancel_at", "is", null)
    .is("billing_lapsed_at", null)
    .lte("billing_next_charge_at", nowIso);
  if (error) throw new Error(`해지 만료 조회 실패: ${error.message}`);
  return (data ?? [])
    .filter((row) => row.toss_billing_key && row.billing_plan)
    .map((row) => rowToSecret(row as Record<string, unknown>));
}

async function trialNoticeRecipients(calendarId: string, payerId: string) {
  const ids = new Set<string>();
  if (payerId) ids.add(payerId);
  if (!isSupabaseConfigured()) {
    return memory.billingNoticeMemberIds(calendarId, payerId);
  }
  const { data } = await getSupabase()
    .from("calendar_members")
    .select("member_id,role")
    .eq("calendar_id", calendarId);
  for (const row of data ?? []) {
    if (isOfficerRole((row.role as "OWNER" | "ADMIN" | "MEMBER" | "VIEWER") ?? "MEMBER")) {
      ids.add(row.member_id as string);
    }
  }
  return [...ids];
}

async function listTrialSecrets() {
  if (!isSupabaseConfigured()) return memory.listTrialBillingSecrets();
  const { data, error } = await getSupabase()
    .from("calendars")
    .select(
      "id,billing_plan,toss_customer_key,toss_billing_key,billing_card_label,billing_next_charge_at,billing_last_charged_at,billing_last_payment_key,billing_payer_id,billing_trial_started_at,billing_trial_notice_2d_at,billing_trial_notice_1d_at,billing_decision_notice_at,billing_cancel_at,billing_write_locked,billing_lapsed_at",
    )
    .not("toss_billing_key", "is", null)
    .is("billing_last_charged_at", null)
    .is("billing_lapsed_at", null);
  if (error) throw new Error(`체험 알림 대상 조회 실패: ${error.message}`);
  return (data ?? [])
    .filter((row) => row.toss_billing_key && row.toss_customer_key && row.billing_plan)
    .map((row) => rowToSecret(row as Record<string, unknown>));
}

export async function dispatchTrialNotices(now = new Date()) {
  const secrets = await listTrialSecrets();
  let sent = 0;
  for (const secret of secrets) {
    if (!secret.trialStartedAt || secret.lastChargedAt || secret.lapsedAt) continue;
    const kinds = dueTrialNoticeKinds(secret.trialStartedAt, now);
    let next = secret;
    for (const kind of kinds) {
      const already =
        kind === "2d"
          ? next.trialNotice2dAt
          : kind === "1d"
            ? next.trialNotice1dAt
            : next.decisionNoticeAt;
      if (already) continue;
      const copy = noticeCopy(kind);
      const recipients = await trialNoticeRecipients(secret.calendarId, secret.payerId);
      let delivered = 0;
      try {
        delivered = (
          await sendPushToMembers(recipients, {
            title: copy.title,
            body: copy.body,
            url: `/billing?calendar=${encodeURIComponent(secret.calendarId)}`,
            tag: `wecal-trial:${secret.calendarId}:${kind}`,
          })
        ).sent;
      } catch {
        delivered = 0;
      }
      if (delivered < 1) continue;
      const stamped = now.toISOString();
      next =
        kind === "2d"
          ? { ...next, trialNotice2dAt: stamped }
          : kind === "1d"
            ? { ...next, trialNotice1dAt: stamped }
            : { ...next, decisionNoticeAt: stamped };
      sent += 1;
    }
    if (next !== secret) await saveSecret(next);
  }
  return { sent };
}
