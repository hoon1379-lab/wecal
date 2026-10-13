import { addDays, eventDateKey, startOfWeek } from "./korean-calendar";
import {
  canCreateCalendarEvents,
  type AppState,
  type AttendanceStatus,
  type BulkCreateRequest,
  type BulkCreateResponse,
  type Calendar,
  type CalendarEvent,
  type CalendarType,
  type CommonPayload,
  type SeriesScope,
  type EventReminder,
  type PartialFailure,
  type PollResponse,
  type TypeOverride,
} from "./types";

export function nid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function writableCalendars(state: AppState) {
  return state.calendars.filter((c) => canCreateCalendarEvents(c));
}

export function mergePayload(
  common: CommonPayload,
  override?: TypeOverride,
): CommonPayload {
  return { ...common, ...override };
}

export function shouldAttachPoll(calendar: Calendar, payload: CommonPayload) {
  if (NO_POLL_TYPES.includes(calendar.type)) return false;
  return Boolean(payload.has_poll);
}

export function applyTypeRules(calendar: Calendar, payload: CommonPayload): CommonPayload {
  const next = { ...payload };
  if (calendar.type !== "WORK") {
    next.work_type = null;
    if (next.visibility === "BUSY") next.visibility = "PUBLIC";
  }
  if (NO_POLL_TYPES.includes(calendar.type)) {
    next.has_poll = false;
    next.capacity_limit = null;
    next.allow_waitlist = false;
    next.allow_guest = false;
  }
  if (calendar.type !== "KYE") next.is_kye_day = false;
  if (calendar.type === "SMALL" && next.capacity_limit == null) {
    next.capacity_limit = 4;
  }
  return next;
}

export function bulkCreate(
  state: AppState,
  req: BulkCreateRequest,
  actorId: string,
): { state: AppState; response: BulkCreateResponse; status: number } {
  const calendarIds = [
    ...new Set(
      [...(req.calendar_ids ?? []), ...(req.calendar_id ? [req.calendar_id] : [])].filter(
        Boolean,
      ),
    ),
  ];
  const occurrences = req.occurrences ?? [];
  const failures: PartialFailure[] = [];
  const title = req.common_payload?.title?.trim() ?? "";
  if (!title) {
    return {
      state,
      status: 400,
      response: {
        success: false,
        created_count: 0,
        cross_post_group_id: null,
        bulk_group_id: null,
        partial_failures: [{ calendar_id: "", reason: "제목을 입력해 주세요" }],
        events: [],
      },
    };
  }

  if (calendarIds.length === 0) {
    return {
      state,
      status: 400,
      response: {
        success: false,
        created_count: 0,
        cross_post_group_id: null,
        bulk_group_id: null,
        partial_failures: [{ calendar_id: "", reason: "캘린더를 1개 이상 선택해 주세요" }],
        events: [],
      },
    };
  }
  if (occurrences.length === 0) {
    return {
      state,
      status: 400,
      response: {
        success: false,
        created_count: 0,
        cross_post_group_id: null,
        bulk_group_id: null,
        partial_failures: [{ calendar_id: "", reason: "날짜를 1개 이상 선택해 주세요" }],
        events: [],
      },
    };
  }

  const crossPostGroupId = nid("xpost");
  const bulkGroupId = nid("bulk");
  const created: CalendarEvent[] = [];
  const createdResponses: PollResponse[] = [];
  const createdReminders: EventReminder[] = [];

  for (const calendarId of calendarIds) {
    const calendar = state.calendars.find((c) => c.id === calendarId);
    if (!calendar) {
      failures.push({ calendar_id: calendarId, reason: "캘린더를 찾을 수 없습니다" });
      continue;
    }
    if (calendar.isIcal || calendar.type === "ICAL") {
      failures.push({ calendar_id: calendarId, reason: "iCal 구독은 등록 대상이 아닙니다" });
      continue;
    }
    if (!canCreateCalendarEvents(calendar)) {
      failures.push({ calendar_id: calendarId, reason: "권한 없음" });
      continue;
    }
    const merged = applyTypeRules(
      calendar,
      mergePayload({ ...req.common_payload, title }, req.type_overrides?.[calendarId]),
    );
    for (const occ of occurrences) {
      const eventId = nid("evt");
      const hasPoll = shouldAttachPoll(calendar, merged);
      const pollId = hasPoll ? nid("poll") : undefined;
      created.push({
        id: eventId,
        calendarId,
        title,
        startTime: occ.start_time,
        endTime: occ.end_time,
        isAllDay: Boolean(merged.is_all_day),
        location: merged.location,
        workType: merged.work_type ?? null,
        visibility: merged.visibility ?? "PUBLIC",
        hasPoll,
        pollId,
        capacityLimit: merged.capacity_limit ?? null,
        allowWaitlist: Boolean(merged.allow_waitlist),
        allowGuest: Boolean(merged.allow_guest),
        isKyeDay: Boolean(merged.is_kye_day),
        showDday: Boolean(merged.show_dday),
        bulkGroupId,
        crossPostGroupId,
        createdBy: actorId,
        recurrenceNote: req.common_payload.recurrence_note,
        updatedAt: new Date().toISOString(),
      });
      for (const offsetMinutes of req.common_payload.reminder_offsets ?? []) {
        createdReminders.push({
          eventId,
          offsetMinutes,
          channel: "PUSH",
        });
      }
    }
  }

  const next: AppState = {
    ...state,
    events: [...state.events, ...created],
    responses: [...state.responses, ...createdResponses],
    reminders: [...state.reminders, ...createdReminders],
  };

  const response: BulkCreateResponse = {
    success: created.length > 0,
    created_count: created.length,
    cross_post_group_id: created.length > 0 ? crossPostGroupId : null,
    bulk_group_id: created.length > 0 ? bulkGroupId : null,
    partial_failures: failures,
    events: created.map((e) => ({
      id: e.id,
      calendar_id: e.calendarId,
      date: eventDateKey(e.startTime),
      title: e.title,
    })),
  };
  const status = created.length === 0 ? 400 : failures.length > 0 ? 207 : 201;
  return { state: next, response, status };
}

