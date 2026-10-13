"use client";

import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AppPopup({
  open,
  onClose,
  children,
  labelledBy,
  className,
  size = "compact",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
  className?: string;
  size?: "compact" | "wide" | "form";
}) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90]">
      <button
        type="button"
        aria-label="닫기"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cn(
          "absolute flex flex-col overflow-hidden bg-white shadow-2xl",
          "inset-x-0 bottom-0 max-h-[min(92dvh,44rem)] rounded-t-2xl",
          "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl",
          size === "form" &&
            "sm:w-[min(100%-1.5rem,54rem)] sm:max-h-[min(86vh,40rem)]",
          size === "wide" && "sm:w-[min(100%-1.5rem,36rem)] sm:max-h-[min(88vh,40rem)]",
          size === "compact" && "sm:w-[min(100%-1.5rem,24rem)] sm:max-h-[min(88vh,40rem)]",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function AppPopupFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "shrink-0 space-y-1.5 border-t bg-white px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        className,
      )}
    >
      {children}
    </div>
  );
}
