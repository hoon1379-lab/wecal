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
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[110]">
      <div className="absolute inset-0 bg-black/50" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reminder-alert-title"
        aria-describedby="reminder-alert-body"
        className="absolute top-1/2 left-1/2 w-[min(100%-1.5rem,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-4 shadow-2xl"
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
          <p>확인을 눌러야 이 창이 닫힙니다. 일정을 놓치지 않게 먼저 확인해 주세요.</p>
          {remaining > 1 ? <p>이어서 알림 {remaining - 1}건이 더 있습니다.</p> : null}
        </div>
        <Button className="mt-4 w-full bg-[#1677FF]" onClick={onConfirm}>
          확인
        </Button>
      </div>
    </div>
  );
}
