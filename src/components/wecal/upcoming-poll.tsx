"use client";

import { useState } from "react";
import { toast } from "sonner";
import { confirmedSeats, displayTitle, nextUpcomingPoll, upcomingFromToday } from "@/lib/events";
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
  const ddayItems = upcomingFromToday(events, today);

  return (
    <div className="rounded-xl border bg-white px-3 py-2.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wide text-[#1677FF]">다가오는 일정</p>
          {event ? (
            <FeaturedPoll event={event} state={state} onState={onState} onOpen={onOpen} />
          ) : (
            <p className="mt-0.5 text-sm text-muted-foreground">
              다음 주에 아직 투표하지 않은 일정이 없습니다. 이미 남긴 참석은 그 일정을 눌러 바꿀 수
              있습니다.
            </p>
          )}
        </div>
        <TodayDdayList items={ddayItems} today={today} state={state} onOpen={onOpen} />
      </div>
    </div>
  );
}

function FeaturedPoll({
  event,
  state,
  onState,
  onOpen,
}: {
  event: CalendarEvent;
  state: AppState;
  onState: (state: AppState) => void;
  onOpen: (event: CalendarEvent) => void;
}) {
  const calendar = state.calendars.find((item) => item.id === event.calendarId);
  const confirmed = confirmedSeats(event, state.responses);
  const declined = state.responses.filter(
    (item) => item.eventId === event.id && item.status === "DECLINED",
  ).length;
  const wait = state.responses.filter(
    (item) => item.eventId === event.id && item.status === "WAITLIST",
  ).length;
  const date = formatKoreanDate(eventDateKey(event.startTime));
  const author = eventAuthorName(state.members, event.createdBy);

  return (
    <>
      <button type="button" className="mt-1 w-full text-left" onClick={() => onOpen(event)}>
        <p className="font-semibold" data-upcoming-title="">
          {displayTitle(event, state.currentUserId, calendar?.type ?? "PERSONAL")}
        </p>
        <p className="text-xs text-muted-foreground">
          {calendar?.name} · {date} · {eventTimeLabel(event)}
        </p>
        {calendar?.type === "WORK" && event.visibility === "BUSY" && event.createdBy !== state.currentUserId
          ? null
          : author ? <p className="text-[11px] text-muted-foreground">작성 {author}</p> : null}
      </button>
      {calendar?.type === "WORK" && event.visibility === "BUSY" && event.createdBy !== state.currentUserId ? (
        <p className="mt-1 text-sm text-muted-foreground">바쁨으로만 보입니다.</p>
      ) : (
        <>
          <p className="mt-1 text-sm">
            참석 {event.capacityLimit ? `${confirmed}/${event.capacityLimit}` : confirmed} · 불참{" "}
            {declined} · 대기 {wait} · 아직 응답 없음
          </p>
          <div className="mt-2">
            <BannerVote eventId={event.id} onState={onState} />
          </div>
        </>
      )}
    </>
  );
}

function TodayDdayList({
  items,
  today,
  state,
  onOpen,
}: {
  items: CalendarEvent[];
  today: string;
  state: AppState;
  onOpen: (event: CalendarEvent) => void;
}) {
  return (
    <aside className="w-[8.25rem] shrink-0 border-l border-[#e8eaed] pl-2.5">
      <p className="text-[10px] font-semibold tracking-wide text-muted-foreground">오늘 기준</p>
      {items.length === 0 ? (
        <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
          디데이로 켠 일정이 없습니다.
        </p>
      ) : (
        <ul className="mt-1 space-y-1">
          {items.map((item) => {
            const label = ddayLabel(eventDateKey(item.startTime), today);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className="flex w-full min-w-0 items-baseline gap-1 text-left"
                >
                  <span
                    className={cn(
                      "shrink-0 rounded px-1 py-px text-[9px] font-bold leading-3",
                      ddayTone(label, true),
                    )}
                  >
                    {label}
                  </span>
                  <span className="min-w-0 truncate text-[10px] leading-3 text-[#202124]">
                    {displayTitle(
                      item,
                      state.currentUserId,
                      state.calendars.find((calendar) => calendar.id === item.calendarId)?.type ?? "PERSONAL",
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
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
