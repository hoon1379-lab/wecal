import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { SupportForm } from "@/components/site/support-form";
import { operatorLines, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `고객지원 — ${SITE.name}`,
};

export default function SupportPage() {
  const lines = operatorLines();
  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <h1 className="text-3xl font-black tracking-tight">고객지원</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600">
            이용권 결제, 환불, 로그인, 캘린더 초대에 관한 질문을 받습니다. 로그인하지 않아도 문의할
            수 있습니다.
          </p>
          <dl className="mt-8 space-y-2 text-sm text-zinc-700">
            {lines.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="w-28 shrink-0 text-zinc-500">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs leading-5 text-zinc-500">
            결제 대행은 {SITE.paymentProvider}입니다. 카드 승인·취소 문의는 결제 내역과 함께 남겨
            주시면 확인합니다.
          </p>
        </div>
        <SupportForm supportEmail={SITE.email || undefined} />
      </main>
      <SiteFooter />
    </div>
  );
}
