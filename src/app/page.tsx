import { WecalApp } from "@/components/wecal/wecal-app";
import { getAppState } from "@/lib/repository";

export default async function Page() {
  return <WecalApp initial={await getAppState()} />;
}
