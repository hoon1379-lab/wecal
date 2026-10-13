"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WeCalMark } from "@/components/wecal/wecal-mark";

function tossErrorMessage(thrown: unknown) {
  if (thrown instanceof Error && thrown.message) return thrown.message;
  if (typeof thrown === "object" && thrown && "message" in thrown) {
    const message = (thrown as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "토스페이먼츠 카드 등록창을 열지 못했습니다.";
}

export default function TossBillingStartPage() {
  const ran = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    void (async () => {
      const origin = window.location.origin;
      const response = await fetch(
        `/api/v1/billing/checkout?origin=${encodeURIComponent(origin)}`,
      );
      const json = (await response.json()) as {
        error?: string;
        clientKey?: string;
        customerKey?: string;
        customerName?: string;
        successUrl?: string;
        failUrl?: string;
      };
      if (!response.ok) {
        setError(json.error ?? "결제 준비를 찾지 못했습니다.");
        return;
      }
      try {
        const { loadTossPayments } = await import("@tosspayments/tosspayments-sdk");
        const tossPayments = await loadTossPayments(json.clientKey ?? "");
        const payment = tossPayments.payment({ customerKey: json.customerKey ?? "" });
        await payment.requestBillingAuth({
          method: "CARD",
          successUrl: json.successUrl ?? `${origin}/billing/toss/success`,
          failUrl: json.failUrl ?? `${origin}/billing/toss/fail`,
          customerName: json.customerName ?? "WeCal",
          windowTarget: "self",
        });
      } catch (thrown) {
        const message = tossErrorMessage(thrown);
        if (/cancel|취소/i.test(message)) setError("카드 등록을 취소했습니다.");
        else setError(message);
      }
    })();
  }, []);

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
        {error ? (
          <>
            <h1 className="text-[32px] leading-tight font-normal tracking-tight">
              카드 등록창을 열지 못했습니다
            </h1>
            <p className="mt-3 text-base text-[#d93025]">{error}</p>
            <Link
              href="/billing"
              className="mt-8 inline-flex h-12 items-center rounded-full bg-[#1a73e8] px-6 text-sm font-medium text-white"
            >
              이용권으로 돌아가기
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-[32px] leading-tight font-normal tracking-tight">
              카드 등록창을 엽니다
            </h1>
            <p className="mt-3 text-base text-[#5f6368]">
              토스페이먼츠 창이 곧 나타납니다. 카드번호·유효기간·주민등록번호 앞 7자리를 넣으면
              됩니다. 테스트에서는 문자 본인인증 창이 안 뜨는 경우가 많습니다.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
