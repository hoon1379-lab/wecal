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
  onSelectEvent,
}: {
  anchor: string;
  today: string;
  state: AppState;
  events: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  showLunar: boolean;
  mergeSameTime?: boolean;
  onSelectEvent: (e: CalendarEvent) => void;
}) {
  const keys = weekKeys(anchor);
  const thisWeek = new Set(weekKeys(today));
  const conflicts = conflictGroups(events);
  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-xl border bg-white">
      {keys.map((key, i) => {
        const holiday = getHoliday(key);
        const lunar = showLunar ? getLunar(key) : null;
            const dayEvents = events.filter((e) => eventDateKey(e.startTime) === key);
            const groups = mergeSameTime
              ? groupSameTimeEvents(dayEvents)
              : dayEvents.map((event) => [event]);
        const isToday = key === today;
        return (
          <div key={key} className={cn("min-h-[420px] border-r p-2 last:border-r-0", isToday && "bg-blue-50/50")}>
            <div className="text-center text-xs font-semibold" style={{ color: dateNumberColor(key) }}>
              {WEEKDAYS[i]}
            </div>
            <div
              className={cn(
                "mx-auto mt-1 flex size-8 items-center justify-center rounded-full text-sm font-bold",
                isToday && "bg-[#1677FF] text-white",
              )}
              style={isToday ? undefined : { color: dateNumberColor(key) }}
            >
              {Number(key.slice(8))}
            </div>
            {holiday ? (
              <p className="mt-1 text-center text-[10px] text-[#FF4D4F]">{holiday.name}</p>
            ) : null}
            {lunar ? (
              <p className="text-center" style={{ color: COLOR_LUNAR, fontSize: 9 }}>
                {lunar.label}
              </p>
            ) : null}
            <div className="mt-2 space-y-1">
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
