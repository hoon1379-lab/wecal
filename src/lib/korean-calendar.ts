import KoreanLunarCalendar from "korean-lunar-calendar";
import { COLOR_SATURDAY, COLOR_SUNDAY, COLOR_WEEKDAY } from "./types";

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

export interface HolidayInfo {
  date: string;
  name: string;
  isSubstitute: boolean;
}

export interface LunarInfo {
  month: number;
  day: number;
  intercalation: boolean;
  label: string;
  special?: string;
}

const HOLIDAYS: HolidayInfo[] = [
  { date: "2025-01-01", name: "신정", isSubstitute: false },
  { date: "2025-01-27", name: "설날 연휴", isSubstitute: false },
  { date: "2025-01-28", name: "설날", isSubstitute: false },
  { date: "2025-01-29", name: "설날 연휴", isSubstitute: false },
  { date: "2025-01-30", name: "설날 대체공휴일", isSubstitute: true },
  { date: "2025-03-01", name: "삼일절", isSubstitute: false },
  { date: "2025-03-03", name: "삼일절 대체공휴일", isSubstitute: true },
  { date: "2025-05-05", name: "어린이날·부처님오신날", isSubstitute: false },
  { date: "2025-05-06", name: "어린이날 대체공휴일", isSubstitute: true },
  { date: "2025-06-06", name: "현충일", isSubstitute: false },
  { date: "2025-08-15", name: "광복절", isSubstitute: false },
  { date: "2025-10-03", name: "개천절", isSubstitute: false },
  { date: "2025-10-05", name: "추석 연휴", isSubstitute: false },
  { date: "2025-10-06", name: "추석", isSubstitute: false },
  { date: "2025-10-07", name: "추석 연휴", isSubstitute: false },
  { date: "2025-10-08", name: "추석 대체공휴일", isSubstitute: true },
  { date: "2025-10-09", name: "한글날", isSubstitute: false },
  { date: "2025-12-25", name: "기독탄신일", isSubstitute: false },
  { date: "2026-01-01", name: "신정", isSubstitute: false },
  { date: "2026-02-16", name: "설날 연휴", isSubstitute: false },
  { date: "2026-02-17", name: "설날", isSubstitute: false },
  { date: "2026-02-18", name: "설날 연휴", isSubstitute: false },
  { date: "2026-03-01", name: "삼일절", isSubstitute: false },
  { date: "2026-03-02", name: "삼일절 대체공휴일", isSubstitute: true },
  { date: "2026-05-05", name: "어린이날", isSubstitute: false },
  { date: "2026-05-24", name: "부처님오신날", isSubstitute: false },
  { date: "2026-05-25", name: "부처님오신날 대체공휴일", isSubstitute: true },
  { date: "2026-06-06", name: "현충일", isSubstitute: false },
  { date: "2026-08-15", name: "광복절", isSubstitute: false },
  { date: "2026-09-24", name: "추석 연휴", isSubstitute: false },
  { date: "2026-09-25", name: "추석", isSubstitute: false },
  { date: "2026-09-26", name: "추석 연휴", isSubstitute: false },
  { date: "2026-10-03", name: "개천절", isSubstitute: false },
  { date: "2026-10-05", name: "개천절 대체공휴일", isSubstitute: true },
  { date: "2026-10-09", name: "한글날", isSubstitute: false },
  { date: "2026-12-25", name: "기독탄신일", isSubstitute: false },
  { date: "2027-01-01", name: "신정", isSubstitute: false },
  { date: "2027-02-06", name: "설날 연휴", isSubstitute: false },
  { date: "2027-02-07", name: "설날", isSubstitute: false },
  { date: "2027-02-08", name: "설날 연휴", isSubstitute: false },
  { date: "2027-02-09", name: "설날 대체공휴일", isSubstitute: true },
  { date: "2027-03-01", name: "삼일절", isSubstitute: false },
  { date: "2027-05-05", name: "어린이날", isSubstitute: false },
  { date: "2027-05-13", name: "부처님오신날", isSubstitute: false },
  { date: "2027-06-06", name: "현충일", isSubstitute: false },
  { date: "2027-08-15", name: "광복절", isSubstitute: false },
  { date: "2027-08-16", name: "광복절 대체공휴일", isSubstitute: true },
  { date: "2027-09-14", name: "추석 연휴", isSubstitute: false },
  { date: "2027-09-15", name: "추석", isSubstitute: false },
  { date: "2027-09-16", name: "추석 연휴", isSubstitute: false },
  { date: "2027-10-03", name: "개천절", isSubstitute: false },
  { date: "2027-10-04", name: "개천절 대체공휴일", isSubstitute: true },
  { date: "2027-10-09", name: "한글날", isSubstitute: false },
  { date: "2027-12-25", name: "기독탄신일", isSubstitute: false },
];

