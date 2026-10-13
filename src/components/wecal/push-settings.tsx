"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  disablePushSubscription,
  enablePushSubscription,
  fetchPushConfig,
  getPushSubscription,
  iosNeedsHomeScreen,
  pushSupported,
  showDeviceNotification,
  syncPushSubscriptionIfGranted,
} from "@/lib/web-push-client";

export function PushSettings() {
  const [ready, setReady] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [supported, setSupported] = useState(false);
  const [iosHome, setIosHome] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const can = pushSupported();
      const home = iosNeedsHomeScreen();
      setSupported(can);
      setIosHome(home);
      try {
        const json = await fetchPushConfig();
        if (!cancelled) setConfigured(Boolean(json.configured));
      } catch {
        if (!cancelled) setConfigured(false);
      }
      const restored = await syncPushSubscriptionIfGranted();
      if (can) {
        const subscription = await getPushSubscription();
        if (!cancelled) setEnabled(Boolean(subscription) || restored);
      }
      if (!cancelled) setReady(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle(next: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      if (!next) {
        await disablePushSubscription();
        setEnabled(false);
        toast.success("앱 푸시를 껐습니다.");
        return;
      }
      const result = await enablePushSubscription();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setEnabled(true);
      toast.success("앱 푸시를 켰습니다. 일정 사전 알림이 이 기기로 옵니다.");
    } catch {
      toast.error("앱 푸시를 바꾸지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    const ok = await showDeviceNotification({
      title: "WeCal 시험 알림",
      body: "휴대폰 푸시가 이렇게 옵니다. 일정 사전 알림도 같은 방식으로 잠금 화면에 표시됩니다.",
      url: "/app",
      tag: "wecal-test",
    });
    if (ok) toast.success("시험 알림을 보냈습니다. 알림 창을 확인해 주세요.");
    else toast.error("시험 알림을 띄우지 못했습니다. 알림 권한을 확인해 주세요.");
  }

  return (
    <section className="rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">앱 푸시</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            일정 사전 알림과 투표·회비 콕콕을 이 휴대폰으로 받습니다. 앱을 닫아도 잠금 화면으로
            옵니다. 카카오 알림톡은 다음에 연결합니다.
          </p>
        </div>
        <Switch
          checked={enabled}
          disabled={!ready || busy || !supported || !configured || iosHome}
          onCheckedChange={(value) => void toggle(Boolean(value))}
        />
      </div>
      {!ready ? (
        <p className="mt-2 text-[11px] text-muted-foreground">푸시 설정을 확인하는 중…</p>
      ) : iosHome ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          아이폰은 Safari 공유 → 홈 화면에 추가한 뒤, 홈 화면 WeCal에서 이 스위치를 켜 주세요.
        </p>
      ) : !supported ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          이 브라우저는 앱 푸시를 지원하지 않거나 보안 주소(https, 127.0.0.1)가 아닙니다.
        </p>
      ) : !configured ? (
        <p className="mt-2 text-[11px] text-muted-foreground">서버에 VAPID 키가 없어 푸시를 켤 수 없습니다.</p>
      ) : enabled ? (
        <div className="mt-2 space-y-2">
          <p className="text-[11px] text-emerald-700">
            이 기기에서 일정 사전 알림과 콕콕을 받습니다.
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-8 w-full text-xs"
            onClick={() => void sendTest()}
          >
            시험 알림 보내기
          </Button>
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">스위치를 켜면 브라우저 알림 허용을 묻습니다.</p>
      )}
    </section>
  );
}
