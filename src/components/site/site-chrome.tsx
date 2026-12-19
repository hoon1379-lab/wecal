import Link from "next/link";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { APP_PATH, operatorLines, SITE } from "@/lib/site";

const NAV = [
  { href: "/#usage", label: "이용 현황" },
  { href: "/#compare", label: "비교" },
  { href: "/#features", label: "기능" },
  { href: "/#pricing", label: "이용권" },
  { href: "/support", label: "고객지원" },
];

export function SiteHeader({
  ctaHref = APP_PATH,
  ctaLabel = "캘린더 열기",
  showLogin = true,
}: {
  ctaHref?: string;
  ctaLabel?: string;
  showLogin?: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/60 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <WeCalMark
          href="/"
          className="text-base font-black tracking-tight"
          iconClassName="size-7"
          subtitle={SITE.tagline}
        />
        <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-[#1677FF]">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {showLogin ? (
            <Link
              href={`${APP_PATH}?mode=login`}
              className="rounded-full border border-[#1677FF] px-4 py-2 text-sm font-semibold text-[#1677FF] hover:bg-[#E8F1FF]"
            >
              로그인
            </Link>
          ) : null}
          <Link
            href={ctaHref}
            className="rounded-full bg-[#1677FF] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#1366d8]"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const lines = operatorLines();
  return (
    <footer className="border-t bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <WeCalMark className="text-sm font-black" iconClassName="size-5" />
          <p className="mt-3 text-sm leading-6 text-zinc-600">{SITE.description}</p>
        </div>
        <div>
          <p className="text-sm font-semibold">바로가기</p>
          <ul className="mt-3 space-y-2 text-sm text-zinc-600">
            <li>
              <Link href="/#pricing" className="hover:text-[#1677FF]">
                이용권 안내
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-[#1677FF]">
                이용약관
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-[#1677FF]">
                개인정보처리방침
              </Link>
            </li>
            <li>
              <Link href="/support" className="hover:text-[#1677FF]">
                고객지원
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">운영 정보</p>
          <dl className="mt-3 space-y-1.5 text-sm text-zinc-600">
            {lines.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="w-28 shrink-0 text-zinc-500">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-zinc-500">판매 상품</dt>
              <dd>{SITE.product}</dd>
            </div>
          </dl>
          {lines.length < 4 ? (
            <p className="mt-3 text-xs leading-5 text-zinc-500">
              토스페이먼츠 라이브 전환 때 대표자·사업자등록번호·주소·연락처를 환경 변수로 넣으면
              이 자리에 표시됩니다.
            </p>
          ) : null}
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} {SITE.name}. All rights reserved.
      </div>
    </footer>
  );
}

export function LegalShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        <article className="mt-8 space-y-6 text-sm leading-7 text-zinc-700">{children}</article>
      </main>
      <SiteFooter />
    </div>
  );
}
