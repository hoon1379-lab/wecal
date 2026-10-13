import Link from "next/link";
import {
  Bell,
  CalendarDays,
  Calculator,
  Heart,
  Sparkles,
  Users,
  Vote,
  Wallet,
} from "lucide-react";
import { BILLING_PLANS, FREE_PLAN, formatWon } from "@/lib/billing-plans";
import { APP_PATH, SITE } from "@/lib/site";
import { CalendarMock } from "./calendar-mock";
import { SiteFooter, SiteHeader } from "./site-chrome";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "한국 표준 달력",
    body: "일요일 시작, 공휴일 빨간 날, 음력·절기를 한 화면에서 봅니다. 여러 캘린더를 겹쳐 놓고 충돌이 있으면 바로 표시합니다.",
  },
  {
    icon: Vote,
    title: "참석 투표·정원",
    body: "정기런·회식처럼 사람이 모이는 일정은 참석 투표가 기본입니다. 정원·대기·게스트를 캘린더에서 바로 운영합니다.",
  },
  {
    icon: Wallet,
    title: "회비와 곗날",
    body: "계모임 곗날, 회비 현황, 입금 내역을 캘린더에 붙여 둡니다. 미납자에게는 방장이 콕콕을 보낼 수 있습니다.",
  },
  {
    icon: Calculator,
    title: "엔빵 계산기",
    body: "회식 총액을 나누고, 멤버를 골라 1인당 금액과 입금 계좌를 콕콕으로 보냅니다.",
  },
  {
    icon: Bell,
    title: "콕콕·사전 알림",
    body: "투표·회비·엔빵 콕콕과 일정 사전 알림이 앱 푸시로 옵니다. 알림은 확인을 눌러야만 닫혀서 놓치지 않습니다.",
  },
  {
    icon: Heart,
    title: "디데이와 작성자",
    body: "커플·기념일은 일정 칸 오른쪽에 디데이가 붙습니다. 누가 등록했는지는 시간 옆 작은 회색 이름으로 보입니다.",
  },
];

const TYPES = [
  { name: "개인", color: "#0891b2", hint: "멤버면 누구나 일정을 등록합니다." },
  { name: "커플", color: "#db2777", hint: "두 명까지. 투표·이용권 없이 같이 봅니다." },
  { name: "동호회", color: "#ca8a04", hint: "정기 모임과 참석 투표를 운영합니다." },
  { name: "계모임", color: "#16a34a", hint: "곗날과 회비를 같이 관리합니다." },
  { name: "소모임", color: "#ea580c", hint: "최대 4명까지 일정을 겹쳐 봅니다." },
  { name: "업무", color: "#7c3aed", hint: "외근·연차 태그와 바쁨 표시를 씁니다." },
];

const FAQS = [
  {
    q: "멤버도 이용권을 내야 하나요?",
    a: "아닙니다. 일반 멤버는 결제하지 않습니다. 그 캘린더의 방장·부방장(회장·부회장)만 이용권을 켭니다. 개인·커플·iCal 캘린더는 이용권 대상이 아닙니다.",
  },
  {
    q: "무료로 어디까지 쓸 수 있나요?",
    a: "13명까지는 일정·참석 투표·회비를 무료로 씁니다. 14번째 초대를 하려면 방장 콕콕권이 필요합니다. 미투표·미납 콕콕과 통장 CSV 매칭, 연간 투표왕·참석왕은 이용권을 켜면 열립니다.",
  },
  {
    q: "결제는 어떻게 이루어지나요?",
    a: `${SITE.paymentProvider} 자동결제(빌링)입니다. 카드를 미리 등록하면 10일 무료 체험이 시작되고, 9일차·10일차에 사전 알림을 보낸 뒤 11일차에 진행 여부를 결정합니다. 자동 결제되지 않으며 반응이 없으면 권한이 회수됩니다. 13명을 넘는 모임은 결제하지 않으면 보기만 할 수 있습니다. 결제 후에는 같은 카드로 매월 자동 청구되며, 해지하면 이달 만료일까지는 그대로 쓸 수 있습니다. 해당 월은 환불이 불가능합니다.`,
  },
  {
    q: "토스페이먼츠 라이브 전환에 이 페이지가 필요한가요?",
    a: "네. 라이브 심사는 상품 안내, 이용약관, 개인정보처리방침, 고객지원 연락처가 있는 공개 홈페이지 URL을 요구합니다. 이 주소가 그 홈페이지입니다. 캘린더 앱은 「캘린더 열기」로 들어갑니다.",
  },
];

function PlanPrice({ amount }: { amount: number }) {
  if (amount === 0) {
    return (
      <p className="mt-4 text-3xl font-black tracking-tight">
        0원
        <span className="ml-1 text-sm font-medium text-zinc-500">/월</span>
      </p>
    );
  }
  return (
    <p className="mt-4 text-3xl font-black tracking-tight">
      {formatWon(amount)}
      <span className="ml-1 text-sm font-medium text-zinc-500">/월</span>
    </p>
  );
}

