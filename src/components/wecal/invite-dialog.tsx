"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppPopup, AppPopupFooter } from "@/components/wecal/app-popup";
import { CalendarChipList } from "@/components/wecal/calendar-chips";
import { shareInviteGeneric, shareInviteToKakao } from "@/lib/kakao-share";
import { canInviteToCalendar, type Calendar, type KakaoAuthState } from "@/lib/types";

export function InviteDialog({
  open,
  calendars,
  calendarId,
  inviteName,
  kakao,
  onCalendarId,
  onInviteName,
  onClose,
  onInviteByName,
}: {
  open: boolean;
  calendars: Calendar[];
  calendarId: string;
  inviteName: string;
  kakao: KakaoAuthState;
  onCalendarId: (id: string) => void;
  onInviteName: (name: string) => void;
  onClose: () => void;
  onInviteByName: () => void;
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
          초대할 캘린더를 고른 뒤 링크를 복사하거나 카카오톡으로 바로 보냅니다.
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
          <InviteLinkBox key={calendar.id} calendar={calendar} kakao={kakao} />
        ) : (
          <p className="text-xs text-red-600">초대할 캘린더를 먼저 선택해 주세요.</p>
        )}
        <div className="border-t pt-3">
          <Label>이름으로 바로 추가</Label>
          <Input
            className="mt-1"
            value={inviteName}
            onChange={(event) => onInviteName(event.target.value)}
          />
        </div>
      </div>
      <AppPopupFooter>
        <div className="flex gap-1.5">
          <Button variant="outline" className="h-10 flex-1" onClick={onClose}>
            닫기
          </Button>
          <Button
            variant="outline"
            className="h-10 flex-1"
            disabled={!inviteName.trim()}
            onClick={onInviteByName}
          >
            이름으로 초대
          </Button>
        </div>
      </AppPopupFooter>
    </AppPopup>
  );
}

export function InviteLinkBox({ calendar, kakao }: { calendar: Calendar; kakao?: KakaoAuthState }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const message = `WeCal에서 「${calendar.name}」 캘린더에 초대합니다.\n${url}`;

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

  async function copyText(value: string) {
    try {
      await Promise.race([
        navigator.clipboard.writeText(value),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error("clipboard-timeout")), 700);
        }),
      ]);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  }

  async function copyLink() {
    if (!url) return;
    const ok = await copyText(url);
    if (ok) toast.success("초대 링크를 복사했습니다.");
    else toast.error("링크를 복사하지 못했습니다.");
  }

  async function shareChannel(channel: "sms" | "kakao" | "mail" | "other") {
    if (!url) return;
    if (channel === "sms") {
      window.location.href = `sms:?&body=${encodeURIComponent(message)}`;
      return;
    }
    if (channel === "mail") {
      const subject = encodeURIComponent(`WeCal 초대: ${calendar.name}`);
      window.location.href = `mailto:?subject=${subject}&body=${encodeURIComponent(message)}`;
      return;
    }
    if (channel === "kakao") {
      if (!kakao?.authenticated) {
        window.location.href = `/api/v1/auth/kakao/start?returnTo=${encodeURIComponent("/app?invite=1")}`;
        return;
      }
      const result = await shareInviteToKakao({
        calendarName: calendar.name,
        url,
        message,
        authenticated: kakao.authenticated,
      });
      if (result === "kakao" || result === "sheet" || result === "abort") return;
      const ok = await copyText(message);
      if (ok) toast.success("카카오톡이 바로 열리지 않아 초대 문구를 복사했습니다. 카카오톡에 붙여 넣으세요.");
      else toast.error("카카오톡으로 공유하지 못했습니다.");
      return;
    }
    const result = await shareInviteGeneric({
      calendarName: calendar.name,
      url,
      message,
    });
    if (result === "sheet" || result === "abort") return;
    const ok = await copyText(message);
    if (!ok) {
      toast.error("공유하지 못했습니다.");
      return;
    }
    toast.success("이 브라우저에서는 공유 시트를 열 수 없어 초대 문구를 복사했습니다.");
  }

  return (
    <div className="rounded-xl border border-[#1677FF]/30 bg-blue-50/50 p-2.5">
      <Label className="block text-sm font-semibold">초대 링크</Label>
      <Input
        className="mt-1 bg-white"
        readOnly
        value={url || (error ? "" : "링크를 만드는 중...")}
        aria-label="초대 링크"
      />
      {error ? <p className="mt-2 text-xs text-[#FF4D4F]">{error}</p> : null}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 bg-white text-sm font-semibold"
          disabled={!url}
          onClick={() => void copyLink()}
        >
          링크 복사하기
        </Button>
        <Button
          type="button"
          className="h-11 bg-[#1677FF] text-sm font-semibold text-white hover:bg-[#1677FF]/90"
          disabled={!url}
          onClick={() => void shareChannel("other")}
        >
          바로 공유하기
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        {kakao?.authenticated
          ? "카카오 인증이 되어 있습니다. 카카오톡을 누르면 초대 카드가 열립니다."
          : "카카오톡 초대는 카카오 계정 인증 후에 보낼 수 있습니다."}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="bg-white" disabled={!url} onClick={() => void shareChannel("sms")}>
          문자
        </Button>
        <Button
          type="button"
          className="bg-[#FEE500] text-[#191919] hover:bg-[#FEE500]/90"
          disabled={!url}
          onClick={() => void shareChannel("kakao")}
        >
          {kakao?.authenticated ? "카카오톡" : "카카오 인증 후 보내기"}
        </Button>
        <Button type="button" variant="outline" className="bg-white" disabled={!url} onClick={() => void shareChannel("mail")}>
          이메일
        </Button>
        <Button type="button" variant="outline" className="bg-white" disabled={!url} onClick={() => void shareChannel("other")}>
          다른 앱
        </Button>
      </div>
    </div>
  );
}
