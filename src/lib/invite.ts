import { billingGate } from "./billing-plans";
import { timeLabel } from "./format";
import { eventDateKey } from "./korean-calendar";
import { coupleFullMessage, type Calendar, type CalendarEvent, type CalendarType } from "./types";

export const INVITE_TOKEN_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isInviteToken(value: unknown): value is string {
  return typeof value === "string" && INVITE_TOKEN_RE.test(value.trim());
}

export interface InvitePreviewEvent {
  id: string;
  dateKey: string;
  title: string;
  timeLabel: string;
  isAllDay: boolean;
}

export interface InvitePreview {
  calendarId: string;
  name: string;
  type: CalendarType;
  color: string;
  events: InvitePreviewEvent[];
  joinBlocked?: string;
}

export function inviteJoinBlocked(calendar: Calendar): string | undefined {
  if (calendar.isIcal || calendar.type === "ICAL") {
    return "구독 캘린더는 초대로 들어올 수 없습니다.";
  }
  if (calendar.billingWriteLocked) {
    return "이용권이 없어 지금은 멤버로 들어올 수 없습니다. 일정은 볼 수 있습니다.";
  }
  const couple = coupleFullMessage(calendar);
  if (couple) return `${couple} 일정은 볼 수 있습니다.`;
  if (calendar.type === "SMALL" && calendar.memberIds.length >= 4) {
    return "소모임은 4명까지라 지금은 자리가 없습니다. 일정은 볼 수 있습니다.";
  }
  if (billingGate(calendar)) {
    return "이 캘린더 인원에 맞는 이용권이 필요합니다. 일정은 볼 수 있습니다.";
  }
  return undefined;
}

export function toInvitePreviewEvent(
  event: Pick<CalendarEvent, "id" | "title" | "startTime" | "isAllDay" | "visibility">,
  calendarType: CalendarType,
): InvitePreviewEvent {
  const title =
    calendarType === "WORK" && event.visibility === "BUSY" ? "바쁨" : event.title;
  return {
    id: event.id,
    dateKey: eventDateKey(event.startTime),
    title,
    timeLabel: event.isAllDay ? "종일" : timeLabel(event.startTime),
    isAllDay: event.isAllDay,
  };
}
