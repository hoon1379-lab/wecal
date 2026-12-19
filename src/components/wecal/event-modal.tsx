"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AppPopup, AppPopupFooter } from "@/components/wecal/app-popup";
import { ctaLabel } from "@/lib/format";
import {
  chipDateLabel,
  clampDaySchemeNumber,
  datesForDayScheme,
  DAY_SCHEME_LABEL,
  daySchemeNumberMax,
  daysForDaySchemeNumber,
  expandLunarRecurrence,
  expandSolarRecurrence,
  formatDaySchemeDays,
  formatSolarRecurrenceNote,
  getLunar,
  holidayWarningForDates,
  isoOnDate,
  monthGrid,
  parseDateKey,
  todayKey,
  toDateKey,
  WEEKDAYS,
  weekdayIndex,
  type DayScheme,
  type SolarFrequency,
} from "@/lib/korean-calendar";
import {
  DATE_SELECT_CLASS,
  DATE_SELECT_YEAR_MAX,
  DATE_SELECT_YEAR_MIN,
  dateSelectYears,
  daysInMonth,
} from "@/components/wecal/korean-date-select";
import { KoreanTimeSelect } from "@/components/wecal/korean-time-select";
import { CalendarChipList } from "@/components/wecal/calendar-chips";
import { sortByCalendarOrder } from "@/lib/calendar-prefs";
import {
  canCreateCalendarEvents,
  REMINDER_OPTIONS,
  WORK_TYPE_LABEL,
  type AppState,
  type BulkCreateResponse,
  type Calendar,
  type ReminderOffset,
  type WorkType,
} from "@/lib/types";
import { MEETING_TYPES, NO_POLL_TYPES, writableCalendars } from "@/lib/events";
import { cn } from "@/lib/utils";

const ALL_ID = "__all__";
const PICKER_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function shiftPickerMonth(year: number, month: number, delta: number) {
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  const nextYear = next.getUTCFullYear();
  const nextMonth = next.getUTCMonth() + 1;
  if (nextYear < DATE_SELECT_YEAR_MIN) return { year: DATE_SELECT_YEAR_MIN, month: 1 };
  if (nextYear > DATE_SELECT_YEAR_MAX) return { year: DATE_SELECT_YEAR_MAX, month: 12 };
  return { year: nextYear, month: nextMonth };
}

function defaultSelectedIds(
  writable: Calendar[],
  activeCalendarId: string,
  overlayIds: string[],
) {
  const allowed = new Set(writable.map((calendar) => calendar.id));
  if (activeCalendarId !== ALL_ID && allowed.has(activeCalendarId)) {
    return [activeCalendarId];
  }
  const overlay = overlayIds.filter((id) => allowed.has(id));
  if (overlay.length === 1) return overlay;
  const personal = writable.find((calendar) => calendar.type === "PERSONAL");
  if (personal) return [personal.id];
  if (overlay.length > 0) return [overlay[0]];
  return writable[0] ? [writable[0].id] : [];
}

