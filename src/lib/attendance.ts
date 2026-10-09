import type { AppState, AttendanceStatus, Calendar, CalendarEvent } from "./types";

export type AttendancePeriod = "year" | 1 | 2 | 3 | 4;
export type KingKind = "vote" | "attend";

export interface AttendanceCounts {
  confirmed: number;
  declined: number;
  waitlist: number;
  unanswered: number;
  /** 참석+불참. 미응답·대기는 모수에서 제외한다. */
  pool: number;
  /** 초대 인원 합. 투표율 모수. */
  invited: number;
  /** 참석+불참+대기. */
  voted: number;
  rate: number;
  voteRate: number;
}

export interface CalendarRates {
  calendarId: string;
  name: string;
  color: string;
  type: Calendar["type"];
  eventCount: number;
  stats: AttendanceCounts;
  tallies: MemberTally[];
  voter: MemberTally | null;
  attendee: MemberTally | null;
}

export interface MemberTally {
  userId: string;
  name: string;
  votes: number;
  confirmed: number;
  declined: number;
  waitlist: number;
  unanswered: number;
  pool: number;
  rate: number;
}

export function eventQuarter(iso: string) {
  return Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1;
}

export function pollEventsInPeriod(
  events: CalendarEvent[],
  year: number,
  period: AttendancePeriod,
) {
  return events.filter((event) => {
    if (!event.hasPoll) return false;
    if (Number(event.startTime.slice(0, 4)) !== year) return false;
    if (period === "year") return true;
    return eventQuarter(event.startTime) === period;
  });
}

function countStatus(
  status: AttendanceStatus | undefined,
): "confirmed" | "declined" | "waitlist" | "unanswered" {
  if (status === "CONFIRMED") return "confirmed";
  if (status === "DECLINED") return "declined";
  if (status === "WAITLIST") return "waitlist";
  return "unanswered";
}

function toCounts(raw: Omit<AttendanceCounts, "pool" | "invited" | "voted" | "rate" | "voteRate">): AttendanceCounts {
  const pool = raw.confirmed + raw.declined;
  const voted = raw.confirmed + raw.declined + raw.waitlist;
  const invited = voted + raw.unanswered;
  return {
    ...raw,
    pool,
    voted,
    invited,
    rate: pool ? Math.round((raw.confirmed / pool) * 100) : 0,
    voteRate: invited ? Math.round((voted / invited) * 100) : 0,
  };
}

export function calendarRates(state: AppState, events: CalendarEvent[]): CalendarRates[] {
  const grouped = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const list = grouped.get(event.calendarId) ?? [];
    list.push(event);
    grouped.set(event.calendarId, list);
  }
  return state.calendars.flatMap((calendar) => {
    const scoped = grouped.get(calendar.id);
    if (!scoped?.length) return [];
    const tallies = memberTallies(state, scoped);
    return [
      {
        calendarId: calendar.id,
        name: calendar.name,
        color: calendar.color,
        type: calendar.type,
        eventCount: scoped.length,
        stats: overallAttendance(state, scoped),
        tallies,
        voter: voteKing(tallies),
        attendee: attendanceKing(tallies),
      },
    ];
  });
}

export function personalAttendance(
  state: AppState,
  events: CalendarEvent[],
): AttendanceCounts {
  const raw = { confirmed: 0, declined: 0, waitlist: 0, unanswered: 0 };
  for (const event of events) {
    const status = state.responses.find(
      (response) =>
        response.eventId === event.id && response.userId === state.currentUserId,
    )?.status;
    raw[countStatus(status)] += 1;
  }
  return toCounts(raw);
}

export function overallAttendance(
  state: AppState,
  events: CalendarEvent[],
): AttendanceCounts {
  const raw = { confirmed: 0, declined: 0, waitlist: 0, unanswered: 0 };
  for (const event of events) {
    const memberIds =
      state.calendars.find((calendar) => calendar.id === event.calendarId)?.memberIds ??
      [];
    for (const userId of memberIds) {
      const status = state.responses.find(
        (response) => response.eventId === event.id && response.userId === userId,
      )?.status;
      raw[countStatus(status)] += 1;
    }
  }
  return toCounts(raw);
}

function emptyRow() {
  return { votes: 0, confirmed: 0, declined: 0, waitlist: 0 };
}

export function memberTallies(state: AppState, events: CalendarEvent[]): MemberTally[] {
  const invited = new Set<string>();
  for (const event of events) {
    const memberIds =
      state.calendars.find((calendar) => calendar.id === event.calendarId)?.memberIds ??
      [];
    for (const memberId of memberIds) invited.add(memberId);
  }
  const eventIds = new Set(events.map((event) => event.id));
  const rows = new Map<string, ReturnType<typeof emptyRow>>();
  for (const userId of invited) rows.set(userId, emptyRow());
  for (const response of state.responses) {
    if (!eventIds.has(response.eventId)) continue;
    const row = rows.get(response.userId) ?? emptyRow();
    row.votes += 1;
    if (response.status === "CONFIRMED") row.confirmed += 1;
    else if (response.status === "DECLINED") row.declined += 1;
    else if (response.status === "WAITLIST") row.waitlist += 1;
    rows.set(response.userId, row);
  }
  const result: MemberTally[] = [];
  for (const [userId, row] of rows) {
    let unanswered = 0;
    for (const event of events) {
      const memberIds =
        state.calendars.find((calendar) => calendar.id === event.calendarId)?.memberIds ??
        [];
      if (!memberIds.includes(userId)) continue;
      const answered = state.responses.some(
        (response) => response.eventId === event.id && response.userId === userId,
      );
      if (!answered) unanswered += 1;
    }
    const pool = row.confirmed + row.declined;
    result.push({
      userId,
      name: state.members.find((member) => member.id === userId)?.name ?? userId,
      votes: row.votes,
      confirmed: row.confirmed,
      declined: row.declined,
      waitlist: row.waitlist,
      unanswered,
      pool,
      rate: pool ? Math.round((row.confirmed / pool) * 100) : 0,
    });
  }
  return result;
}

function byName(a: MemberTally, b: MemberTally) {
  return a.name.localeCompare(b.name, "ko");
}

export function voteRanking(tallies: MemberTally[]) {
  return [...tallies].sort(
    (a, b) => b.votes - a.votes || b.confirmed - a.confirmed || byName(a, b),
  );
}

export function attendanceRanking(tallies: MemberTally[]) {
  return [...tallies].sort(
    (a, b) =>
      b.confirmed - a.confirmed || b.rate - a.rate || b.votes - a.votes || byName(a, b),
  );
}

export function voteKing(tallies: MemberTally[]) {
  const top = voteRanking(tallies)[0];
  return top && top.votes > 0 ? top : null;
}

export function attendanceKing(tallies: MemberTally[]) {
  const top = attendanceRanking(tallies)[0];
  return top && top.confirmed > 0 ? top : null;
}

export function periodLabel(year: number, period: AttendancePeriod) {
  return period === "year" ? `${year}년 연간` : `${year}년 ${period}분기`;
}
