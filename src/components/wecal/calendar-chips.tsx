"use client";

import type { ReactNode } from "react";
import type { Calendar } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CalendarChip({
  calendar,
  checked,
  disabled,
  hint,
  onChange,
}: {
  calendar: Calendar;
  checked: boolean;
  disabled?: boolean;
  hint?: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      disabled={disabled}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!disabled) onChange();
      }}
      className={cn(
        "inline-flex h-8 touch-manipulation items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
        disabled
          ? "cursor-not-allowed border-zinc-200 bg-zinc-50 text-muted-foreground"
          : checked
            ? "border-[#1677FF] bg-blue-50 text-blue-900"
            : "border-zinc-200 bg-white text-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-3.5 items-center justify-center rounded-full border",
          checked ? "border-[#1677FF] bg-[#1677FF]" : "border-zinc-400 bg-white",
        )}
      >
        {checked ? <span className="size-1.5 rounded-full bg-white" /> : null}
      </span>
      {calendar.name}
      {hint ? <span className="text-[10px] text-muted-foreground">{hint}</span> : null}
    </button>
  );
}

export function CalendarChipList({
  calendars,
  selected,
  onToggle,
  extra,
}: {
  calendars: Array<{ calendar: Calendar; enabled: boolean; hint?: string }>;
  selected: string[];
  onToggle: (id: string) => void;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {calendars.map(({ calendar, enabled, hint }) => (
        <CalendarChip
          key={calendar.id}
          calendar={calendar}
          checked={enabled && selected.includes(calendar.id)}
          disabled={!enabled}
          hint={hint}
          onChange={() => onToggle(calendar.id)}
        />
      ))}
      {extra}
    </div>
  );
}
