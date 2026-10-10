"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BILLING_PLANS,
  billableMemberCount,
  billingPlanById,
  calendarPlanStatus,
  canManageCalendarBilling,
  formatWon,
  isBillableCalendar,
  type BillingPlan,
} from "@/lib/billing-plans";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import {
  ROLE_LABEL,
  TYPE_LABEL,
  type AppState,
  type BillingPlanId,
  type Calendar,
} from "@/lib/types";
import { cn } from "@/lib/utils";

function nextChargeLabel() {
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeZone: "Asia/Seoul",
  }).format(next);
}

export function BillingScreen({
  state,
  focusCalendarId,
}: {
  state: AppState;
  focusCalendarId?: string;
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
    focused?.billingPlan ?? "seat14",
  );
  const [step, setStep] = useState<"pick" | "review" | "done">("pick");
  const [calendars, setCalendars] = useState(state.calendars);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const selected = billingPlanById(selectedId) ?? BILLING_PLANS[0];
  const target = calendars.find((calendar) => calendar.id === calendarId) ?? focused;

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
    const response = await fetch("/api/v1/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: selected.id, calendarId: target.id }),
    });
    const json = (await response.json()) as {
      error?: string;
      state?: AppState;
    };
    setSaving(false);
    if (!response.ok) {
      setError(json.error ?? "이용권을 저장하지 못했습니다.");
      return;
    }
    if (json.state) setCalendars(json.state.calendars);
    else {
      setCalendars((current) =>
        current.map((calendar) =>
          calendar.id === target.id ? { ...calendar, billingPlan: selected.id } : calendar,
        ),
      );
    }
    setStep("done");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen flex-col bg-white text-[#202124]">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-6">
        <Link href="/" className="text-sm text-[#1a73e8]">
          캘린더로
        </Link>
        <WeCalMark className="text-sm font-medium" iconClassName="size-4" />
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 px-5 pt-10 pb-28">
        {step === "pick" ? (
          <PickStep
            calendars={billable.map(
              (calendar) => calendars.find((item) => item.id === calendar.id) ?? calendar,
            )}
            skipped={skipped}
            focusCalendarId={focusCalendarId}
            onChoose={choose}
          />
        ) : null}
        {step === "review" && target ? (
          <ReviewStep calendar={target} plan={selected} error={error} />
        ) : null}
        {step === "done" && target ? <DoneStep calendar={target} plan={selected} /> : null}
      </div>

      {step === "done" ? (
        <div className="border-t border-[#dadce0] px-5 py-4">
          <div className="mx-auto flex max-w-3xl justify-end">
            <Link
              href="/"
              className="inline-flex h-12 items-center rounded-full bg-[#1a73e8] px-6 text-sm font-medium text-white"
            >
              캘린더로 돌아가기
            </Link>
          </div>
        </div>
      ) : step === "review" ? (
        <div className="sticky bottom-0 border-t border-[#dadce0] bg-white px-5 py-4">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm text-[#5f6368]">
                {target?.name} · {selected.name}
              </p>
              <p className="text-lg">{formatWon(selected.price)} / 월</p>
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
                {saving ? "처리 중..." : `${formatWon(selected.price)} 결제하기`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function PickStep({
  calendars,
  skipped,
  focusCalendarId,
  onChoose,
}: {
  calendars: Calendar[];
  skipped: Calendar[];
  focusCalendarId?: string;
  onChoose: (calendar: Calendar, planId: BillingPlanId) => void;
}) {
  return (
    <section>
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">캘린더별 이용권</h1>
      <p className="mt-3 max-w-xl text-base text-[#5f6368]">
        이용권은 워크스페이스 전체가 아니라 캘린더마다 따로 발생합니다. 동호회마다 활동이
        다를 수 있고, 어떤 캘린더에서는 일반 멤버일 수 있으니 방장·부방장 또는 회장·부회장만
        그 캘린더 이용권을 켭니다.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {BILLING_PLANS.map((plan) => (
          <article key={plan.id} className="rounded-3xl border border-[#dadce0] bg-white p-6">
            <p className="text-sm text-[#5f6368]">{plan.audience}</p>
            <h2 className="mt-1 text-[22px] leading-snug font-medium tracking-tight">{plan.name}</h2>
            <p className="mt-2 text-sm text-[#3c4043]">{plan.tagline}</p>
            <p className="mt-5 flex items-end gap-1">
              <span className="text-[40px] leading-none tracking-tight">{formatWon(plan.price)}</span>
              <span className="mb-1 text-sm text-[#5f6368]">/ 월</span>
            </p>
            <p className="mt-6 text-xs font-medium text-[#188038]">장점</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {plan.pros.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-medium">내 캘린더</h2>
      <p className="mt-2 text-sm text-[#5f6368]">
        13명 이하는 무료입니다. 14번째 초대부터는 「내가 방장/부방장이다!」가, 100명부터는
        「내가 회장 부회장이다!」가 필요합니다.
      </p>
      <div className="mt-5 space-y-3">
        {calendars.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#dadce0] p-5 text-sm text-[#5f6368]">
            이용권 대상 캘린더가 없습니다. 개인·구독 캘린더는 결제하지 않습니다.
          </p>
        ) : (
          calendars.map((calendar) => (
            <CalendarBillingCard
              key={calendar.id}
              calendar={calendar}
              focused={calendar.id === focusCalendarId}
              onChoose={onChoose}
            />
          ))
        )}
      </div>

      {skipped.length ? (
        <p className="mt-6 text-xs text-[#5f6368]">
          이용권 대상 아님: {skipped.map((calendar) => calendar.name).join(" · ")}
        </p>
      ) : null}
    </section>
  );
}

function CalendarBillingCard({
  calendar,
  focused,
  onChoose,
}: {
  calendar: Calendar;
  focused?: boolean;
  onChoose: (calendar: Calendar, planId: BillingPlanId) => void;
}) {
  const status = calendarPlanStatus(calendar);
  const officer = canManageCalendarBilling(calendar);
  const current = billingPlanById(status.current);
  const need = billingPlanById(status.need);
  const seats = status.seats || billableMemberCount(calendar);

  return (
    <article
      className={cn(
        "rounded-2xl border bg-white p-4",
        focused ? "border-[#1a73e8] ring-1 ring-[#1a73e8]" : "border-[#dadce0]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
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
            current
              ? "bg-[#e8f0fe] text-[#1967d2]"
              : status.need
                ? "bg-[#fce8e6] text-[#c5221f]"
                : "bg-[#e6f4ea] text-[#137333]",
          )}
        >
          {current ? `${current.name} 이용 중` : status.need ? `${need?.name} 필요` : "무료"}
        </span>
      </div>
      {officer ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {BILLING_PLANS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => onChoose(calendar, plan.id)}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center rounded-2xl border px-2 py-1.5 text-xs leading-snug font-medium",
                calendar.billingPlan === plan.id
                  ? "border-[#1a73e8] bg-[#e8f0fe] text-[#1967d2]"
                  : "border-[#dadce0] bg-white text-[#202124]",
              )}
            >
              {plan.name}
              <span className="mt-0.5 block font-normal">{formatWon(plan.price)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-[#5f6368]">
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
}: {
  calendar: Calendar;
  plan: BillingPlan;
  error: string;
}) {
  return (
    <section>
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">결제 확인</h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {plan.name} 이용권은 「{calendar.name}」 캘린더에만 적용됩니다. 다른 모임 캘린더는
        각자 따로 고릅니다.
      </p>
      <dl className="mt-8 divide-y divide-[#dadce0] border-y border-[#dadce0] text-sm">
        <Row label="캘린더" value={calendar.name} />
        <Row label="내 권한" value={ROLE_LABEL[calendar.role]} />
        <Row label="이용권" value={plan.name} />
        <Row label="대상" value={plan.audience} />
        <Row label="결제 주기" value="매월" />
        <Row label="다음 결제일" value={nextChargeLabel()} />
        <Row label="금액" value={`${formatWon(plan.price)} / 월`} />
      </dl>
      <div className="mt-8">
        <p className="text-xs font-medium text-[#188038]">장점</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {plan.pros.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <p className="mt-8 text-xs leading-5 text-[#5f6368]">
        카드 청구는 결제 대행을 연결한 뒤 이 금액으로 시작됩니다. 그 전까지는 고른 이용권만
        이 캘린더에 저장됩니다.
      </p>
      {error ? <p className="mt-3 text-sm text-[#d93025]">{error}</p> : null}
    </section>
  );
}

function DoneStep({ calendar, plan }: { calendar: Calendar; plan: BillingPlan }) {
  return (
    <section className="pt-8">
      <span className="flex size-12 items-center justify-center rounded-full bg-[#e8f0fe] text-xl text-[#1a73e8]">
        ✓
      </span>
      <h1 className="mt-6 text-[32px] leading-tight font-normal tracking-tight">
        {calendar.name}에 {plan.name} 이용권을 적용했습니다
      </h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {plan.name} · {formatWon(plan.price)} / 월 · 이 캘린더 전용
      </p>
    </section>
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
