"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CalendarLayerList } from "@/components/wecal/calendar-layer-list";
import { DuesPanel } from "@/components/wecal/dues-panel";
import { ImprovePanel } from "@/components/wecal/improve-panel";
import { DeviceSettings } from "@/components/wecal/device-settings";
import { PushSettings } from "@/components/wecal/push-settings";
import { AttendanceOverview } from "@/components/wecal/insights-menu";
import { InviteLinkBox } from "@/components/wecal/invite-dialog";
import { ALL_ID } from "@/components/wecal/event-modal";
import { PaidGate, WriteLockBanner } from "@/components/wecal/paid-gate";
import { memberTallies } from "@/lib/attendance";
import { PROVIDER_LABEL } from "@/lib/auth-providers";
import {
  billingPlanById,
  calendarPlanStatus,
  hasPaidBenefits,
  isBillableCalendar,
} from "@/lib/billing-plans";
import { isBillingCanceling, isBillingTrial, isBillingWriteLocked } from "@/lib/billing-trial";
import { confirmedSeats } from "@/lib/events";
import { eventDateKey, eventTimeLabel } from "@/lib/format";
import { memberRoleOn } from "@/lib/member-roles";
import { formatBankLine } from "@/lib/split-bill";
import { RenameCalendarButton } from "@/components/wecal/rename-calendar-dialog";
import {
  canEditCalendarEvents,
  canSeePhoneOnCalendar,
  isOfficerRole,
  ROLE_LABEL,
  TYPE_LABEL,
  type AppState,
  type Calendar,
  type Role,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type SettingsTab = "polls" | "dues" | "members" | "status";

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "polls", label: "투표" },
  { id: "dues", label: "회비" },
  { id: "members", label: "멤버" },
  { id: "status", label: "현황" },
];