export function LandingPage() {
  const featured = BILLING_PLANS[1];
  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-gradient-to-b from-[#E8F1FF] via-[#F4F6F8] to-[#F4F6F8]">
          <div className="pointer-events-none absolute -top-24 right-[-8%] size-[28rem] rounded-full bg-[#1677FF]/15 blur-3xl" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#1677FF] shadow-sm">
                <Sparkles className="size-3.5" />
                {SITE.tagline}
              </p>
              <h1 className="mt-5 text-4xl font-black tracking-tight text-[#122033] sm:text-5xl">
                모임이 실제로
                <br />
                돌아가는 공유 캘린더
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 sm:text-lg">
                {SITE.description} 13명까지는 무료이고, 일반 멤버는 결제하지 않습니다.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={APP_PATH}
                  className="rounded-full bg-[#1677FF] px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#1366d8]"
                >
                  캘린더 열기
                </Link>
                <Link
                  href="/#pricing"
                  className="rounded-full border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 hover:border-[#1677FF] hover:text-[#1677FF]"
                >
                  이용권 보기
                </Link>
              </div>
              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 text-sm">
                <div>
                  <dt className="text-zinc-500">무료 초대</dt>
                  <dd className="mt-1 text-lg font-black">13명</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">캘린더 종류</dt>
                  <dd className="mt-1 text-lg font-black">6가지</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">멤버 결제</dt>
                  <dd className="mt-1 text-lg font-black">0원</dd>
                </div>
              </dl>
            </div>
            <CalendarMock />
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
          <h2 className="text-3xl font-black tracking-tight">모임 운영에 필요한 것만</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
            일정만 적는 달력이 아니라, 누가 오는지·회비를 냈는지·엔빵을 누구에게 요청했는지를 같은
            화면에서 처리합니다.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((item) => (
              <article key={item.title} className="rounded-2xl border bg-white p-5 shadow-sm">
                <item.icon className="size-5 text-[#1677FF]" />
                <h3 className="mt-3 text-base font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600">{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-3xl font-black tracking-tight">목적별 캘린더</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
              개인과 커플은 멤버면 누구나 일정을 올립니다. 계·동호회·소모임은 방장이 초대와 회비를
              운영합니다. iCal은 읽기 전용으로 겹쳐 봅니다.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TYPES.map((item) => (
                <article key={item.name} className="flex items-start gap-3 rounded-2xl border p-4">
                  <span
                    className="mt-1 size-3 shrink-0 rounded-full"
                    style={{ background: item.color }}
                  />
                  <div>
                    <h3 className="font-bold">{item.name}</h3>
                    <p className="mt-1 text-sm text-zinc-600">{item.hint}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
          <h2 className="text-3xl font-black tracking-tight">이용권</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
            캘린더마다 따로 고릅니다. 운영진만 결제하고, 결제는 {SITE.paymentProvider} 자동결제입니다.
            카드를 등록하면 10일 무료 체험이 시작되고 11일차에 진행 여부를 결정합니다. 결제 후 해당
            월은 환불이 불가능하며, 해지하면 이달 만료일까지는 그대로 쓸 수 있습니다.
          </p>
          <div className="mt-10 grid gap-4 lg:grid-cols-4">
            <article className="rounded-2xl border bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-zinc-500">{FREE_PLAN.audience}</p>
              <h3 className="mt-1 text-xl font-black">{FREE_PLAN.name}</h3>
              <PlanPrice amount={FREE_PLAN.price} />
              <p className="mt-2 text-sm text-zinc-600">{FREE_PLAN.tagline}</p>
              <ul className="mt-5 space-y-2 text-sm text-zinc-700">
                {FREE_PLAN.highlights.map((line) => (
                  <li key={line}>· {line}</li>
                ))}
              </ul>
            </article>
            {BILLING_PLANS.map((plan) => {
              const highlight = plan.id === featured.id;
              return (
                <article
                  key={plan.id}
                  className={`rounded-2xl border p-5 shadow-sm ${
                    highlight ? "border-[#1677FF] bg-[#F3F8FF] ring-2 ring-[#1677FF]/20" : "bg-white"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap gap-1">
                    <p className="inline-flex rounded-full bg-[#E8F1FF] px-2 py-0.5 text-[11px] font-semibold text-[#1677FF]">
                      10일 무료 체험
                    </p>
                    {highlight ? (
                      <p className="inline-flex rounded-full bg-[#1677FF] px-2 py-0.5 text-[11px] font-semibold text-white">
                        14명부터
                      </p>
                    ) : null}
                  </div>
                  <p className="text-sm font-semibold text-zinc-500">{plan.audience}</p>
                  <h3 className="mt-1 text-xl font-black">{plan.name}</h3>
                  <PlanPrice amount={plan.price} />
                  <p className="mt-2 text-sm text-zinc-600">{plan.tagline}</p>
                  <ul className="mt-5 space-y-2 text-sm text-zinc-700">
                    {plan.highlights.map((line) => (
                      <li key={line}>· {line}</li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
          <p className="mt-6 text-xs leading-5 text-zinc-500">
            미투표·미납 콕콕, CSV 매칭, 연간 현황은 이용권 기능입니다. 엔빵 콕콕은 멤버가 보낼 수
            있으며 이용권과 무관합니다.
          </p>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <h2 className="text-3xl font-black tracking-tight">자주 묻는 질문</h2>
            <div className="mt-8 space-y-3">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="rounded-2xl border bg-[#F8FBFF] px-5 py-4 open:bg-white"
                >
                  <summary className="cursor-pointer font-semibold">{item.q}</summary>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-20">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-3xl bg-[#1677FF] px-8 py-10 text-white sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-black tracking-tight">지금 모임을 캘린더에 올려 보세요</h2>
              <p className="mt-2 text-sm text-white/85">
                가입은 이메일과 비밀번호면 됩니다. 초대 링크로 들어온 멤버도 바로 일정을 봅니다.
              </p>
            </div>
            <Link
              href={APP_PATH}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#1677FF] hover:bg-zinc-50"
            >
              <Users className="size-4" />
              캘린더 열기
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
