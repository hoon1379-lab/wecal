import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { InvitePreviewBoard } from "@/components/wecal/invite-preview";
import { SignupScreen } from "@/components/wecal/signup-screen";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { findAccountByToken } from "@/lib/accounts";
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

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const returnTo = `/invite/${token}`;
  const session = await readSessionToken();
  const account = session ? await findAccountByToken(session) : null;

  if (account) {
    const result = await acceptInviteApp(token);
    if ("error" in result && result.error) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#F4F6F8] px-4">
          <section className="w-full max-w-md rounded-2xl border bg-white p-6">
            <WeCalMark
              href="/app"
              className="text-xs font-semibold text-[#1677FF]"
              iconClassName="size-4"
            />
            <h1 className="mt-2 text-xl font-black">초대를 열 수 없습니다</h1>
            <p className="mt-2 text-sm text-muted-foreground">{result.error}</p>
            <Link href="/app" className="mt-4 inline-block text-sm font-semibold text-[#1677FF]">
              캘린더로 돌아가기
            </Link>
          </section>
        </main>
      );
    }
    redirect(`/app?calendar=${result.calendarId}`);
  }

  const preview = await getInvitePreviewApp(token);
  if ("error" in preview) return <InviteError message={preview.error} />;

  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <SiteHeader />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <InvitePreviewBoard preview={preview} />
        <aside className="lg:sticky lg:top-24">
          <SignupScreen
            returnTo={returnTo}
            embedded
            calendarName={preview.name}
            inviteToken={token}
          />
        </aside>
      </div>
      <SiteFooter />
    </div>
  );
}
