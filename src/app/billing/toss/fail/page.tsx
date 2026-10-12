import Link from "next/link";
import { WeCalMark } from "@/components/wecal/wecal-mark";

export default async function TossBillingFailPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; message?: string }>;
}) {
  const { message } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col bg-white text-[#202124]">
      <header className="mx-auto flex w-full max-w-4xl items-center px-5 pt-4">
        <WeCalMark
          href="/"
          subtitle="모임·그룹 특화 공유 캘린더"
          className="text-sm font-medium"
          iconClassName="size-4"
        />
      </header>
      <section className="mx-auto w-full max-w-4xl flex-1 px-5 pt-10 pb-16">
        <h1 className="text-[32px] leading-tight font-normal tracking-tight">
          카드 등록을 마치지 못했습니다
        </h1>
        <p className="mt-3 text-base text-[#5f6368]">
          {message?.trim() || "토스페이먼츠 창에서 카드 등록이 취소되었거나 실패했습니다."}
        </p>
        <p className="mt-4 text-sm text-[#5f6368]">
          테스트 결제는 본인인증 번호 <span className="font-medium text-[#202124]">000000</span>
          입니다. 카드번호는 실제 카드의 앞 6자리만 맞으면 됩니다.
        </p>
        <Link
          href="/billing"
          className="mt-8 inline-flex h-12 items-center rounded-full bg-[#1a73e8] px-6 text-sm font-medium text-white"
        >
          이용권으로 돌아가기
        </Link>
      </section>
    </main>
  );
}
