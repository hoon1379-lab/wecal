import { dateKeyDiffDays, eventDateKey, todayKey } from "./korean-calendar";
import type { CalendarEvent } from "./types";

export function timeLabel(iso: string) {
  return iso.slice(11, 16);
}

export function eventTimeLabel(event: CalendarEvent) {
  if (event.isAllDay) return "종일";
  return `${timeLabel(event.startTime)}–${timeLabel(event.endTime)}`;
}

/** 달력 칩용. 시작 시각만 보여 한 줄에 이름과 나란히 둡니다. */
export function chipStartLabel(event: CalendarEvent) {
  if (event.isAllDay) return "종일";
  return timeLabel(event.startTime);
}

export function dayDdayClass(label: string) {
  if (label === "D-Day") return "text-[#FF4D4F]";
  if (label.startsWith("D-")) return "text-[#1677FF]";
  return "text-zinc-600";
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

export function ddayLabel(eventDate: string, today = todayKey()) {
  const diff = dateKeyDiffDays(today, eventDate);
  if (diff === 0) return "D-Day";
  if (diff > 0) return `D-${diff}`;
  return `D+${Math.abs(diff)}`;
}

export function ddayTone(label: string, onLight = false) {
  if (label === "D-Day") return "bg-[#FF4D4F] text-white";
  if (onLight) {
    return label.startsWith("D-")
      ? "bg-blue-50 text-[#1677FF]"
      : "bg-zinc-100 text-muted-foreground";
  }
  return label.startsWith("D-") ? "bg-white/25 text-white" : "bg-black/20 text-white/80";
}
