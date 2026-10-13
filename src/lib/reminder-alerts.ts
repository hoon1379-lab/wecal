import { eventDateKey, eventTimeLabel } from "./format";
import { formatKoreanDate } from "./korean-calendar";
import { REMINDER_OPTIONS, type AppState } from "./types";

export interface ReminderAlert {
  eventId: string;
  calendarId: string;
  title: string;
  calendarName: string;
  when: string;
  location?: string;
  offsetLabels: string[];
  reminderKeys: string[];
}

const STORAGE_PREFIX = "wecal_reminder_acks:";

export function reminderAckKey(eventId: string, offsetMinutes: number) {
  return `${eventId}:${offsetMinutes}`;
}

function reminderLabel(offsetMinutes: number) {
  return REMINDER_OPTIONS.find((option) => option.value === offsetMinutes)?.label ?? "사전 알림";
}

export function loadReminderAcks(userId: string) {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(list) ? list.filter((item) => typeof item === "string") : []);
  } catch {
    return new Set<string>();
  }
}

export function saveReminderAcks(userId: string, acks: Set<string>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify([...acks]));
}

export function dueReminderAlerts(
  state: AppState,
  now = Date.now(),
  acked: Set<string>,
): ReminderAlert[] {
  const byEvent = new Map<string, ReminderAlert>();
  for (const reminder of state.reminders) {
    const key = reminderAckKey(reminder.eventId, reminder.offsetMinutes);
    if (acked.has(key)) continue;
    const event = state.events.find((item) => item.id === reminder.eventId);
    if (!event) continue;
    const calendar = state.calendars.find((item) => item.id === event.calendarId);
    if (!calendar?.memberIds.includes(state.currentUserId)) continue;
    const fireAt = new Date(event.startTime).getTime() - reminder.offsetMinutes * 60_000;
    if (now < fireAt) continue;
    const existing = byEvent.get(event.id);
    const label = reminderLabel(reminder.offsetMinutes);
    if (existing) {
      if (!existing.reminderKeys.includes(key)) {
        existing.reminderKeys.push(key);
        existing.offsetLabels.push(label);
      }
      continue;
    }
    byEvent.set(event.id, {
      eventId: event.id,
      calendarId: event.calendarId,
      title: event.title,
      calendarName: calendar.name,
      when: `${formatKoreanDate(eventDateKey(event.startTime))} · ${eventTimeLabel(event)}`,
      location: event.location,
      offsetLabels: [label],
      reminderKeys: [key],
    });
  }
  return [...byEvent.values()].sort((a, b) => a.when.localeCompare(b.when, "ko"));
}
