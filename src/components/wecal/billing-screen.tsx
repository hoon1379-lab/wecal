"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Minus, Sparkles, Ban, Lock, Circle, CircleDot } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  BILLING_PLANS,
  FIRST_PAYMENT_DISCOUNT_WON,
  FIRST_PAYMENT_EVENT_LABEL,
  FREE_PLAN,
  PLAN_COMPARE_ROWS,
  billableMemberCount,
  billingPlanById,
  calendarPlanStatus,
  canManageCalendarBilling,
  firstPaymentPrice,
  formatWon,
  hasPaidBenefits,
  isBillableCalendar,
  type BillingPlan,
} from "@/lib/billing-plans";
import {
  FirstPaymentPrice,
  firstPaymentSummary,
  firstPaymentTone,
} from "@/components/wecal/first-payment-price";
import {
  BILLING_TRIAL_DAYS,
  isBillingCanceling,
  isBillingTrial,
  isBillingWriteLocked,
  PAID_PLAN_SCOPE_NOTICE,
  REFUND_NOTICE,
  TRIAL_CALENDAR_LIMIT,
  TRIAL_SCOPE_NOTICE,
  trialElapsedDay,
  trialNeedsDecision,
} from "@/lib/billing-trial";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { formatKstLong } from "@/lib/format";
import {
  ROLE_LABEL,
  TYPE_LABEL,
  type AppState,
  type BillingPlanId,
  type Calendar,
} from "@/lib/types";
import { cn } from "@/lib/utils";

function nextChargeLabel(iso?: string) {
  if (iso) return formatKstLong(iso);
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  return formatKstLong(next.toISOString());
}