const SOLAR_TERMS: Record<string, string> = {
  "2026-01-05": "소한",
  "2026-01-20": "대한",
  "2026-02-04": "입춘",
  "2026-02-18": "우수",
  "2026-03-05": "경칩",
  "2026-03-20": "춘분",
  "2026-04-05": "청명",
  "2026-04-20": "곡우",
  "2026-05-05": "입하",
  "2026-05-21": "소만",
  "2026-06-05": "망종",
  "2026-06-21": "하지",
  "2026-07-07": "소서",
  "2026-07-23": "대서",
  "2026-08-07": "입추",
  "2026-08-23": "처서",
  "2026-09-07": "백로",
  "2026-09-23": "추분",
  "2026-10-08": "한로",
  "2026-10-23": "상강",
  "2026-11-07": "입동",
  "2026-11-22": "소설",
  "2026-12-07": "대설",
  "2026-12-22": "동지",
};

const holidayMap = new Map(HOLIDAYS.map((h) => [h.date, h]));

export function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function toDateKey(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function todayKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts;
}

export function weekdayIndex(dateKey: string) {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function weekdayName(dateKey: string) {
  return WEEKDAYS[weekdayIndex(dateKey)];
}

export function getHoliday(dateKey: string) {
  return holidayMap.get(dateKey);
}

export function isRedDay(dateKey: string) {
  return weekdayIndex(dateKey) === 0 || Boolean(getHoliday(dateKey));
}

export function dateNumberColor(dateKey: string) {
  if (isRedDay(dateKey)) return COLOR_SUNDAY;
  if (weekdayIndex(dateKey) === 6) return COLOR_SATURDAY;
  return COLOR_WEEKDAY;
}

export function getLunar(dateKey: string): LunarInfo | null {
  const { year, month, day } = parseDateKey(dateKey);
  const cal = new KoreanLunarCalendar();
  if (!cal.setSolarDate(year, month, day)) return null;
  const lunar = cal.getLunarCalendar();
  const special =
    lunar.day === 1 ? "초하루" : lunar.day === 15 ? "보름" : SOLAR_TERMS[dateKey];
  return {
    month: lunar.month,
    day: lunar.day,
    intercalation: Boolean(lunar.intercalation),
    label: `음 ${lunar.intercalation ? "윤" : ""}${lunar.month}.${lunar.day}`,
    special,
  };
}

export function holidayChipText(dateKey: string) {
  const h = getHoliday(dateKey);
  if (!h) return null;
  const kind = h.isSubstitute ? "대체공휴일" : "법정 공휴일";
  return `⚠️ 선택한 날짜는 ${kind}(${h.name})입니다`;
}

export interface MonthCell {
  dateKey: string;
  inMonth: boolean;
}

export function monthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const startPad = first.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: MonthCell[] = [];
  for (let i = 0; i < startPad; i++) {
    const d = new Date(Date.UTC(year, month - 1, 1 - (startPad - i)));
    cells.push({
      dateKey: toDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
      inMonth: false,
    });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ dateKey: toDateKey(year, month, day), inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = parseDateKey(cells[cells.length - 1].dateKey);
    const d = new Date(Date.UTC(last.year, last.month - 1, last.day + 1));
    cells.push({
      dateKey: toDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
      inMonth: false,
    });
  }
  return cells;
}

export function dateKeyDiffDays(from: string, to: string) {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) /
      86_400_000,
  );
}

