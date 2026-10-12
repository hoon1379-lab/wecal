"use client";

import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function PaidGate({
  calendarId,
  title,
  compact = false,
}: {
  calendarId?: string;
  title: string;
  compact?: boolean;
}) {
  const href = calendarId ? `/billing?calendar=${encodeURIComponent(calendarId)}` : "/billing";
  return (
    <div
      className={cn(
        "rounded-xl border border-[#c6dafc] bg-[#e8f0fe] text-[#174ea6]",
        compact ? "p-3" : "p-4",
      )}
    >
      <p className={cn("flex items-center gap-1.5 font-semibold", compact ? "text-xs" : "text-sm")}>
        <Lock className={compact ? "size-3.5" : "size-4"} />
        {title}
      </p>
      <p className={cn("mt-1 leading-5", compact ? "text-[11px]" : "text-xs")}>
        4~13명 소모임은 소모임 콕콕권(2,900원)부터 이 운영 도구가 열립니다. 무료는 일정·투표·회비만
        봅니다.
      </p>
      <Link
        href={href}
        className={cn(
          "mt-2 inline-flex items-center gap-1 font-medium text-[#1a73e8]",
          compact ? "text-xs" : "text-sm",
        )}
      >
        <Sparkles className="size-3.5" />
        이용권 보기
      </Link>
    </div>
  );
}
