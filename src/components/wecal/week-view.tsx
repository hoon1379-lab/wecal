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
  onPickDate,
}: {
  anchor: string;
  today: string;
  state: AppState;
  events: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  showLunar: boolean;
  mergeSameTime?: boolean;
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
        "grid grid-cols-7 overflow-hidden rounded-xl border bg-white",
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
              "min-h-[420px] cursor-pointer border-r p-2 last:border-r-0 hover:bg-blue-50/30",
              isThisWeek && "bg-[#E8F1FF]",
              isToday && "bg-[#D6E8FF]",
            )}
          >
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
            <div className="mt-2 space-y-px">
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
