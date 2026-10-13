"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { AppPopup, AppPopupFooter } from "@/components/wecal/app-popup";
import { SplitBillBox } from "@/components/wecal/split-bill";
import { confirmedSeats, displayTitle, sameSlotSiblings, scopedSeriesEvents, seriesEvents } from "@/lib/events";
import { ddayLabel, ddayTone, eventTimeLabel } from "@/lib/format";
import { KoreanDateSelect } from "@/components/wecal/korean-date-select";
import { KoreanTimeSelect } from "@/components/wecal/korean-time-select";
import { eventDateKey, formatKoreanDate } from "@/lib/korean-calendar";
import type {
  AppState,
  AttendanceStatus,
  Calendar,
  CalendarEvent,
  SeriesScope,
  UpdateEventInput,
} from "@/lib/types";
import { POLL_TYPES } from "@/lib/events";
import {
  canDeleteCalendarEvents,
  canEditCalendarEvents,
  canVoteOnCalendar,
  eventAuthorName,
  REMINDER_OPTIONS,
  WORK_TYPE_LABEL,
} from "@/lib/types";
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
  const isMasked =
    calendar.type === "WORK" && event.visibility === "BUSY" && event.createdBy !== state.currentUserId;
  const canEdit = canEditCalendarEvents(calendar) && !isMasked;
  const canDelete = canDeleteCalendarEvents(calendar) && !isMasked;
  const canVote = event.hasPoll && canVoteOnCalendar(calendar) && !isMasked;
  const author = isMasked ? undefined : eventAuthorName(state.members, event.createdBy);
  const visibleTitle = displayTitle(event, state.currentUserId, calendar.type);
  const [editing, setEditing] = useState(false);
  const [revoting, setRevoting] = useState(false);
  const [deleteAsk, setDeleteAsk] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const series = seriesEvents(state, event);
  const futureCount = scopedSeriesEvents(state, event, "future").length;
  const [optimisticVote, setOptimisticVote] = useState<{
    status: AttendanceStatus;
    guestCount: number;
  } | null>(null);
  const [voteBusy, setVoteBusy] = useState(false);
  const voteGen = useRef(0);
  const keepOpen = useRef(false);

  const serverResponses = state.responses.filter((r) => r.eventId === event.id);
  const mine = serverResponses.find((r) => r.userId === state.currentUserId);
  const responses = optimisticVote
    ? [
        ...serverResponses.filter((r) => r.userId !== state.currentUserId),
        {
          pollId: event.pollId ?? mine?.pollId ?? "",
          eventId: event.id,
          userId: state.currentUserId,
          status: optimisticVote.status,
          guestCount: optimisticVote.guestCount,
        },
      ]
    : serverResponses;
  const confirmed = responses.filter((r) => r.status === "CONFIRMED");
  const wait = responses.filter((r) => r.status === "WAITLIST");
  const declined = responses.filter((r) => r.status === "DECLINED");
  const seats = confirmedSeats(event, responses);
  const mineStatus = optimisticVote?.status ?? mine?.status ?? null;
  const myGuests = optimisticVote?.guestCount ?? mine?.guestCount ?? 0;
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
    const gen = ++voteGen.current;
    keepOpen.current = true;
    setOptimisticVote({
      status,
      guestCount: status === "CONFIRMED" ? guestCount : 0,
    });
    setVoteBusy(true);
    try {
      const res = await fetch(`/api/v1/events/${event.id}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, guestCount }),
      });
      const json = await res.json();
      if (gen !== voteGen.current) return;
      if (!res.ok) {
        setOptimisticVote(
          mine
            ? { status: mine.status, guestCount: mine.guestCount ?? 0 }
            : null,
        );
        toast.error(json.error ?? "참석 여부를 바꾸지 못했습니다.");
        return;
      }
      keepOpen.current = true;
      onState(json.state);
      const me = json.state.responses.find(
        (r: { eventId: string; userId: string; status: AttendanceStatus; guestCount?: number }) =>
          r.eventId === event.id && r.userId === state.currentUserId,
      );
      setOptimisticVote(
        me
          ? { status: me.status, guestCount: me.guestCount ?? 0 }
          : { status, guestCount: status === "CONFIRMED" ? guestCount : 0 },
      );
      setRevoting(false);
      if (me?.status === "WAITLIST") toast.message("정원 초과 · 대기 1번으로 등록되었습니다.");
      else if (status === "CONFIRMED") toast.success("참석으로 바꿨습니다.");
      else toast.success("불참으로 바꿨습니다.");
      if (json.promoted?.userId && json.promoted.userId !== state.currentUserId) {
        const name =
          json.state.members.find((member: { id: string; name: string }) => member.id === json.promoted.userId)
            ?.name ?? "대기자";
        toast.message(`${name}님이 대기에서 참석 확정으로 올라갔습니다.`);
      }
    } catch {
      if (gen !== voteGen.current) return;
      setOptimisticVote(
        mine
          ? { status: mine.status, guestCount: mine.guestCount ?? 0 }
          : null,
      );
      toast.error("참석 여부를 바꾸지 못했습니다.");
    } finally {
      if (gen === voteGen.current) setVoteBusy(false);
      window.setTimeout(() => {
        keepOpen.current = false;
      }, 400);
    }
  }

  async function remove(scope: SeriesScope = "this") {
    setDeleting(true);
    keepOpen.current = true;
    try {
      const res = await fetch(`/api/v1/events/${event.id}?scope=${scope}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string; state?: AppState };
      if (!res.ok || !json.state) {
        toast.error(json.error ?? "일정을 삭제하지 못했습니다.");
        return;
      }
      onState(json.state);
      toast.success(
        scope === "all"
          ? "전체 반복 일정을 삭제했습니다."
          : scope === "future"
            ? "이 일정부터 이후를 삭제했습니다."
            : "일정을 삭제했습니다.",
      );
      onClose();
    } catch {
      toast.error("일정을 삭제하지 못했습니다.");
    } finally {
      setDeleting(false);
      setDeleteAsk(false);
      window.setTimeout(() => {
        keepOpen.current = false;
      }, 400);
    }
  }

  return (
    <AppPopup
      open
      labelledBy="event-detail-title"
      onClose={() => {
        if (!keepOpen.current) onClose();
      }}
    >
        <div className="shrink-0 border-b px-3 py-2.5 pr-10">
          <div className="flex items-start justify-between gap-2">
            <h2 id="event-detail-title" className="min-w-0 text-[15px] leading-snug font-semibold">
              {visibleTitle}
            </h2>
            {event.showDday ? (
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${ddayTone(ddayLabel(eventDateKey(event.startTime)), true)}`}
              >
                {ddayLabel(eventDateKey(event.startTime))}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {calendar.name} · {formatKoreanDate(eventDateKey(event.startTime))} · {eventTimeLabel(event)}
            {!isMasked && event.location ? ` · ${event.location}` : ""}
          </p>
          {author ? (
            <p className="text-[11px] text-muted-foreground">작성 {author}</p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2.5">
          {event.hasPoll && !editing && !isMasked ? (
            <section className="rounded-lg bg-zinc-50 px-2.5 py-2.5">
              <p className="text-xs font-semibold">내 참석</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                참석 {seats}
                {event.capacityLimit ? `/${event.capacityLimit}` : ""} · 불참 {declined.length} · 대기{" "}
                {wait.length}
              </p>
              <p className="mt-1.5 text-xs">
                {mineStatus === "CONFIRMED"
                  ? myGuests > 0
                    ? `지금 상태: 참석 +${myGuests}`
                    : "지금 상태: 참석"
                  : mineStatus === "WAITLIST"
                    ? "지금 상태: 대기"
                    : mineStatus === "DECLINED"
                      ? "지금 상태: 불참"
                      : "아직 응답이 없습니다."}
                {voteBusy ? " · 저장 중..." : ""}
              </p>
              {canVote && (!mineStatus || revoting) ? (
                <div className="mt-2 space-y-1.5">
                  <div className="flex gap-1.5">
                    <VoteChoice
                      label="참석"
                      active={mineStatus === "CONFIRMED" && (!event.allowGuest || myGuests === 0)}
                      tone="attend"
                      onClick={() => void vote("CONFIRMED", 0)}
                    />
                    {event.allowGuest ? (
                      <VoteChoice
                        label="+1"
                        active={mineStatus === "CONFIRMED" && myGuests > 0}
                        tone="attend"
                        onClick={() => void vote("CONFIRMED", 1)}
                      />
                    ) : null}
                    <VoteChoice
                      label="불참"
                      active={mineStatus === "DECLINED"}
                      tone="decline"
                      onClick={() => void vote("DECLINED")}
                    />
                  </div>
                  {mineStatus ? (
                    <button
                      type="button"
                      className="h-8 w-full touch-manipulation rounded-lg border border-input bg-white text-xs font-semibold"
                      onClick={() => setRevoting(false)}
                    >
                      재투표 취소
                    </button>
                  ) : null}
                </div>
              ) : null}
              {canVote && mineStatus && !revoting ? (
                <button
                  type="button"
                  className="mt-2 h-9 w-full touch-manipulation rounded-lg bg-[#1677FF] text-sm font-semibold text-white"
                  onClick={() => setRevoting(true)}
                >
                  재투표
                </button>
              ) : null}
              {!canVote && event.hasPoll ? (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {calendar.billingWriteLocked
                    ? "이용권이 없어 투표할 수 없습니다."
                    : calendar.role === "VIEWER"
                      ? "보기 권한에서는 투표할 수 없습니다."
                      : "이 캘린더에서는 투표할 수 없습니다."}
                </p>
              ) : null}
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px]">
                <List title="확정" ids={confirmed.map((r) => r.userId)} state={state} extra={confirmed} />
                <List title="대기" ids={wait.map((r) => r.userId)} state={state} />
                <List title="불참" ids={declined.map((r) => r.userId)} state={state} />
              </div>
            </section>
          ) : null}

          {posted.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-muted-foreground">등록 캘린더</span>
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
            <p className="text-[11px] text-blue-700">🔁 {event.recurrenceNote}</p>
          ) : null}
          {event.workType ? (
            <p className="text-[11px] text-violet-700">{WORK_TYPE_LABEL[event.workType]}</p>
          ) : null}
          {event.visibility === "BUSY" ? (
            <p className="text-[11px] text-zinc-500">타인에게는 ‘바쁨’만 보입니다.</p>
          ) : null}
          {reminders.length ? (
            <p className="text-[11px] text-blue-700">🔔 {reminders.join(" · ")}</p>
          ) : null}

          {!editing && !isMasked ? (
            <SplitBillBox
              key={event.id}
              event={event}
              calendar={calendar}
              state={state}
              onState={onState}
              onBusy={(busy) => {
                keepOpen.current = busy;
              }}
            />
          ) : null}

          {canEdit && !editing ? (
            <button
              type="button"
              className="h-9 w-full touch-manipulation rounded-lg border border-input bg-white text-sm font-semibold"
              onClick={() => setEditing(true)}
            >
              일정 수정하기
            </button>
          ) : null}
          {canEdit && editing ? (
            <EventEditForm
              event={event}
              calendar={calendar}
              state={state}
              onSaved={(next) => {
                onState(next);
                setEditing(false);
              }}
            />
          ) : null}
        </div>

        <AppPopupFooter>
          {canDelete && deleteAsk ? (
            <div className="rounded-lg bg-blue-50 px-2.5 py-2">
              {series.length > 1 ? (
                <>
                  <p className="text-xs font-semibold text-blue-950">어느 일정까지 삭제할까요?</p>
                  <p className="mt-0.5 text-[11px] text-blue-800">
                    클릭한 {formatKoreanDate(eventDateKey(event.startTime))} 일정을 기준으로 고릅니다.
                    {event.recurrenceNote ? ` · ${event.recurrenceNote}` : ""}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    <ScopeChoice
                      label="이 일정만"
                      hint="다른 반복은 그대로 둡니다"
                      onClick={() => void remove("this")}
                    />
                    <ScopeChoice
                      label="이 일정부터 이후"
                      hint={`${futureCount}건`}
                      onClick={() => void remove("future")}
                    />
                    <ScopeChoice
                      label="전체 반복 일정"
                      hint={`${series.length}건`}
                      onClick={() => void remove("all")}
                    />
                    <button
                      type="button"
                      className="h-8 w-full rounded-lg border border-input bg-white text-xs font-semibold"
                      onClick={() => setDeleteAsk(false)}
                    >
                      취소
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-blue-950">이 캘린더의 일정을 삭제할까요?</p>
                  <p className="mt-0.5 text-[11px] text-blue-800">
                    다른 캘린더에 같이 올린 일정은 그대로 둡니다.
                  </p>
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      className="h-8 flex-1 rounded-lg border border-input bg-white text-xs font-semibold"
                      onClick={() => setDeleteAsk(false)}
                    >
                      아니요
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      className="h-8 flex-1 rounded-lg bg-red-600 text-xs font-semibold text-white disabled:opacity-70"
                      onClick={() => void remove("this")}
                    >
                      {deleting ? "삭제 중..." : "삭제하기"}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="h-10 flex-1 rounded-lg border border-input bg-white text-sm font-semibold"
                  onClick={() => {
                    if (editing) setEditing(false);
                    else onClose();
                  }}
                >
                  {editing ? "수정 닫기" : "닫기"}
                </button>
                {canEdit && editing ? (
                  <button
                    type="submit"
                    form="event-edit-form"
                    className="h-10 flex-1 rounded-lg bg-[#1677FF] text-sm font-semibold text-white"
                  >
                    저장하기
                  </button>
                ) : null}
              </div>
              {canDelete ? (
                <button
                  type="button"
                  disabled={deleting}
                  className="h-9 w-full rounded-lg bg-red-600 text-sm font-semibold text-white disabled:opacity-70"
                  onClick={() => setDeleteAsk(true)}
                >
                  {deleting ? "삭제 중..." : "일정 삭제하기"}
                </button>
              ) : null}
            </>
          )}
        </AppPopupFooter>
    </AppPopup>
  );
}

function VoteChoice({
  label,
  active,
  tone,
  onClick,
}: {
  label: string;
  active: boolean;
  tone: "attend" | "decline";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 flex-1 touch-manipulation rounded-lg border text-sm font-semibold",
        active && tone === "attend" && "border-blue-600 bg-[#1677FF] text-white",
        active && tone === "decline" && "border-zinc-900 bg-zinc-900 text-white",
        !active && "border-input bg-white text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function EventEditForm({
  event,
  calendar,
  state,
  onSaved,
}: {
  event: CalendarEvent;
  calendar: Calendar;
  state: AppState;
  onSaved: (state: AppState) => void;
}) {
  const showPoll = POLL_TYPES.includes(calendar.type);
  const series = seriesEvents(state, event);
  const futureCount = scopedSeriesEvents(state, event, "future").length;
  const [title, setTitle] = useState(event.title);
  const [location, setLocation] = useState(event.location ?? "");
  const [date, setDate] = useState(eventDateKey(event.startTime));
  const [start, setStart] = useState(event.startTime.slice(11, 16));
  const [end, setEnd] = useState(event.endTime.slice(11, 16));
  const [isAllDay, setIsAllDay] = useState(event.isAllDay);
  const [hasPoll, setHasPoll] = useState(event.hasPoll);
  const [showDday, setShowDday] = useState(Boolean(event.showDday));
  const [capacity, setCapacity] = useState(event.capacityLimit ?? 8);
  const [waitlist, setWaitlist] = useState(Boolean(event.allowWaitlist));
  const [guest, setGuest] = useState(Boolean(event.allowGuest));
  const [saving, setSaving] = useState(false);
  const [scopeAsk, setScopeAsk] = useState(false);
  const appliedKey = useRef("");

  function applyEvent(next: CalendarEvent) {
    setTitle(next.title);
    setLocation(next.location ?? "");
    setDate(eventDateKey(next.startTime));
    setStart(next.startTime.slice(11, 16));
    setEnd(next.endTime.slice(11, 16));
    setIsAllDay(next.isAllDay);
    setHasPoll(next.hasPoll);
    setShowDday(Boolean(next.showDday));
    setCapacity(next.capacityLimit ?? 8);
    setWaitlist(Boolean(next.allowWaitlist));
    setGuest(Boolean(next.allowGuest));
  }

  const remoteKey =
    event.updatedAt ?? `${event.title}|${event.startTime}|${event.location ?? ""}`;

  useEffect(() => {
    if (saving) return;
    if (appliedKey.current === remoteKey) return;
    const first = appliedKey.current === "";
    appliedKey.current = remoteKey;
    applyEvent(event);
    if (!first) {
      toast.message("다른 멤버가 이 일정을 수정했습니다. 입력칸을 최신으로 맞췄습니다.");
    }
  }, [event, remoteKey, saving]);

  async function save(scope: SeriesScope = "this") {
    if (!title.trim()) {
      toast.error("제목을 입력해 주세요.");
      return;
    }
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
      showDday,
      workType: event.workType ?? null,
      visibility: event.visibility,
      updatedAt: event.updatedAt,
      scope,
    };
    const res = await fetch(`/api/v1/events/${event.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      error?: string;
      state?: AppState;
      conflict?: boolean;
    };
    setSaving(false);
    setScopeAsk(false);
    if (json.state) onSaved(json.state);
    if (res.status === 409) {
      const fresh = json.state?.events.find((item) => item.id === event.id);
      if (fresh) {
        appliedKey.current =
          fresh.updatedAt ?? `${fresh.title}|${fresh.startTime}|${fresh.location ?? ""}`;
        applyEvent(fresh);
      }
      toast.error("다른 멤버가 먼저 저장했습니다. 최신 내용으로 바꿨습니다.");
      return;
    }
    if (!res.ok || !json.state) {
      toast.error(json.error ?? "일정을 수정하지 못했습니다.");
      return;
    }
    toast.success(
      scope === "all"
        ? "전체 반복 일정을 수정했습니다."
        : scope === "future"
          ? "이 일정부터 이후를 수정했습니다."
          : "일정을 수정했습니다.",
    );
  }

  function requestSave() {
    if (series.length > 1) {
      setScopeAsk(true);
      return;
    }
    void save("this");
  }

  return (
    <form
      id="event-edit-form"
      className="space-y-3"
      onSubmit={(formEvent) => {
        formEvent.preventDefault();
        requestSave();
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
        <KoreanDateSelect idPrefix="event-edit" value={date} onChange={setDate} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <ToggleChip
          label="종일"
          checked={isAllDay}
          onChange={setIsAllDay}
        />
        <ToggleChip
          label="디데이"
          checked={showDday}
          onChange={setShowDday}
        />
      </div>
      {isAllDay ? null : (
        <div className="grid grid-cols-2 gap-2">
          <Field label="시작">
            <KoreanTimeSelect idPrefix="event-edit-start" value={start} onChange={setStart} />
          </Field>
          <Field label="끝">
            <KoreanTimeSelect idPrefix="event-edit-end" value={end} onChange={setEnd} />
          </Field>
        </div>
      )}
      {showPoll ? (
        <>
          <ToggleChip
            label="참석 투표 받기"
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
      {saving ? (
        <p className="text-xs text-muted-foreground">저장 중...</p>
      ) : null}
      {scopeAsk ? (
        <div className="sticky bottom-0 z-10 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 shadow-sm">
          <p className="text-xs font-semibold text-blue-950">어느 일정까지 수정할까요?</p>
          <p className="mt-0.5 text-[11px] text-blue-800">
            클릭한 {formatKoreanDate(eventDateKey(event.startTime))} 일정을 기준으로 고릅니다.
            {event.recurrenceNote ? ` · ${event.recurrenceNote}` : ""}
          </p>
          <div className="mt-2 space-y-1.5">
            <ScopeChoice
              label="이 일정만"
              hint="다른 반복은 그대로 둡니다"
              onClick={() => void save("this")}
            />
            <ScopeChoice
              label="이 일정부터 이후"
              hint={`${futureCount}건`}
              onClick={() => void save("future")}
            />
            <ScopeChoice
              label="전체 반복 일정"
              hint={`${series.length}건`}
              onClick={() => void save("all")}
            />
            <button
              type="button"
              className="h-8 w-full rounded-lg border border-input bg-white text-xs font-semibold"
              onClick={() => setScopeAsk(false)}
            >
              취소
            </button>
          </div>
        </div>
      ) : null}
    </form>
  );
}

function ScopeChoice({
  label,
  hint,
  onClick,
}: {
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center justify-between rounded-lg border border-blue-300 bg-white px-2.5 text-left text-xs font-semibold text-blue-950"
    >
      <span>{label}</span>
      <span className="font-medium text-blue-700">{hint}</span>
    </button>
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
        "h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm text-foreground outline-none",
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
        "h-9 w-full touch-manipulation rounded-lg border px-2.5 text-xs font-semibold",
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
