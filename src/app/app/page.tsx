import { SignupScreen } from "@/components/wecal/signup-screen";
import { WecalApp } from "@/components/wecal/wecal-app";
import { findAccountByToken } from "@/lib/accounts";
import { getAppState } from "@/lib/repository";
import { readSessionToken } from "@/lib/session";
import { APP_PATH } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string }>;
}) {
  const { calendar } = await searchParams;
  if (!isSupabaseConfigured()) {
    return <WecalApp initial={await getAppState()} initialCalendarId={calendar} />;
  }
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) return <SignupScreen returnTo={APP_PATH} />;
  return <WecalApp initial={await getAppState()} initialCalendarId={calendar} />;
}
