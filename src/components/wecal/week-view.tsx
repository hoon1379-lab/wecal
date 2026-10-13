"use client";

import { dateNumberColor, getHoliday, getLunar, weekKeys, WEEKDAYS } from "@/lib/korean-calendar";
import { dayDdayClass, ddayLabel, eventDateKey } from "@/lib/format";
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
        const dday = ddayLabel(key, today);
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
              isToday && "bg-blue-50/50",
            )}
          >
            <div className="text-center text-xs font-semibold" style={{ color: dateNumberColor(key) }}>
              {WEEKDAYS[i]}
            </div>
            <div className="mt-1 flex items-center justify-between gap-1">
              <div className="flex min-w-0 items-center gap-1">
                <div
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-sm font-bold",
                    isToday && "bg-[#1677FF] text-white",
                  )}
                  style={isToday ? undefined : { color: dateNumberColor(key) }}
                >
                  {Number(key.slice(8))}
                </div>
                <span className={cn("text-[10px] font-bold", dayDdayClass(dday))}>{dday}</span>
              </div>
              <button
                type="button"
                aria-label={`${Number(key.slice(8))}일 일정 추가`}
                className="size-6 rounded text-sm font-bold text-[#1677FF] hover:bg-blue-100"
                onClick={(event) => {
                  event.stopPropagation();
                  onPickDate(key);
                }}
              >
                +
              </button>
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
