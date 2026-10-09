"use client";

import { confirmedSeats, displayTitle } from "@/lib/events";
import { eventTimeLabel } from "@/lib/format";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";

export function EventChip({
  group,
  calendarsById,
  conflicts,
  state,
  compact,
  onSelect,
}: {
  group: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  conflicts: Set<string>;
  state: AppState;
  compact?: boolean;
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
  const colors = calendars.map((calendar) => calendar.color);
  const background =
    colors.length === 1
      ? colors[0]
      : `linear-gradient(90deg, ${colors
          .map(
            (color, index) =>
              `${color} ${(index / colors.length) * 100}% ${((index + 1) / colors.length) * 100}%`,
          )
          .join(", ")})`;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(primary);
      }}
      className={
        compact
          ? "flex w-full items-center gap-0.5 truncate rounded px-1 py-px text-left text-[9px] leading-3 text-white"
          : "w-full rounded px-1.5 py-1 text-left text-[11px] text-white"
      }
      style={{ background }}
      title={`${calendars.map((calendar) => calendar.name).join(" · ")} · ${eventTimeLabel(primary)}`}
    >
      <span className="flex shrink-0 items-center">
        {calendars.map((calendar) => (
          <span
            key={calendar.id}
            className="size-1.5 rounded-full ring-1 ring-white/70"
            style={{ background: calendar.color, marginLeft: compact ? 0 : 1 }}
          />
        ))}
      </span>
      <span className={compact ? "truncate" : "font-medium"}>
        {conflict ? "⚠️ " : ""}
        {displayTitle(primary, state.currentUserId, calendars[0].type)}
        {seats ? ` ${seats}` : ""}
      </span>
      {compact ? null : <span className="block opacity-90">{eventTimeLabel(primary)}</span>}
    </button>
  );
}
