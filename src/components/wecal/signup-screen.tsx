"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { AUTH_PROVIDERS, PROVIDER_LABEL } from "@/lib/auth-providers";
import type { AuthProvider } from "@/lib/types";

export function SignupScreen({ returnTo }: { returnTo?: string }) {
  const router = useRouter();
  const [provider, setProvider] = useState<AuthProvider | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const selected = AUTH_PROVIDERS.find((item) => item.id === provider);

  async function submit() {
    if (!provider) return;
    setSaving(true);
    const res = await fetch("/api/v1/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, name }),
    });
    const json = (await res.json()) as { error?: string; name?: string };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "가입에 실패했습니다.");
      return;
    }
    toast.success(`${json.name}님, ${PROVIDER_LABEL[provider]} 계정으로 들어왔습니다.`);
    if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) router.push(returnTo);
    else router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F8] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
        <WeCalMark
          href="/"
          className="text-xs font-semibold tracking-wide text-[#1677FF]"
          iconClassName="size-4"
        />
        <h1 className="mt-2 text-2xl font-black">가입하고 캘린더를 여세요</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          공유 캘린더는 가입한 사람만 볼 수 있습니다. 카카오, Google, 네이버, Apple 계정으로 시작하세요.
        </p>

        {selected ? (
          <div className="mt-6 space-y-3">
            <p className="text-sm font-semibold">
              {PROVIDER_LABEL[selected.id]} 계정으로 가입
              {selected.recommended ? (
                <span className="ml-2 rounded-full bg-[#FEE500] px-2 py-0.5 text-[11px] text-[#191919]">
                  추천
                </span>
              ) : null}
            </p>
            <p className="text-xs text-muted-foreground">
              {PROVIDER_LABEL[selected.id]} 프로필에 보일 이름을 입력하면 이 워크스페이스 멤버로 등록됩니다.
            </p>
            <Input
              autoFocus
              placeholder={`${PROVIDER_LABEL[selected.id]} 프로필 이름`}
              value={name}
              maxLength={20}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void submit();
              }}
            />
            <Button className="w-full bg-[#1677FF]" disabled={saving || !name.trim()} onClick={submit}>
              {saving ? "가입 중..." : "가입하고 들어가기"}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setProvider(null)}>
              다른 방법으로
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-2">
            {AUTH_PROVIDERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "kakao") {
                    window.location.href = "/api/v1/auth/kakao/start";
                    return;
                  }
                  setProvider(item.id);
                }}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold"
                style={{
                  background: item.background,
                  color: item.color,
                  border: item.border ? `1px solid ${item.border}` : undefined,
                }}
              >
                <span>
                  {item.label}
                  <span className="mt-0.5 block text-[11px] font-normal opacity-70">{item.hint}</span>
                </span>
                {item.recommended ? (
                  <span className="rounded-full bg-[#191919] px-2 py-0.5 text-[11px] font-bold text-[#FEE500]">
                    추천
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