export function addDays(dateKey: string, days: number) {
  const { year, month, day } = parseDateKey(dateKey);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return toDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addMonths(dateKey: string, months: number) {
  const { year, month, day } = parseDateKey(dateKey);
  const targetFirst = new Date(Date.UTC(year, month - 1 + months, 1));
  const targetYear = targetFirst.getUTCFullYear();
  const targetMonth = targetFirst.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  return toDateKey(targetYear, targetMonth, Math.min(day, lastDay));
}

export function addYears(dateKey: string, years: number) {
  const { year, month, day } = parseDateKey(dateKey);
  const lastDay = new Date(Date.UTC(year + years, month, 0)).getUTCDate();
  return toDateKey(year + years, month, Math.min(day, lastDay));
}

export type SolarFrequency = "NONE" | "WEEKLY" | "MONTHLY" | "YEARLY" | "FIVE" | "TEN";
export type DayScheme = "FIVE" | "TEN";

export const DAY_SCHEME_LABEL: Record<DayScheme, string> = {
  FIVE: "5부제",
  TEN: "10부제",
};

export function daySchemeStep(scheme: DayScheme) {
  return scheme === "FIVE" ? 5 : 10;
}

export function daySchemeNumberMax(scheme: DayScheme) {
  return scheme === "FIVE" ? 5 : 10;
}

export function clampDaySchemeNumber(scheme: DayScheme, value: number) {
  const max = daySchemeNumberMax(scheme);
  if (!Number.isFinite(value)) return 1;
  return Math.min(max, Math.max(1, Math.trunc(value)));
}

/** 5부제 1 → 1·6·11·16·21·26·31일, 10부제 1 → 1·11·21·31일. */
export function daysForDaySchemeNumber(scheme: DayScheme, number: number) {
  const start = clampDaySchemeNumber(scheme, number);
  const step = daySchemeStep(scheme);
  const days: number[] = [];
  for (let day = start; day <= 31; day += step) days.push(day);
  return days;
}

export function formatDaySchemeDays(scheme: DayScheme, number: number) {
  return daysForDaySchemeNumber(scheme, number)
    .map((day) => `${day}일`)
    .join("·");
}

export function datesForDayScheme(year: number, month: number, scheme: DayScheme, number: number) {
  const from = toDateKey(year, month, 1);
  return [...new Set(daysForDaySchemeNumber(scheme, number).map((day) => monthDateFromStart(from, day, 0)))].sort();
}

export interface SolarRecurrenceOptions {
  weekdays?: number[];
  monthDays?: number[];
  daySchemeNumber?: number;
}

function uniqueSorted(values: number[]) {
  return [...new Set(values)].sort((a, b) => a - b);
}

function nextWeekdayOnOrAfter(dateKey: string, weekday: number) {
  return addDays(dateKey, (weekday - weekdayIndex(dateKey) + 7) % 7);
}

function monthDateFromStart(fromDateKey: string, monthDay: number, monthOffset: number) {
  const { year, month } = parseDateKey(fromDateKey);
  const targetFirst = new Date(Date.UTC(year, month - 1 + monthOffset, 1));
  const targetYear = targetFirst.getUTCFullYear();
  const targetMonth = targetFirst.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const day = Math.min(Math.max(1, monthDay), lastDay);
  return toDateKey(targetYear, targetMonth, day);
}

export function expandSolarRecurrence(
  dateKeys: string[],
  frequency: SolarFrequency,
  count: number,
  options: SolarRecurrenceOptions = {},
) {
  const unique = [...new Set(dateKeys)].sort();
  if (frequency === "NONE" || unique.length === 0) return unique;
  const safeCount = Math.min(24, Math.max(2, count));
  const start = unique[0];

  if (frequency === "WEEKLY") {
    const weekdays = uniqueSorted(
      (options.weekdays?.length ? options.weekdays : unique.map(weekdayIndex)).filter(
        (day) => day >= 0 && day <= 6,
      ),
    );
    const expanded = weekdays.flatMap((weekday) => {
      const first = nextWeekdayOnOrAfter(start, weekday);
      return Array.from({ length: safeCount }, (_, index) => addDays(first, index * 7));
    });
    return [...new Set(expanded)].sort();
  }

  if (frequency === "MONTHLY" || frequency === "FIVE" || frequency === "TEN") {
    const monthDays = uniqueSorted(
      (frequency === "FIVE" || frequency === "TEN"
        ? daysForDaySchemeNumber(frequency, options.daySchemeNumber ?? 1)
        : options.monthDays?.length
          ? options.monthDays
          : unique.map((key) => parseDateKey(key).day)
      ).filter((day) => day >= 1 && day <= 31),
    );
    const expanded: string[] = [];
    for (const day of monthDays) {
      let offset = 0;
      let produced = 0;
      while (produced < safeCount && offset < safeCount + 3) {
        const key = monthDateFromStart(start, day, offset);
        offset += 1;
        if (key < start) continue;
        expanded.push(key);
        produced += 1;
      }
    }
    return [...new Set(expanded)].sort();
  }

  const expanded = unique.flatMap((dateKey) =>
    Array.from({ length: safeCount }, (_, index) => addYears(dateKey, index)),
  );
  return [...new Set(expanded)].sort();
}

export function formatSolarRecurrenceNote(
  frequency: SolarFrequency,
  count: number,
  options: SolarRecurrenceOptions = {},
) {
  if (frequency === "NONE") return undefined;
  if (frequency === "WEEKLY") {
    const days = uniqueSorted(options.weekdays ?? [])
      .map((day) => WEEKDAYS[day])
      .join("·");
    return days ? `매주 ${days} · ${count}회` : `매주 · ${count}회`;
  }
  if (frequency === "MONTHLY") {
    const days = uniqueSorted(options.monthDays ?? [])
      .map((day) => `${day}일`)
      .join("·");
    return days ? `매월 ${days} · ${count}회` : `매월 · ${count}회`;
  }
  if (frequency === "FIVE" || frequency === "TEN") {
    const number = clampDaySchemeNumber(frequency, options.daySchemeNumber ?? 1);
    return `${DAY_SCHEME_LABEL[frequency]} ${number} · ${formatDaySchemeDays(frequency, number)} · ${count}회`;
  }
  return `매년 · ${count}회`;
}

export function startOfWeek(dateKey: string) {
  return addDays(dateKey, -weekdayIndex(dateKey));
}

export function weekKeys(dateKey: string) {
  const start = startOfWeek(dateKey);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isoOnDate(dateKey: string, hour: number, minute = 0) {
  return `${dateKey}T${pad(hour)}:${pad(minute)}:00+09:00`;
}

export function eventDateKey(iso: string) {
  return iso.slice(0, 10);
}

export function formatKoreanDate(dateKey: string) {
  const { year, month, day } = parseDateKey(dateKey);
  return `${year}년 ${month}월 ${day}일(${weekdayName(dateKey)})`;
}

export function chipDateLabel(dateKey: string) {
  const { year, month, day } = parseDateKey(dateKey);
  return `${year}년 ${month}월 ${day}일(${weekdayName(dateKey)})`;
}

export function lunarToSolar(
  year: number,
  month: number,
  day: number,
  intercalation: boolean,
): string | null {
  const cal = new KoreanLunarCalendar();
  if (!cal.setLunarDate(year, month, day, intercalation)) return null;
  const s = cal.getSolarCalendar();
  return toDateKey(s.year, s.month, s.day);
}

export function expandLunarRecurrence(opts: {
  fromDateKey: string;
  lunarMonth: number;
  lunarDay: number;
  yearly: boolean;
  includeLeap: boolean;
}): string[] {
  const { year } = parseDateKey(opts.fromDateKey);
  const keys: string[] = [];
  if (opts.yearly) {
    for (let y = year; y <= year + 2; y++) {
      const solar = lunarToSolar(y, opts.lunarMonth, opts.lunarDay, false);
      if (solar) keys.push(solar);
      if (opts.includeLeap) {
        const leap = lunarToSolar(y, opts.lunarMonth, opts.lunarDay, true);
        if (leap) keys.push(leap);
      }
    }
  } else {
    for (let y = year; y <= year + 1; y++) {
      for (let m = 1; m <= 12; m++) {
        const solar = lunarToSolar(y, m, opts.lunarDay, false);
        if (solar && solar >= opts.fromDateKey) keys.push(solar);
        if (opts.includeLeap) {
          const leap = lunarToSolar(y, m, opts.lunarDay, true);
          if (leap && leap >= opts.fromDateKey) keys.push(leap);
        }
      }
    }
  }
  return [...new Set(keys)].sort().slice(0, 24);
}

export function holidayWarningForDates(dateKeys: string[]) {
  const hits = dateKeys
    .map((k) => ({ key: k, text: holidayChipText(k) }))
    .filter((x) => x.text);
  if (hits.length === 0) return null;
  return hits[0].text;
}
