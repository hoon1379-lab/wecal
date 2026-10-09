"use client";

import { dateNumberColor, getHoliday, getLunar, weekKeys, WEEKDAYS } from "@/lib/korean-calendar";
import { eventDateKey, eventTimeLabel } from "@/lib/format";
import { conflictGroups, displayTitle } from "@/lib/events";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { COLOR_LUNAR } from "@/lib/types";
import { cn } from "@/lib/utils";

export function WeekView({
  anchor,
  today,
  state,
  events,
  calendarsById,
  showLunar,
  onSelectEvent,
}: {
  anchor: string;
  today: string;
  state: AppState;
  events: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  showLunar: boolean;
  onSelectEvent: (e: CalendarEvent) => void;
}) {
  const keys = weekKeys(anchor);
  const conflicts = conflictGroups(events);
  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-xl border bg-white">
      {keys.map((key, i) => {
        const holiday = getHoliday(key);
        const lunar = showLunar ? getLunar(key) : null;
        const dayEvents = events.filter((e) => eventDateKey(e.startTime) === key);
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
              {dayEvents.map((ev) => {
                const cal = calendarsById.get(ev.calendarId);
                if (!cal) return null;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="w-full rounded px-1.5 py-1 text-left text-[11px] text-white"
                    style={{ background: cal.color }}
                  >
                    <div className="font-medium">
                      {conflicts.has(ev.id) ? "⚠️ " : ""}
                      {displayTitle(ev, state.currentUserId, cal.type)}
                    </div>
                    <div className="opacity-90">{eventTimeLabel(ev)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
