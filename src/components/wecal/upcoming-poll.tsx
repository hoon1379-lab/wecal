"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { confirmedSeats, nextUpcomingPoll } from "@/lib/events";
import { eventTimeLabel } from "@/lib/format";
import { eventDateKey, formatKoreanDate } from "@/lib/korean-calendar";
import type { AppState, CalendarEvent } from "@/lib/types";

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
          다음 주까지 아직 투표하지 않은 일정이 없습니다. 이미 남긴 참석은 그 일정을 눌러 바꿀 수 있습니다.
        </p>
      </div>
    );
  }

  const calendar = state.calendars.find((item) => item.id === event.calendarId);
  const confirmed = confirmedSeats(event, state.responses);
  const declined = state.responses.filter(
    (item) => item.eventId === event.id && item.status === "DECLINED",
  ).length;
  const wait = state.responses.filter(
    (item) => item.eventId === event.id && item.status === "WAITLIST",
  ).length;
  const date = formatKoreanDate(eventDateKey(event.startTime));

  async function vote(status: "CONFIRMED" | "DECLINED") {
    const res = await fetch(`/api/v1/events/${event.id}/rsvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, guestCount: 0 }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error);
      return;
    }
    onState(json.state);
    toast.success(
      status === "CONFIRMED"
        ? "참석으로 남겼습니다. 다음 일정을 보여 줍니다."
        : "불참으로 남겼습니다. 다음 일정을 보여 줍니다.",
    );
  }

  return (
    <div className="rounded-xl border bg-white px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-[#1677FF]">다가오는 일정</p>
          <button type="button" className="mt-1 text-left" onClick={() => onOpen(event)}>
            <p className="font-semibold">{event.title}</p>
            <p className="text-xs text-muted-foreground">
              {calendar?.name} · {date} · {eventTimeLabel(event)}
            </p>
          </button>
          <p className="mt-1 text-sm">
            참석 {event.capacityLimit ? `${confirmed}/${event.capacityLimit}` : confirmed} · 불참{" "}
            {declined} · 대기 {wait} · 아직 응답 없음
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <Button size="sm" onClick={() => vote("CONFIRMED")}>
            참석
          </Button>
          <Button size="sm" variant="outline" onClick={() => vote("DECLINED")}>
            불참
          </Button>
        </div>
      </div>
    </div>
  );
}
