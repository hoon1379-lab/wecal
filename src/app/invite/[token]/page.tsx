import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupScreen } from "@/components/wecal/signup-screen";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { findAccountByToken } from "@/lib/accounts";
import { acceptInviteApp } from "@/lib/repository";
import { readSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const returnTo = `/invite/${token}`;
  const session = await readSessionToken();
  const account = session ? await findAccountByToken(session) : null;
  if (!account) return <SignupScreen returnTo={returnTo} />;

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