export function BillingScreen({
  state,
  focusCalendarId,
  paid,
  trial,
}: {
  state: AppState;
  focusCalendarId?: string;
  paid?: boolean;
  trial?: boolean;
}) {
  const router = useRouter();
  const billable = useMemo(
    () => state.calendars.filter((calendar) => isBillableCalendar(calendar)),
    [state.calendars],
  );
  const skipped = state.calendars.filter((calendar) => !isBillableCalendar(calendar));
  const focused =
    billable.find((calendar) => calendar.id === focusCalendarId) ?? billable[0] ?? null;
  const [calendarId, setCalendarId] = useState(focused?.id ?? "");
  const [selectedId, setSelectedId] = useState<BillingPlanId>(
    focused?.billingPlan ?? "seat4",
  );
  const [step, setStep] = useState<"pick" | "review" | "done">(paid || trial ? "done" : "pick");
  const [calendars, setCalendars] = useState(state.calendars);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [cancelAsk, setCancelAsk] = useState<Calendar | null>(null);
  const [error, setError] = useState("");
  const selected = billingPlanById(selectedId) ?? BILLING_PLANS[0];
  const target = calendars.find((calendar) => calendar.id === calendarId) ?? focused;

  function applyState(next?: AppState) {
    if (next) setCalendars(next.calendars);
    router.refresh();
  }

  async function payNow(calendar: Calendar) {
    setBusyId(calendar.id);
    setError("");
    const response = await fetch("/api/v1/billing/charge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id }),
    });
    const json = (await response.json()) as { error?: string; state?: AppState };
    setBusyId("");
    if (!response.ok) {
      const message = json.error ?? "결제를 진행하지 못했습니다.";
      setError(message);
      toast.error(message);
      return;
    }
    applyState(json.state);
    setCalendarId(calendar.id);
    setStep("done");
    toast.success("이용권이 결제되었습니다.");
  }

  async function cancelPlan(calendar: Calendar) {
    setBusyId(calendar.id);
    setError("");
    const response = await fetch("/api/v1/billing/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id }),
    });
    const json = (await response.json()) as { error?: string; state?: AppState };
    setBusyId("");
    setCancelAsk(null);
    if (!response.ok) {
      const message = json.error ?? "이용권을 해지하지 못했습니다.";
      setError(message);
      toast.error(message);
      return;
    }
    applyState(json.state);
    toast.success("이용권 해지를 예약했습니다. 이달 만료일까지는 그대로 쓸 수 있습니다.");
  }

  function choose(calendar: Calendar, planId: BillingPlanId) {
    setCalendarId(calendar.id);
    setSelectedId(planId);
    setError("");
    setStep("review");
  }

  async function confirm() {
    if (!target) {
      setError("이용권을 적용할 캘린더를 선택해 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    const response = await fetch("/api/v1/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan: selected.id,
        calendarId: target.id,
        origin: window.location.origin,
      }),
    });
    const json = (await response.json()) as {
      error?: string;
      mode?: "card" | "charged" | "already" | "trial";
      state?: AppState;
      clientKey?: string;
      customerKey?: string;
      customerName?: string;
      successUrl?: string;
      failUrl?: string;
    };
    if (!response.ok) {
      const message = json.error ?? "결제를 시작하지 못했습니다.";
      setSaving(false);
      setError(message);
      toast.error(message);
      return;
    }
    if (json.state) setCalendars(json.state.calendars);
    if (json.mode === "charged" || json.mode === "already" || json.mode === "trial") {
      setSaving(false);
      setStep("done");
      router.refresh();
      return;
    }
    window.location.assign("/billing/toss/start");
  }

  return (
    <main className="flex min-h-screen flex-col bg-white text-[#202124]">
      <header className="mx-auto flex w-full max-w-4xl items-center px-5 pt-4">
        <WeCalMark
          href="/app"
          subtitle="모임·그룹 특화 공유 캘린더"
          className="text-sm font-medium"
          iconClassName="size-4"
        />
      </header>

      <div className="mx-auto w-full max-w-4xl flex-1 px-5 pt-3 pb-16">
        {step === "pick" ? (
          <PickStep
            calendars={billable.map(
              (calendar) => calendars.find((item) => item.id === calendar.id) ?? calendar,
            )}
            skipped={skipped}
            trialUsed={state.trialUsed}
            firstPaymentUsed={state.firstPaymentUsed}
            focusCalendarId={focusCalendarId}
            onChoose={choose}
            busyId={busyId}
            onPayNow={payNow}
            onAskCancel={setCancelAsk}
          />
        ) : null}
        {step === "review" && target ? (
          <ReviewStep
            calendar={target}
            plan={selected}
            error={error}
            trialFlow={offersTrial(target, state.trialUsed)}
            firstPayment={!state.firstPaymentUsed && !target.billingLastChargedAt}
          />
        ) : null}
        {step === "done" && target ? (
          <DoneStep
            calendar={target}
            plan={selected}
            startedTrial={trial || isBillingTrial(target)}
            firstPayment={!state.firstPaymentUsed && !target.billingLastChargedAt}
            busy={busyId === target.id}
            onPayNow={payNow}
            onAskCancel={setCancelAsk}
          />
        ) : null}
      </div>

      <AlertDialog open={Boolean(cancelAsk)} onOpenChange={(open) => !open && setCancelAsk(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이용권을 해지할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              취소해도 이달 만료일까지는 그대로 쓸 수 있습니다. 다음 결제일 이후에는 권한이
              회수되고, 13명을 넘는 모임은 방장·부관리자·멤버 모두 보기만 할 수 있습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>닫기</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#d93025] hover:bg-[#d93025]/90"
              onClick={() => cancelAsk && void cancelPlan(cancelAsk)}
            >
              이용권 취소
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {step === "done" ? (
        <div className="border-t border-[#dadce0] px-5 py-4">
              <div className="mx-auto flex max-w-4xl justify-end">
            <Link
              href="/app"
              className="inline-flex h-12 items-center rounded-full bg-[#1a73e8] px-6 text-sm font-medium text-white"
            >
              캘린더로 돌아가기
            </Link>
          </div>
        </div>
      ) : step === "review" ? (
        <div className="sticky bottom-0 border-t border-[#dadce0] bg-white px-5 py-4">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
            <div className="min-w-0 break-keep">
              <p className="truncate text-sm text-[#5f6368]">
                {target?.name} · {selected.name}
              </p>
              {target && offersTrial(target, state.trialUsed) ? (
                <>
                  <p className="text-base">지금은 0원</p>
                  <p className={cn("text-sm font-semibold", firstPaymentTone.text)}>
                    첫결제 {formatWon(firstPaymentPrice(selected.price))}
                  </p>
                  <p className="text-xs text-[#5f6368]">
                    기존 {formatWon(selected.price)} · {formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인
                  </p>
                </>
              ) : !state.firstPaymentUsed && !target?.billingLastChargedAt ? (
                <>
                  <p className={cn("text-base font-semibold", firstPaymentTone.text)}>
                    {FIRST_PAYMENT_EVENT_LABEL} {formatWon(firstPaymentPrice(selected.price))}
                  </p>
                  <p className="text-xs text-[#5f6368]">
                    기존 {formatWon(selected.price)} · {formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인
                  </p>
                </>
              ) : (
                <p className="text-lg">{formatWon(selected.price)} / 월</p>
              )}
              {error ? <p className="mt-1 text-sm text-[#d93025]">{error}</p> : null}
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                className="h-12 rounded-full px-4 text-sm font-medium text-[#1a73e8]"
                onClick={() => setStep("pick")}
              >
                뒤로
              </button>
              <button
                type="button"
                className="h-12 rounded-full bg-[#1a73e8] px-6 text-sm font-medium text-white disabled:opacity-60"
                disabled={saving || !target || !canManageCalendarBilling(target)}
                onClick={() => void confirm()}
              >
                {saving
                  ? "카드 등록창 여는 중..."
                  : target && (isBillingWriteLocked(target) || trialNeedsDecision(target))
                    ? `${payCta(selected.price, !state.firstPaymentUsed && !target.billingLastChargedAt)} 지금 결제하기`
                    : target && hasPaidBenefits(target) && !isBillingTrial(target)
                      ? `${formatWon(selected.price)} 결제하기`
                      : state.trialUsed
                        ? `${payCta(selected.price, !state.firstPaymentUsed)} 카드 등록하고 결제`
                        : "카드 등록하고 10일 무료 체험"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function offersTrial(calendar: Calendar, trialUsed: boolean) {
  if (isBillingTrial(calendar)) return true;
  if (trialUsed || calendar.billingLastChargedAt || isBillingWriteLocked(calendar)) return false;
  return true;
}

function payCta(listPrice: number, firstPayment: boolean) {
  return firstPayment ? formatWon(firstPaymentPrice(listPrice)) : formatWon(listPrice);
}

function PickStep({
  calendars,
  skipped,
  trialUsed,
  firstPaymentUsed,
  focusCalendarId,
  onChoose,
  busyId,
  onPayNow,
  onAskCancel,
}: {
  calendars: Calendar[];
  skipped: Calendar[];
  trialUsed: boolean;
  firstPaymentUsed: boolean;
  focusCalendarId?: string;
  onChoose: (calendar: Calendar, planId: BillingPlanId) => void;
  busyId: string;
  onPayNow: (calendar: Calendar) => void;
  onAskCancel: (calendar: Calendar) => void;
}) {
  const trialCalendar = calendars.find((calendar) => isBillingTrial(calendar)) ?? null;
  const defaultUnlockId = trialCalendar
    ? trialCalendar.id
    : focusCalendarId && calendars.some((calendar) => calendar.id === focusCalendarId)
      ? focusCalendarId
      : (calendars.find((calendar) => canManageCalendarBilling(calendar))?.id ??
        calendars[0]?.id ??
        "");
  const [unlockId, setUnlockId] = useState(defaultUnlockId);

  return (
    <section>
      <FirstPaymentEventBanner used={firstPaymentUsed} />
      <TrialEventBanner trialUsed={trialUsed} trialCalendarName={trialCalendar?.name} />
      <CompareTable />
      <p className="mt-2 text-center text-sm text-[#5f6368]">
        13명까지는 무료입니다. 카톡 콕콕이 필요하면 기능을 해제할 캘린더를 {TRIAL_CALENDAR_LIMIT}개
        고르고, 계정당 1회 10일 무료 체험으로 먼저 켭니다. 소모임 콕콕권·방장 콕콕권·회장 콕콕권도
        고른 그 캘린더에만 적용됩니다. 이미 쓴 계정은 카드 등록 후 바로 결제됩니다. 멤버는 내지
        않습니다.
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-[#137333] bg-white ring-1 ring-[#137333]">
          <div className="p-3">
            <p className="text-[11px] font-semibold text-[#137333]">13명까지 기본</p>
            <h2 className="mt-0.5 text-lg font-medium">{FREE_PLAN.name}</h2>
            <p className="mt-0.5 text-xs text-[#5f6368]">{FREE_PLAN.tagline}</p>
            <p className="mt-2 flex items-end gap-1">
              <span className="text-[28px] leading-none tracking-tight">0원</span>
              <span className="mb-0.5 text-xs text-[#5f6368]">/ 월</span>
            </p>
            <p className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-[#137333]">
              <Check className="size-3.5" />
              포함
            </p>
            <ul className="mt-1 space-y-1 text-xs">
              {FREE_PLAN.highlights.map((item) => (
                <li key={item} className="flex items-start gap-1.5">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-[#137333]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 flex items-center gap-1 text-[11px] font-semibold text-[#c5221f]">
              <Ban className="size-3.5" />
              제한
            </p>
            <ul className="mt-1 space-y-1 text-xs text-[#5f6368]">
              {FREE_PLAN.limits.map((item) => (
                <li key={item} className="flex items-start gap-1.5">
                  <Minus className="mt-0.5 size-3.5 shrink-0 text-[#c5221f]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>
        {BILLING_PLANS.map((plan) => (
          <article
            key={plan.id}
            className="rounded-2xl border border-[#dadce0] bg-white"
          >
            <div className="p-3">
              <p className="text-[11px] font-medium text-[#1967d2]">{plan.audience}</p>
              <h2 className="mt-0.5 text-lg leading-snug font-medium">{plan.name}</h2>
              <p className="mt-0.5 text-xs text-[#5f6368]">{plan.tagline}</p>
              {firstPaymentUsed ? (
                <p className="mt-2 flex items-end gap-1">
                  <span className="text-[28px] leading-none tracking-tight">{formatWon(plan.price)}</span>
                  <span className="mb-0.5 text-xs text-[#5f6368]">/ 월</span>
                </p>
              ) : (
                <FirstPaymentPrice listPrice={plan.price} compact />
              )}
              <p className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-[#188038]">
                <Sparkles className="size-3.5" />
                장점
              </p>
              <ul className="mt-1 space-y-1 rounded-xl bg-[#e6f4ea] p-2 text-xs">
                {plan.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-[#137333]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>

      <h2 className="mt-7 text-lg font-medium">기능을 해제할 캘린더</h2>
      <p className="mt-1 text-sm text-[#5f6368]">
        {TRIAL_SCOPE_NOTICE} {PAID_PLAN_SCOPE_NOTICE} 14번째 초대부터는 방장 콕콕권이 필요합니다.
      </p>
      <div className="mt-3 space-y-2.5" role="radiogroup" aria-label="기능을 해제할 캘린더">
        {calendars.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#dadce0] p-3 text-sm text-[#5f6368]">
            이용권 대상 캘린더가 없습니다. 개인·커플·구독 캘린더는 결제하지 않습니다.
          </p>
        ) : (
          calendars.map((calendar) => (
            <CalendarBillingCard
              key={calendar.id}
              calendar={calendar}
              focused={calendar.id === focusCalendarId}
              selected={calendar.id === unlockId}
              onSelect={() => setUnlockId(calendar.id)}
              trialUsed={trialUsed}
              firstPaymentUsed={firstPaymentUsed}
              trialCalendarName={
                trialCalendar && trialCalendar.id !== calendar.id ? trialCalendar.name : undefined
              }
              onChoose={onChoose}
              busy={busyId === calendar.id}
              onPayNow={onPayNow}
              onAskCancel={onAskCancel}
            />
          ))
        )}
      </div>

      {skipped.length ? (
        <p className="mt-4 text-xs text-[#5f6368]">
          이용권 대상 아님: {skipped.map((calendar) => calendar.name).join(" · ")}
        </p>
      ) : null}
    </section>
  );
}

function calendarUnlockHint({
  selected,
  unlocked,
  trial,
  trialUsed,
  trialCalendarName,
}: {
  selected: boolean;
  unlocked: boolean;
  trial: boolean;
  trialUsed: boolean;
  trialCalendarName?: string;
}) {
  if (unlocked) {
    if (!selected) return "";
    return trial
      ? `무료 체험은 이 캘린더 ${TRIAL_CALENDAR_LIMIT}개에만 적용 중입니다. 소모임 콕콕권·방장 콕콕권·회장 콕콕권도 이 캘린더에서만 쓸 수 있습니다.`
      : "소모임 콕콕권·방장 콕콕권·회장 콕콕권은 고른 이 캘린더에만 적용됩니다.";
  }
  if (trialCalendarName) {
    return selected
      ? `무료 체험은 「${trialCalendarName}」에서 쓰고 있습니다. 아래에서 고른 이용권은 이 캘린더에만 바로 결제됩니다.`
      : `무료 체험은 「${trialCalendarName}」에서 쓰고 있습니다. 이 캘린더를 고르면 소모임·방장·회장 콕콕권을 이 캘린더만 따로 결제합니다.`;
  }
  if (trialUsed) {
    return selected
      ? "무료 체험은 이미 사용했습니다. 아래에서 고른 이용권은 이 캘린더에만 바로 결제됩니다."
      : "무료 체험은 이미 사용했습니다. 이 캘린더를 고르면 소모임·방장·회장 콕콕권을 이 캘린더만 결제합니다.";
  }
  return selected
    ? `이 캘린더에서 기능을 해제합니다. 10일 무료 체험은 캘린더 ${TRIAL_CALENDAR_LIMIT}개만 활용할 수 있으며, 소모임 콕콕권·방장 콕콕권·회장 콕콕권도 이 캘린더에만 적용됩니다.`
    : `이 캘린더를 선택하면 10일 무료 체험으로 기능을 해제합니다. 체험은 캘린더 ${TRIAL_CALENDAR_LIMIT}개만 가능합니다.`;
}

function CalendarBillingCard({
  calendar,
  focused,
  selected,
  onSelect,
  trialUsed,
  firstPaymentUsed,
  trialCalendarName,
  onChoose,
  busy,
  onPayNow,
  onAskCancel,
}: {
  calendar: Calendar;
  focused?: boolean;
  selected: boolean;
  onSelect: () => void;
  trialUsed: boolean;
  firstPaymentUsed: boolean;
  trialCalendarName?: string;
  onChoose: (calendar: Calendar, planId: BillingPlanId) => void;
  busy: boolean;
  onPayNow: (calendar: Calendar) => void;
  onAskCancel: (calendar: Calendar) => void;
}) {
  const status = calendarPlanStatus(calendar);
  const officer = canManageCalendarBilling(calendar);
  const current = billingPlanById(status.current);
  const need = billingPlanById(status.need);
  const seats = status.seats || billableMemberCount(calendar);
  const locked = isBillingWriteLocked(calendar);
  const canceling = isBillingCanceling(calendar);
  const trial = isBillingTrial(calendar);
  const decide = trialNeedsDecision(calendar);
  const paid = hasPaidBenefits(calendar) && !trial;
  const unlocked = trial || paid || locked;
  const showPlans = officer && (selected || unlocked);
  const canPaySaved = officer && Boolean(calendar.billingCardLabel) && (trial || locked);
  const canCancel = officer && paid && !canceling;
  const scopeHint = officer
    ? calendarUnlockHint({ selected, unlocked, trial, trialUsed, trialCalendarName })
    : "";

  return (
    <article
      className={cn(
        "rounded-2xl border bg-white p-3",
        selected
          ? "border-[#1a73e8] ring-1 ring-[#1a73e8]"
          : focused
            ? "border-[#1a73e8]"
            : "border-[#dadce0]",
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className="flex w-full items-start gap-3 text-left"
      >
        <span
          className={cn("mt-0.5 shrink-0", selected ? "text-[#1a73e8]" : "text-[#80868b]")}
          aria-hidden
        >
          {selected ? <CircleDot className="size-5" /> : <Circle className="size-5" />}
        </span>
        <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: calendar.color }} />
              <p className="truncate font-medium">{calendar.name}</p>
            </div>
            <p className="mt-1 text-xs text-[#5f6368]">
              {TYPE_LABEL[calendar.type]} · 내 권한 {ROLE_LABEL[calendar.role]} · 유료 정원 {seats}명
            </p>
          </div>
          <span
            className={cn(
              "max-w-[11rem] shrink-0 rounded-full px-2.5 py-1 text-center text-xs leading-snug font-medium",
              locked
                ? "bg-[#fce8e6] text-[#c5221f]"
                : canceling
                  ? "bg-[#fff3e0] text-[#b06000]"
                  : trial
                    ? "bg-[#fff3e0] text-[#b06000]"
                    : paid
                      ? "bg-[#e8f0fe] text-[#1967d2]"
                      : status.need
                        ? "bg-[#fce8e6] text-[#c5221f]"
                        : "bg-[#e6f4ea] text-[#137333]",
            )}
          >
            {locked
              ? "보기만 가능"
              : canceling
                ? `${current?.name ?? "이용권"} 해지 예약`
                : trial
                  ? `${current?.name} 체험 ${trialElapsedDay(calendar.billingTrialStartedAt ?? "")}일차`
                  : paid
                    ? `${current?.name} 이용 중`
                    : status.need
                      ? `${need?.name} 필요`
                      : "무료"}
          </span>
        </div>
      </button>
      {scopeHint ? <p className="mt-2 pl-8 text-xs leading-5 text-[#5f6368]">{scopeHint}</p> : null}
      {locked ? (
        <p className="mt-2 pl-8 text-xs leading-5 text-[#c5221f]">
          13명을 넘는 모임은 이용권이 없어 방장·부관리자·멤버 모두 보기만 할 수 있습니다. 이후
          일정 권한은 결제하면 다시 열립니다.
        </p>
      ) : null}
      {canceling && calendar.billingNextChargeAt ? (
        <p className="mt-2 pl-8 text-xs leading-5 text-[#b06000]">
          이달 만료일 {formatKstLong(calendar.billingNextChargeAt)}까지는 그대로 쓸 수 있습니다.
          다음 결제일 이후에는 권한이 회수됩니다.
        </p>
      ) : null}
      {decide ? (
        <p className="mt-2 pl-8 text-xs leading-5 text-[#b06000]">
          11일차입니다. 지금 결제하면 이용권이 이어지고, 반응이 없으면 권한이 회수됩니다.
        </p>
      ) : null}
      {officer ? (
        showPlans ? (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2 pl-8">
              {BILLING_PLANS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onChoose(calendar, plan.id)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left",
                    calendar.billingPlan === plan.id
                      ? "border-[#1a73e8] ring-1 ring-[#1a73e8]"
                      : "border-[#dadce0]",
                  )}
                >
                  <span className="block text-xs leading-snug font-medium">
                    {plan.name}
                    {firstPaymentUsed || calendar.billingLastChargedAt ? (
                      <span className="mt-0.5 block font-normal text-[#5f6368]">
                        {formatWon(plan.price)}
                      </span>
                    ) : (
                      <span className="mt-0.5 block font-normal">
                        <span className="text-[#80868b] line-through">{formatWon(plan.price)}</span>
                        <span className={cn("mt-0.5 block font-semibold", firstPaymentTone.text)}>
                          {formatWon(firstPaymentPrice(plan.price))}
                          <span className="ml-1 font-normal">
                            · {formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인
                          </span>
                        </span>
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
            {canPaySaved || canCancel ? (
              <div className="mt-3 flex flex-wrap gap-2 pl-8">
                {canPaySaved ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onPayNow(calendar)}
                    className="h-10 rounded-full bg-[#1a73e8] px-4 text-sm font-medium text-white disabled:opacity-60"
                  >
                    {busy ? "결제 중..." : "지금 결제하기"}
                  </button>
                ) : null}
                {canCancel ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAskCancel(calendar)}
                    className="h-10 rounded-full border border-[#d93025] px-4 text-sm font-medium text-[#d93025] disabled:opacity-60"
                  >
                    이용권 취소
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="mt-3 pl-8 text-sm font-medium text-[#1a73e8]">지정할 캘린더로 선택</p>
        )
      ) : (
        <p className="mt-3 pl-8 text-sm text-[#5f6368]">
          이 캘린더에서는 {ROLE_LABEL[calendar.role]}입니다. 이용권은 방장·부관리자가 이
          캘린더에만 결제합니다. 일반 멤버는 요금이 나가지 않습니다.
        </p>
      )}
    </article>
  );
}

function ReviewStep({
  calendar,
  plan,
  error,
  trialFlow,
  firstPayment,
}: {
  calendar: Calendar;
  plan: BillingPlan;
  error: string;
  trialFlow: boolean;
  firstPayment: boolean;
}) {
  return (
    <section>
      {firstPayment ? <FirstPaymentEventBanner used={false} /> : null}
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">
        {trialFlow ? "10일 무료 체험" : "결제 확인"}
      </h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {trialFlow
          ? `${plan.name}을 「${calendar.name}」에서 ${BILLING_TRIAL_DAYS}일 동안 먼저 씁니다. 무료 체험은 계정당 1회, 캘린더 ${TRIAL_CALENDAR_LIMIT}개입니다. 소모임 콕콕권·방장 콕콕권·회장 콕콕권도 고른 이 캘린더에만 적용됩니다. 지금은 결제되지 않고, 카드를 미리 등록합니다. 11일차에 진행 여부를 결정하고, 결제하지 않으면 권한이 회수됩니다.`
          : `${plan.name}은 「${calendar.name}」에만 적용됩니다. 소모임 콕콕권, 방장 콕콕권, 회장 콕콕권은 선택한 그 캘린더에서만 쓸 수 있습니다. ${
              firstPayment
                ? `${FIRST_PAYMENT_EVENT_LABEL}로 기존 ${formatWon(plan.price)}에서 ${formatWon(FIRST_PAYMENT_DISCOUNT_WON)}을 깎아 ${formatWon(firstPaymentPrice(plan.price))}이 결제됩니다. 다음 달부터는 ${formatWon(plan.price)}입니다.`
                : `등록 카드로 ${formatWon(plan.price)}이 결제됩니다.`
            } 무료 체험은 계정당 1회·캘린더 ${TRIAL_CALENDAR_LIMIT}개라서 이미 쓴 계정은 바로 청구됩니다.`}
        {plan.id === "seat4" ? " 14명부터는 방장 콕콕권이 필요합니다." : ""}
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#dadce0] px-4 py-3">
          <p className="text-xs font-medium text-[#5f6368]">무료</p>
          <p className="mt-1 text-sm">일정·투표·회비 보기 · 13명 초대 · 콕콕 잠김</p>
        </div>
        <div className="rounded-2xl border border-[#1a73e8] px-4 py-3 ring-1 ring-[#1a73e8]">
          <p className="text-xs font-medium text-[#1967d2]">{plan.name}</p>
          <p className="mt-1 text-sm">
            투표·회비 콕콕 · {plan.audience} ·{" "}
            {firstPayment ? firstPaymentSummary(plan.price) : formatWon(plan.price)}
          </p>
        </div>
      </div>
      <dl className="mt-8 divide-y divide-[#dadce0] border-y border-[#dadce0] text-sm">
        <Row label="캘린더" value={calendar.name} />
        <Row label="적용 범위" value={`「${calendar.name}」만 · 다른 캘린더는 따로 고름`} />
        <Row label="내 권한" value={ROLE_LABEL[calendar.role]} />
        <Row label="이용권" value={plan.name} />
        <Row label="대상" value={plan.audience} />
        {trialFlow ? (
          <>
            <Row label="체험" value={`${BILLING_TRIAL_DAYS}일 무료 · 캘린더 ${TRIAL_CALENDAR_LIMIT}개`} />
            <Row
              label="결정일"
              value={
                calendar.billingNextChargeAt
                  ? formatKstLong(calendar.billingNextChargeAt)
                  : "카드 등록일로부터 10일 뒤 (11일차)"
              }
            />
            <Row
              label="금액"
              value={
                firstPayment
                  ? `지금은 0원 · 첫결제는 ${firstPaymentSummary(plan.price)}`
                  : `지금은 0원 · 11일차에 ${formatWon(plan.price)} 결제 여부 결정`
              }
            />
          </>
        ) : (
          <>
            <Row label="결제 주기" value="매월" />
            <Row label="다음 결제일" value={nextChargeLabel(calendar.billingNextChargeAt)} />
            {firstPayment ? (
              <>
                <Row label="이벤트" value={FIRST_PAYMENT_EVENT_LABEL} />
                <Row label="기존 가격" value={formatWon(plan.price)} />
                <Row label="할인 금액" value={`${formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인`} />
                <Row label="첫결제" value={formatWon(firstPaymentPrice(plan.price))} />
                <Row label="다음 달부터" value={`${formatWon(plan.price)} / 월`} />
              </>
            ) : (
              <Row label="금액" value={`${formatWon(plan.price)} / 월`} />
            )}
          </>
        )}
      </dl>
      <RefundNote />
      <div className="mt-8 rounded-2xl bg-[#e6f4ea] p-4">
        <p className="flex items-center gap-1 text-sm font-semibold text-[#188038]">
          <Sparkles className="size-4" />
          이 이용권 장점
        </p>
        <ul className="mt-3 space-y-2 text-sm">
          {plan.highlights.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-[#137333]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-8 text-xs leading-5 text-[#5f6368]">
        {trialFlow
          ? "카드를 등록하면 토스페이먼츠 카드 등록창이 열립니다. 지금은 돈이 빠지지 않습니다. 9일차·10일차에 사전 알림을 보내고, 11일차에 진행 여부를 결정합니다. 자동 결제되지 않으며, 반응이 없으면 권한이 회수됩니다. 테스트 키에서는 실제 돈이 빠지지 않으며, 카드번호는 앞 6자리만 맞으면 됩니다."
          : "결제하기를 누르면 등록된 카드로 이번 달 이용권이 청구됩니다. 결제 후 해당 월은 환불이 불가능합니다. 해지하면 이달 만료일까지는 그대로 쓸 수 있습니다."}
      </p>
      {error ? <p className="mt-3 text-sm text-[#d93025]">{error}</p> : null}
    </section>
  );
}

function DoneStep({
  calendar,
  plan,
  startedTrial,
  firstPayment,
  busy,
  onPayNow,
  onAskCancel,
}: {
  calendar: Calendar;
  plan: BillingPlan;
  startedTrial?: boolean;
  firstPayment: boolean;
  busy: boolean;
  onPayNow: (calendar: Calendar) => void;
  onAskCancel: (calendar: Calendar) => void;
}) {
  const trial = startedTrial || isBillingTrial(calendar);
  const locked = isBillingWriteLocked(calendar);
  const canceling = isBillingCanceling(calendar);
  const paid = hasPaidBenefits(calendar) && !trial;
  return (
    <section className="pt-4">
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">
        {locked
          ? `${calendar.name}은 보기만 할 수 있습니다`
          : trial
            ? `${calendar.name} 10일 무료 체험이 시작됐습니다`
            : `${calendar.name}에 ${plan.name}을 적용했습니다`}
      </h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {locked
          ? "13명을 넘는 모임은 이용권이 없어 방장·부관리자·멤버 모두 보기만 할 수 있습니다. 지금 결제하면 이후 일정 권한이 다시 열립니다."
          : trial
            ? `투표 콕콕과 회비 콕콕을 「${calendar.name}」에서 지금 바로 쓸 수 있습니다. 무료 체험은 이 캘린더 ${TRIAL_CALENDAR_LIMIT}개에만 적용됩니다. 다른 캘린더는 13명까지 무료이며, 콕콕이 필요하면 그 캘린더를 따로 고릅니다. 9일차·10일차에 사전 알림을 보내고, 11일차에 진행 여부를 결정합니다. ${firstPayment ? `${FIRST_PAYMENT_EVENT_LABEL}로 첫결제는 ${firstPaymentSummary(plan.price)}입니다. ` : ""}자동 결제되지 않으며 반응이 없으면 권한이 회수됩니다.`
            : `투표 콕콕과 회비 콕콕을 「${calendar.name}」에서 바로 쓸 수 있습니다. ${plan.name}은 이 캘린더에만 적용됩니다. ${formatWon(plan.price)} / 월`}
        {plan.id === "seat4" && !locked ? " · 14명부터는 방장 콕콕권" : ""}
      </p>
      {calendar.billingCardLabel ? (
        <p className="mt-4 text-sm text-[#5f6368]">등록 카드 {calendar.billingCardLabel}</p>
      ) : null}
      {calendar.billingNextChargeAt ? (
        <p className="mt-1 text-sm text-[#5f6368]">
          {canceling
            ? `이달 만료일 ${formatKstLong(calendar.billingNextChargeAt)}`
            : trial
              ? `결정일 ${formatKstLong(calendar.billingNextChargeAt)}`
              : `다음 결제일 ${formatKstLong(calendar.billingNextChargeAt)}`}
        </p>
      ) : null}
      {canManageCalendarBilling(calendar) && (trial || locked || (paid && !canceling)) ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {trial || locked ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onPayNow(calendar)}
              className="h-11 rounded-full bg-[#1a73e8] px-5 text-sm font-medium text-white disabled:opacity-60"
            >
              {busy
                ? "결제 중..."
                : firstPayment
                  ? `${FIRST_PAYMENT_EVENT_LABEL} ${formatWon(firstPaymentPrice(plan.price))} 지금 결제하기`
                  : "지금 결제하기"}
            </button>
          ) : null}
          {paid && !canceling ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAskCancel(calendar)}
              className="h-11 rounded-full border border-[#d93025] px-5 text-sm font-medium text-[#d93025] disabled:opacity-60"
            >
              이용권 취소
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="mt-6">
        <RefundNote />
      </div>
    </section>
  );
}

function FirstPaymentEventBanner({ used }: { used: boolean }) {
  if (used) return null;
  return (
    <div className={cn("mb-5 rounded-2xl px-4 py-4", firstPaymentTone.banner)}>
      <p className={cn("text-xs font-semibold tracking-wide", firstPaymentTone.text)}>
        {FIRST_PAYMENT_EVENT_LABEL}
      </p>
      <h2 className={cn("mt-1 text-2xl font-semibold tracking-tight", firstPaymentTone.text)}>
        첫 결제 {formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인
      </h2>
      <p className="mt-2 text-sm leading-6 text-[#3c4043]">
        계정당 첫 결제에만 적용됩니다. 기존 가격에서 {formatWon(FIRST_PAYMENT_DISCOUNT_WON)}을 깎고,
        다음 달부터는 월 요금 그대로입니다.
      </p>
      <ul className="mt-3 space-y-1 text-sm font-medium text-[#202124]">
        {BILLING_PLANS.map((plan) => (
          <li key={plan.id} className="flex flex-wrap items-baseline gap-x-2">
            <span>{plan.name}</span>
            <span className="text-[#80868b] line-through">{formatWon(plan.price)}</span>
            <span className={firstPaymentTone.text}>
              {formatWon(firstPaymentPrice(plan.price))}
            </span>
            <span className={cn("text-xs font-medium", firstPaymentTone.text)}>
              {formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrialEventBanner({
  trialUsed,
  trialCalendarName,
}: {
  trialUsed: boolean;
  trialCalendarName?: string;
}) {
  return (
    <div className="mb-5 rounded-2xl border border-[#1a73e8] bg-[#e8f0fe] px-4 py-4">
      <p className="text-xs font-semibold tracking-wide text-[#1967d2]">이벤트</p>
      <h2 className="mt-1 text-xl font-medium">
        {trialUsed && !trialCalendarName
          ? "무료 체험은 이미 사용했습니다"
          : `10일간 무료 체험 · 캘린더 ${TRIAL_CALENDAR_LIMIT}개 · 계정당 1회`}
      </h2>
      <p className="mt-2 text-sm leading-6 text-[#3c4043]">
        {trialCalendarName
          ? `무료 체험은 「${trialCalendarName}」에만 적용 중입니다. 소모임 콕콕권·방장 콕콕권·회장 콕콕권도 고른 그 캘린더에만 적용됩니다. 다른 캘린더 콕콕은 따로 결제합니다.`
          : trialUsed
            ? `이 계정은 무료 체험을 이미 썼습니다. 기능을 해제할 캘린더를 고르면 그 캘린더만 바로 결제됩니다. 소모임 콕콕권·방장 콕콕권·회장 콕콕권도 선택한 캘린더에만 적용됩니다. 같은 카드로 다른 계정을 만들어도 체험은 다시 열리지 않습니다.`
            : `${TRIAL_SCOPE_NOTICE} 카드를 미리 등록하면 ${BILLING_TRIAL_DAYS}일 동안 그 캘린더 이용권을 무료로 씁니다. 같은 카드로는 두 번 받을 수 없습니다. 9일차·10일차에 사전 알림을 보내고, 11일차에는 자동 결제 대신 진행 여부를 결정합니다. 반응이 없으면 권한이 회수되고, 13명을 넘는 모임은 보기만 할 수 있습니다.`}
      </p>
      <p className="mt-2 text-sm font-medium text-[#c5221f]">{REFUND_NOTICE}</p>
    </div>
  );
}

function RefundNote() {
  return (
    <div className="rounded-2xl border border-[#fce8e6] bg-[#fce8e6] px-4 py-3 text-sm leading-6 text-[#c5221f]">
      {REFUND_NOTICE}
    </div>
  );
}

function LockedMark({ paidFeature }: { paidFeature: boolean }) {
  return (
    <span
      className={cn(
        "mx-auto inline-flex size-5 items-center justify-center rounded-full",
        paidFeature ? "bg-[#f1f3f4] text-[#5f6368]" : "bg-[#f8f9fa] text-[#80868b]",
      )}
      title="잠김"
    >
      <Lock className="size-3" fill="currentColor" fillOpacity={0.12} aria-hidden />
      <span className="sr-only">잠김</span>
    </span>
  );
}

function CompareTable() {
  const headers = ["무료", "소모임 콕콕", "방장 콕콕", "회장 콕콕"];
  return (
    <div className="mx-auto w-full max-w-[38rem] overflow-hidden rounded-xl border border-[#dadce0]">
      <h1 className="bg-[#e6f4ea] px-2.5 py-1.5 text-xs font-semibold text-[#137333]">
        장점 비교 · 무료에서 무엇이 늘어나는가
      </h1>
      <table className="w-full table-fixed text-left text-sm">
        <colgroup>
          <col className="w-[34%]" />
          <col className="w-[16.5%]" />
          <col className="w-[16.5%]" />
          <col className="w-[16.5%]" />
          <col className="w-[16.5%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-[#dadce0] text-[#5f6368]">
            <th className="px-2 py-1 text-[11px] font-medium">항목</th>
            {headers.map((header) => (
              <th key={header} className="px-1 py-1 text-center text-[10px] leading-tight font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PLAN_COMPARE_ROWS.map((row) => (
            <tr
              key={row.label}
              className={cn(
                "border-b border-[#eee] last:border-0",
                row.paidPlus && "bg-[#f6faf7]",
              )}
            >
              <th className="px-2 py-1 text-[11px] leading-tight font-medium text-[#3c4043]">
                {row.label}
              </th>
              {row.values.map((value, index) => (
                <td key={`${row.label}-${index}`} className="px-1 py-1 text-center text-[11px]">
                  {value === true ? (
                    <Check className="mx-auto size-3 text-[#137333]" aria-label="포함" />
                  ) : value === false ? (
                    <LockedMark paidFeature={Boolean(row.paidPlus)} />
                  ) : (
                    value
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <dt className="text-[#5f6368]">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
