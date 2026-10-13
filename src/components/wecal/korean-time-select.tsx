"use client";

import { DATE_SELECT_CLASS } from "@/components/wecal/korean-date-select";
import { cn } from "@/lib/utils";

function parseHm(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return { hour: 19, minute: 0 };
  return {
    hour: Math.min(23, Math.max(0, Number(match[1]))),
    minute: Math.min(59, Math.max(0, Number(match[2]))),
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function KoreanTimeSelect({
  value,
  onChange,
  idPrefix,
  compact = false,
}: {
  value: string;
  onChange: (next: string) => void;
  idPrefix: string;
  compact?: boolean;
}) {
  const parsed = parseHm(value);

  function emit(hour: number, minute: number) {
    onChange(`${pad(hour)}:${pad(minute)}`);
  }

  return (
    <div className="flex items-center gap-1">
      <select
        id={`${idPrefix}-hour`}
        aria-label="시"
        className={cn(DATE_SELECT_CLASS, compact ? "min-w-[4.25rem]" : "min-w-[4.75rem]")}
        value={parsed.hour}
        onChange={(event) => emit(Number(event.target.value), parsed.minute)}
      >
        {Array.from({ length: 24 }, (_, hour) => (
          <option key={hour} value={hour}>
            {hour}시
          </option>
        ))}
      </select>
      <select
        id={`${idPrefix}-minute`}
        aria-label="분"
        className={cn(DATE_SELECT_CLASS, compact ? "min-w-[4.25rem]" : "min-w-[4.75rem]")}
        value={parsed.minute}
        onChange={(event) => emit(parsed.hour, Number(event.target.value))}
      >
        {Array.from({ length: 60 }, (_, minute) => (
          <option key={minute} value={minute}>
            {pad(minute)}분
          </option>
        ))}
      </select>
    </div>
  );
}
