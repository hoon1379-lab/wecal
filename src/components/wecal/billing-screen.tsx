"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Minus, Sparkles, Ban, Lock } from "lucide-react";
import {
  BILLING_PLANS,
  FREE_PLAN,
  PLAN_COMPARE_ROWS,
  billableMemberCount,
  billingPlanById,
  calendarPlanStatus,
  canManageCalendarBilling,
  formatWon,
  hasPaidBenefits,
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
    focused?.billingPlan ?? "seat4",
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
      <header className="mx-auto flex w-full max-w-6xl items-center px-5 pt-4">
        <WeCalMark
          href="/"
          subtitle="모임·그룹 특화 공유 캘린더"
          className="text-sm font-medium"
          iconClassName="size-4"
        />
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-5 pt-4 pb-16">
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
              <div className="mx-auto flex max-w-6xl justify-end">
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
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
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
      <CompareTable />
      <p className="mt-2 text-sm text-[#5f6368]">
        4~13명 소모임은 월 2,900원입니다. 멤버는 내지 않고, 그 캘린더 방장만 켭니다.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-[#dadce0] bg-white">
          <div className="p-3.5">
            <p className="text-[11px] font-medium text-[#137333]">기본</p>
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
            className={cn(
              "rounded-2xl border bg-white",
              plan.id === "seat4" ? "border-[#1a73e8] ring-1 ring-[#1a73e8]" : "border-[#dadce0]",
            )}
          >
            <div className="p-3.5">
              {plan.id === "seat4" ? (
                <p className="text-[11px] font-semibold text-[#1967d2]">4~13명 소모임에 맞춤</p>
              ) : (
                <p className="text-[11px] font-medium text-[#1967d2]">{plan.audience}</p>
              )}
              <h2 className="mt-0.5 text-lg leading-snug font-medium">{plan.name}</h2>
              <p className="mt-0.5 text-xs text-[#5f6368]">{plan.tagline}</p>
              <p className="mt-2 flex items-end gap-1">
                <span className="text-[28px] leading-none tracking-tight">{formatWon(plan.price)}</span>
                <span className="mb-0.5 text-xs text-[#5f6368]">/ 월</span>
              </p>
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

      <h2 className="mt-7 text-lg font-medium">내 캘린더에 적용</h2>
      <p className="mt-1 text-sm text-[#5f6368]">
        13명까지는 일정·투표·회비를 봅니다. 4~13명 소모임은 소모임 콕콕권(2,900원)으로 콕콕을
        엽니다. 14번째 초대부터는 방장 콕콕권이 필요합니다.
      </p>
      <div className="mt-3 space-y-2.5">
        {calendars.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#dadce0] p-3 text-sm text-[#5f6368]">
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
        <p className="mt-4 text-xs text-[#5f6368]">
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
        "rounded-2xl border bg-white p-3",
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
            hasPaidBenefits(calendar)
              ? "bg-[#e8f0fe] text-[#1967d2]"
              : status.need
                ? "bg-[#fce8e6] text-[#c5221f]"
                : "bg-[#e8f0fe] text-[#1967d2]",
          )}
        >
          {hasPaidBenefits(calendar)
            ? `${current?.name} 이용 중`
            : status.need
              ? `${need?.name} 필요`
              : "콕콕은 이용권"}
        </span>
      </div>
      {officer ? (
        <>
          {!hasPaidBenefits(calendar) && !status.need ? (
            <p className="mt-2 text-xs text-[#5f6368]">
              지금 {seats}명이면 소모임 콕콕권(2,900원)으로 투표·회비 콕콕을 열 수 있습니다.
            </p>
          ) : null}
          <div className="mt-3 grid grid-cols-3 gap-2">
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
                  <span className="mt-0.5 block font-normal text-[#5f6368]">
                    {formatWon(plan.price)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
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
        {plan.name}은 「{calendar.name}」에만 적용됩니다. 투표 콕콕과 회비 콕콕이 이 캘린더에서
        열립니다.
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
            투표·회비 콕콕 · {plan.audience} · {formatWon(plan.price)}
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
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">
        {calendar.name}에 {plan.name}을 적용했습니다
      </h1>
      <p className="mt-3 text-base text-[#5f6368]">
        투표 콕콕과 회비 콕콕을 이 캘린더에서 바로 쓸 수 있습니다. {formatWon(plan.price)} / 월
        {plan.id === "seat4" ? " · 14명부터는 방장 콕콕권" : ""}
      </p>
    </section>
  );
}

function LockedMark({ paidFeature }: { paidFeature: boolean }) {
  return (
    <span
      className={cn(
        "mx-auto inline-flex size-6 items-center justify-center rounded-full",
        paidFeature ? "bg-[#f1f3f4] text-[#5f6368]" : "bg-[#f8f9fa] text-[#80868b]",
      )}
      title="잠김"
    >
      <Lock className="size-3.5" fill="currentColor" fillOpacity={0.12} aria-hidden />
      <span className="sr-only">잠김</span>
    </span>
  );
}

function CompareTable() {
  const headers = [FREE_PLAN.name, ...BILLING_PLANS.map((plan) => plan.name)];
  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-[#dadce0]">
      <h1 className="bg-[#e6f4ea] px-3 py-2 text-sm font-semibold text-[#137333]">
        장점 비교 · 무료에서 무엇이 늘어나는가
      </h1>
      <table className="w-full min-w-[40rem] table-fixed text-left text-sm">
        <colgroup>
          <col className="w-[22%]" />
          <col className="w-[19.5%]" />
          <col className="w-[19.5%]" />
          <col className="w-[19.5%]" />
          <col className="w-[19.5%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-[#dadce0] text-xs text-[#5f6368]">
            <th className="px-3 py-1.5 font-medium">항목</th>
            {headers.map((header) => (
              <th key={header} className="px-2 py-1.5 text-center text-[11px] leading-snug font-medium">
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
              <th className="px-3 py-1.5 text-xs font-medium text-[#3c4043]">{row.label}</th>
              {row.values.map((value, index) => (
                <td key={`${row.label}-${index}`} className="px-2 py-1.5 text-center text-xs">
                  {value === true ? (
                    <Check className="mx-auto size-3.5 text-[#137333]" aria-label="포함" />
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
