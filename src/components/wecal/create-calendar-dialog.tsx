"use client";

import { useState } from "react";
import { CalendarPlus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  AppState,
  CreateCalendarInput,
  CalendarType,
} from "@/lib/types";
import { TYPE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

const calendarTypes: Array<Exclude<CalendarType, "ICAL">> = [
  "PERSONAL",
  "COUPLE",
  "CLUB",
  "KYE",
  "SMALL",
  "WORK",
];

const typeColors: Record<Exclude<CalendarType, "ICAL">, string> = {
  PERSONAL: "#0891b2",
  COUPLE: "#db2777",
  CLUB: "#ca8a04",
  KYE: "#16a34a",
  SMALL: "#ea580c",
  WORK: "#7c3aed",
};

const typeHints: Record<Exclude<CalendarType, "ICAL">, string> = {
  PERSONAL: "개인 일정. 멤버면 누구나 등록할 수 있고, 참석 투표는 넣지 않습니다.",
  COUPLE: "두 명이 함께 보는 일정. 둘 다 등록할 수 있습니다.",
  CLUB: "정기 모임과 참석 투표를 운영합니다.",
  KYE: "곗날과 회비를 같이 관리합니다.",
  SMALL: "최대 4명까지 일정을 겹쳐 봅니다.",
  WORK: "외근·연차 태그와 바쁨 표시를 씁니다. 멤버면 누구나 일정을 등록합니다.",
};

const colorOptions = [
  "#16a34a",
  "#ca8a04",
  "#ea580c",
  "#7c3aed",
  "#2563eb",
  "#db2777",
  "#0891b2",
  "#475569",
];

export function CreateCalendarDialog({
  compact = false,
  onCreated,
}: {
  compact?: boolean;
  onCreated: (state: AppState, calendarId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] =
    useState<Exclude<CalendarType, "ICAL">>("CLUB");
  const [color, setColor] = useState(typeColors.CLUB);
  const [saving, setSaving] = useState(false);

  function reset() {
    setName("");
    setType("CLUB");
    setColor(typeColors.CLUB);
  }

  async function createCalendar() {
    if (!name.trim()) {
      toast.error("캘린더 이름을 입력해 주세요.");
      return;
    }
    setSaving(true);
    try {
      const payload: CreateCalendarInput = {
        name: name.trim(),
        type,
        color,
      };
      const response = await fetch("/api/v1/calendars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "캘린더 생성에 실패했습니다.");
        return;
      }
      onCreated(result.state, result.calendar.id);
      toast.success(`${result.calendar.name} 캘린더를 만들었습니다.`);
      setOpen(false);
      reset();
    } catch {
      toast.error("네트워크 오류로 캘린더를 만들지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant={compact ? "outline" : "ghost"}
        size={compact ? "icon-sm" : "sm"}
        onClick={() => setOpen(true)}
        className={cn(
          compact
            ? "size-7 shrink-0 rounded-md border-dashed border-blue-400 bg-blue-50 text-blue-700"
            : "mt-3 w-full justify-start gap-2 text-blue-700",
        )}
        aria-label="새 캘린더 추가"
      >
        {compact ? <Plus className="size-4" /> : <CalendarPlus className="size-4" />}
        {!compact ? "캘린더 추가" : null}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>새 캘린더 만들기</DialogTitle>
            <DialogDescription>
              카드와 일정 블록에 같은 색상이 적용됩니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="calendar-name">캘린더 이름</Label>
              <Input
                id="calendar-name"
                className="mt-1"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="예: 주말 등산 모임"
                maxLength={40}
              />
            </div>

            <div>
              <Label>캘린더 타입</Label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {calendarTypes.map((calendarType) => (
                  <button
                    key={calendarType}
                    type="button"
                    onClick={() => {
                      setType(calendarType);
                      setColor(typeColors[calendarType]);
                    }}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm",
                      type === calendarType
                        ? "border-blue-500 bg-blue-50 font-semibold text-blue-800"
                        : "hover:bg-zinc-50",
                    )}
                  >
                    {TYPE_LABEL[calendarType]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{typeHints[type]}</p>
            </div>

            <div>
              <Label>캘린더 색상</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {colorOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={`색상 ${option}`}
                    onClick={() => setColor(option)}
                    className={cn(
                      "size-8 rounded-full ring-offset-2",
                      color === option && "ring-2 ring-blue-500",
                    )}
                    style={{ background: option }}
                  />
                ))}
                <Input
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  className="size-8 cursor-pointer p-0.5"
                  aria-label="직접 색상 선택"
                />
              </div>
            </div>

            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">미리보기</p>
              <div
                className="mt-2 inline-flex rounded-md px-3 py-1.5 text-xs font-bold text-white"
                style={{ background: color }}
              >
                {name || "새 캘린더"}
              </div>
              <div
                className="mt-2 rounded px-2 py-1 text-[9px] leading-3 text-white"
                style={{ background: color }}
              >
                같은 색상의 일정 블록
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button onClick={createCalendar} disabled={saving}>
              {saving ? "만드는 중..." : "캘린더 만들기"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
