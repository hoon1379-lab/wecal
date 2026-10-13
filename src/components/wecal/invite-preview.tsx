"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { monthTitle } from "@/lib/format";
import type { InvitePreview, InvitePreviewEvent } from "@/lib/invite";
import {
  dateNumberColor,
  getHoliday,
  getLunar,
  monthGrid,
  parseDateKey,
  todayKey,
  weekKeys,
  WEEKDAYS,
} from "@/lib/korean-calendar";
import { COLOR_LUNAR, TYPE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

export function InvitePreviewBoard({
  preview,
  blocked,
}: {
  preview: InvitePreview;
  blocked?: boolean;
}) {
  const today = todayKey();
  const { year: ty, month: tm } = parseDateKey(today);
  const [year, setYear] = useState(ty);
  const [month, setMonth] = useState(tm);
  const cells = monthGrid(year, month);
  const thisWeek = new Set(weekKeys(today));
  const weeks: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const byDate = useMemo(() => {
    const map = new Map<string, InvitePreviewEvent[]>();
    for (const event of preview.events) {
      const list = map.get(event.dateKey) ?? [];
      list.push(event);
      map.set(event.dateKey, list);
    }
    return map;
  }, [preview.events]);

  const upcoming = useMemo(
    () =>
      [...preview.events]
        .filter((event) => event.dateKey >= today)
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.timeLabel.localeCompare(b.timeLabel))
        .slice(0, 8),
    [preview.events, today],
  );

  function shift(delta: number) {
    const next = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth() + 1);
  }

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1677FF] ring-1 ring-[#1677FF]/20">
            <Eye className="size-3.5" />
            {blocked ? "웹사이트 보기" : "웹사이트 보기 · 가입 전"}
          </p>
          <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{preview.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {TYPE_LABEL[preview.type]} 일정만 공개합니다. 멤버 명단·회비·투표는 가입 뒤에 열립니다.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full border bg-white px-1 py-1">
          <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => shift(-1)}>
            <ChevronLeft className="size-4" />
            <span className="sr-only">이전 달</span>
          </Button>
          <p className="min-w-28 text-center text-sm font-semibold">{monthTitle(year, month)}</p>
          <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => shift(1)}>
            <ChevronRight className="size-4" />
            <span className="sr-only">다음 달</span>
          </Button>
        </div>
      </div>

      {preview.joinBlocked ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {preview.joinBlocked}
        </p>
      ) : null}

      <div className="mt-4 overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="grid grid-cols-7 border-b bg-zinc-50 text-center text-xs font-semibold">
          {WEEKDAYS.map((day, index) => (
            <div
              key={day}
              className="py-2"
              style={{ color: index === 0 ? "#FF4D4F" : index === 6 ? "#1890FF" : "#1F2328" }}
            >
              {day}
            </div>
          ))}
        </div>
        {weeks.map((week) => {
          const inThisWeek = week.some((cell) => thisWeek.has(cell.dateKey));
          return (
            <div
              key={week[0].dateKey}
              className={cn("grid grid-cols-7", inThisWeek && "relative z-[1] border-[3px] border-[#1677FF]")}
            >
              {week.map((cell) => {
                const holiday = getHoliday(cell.dateKey);
                const lunar = getLunar(cell.dateKey);
                const dayEvents = byDate.get(cell.dateKey) ?? [];
                const isToday = cell.dateKey === today;
                const shown = dayEvents.slice(0, inThisWeek ? 4 : 3);
                return (
                  <div
                    key={cell.dateKey}
                    className={cn(
                      "flex min-h-[88px] flex-col items-stretch border-r p-1 align-top last:border-r-0",
                      !inThisWeek && "border-t",
                      !cell.inMonth && "bg-zinc-50/70",
                      inThisWeek && "min-h-[104px] bg-[#E8F1FF]",
                      isToday && "bg-[#D6E8FF]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex min-w-0 items-baseline gap-1">
                        <span
                          className={cn(
                            "text-sm font-semibold",
                            isToday && "rounded-full bg-[#1677FF] px-1.5 text-white",
                          )}
                          style={isToday ? undefined : { color: dateNumberColor(cell.dateKey) }}
                        >
                          {Number(cell.dateKey.slice(8))}
                        </span>
                        {lunar ? (
                          <span
                            className="hidden shrink-0 whitespace-nowrap sm:inline"
                            style={{ color: COLOR_LUNAR, fontSize: 9 }}
                          >
                            {lunar.label}
                          </span>
                        ) : null}
                      </div>
                      {holiday ? (
                        <span className="max-w-14 shrink-0 truncate rounded bg-red-50 px-1 text-[9px] text-[#FF4D4F]">
                          {holiday.name}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 w-full space-y-px">
                      {shown.map((event) => (
                        <div
                          key={event.id}
                          title={`${event.timeLabel} ${event.title}`}
                          className="rounded px-1 py-px text-[8px] leading-[10px] text-white"
                          style={{ background: preview.color }}
                        >
                          <span className="block truncate whitespace-nowrap">
                            {event.timeLabel} {event.title}
                          </span>
                        </div>
                      ))}
                      {dayEvents.length > shown.length ? (
                        <p className="text-[10px] text-muted-foreground">+{dayEvents.length - shown.length}개</p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-2xl border bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold">다가오는 일정</h2>
        {upcoming.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">앞으로 공개된 일정이 없습니다.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {upcoming.map((event) => (
              <li key={event.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate font-medium">{event.title}</span>
                <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                  {event.dateKey.slice(5).replace("-", ".")} · {event.timeLabel}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
