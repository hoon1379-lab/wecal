"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    window.isSecureContext
  );
}

export function PushSettings() {
  const [ready, setReady] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const can = pushSupported();
      setSupported(can);
      try {
        const response = await fetch("/api/v1/push");
        const json = (await response.json()) as { configured?: boolean };
        if (!cancelled) setConfigured(Boolean(json.configured));
      } catch {
        if (!cancelled) setConfigured(false);
      }
      if (can) {
        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.getSubscription();
        if (!cancelled) setEnabled(Boolean(subscription));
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
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await fetch("/api/v1/push", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          });
          await subscription.unsubscribe();
        }
        setEnabled(false);
        toast.success("앱 푸시를 껐습니다.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("브라우저에서 알림을 허용해 주세요.");
        return;
      }
      const keyResponse = await fetch("/api/v1/push");
      const keyJson = (await keyResponse.json()) as { publicKey?: string; configured?: boolean };
      if (!keyJson.configured || !keyJson.publicKey) {
        toast.error("앱 푸시 키가 아직 설정되지 않았습니다.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
      });
      const json = subscription.toJSON();
      const response = await fetch("/api/v1/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(result.error ?? "앱 푸시를 켜지 못했습니다.");
        return;
      }
      setEnabled(true);
      toast.success("앱 푸시를 켰습니다. 확인 알림이 곧 옵니다.");
    } catch {
      toast.error("앱 푸시를 바꾸지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">앱 푸시</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            투표·회비 콕콕을 이 기기로 받습니다. 카카오 알림톡은 다음에 연결합니다.
          </p>
        </div>
        <Switch
          checked={enabled}
          disabled={!ready || busy || !supported || !configured}
          onCheckedChange={(value) => void toggle(Boolean(value))}
        />
      </div>
      {!ready ? (
        <p className="mt-2 text-[11px] text-muted-foreground">푸시 설정을 확인하는 중…</p>
      ) : !supported ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          이 브라우저는 앱 푸시를 지원하지 않거나 보안 주소(https, 127.0.0.1)가 아닙니다.
        </p>
      ) : !configured ? (
        <p className="mt-2 text-[11px] text-muted-foreground">서버에 VAPID 키가 없어 푸시를 켤 수 없습니다.</p>
      ) : enabled ? (
        <p className="mt-2 text-[11px] text-emerald-700">이 기기에서 콕콕 알림을 받습니다.</p>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">스위치를 켜면 브라우저 알림 허용을 묻습니다.</p>
      )}
    </section>
  );
}
