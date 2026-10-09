import { WecalApp } from "@/components/wecal/wecal-app";
import { getAppState } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function Page() {
  return <WecalApp initial={await getAppState()} />;
}
