import type { AppState, AttendanceStatus, CalendarEvent } from "./types";

export type AttendancePeriod = "year" | 1 | 2 | 3 | 4;

export interface AttendanceCounts {
  confirmed: number;
  declined: number;
  waitlist: number;
  unanswered: number;
  /** 참석+불참. 미응답·대기는 모수에서 제외한다. */
  pool: number;
  rate: number;
}

export interface VoteKing {
  userId: string;
  name: string;
  votes: number;
  confirmed: number;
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

function countStatus(status: AttendanceStatus | undefined): keyof Omit<AttendanceCounts, "pool" | "rate"> {
  if (status === "CONFIRMED") return "confirmed";
  if (status === "DECLINED") return "declined";
  if (status === "WAITLIST") return "waitlist";
  return "unanswered";
}

function toCounts(raw: Omit<AttendanceCounts, "pool" | "rate">): AttendanceCounts {
  const pool = raw.confirmed + raw.declined;
  return {
    ...raw,
    pool,
    rate: pool ? Math.round((raw.confirmed / pool) * 100) : 0,
  };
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

export function voteKing(
  state: AppState,
  events: CalendarEvent[],
): VoteKing | null {
  const tallies = new Map<string, { votes: number; confirmed: number }>();
  const eventIds = new Set(events.map((event) => event.id));
  for (const response of state.responses) {
    if (!eventIds.has(response.eventId)) continue;
    const current = tallies.get(response.userId) ?? { votes: 0, confirmed: 0 };
    current.votes += 1;
    if (response.status === "CONFIRMED") current.confirmed += 1;
    tallies.set(response.userId, current);
  }
  let best: VoteKing | null = null;
  for (const [userId, tally] of tallies) {
    if (
      !best ||
      tally.votes > best.votes ||
      (tally.votes === best.votes && tally.confirmed > best.confirmed)
    ) {
      best = {
        userId,
        name: state.members.find((member) => member.id === userId)?.name ?? userId,
        votes: tally.votes,
        confirmed: tally.confirmed,
      };
    }
  }
  return best;
}

export function periodLabel(year: number, period: AttendancePeriod) {
  return period === "year" ? `${year}년 연간` : `${year}년 ${period}분기`;
}
