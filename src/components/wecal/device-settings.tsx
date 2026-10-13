"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AUTO_LOGIN_PREF,
  AUTO_START_PREF,
  downloadStartupShortcut,
  readLocalFlag,
  startupKind,
  writeLocalFlag,
} from "@/lib/device-prefs";

function startGuide(kind: ReturnType<typeof startupKind>) {
  if (kind === "windows") {
    return "받은 WeCal-시작.url을 Win+R → shell:startup 폴더에 넣으면 컴퓨터가 켜질 때 열립니다.";
  }
  if (kind === "mac") {
    return "받은 WeCal-시작.command를 시스템 설정 → 일반 → 로그인 항목에 추가하면 켤 때 열립니다.";
  }
  return "받은 WeCal-시작.desktop을 ~/.config/autostart/ 에 넣으면 켤 때 열립니다.";
}

export function DeviceSettings() {
  const [ready, setReady] = useState(false);
  const [autoLogin, setAutoLogin] = useState(true);
  const [autoStart, setAutoStart] = useState(false);
  const [kind, setKind] = useState<ReturnType<typeof startupKind>>("linux");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const localLogin = readLocalFlag(AUTO_LOGIN_PREF, true);
      const localStart = readLocalFlag(AUTO_START_PREF, false);
      try {
        const response = await fetch("/api/v1/auth/session");
        const json = (await response.json()) as { persist?: boolean };
        if (!cancelled) setAutoLogin(Boolean(json.persist ?? localLogin));
      } catch {
        if (!cancelled) setAutoLogin(localLogin);
      }
      if (!cancelled) {
        setAutoStart(localStart);
        setKind(startupKind());
        setReady(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggleAutoLogin(next: boolean) {
    if (busy) return;
    setBusy(true);
    setAutoLogin(next);
    writeLocalFlag(AUTO_LOGIN_PREF, next);
    try {
      const response = await fetch("/api/v1/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persist: next }),
      });
      if (!response.ok) throw new Error("fail");
      toast.success(
        next
          ? "자동 로그인을 켰습니다. 브라우저를 닫아도 로그인 상태가 남습니다."
          : "자동 로그인을 껐습니다. 브라우저를 닫으면 다시 로그인해야 합니다.",
      );
    } catch {
      setAutoLogin(!next);
      writeLocalFlag(AUTO_LOGIN_PREF, !next);
      toast.error("자동 로그인을 바꾸지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  function toggleAutoStart(next: boolean) {
    setAutoStart(next);
    writeLocalFlag(AUTO_START_PREF, next);
    if (next) {
      downloadStartupShortcut();
      toast.success("시작 바로가기를 받았습니다. 안내대로 시작 프로그램에 넣어 주세요.");
      return;
    }
    toast.success("자동 실행을 껐습니다. 시작 프로그램에 넣은 바로가기는 직접 지우면 됩니다.");
  }

  return (
    <section className="space-y-3 rounded-lg border p-3">
      <p className="text-sm font-semibold lg:hidden">이 기기 설정</p>
      <p className="hidden text-sm font-semibold lg:block">이 컴퓨터 설정</p>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">자동 로그인</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            켜면 이 브라우저를 닫아도 90일 동안 로그인 상태가 유지됩니다.
          </p>
        </div>
        <Switch
          checked={autoLogin}
          disabled={!ready || busy}
          onCheckedChange={(value) => void toggleAutoLogin(Boolean(value))}
        />
      </div>
      <div className="hidden space-y-3 lg:block">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium">컴퓨터 켤 때 자동 실행</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {ready ? startGuide(kind) : "이 컴퓨터의 시작 방법을 확인하는 중…"}
            </p>
          </div>
          <Switch
            checked={autoStart}
            disabled={!ready}
            onCheckedChange={(value) => toggleAutoStart(Boolean(value))}
          />
        </div>
        {autoStart ? (
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full text-xs"
              onClick={() => {
                downloadStartupShortcut();
                toast.success("시작 바로가기를 다시 받았습니다.");
              }}
            >
              시작 바로가기 다시 받기
            </Button>
            <p className="text-[11px] text-muted-foreground">
              브라우저만으로는 시작 프로그램 폴더를 직접 고칠 수 없습니다. 받은 파일을 한 번만
              넣어 두면, 다음 부팅부터 WeCal이 열립니다. 자동 로그인을 켜 두면 바로 캘린더로
              들어갑니다.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
