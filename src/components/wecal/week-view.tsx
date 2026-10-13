"use client";

import { dateNumberColor, getHoliday, getLunar, weekKeys, WEEKDAYS } from "@/lib/korean-calendar";
import { eventDateKey } from "@/lib/format";
import { conflictGroups, groupSameTimeEvents } from "@/lib/events";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { COLOR_LUNAR } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EventChip } from "@/components/wecal/event-chip";

export function WeekView({
  anchor,
  today,
  state,
  events,
  calendarsById,
  showLunar,
  mergeSameTime,
  compact = false,
  onSelectEvent,
  onPickDate,
}: {
  anchor: string;
  today: string;
  state: AppState;
  events: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  showLunar: boolean;
  mergeSameTime?: boolean;
  compact?: boolean;
  onSelectEvent: (e: CalendarEvent) => void;
  onPickDate: (dateKey: string) => void;
}) {
  const keys = weekKeys(anchor);
  const thisWeekKeys = weekKeys(today);
  const isThisWeek = keys[0] === thisWeekKeys[0];
  const thisWeek = new Set(thisWeekKeys);
  const conflicts = conflictGroups(events);
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-white",
        compact ? "flex flex-col" : "grid grid-cols-7",
        isThisWeek && "border-[3px] border-[#1677FF]",
      )}
    >
      {keys.map((key, i) => {
        const holiday = getHoliday(key);
        const lunar = showLunar ? getLunar(key) : null;
        const dayEvents = events.filter((e) => eventDateKey(e.startTime) === key);
        const groups = mergeSameTime
          ? groupSameTimeEvents(dayEvents)
          : dayEvents.map((event) => [event]);
        const isToday = key === today;
        return (
          <div
            key={key}
            role="button"
            tabIndex={0}
            onClick={() => onPickDate(key)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onPickDate(key);
              }
            }}
            className={cn(
              "cursor-pointer hover:bg-blue-50/30",
              compact
                ? "flex gap-2 border-b px-2 py-2 last:border-b-0"
                : "min-h-[420px] border-r p-2 last:border-r-0",
              isThisWeek && "bg-[#E8F1FF]",
              isToday && "bg-[#D6E8FF]",
            )}
          >
            <div className={cn(compact ? "w-12 shrink-0 text-center" : null)}>
              <div className="text-center text-xs font-semibold" style={{ color: dateNumberColor(key) }}>
                {WEEKDAYS[i]}
              </div>
              <div
                className={cn(
                  "mx-auto mt-1 flex items-center justify-center rounded-full text-sm font-bold",
                  compact ? "size-7" : "size-8",
                  isToday && "bg-[#1677FF] text-white",
                )}
                style={isToday ? undefined : { color: dateNumberColor(key) }}
              >
                {Number(key.slice(8))}
              </div>
              {holiday ? (
                <p className="mt-1 text-center text-[10px] leading-3 text-[#FF4D4F]">{holiday.name}</p>
              ) : null}
              {lunar ? (
                <p className="text-center" style={{ color: COLOR_LUNAR, fontSize: 9 }}>
                  {lunar.label}
                </p>
              ) : null}
            </div>
            <div className={cn("space-y-px", compact ? "min-w-0 flex-1" : "mt-2")}>
              {groups.length === 0 && compact ? (
                <p className="pt-2 text-[11px] text-muted-foreground">빈 날</p>
              ) : null}
              {groups.map((group) => (
                <EventChip
                  key={group.map((event) => event.id).join("-")}
                  group={group}
                  calendarsById={calendarsById}
                  conflicts={conflicts}
                  state={state}
                  emphasize={thisWeek.has(key)}
                  onSelect={onSelectEvent}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
