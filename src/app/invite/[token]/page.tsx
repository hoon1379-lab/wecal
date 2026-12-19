import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { InvitePreviewBoard } from "@/components/wecal/invite-preview";
import { SignupScreen } from "@/components/wecal/signup-screen";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { findAccountByToken } from "@/lib/accounts";
import { isInviteToken, type InvitePreview } from "@/lib/invite";
import { acceptInviteApp, getInvitePreviewApp } from "@/lib/repository";
import { readSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

function InviteError({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F8] px-4">
      <section className="w-full max-w-md rounded-2xl border bg-white p-6">
        <WeCalMark href="/" className="text-xs font-semibold text-[#1677FF]" iconClassName="size-4" />
        <h1 className="mt-2 text-xl font-black">초대를 열 수 없습니다</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-[#1677FF]">
          홈페이지로 돌아가기
        </Link>
      </section>
    </main>
  );
}

function InviteGuestLayout({
  token,
  preview,
  joinError,
  signedIn,
}: {
  token: string;
  preview: InvitePreview;
  joinError?: string;
  signedIn?: boolean;
}) {
  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <SiteHeader
        ctaHref={signedIn ? "/app" : "#join"}
        ctaLabel={signedIn ? "내 캘린더" : "멤버로 들어오기"}
        showLogin={false}
      />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <InvitePreviewBoard preview={preview} blocked={Boolean(joinError || preview.joinBlocked)} />
        <aside id="join" className="lg:sticky lg:top-24">
          {signedIn ? (
            <section className="rounded-2xl border bg-white p-6 shadow-sm">
              <h2 className="text-2xl font-black">멤버로 들어오지 못했습니다</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {joinError ?? preview.joinBlocked ?? "이 캘린더에 지금은 들어올 수 없습니다."}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">일정은 이 페이지에서 계속 볼 수 있습니다.</p>
              <Link
                href="/app"
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#1677FF] text-sm font-semibold text-white"
              >
                내 캘린더로 가기
              </Link>
            </section>
          ) : (
            <SignupScreen
              returnTo={`/invite/${token}`}
              embedded
              calendarName={preview.name}
              joinBlocked={preview.joinBlocked}
            />
          )}
        </aside>
      </div>
      <SiteFooter />
    </div>
  );
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isInviteToken(token)) return <InviteError message="초대 링크가 유효하지 않습니다." />;
  const preview = await getInvitePreviewApp(token);
  if ("error" in preview) return <InviteError message={preview.error} />;

  const session = await readSessionToken();
  const account = session ? await findAccountByToken(session) : null;

  if (account) {
    const result = await acceptInviteApp(token);
    if (!("error" in result && result.error)) {
      redirect(`/app?calendar=${result.calendarId}`);
    }
    return <InviteGuestLayout token={token} preview={preview} joinError={result.error} signedIn />;
  }

  return <InviteGuestLayout token={token} preview={preview} />;
}
