"use client";

import {
  dateNumberColor,
  getHoliday,
  getLunar,
  monthGrid,
  WEEKDAYS,
} from "@/lib/korean-calendar";
import { eventDateKey, eventTimeLabel } from "@/lib/format";
import {
  conflictGroups,
  confirmedSeats,
  displayTitle,
  sameCrossPostSiblings,
} from "@/lib/events";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { COLOR_LUNAR, TYPE_DOT } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MonthView({
  year,
  month,
  today,
  state,
  events,
  calendarsById,
  showLunar,
  onSelectEvent,
  onPickDate,
}: {
  year: number;
  month: number;
  today: string;
  state: AppState;
  events: CalendarEvent[];
  calendarsById: Map<string, Calendar>;
  showLunar: boolean;
  onSelectEvent: (e: CalendarEvent) => void;
  onPickDate: (dateKey: string) => void;
}) {
  const cells = monthGrid(year, month);
  const conflicts = conflictGroups(events);
  const byDate = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const k = eventDateKey(e.startTime);
    const list = byDate.get(k) ?? [];
    list.push(e);
    byDate.set(k, list);
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-white">
      <div className="grid grid-cols-7 border-b bg-zinc-50 text-center text-xs font-semibold">
        {WEEKDAYS.map((d, i) => (
          <div
            key={d}
            className="py-2"
            style={{ color: i === 0 ? "#FF4D4F" : i === 6 ? "#1890FF" : "#1F2328" }}
          >
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((cell) => {
          const holiday = getHoliday(cell.dateKey);
          const lunar = showLunar ? getLunar(cell.dateKey) : null;
          const dayEvents = byDate.get(cell.dateKey) ?? [];
          const isToday = cell.dateKey === today;
          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => {
                if (dayEvents.length === 0) onPickDate(cell.dateKey);
              }}
              className={cn(
                "flex min-h-[108px] flex-col items-stretch justify-start border-t border-r p-1 text-left align-top last:border-r-0",
                !cell.inMonth && "bg-zinc-50/70",
                isToday && "bg-blue-50/60",
                dayEvents.length === 0 && "cursor-pointer hover:bg-blue-50/40",
              )}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex min-w-0 items-baseline gap-1">
                  <span
                    className={cn("text-sm font-semibold", isToday && "rounded-full bg-[#1677FF] px-1.5 text-white")}
                    style={isToday ? undefined : { color: dateNumberColor(cell.dateKey) }}
                  >
                    {Number(cell.dateKey.slice(8))}
                  </span>
                  {lunar ? (
                    <span
                      className="shrink-0 whitespace-nowrap"
                      style={{ color: COLOR_LUNAR, fontSize: 9 }}
                    >
                      {lunar.label}
                      {lunar.special ? ` · ${lunar.special}` : ""}
                    </span>
                  ) : null}
                </div>
                {holiday ? (
                  <span className="max-w-[70%] truncate rounded bg-red-50 px-1 text-[9px] text-[#FF4D4F]">
                    {holiday.name}
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 w-full space-y-px self-start">
                {dayEvents.slice(0, 3).map((ev) => {
                  const cal = calendarsById.get(ev.calendarId);
                  if (!cal) return null;
                  const title = displayTitle(ev, state.currentUserId, cal.type);
                  const conflict = conflicts.has(ev.id);
                  const siblings = sameCrossPostSiblings(events, ev);
                  const seats =
                    ev.hasPoll && ev.capacityLimit
                      ? `${confirmedSeats(ev, state.responses)}/${ev.capacityLimit}`
                      : null;
                  return (
                    <div
                      key={ev.id}
                      role="presentation"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(ev);
                      }}
                      className="flex w-full items-center gap-0.5 truncate rounded px-1 py-px text-[9px] leading-3 text-white"
                      style={{ background: cal.color }}
                      title={eventTimeLabel(ev)}
                    >
                      {cal.type !== "ICAL" ? (
                        <span
                          className="size-1 shrink-0 rounded-full"
                          style={{ background: TYPE_DOT[cal.type] }}
                        />
                      ) : null}
                      <span className="truncate">
                        {conflict ? "⚠️ " : ""}
                        {title}
                        {seats ? ` ${seats}` : ""}
                      </span>
                      {siblings.length > 0 && !conflict ? (
                        <span className="ml-auto shrink-0 text-[8px] opacity-90">복수</span>
                      ) : null}
                    </div>
                  );
                })}
                {dayEvents.length > 3 ? (
                  <div className="text-[10px] text-muted-foreground">+{dayEvents.length - 3}</div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
