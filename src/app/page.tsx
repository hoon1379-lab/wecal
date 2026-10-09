import { WecalApp } from "@/components/wecal/wecal-app";
import { getState } from "@/lib/store";

export default function Page() {
  return <WecalApp initial={getState()} />;
}
