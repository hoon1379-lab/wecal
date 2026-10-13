"use client";

import { useState } from "react";
import {
  dateNumberColor,
  getHoliday,
  getLunar,
  monthGrid,
  weekKeys,
  WEEKDAYS,
} from "@/lib/korean-calendar";
import { dayDdayClass, ddayLabel, eventDateKey } from "@/lib/format";
import { conflictGroups, groupSameTimeEvents } from "@/lib/events";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { COLOR_LUNAR } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EventChip } from "@/components/wecal/event-chip";

export function MonthView({
  year,
  month,
  today,
  state,
  events,
  calendarsById,
  showLunar,
  mergeSameTime,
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
  mergeSameTime?: boolean;
  onSelectEvent: (e: CalendarEvent) => void;
  onPickDate: (dateKey: string) => void;
}) {
  const cells = monthGrid(year, month);
  const thisWeek = new Set(weekKeys(today));
  const conflicts = conflictGroups(events);
  const [openDays, setOpenDays] = useState<Set<string>>(new Set());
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
          const groups = mergeSameTime
            ? groupSameTimeEvents(dayEvents)
            : dayEvents.map((event) => [event]);
          const isToday = cell.dateKey === today;
          const dday = ddayLabel(cell.dateKey, today);
          const inThisWeek = thisWeek.has(cell.dateKey);
          const weekStart = inThisWeek && cell.dateKey === [...thisWeek][0];
          const limit = inThisWeek ? 5 : 3;
          const expanded = openDays.has(cell.dateKey);
          const shown = expanded ? groups : groups.slice(0, limit);
          return (
            <div
              key={cell.dateKey}
              role="button"
              tabIndex={0}
              onClick={() => onPickDate(cell.dateKey)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onPickDate(cell.dateKey);
                }
              }}
              className={cn(
                "flex min-h-[108px] cursor-pointer flex-col items-stretch justify-start border-t border-r p-1 text-left align-top last:border-r-0 hover:bg-blue-50/40",
                !cell.inMonth && "bg-zinc-50/70",
                inThisWeek && "bg-[#E8F1FF] min-h-[132px]",
                isToday && "bg-[#D6E8FF]",
              )}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex min-w-0 items-baseline gap-1">
                  {weekStart ? (
                    <span className="rounded bg-[#1677FF] px-1 text-[9px] font-bold text-white">이번 주</span>
                  ) : null}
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
                <div className="flex shrink-0 items-center gap-0.5">
                  {cell.inMonth ? (
                    <span className={cn("text-[10px] leading-4 font-bold", dayDdayClass(dday))}>
                      {dday}
                    </span>
                  ) : null}
                  {holiday ? (
                    <span className="max-w-14 truncate rounded bg-red-50 px-1 text-[9px] text-[#FF4D4F]">
                      {holiday.name}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`${Number(cell.dateKey.slice(8))}일 일정 추가`}
                    className="size-5 rounded text-[13px] font-bold leading-none text-[#1677FF] hover:bg-blue-100"
                    onClick={(event) => {
                      event.stopPropagation();
                      onPickDate(cell.dateKey);
                    }}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="mt-0.5 w-full space-y-px self-start">
                {shown.map((group) => (
                  <EventChip
                    key={group.map((event) => event.id).join("-")}
                    group={group}
                    calendarsById={calendarsById}
                    conflicts={conflicts}
                    state={state}
                    compact
                    emphasize={inThisWeek}
                    onSelect={onSelectEvent}
                  />
                ))}
                {groups.length > shown.length ? (
                  <button
                    type="button"
                    className="w-full text-left text-[10px] font-medium text-[#1677FF]"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenDays((current) => new Set(current).add(cell.dateKey));
                    }}
                  >
                    +{groups.length - shown.length}개 더 보기
                  </button>
                ) : null}
                {expanded && groups.length > limit ? (
                  <button
                    type="button"
                    className="w-full text-left text-[10px] text-muted-foreground"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenDays((current) => {
                        const next = new Set(current);
                        next.delete(cell.dateKey);
                        return next;
                      });
                    }}
                  >
                    접기
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
