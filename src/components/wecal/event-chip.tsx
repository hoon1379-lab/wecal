"use client";

import { confirmedSeats, displayTitle } from "@/lib/events";
import { chipStartLabel } from "@/lib/format";
import { eventAuthorName, type AppState, type Calendar, type CalendarEvent } from "@/lib/types";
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
  const author = eventAuthorName(state.members, primary.createdBy);
  const time = chipStartLabel(primary);
  const title = `${conflict ? "⚠️ " : ""}${displayTitle(primary, state.currentUserId, calendars[0].type)}${seats ? ` ${seats}` : ""}`;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(primary);
      }}
      className={cn(
        "w-full rounded text-left text-white",
        compact ? "px-1 py-px text-[8px] leading-[10px]" : "px-1 py-0.5 text-[9px] leading-[12px]",
        emphasize && "font-medium",
      )}
      style={{ background }}
      title={`${calendars.map((calendar) => calendar.name).join(" · ")} · ${time}${author ? ` · ${author}` : ""} · ${title}`}
    >
      <span className="flex min-w-0 items-center gap-0.5 overflow-hidden whitespace-nowrap">
        <span className="shrink-0">{time}</span>
        {author ? <span className="min-w-0 truncate">{author}</span> : null}
      </span>
      <span className="block truncate">{title}</span>
    </button>
  );
}
