"use client";

import { useState } from "react";
import { toast } from "sonner";
import { confirmedSeats, nextUpcomingPoll } from "@/lib/events";
import { ddayLabel, ddayTone, eventTimeLabel } from "@/lib/format";
import { eventDateKey, formatKoreanDate } from "@/lib/korean-calendar";
import { eventAuthorName, type AppState, type CalendarEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

export function UpcomingPollBanner({
  state,
  events,
  today,
  onState,
  onOpen,
}: {
  state: AppState;
  events: CalendarEvent[];
  today: string;
  onState: (state: AppState) => void;
  onOpen: (event: CalendarEvent) => void;
}) {
  const event = nextUpcomingPoll(events, state.responses, state.currentUserId, today);
  if (!event) {
    return (
      <div className="rounded-xl border bg-white px-3 py-2.5">
        <p className="text-[11px] font-semibold tracking-wide text-[#1677FF]">다가오는 일정</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          다음 주에 아직 투표하지 않은 일정이 없습니다. 이미 남긴 참석은 그 일정을 눌러 바꿀 수 있습니다.
        </p>
      </div>
    );
  }

  const current = event;
  const calendar = state.calendars.find((item) => item.id === current.calendarId);
  const confirmed = confirmedSeats(current, state.responses);
  const declined = state.responses.filter(
    (item) => item.eventId === current.id && item.status === "DECLINED",
  ).length;
  const wait = state.responses.filter(
    (item) => item.eventId === current.id && item.status === "WAITLIST",
  ).length;
  const date = formatKoreanDate(eventDateKey(current.startTime));
  const author = eventAuthorName(state.members, current.createdBy);

  return (
    <div className="rounded-xl border bg-white px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-wide text-[#1677FF]">다가오는 일정</p>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${ddayTone(ddayLabel(eventDateKey(current.startTime), today), true)}`}
            >
              {ddayLabel(eventDateKey(current.startTime), today)}
            </span>
          </div>
          <button type="button" className="mt-1 text-left" onClick={() => onOpen(current)}>
            <p className="font-semibold" data-upcoming-title="">
              {current.title}
            </p>
            <p className="text-xs text-muted-foreground">
              {calendar?.name} · {date} · {eventTimeLabel(current)}
            </p>
            {author ? (
              <p className="text-[11px] text-muted-foreground">작성 {author}</p>
            ) : null}
          </button>
          <p className="mt-1 text-sm">
            참석 {current.capacityLimit ? `${confirmed}/${current.capacityLimit}` : confirmed} · 불참{" "}
            {declined} · 대기 {wait} · 아직 응답 없음
          </p>
        </div>
        <BannerVote
          eventId={current.id}
          onState={onState}
        />
      </div>
    </div>
  );
}

function BannerVote({
  eventId,
  onState,
}: {
  eventId: string;
  onState: (state: AppState) => void;
}) {
  const [busy, setBusy] = useState<"CONFIRMED" | "DECLINED" | null>(null);

  async function vote(status: "CONFIRMED" | "DECLINED") {
    setBusy(status);
    try {
      const res = await fetch(`/api/v1/events/${eventId}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, guestCount: 0 }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "참석 여부를 바꾸지 못했습니다.");
        return;
      }
      onState(json.state);
      toast.success(
        status === "CONFIRMED"
          ? "참석으로 남겼습니다. 다음 일정을 보여 줍니다."
          : "불참으로 남겼습니다. 다음 일정을 보여 줍니다.",
      );
    } catch {
      toast.error("참석 여부를 바꾸지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex shrink-0 gap-1.5">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => void vote("CONFIRMED")}
        className={cn(
          "h-9 touch-manipulation rounded-lg bg-[#1677FF] px-3 text-sm font-semibold text-white",
          busy !== null && "opacity-70",
        )}
      >
        {busy === "CONFIRMED" ? "저장 중..." : "참석"}
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => void vote("DECLINED")}
        className={cn(
          "h-9 touch-manipulation rounded-lg border border-input bg-white px-3 text-sm font-semibold",
          busy !== null && "opacity-70",
        )}
      >
        {busy === "DECLINED" ? "저장 중..." : "불참"}
      </button>
    </div>
  );
}
