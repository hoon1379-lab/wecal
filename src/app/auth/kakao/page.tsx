import { KakaoAuthScreen } from "@/components/wecal/kakao-auth-screen";
import { isKakaoJsConfigured, isKakaoRestConfigured } from "@/lib/kakao-oauth";

export const dynamic = "force-dynamic";

export default async function KakaoAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; error?: string; mode?: string }>;
}) {
  const { returnTo, error } = await searchParams;
  return (
    <KakaoAuthScreen
      returnTo={returnTo}
      error={error}
      jsConfigured={isKakaoJsConfigured()}
      restConfigured={isKakaoRestConfigured()}
    />
  );
}
