"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { loginWithKakaoSdk } from "@/lib/kakao-share";

export function KakaoAuthScreen({
  returnTo = "/app",
  error,
  jsConfigured,
  restConfigured,
}: {
  returnTo?: string;
  error?: string;
  jsConfigured: boolean;
  restConfigured: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const next = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/app";

  async function authorize() {
    setSaving(true);
    if (restConfigured) {
      window.location.href = `/api/v1/auth/kakao/start?returnTo=${encodeURIComponent(next)}`;
      return;
    }
    if (jsConfigured) {
      const result = await loginWithKakaoSdk();
      setSaving(false);
      if (result.status === "ok") {
        toast.success("카카오 인증이 완료되었습니다.");
        router.push(next);
        router.refresh();
        return;
      }
      toast.error("카카오 인증을 완료하지 못했습니다. 팝업을 허용한 뒤 다시 눌러 주세요.");
      return;
    }
    const res = await fetch("/api/v1/auth/kakao/demo-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const json = (await res.json()) as { error?: string; name?: string };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "카카오 인증에 실패했습니다.");
      return;
    }
    toast.success(`${json.name}님, 카카오 인증을 마쳤습니다.`);
    router.push(next);
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F8] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
        <WeCalMark
          href="/"
          className="text-xs font-semibold tracking-wide text-[#1677FF]"
          iconClassName="size-4"
        />
        <h1 className="mt-2 text-2xl font-black">카카오 계정 인증</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          카카오톡으로 캘린더를 초대하려면 카카오 로그인을 먼저 완료해야 합니다. 인증 후 친구에게
          초대 카드를 보냅니다.
        </p>
        {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
        {!jsConfigured && !restConfigured ? (
          <div className="mt-4 space-y-3">
            <p className="text-xs text-muted-foreground">
              카카오 앱 키가 없어 로컬에서는 이름 인증으로 연결합니다. 실제 카톡 전송은
              `KAKAO_REST_API_KEY`와 `NEXT_PUBLIC_KAKAO_JS_KEY`를 넣은 뒤 다시 인증하면 됩니다.
            </p>
            <Input
              autoFocus
              placeholder="카카오 프로필 이름"
              value={name}
              maxLength={20}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void authorize();
              }}
            />
          </div>
        ) : null}
        <Button
          className="mt-6 w-full bg-[#FEE500] text-[#191919] hover:bg-[#FEE500]/90"
          disabled={saving || (!jsConfigured && !restConfigured && !name.trim())}
          onClick={() => void authorize()}
        >
          {saving ? "인증 중..." : "카카오로 인증하기"}
        </Button>
        <Button variant="ghost" className="mt-2 w-full" onClick={() => router.push(next)}>
          나중에 하기
        </Button>
      </section>
    </main>
  );
}
