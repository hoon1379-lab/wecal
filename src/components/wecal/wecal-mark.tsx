"use client";

import type { MouseEventHandler } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function WeCalIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("size-5 shrink-0", className)}
      aria-hidden
    >
      <rect width="32" height="32" rx="8" fill="#1677FF" />
      <rect x="7" y="9.2" width="18" height="16.2" rx="3.6" fill="#fff" />
      <rect x="11.1" y="6.4" width="2.6" height="6.2" rx="1.3" fill="#fff" />
      <rect x="18.3" y="6.4" width="2.6" height="6.2" rx="1.3" fill="#fff" />
      <circle cx="12.4" cy="9.5" r="1.15" fill="#1677FF" />
      <circle cx="19.6" cy="9.5" r="1.15" fill="#1677FF" />
      <circle cx="11.6" cy="15.1" r="1.15" fill="#1677FF" />
      <circle cx="16" cy="15.1" r="1.15" fill="#1677FF" />
      <circle cx="20.4" cy="15.1" r="1.15" fill="#1677FF" />
      <rect x="17.4" y="17.8" width="5.6" height="5.6" rx="1.4" fill="#1677FF" />
      <circle cx="20.2" cy="20.6" r="1.35" fill="#fff" />
    </svg>
  );
}

export function WeCalMark({
  className,
  iconClassName,
  wordmarkClassName,
  as: Tag = "span",
  href,
  onClick,
  subtitle,
}: {
  className?: string;
  iconClassName?: string;
  wordmarkClassName?: string;
  as?: "span" | "h1" | "p";
  href?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  subtitle?: string;
}) {
  const mark = (
    <span className="inline-flex items-center gap-1.5">
      <WeCalIcon className={iconClassName} />
      <span className={wordmarkClassName}>WeCal</span>
    </span>
  );
  if (href) {
    return (
      <Link
        href={href}
        onClick={onClick}
        aria-label={href === "/" ? "WeCal 홈" : "전체 캘린더로"}
        className={cn("inline-flex min-w-0 flex-col items-start", className)}
      >
        {mark}
        {subtitle ? (
          <span className="mt-0.5 max-w-full truncate text-[11px] font-normal text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </Link>
    );
  }
  return (
    <Tag className={cn("inline-flex items-center gap-1.5", className)}>
      <WeCalIcon className={iconClassName} />
      <span className={wordmarkClassName}>WeCal</span>
    </Tag>
  );
}
