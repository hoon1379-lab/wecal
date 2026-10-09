import { SignupScreen } from "@/components/wecal/signup-screen";
import { BillingScreen } from "@/components/wecal/billing-screen";
import { findAccountByToken } from "@/lib/accounts";
import { getAppState } from "@/lib/repository";
import { readSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) return <SignupScreen returnTo="/billing" />;
  const state = await getAppState();
  return <BillingScreen currentPlan={state.settings.billingPlan} />;
}
