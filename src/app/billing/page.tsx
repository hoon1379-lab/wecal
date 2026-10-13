import { SignupScreen } from "@/components/wecal/signup-screen";
import { BillingScreen } from "@/components/wecal/billing-screen";
import { findAccountByToken } from "@/lib/accounts";
import { getAppState } from "@/lib/repository";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string; paid?: string; trial?: string }>;
}) {
  const { calendar, paid, trial } = await searchParams;
  const paidOk = paid === "1";
  const trialOk = trial === "1";
  if (!isSupabaseConfigured()) {
    const state = await getAppState();
    return (
      <BillingScreen state={state} focusCalendarId={calendar} paid={paidOk} trial={trialOk} />
    );
  }
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) return <SignupScreen returnTo="/billing" />;
  const state = await getAppState();
  return <BillingScreen state={state} focusCalendarId={calendar} paid={paidOk} trial={trialOk} />;
}