export function confirmedSeats(event: CalendarEvent, responses: PollResponse[]) {
  return responses
    .filter((r) => r.eventId === event.id && r.status === "CONFIRMED")
    .reduce((sum, r) => sum + 1 + (r.guestCount ?? 0), 0);
}

export function applyRsvp(
  state: AppState,
  eventId: string,
  userId: string,
  status: AttendanceStatus,
  guestCount = 0,
): { state: AppState; error?: string; promoted?: PollResponse } {
  const event = state.events.find((e) => e.id === eventId);
  if (!event) return { state, error: "일정을 찾을 수 없습니다" };
  if (!event.hasPoll || !event.pollId) return { state, error: "투표가 없는 일정입니다" };
  const calendar = state.calendars.find((item) => item.id === event.calendarId);
  if (calendar?.billingWriteLocked) {
    return {
      state,
      error: "이용권이 없어 보기만 할 수 있습니다. 이후 일정 권한은 방장이 이용권을 결제하면 다시 열립니다.",
    };
  }

  const others = state.responses.filter((r) => !(r.eventId === eventId && r.userId === userId));
  let nextStatus = status;
  if (status === "CONFIRMED" && event.capacityLimit) {
    const used = confirmedSeats(event, others);
    const need = 1 + guestCount;
    if (used + need > event.capacityLimit) {
      if (event.allowWaitlist) nextStatus = "WAITLIST";
      else return { state, error: "정원이 가득 찼습니다" };
    }
  }

  const row: PollResponse = {
    pollId: event.pollId,
    eventId,
    userId,
    status: nextStatus,
    guestCount: nextStatus === "CONFIRMED" ? guestCount : 0,
  };
  let responses = [...others, row];
  let promoted: PollResponse | undefined;
  let notifications = state.notifications;

  if (status === "DECLINED") {
    const waitlist = responses
      .filter((r) => r.eventId === eventId && r.status === "WAITLIST")
      .sort((a, b) => a.userId.localeCompare(b.userId));
    const first = waitlist[0];
    if (first && event.capacityLimit) {
      const used = confirmedSeats(
        event,
        responses.filter((r) => r !== first),
      );
      const need = 1 + first.guestCount;
      if (used + need <= event.capacityLimit) {
        promoted = { ...first, status: "CONFIRMED" };
        responses = responses.map((r) => (r === first ? promoted! : r));
        const member = state.members.find((m) => m.id === first.userId);
        notifications = [
          {
            id: nid("ntf"),
            channel: "PUSH",
            calendarId: event.calendarId,
            createdAt: new Date().toISOString(),
            title: "대기 승격",
            message: `🎉 취소자가 발생하여 이번 정기 모임 [참석 확정]으로 승격되었습니다! (${member?.name ?? ""})`,
          },
          ...notifications,
        ];
      }
    }
  }

  return { state: { ...state, responses, notifications }, promoted };
}