export function CalendarSettings({
  calendar,
  targetId,
  state,
  open,
  onOpenChange,
  onInvite,
  onState,
  orderedCalendars,
  visibleIds,
  onToggleVisible,
  onReorder,
  onShowAll,
  onHideAll,
  onSelectCalendar,
  onLeave,
}: {
  calendar: Calendar | null;
  targetId: string;
  state: AppState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInvite: () => void;
  onState: (state: AppState) => void;
  orderedCalendars: Calendar[];
  visibleIds: Set<string>;
  onToggleVisible: (id: string, visible: boolean) => void;
  onReorder: (fromId: string, toId: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onSelectCalendar: (id: string) => void;
  onLeave: (state: AppState) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg">
        {targetId === ALL_ID ? (
          <AllSummarySettings
            calendars={orderedCalendars}
            visibleIds={visibleIds}
            state={state}
            onState={onState}
            onToggleVisible={onToggleVisible}
            onReorder={onReorder}
            onShowAll={onShowAll}
            onHideAll={onHideAll}
            onSelectCalendar={onSelectCalendar}
          />
        ) : calendar ? (
          <SingleCalendarSettings
            key={calendar.id}
            calendar={calendar}
            state={state}
            onInvite={onInvite}
            onOpenChange={onOpenChange}
            onState={onState}
            onBackToAll={() => onSelectCalendar(ALL_ID)}
            onLeave={onLeave}
          />
        ) : (
          <p className="px-4 text-sm text-muted-foreground">캘린더를 찾을 수 없습니다.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AllSummarySettings({
  calendars,
  visibleIds,
  state,
  onState,
  onToggleVisible,
  onReorder,
  onShowAll,
  onHideAll,
  onSelectCalendar,
}: {
  calendars: Calendar[];
  visibleIds: Set<string>;
  state: AppState;
  onState: (state: AppState) => void;
  onToggleVisible: (id: string, visible: boolean) => void;
  onReorder: (fromId: string, toId: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onSelectCalendar: (id: string) => void;
}) {
  return (
    <>
      <SheetHeader>
        <SheetTitle>전체 요약 설정</SheetTitle>
        <SheetDescription>
          겹쳐 볼 캘린더를 고르고 이름을 누르면 그 캘린더의 투표·회비·멤버·현황이 열립니다.
        </SheetDescription>
      </SheetHeader>
      <div className="flex items-center justify-between gap-2 px-4 text-xs">
        <p className="text-muted-foreground">{visibleIds.size}개 표시</p>
        <div className="flex gap-3">
          <button type="button" className="font-medium text-[#1677FF]" onClick={onShowAll}>
            모두 보기
          </button>
          <button type="button" className="text-muted-foreground" onClick={onHideAll}>
            모두 끄기
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <CalendarLayerList
          calendars={calendars}
          visibleIds={visibleIds}
          onOpen={onSelectCalendar}
          onToggle={onToggleVisible}
          onReorder={onReorder}
          onRenamed={onState}
        />
        {visibleIds.size === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            겹쳐 볼 캘린더를 체크하면 전체 요약에 일정이 다시 나타납니다.
          </p>
        ) : null}
        <div className="mt-6 space-y-4 border-t pt-4">
          <DeviceSettings />
          <PushSettings />
          <ImprovePanel state={state} onState={onState} embedded />
        </div>
      </div>
    </>
  );
}

function SingleCalendarSettings({
  calendar,
  state,
  onInvite,
  onOpenChange,
  onState,
  onBackToAll,
  onLeave,
}: {
  calendar: Calendar;
  state: AppState;
  onInvite: () => void;
  onOpenChange: (open: boolean) => void;
  onState: (state: AppState) => void;
  onBackToAll: () => void;
  onLeave: (state: AppState) => void;
}) {
  const [tab, setTab] = useState<SettingsTab>(() =>
    calendar.type === "KYE" || calendar.type === "CLUB" || calendar.type === "SMALL"
      ? "polls"
      : "members",
  );
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const canLeave = calendar.type !== "PERSONAL";
  const ownerBlocked = calendar.role === "OWNER";
  const members = state.members
    .filter((member) => calendar.memberIds.includes(member.id))
    .sort((a, b) => {
      if (a.id === state.currentUserId) return -1;
      if (b.id === state.currentUserId) return 1;
      return a.name.localeCompare(b.name, "ko");
    });

  async function confirmLeave() {
    if (ownerBlocked) {
      setLeaveOpen(false);
      return;
    }
    setLeaving(true);
    try {
      const response = await fetch(`/api/v1/calendars/${calendar.id}/leave`, { method: "POST" });
      const result = (await response.json()) as { error?: string; state?: AppState };
      if (!response.ok || result.error) {
        toast.error(result.error ?? "캘린더에서 나가지 못했습니다.");
        return;
      }
      if (result.state) onLeave(result.state);
      toast.success("캘린더에서 나왔습니다. 다시 들어오려면 초대가 필요합니다.");
    } catch {
      toast.error("네트워크 오류로 나가지 못했습니다.");
    } finally {
      setLeaving(false);
      setLeaveOpen(false);
    }
  }

  return (
    <>
      <SheetHeader className="pr-8">
        <SheetTitle className="flex items-center gap-1">
          <span className="min-w-0 truncate">{calendar.name} 설정</span>
          <RenameCalendarButton calendar={calendar} onRenamed={onState} />
        </SheetTitle>
        <SheetDescription>
          {TYPE_LABEL[calendar.type]} · 멤버 {members.length}명
        </SheetDescription>
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="text-sm text-[#1677FF]" onClick={onBackToAll}>
            전체 요약 설정
          </button>
          {canLeave ? (
            <button
              type="button"
              className="text-sm font-medium text-red-600"
              onClick={() => setLeaveOpen(true)}
            >
              나가기
            </button>
          ) : null}
        </div>
      </SheetHeader>
      <div className="space-y-1 px-4 text-sm">
        <div className="flex items-center gap-2">
          <span className="size-3 rounded-full" style={{ background: calendar.color }} />
          <span>내 권한 {ROLE_LABEL[calendar.role]}</span>
        </div>
        {canEditCalendarEvents(calendar) && !isOfficerRole(calendar.role) ? (
          <p className="text-xs text-muted-foreground">
            개인·업무·커플 캘린더와 13명 이하 모임은 멤버도 일정을 등록하고 수정할 수 있습니다.
          </p>
        ) : null}
        {isBillableCalendar(calendar) ? (
          <div className="space-y-2">
            <WriteLockBanner calendar={calendar} />
            <p className="text-xs text-muted-foreground">
              이용권{" "}
              {isBillingWriteLocked(calendar)
                ? "없음 · 보기만 가능"
                : billingPlanById(calendarPlanStatus(calendar).current)?.name ??
                  (calendarPlanStatus(calendar).need ? "필요" : "무료")}
              {isBillingCanceling(calendar)
                ? ` · 해지 예약${calendar.billingNextChargeAt ? ` · ${calendar.billingNextChargeAt.slice(0, 10)}까지 사용` : ""}`
                : hasPaidBenefits(calendar)
                  ? ` · 투표·회비 콕콕 사용 중${isBillingTrial(calendar) ? " · 10일 무료 체험" : ""}${calendar.billingNextChargeAt ? ` · 다음 결제 ${calendar.billingNextChargeAt.slice(0, 10)}` : ""}`
                  : isBillingWriteLocked(calendar)
                    ? ""
                    : " · 13명까지는 무료 · 카톡 콕콕은 이 캘린더를 골라 계정당 1회 10일 무료 체험(캘린더 1개)으로 먼저 켬"}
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
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">개인·커플·구독 캘린더는 이용권 대상이 아닙니다.</p>
        )}
      </div>
      <div className="grid grid-cols-4 gap-1 px-4">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "rounded-md px-2 py-1.5 text-xs font-medium",
              tab === item.id ? "bg-zinc-900 text-white" : "bg-zinc-100 text-muted-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {tab === "polls" ? (
          <CalendarPolls calendar={calendar} state={state} onState={onState} />
        ) : null}
        {tab === "dues" ? (
          calendar.type === "KYE" || calendar.type === "CLUB" ? (
            <DuesPanel embedded state={state} calendar={calendar} onState={onState} />
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
              회비는 계모임·동호회 캘린더에서만 관리합니다.
            </p>
          )
        ) : null}
        {tab === "members" ? (
          <CalendarMemberDetails
            calendar={calendar}
            state={state}
            members={members}
            onState={onState}
          />
        ) : null}
        {tab === "status" ? <AttendanceOverview state={state} calendarId={calendar.id} /> : null}
      </div>
      <div className="space-y-3 p-4">
        <InviteLinkBox calendar={calendar} />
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
      <AlertDialog open={leaveOpen} onOpenChange={(open) => !leaving && setLeaveOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {ownerBlocked ? "지금은 나갈 수 없습니다" : "이 캘린더에서 나갈까요?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {ownerBlocked
                ? "방장은 다른 멤버에게 권한을 넘긴 뒤에 나갈 수 있습니다."
                : "나가면 초대받기 전까지 다시 들어올 수 없습니다."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {ownerBlocked ? (
              <AlertDialogAction onClick={() => setLeaveOpen(false)}>확인</AlertDialogAction>
            ) : (
              <>
                <AlertDialogCancel disabled={leaving}>취소</AlertDialogCancel>
                <AlertDialogAction
                  disabled={leaving}
                  className="bg-red-600 hover:bg-red-700"
                  onClick={(event) => {
                    event.preventDefault();
                    void confirmLeave();
                  }}
                >
                  {leaving ? "나가는 중..." : "나가기"}
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function CalendarPolls({
  calendar,
  state,
  onState,
}: {
  calendar: Calendar;
  state: AppState;
  onState: (state: AppState) => void;
}) {
  const [pokingEventId, setPokingEventId] = useState<string | null>(null);
  const [pokedEvents, setPokedEvents] = useState(() => new Set<string>());
  const polls = state.events
    .filter((event) => event.calendarId === calendar.id && event.hasPoll)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  if (
    calendar.type === "WORK" ||
    calendar.type === "PERSONAL" ||
    calendar.type === "COUPLE" ||
    calendar.type === "ICAL"
  ) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
        이 캘린더는 참석 여부 투표를 쓰지 않습니다.
      </p>
    );
  }

  if (polls.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
        아직 이 캘린더에 진행 중인 투표가 없습니다.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {polls.map((event) => {
        const responses = state.responses.filter((response) => response.eventId === event.id);
        const confirmed = confirmedSeats(event, state.responses);
        const declined = responses.filter((response) => response.status === "DECLINED").length;
        const waitlist = responses.filter((response) => response.status === "WAITLIST").length;
        const respondedIds = new Set(responses.map((response) => response.userId));
        const namesByStatus = {
          CONFIRMED: namesFor(state, calendar, responses, "CONFIRMED"),
          DECLINED: namesFor(state, calendar, responses, "DECLINED"),
          WAITLIST: namesFor(state, calendar, responses, "WAITLIST"),
        };
        const nonResponders = calendar.memberIds
          .filter((id) => !respondedIds.has(id))
          .map((id) => state.members.find((member) => member.id === id)?.name ?? id);
        const capacity = event.capacityLimit ?? Math.max(confirmed, 1);
        return (
          <article key={event.id} className="rounded-lg border p-3">
            <p className="truncate text-sm font-semibold">{event.title}</p>
            <p className="text-[11px] text-muted-foreground">
              {eventDateKey(event.startTime)} · {eventTimeLabel(event)}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-md bg-emerald-50 px-2 py-1.5 text-emerald-700">
                <span className="block font-bold">{confirmed}</span>
                참석
              </div>
              <div className="rounded-md bg-red-50 px-2 py-1.5 text-red-700">
                <span className="block font-bold">{declined}</span>
                불참
              </div>
              <div className="rounded-md bg-amber-50 px-2 py-1.5 text-amber-700">
                <span className="block font-bold">{waitlist}</span>
                대기
              </div>
            </div>
            {event.capacityLimit ? (
              <div className="mt-3">
                <Progress value={(confirmed / capacity) * 100} />
                <p className="mt-1 text-right text-[10px] text-muted-foreground">
                  정원 {confirmed}/{event.capacityLimit}
                </p>
              </div>
            ) : null}
            <dl className="mt-3 space-y-1 text-[11px]">
              <DetailLine label="참석" value={namesByStatus.CONFIRMED} />
              <DetailLine label="불참" value={namesByStatus.DECLINED} />
              <DetailLine label="대기" value={namesByStatus.WAITLIST} />
              <DetailLine label="미응답" value={nonResponders.join(", ") || "없음"} />
            </dl>
            {nonResponders.length ? (
              hasPaidBenefits(calendar) ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3 w-full border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
                  disabled={pokingEventId === event.id || pokedEvents.has(event.id)}
                  onClick={async () => {
                    setPokingEventId(event.id);
                    try {
                      const response = await fetch(`/api/v1/events/${event.id}/poke`, {
                        method: "POST",
                      });
                      const result = await response.json();
                      if (!response.ok) {
                        toast.error(result.error ?? "콕 찌르기에 실패했습니다.");
                        return;
                      }
                      if (result.state) onState(result.state);
                      setPokedEvents((current) => new Set(current).add(event.id));
                      toast.success(`미투표자 ${result.pokedCount}명에게 콕콕 찔렀습니다.`);
                    } catch {
                      toast.error("네트워크 오류로 콕 찌르기에 실패했습니다.");
                    } finally {
                      setPokingEventId(null);
                    }
                  }}
                >
                  <BellRing className="size-4" />
                  {pokedEvents.has(event.id)
                    ? "콕콕 알림 전송 완료"
                    : `미투표자 ${nonResponders.length}명 콕콕 찌르기`}
                </Button>
              ) : (
                <div className="mt-3">
                  <PaidGate
                    compact
                    calendarId={calendar.id}
                    title="미투표자 콕콕 찌르기는 이용권"
                  />
                </div>
              )
            ) : (
              <p className="mt-3 text-center text-xs font-medium text-emerald-700">
                ✓ 전원 투표 완료
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function namesFor(
  state: AppState,
  calendar: Calendar,
  responses: AppState["responses"],
  status: "CONFIRMED" | "DECLINED" | "WAITLIST",
) {
  return responses
    .filter((response) => response.status === status && calendar.memberIds.includes(response.userId))
    .map((response) => {
      const name = state.members.find((member) => member.id === response.userId)?.name ?? response.userId;
      return response.guestCount > 0 ? `${name}(+${response.guestCount})` : name;
    })
    .join(", ");
}

function DetailLine({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      <dt className="w-10 shrink-0 font-semibold text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{value}</dd>
    </div>
  );
}

function CalendarMemberDetails({
  calendar,
  state,
  members,
  onState,
}: {
  calendar: Calendar;
  state: AppState;
  members: AppState["members"];
  onState: (state: AppState) => void;
}) {
  const pollEvents = useMemo(
    () => state.events.filter((event) => event.calendarId === calendar.id && event.hasPoll),
    [state.events, calendar.id],
  );
  const tallies = useMemo(
    () => new Map(memberTallies(state, pollEvents).map((row) => [row.userId, row])),
    [state, pollEvents],
  );
  const month = "2026-10";
  const duesByUser = useMemo(() => {
    const map = new Map<string, { paid: boolean; amount: number }>();
    for (const row of state.dues) {
      if (row.calendarId !== calendar.id || row.month !== month) continue;
      map.set(row.userId, { paid: row.paid, amount: row.amount });
    }
    return map;
  }, [state.dues, calendar.id]);

  const officer = isOfficerRole(calendar.role);
  const sharedCalendar =
    calendar.type !== "PERSONAL" && calendar.type !== "ICAL" && !calendar.isIcal;

  async function setSharePhones(share: boolean) {
    try {
      const response = await fetch(`/api/v1/calendars/${calendar.id}/phones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ share }),
      });
      const result = (await response.json()) as { error?: string; state?: AppState };
      if (!response.ok || result.error) {
        toast.error(result.error ?? "전화번호 공개를 바꾸지 못했습니다.");
        return;
      }
      if (result.state) onState(result.state);
    } catch {
      toast.error("네트워크 오류로 전화번호 공개를 바꾸지 못했습니다.");
    }
  }

  if (members.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        아직 이 캘린더에 멤버가 없습니다. 초대로 함께 볼 사람을 추가하세요.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {officer && sharedCalendar ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
          <div>
            <p className="text-xs font-semibold">멤버 전화번호 공개</p>
            <p className="text-[11px] text-muted-foreground">
              켜면 이 캘린더 멤버가 서로의 번호를 봅니다. 방장과 부관리자는 항상 봅니다.
            </p>
          </div>
          <Switch
            checked={Boolean(calendar.shareMemberPhones)}
            onCheckedChange={(value) => void setSharePhones(Boolean(value))}
          />
        </div>
      ) : sharedCalendar ? (
        <p className="text-[11px] text-muted-foreground">
          {calendar.shareMemberPhones
            ? "멤버 전화번호가 이 캘린더에서 공개되어 있습니다."
            : "멤버 전화번호는 방장·부관리자만 봅니다."}
        </p>
      ) : null}
      <BankAccountBox calendar={calendar} onState={onState} />
      <RoleAssignBox calendar={calendar} state={state} members={members} onState={onState} />
      {members.map((member) => {
        const mine = member.id === state.currentUserId;
        const role = memberRoleOn(calendar, member.id, state.currentUserId);
        const tally = tallies.get(member.id);
        const dues = duesByUser.get(member.id);
        const showPhone = canSeePhoneOnCalendar(calendar, state.currentUserId, member.id);
        return (
          <div key={member.id} className="rounded-lg border px-3 py-2">
            <div className="flex items-center gap-3">
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ background: calendar.color }}
              >
                {member.name.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {member.name}
                  {mine ? <span className="ml-1 text-xs font-normal text-[#1677FF]">· 나</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ROLE_LABEL[role]}
                  {member.provider ? ` · ${PROVIDER_LABEL[member.provider]} 가입` : ""}
                  {member.kakaoAuthenticated ? " · 카카오 인증" : ""}
                </p>
                {showPhone ? (
                  <p className="text-[11px] text-muted-foreground">
                    {member.phone ?? "번호 없음"}
                    {mine && !officer && !calendar.shareMemberPhones ? " · 나만 보임" : ""}
                  </p>
                ) : null}
              </div>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {tally ? (
                <>
                  <div>
                    <dt className="text-muted-foreground">올해 참석율</dt>
                    <dd className="font-semibold">{tally.rate}%</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">투표</dt>
                    <dd>
                      참석 {tally.confirmed} · 불참 {tally.declined}
                      {tally.unanswered ? ` · 미응답 ${tally.unanswered}` : ""}
                    </dd>
                  </div>
                </>
              ) : pollEvents.length === 0 ? (
                <div className="col-span-2 text-muted-foreground">아직 투표 일정이 없습니다.</div>
              ) : null}
              {dues ? (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">10월 회비</dt>
                  <dd className={dues.paid ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>
                    {dues.paid ? "납부" : "미납"} · {dues.amount.toLocaleString()}원
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

function BankAccountBox({
  calendar,
  onState,
}: {
  calendar: Calendar;
  onState: (state: AppState) => void;
}) {
  const officer = isOfficerRole(calendar.role);
  const [bankName, setBankName] = useState(calendar.bankName ?? "");
  const [bankAccount, setBankAccount] = useState(calendar.bankAccount ?? "");
  const [bankHolder, setBankHolder] = useState(calendar.bankHolder ?? "");
  const [saving, setSaving] = useState(false);
  const line = formatBankLine(calendar);

  if (calendar.isIcal || calendar.type === "ICAL") return null;

  async function save() {
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/calendars/${calendar.id}/bank`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankName, bankAccount, bankHolder }),
      });
      const result = (await response.json()) as { error?: string; state?: AppState };
      if (!response.ok || result.error) {
        toast.error(result.error ?? "입금 계좌를 저장하지 못했습니다.");
        return;
      }
      if (result.state) onState(result.state);
      toast.success("입금 계좌를 저장했습니다.");
    } catch {
      toast.error("네트워크 오류로 입금 계좌를 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border px-3 py-2">
      <p className="text-xs font-semibold">입금 계좌</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        회식 엔빵 콕콕을 보낼 때 같이 알려 줍니다.
      </p>
      {officer ? (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              value={bankName}
              onChange={(event) => setBankName(event.target.value)}
              placeholder="은행"
              className="h-8 rounded-lg border border-input bg-white px-2 text-sm"
            />
            <input
              value={bankHolder}
              onChange={(event) => setBankHolder(event.target.value)}
              placeholder="예금주"
              className="h-8 rounded-lg border border-input bg-white px-2 text-sm"
            />
          </div>
          <input
            value={bankAccount}
            onChange={(event) => setBankAccount(event.target.value)}
            placeholder="계좌번호"
            className="h-8 w-full rounded-lg border border-input bg-white px-2 text-sm"
          />
          <button
            type="button"
            disabled={saving}
            className="h-8 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white disabled:opacity-70"
            onClick={() => void save()}
          >
            {saving ? "저장 중..." : "계좌 저장"}
          </button>
        </div>
      ) : (
        <p className="mt-1 text-sm">{line || "아직 저장된 입금 계좌가 없습니다."}</p>
      )}
    </div>
  );
}

function RoleAssignBox({
  calendar,
  state,
  members,
  onState,
}: {
  calendar: Calendar;
  state: AppState;
  members: AppState["members"];
  onState: (state: AppState) => void;
}) {
  const officer = isOfficerRole(calendar.role);
  const canTransfer = calendar.role === "OWNER";
  const assignable = members.filter((member) => member.id !== state.currentUserId);
  const [memberId, setMemberId] = useState(assignable[0]?.id ?? "");
  const [pending, setPending] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);
  const selected = members.find((member) => member.id === memberId);
  const selectedRole = selected
    ? memberRoleOn(calendar, selected.id, state.currentUserId)
    : "MEMBER";

  if (!officer || calendar.type === "PERSONAL" || calendar.type === "ICAL" || calendar.isIcal) {
    return null;
  }
  if (assignable.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
        권한을 넘길 다른 멤버가 없습니다. 초대로 멤버를 추가하세요.
      </p>
    );
  }

  async function assign(role: Role) {
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/calendars/${calendar.id}/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, role }),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "권한을 저장하지 못했습니다.");
        return;
      }
      if (result.state) onState(result.state);
      toast.success(
        role === "OWNER"
          ? `${selected?.name} 님에게 방장 권한을 넘겼습니다.`
          : `${selected?.name} 님을 부관리자로 등록했습니다.`,
      );
    } catch {
      toast.error("네트워크 오류로 권한을 저장하지 못했습니다.");
    } finally {
      setSaving(false);
      setPending(null);
    }
  }

  return (
    <>
      <div className="rounded-lg border bg-zinc-50 p-3">
        <p className="text-xs font-semibold">권한 부여</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          멤버를 고른 뒤 방장 권한 위임 또는 부관리자 등록을 합니다.
        </p>
        <label className="mt-2 block text-[11px] font-medium text-muted-foreground">
          멤버 이름
          <select
            className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm text-[#202124]"
            value={memberId}
            onChange={(event) => setMemberId(event.target.value)}
          >
            {assignable.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {ROLE_LABEL[memberRoleOn(calendar, member.id, state.currentUserId)]}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!canTransfer || saving || selectedRole === "OWNER"}
            onClick={() => setPending("OWNER")}
          >
            방장 권한위임
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving || selectedRole === "ADMIN" || selectedRole === "OWNER"}
            onClick={() => setPending("ADMIN")}
          >
            부관리자 등록
          </Button>
        </div>
        {!canTransfer ? (
          <p className="mt-2 text-[11px] text-muted-foreground">방장 권한 위임은 방장만 할 수 있습니다.</p>
        ) : null}
      </div>
      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending === "OWNER" ? "방장 권한을 위임할까요?" : "부관리자로 등록할까요?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending === "OWNER"
                ? `${selected?.name} 님에게 방장 권한을 넘깁니다. 나는 부관리자가 됩니다.`
                : `${selected?.name} 님을 부관리자로 등록합니다. 투표·회비 운영을 함께 할 수 있습니다.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>취소</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving || !pending}
              onClick={(event) => {
                event.preventDefault();
                if (pending) void assign(pending);
              }}
            >
              {saving ? "저장 중..." : "확인"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
