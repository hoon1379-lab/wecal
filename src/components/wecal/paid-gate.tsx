"use client";

import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import {
  canSeeTrialNotice,
  trialElapsedDay,
  trialNeedsDecision,
  TRIAL_NOTICES,
} from "@/lib/billing-trial";
import { isOfficerRole, type Calendar } from "@/lib/types";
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
        13명까지는 무료로 일정·투표·회비를 봅니다. 카톡 콕콕은 기능을 해제할 캘린더를 1개 골라
        계정당 1회 10일 무료 체험으로 먼저 켭니다. 첫결제 이벤트로 첫 유료 이용월은 990원이고,
        다음 달부터 정상 월 요금입니다.
        소모임 콕콕권·방장 콕콕권·회장 콕콕권도 고른 그 캘린더에만 적용됩니다.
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

export function WriteLockBanner({ calendar }: { calendar: Calendar }) {
  if (!calendar.billingWriteLocked) return null;
  return (
    <div className="rounded-xl border border-[#fce8e6] bg-[#fce8e6] px-3 py-2 text-sm leading-5 text-[#c5221f]">
      13명을 넘는 모임은 이용권이 없어 방장·부관리자·멤버 모두 보기만 할 수 있습니다.
      {isOfficerRole(calendar.role) ? (
        <>
          {" "}
          <Link href={`/billing?calendar=${encodeURIComponent(calendar.id)}`} className="font-medium underline">
            이용권 결제
          </Link>
        </>
      ) : (
        " 방장이 이용권을 결제하면 이후 일정 권한이 다시 열립니다."
      )}
    </div>
  );
}

export function TrialDecisionBanner({
  calendar,
  userId,
}: {
  calendar: Calendar;
  userId: string;
}) {
  if (!canSeeTrialNotice(calendar, userId) || !calendar.billingTrialStartedAt) return null;
  const day = trialElapsedDay(calendar.billingTrialStartedAt);
  const decide = trialNeedsDecision(calendar);
  if (day < TRIAL_NOTICES.twoDay.day) return null;
  return (
    <div
      className={cn(
        "rounded-xl border px-3 py-2 text-sm leading-5",
        decide
          ? "border-[#f9ab00] bg-[#fef7e0] text-[#b06000]"
          : "border-[#c6dafc] bg-[#e8f0fe] text-[#174ea6]",
      )}
    >
      {decide
        ? `${calendar.name} 무료 체험 ${day}일차입니다. 지금 결제하면 이용권이 이어지고, 반응이 없으면 권한이 회수됩니다.`
        : `${calendar.name} 무료 체험 ${day}일차입니다. 11일차에 진행 여부를 결정해 주세요.`}{" "}
      <Link href={`/billing?calendar=${encodeURIComponent(calendar.id)}`} className="font-medium underline">
        이용권에서 결정
      </Link>
    </div>
  );
}
