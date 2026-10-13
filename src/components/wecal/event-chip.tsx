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
  const tight = compact && !emphasize;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(primary);
      }}
      className={cn(
        "w-full rounded-md text-left text-white",
        tight ? "px-1 py-0.5 text-[9px] leading-3" : "px-1.5 py-1 text-[11px] leading-4",
        emphasize && "text-[10px] leading-4 font-semibold",
      )}
      style={{ background }}
      title={`${calendars.map((calendar) => calendar.name).join(" · ")} · ${time}${author ? ` · ${author}` : ""} · ${title}`}
    >
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1">
        <span className="shrink-0 font-semibold">{time}</span>
        {author ? <span className="min-w-0 truncate font-medium">{author}</span> : null}
        {!author ? <span className="min-w-0 break-words font-medium">{title}</span> : null}
      </span>
      {author ? <span className="block min-w-0 break-words font-medium">{title}</span> : null}
    </button>
  );
}
