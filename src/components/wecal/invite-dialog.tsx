"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppPopup, AppPopupFooter } from "@/components/wecal/app-popup";
import { CalendarChipList } from "@/components/wecal/calendar-chips";
import { canInviteToCalendar, type Calendar } from "@/lib/types";

export function InviteDialog({
  open,
  calendars,
  calendarId,
  onCalendarId,
  onClose,
}: {
  open: boolean;
  calendars: Calendar[];
  calendarId: string;
  onCalendarId: (id: string) => void;
  onClose: () => void;
}) {
  const resolvedId = calendarId || calendars.find((item) => canInviteToCalendar(item))?.id || "";
  const calendar = calendars.find((item) => item.id === resolvedId);

  return (
    <AppPopup open={open} labelledBy="invite-title" onClose={onClose} size="wide">
      <div className="shrink-0 border-b px-3 py-2.5">
        <h2 id="invite-title" className="font-semibold">
          멤버 초대
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          초대 링크를 복사해 단체방에 보내면, 가입 전에는 일정을 웹사이트처럼 보기만 하고 가입해서
          들어오면 멤버가 됩니다. 여러 명이 들어올 수 있습니다.
        </p>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2.5">
        <div>
          <Label className="mb-1.5 block text-sm">초대할 캘린더</Label>
          <p className="mb-2 text-xs text-muted-foreground">
            칩을 눌러 어떤 캘린더로 초대할지 고릅니다. 보기 전용과 iCal은 대상이 아닙니다.
          </p>
          <CalendarChipList
            calendars={calendars.map((item) => ({
              calendar: item,
              enabled: canInviteToCalendar(item),
              hint:
                item.isIcal || item.type === "ICAL"
                  ? "구독"
                  : item.role === "VIEWER"
                    ? "보기"
                    : undefined,
            }))}
            selected={resolvedId ? [resolvedId] : []}
            onToggle={(id) => onCalendarId(id)}
          />
        </div>
        {calendar && canInviteToCalendar(calendar) ? (
          <InviteLinkBox key={calendar.id} calendar={calendar} />
        ) : (
          <p className="text-xs text-red-600">초대할 캘린더를 먼저 선택해 주세요.</p>
        )}
      </div>
      <AppPopupFooter>
        <Button variant="outline" className="h-10 w-full" onClick={onClose}>
          닫기
        </Button>
      </AppPopupFooter>
    </AppPopup>
  );
}

export function InviteLinkBox({ calendar }: { calendar: Calendar }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/calendars/${calendar.id}/invite-link`, { method: "POST" })
      .then((response) => response.json())
      .then((json: { url?: string; error?: string }) => {
        if (cancelled) return;
        if (json.url) setUrl(json.url);
        else setError(json.error ?? "초대 링크를 만들지 못했습니다.");
      })
      .catch(() => {
        if (!cancelled) setError("초대 링크를 만들지 못했습니다.");
      });
    return () => {
      cancelled = true;
    };
  }, [calendar.id]);

  async function copyLink() {
    if (!url) return;
    try {
      await Promise.race([
        navigator.clipboard.writeText(url),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error("clipboard-timeout")), 700);
        }),
      ]);
      toast.success("초대 링크를 복사했습니다. 단체방에 붙여 넣으면 됩니다.");
      return;
    } catch {
      const area = document.createElement("textarea");
      area.value = url;
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (ok) toast.success("초대 링크를 복사했습니다. 단체방에 붙여 넣으면 됩니다.");
      else toast.error("링크를 복사하지 못했습니다.");
    }
  }

  return (
    <div className="rounded-xl border border-[#1677FF]/30 bg-blue-50/50 p-2.5">
      <Label className="block text-sm font-semibold">초대 링크</Label>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        링크를 연 사람은 가입 전에 일정을 보기만 하고, 가입하면 이 캘린더 멤버가 됩니다. 단체방에
        보내면 여러 명이 들어올 수 있습니다.
      </p>
      <Input
        className="mt-1.5 bg-white"
        readOnly
        value={url || (error ? "" : "링크를 만드는 중...")}
        aria-label="초대 링크"
      />
      {error ? <p className="mt-2 text-xs text-[#FF4D4F]">{error}</p> : null}
      <Button
        type="button"
        className="mt-2 h-11 w-full bg-[#1677FF] text-sm font-semibold text-white hover:bg-[#1677FF]/90"
        disabled={!url}
        onClick={() => void copyLink()}
      >
        링크 복사하기
      </Button>
    </div>
  );
}
