"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import type { ReminderAlert as ReminderAlertItem } from "@/lib/reminder-alerts";

export function ReminderAlert({
  alert,
  remaining,
  onConfirm,
}: {
  alert: ReminderAlertItem;
  remaining: number;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-[110] p-3 sm:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reminder-alert-title"
        aria-describedby="reminder-alert-body"
        className="pointer-events-auto absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] w-[min(100%-1.5rem,22rem)] rounded-xl border bg-white p-4 shadow-2xl sm:right-4 sm:bottom-4"
      >
        <p className="text-xs font-semibold tracking-wide text-[#1677FF]">사전 알림</p>
        <h2 id="reminder-alert-title" className="mt-1 text-lg font-black">
          {alert.title}
        </h2>
        <div id="reminder-alert-body" className="mt-2 space-y-1 text-sm text-muted-foreground">
          <p>
            {alert.calendarName} · {alert.when}
          </p>
          {alert.location ? <p>{alert.location}</p> : null}
          <p className="font-medium text-[#202124]">{alert.offsetLabels.join(" · ")}</p>
          {alert.kind === "billing" ? (
            <p>확인을 눌러야 이 창이 닫힙니다. 결제 후 해당 월은 환불이 불가능합니다.</p>
          ) : (
            <p>확인을 눌러야 이 창이 닫힙니다. 일정을 놓치지 않게 먼저 확인해 주세요.</p>
          )}
          {remaining > 1 ? <p>이어서 알림 {remaining - 1}건이 더 있습니다.</p> : null}
        </div>
        <Button className="mt-4 w-full bg-[#1677FF]" onClick={onConfirm}>
          확인
        </Button>
      </div>
    </div>
  );
}
