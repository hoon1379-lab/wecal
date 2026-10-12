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
  const total = calendarCount * dateCount;
  if (calendarCount > 1 && dateCount === 1) return `${calendarCount}개 캘린더에 등록`;
  if (calendarCount > 1) return `${calendarCount}개 캘린더 · ${total}건`;
  if (total === 1) return "등록하기";
  return `${total}건 등록`;
}

export function monthTitle(year: number, month: number) {
  return `${year}년 ${month}월`;
}

export function formatKstLong(iso: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeZone: "Asia/Seoul",
  }).format(new Date(iso));
}

export { eventDateKey };