export function displayTitle(
  event: CalendarEvent,
  viewerId: string,
  calendarType: CalendarType,
) {
  if (calendarType === "WORK" && event.visibility === "BUSY" && event.createdBy !== viewerId) {
    return "바쁨";
  }
  return event.title;
}

export function overlaps(a: CalendarEvent, b: CalendarEvent) {
  if (a.isAllDay || b.isAllDay) {
    return eventDateKey(a.startTime) === eventDateKey(b.startTime);
  }
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

export function conflictGroups(events: CalendarEvent[]) {
  const flagged = new Set<string>();
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i];
      const b = events[j];
      if (!overlaps(a, b)) continue;
      const sameCross =
        a.crossPostGroupId &&
        a.crossPostGroupId === b.crossPostGroupId &&
        a.title === b.title &&
        a.startTime === b.startTime;
      const sameSlot =
        a.title.trim() === b.title.trim() &&
        a.startTime === b.startTime &&
        a.endTime === b.endTime;
      if (sameCross || sameSlot) continue;
      flagged.add(a.id);
      flagged.add(b.id);
    }
  }
  return flagged;
}

export function sameSlotSiblings(events: CalendarEvent[], event: CalendarEvent) {
  return events.filter(
    (item) =>
      item.id !== event.id &&
      item.title.trim() === event.title.trim() &&
      item.startTime === event.startTime &&
      item.endTime === event.endTime,
  );
}

/** 전체 요약에서 같은 제목·같은 시각으로 여러 캘린더에 넣은 일정을 한 줄로 묶는다. */
export function upcomingHorizon(fromDateKey: string) {
  const start = addDays(startOfWeek(fromDateKey), 7);
  return { start, end: addDays(start, 6) };
}

/** 디데이를 켠 일정을 오늘 기준으로 다가오는 일정 오른쪽 목록에 씁니다. 지난 날짜는 D+로 남깁니다. */
export function upcomingFromToday(events: CalendarEvent[], today: string, limit = 6) {
  const seen = new Set<string>();
  const upcoming: CalendarEvent[] = [];
  const past: CalendarEvent[] = [];
  for (const event of [...events].sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    if (!event.showDday) continue;
    const day = eventDateKey(event.startTime);
    const stamp = `${day}|${event.title.trim()}|${event.startTime.slice(0, 16)}`;
    if (seen.has(stamp)) continue;
    seen.add(stamp);
    if (day >= today) upcoming.push(event);
    else past.push(event);
  }
  past.reverse();
  return [...upcoming, ...past].slice(0, limit);
}

export function nextUpcomingPoll(
  events: CalendarEvent[],
  responses: PollResponse[],
  userId: string,
  fromDateKey: string,
) {
  const { start, end } = upcomingHorizon(fromDateKey);
  const voted = new Set(
    responses
      .filter((response) => response.userId === userId)
      .map((response) => response.eventId),
  );
  const nearby = events
    .filter((event) => {
      if (!event.hasPoll) return false;
      const day = eventDateKey(event.startTime);
      return day >= start && day <= end;
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  return (
    groupSameTimeEvents(nearby).find(
      (group) => !group.some((event) => voted.has(event.id)),
    )?.[0] ?? null
  );
}

export function groupSameTimeEvents(events: CalendarEvent[]) {
  const groups: CalendarEvent[][] = [];
  const used = new Set<string>();
  for (const event of events) {
    if (used.has(event.id)) continue;
    const group = [event, ...sameSlotSiblings(events, event)];
    group.forEach((item) => used.add(item.id));
    groups.push(group);
  }
  return groups;
}

export const MEETING_TYPES: CalendarType[] = ["KYE", "CLUB", "SMALL"];
export const POLL_TYPES: CalendarType[] = ["KYE", "CLUB", "SMALL"];
export const NO_POLL_TYPES: CalendarType[] = ["WORK", "PERSONAL", "COUPLE", "ICAL"];

export function seriesEvents(state: AppState, event: CalendarEvent) {
  if (!event.bulkGroupId && !event.recurrenceNote) return [event];
  const series = state.events
    .filter((item) => {
      if (item.calendarId !== event.calendarId) return false;
      if (event.bulkGroupId) return item.bulkGroupId === event.bulkGroupId;
      return Boolean(item.recurrenceNote) && item.recurrenceNote === event.recurrenceNote;
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  return series.length > 0 ? series : [event];
}

export function scopedSeriesEvents(
  state: AppState,
  event: CalendarEvent,
  scope: SeriesScope = "this",
) {
  const series = seriesEvents(state, event);
  if (scope === "this" || series.length <= 1) return [event];
  if (scope === "all") return series;
  return series.filter((item) => item.startTime >= event.startTime);
}