export function EventModal({
  open,
  onOpenChange,
  state,
  activeCalendarId,
  overlayCalendarIds = [],
  initialDate = todayKey(),
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: AppState;
  activeCalendarId: string;
  overlayCalendarIds?: string[];
  initialDate?: string;
  onCreated: (state: AppState, result: BulkCreateResponse) => void;
}) {
  const writable = writableCalendars(state);
  const listedCalendars = sortByCalendarOrder(
    state.calendars,
    state.calendarPrefs?.order ?? [],
  ).sort(
    (a, b) => {
      if (a.id === activeCalendarId) return -1;
      if (b.id === activeCalendarId) return 1;
      return 0;
    },
  );

  const defaultChecked = () =>
    defaultSelectedIds(writable, activeCalendarId, overlayCalendarIds);

  const [selected, setSelected] = useState<string[]>(defaultChecked);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [multiDate, setMultiDate] = useState(false);
  const [dates, setDates] = useState<string[]>([initialDate]);
  const [startH, setStartH] = useState("19:00");
  const [endH, setEndH] = useState("21:00");
  const [allDay, setAllDay] = useState(false);
  const [dateTimes, setDateTimes] = useState<Record<string, { start: string; end: string }>>({});
  const [miniYear, setMiniYear] = useState(Number(initialDate.slice(0, 4)));
  const [miniMonth, setMiniMonth] = useState(Number(initialDate.slice(5, 7)));
  const [hasPoll, setHasPoll] = useState(false);
  const [capacity, setCapacity] = useState(8);
  const [waitlist, setWaitlist] = useState(true);
  const [guest, setGuest] = useState(true);
  const [workType, setWorkType] = useState<WorkType | "">("");
  const [busy, setBusy] = useState(false);
  const [kyeDay, setKyeDay] = useState(false);
  const [showDday, setShowDday] = useState(false);
  const [lunarRecur, setLunarRecur] = useState(false);
  const [lunarYearly, setLunarYearly] = useState(true);
  const [includeLeap, setIncludeLeap] = useState(false);
  const [solarRecurrence, setSolarRecurrence] = useState<SolarFrequency>("NONE");
  const [recurrenceCount, setRecurrenceCount] = useState(4);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [monthDays, setMonthDays] = useState<number[]>([]);
  const [schemeNumber, setSchemeNumber] = useState(1);
  const [reminderOffsets, setReminderOffsets] = useState<ReminderOffset[]>([
    1440,
    60,
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const calendarBlockRef = useRef<HTMLDivElement>(null);
  const recurrenceBlockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    resetForm();
  }, [open, initialDate]);

  const selectedCals = writable.filter((c) => selected.includes(c.id));
  const selectedTypes = new Set(selectedCals.map((c) => c.type));
  const mixed =
    [...selectedTypes].some((t) => MEETING_TYPES.includes(t)) &&
    [...selectedTypes].some((t) => t === "WORK" || t === "PERSONAL" || t === "COUPLE");

  const holidayNote = holidayWarningForDates(dates);

  function resetForm() {
    setSelected(defaultChecked());
    setTitle("");
    setLocation("");
    setMultiDate(false);
    setDates([initialDate]);
    const parsed = parseDateKey(initialDate);
    setMiniYear(parsed.year);
    setMiniMonth(parsed.month);
    setStartH("19:00");
    setEndH("21:00");
    setAllDay(false);
    setDateTimes({});
    setHasPoll(false);
    setCapacity(8);
    setWaitlist(true);
    setGuest(true);
    setWorkType("");
    setBusy(false);
    setKyeDay(false);
    setShowDday(false);
    setLunarRecur(false);
    setSolarRecurrence("NONE");
    setRecurrenceCount(4);
    setWeekdays([]);
    setMonthDays([]);
    setSchemeNumber(1);
    setReminderOffsets([1440, 60]);
    setError(null);
  }

  function toggleCal(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleDate(key: string) {
    if (solarRecurrence === "FIVE" || solarRecurrence === "TEN") return;
    if (!multiDate) {
      setDates([key]);
      return;
    }
    setDates((prev) =>
      prev.includes(key) ? prev.filter((d) => d !== key) : [...prev, key].sort(),
    );
  }

  function selectSolarRecurrence(value: SolarFrequency) {
    setSolarRecurrence(value);
    if (value !== "NONE") setLunarRecur(false);
    if (value === "WEEKLY") {
      setWeekdays(
        [...new Set(dates.map((key) => weekdayIndex(key)))].sort((a, b) => a - b),
      );
    }
    if (value === "MONTHLY") {
      setMonthDays(
        [...new Set(dates.map((key) => parseDateKey(key).day))].sort((a, b) => a - b),
      );
    }
    if (value === "FIVE" || value === "TEN") {
      setSchemeNumber((current) => clampDaySchemeNumber(value, current));
    }
  }

  function showMonth(year: number, month: number) {
    setMiniYear(year);
    setMiniMonth(month);
  }

  function jumpToDateKey(key: string) {
    if (!PICKER_DATE_RE.test(key)) return;
    const parsed = parseDateKey(key);
    showMonth(parsed.year, parsed.month);
    if (solarRecurrence === "FIVE" || solarRecurrence === "TEN") return;
    if (!multiDate) {
      setDates([key]);
      return;
    }
    setDates((prev) => (prev.includes(key) ? prev : [...prev, key].sort()));
  }

  function showOrJump(year: number, month: number) {
    if (multiDate || solarRecurrence === "FIVE" || solarRecurrence === "TEN") {
      showMonth(year, month);
      return;
    }
    const day = dates[0] ? parseDateKey(dates[0]).day : 1;
    jumpToDateKey(toDateKey(year, month, Math.min(day, daysInMonth(year, month))));
  }

  function shiftMonth(delta: number) {
    const next = shiftPickerMonth(miniYear, miniMonth, delta);
    showOrJump(next.year, next.month);
  }

  useEffect(() => {
    if (solarRecurrence !== "FIVE" && solarRecurrence !== "TEN") return;
    setMultiDate(true);
    setDates(datesForDayScheme(miniYear, miniMonth, solarRecurrence, schemeNumber));
    setMonthDays(daysForDaySchemeNumber(solarRecurrence, schemeNumber));
  }, [solarRecurrence, schemeNumber, miniYear, miniMonth]);

  const lunarExpanded = useMemo(() => {
    if (!lunarRecur || dates.length === 0) return [] as string[];
    const lunar = getLunar(dates[0]);
    if (!lunar) return [];
    return expandLunarRecurrence({
      fromDateKey: dates[0],
      lunarMonth: lunar.month,
      lunarDay: lunar.day,
      yearly: lunarYearly,
      includeLeap,
    });
  }, [lunarRecur, dates, lunarYearly, includeLeap]);

  const solarExpanded = useMemo(
    () =>
      expandSolarRecurrence(dates, solarRecurrence, recurrenceCount, {
        weekdays,
        monthDays,
        daySchemeNumber: schemeNumber,
      }),
    [dates, solarRecurrence, recurrenceCount, weekdays, monthDays, schemeNumber],
  );
  const effectiveDates =
    lunarRecur && lunarExpanded.length ? lunarExpanded : solarExpanded;

  async function submit() {
    setError(null);
    if (selectedCals.length === 0) {
      setError("등록할 캘린더 칩을 눌러 주세요. 5부제 날짜만 고르면 어디에 넣을지 모릅니다.");
      calendarBlockRef.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (effectiveDates.length === 0) {
      setError("날짜를 1개 이상 선택해 주세요");
      return;
    }
    if (!title.trim()) {
      setError("제목을 입력해 주세요");
      return;
    }
    setSaving(true);
    const type_overrides: Record<string, Record<string, unknown>> = {};
    for (const cal of selectedCals) {
      if (cal.type === "WORK") {
        type_overrides[cal.id] = {
          work_type: workType || null,
          visibility: busy ? "BUSY" : "PUBLIC",
          has_poll: false,
        };
      } else if (NO_POLL_TYPES.includes(cal.type)) {
        type_overrides[cal.id] = {
          has_poll: false,
        };
      } else {
        type_overrides[cal.id] = {
          has_poll: hasPoll,
          capacity_limit: hasPoll ? capacity : null,
          allow_waitlist: hasPoll && waitlist,
          allow_guest: hasPoll && guest,
          is_kye_day: cal.type === "KYE" && kyeDay,
          show_dday: showDday,
        };
      }
    }
    const occurrences = effectiveDates.map((d) => {
      const custom = dateTimes[d];
      const start = custom?.start ?? startH;
      const end = custom?.end ?? endH;
      const [sh, sm] = start.split(":").map(Number);
      const [eh, em] = end.split(":").map(Number);
      return {
        start_time: isoOnDate(d, allDay ? 9 : sh, allDay ? 0 : sm),
        end_time: isoOnDate(d, allDay ? 18 : eh, allDay ? 0 : em),
      };
    });
    const res = await fetch("/api/v1/events/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        calendar_ids: selected,
        common_payload: {
          title: title.trim(),
          is_all_day: allDay,
          has_poll: hasPoll,
          visibility: busy ? "BUSY" : "PUBLIC",
          work_type: workType || null,
          location: location || undefined,
          show_dday: showDday,
          reminder_offsets: reminderOffsets,
          recurrence_note: lunarRecur
            ? `음력 ${lunarYearly ? "매년" : "매월"}${includeLeap ? " · 윤달 포함" : ""}`
            : formatSolarRecurrenceNote(solarRecurrence, recurrenceCount, {
                weekdays,
                monthDays,
                daySchemeNumber: schemeNumber,
              }),
        },
        type_overrides,
        occurrences,
      }),
    });
    const json = (await res.json()) as BulkCreateResponse;
    setSaving(false);
    if (!json.success && json.created_count === 0) {
      setError(json.partial_failures[0]?.reason ?? "등록에 실패했습니다");
      return;
    }
    const refresh = await fetch("/api/v1/bootstrap").then((r) => r.json());
    onCreated(refresh, json);
    const failText = json.partial_failures
      .map((f) => {
        const cal = state.calendars.find((c) => c.id === f.calendar_id);
        return `${cal?.name ?? f.calendar_id}는 ${f.reason}`;
      })
      .join(" · ");
    if (json.partial_failures.length) {
      toast.warning(
        `${json.events.map((e) => state.calendars.find((c) => c.id === e.calendar_id)?.name).filter(Boolean).join(" · ")} 캘린더는 등록됨 · ${failText}`,
      );
    } else {
      toast.success(`총 ${json.created_count}개의 일정이 캘린더에 성공적으로 등록되었습니다.`);
    }
    onOpenChange(false);
    resetForm();
  }

  const grid = monthGrid(miniYear, miniMonth);

  return (
    <AppPopup
      open={open}
      labelledBy="event-create-title"
      onClose={() => onOpenChange(false)}
      size="form"
    >
        <div className="shrink-0 border-b px-3 py-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 id="event-create-title" className="text-sm font-semibold">
                일정 등록
              </h2>
              <p className="text-[11px] text-muted-foreground">
                여러 캘린더·날짜를 한 번에 넣을 수 있습니다.
              </p>
            </div>
            <button
              type="button"
              aria-label="닫기"
              onClick={() => onOpenChange(false)}
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-lg leading-none text-muted-foreground hover:bg-muted"
            >
              ×
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <div className="space-y-2">
          <div
            ref={calendarBlockRef}
            className={cn(
              "rounded-lg p-0",
              error?.includes("캘린더") && "rounded-lg ring-2 ring-red-400 ring-offset-2",
            )}
          >
            <Label className="mb-1 block text-xs">캘린더</Label>
            <p className="mb-1 text-[11px] text-muted-foreground">칩을 눌러 넣을 캘린더를 고릅니다.</p>
            <CalendarChipList
              calendars={listedCalendars.map((calendar) => ({
                calendar,
                enabled: canCreateCalendarEvents(calendar),
                hint:
                  calendar.isIcal || calendar.type === "ICAL"
                    ? "구독"
                    : calendar.role === "VIEWER"
                      ? "보기"
                      : undefined,
              }))}
              selected={selected}
              onToggle={toggleCal}
              extra={
                <button
                  type="button"
                  disabled
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed px-2.5 text-xs text-muted-foreground"
                >
                  ⭐ 전체 요약 (조회 전용)
                </button>
              }
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              선택됨:{" "}
              {selectedCals.length
                ? `${selectedCals.map((c) => c.name).join(" · ")} (${selectedCals.length})`
                : "없음"}
            </p>
          </div>

          {mixed ? (
            <p className="rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
              투표는 동호회·소모임·계모임에만, 업무 태그는 업무 캘린더에만 적용됩니다.
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="title" className="text-xs">제목</Label>
              <Input
                id="title"
                className="mt-0.5 h-8"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="팀 회식"
              />
            </div>
            <div>
              <Label htmlFor="loc" className="text-xs">장소</Label>
              <Input
                id="loc"
                className="mt-0.5 h-8"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="합정 보드카페"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="flex items-center gap-1.5">
              <Switch checked={allDay} onCheckedChange={(v) => setAllDay(Boolean(v))} id="allday" />
              <Label htmlFor="allday" className="text-xs">종일</Label>
            </div>
            <div className="flex items-center gap-1.5">
              <Switch
                checked={multiDate}
                onCheckedChange={(v) => setMultiDate(Boolean(v))}
                id="multi"
              />
              <Label htmlFor="multi" className="text-xs">여러 날짜</Label>
            </div>
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-blue-950">반복</p>
                <p className="text-[11px] text-blue-800">반복 주기를 바로 선택하세요.</p>
              </div>
              <button
                type="button"
                className="shrink-0 text-[11px] font-medium text-blue-700 underline underline-offset-2"
                onClick={() =>
                  recurrenceBlockRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  })
                }
              >
                세부 설정
              </button>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {(
                [
                  ["NONE", "없음"],
                  ["WEEKLY", "매주"],
                  ["MONTHLY", "매월"],
                  ["YEARLY", "매년"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  type="button"
                  size="xs"
                  variant={solarRecurrence === value ? "default" : "outline"}
                  onClick={() => selectSolarRecurrence(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
            {solarRecurrence !== "NONE" ? (
              <p className="mt-1.5 text-[11px] text-blue-800">
                {formatSolarRecurrenceNote(solarRecurrence, recurrenceCount, {
                  weekdays,
                  monthDays,
                  daySchemeNumber: schemeNumber,
                })}{" "}
                · 총 {solarExpanded.length}건 생성 예정
              </p>
            ) : null}
          </div>

          {!allDay ? (
            <div className="flex gap-2">
              <div className="flex-1">
                <Label className="text-xs">시작</Label>
                <div className="mt-0.5">
                  <KoreanTimeSelect idPrefix="event-create-start" value={startH} onChange={setStartH} />
                </div>
              </div>
              <div className="flex-1">
                <Label className="text-xs">종료</Label>
                <div className="mt-0.5">
                  <KoreanTimeSelect idPrefix="event-create-end" value={endH} onChange={setEndH} />
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <MiniCalendarNav
              year={miniYear}
              month={miniMonth}
              jumpDate={dates[0] ?? ""}
              onYear={(year) => showOrJump(year, miniMonth)}
              onMonth={(month) => showOrJump(miniYear, month)}
              onShift={shiftMonth}
              onToday={() => jumpToDateKey(todayKey())}
              onJump={jumpToDateKey}
            />
            <div className="grid grid-cols-7 gap-px text-center text-[10px]">
              {WEEKDAYS.map((d, i) => (
                <div
                  key={d}
                  className={cn("font-medium", i === 0 && "text-[#FF4D4F]", i === 6 && "text-[#1890FF]")}
                >
                  {d}
                </div>
              ))}
              {grid.map((cell) => {
                const on = dates.includes(cell.dateKey);
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => toggleDate(cell.dateKey)}
                    className={cn(
                      "h-6 rounded text-[11px]",
                      !cell.inMonth && "opacity-30",
                      on ? "bg-blue-600 text-white" : "hover:bg-muted",
                    )}
                  >
                    {Number(cell.dateKey.slice(8))}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {dates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-px text-[11px] text-blue-800"
                >
                  {chipDateLabel(d)}
                  {solarRecurrence === "FIVE" || solarRecurrence === "TEN" ? null : (
                    <button type="button" onClick={() => setDates(dates.filter((x) => x !== d))}>
                      ✕
                    </button>
                  )}
                </span>
              ))}
            </div>
            {multiDate && dates.length > 0 ? (
              <div className="mt-1.5 space-y-1">
                {dates.map((d) => (
                  <div key={d} className="flex items-center gap-2 text-[11px]">
                    <span className="w-[9.5rem] shrink-0">{chipDateLabel(d)}</span>
                    <KoreanTimeSelect
                      compact
                      idPrefix={`event-create-${d}-start`}
                      value={dateTimes[d]?.start ?? startH}
                      onChange={(start) =>
                        setDateTimes((p) => ({
                          ...p,
                          [d]: { start, end: p[d]?.end ?? endH },
                        }))
                      }
                    />
                    <KoreanTimeSelect
                      compact
                      idPrefix={`event-create-${d}-end`}
                      value={dateTimes[d]?.end ?? endH}
                      onChange={(end) =>
                        setDateTimes((p) => ({
                          ...p,
                          [d]: { start: p[d]?.start ?? startH, end },
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {holidayNote ? (
            <p className="rounded-md bg-red-50 px-2 py-1 text-[11px] text-red-700">{holidayNote}</p>
          ) : null}
            </div>

            <div className="space-y-2">
          <NativeToggle
            checked={showDday}
            onChange={setShowDday}
            label="디데이"
          />
          <p className="-mt-1 text-[11px] text-muted-foreground">
            켠 일정만 오른쪽 오늘 기준 목록에 나갑니다. 지난 날짜는 D+로 보입니다.
          </p>

          <div className="space-y-1.5 rounded-lg border border-[#1677FF]/30 bg-blue-50/40 p-2">
            <NativeToggle
              checked={hasPoll}
              onChange={setHasPoll}
              label="참석 여부 투표 받기"
            />
            <p className="text-[11px] text-muted-foreground">
              동호회·소모임·계모임에만 저장됩니다.
            </p>
            {hasPoll ? (
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <Label className="text-xs">정원</Label>
                    <Input
                      type="number"
                      min={1}
                      className="mt-0.5 h-8"
                      value={capacity}
                      onChange={(e) => setCapacity(Number(e.target.value))}
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2">
                    <NativeToggle
                      checked={waitlist}
                      onChange={setWaitlist}
                      label="초과는 대기"
                    />
                    <NativeToggle
                      checked={guest}
                      onChange={setGuest}
                      label="+1명 동반"
                    />
                  </div>
                </div>
                {effectiveDates.length > 1 ? (
                  <p className="text-xs text-blue-700">
                    반복 일정 {effectiveDates.length}건마다 독립된 참석 투표를 생성합니다.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5 rounded-lg border p-2">
            <p className="text-xs font-medium">업무 태그 <span className="font-normal text-muted-foreground">업무 캘린더만</span></p>
            <div className="flex flex-wrap gap-1">
              {(Object.keys(WORK_TYPE_LABEL) as WorkType[]).map((w) => (
                <Button
                  key={w}
                  type="button"
                  size="xs"
                  variant={workType === w ? "default" : "outline"}
                  onClick={() => setWorkType(workType === w ? "" : w)}
                >
                  {WORK_TYPE_LABEL[w]}
                </Button>
              ))}
            </div>
            <NativeToggle
              checked={busy}
              onChange={setBusy}
              label="비공개(바쁨만)"
            />
          </div>

          <div className="space-y-1 rounded-lg border p-2">
            <NativeToggle
              checked={kyeDay}
              onChange={setKyeDay}
              label="곗날 하이라이트"
            />
            <p className="text-[11px] text-muted-foreground">계모임만 단독 선택했을 때 적용됩니다.</p>
          </div>

          <div className="rounded-lg border p-2">
            <p className="text-xs font-medium">사전 알림</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {REMINDER_OPTIONS.map((option) => {
                const checked = reminderOffsets.includes(option.value);
                return (
                  <label
                    key={option.value}
                    className={cn(
                      "flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-1 text-xs transition",
                      checked
                        ? "border-blue-500 bg-blue-50 text-blue-800"
                        : "border-zinc-200 text-muted-foreground",
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(value) =>
                        setReminderOffsets((current) =>
                          value
                            ? [...current, option.value]
                            : current.filter((offset) => offset !== option.value),
                        )
                      }
                    />
                    {option.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div ref={recurrenceBlockRef} className="scroll-mt-2 rounded-lg border p-2">
            <p className="text-xs font-medium">양력 반복</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["NONE", "반복 안 함"],
                  ["WEEKLY", "매주"],
                  ["MONTHLY", "매월"],
                  ["YEARLY", "매년"],
                  ["FIVE", "5부제"],
                  ["TEN", "10부제"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  type="button"
                  size="xs"
                  variant={solarRecurrence === value ? "default" : "outline"}
                  onClick={() => selectSolarRecurrence(value)}
                >
                  {label}
                </Button>
              ))}
              {solarRecurrence !== "NONE" ? (
                <label className="ml-auto flex items-center gap-2 text-xs">
                  반복 횟수
                  <Input
                    type="number"
                    min={2}
                    max={24}
                    className="h-7 w-16"
                    value={recurrenceCount}
                    onChange={(event) =>
                      setRecurrenceCount(
                        Math.min(24, Math.max(2, Number(event.target.value))),
                      )
                    }
                  />
                </label>
              ) : null}
            </div>
            {solarRecurrence === "WEEKLY" ? (
              <div className="mt-3">
                <p className="text-xs font-medium">요일</p>
                <div className="mt-1.5 grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((label, day) => {
                    const checked = weekdays.includes(day);
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={checked}
                        onClick={() =>
                          setWeekdays((current) => {
                            const base =
                              current.length > 0
                                ? current
                                : [...new Set(dates.map((key) => weekdayIndex(key)))];
                            if (base.includes(day)) {
                              const next = base.filter((item) => item !== day);
                              return next.length > 0 ? next : base;
                            }
                            return [...base, day].sort((a, b) => a - b);
                          })
                        }
                        className={cn(
                          "h-8 rounded-md border text-xs font-semibold",
                          checked
                            ? "border-blue-500 bg-blue-50 text-blue-800"
                            : "border-zinc-200 bg-white text-muted-foreground",
                          day === 0 && !checked && "text-[#FF4D4F]",
                          day === 6 && !checked && "text-[#1890FF]",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  고른 요일마다 반복합니다. 요일은 하나 이상 남겨 주세요.
                </p>
              </div>
            ) : null}
            {solarRecurrence === "MONTHLY" ? (
              <div className="mt-3">
                <p className="text-xs font-medium">일자</p>
                <div className="mt-1.5 grid grid-cols-7 gap-1">
                  {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => {
                    const checked = monthDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={checked}
                        onClick={() =>
                          setMonthDays((current) => {
                            const base =
                              current.length > 0
                                ? current
                                : [...new Set(dates.map((key) => parseDateKey(key).day))];
                            if (base.includes(day)) {
                              const next = base.filter((item) => item !== day);
                              return next.length > 0 ? next : base;
                            }
                            return [...base, day].sort((a, b) => a - b);
                          })
                        }
                        className={cn(
                          "h-8 rounded-md border text-xs font-semibold",
                          checked
                            ? "border-blue-500 bg-blue-50 text-blue-800"
                            : "border-zinc-200 bg-white text-muted-foreground",
                        )}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  매월 같은 날에 반복합니다. 31일처럼 없는 날은 그달 말일에 넣습니다.
                </p>
              </div>
            ) : null}
            {solarRecurrence === "FIVE" || solarRecurrence === "TEN" ? (
              <DaySchemeNumberPicker
                scheme={solarRecurrence}
                value={schemeNumber}
                onChange={setSchemeNumber}
              />
            ) : null}
            {solarRecurrence === "YEARLY" ? (
              <p className="mt-3 text-xs text-muted-foreground">
                선택한 날짜와 같은 월·일에 매년 반복합니다
                {dates[0]
                  ? ` · 기준 ${parseDateKey(dates[0]).month}월 ${parseDateKey(dates[0]).day}일`
                  : ""}
                .
              </p>
            ) : null}
            <p className="mt-2 text-xs text-muted-foreground">
              생성 예정 {solarExpanded.length}건
              {hasPoll && solarExpanded.length > 1
                ? " · 각 반복 일정에 독립 참석 투표가 생성됩니다."
                : ""}
            </p>
          </div>

          <div className="rounded-lg border p-2">
            <div className="flex items-center gap-2">
              <Switch
                checked={lunarRecur}
                onCheckedChange={(value) => {
                  const checked = Boolean(value);
                  setLunarRecur(checked);
                  if (checked) setSolarRecurrence("NONE");
                }}
                id="lunar"
              />
              <Label htmlFor="lunar" className="text-xs">음력 반복</Label>
            </div>
            {lunarRecur ? (
              <div className="mt-2 flex flex-wrap gap-3 text-xs">
                <label className="flex items-center gap-1">
                  <input
                    type="radio"
                    checked={lunarYearly}
                    onChange={() => setLunarYearly(true)}
                  />
                  매년 음력
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="radio"
                    checked={!lunarYearly}
                    onChange={() => setLunarYearly(false)}
                  />
                  매월 음력
                </label>
                <label className="flex items-center gap-1">
                  <Checkbox checked={includeLeap} onCheckedChange={(v) => setIncludeLeap(Boolean(v))} />
                  윤달 포함
                </label>
                <p className="w-full text-muted-foreground">
                  양력 인스턴스 {lunarExpanded.length}건
                  {dates[0] ? ` · 기준 ${getLunar(dates[0])?.label}` : ""}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                음력 생일·기일·곗날처럼 음력 날짜를 기준으로 반복합니다.
              </p>
            )}
          </div>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}
            </div>
          </div>
        </div>

        <AppPopupFooter>
          <div className="flex gap-1.5">
            <Button type="button" variant="outline" className="h-9 flex-1" onClick={() => onOpenChange(false)}>
              취소
            </Button>
            <Button
              type="button"
              className="h-9 min-w-0 flex-1 bg-[#1677FF] text-white hover:bg-[#1677FF]/90"
              disabled={saving}
              onClick={() => void submit()}
            >
              {ctaLabel(effectiveDates.length, selected.length)}
            </Button>
          </div>
        </AppPopupFooter>
    </AppPopup>
  );
}

function MiniCalendarNav({
  year,
  month,
  jumpDate,
  onYear,
  onMonth,
  onShift,
  onToday,
  onJump,
}: {
  year: number;
  month: number;
  jumpDate: string;
  onYear: (year: number) => void;
  onMonth: (month: number) => void;
  onShift: (delta: number) => void;
  onToday: () => void;
  onJump: (key: string) => void;
}) {
  const maxDay = daysInMonth(year, month);
  const jump = PICKER_DATE_RE.test(jumpDate) ? parseDateKey(jumpDate) : null;
  const selectedDay =
    jump && jump.year === year && jump.month === month ? Math.min(jump.day, maxDay) : "";

  return (
    <div className="mb-1 flex flex-wrap items-center gap-1">
      <select
        id="event-year"
        aria-label="연"
        className={cn(DATE_SELECT_CLASS, "min-w-[5.5rem]")}
        value={year}
        onChange={(event) => onYear(Number(event.target.value))}
      >
        {dateSelectYears(year).map((item) => (
          <option key={item} value={item}>
            {item}년
          </option>
        ))}
      </select>
      <select
        id="event-month"
        aria-label="월"
        className={cn(DATE_SELECT_CLASS, "min-w-[4.25rem]")}
        value={month}
        onChange={(event) => onMonth(Number(event.target.value))}
      >
        {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => (
          <option key={item} value={item}>
            {item}월
          </option>
        ))}
      </select>
      <select
        id="event-day"
        aria-label="일"
        className={cn(DATE_SELECT_CLASS, "min-w-[4.25rem]")}
        value={selectedDay === "" ? "" : String(selectedDay)}
        onChange={(event) => {
          const day = Number(event.target.value);
          if (!day) return;
          onJump(toDateKey(year, month, day));
        }}
      >
        <option value="">일</option>
        {Array.from({ length: maxDay }, (_, index) => index + 1).map((item) => (
          <option key={item} value={item}>
            {item}일
          </option>
        ))}
      </select>
      <Button type="button" size="xs" variant="outline" onClick={onToday}>
        오늘
      </Button>
      <div className="ml-auto flex gap-1">
        <Button type="button" size="xs" variant="outline" onClick={() => onShift(-1)}>
          이전
        </Button>
        <Button type="button" size="xs" variant="outline" onClick={() => onShift(1)}>
          다음
        </Button>
      </div>
    </div>
  );
}

function DaySchemeNumberPicker({
  scheme,
  value,
  onChange,
}: {
  scheme: DayScheme;
  value: number;
  onChange: (value: number) => void;
}) {
  const max = daySchemeNumberMax(scheme);
  const days = formatDaySchemeDays(scheme, value);
  return (
    <div className="mt-3 space-y-2">
      <label className="flex items-center gap-2 text-xs font-medium">
        숫자
        <Input
          type="number"
          min={1}
          max={max}
          autoFocus
          className="h-8 w-16"
          value={value}
          onChange={(event) => onChange(clampDaySchemeNumber(scheme, Number(event.target.value)))}
        />
        <span className="font-normal text-muted-foreground">
          {scheme === "FIVE" ? "1–5" : "1–10"}
        </span>
      </label>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: max }, (_, index) => index + 1).map((number) => (
          <button
            key={number}
            type="button"
            aria-pressed={value === number}
            onClick={() => onChange(number)}
            className={cn(
              "h-8 min-w-8 rounded-md border px-2 text-xs font-semibold",
              value === number
                ? "border-blue-500 bg-blue-50 text-blue-800"
                : "border-zinc-200 bg-white text-muted-foreground",
            )}
          >
            {number}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {DAY_SCHEME_LABEL[scheme]} {value}번은 매월 {days}에 넣습니다. 없는 날은 그달 말일에 넣습니다.
        {scheme === "FIVE"
          ? " 예: 1 → 1·6일, 2 → 2·7일, 3 → 3·8일."
          : " 예: 1 → 1·11·21일, 2 → 2·12·22일."}
      </p>
    </div>
  );
}

function NativeToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "flex h-8 w-full touch-manipulation items-center justify-between rounded-md border px-2 text-left text-xs font-semibold",
        checked
          ? "border-blue-400 bg-blue-50 text-blue-800"
          : "border-input bg-white text-muted-foreground",
      )}
    >
      <span>{label}</span>
      <span>{checked ? "켜짐" : "꺼짐"}</span>
    </button>
  );
}

export { ALL_ID };
