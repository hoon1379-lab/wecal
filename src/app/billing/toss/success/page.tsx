"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { WeCalMark } from "@/components/wecal/wecal-mark";

function Confirming() {
  const params = useSearchParams();
  const router = useRouter();
  const ran = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const authKey = params.get("authKey") ?? "";
    const customerKey = params.get("customerKey") ?? "";
    void (async () => {
      const response = await fetch("/api/v1/billing/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authKey, customerKey }),
      });
      const json = (await response.json()) as {
        error?: string;
        calendarId?: string;
        trial?: boolean;
      };
      if (!response.ok) {
        setError(json.error ?? "카드 등록을 완료하지 못했습니다.");
        return;
      }
      const calendar = json.calendarId ? `calendar=${encodeURIComponent(json.calendarId)}&` : "";
      router.replace(`/billing?${calendar}${json.trial ? "trial=1" : "paid=1"}`);
    })();
  }, [params, router]);

  if (error) {
    return (
      <>
        <h1 className="text-[32px] leading-tight font-normal tracking-tight">
          결제를 완료하지 못했습니다
        </h1>
        <p className="mt-3 text-base text-[#d93025]">{error}</p>
        <Link href="/billing" className="mt-8 inline-flex text-sm font-medium text-[#1a73e8]">
          이용권으로 돌아가기
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-[32px] leading-tight font-normal tracking-tight">카드 등록 확인 중</h1>
      <p className="mt-3 text-base text-[#5f6368]">
        카드 등록을 확인하고 있습니다. 첫 체험이면 지금은 결제되지 않고, 이미 쓴 계정이면 바로
        청구됩니다. 창을 닫지 마세요.
      </p>
    </>
  );
}

export default function TossBillingSuccessPage() {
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
      <section className="mx-auto w-full max-w-4xl flex-1 px-5 pt-10 pb-16">
        <Suspense
          fallback={
            <p className="text-base text-[#5f6368]">결제 결과를 확인하고 있습니다.</p>
          }
        >
          <Confirming />
        </Suspense>
      </section>
    </main>
  );
}
