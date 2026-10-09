import { SignupScreen } from "@/components/wecal/signup-screen";
import { WecalApp } from "@/components/wecal/wecal-app";
import { findAccountByToken } from "@/lib/accounts";
import { getAppState } from "@/lib/repository";
import { readSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) return <SignupScreen />;
  return <WecalApp initial={await getAppState()} />;
}
