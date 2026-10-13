"use client";

import { useEffect, useState } from "react";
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
import { canRenameCalendar, type AppState, type Calendar } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RenameCalendarButton({
  calendar,
  onRenamed,
  className,
}: {
  calendar: Calendar;
  onRenamed: (state: AppState) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!canRenameCalendar(calendar)) return null;
  return (
    <>
      <button
        type="button"
        className={cn(
          "shrink-0 rounded-md px-1.5 py-1 text-[11px] font-medium text-[#1677FF] hover:bg-blue-50",
          className,
        )}
        aria-label={`${calendar.name} 이름 수정`}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        수정
      </button>
      <RenameCalendarDialog
        calendar={calendar}
        open={open}
        onOpenChange={setOpen}
        onRenamed={onRenamed}
      />
    </>
  );
}

export function RenameCalendarDialog({
  calendar,
  open,
  onOpenChange,
  onRenamed,
}: {
  calendar: Calendar;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRenamed: (state: AppState) => void;
}) {
  const [name, setName] = useState(calendar.name);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setName(calendar.name);
  }, [open, calendar.name]);

  async function save() {
    const next = name.trim();
    if (!next) {
      toast.error("캘린더 이름을 입력해 주세요.");
      return;
    }
    if (next === calendar.name) {
      onOpenChange(false);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/calendars/${calendar.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: next }),
      });
      const result = (await response.json()) as { error?: string; state?: AppState };
      if (!response.ok || result.error || !result.state) {
        toast.error(result.error ?? "캘린더 이름을 바꾸지 못했습니다.");
        return;
      }
      onRenamed(result.state);
      toast.success("캘린더 이름을 바꿨습니다.");
      onOpenChange(false);
    } catch {
      toast.error("네트워크 오류로 이름을 바꾸지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>캘린더 이름 수정</DialogTitle>
          <DialogDescription>목록에 보이는 캘린더 이름을 바꿉니다.</DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor={`rename-calendar-${calendar.id}`}>캘린더 이름</Label>
          <Input
            id={`rename-calendar-${calendar.id}`}
            className="mt-1"
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void save();
              }
            }}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button type="button" disabled={saving} onClick={() => void save()}>
            {saving ? "저장 중..." : "저장"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
