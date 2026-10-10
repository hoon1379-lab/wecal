import type { CalendarPrefs } from "@/lib/types";

export function emptyCalendarPrefs(): CalendarPrefs {
  return { order: [], visibleIds: [] };
}

export function normalizeCalendarPrefs(
  calendarIds: string[],
  prefs?: Partial<CalendarPrefs> | null,
): CalendarPrefs {
  const known = new Set(calendarIds);
  const order = [
    ...(prefs?.order ?? []).filter((id) => known.has(id)),
    ...calendarIds.filter((id) => !prefs?.order?.includes(id)),
  ];
  const previousVisible = prefs?.visibleIds;
  const visibleIds = previousVisible
    ? [
        ...previousVisible.filter((id) => known.has(id)),
        ...calendarIds.filter(
          (id) => !previousVisible.includes(id) && !prefs?.order?.includes(id),
        ),
      ]
    : [...calendarIds];
  return { order, visibleIds };
}

export function sortByCalendarOrder<T extends { id: string }>(
  items: T[],
  order: string[],
): T[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...items].sort((a, b) => {
    const left = rank.get(a.id) ?? order.length;
    const right = rank.get(b.id) ?? order.length;
    return left - right;
  });
}

export function moveCalendarId(order: string[], fromId: string, toId: string) {
  if (fromId === toId) return order;
  const next = order.filter((id) => id !== fromId);
  const at = next.indexOf(toId);
  if (at < 0) return order;
  next.splice(at, 0, fromId);
  return next;
}

export function parseCalendarPrefs(value: unknown): Partial<CalendarPrefs> | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { order?: unknown; visibleIds?: unknown };
  return {
    order: Array.isArray(record.order)
      ? record.order.filter((id): id is string => typeof id === "string")
      : [],
    visibleIds: Array.isArray(record.visibleIds)
      ? record.visibleIds.filter((id): id is string => typeof id === "string")
      : undefined,
  };
}
