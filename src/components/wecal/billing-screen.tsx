"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BILLING_PLANS,
  billingPlanById,
  formatWon,
  type BillingPlan,
} from "@/lib/billing-plans";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import type { BillingPlanId } from "@/lib/types";
import { cn } from "@/lib/utils";

function nextChargeLabel() {
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeZone: "Asia/Seoul",
  }).format(next);
}

export function BillingScreen({ currentPlan }: { currentPlan: BillingPlanId | null }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<BillingPlanId>(currentPlan ?? "seat14");
  const [step, setStep] = useState<"pick" | "review" | "done">("pick");
  const [activePlan, setActivePlan] = useState<BillingPlanId | null>(currentPlan);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const selected = billingPlanById(selectedId) ?? BILLING_PLANS[0];

  async function confirm() {
    setSaving(true);
    setError("");
    const response = await fetch("/api/v1/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: selected.id }),
    });
    const json = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) {
      setError(json.error ?? "이용권을 저장하지 못했습니다.");
      return;
    }
    setActivePlan(selected.id);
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
            selectedId={selectedId}
            activePlan={activePlan}
            onSelect={setSelectedId}
          />
        ) : null}
        {step === "review" ? <ReviewStep plan={selected} error={error} /> : null}
        {step === "done" ? <DoneStep plan={selected} /> : null}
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
      ) : (
        <div className="sticky bottom-0 border-t border-[#dadce0] bg-white px-5 py-4">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm text-[#5f6368]">{selected.name}</p>
              <p className="text-lg">{formatWon(selected.price)} / 월</p>
            </div>
            {step === "pick" ? (
              <button
                type="button"
                className="h-12 shrink-0 rounded-full bg-[#1a73e8] px-6 text-sm font-medium text-white"
                onClick={() => setStep("review")}
              >
                계속
              </button>
            ) : (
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
                  disabled={saving}
                  onClick={confirm}
                >
                  {saving ? "처리 중..." : `${formatWon(selected.price)} 결제하기`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function PickStep({
  selectedId,
  activePlan,
  onSelect,
}: {
  selectedId: BillingPlanId;
  activePlan: BillingPlanId | null;
  onSelect: (id: BillingPlanId) => void;
}) {
  return (
    <section>
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">월간 이용권</h1>
      <p className="mt-3 max-w-xl text-base text-[#5f6368]">
        14명부터는 월 4,900원, 100명부터는 월 9,900원입니다. 13명 이하는 결제 없이 그대로 씁니다.
      </p>
      <div className="mt-5 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-sm text-[#3c4043]">
        <p className="font-medium text-[#202124]">전환 기준</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>가장 큰 모임 캘린더의 멤버 수로 요금을 정합니다. 워크스페이스 전체가 아닙니다.</li>
          <li>개인 캘린더, iCal 구독, 보기 권한은 인원에 넣지 않습니다.</li>
          <li>14번째 초대를 누르는 순간 결제를 안내하고, 7일 안에는 기존 일정을 그대로 둡니다.</li>
          <li>인원이 13명 이하로 줄면 다음 결제일부터 무료로 돌아갑니다.</li>
        </ul>
      </div>
      <div role="radiogroup" aria-label="월간 이용권" className="mt-8 grid gap-4 md:grid-cols-2">
        {BILLING_PLANS.map((plan) => {
          const selected = plan.id === selectedId;
          return (
            <button
              key={plan.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(plan.id)}
              className={cn(
                "flex h-full flex-col rounded-3xl border bg-white p-6 text-left",
                selected ? "border-[#1a73e8] ring-1 ring-[#1a73e8]" : "border-[#dadce0]",
              )}
            >
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-sm text-[#5f6368]">{plan.audience}</span>
                  <span className="mt-1 block text-lg">{plan.name}</span>
                </span>
                <span
                  className={cn(
                    "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                    selected ? "border-[#1a73e8]" : "border-[#80868b]",
                  )}
                >
                  {selected ? <span className="size-2.5 rounded-full bg-[#1a73e8]" /> : null}
                </span>
              </span>
              {activePlan === plan.id ? (
                <span className="mt-3 w-fit rounded-full bg-[#e8f0fe] px-2.5 py-1 text-xs font-medium text-[#1967d2]">
                  현재 이용권
                </span>
              ) : null}
              <span className="mt-6 flex items-end gap-1">
                <span className="text-[40px] leading-none tracking-tight">{formatWon(plan.price)}</span>
                <span className="mb-1 text-sm text-[#5f6368]">/ 월</span>
              </span>
              <span className="mt-6 grid gap-4 text-sm sm:grid-cols-2 md:grid-cols-1">
                <span>
                  <span className="block text-xs font-medium text-[#188038]">장점</span>
                  <span className="mt-2 block space-y-1.5">
                    {plan.pros.map((item) => (
                      <span key={item} className="block text-[#202124]">
                        {item}
                      </span>
                    ))}
                  </span>
                </span>
                <span>
                  <span className="block text-xs font-medium text-[#5f6368]">단점</span>
                  <span className="mt-2 block space-y-1.5">
                    {plan.cons.map((item) => (
                      <span key={item} className="block text-[#5f6368]">
                        {item}
                      </span>
                    ))}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ReviewStep({ plan, error }: { plan: BillingPlan; error: string }) {
  return (
    <section>
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">결제 확인</h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {plan.name}은 매월 같은 날에 {formatWon(plan.price)}이 청구됩니다.
      </p>
      <dl className="mt-8 divide-y divide-[#dadce0] border-y border-[#dadce0] text-sm">
        <Row label="이용권" value={plan.name} />
        <Row label="대상" value={plan.audience} />
        <Row label="결제 주기" value="매월" />
        <Row label="다음 결제일" value={nextChargeLabel()} />
        <Row label="금액" value={`${formatWon(plan.price)} / 월`} />
      </dl>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-[#188038]">장점</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {plan.pros.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-medium text-[#5f6368]">단점</p>
          <ul className="mt-2 space-y-1.5 text-sm text-[#5f6368]">
            {plan.cons.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-8 text-xs leading-5 text-[#5f6368]">
        카드 청구는 결제 대행을 연결한 뒤 이 금액으로 시작됩니다. 그 전까지는 고른 이용권만 저장됩니다.
      </p>
      {error ? <p className="mt-3 text-sm text-[#d93025]">{error}</p> : null}
    </section>
  );
}

function DoneStep({ plan }: { plan: BillingPlan }) {
  return (
    <section className="pt-8">
      <span className="flex size-12 items-center justify-center rounded-full bg-[#e8f0fe] text-xl text-[#1a73e8]">
        ✓
      </span>
      <h1 className="mt-6 text-[32px] leading-tight font-normal tracking-tight">이용권을 선택했습니다</h1>
      <p className="mt-3 text-base text-[#5f6368]">
        {plan.name} · {formatWon(plan.price)} / 월 · {plan.audience}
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
