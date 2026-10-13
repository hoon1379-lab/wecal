"use client";

import { parseDateKey, todayKey, toDateKey } from "@/lib/korean-calendar";
import { cn } from "@/lib/utils";

export const DATE_SELECT_YEAR_MIN = 1920;
export const DATE_SELECT_YEAR_MAX = Number(todayKey().slice(0, 4)) + 10;
export const DATE_SELECT_CLASS =
  "h-8 rounded-md border border-input bg-background px-1.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function dateSelectYears(current?: number) {
  const years: number[] = [];
  for (let year = DATE_SELECT_YEAR_MAX; year >= DATE_SELECT_YEAR_MIN; year--) years.push(year);
  if (current != null && !years.includes(current)) {
    years.push(current);
    years.sort((a, b) => b - a);
  }
  return years;
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampDateKey(year: number, month: number, day: number) {
  const nextYear = Math.min(DATE_SELECT_YEAR_MAX, Math.max(DATE_SELECT_YEAR_MIN, year));
  const nextMonth = Math.min(12, Math.max(1, month));
  const nextDay = Math.min(daysInMonth(nextYear, nextMonth), Math.max(1, day));
  return toDateKey(nextYear, nextMonth, nextDay);
}

export function KoreanDateSelect({
  value,
  onChange,
  idPrefix,
  allowEmpty = false,
}: {
  value: string;
  onChange: (next: string) => void;
  idPrefix: string;
  allowEmpty?: boolean;
}) {
  const empty = allowEmpty && !value;
  const parsed = parseDateKey(value || todayKey());
  const maxDay = daysInMonth(parsed.year, parsed.month);
  const day = Math.min(parsed.day || 1, maxDay);

  function emit(year: number, month: number, nextDay: number) {
    onChange(clampDateKey(year, month, nextDay));
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <select
        id={`${idPrefix}-year`}
        aria-label="연"
        className={cn(DATE_SELECT_CLASS, "min-w-[5.5rem]")}
        value={empty ? "" : parsed.year}
        onChange={(event) => {
          const year = Number(event.target.value);
          if (!year) {
            onChange("");
            return;
          }
          emit(year, empty ? 1 : parsed.month, empty ? 1 : day);
        }}
      >
        {allowEmpty ? <option value="">연</option> : null}
        {dateSelectYears(parsed.year).map((item) => (
          <option key={item} value={item}>
            {item}년
          </option>
        ))}
      </select>
      <select
        id={`${idPrefix}-month`}
        aria-label="월"
        className={cn(DATE_SELECT_CLASS, "min-w-[4.25rem]")}
        value={empty ? "" : parsed.month}
        onChange={(event) => {
          const month = Number(event.target.value);
          if (!month) {
            onChange("");
            return;
          }
          emit(empty ? 1990 : parsed.year, month, empty ? 1 : day);
        }}
      >
        {allowEmpty ? <option value="">월</option> : null}
        {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => (
          <option key={item} value={item}>
            {item}월
          </option>
        ))}
      </select>
      <select
        id={`${idPrefix}-day`}
        aria-label="일"
        className={cn(DATE_SELECT_CLASS, "min-w-[4.25rem]")}
        value={empty ? "" : day}
        onChange={(event) => {
          const nextDay = Number(event.target.value);
          if (!nextDay) {
            onChange("");
            return;
          }
          emit(empty ? 1990 : parsed.year, empty ? 1 : parsed.month, nextDay);
        }}
      >
        {allowEmpty ? <option value="">일</option> : null}
        {Array.from({ length: maxDay }, (_, index) => index + 1).map((item) => (
          <option key={item} value={item}>
            {item}일
          </option>
        ))}
      </select>
    </div>
  );
}
