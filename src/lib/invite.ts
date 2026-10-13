import { timeLabel } from "./format";
import { eventDateKey } from "./korean-calendar";
import type { CalendarEvent, CalendarType } from "./types";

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
