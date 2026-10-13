"use client";

import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  enablePushSubscription,
  fetchPushConfig,
  getPushSubscription,
  iosNeedsHomeScreen,
  pushSupported,
  syncPushSubscriptionIfGranted,
} from "@/lib/web-push-client";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "wecal_push_banner_dismissed_at";
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

function dismissedRecently() {
  if (typeof window === "undefined") return false;
  const raw = window.localStorage.getItem(DISMISS_KEY);
  const at = raw ? Number(raw) : 0;
  return Number.isFinite(at) && Date.now() - at < DISMISS_MS;
}

export function PushEnableBanner({ className }: { className?: string }) {
  const [visible, setVisible] = useState(false);
  const [iosHome, setIosHome] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (dismissedRecently()) return;
      const ios = iosNeedsHomeScreen();
      const can = pushSupported();
      if (!can && !ios) return;
      try {
        const config = await fetchPushConfig();
        if (!config.configured) return;
      } catch {
        return;
      }
      const restored = await syncPushSubscriptionIfGranted();
      if (cancelled) return;
      if (restored) return;
      if (can) {
        const subscription = await getPushSubscription();
        if (subscription) return;
      }
      setIosHome(ios);
      setVisible(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  function dismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }

  async function enable() {
    if (busy) return;
    setBusy(true);
    const result = await enablePushSubscription();
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setVisible(false);
    toast.success("푸시 알림을 켰습니다. 일정 시간이 되면 잠금 화면으로 옵니다.");
  }

  if (!visible) return null;

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border border-[#c6dafc] bg-[#e8f0fe] px-3 py-2.5 text-[#174ea6]",
        className,
      )}
    >
      <BellRing className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">일정 푸시 알림</p>
        <p className="mt-0.5 text-[11px] leading-4">
          {iosHome
            ? "아이폰은 Safari 공유 → 홈 화면에 추가한 다음, 홈 화면 WeCal에서 푸시를 켜면 잠금 화면으로 사전 알림이 옵니다."
            : "앱을 닫아도 사전 알림이 휴대폰 푸시로 옵니다. 투표·회비 콕콕도 같이 받습니다."}
        </p>
        {iosHome ? (
          <p className="mt-1 text-[11px] leading-4">
            홈 화면에 추가한 뒤에는 이 배너에서 바로 켤 수 있습니다.
          </p>
        ) : (
          <Button
            size="sm"
            className="mt-2 h-8 bg-[#1677FF] text-white hover:bg-[#1677FF]/90"
            disabled={busy}
            onClick={() => void enable()}
          >
            {busy ? "켜는 중..." : "푸시 알림 켜기"}
          </Button>
        )}
      </div>
      <button
        type="button"
        aria-label="닫기"
        className="shrink-0 rounded-md p-1 text-[#174ea6]/70 hover:bg-white/60"
        onClick={dismiss}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
