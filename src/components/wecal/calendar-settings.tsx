"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InviteLinkBox } from "@/components/wecal/invite-dialog";
import { billingPlanById, calendarPlanStatus, isBillableCalendar } from "@/lib/billing-plans";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PROVIDER_LABEL } from "@/lib/auth-providers";
import {
  canEditCalendarEvents,
  isOfficerRole,
  ROLE_LABEL,
  TYPE_LABEL,
  type AppState,
  type Calendar,
} from "@/lib/types";

export function CalendarSettings({
  calendar,
  state,
  open,
  onOpenChange,
  onInvite,
}: {
  calendar: Calendar | null;
  state: AppState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInvite: () => void;
}) {
  const members = calendar
    ? state.members
        .filter((member) => calendar.memberIds.includes(member.id))
        .sort((a, b) => {
          if (a.id === state.currentUserId) return -1;
          if (b.id === state.currentUserId) return 1;
          return a.name.localeCompare(b.name, "ko");
        })
    : [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md">
        {calendar ? (
          <>
            <SheetHeader>
              <SheetTitle>{calendar.name} 설정</SheetTitle>
              <SheetDescription>
                {TYPE_LABEL[calendar.type]} · 멤버 {members.length}명
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-1 px-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: calendar.color }} />
                <span>내 권한 {ROLE_LABEL[calendar.role]}</span>
              </div>
              {canEditCalendarEvents(calendar) && !isOfficerRole(calendar.role) ? (
                <p className="text-xs text-muted-foreground">
                  업무 캘린더와 13명 이하 모임은 멤버도 일정을 등록하고 수정할 수 있습니다.
                </p>
              ) : null}
              {isBillableCalendar(calendar) ? (
                <p className="text-xs text-muted-foreground">
                  이용권{" "}
                  {billingPlanById(calendarPlanStatus(calendar).current)?.name ??
                    (calendarPlanStatus(calendar).need ? "필요" : "무료")}
                  {isOfficerRole(calendar.role) ? (
                    <>
                      {" "}
                      ·{" "}
                      <Link href={`/billing?calendar=${calendar.id}`} className="text-[#1677FF]">
                        이 캘린더 이용권
                      </Link>
                    </>
                  ) : (
                    " · 방장·부관리자가 이 캘린더만 결제"
                  )}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">개인·구독 캘린더는 이용권 대상이 아닙니다.</p>
              )}
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4">
              {members.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  아직 이 캘린더에 멤버가 없습니다. 초대로 함께 볼 사람을 추가하세요.
                </p>
              ) : (
                members.map((member) => {
                  const mine = member.id === state.currentUserId;
                  return (
                    <div key={member.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ background: calendar.color }}
                      >
                        {member.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {member.name}
                          {mine ? <span className="ml-1 text-xs font-normal text-[#1677FF]">· 나</span> : null}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {ROLE_LABEL[calendar.memberRoles?.[member.id] ?? (mine ? calendar.role : "MEMBER")]}
                          {member.provider ? ` · ${PROVIDER_LABEL[member.provider]} 가입` : ""}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="space-y-3 p-4">
              <InviteLinkBox calendar={calendar} kakao={state.kakao} />
              <Button
                className="w-full"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onInvite();
                }}
              >
                초대 창 더 열기
              </Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
