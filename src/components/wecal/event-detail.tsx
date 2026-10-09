"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { confirmedSeats, sameSlotSiblings } from "@/lib/events";
import { eventTimeLabel } from "@/lib/format";
import { formatKoreanDate, eventDateKey } from "@/lib/korean-calendar";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { REMINDER_OPTIONS, WORK_TYPE_LABEL } from "@/lib/types";

export function EventDetail({
  event,
  calendar,
  state,
  onState,
  onOpenEvent,
  onClose,
}: {
  event: CalendarEvent;
  calendar: Calendar;
  state: AppState;
  onState: (s: AppState) => void;
  onOpenEvent?: (eventId: string) => void;
  onClose: () => void;
}) {
  const responses = state.responses.filter((r) => r.eventId === event.id);
  const mine = responses.find((r) => r.userId === state.currentUserId);
  const confirmed = responses.filter((r) => r.status === "CONFIRMED");
  const wait = responses.filter((r) => r.status === "WAITLIST");
  const declined = responses.filter((r) => r.status === "DECLINED");
  const seats = confirmedSeats(event, state.responses);
  const posted = [
    event,
    ...sameSlotSiblings(state.events, event),
  ]
    .map((item) => ({
      event: item,
      calendar: state.calendars.find((calendarItem) => calendarItem.id === item.calendarId),
    }))
    .filter(
      (item): item is { event: CalendarEvent; calendar: Calendar } => Boolean(item.calendar),
    );
  const reminders = state.reminders
    .filter((reminder) => reminder.eventId === event.id)
    .map(
      (reminder) =>
        REMINDER_OPTIONS.find(
          (option) => option.value === reminder.offsetMinutes,
        )?.label,
    )
    .filter(Boolean);

  async function vote(status: "CONFIRMED" | "DECLINED", guestCount = 0) {
    const res = await fetch(`/api/v1/events/${event.id}/rsvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, guestCount }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error);
      return;
    }
    onState(json.state);
    const me = json.state.responses.find(
      (r: { eventId: string; userId: string }) =>
        r.eventId === event.id && r.userId === state.currentUserId,
    );
    if (me?.status === "WAITLIST") toast.message("정원 초과 · 대기 1번으로 등록되었습니다.");
    else if (status === "CONFIRMED") toast.success("참석이 확정되었습니다.");
    else toast.message("불참으로 변경했습니다.");
  }

  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs" style={{ color: calendar.color }}>
            {calendar.name}
          </p>
          <h3 className="text-lg font-bold">{event.title}</h3>
          <p className="text-sm text-muted-foreground">
            {formatKoreanDate(eventDateKey(event.startTime))} · {eventTimeLabel(event)}
          </p>
          {event.location ? <p className="text-sm">{event.location}</p> : null}
          {posted.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-xs text-muted-foreground">등록 캘린더</span>
              {posted.map((item) => (
                <button
                  key={item.event.id}
                  type="button"
                  onClick={() => onOpenEvent?.(item.event.id)}
                  className="rounded px-1.5 py-0.5 text-[10px] text-white"
                  style={{
                    background: item.calendar.color,
                    outline: item.event.id === event.id ? "2px solid #111" : undefined,
                  }}
                >
                  {item.calendar.name}
                </button>
              ))}
            </div>
          ) : null}
          {event.recurrenceNote ? (
            <p className="text-xs text-blue-700">🔁 {event.recurrenceNote}</p>
          ) : null}
          {event.workType ? (
            <p className="text-xs text-violet-700">{WORK_TYPE_LABEL[event.workType]}</p>
          ) : null}
          {event.visibility === "BUSY" ? (
            <p className="text-xs text-zinc-500">타인에게는 ‘바쁨’만 보입니다.</p>
          ) : null}
          {reminders.length ? (
            <p className="mt-1 text-xs text-blue-700">
              🔔 {reminders.join(" · ")}
            </p>
          ) : null}
        </div>
        <Button size="xs" variant="ghost" onClick={onClose}>
          닫기
        </Button>
      </div>

      {event.hasPoll ? (
        <div className="mt-3 space-y-2 text-sm">
          <p>
            참석 {seats}
            {event.capacityLimit ? `/${event.capacityLimit}` : ""} · 불참 {declined.length} · 대기{" "}
            {wait.length}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => vote("CONFIRMED", 0)}>
              참석
            </Button>
            {event.allowGuest ? (
              <Button size="sm" variant="outline" onClick={() => vote("CONFIRMED", 1)}>
                참석 +1 동반
              </Button>
            ) : null}
            <Button size="sm" variant="outline" onClick={() => vote("DECLINED")}>
              불참
            </Button>
          </div>
          {mine ? <p className="text-xs text-muted-foreground">내 상태: {mine.status}</p> : null}
          <div className="grid gap-2 text-xs sm:grid-cols-3">
            <List title="확정" ids={confirmed.map((r) => r.userId)} state={state} extra={confirmed} />
            <List title="대기" ids={wait.map((r) => r.userId)} state={state} />
            <List title="불참" ids={declined.map((r) => r.userId)} state={state} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function List({
  title,
  ids,
  state,
  extra,
}: {
  title: string;
  ids: string[];
  state: AppState;
  extra?: { userId: string; guestCount: number }[];
}) {
  return (
    <div>
      <p className="font-semibold">{title}</p>
      {ids.length === 0 ? <p className="text-muted-foreground">없음</p> : null}
      {ids.map((id) => {
        const m = state.members.find((x) => x.id === id);
        const g = extra?.find((x) => x.userId === id)?.guestCount ?? 0;
        return (
          <p key={id}>
            {m?.name}
            {g ? ` +${g}` : ""}
          </p>
        );
      })}
    </div>
  );
}
