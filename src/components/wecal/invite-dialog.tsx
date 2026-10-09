"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Calendar } from "@/lib/types";

export function InviteDialog({
  open,
  calendars,
  calendarId,
  inviteName,
  onCalendarId,
  onInviteName,
  onClose,
  onInviteByName,
}: {
  open: boolean;
  calendars: Calendar[];
  calendarId: string;
  inviteName: string;
  onCalendarId: (id: string) => void;
  onInviteName: (name: string) => void;
  onClose: () => void;
  onInviteByName: () => void;
}) {
  const calendar = calendars.find((item) => item.id === calendarId);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-title"
        className="w-full max-w-md rounded-xl bg-white p-4"
      >
        <p id="invite-title" className="font-semibold">멤버 초대</p>
        <p className="mt-1 text-xs text-muted-foreground">
          링크를 받은 사람은 가입한 뒤 이 캘린더 멤버로 들어옵니다.
        </p>
        <Label className="mt-3 block">캘린더</Label>
        <select
          className="mt-1 h-9 w-full rounded-md border bg-white px-2 text-sm"
          value={calendarId}
          onChange={(event) => onCalendarId(event.target.value)}
        >
          {calendars.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {calendar ? <InviteLinkBox key={calendar.id} calendar={calendar} /> : null}
        <div className="mt-4 border-t pt-3">
          <Label>이름으로 바로 추가</Label>
          <Input
            className="mt-1"
            value={inviteName}
            onChange={(event) => onInviteName(event.target.value)}
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              닫기
            </Button>
            <Button variant="outline" disabled={!inviteName.trim()} onClick={onInviteByName}>
              이름으로 초대
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InviteLinkBox({ calendar }: { calendar: Calendar }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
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
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `WeCal 초대: ${calendar.name}`,
          text: message,
          url,
        });
        return;
      } catch (shareError) {
        if (shareError instanceof Error && shareError.name === "AbortError") return;
      }
    }
    const ok = await copyText(message);
    if (!ok) {
      toast.error("공유하지 못했습니다.");
      return;
    }
    toast.success(
      channel === "kakao"
        ? "카카오톡으로 바로 열 수 없어 초대 문구를 복사했습니다. 카카오톡에 붙여 넣으세요."
        : "이 브라우저에서는 공유 시트를 열 수 없어 초대 문구를 복사했습니다.",
    );
  }

  return (
    <div>
      <Label className="mt-3 block">초대 링크</Label>
      <Input className="mt-1" readOnly value={url || (error ? "" : "링크를 만드는 중...")} aria-label="초대 링크" />
      {error ? <p className="mt-2 text-xs text-[#FF4D4F]">{error}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={!url} onClick={copyLink}>
          링크 복사하기
        </Button>
        <Button className="bg-[#1677FF]" disabled={!url} onClick={() => setShareOpen((current) => !current)}>
          바로 공유하기
        </Button>
      </div>
      {shareOpen && url ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => shareChannel("sms")}>
            문자
          </Button>
          <Button variant="outline" onClick={() => shareChannel("kakao")}>
            카카오톡
          </Button>
          <Button variant="outline" onClick={() => shareChannel("mail")}>
            이메일
          </Button>
          <Button variant="outline" onClick={() => shareChannel("other")}>
            다른 앱
          </Button>
        </div>
      ) : null}
    </div>
  );
}
