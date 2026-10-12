"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Minus, Sparkles, Ban } from "lucide-react";
import {
  BILLING_PLANS,
  FREE_PLAN,
  PLAN_COMPARE_ROWS,
  billableMemberCount,
  billingPlanById,
  calendarPlanStatus,
  canManageCalendarBilling,
  formatWon,
  isBillableCalendar,
  type BillingPlan,
} from "@/lib/billing-plans";
import { PlanArt } from "@/components/wecal/billing-art";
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
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 pt-6">
        <Link href="/" className="text-sm text-[#1a73e8]">
          캘린더로
        </Link>
        <WeCalMark className="text-sm font-medium" iconClassName="size-4" />
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-5 pt-10 pb-28">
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
          <div className="mx-auto flex max-w-5xl justify-end">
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
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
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
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">무료와 한눈에 비교</h1>
      <p className="mt-3 max-w-xl text-base text-[#5f6368]">
        유료는 인원만이 아니라 콕콕, 회비 매칭, 연간 현황이 열립니다. 멤버는 내지 않고, 그
        캘린더 방장만 켭니다.
      </p>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <article className="overflow-hidden rounded-3xl border border-[#dadce0] bg-white">
          <PlanArt id="free" />
          <div className="p-5">
            <p className="text-xs font-medium text-[#137333]">기본</p>
            <h2 className="mt-1 text-xl font-medium">{FREE_PLAN.name}</h2>
            <p className="mt-1 text-sm text-[#5f6368]">{FREE_PLAN.tagline}</p>
            <p className="mt-4 flex items-end gap-1">
              <span className="text-[36px] leading-none tracking-tight">0원</span>
              <span className="mb-1 text-sm text-[#5f6368]">/ 월</span>
            </p>
            <p className="mt-5 flex items-center gap-1 text-xs font-semibold text-[#137333]">
              <Check className="size-3.5" />
              포함
            </p>
            <ul className="mt-2 space-y-2 text-sm">
              {FREE_PLAN.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#137333]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#c5221f]">
              <Ban className="size-3.5" />
              제한
            </p>
            <ul className="mt-2 space-y-2 text-sm text-[#5f6368]">
              {FREE_PLAN.limits.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Minus className="mt-0.5 size-4 shrink-0 text-[#c5221f]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>
        {BILLING_PLANS.map((plan) => (
          <article
            key={plan.id}
            className={cn(
              "overflow-hidden rounded-3xl border bg-white",
              plan.id === "seat14" ? "border-[#1a73e8] ring-1 ring-[#1a73e8]" : "border-[#dadce0]",
            )}
          >
            <PlanArt id={plan.id} />
            <div className="p-5">
              {plan.id === "seat14" ? (
                <p className="text-xs font-semibold text-[#1967d2]">가장 많이 고르는 이용권</p>
              ) : (
                <p className="text-xs font-medium text-[#1967d2]">{plan.audience}</p>
              )}
              <h2 className="mt-1 text-xl leading-snug font-medium">{plan.name}</h2>
              <p className="mt-1 text-sm text-[#5f6368]">{plan.tagline}</p>
              <p className="mt-4 flex items-end gap-1">
                <span className="text-[36px] leading-none tracking-tight">{formatWon(plan.price)}</span>
                <span className="mb-1 text-sm text-[#5f6368]">/ 월</span>
              </p>
              <p className="mt-5 flex items-center gap-1 text-xs font-semibold text-[#188038]">
                <Sparkles className="size-3.5" />
                장점
              </p>
              <ul className="mt-2 space-y-2 rounded-2xl bg-[#e6f4ea] p-3 text-sm">
                {plan.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#137333]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>

      <CompareTable />

      <h2 className="mt-12 text-xl font-medium">내 캘린더에 적용</h2>
      <p className="mt-2 text-sm text-[#5f6368]">
        13명까지는 일정·투표·회비가 무료입니다. 콕콕·매칭·연간 현황과 14명 이상은 이용권입니다.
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
                "overflow-hidden rounded-2xl border text-left",
                calendar.billingPlan === plan.id
                  ? "border-[#1a73e8] ring-1 ring-[#1a73e8]"
                  : "border-[#dadce0]",
              )}
            >
              <PlanArt id={plan.id} className="h-16" />
              <span className="block px-2 py-2 text-xs leading-snug font-medium">
                {plan.name}
                <span className="mt-0.5 block font-normal text-[#5f6368]">{formatWon(plan.price)}</span>
              </span>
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
        {plan.name}은 「{calendar.name}」에만 적용됩니다. 인원과 함께 콕콕·매칭·연간 현황이
        열립니다.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-[#dadce0]">
          <PlanArt id="free" />
          <p className="px-3 py-2 text-sm">무료 · 13명 · 일정·투표·회비</p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#1a73e8] ring-1 ring-[#1a73e8]">
          <PlanArt id={plan.id} />
          <p className="px-3 py-2 text-sm">
            {plan.name} · 콕콕·매칭·연간 현황 · {formatWon(plan.price)}
          </p>
        </div>
      </div>
      <dl className="mt-8 divide-y divide-[#dadce0] border-y border-[#dadce0] text-sm">
        <Row label="캘린더" value={calendar.name} />
        <Row label="내 권한" value={ROLE_LABEL[calendar.role]} />
        <Row label="이용권" value={plan.name} />
        <Row label="대상" value={plan.audience} />
        <Row label="결제 주기" value="매월" />
        <Row label="다음 결제일" value={nextChargeLabel()} />
        <Row label="금액" value={`${formatWon(plan.price)} / 월`} />
      </dl>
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
        카드 청구는 결제 대행을 연결한 뒤 이 금액으로 시작됩니다. 그 전까지는 고른 이용권만
        이 캘린더에 저장됩니다.
      </p>
      {error ? <p className="mt-3 text-sm text-[#d93025]">{error}</p> : null}
    </section>
  );
}

function DoneStep({ calendar, plan }: { calendar: Calendar; plan: BillingPlan }) {
  return (
    <section className="pt-4">
      <div className="overflow-hidden rounded-3xl border border-[#dadce0]">
        <PlanArt id={plan.id} />
      </div>
      <h1 className="mt-6 text-[32px] leading-tight font-normal tracking-tight">
        {calendar.name}에 {plan.name} 이용권을 적용했습니다
      </h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {plan.name} · {formatWon(plan.price)} / 월 · 이 캘린더 전용
      </p>
    </section>
  );
}

function CompareTable() {
  const headers = [FREE_PLAN.name, BILLING_PLANS[0].name, BILLING_PLANS[1].name];
  return (
    <div className="mt-10 overflow-hidden rounded-3xl border border-[#dadce0]">
      <p className="bg-[#e6f4ea] px-4 py-3 text-sm font-semibold text-[#137333]">
        장점 비교 · 무료에 없는 유료 혜택
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead>
            <tr className="border-b border-[#dadce0] text-xs text-[#5f6368]">
              <th className="px-4 py-3 font-medium">항목</th>
              {headers.map((header) => (
                <th key={header} className="px-4 py-3 font-medium">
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
                <th className="px-4 py-3 font-medium text-[#3c4043]">{row.label}</th>
                {row.values.map((value, index) => (
                  <td key={`${row.label}-${index}`} className="px-4 py-3">
                    {value === true ? (
                      <Check className="size-4 text-[#137333]" aria-label="포함" />
                    ) : value === false ? (
                      row.paidPlus ? (
                        <Minus className="size-4 text-[#c5221f]" aria-label="없음" />
                      ) : (
                        <Minus className="size-4 text-[#dadce0]" aria-label="없음" />
                      )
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
