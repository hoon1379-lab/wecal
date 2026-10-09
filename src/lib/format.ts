import { eventDateKey } from "./korean-calendar";
import type { CalendarEvent } from "./types";

export function timeLabel(iso: string) {
  return iso.slice(11, 16);
}

export function eventTimeLabel(event: CalendarEvent) {
  if (event.isAllDay) return "종일";
  return `${timeLabel(event.startTime)}–${timeLabel(event.endTime)}`;
}

export function ctaLabel(dateCount: number, calendarCount: number) {
  if (calendarCount === 0 || dateCount === 0) return "등록하기";
  if (dateCount === 1 && calendarCount === 1) return "일정 등록하기";
  if (dateCount === 1) return `${calendarCount}개 캘린더에 등록하기`;
  return `${calendarCount}개 캘린더 · ${dateCount}개 날짜 (총 ${calendarCount * dateCount}건) 등록하기`;
}

export function monthTitle(year: number, month: number) {
  return `${year}년 ${month}월`;
}

export { eventDateKey };
