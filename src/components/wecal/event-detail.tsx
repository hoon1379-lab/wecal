"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { confirmedSeats, sameSlotSiblings } from "@/lib/events";
import { eventTimeLabel } from "@/lib/format";
import { eventDateKey, formatKoreanDate } from "@/lib/korean-calendar";
import type { AppState, Calendar, CalendarEvent, UpdateEventInput } from "@/lib/types";
import { POLL_TYPES } from "@/lib/events";
import { REMINDER_OPTIONS, WORK_TYPE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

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
  const [editing, setEditing] = useState(false);
  const canEdit = calendar.canWrite && !calendar.isIcal;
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
        </div>
        <div className="flex shrink-0 gap-1">
          {canEdit ? (
            <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
              수정하기
            </Button>
          ) : null}
          <Button size="xs" variant="ghost" onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>

      {event.hasPoll ? (
        <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm">
          <p>
            참석 {seats}
            {event.capacityLimit ? `/${event.capacityLimit}` : ""} · 불참 {declined.length} · 대기{" "}
            {wait.length}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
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
          {mine ? (
            <p className="mt-1 text-xs text-muted-foreground">
              내 상태: {mine.status === "CONFIRMED" ? "참석" : mine.status === "WAITLIST" ? "대기" : "불참"} · 아래에서 다시 고르면 바뀝니다.
            </p>
          ) : null}
        </div>
      ) : null}

      <EventEditDialog
        open={editing}
        event={event}
        calendar={calendar}
        onOpenChange={setEditing}
        onSaved={(next) => {
          onState(next);
          setEditing(false);
          toast.success("일정을 수정했습니다.");
        }}
      />

      {posted.length > 1 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1">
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
        <p className="mt-2 text-xs text-blue-700">🔁 {event.recurrenceNote}</p>
      ) : null}
      {event.workType ? (
        <p className="mt-2 text-xs text-violet-700">{WORK_TYPE_LABEL[event.workType]}</p>
      ) : null}
      {event.visibility === "BUSY" ? (
        <p className="mt-2 text-xs text-zinc-500">타인에게는 ‘바쁨’만 보입니다.</p>
      ) : null}
      {reminders.length ? (
        <p className="mt-1 text-xs text-blue-700">🔔 {reminders.join(" · ")}</p>
      ) : null}

      {event.hasPoll ? (
        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
          <List title="확정" ids={confirmed.map((r) => r.userId)} state={state} extra={confirmed} />
          <List title="대기" ids={wait.map((r) => r.userId)} state={state} />
          <List title="불참" ids={declined.map((r) => r.userId)} state={state} />
        </div>
      ) : null}
    </div>
  );
}

function EventEditDialog({
  open,
  event,
  calendar,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  event: CalendarEvent;
  calendar: Calendar;
  onOpenChange: (open: boolean) => void;
  onSaved: (state: AppState) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="z-[80] bg-black/40"
        className="z-[90] flex max-h-[90vh] w-[min(100%-1.5rem,32rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>일정 수정하기</DialogTitle>
          <DialogDescription>
            {calendar.name}의 제목, 장소, 날짜, 시간을 바꾸고 저장하기를 누르세요.
          </DialogDescription>
        </DialogHeader>
        <EventEditForm
          key={`${event.id}-${open ? "open" : "closed"}`}
          event={event}
          calendar={calendar}
          onCancel={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      </DialogContent>
    </Dialog>
  );
}

function EventEditForm({
  event,
  calendar,
  onCancel,
  onSaved,
}: {
  event: CalendarEvent;
  calendar: Calendar;
  onCancel: () => void;
  onSaved: (state: AppState) => void;
}) {
  const showPoll = POLL_TYPES.includes(calendar.type);
  const [title, setTitle] = useState(event.title);
  const [location, setLocation] = useState(event.location ?? "");
  const [date, setDate] = useState(eventDateKey(event.startTime));
  const [start, setStart] = useState(event.startTime.slice(11, 16));
  const [end, setEnd] = useState(event.endTime.slice(11, 16));
  const [isAllDay, setIsAllDay] = useState(event.isAllDay);
  const [hasPoll, setHasPoll] = useState(event.hasPoll);
  const [capacity, setCapacity] = useState(event.capacityLimit ?? 8);
  const [waitlist, setWaitlist] = useState(Boolean(event.allowWaitlist));
  const [guest, setGuest] = useState(Boolean(event.allowGuest));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const payload: UpdateEventInput = {
      title,
      location,
      date,
      start,
      end,
      isAllDay,
      hasPoll: showPoll ? hasPoll : false,
      capacityLimit: showPoll && hasPoll ? capacity : null,
      allowWaitlist: showPoll && hasPoll && waitlist,
      allowGuest: showPoll && hasPoll && guest,
      workType: event.workType ?? null,
      visibility: event.visibility,
    };
    const res = await fetch(`/api/v1/events/${event.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string; state?: AppState };
    setSaving(false);
    if (!res.ok || !json.state) {
      toast.error(json.error ?? "일정을 수정하지 못했습니다.");
      return;
    }
    onSaved(json.state);
  }

  return (
    <>
      <form
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field label="제목">
          <NativeInput
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="일정 제목"
          />
        </Field>
        <Field label="장소">
          <NativeInput
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="장소명 또는 주소"
          />
        </Field>
        <Field label="날짜">
          <NativeInput
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <ToggleChip
          label="종일"
          checked={isAllDay}
          onChange={setIsAllDay}
        />
        {isAllDay ? null : (
          <div className="grid grid-cols-2 gap-2">
            <Field label="시작">
              <NativeInput
                type="time"
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </Field>
            <Field label="끝">
              <NativeInput
                type="time"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </Field>
          </div>
        )}
        {showPoll ? (
          <>
            <ToggleChip
              label="참석 투표"
              checked={hasPoll}
              onChange={setHasPoll}
            />
            {hasPoll ? (
              <div className="grid grid-cols-3 gap-2">
                <Field label="정원">
                  <NativeInput
                    type="number"
                    min={1}
                    value={capacity}
                    onChange={(event) => setCapacity(Number(event.target.value) || 0)}
                  />
                </Field>
                <ToggleChip
                  label="대기"
                  checked={waitlist}
                  onChange={setWaitlist}
                />
                <ToggleChip
                  label="동반"
                  checked={guest}
                  onChange={setGuest}
                />
              </div>
            ) : null}
          </>
        ) : null}
      </form>
      <DialogFooter className="mx-0 mb-0 mt-auto flex-row justify-stretch bg-white">
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={onCancel}>
          취소
        </Button>
        <Button
          type="button"
          className="h-11 flex-1 bg-[#1677FF] text-white"
          disabled={saving || !title.trim()}
          onClick={() => void save()}
        >
          {saving ? "저장 중..." : "저장하기"}
        </Button>
      </DialogFooter>
    </>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function NativeInput(props: ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-foreground outline-none",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        props.className,
      )}
    />
  );
}

function ToggleChip({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "h-11 w-full rounded-lg border px-3 text-sm font-semibold",
        checked
          ? "border-blue-400 bg-blue-50 text-blue-800"
          : "border-input bg-white text-muted-foreground",
      )}
    >
      {label} {checked ? "켜짐" : "꺼짐"}
    </button>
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
