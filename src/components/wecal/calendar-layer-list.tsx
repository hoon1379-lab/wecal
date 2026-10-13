"use client";

import { useRef, useState, type DragEvent } from "react";
import { RenameCalendarButton } from "@/components/wecal/rename-calendar-dialog";
import type { AppState, Calendar } from "@/lib/types";
import { TYPE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CalendarLayerList({
  calendars,
  visibleIds,
  activeId,
  variant = "nav",
  onOpen,
  onToggle,
  onReorder,
  onRenamed,
}: {
  calendars: Calendar[];
  visibleIds: Set<string>;
  activeId?: string;
  variant?: "nav" | "chips";
  onOpen?: (id: string) => void;
  onToggle: (id: string, visible: boolean) => void;
  onReorder: (fromId: string, toId: string) => void;
  onRenamed?: (state: AppState) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);

  function startDrag(id: string, event: DragEvent) {
    dragIdRef.current = id;
    setDraggingId(id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/calendar-id", id);
    event.dataTransfer.setData("text/plain", id);
  }

  function over(id: string, event: DragEvent) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (overId !== id) setOverId(id);
  }

  function dropOn(id: string, event: DragEvent) {
    event.preventDefault();
    const fromId =
      event.dataTransfer.getData("text/calendar-id") ||
      event.dataTransfer.getData("text/plain") ||
      dragIdRef.current ||
      draggingId;
    if (fromId) onReorder(fromId, id);
    dragIdRef.current = null;
    setDraggingId(null);
    setOverId(null);
  }

  function endDrag() {
    dragIdRef.current = null;
    setDraggingId(null);
    setOverId(null);
  }

  if (variant === "chips") {
    return (
      <div className="flex flex-wrap gap-1.5">
        {calendars.map((calendar) => {
          const visible = visibleIds.has(calendar.id);
          return (
            <div
              key={calendar.id}
              onDragOver={(event) => over(calendar.id, event)}
              onDrop={(event) => dropOn(calendar.id, event)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-2 text-xs font-medium",
                visible
                  ? "border-[#1677FF] bg-blue-50 text-blue-900"
                  : "border-zinc-200 bg-white text-muted-foreground",
                draggingId === calendar.id && "opacity-50",
                overId === calendar.id && draggingId !== calendar.id && "ring-2 ring-[#1677FF]/40",
              )}
            >
              <button
                type="button"
                draggable
                aria-label={`${calendar.name} 순서 변경`}
                className="cursor-grab text-zinc-400 active:cursor-grabbing"
                onDragStart={(event) => startDrag(calendar.id, event)}
                onDragEnd={endDrag}
              >
                ::
              </button>
              <input
                type="checkbox"
                checked={visible}
                aria-label={`${calendar.name} 전체 요약에 표시`}
                className="size-3.5 accent-[#1677FF]"
                onClick={(event) => event.stopPropagation()}
                onChange={(event) => onToggle(calendar.id, event.target.checked)}
              />
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: calendar.color }}
              />
              <button
                type="button"
                className="max-w-28 truncate"
                onClick={() => onOpen?.(calendar.id)}
              >
                {calendar.name}
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {calendars.map((calendar) => {
        const visible = visibleIds.has(calendar.id);
        const active = activeId === calendar.id;
        return (
          <div
            key={calendar.id}
            onDragOver={(event) => over(calendar.id, event)}
            onDrop={(event) => dropOn(calendar.id, event)}
            className={cn(
              "flex items-center gap-1 rounded-lg px-1 py-0.5",
              active ? "bg-zinc-900 text-white" : "hover:bg-zinc-100",
              draggingId === calendar.id && "opacity-50",
              overId === calendar.id && draggingId !== calendar.id && "ring-2 ring-[#1677FF]/30",
            )}
          >
            <button
              type="button"
              draggable
              aria-label={`${calendar.name} 순서 변경`}
              className={cn(
                "cursor-grab select-none px-1 text-[10px] leading-none active:cursor-grabbing",
                active ? "text-white/60" : "text-zinc-400",
              )}
              onDragStart={(event) => startDrag(calendar.id, event)}
              onDragEnd={endDrag}
            >
              ::
            </button>
            <input
              type="checkbox"
              checked={visible}
              aria-label={`${calendar.name} 전체 요약에 표시`}
              className="size-3.5 shrink-0 accent-[#1677FF]"
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => onToggle(calendar.id, event.target.checked)}
            />
            <button
              type="button"
              onClick={() => onOpen?.(calendar.id)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-sm"
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: calendar.color }}
              />
              <span className="truncate">{calendar.name}</span>
              <span className={cn("ml-auto text-[10px]", active ? "opacity-70" : "text-muted-foreground")}>
                {TYPE_LABEL[calendar.type]}
              </span>
            </button>
            {onRenamed ? <RenameCalendarButton calendar={calendar} onRenamed={onRenamed} /> : null}
          </div>
        );
      })}
    </div>
  );
}
