"use client";

import { confirmedSeats, displayTitle } from "@/lib/events";
import { ddayLabel, ddayTone, eventDateKey, eventTimeLabel } from "@/lib/format";
import { todayKey } from "@/lib/korean-calendar";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

export function EventChip({
  group,
  calendarsById,
  conflicts,
  state,
  compact,
  emphasize,
  onSelect,
}: {
  group: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  conflicts: Set<string>;
  state: AppState;
  compact?: boolean;
  emphasize?: boolean;
  onSelect: (event: CalendarEvent) => void;
}) {
  const primary = group[0];
  const calendars = group
    .map((event) => calendarsById.get(event.calendarId))
    .filter((calendar): calendar is Calendar => Boolean(calendar));
  if (!primary || calendars.length === 0) return null;
  const conflict = group.some((event) => conflicts.has(event.id));
  const seats =
    primary.hasPoll && primary.capacityLimit
      ? `${confirmedSeats(primary, state.responses)}/${primary.capacityLimit}`
      : null;
  const merged = calendars.length > 1;
  const background = merged ? "#111111" : calendars[0].color;
  const dday = ddayLabel(eventDateKey(primary.startTime), todayKey());

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(primary);
      }}
      className={
        emphasize
          ? "relative flex w-full items-start gap-0.5 rounded px-1 py-0.5 pr-8 text-left text-[10px] leading-4 font-semibold text-white"
          : compact
            ? "relative flex w-full items-start gap-0.5 truncate rounded px-1 py-px pr-7 text-left text-[9px] leading-3 text-white"
            : "relative w-full rounded px-1.5 py-1 pr-10 text-left text-[11px] text-white"
      }
      style={{ background }}
      title={`${calendars.map((calendar) => calendar.name).join(" · ")} · ${eventTimeLabel(primary)} · ${dday}`}
    >
      <span
        className={cn(
          "absolute top-0.5 right-0.5 rounded px-1 text-[8px] font-bold leading-3",
          ddayTone(dday),
        )}
      >
        {dday}
      </span>
      {merged ? null : (
        <span className="flex shrink-0 items-center">
          <span
            className="size-1.5 rounded-full ring-1 ring-white/70"
            style={{ background: calendars[0].color }}
          />
        </span>
      )}
      <span className={compact && !emphasize ? "min-w-0 truncate" : "min-w-0 font-medium"}>
        {conflict ? "⚠️ " : ""}
        {emphasize && !primary.isAllDay ? `${eventTimeLabel(primary).slice(0, 5)} ` : ""}
        {displayTitle(primary, state.currentUserId, calendars[0].type)}
        {seats ? ` ${seats}` : ""}
      </span>
      {compact || emphasize ? null : <span className="block opacity-90">{eventTimeLabel(primary)}</span>}
    </button>
  );
}
