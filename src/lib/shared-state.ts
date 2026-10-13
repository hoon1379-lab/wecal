import type { AppState, CalendarEvent } from "./types";

export function eventSignature(event: CalendarEvent) {
  return [
    event.id,
    event.calendarId,
    event.title,
    event.startTime,
    event.endTime,
    event.location ?? "",
    event.isAllDay ? "1" : "0",
    event.hasPoll ? "1" : "0",
    event.showDday ? "1" : "0",
    event.updatedAt ?? "",
  ].join("|");
}

export function prefsFingerprint(state: AppState) {
  const prefs = state.calendarPrefs;
  return `${(prefs?.order ?? []).join(",")}|${(prefs?.visibleIds ?? []).join(",")}`;
}

/** Keep locally created events that the next bootstrap snapshot has not listed yet. */
export function mergeCalendarEvents(prev: CalendarEvent[], next: CalendarEvent[]) {
  const map = new Map<string, CalendarEvent>();
  for (const event of next) map.set(event.id, event);
  for (const event of prev) {
    if (!map.has(event.id)) map.set(event.id, event);
  }
  return [...map.values()];
}

export function stateFingerprint(state: AppState) {
  const events = state.events.map(eventSignature).sort().join("\n");
  const responses = state.responses
    .map((item) => `${item.eventId}:${item.userId}:${item.status}:${item.guestCount}`)
    .sort()
    .join("\n");
  const calendars = state.calendars
    .map(
      (calendar) =>
        `${calendar.id}:${calendar.name}:${calendar.memberIds.length}:${calendar.role}:${JSON.stringify(calendar.memberRoles ?? {})}`,
    )
    .sort()
    .join("\n");
  return `${events}\n--\n${responses}\n--\n${calendars}\n--\n${state.events.length}\n--\n${prefsFingerprint(state)}`;
}

export function remoteEventChanges(prev: AppState, next: AppState) {
  const before = new Map(prev.events.map((event) => [event.id, event]));
  const after = new Map(next.events.map((event) => [event.id, event]));
  const added: CalendarEvent[] = [];
  const updated: CalendarEvent[] = [];
  const removed: CalendarEvent[] = [];

  for (const event of after.values()) {
    const old = before.get(event.id);
    if (!old) added.push(event);
    else if (eventSignature(old) !== eventSignature(event)) updated.push(event);
  }
  for (const event of before.values()) {
    if (!after.has(event.id)) removed.push(event);
  }
  return { added, updated, removed };
}

export async function fetchSharedState() {
  const res = await fetch("/api/v1/bootstrap", { cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()) as AppState;
}
