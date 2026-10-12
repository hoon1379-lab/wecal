"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  BellRing,
  CalendarDays,
  ChevronRight,
  Crown,
  Menu,
  MessageSquarePlus,
  ReceiptText,
  Trophy,
  Vote,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ImprovePanel } from "@/components/wecal/improve-panel";
import { PaidGate } from "@/components/wecal/paid-gate";
import { ALL_ID } from "@/components/wecal/event-modal";
import { sortByCalendarOrder } from "@/lib/calendar-prefs";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { hasPaidBenefits, isBillableCalendar } from "@/lib/billing-plans";
import {
  attendanceRanking,
  calendarRates,
  overallAttendance,
  periodLabel,
  personalAttendance,
  pollEventsInPeriod,
  voteRanking,
  type AttendanceCounts,
  type AttendancePeriod,
  type CalendarRates,
  type KingKind,
  type MemberTally,
} from "@/lib/attendance";
import { confirmedSeats } from "@/lib/events";
import { eventDateKey, eventTimeLabel } from "@/lib/format";
import type { AppState } from "@/lib/types";
import { TYPE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

type MenuSection = "calendars" | "polls" | "dues" | "attendance" | "improve";

const sections: Array<{
  id: MenuSection;
  label: string;
  icon: typeof CalendarDays;
}> = [
  { id: "calendars", label: "캘린더", icon: CalendarDays },
  { id: "polls", label: "투표", icon: Vote },
  { id: "dues", label: "회비", icon: ReceiptText },
  { id: "attendance", label: "참석", icon: BarChart3 },
  { id: "improve", label: "개선", icon: MessageSquarePlus },
];

export function InsightsMenu({
  state,
  onState,
  selectedCalendarIds,
  onOpenCalendarSettings,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  state: AppState;
  onState: (state: AppState) => void;
  selectedCalendarIds: Set<string>;
  onOpenCalendarSettings?: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [section, setSection] = useState<MenuSection>("calendars");

  return (
    <>
      {hideTrigger ? null : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          aria-label="현황 및 캘린더 메뉴 열기"
          className="gap-1.5 bg-white"
        >
          <Menu className="size-4" />
          <span className="hidden sm:inline">현황 메뉴</span>
        </Button>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-[92vw] gap-0 sm:max-w-xl">
          <SheetHeader className="border-b">
            <SheetTitle className="flex items-center gap-2">
              <WeCalMark href="/" className="text-sm font-medium" />
              <span>현황 메뉴</span>
            </SheetTitle>
            <SheetDescription>
              표시 캘린더와 투표·회비·참석 현황, 개선 제안을 확인합니다.
            </SheetDescription>
          </SheetHeader>

          <div className="grid grid-cols-5 border-b bg-zinc-50 p-1">
            {sections.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md px-1 py-2 text-[11px] whitespace-nowrap",
                    section === item.id
                      ? "bg-white font-semibold text-blue-700 shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {section === "calendars" ? (
              <CalendarSelector
                state={state}
                selected={selectedCalendarIds}
                onOpenSettings={onOpenCalendarSettings}
              />
            ) : null}
            {section === "polls" ? (
              <PollOverview state={state} onState={onState} />
            ) : null}
            {section === "dues" ? <DuesOverview state={state} onState={onState} /> : null}
            {section === "attendance" ? <AttendanceOverview state={state} /> : null}
            {section === "improve" ? (
              <ImprovePanel state={state} onState={onState} embedded />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function CalendarSelector({
  state,
  selected,
  onOpenSettings,
}: {
  state: AppState;
  selected: Set<string>;
  onOpenSettings?: (id: string) => void;
}) {
  return (
    <section>
      <div>
        <h3 className="font-semibold">캘린더별 설정</h3>
        <p className="text-xs text-muted-foreground">
          각 캘린더 설정에서 투표현황·회비·멤버 세부 목록을 봅니다. 전체 요약에 겹칠 캘린더는
          전체 요약 설정에서 고릅니다.
        </p>
      </div>
      {onOpenSettings ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => onOpenSettings(ALL_ID)}
        >
          전체 요약 설정 열기
        </Button>
      ) : null}
      <div className="mt-4 space-y-2">
        {sortByCalendarOrder(state.calendars, state.calendarPrefs?.order ?? []).map((calendar) => (
          <div
            key={calendar.id}
            className="flex items-center gap-3 rounded-lg border bg-white p-3"
          >
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ background: calendar.color }}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{calendar.name}</span>
              <span className="text-[11px] text-muted-foreground">
                {TYPE_LABEL[calendar.type]} · 멤버 {calendar.memberIds.length}명
                {calendar.isIcal ? " · 읽기 전용" : ""}
              </span>
            </span>
            {onOpenSettings ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenSettings(calendar.id)}
              >
                설정
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      <p className="mt-3 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-800">
        전체 요약에는 지금 {selected.size}개 캘린더가 겹쳐 있습니다.
      </p>
    </section>
  );
}

function PollOverview({
  state,
  onState,
}: {
  state: AppState;
  onState: (state: AppState) => void;
}) {
  const [pokingEventId, setPokingEventId] = useState<string | null>(null);
  const [pokedEvents, setPokedEvents] = useState(() => new Set<string>());
  const polls = state.events
    .filter((event) => event.hasPoll)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <section>
      <h3 className="font-semibold">투표 현황</h3>
      <p className="text-xs text-muted-foreground">
        일정별 참석·불참·대기 응답입니다.
      </p>
      <div className="mt-4 space-y-3">
        {polls.length === 0 ? (
          <EmptyState text="진행 중인 투표가 없습니다." />
        ) : null}
        {polls.map((event) => {
          const responses = state.responses.filter(
            (response) => response.eventId === event.id,
          );
          const confirmed = confirmedSeats(event, state.responses);
          const declined = responses.filter(
            (response) => response.status === "DECLINED",
          ).length;
          const waitlist = responses.filter(
            (response) => response.status === "WAITLIST",
          ).length;
          const calendar = state.calendars.find(
            (item) => item.id === event.calendarId,
          );
          const respondedIds = new Set(
            responses.map((response) => response.userId),
          );
          const nonResponders = (calendar?.memberIds ?? [])
            .filter(
              (memberId) =>
                memberId !== state.currentUserId &&
                !respondedIds.has(memberId),
            )
            .map(
              (memberId) =>
                state.members.find((member) => member.id === memberId)?.name ??
                memberId,
            );
          const capacity = event.capacityLimit ?? Math.max(confirmed, 1);
          return (
            <article key={event.id} className="rounded-lg border p-3">
              <div className="flex items-start gap-2">
                <span
                  className="mt-1 size-2 rounded-full"
                  style={{ background: calendar?.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{event.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {calendar?.name} · {eventDateKey(event.startTime)} ·{" "}
                    {eventTimeLabel(event)}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <StatPill label="참석" value={confirmed} tone="green" />
                <StatPill label="불참" value={declined} tone="red" />
                <StatPill label="대기" value={waitlist} tone="amber" />
              </div>
              {event.capacityLimit ? (
                <div className="mt-3">
                  <Progress value={(confirmed / capacity) * 100} />
                  <p className="mt-1 text-right text-[10px] text-muted-foreground">
                    정원 {confirmed}/{event.capacityLimit}
                  </p>
                </div>
              ) : null}
              <div className="mt-3 border-t pt-3">
                {nonResponders.length ? (
                  <>
                    <p className="text-[11px] text-muted-foreground">
                      미투표자 {nonResponders.length}명 ·{" "}
                      {nonResponders.join(", ")}
                    </p>
                    {calendar && hasPaidBenefits(calendar) ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-2 w-full border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
                      disabled={
                        pokingEventId === event.id || pokedEvents.has(event.id)
                      }
                      onClick={async () => {
                        setPokingEventId(event.id);
                        try {
                          const response = await fetch(
                            `/api/v1/events/${event.id}/poke`,
                            { method: "POST" },
                          );
                          const result = await response.json();
                          if (!response.ok) {
                            toast.error(result.error ?? "콕 찌르기에 실패했습니다.");
                            return;
                          }
                          if (result.state) onState(result.state);
                          setPokedEvents((current) => {
                            const next = new Set(current);
                            next.add(event.id);
                            return next;
                          });
                          toast.success(
                            `미투표자 ${result.pokedCount}명에게 콕콕 찔렀습니다.`,
                          );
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
                      <div className="mt-2">
                        <PaidGate
                          compact
                          calendarId={calendar?.id}
                          title="미투표자 콕콕 찌르기는 이용권"
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-center text-xs font-medium text-emerald-700">
                    ✓ 전원 투표 완료
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function DuesOverview({
  state,
  onState,
}: {
  state: AppState;
  onState: (state: AppState) => void;
}) {
  const [pokingId, setPokingId] = useState<string | null>(null);
  const calendars = state.calendars.filter((calendar) =>
    state.dues.some((dues) => dues.calendarId === calendar.id),
  );
  return (
    <section>
      <h3 className="font-semibold">캘린더별 회비 현황</h3>
      <p className="text-xs text-muted-foreground">
        미납자 이름은 방장과 부관리자만 봅니다. 사용 이력 공개는 캘린더마다 고릅니다.
      </p>
      <div className="mt-4 space-y-3">
        {calendars.length === 0 ? (
          <EmptyState text="회비를 사용하는 캘린더가 없습니다." />
        ) : null}
        {calendars.map((calendar) => {
          const officer = calendar.role === "OWNER" || calendar.role === "ADMIN";
          const rows = state.dues.filter((dues) => dues.calendarId === calendar.id);
          const paid = rows.filter((dues) => dues.paid);
          const unpaid = rows.filter(
            (dues) => !dues.paid && !dues.userId.startsWith("hidden:"),
          );
          const collected = paid.reduce((sum, dues) => sum + dues.amount, 0);
          const target = rows.reduce((sum, dues) => sum + dues.amount, 0);
          const rate = rows.length ? Math.round((paid.length / rows.length) * 100) : 0;
          const expenses = state.expenses.filter(
            (expense) => expense.calendarId === calendar.id,
          );
          return (
            <article key={calendar.id} className="rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ background: calendar.color }}
                  />
                  <p className="text-sm font-semibold">{calendar.name}</p>
                </div>
                <span className="text-sm font-bold text-emerald-700">{rate}%</span>
              </div>
              <Progress className="mt-3" value={rate} />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>
                  납부 {paid.length}/{rows.length}명
                </span>
                <span>
                  {collected.toLocaleString()} / {target.toLocaleString()}원
                </span>
              </div>
              {officer ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs font-semibold">미납자</p>
                  {unpaid.length === 0 ? (
                    <p className="text-xs text-emerald-700">미납 없음</p>
                  ) : (
                    <p className="text-xs">
                      {unpaid
                        .map(
                          (dues) =>
                            state.members.find((member) => member.id === dues.userId)?.name,
                        )
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  {hasPaidBenefits(calendar) ? (
                  <Button
                    size="xs"
                    disabled={pokingId === calendar.id || unpaid.length === 0}
                    onClick={async () => {
                      setPokingId(calendar.id);
                      const res = await fetch("/api/v1/kye/poke-unpaid", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ calendarId: calendar.id }),
                      });
                      const json = await res.json();
                      setPokingId(null);
                      if (!res.ok) {
                        toast.error(json.error ?? "콕콕 찌르기에 실패했습니다.");
                        return;
                      }
                      if (json.state) onState(json.state);
                      toast.success(
                        json.pokedCount
                          ? `미납자 ${json.pokedCount}명에게 콕콕 찔렀습니다.`
                          : "미납자가 없습니다.",
                      );
                    }}
                  >
                    미납자 콕콕 찌르기
                  </Button>
                  ) : (
                    <PaidGate compact calendarId={calendar.id} title="미납자 콕콕 찌르기는 이용권" />
                  )}
                  <ExpenseHistory
                    state={state}
                    expenses={expenses}
                    shareLabel={calendar.shareDuesHistory ? "회원 공개" : "운영진만"}
                  />
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-[11px] text-muted-foreground">
                    미납자 이름은 방장·부관리자에게만 보입니다.
                  </p>
                  {calendar.shareDuesHistory ? (
                    <ExpenseHistory
                      state={state}
                      expenses={expenses}
                      shareLabel="회원 공개"
                    />
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      사용 이력은 방장·부관리자만 봅니다.
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function AttendanceOverview({
  state,
  calendarId,
}: {
  state: AppState;
  calendarId?: string;
}) {
  const focusCalendar = calendarId
    ? state.calendars.find((item) => item.id === calendarId)
    : undefined;
  const paidDetail = !focusCalendar || hasPaidBenefits(focusCalendar);
  const scopedEvents = useMemo(
    () =>
      calendarId
        ? state.events.filter((event) => event.calendarId === calendarId)
        : state.events,
    [state.events, calendarId],
  );
  const years = useMemo(() => {
    const found = new Set(
      scopedEvents
        .filter((event) => event.hasPoll)
        .map((event) => Number(event.startTime.slice(0, 4))),
    );
    return [...found].sort((a, b) => b - a);
  }, [scopedEvents]);
  const [selectedYear, setSelectedYear] = useState(years[0] ?? 2026);
  const [period, setPeriod] = useState<AttendancePeriod>("year");
  const [rankOpen, setRankOpen] = useState<{
    calendarId: string;
    kind: KingKind;
  } | null>(null);
  const selectedEvents = pollEventsInPeriod(scopedEvents, selectedYear, period);
  const selectedOverall = overallAttendance(state, selectedEvents);
  const byCalendar = calendarRates(state, selectedEvents).filter(
    (row) => !calendarId || row.calendarId === calendarId,
  );
  const mine = personalAttendance(state, selectedEvents);
  const rankCalendar = byCalendar.find((row) => row.calendarId === rankOpen?.calendarId);
  const quarters = ([1, 2, 3, 4] as const).map((quarter) => ({
    quarter,
    stats: overallAttendance(
      state,
      pollEventsInPeriod(scopedEvents, selectedYear, quarter),
    ),
  }));

  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">참석 현황</h3>
          <p className="text-xs text-muted-foreground">
            {calendarId
              ? paidDetail
                ? "이 캘린더의 참석율은 응답자만, 투표율은 초대 전원입니다. 연간·분기와 투표왕·참석왕을 봅니다."
                : "지금 참석·투표율을 봅니다. 연간 현황과 투표왕·참석왕은 소모임 콕콕권(2,900원)부터 열립니다."
              : "참석율과 투표율은 캘린더마다 다릅니다. 참석율은 응답자만, 투표율은 초대 전원입니다."}
          </p>
        </div>
        <select
          className="rounded-md border bg-white px-2 py-1 text-xs"
          value={selectedYear}
          onChange={(event) => setSelectedYear(Number(event.target.value))}
        >
          {(years.length ? years : [2026]).map((year) => (
            <option key={year} value={year}>
              {year}년
            </option>
          ))}
        </select>
      </div>

      {paidDetail ? (
      <div className="mt-3 grid grid-cols-5 gap-1 rounded-lg bg-zinc-100 p-1">
        {(
          [
            ["year", "연간"],
            [1, "1분기"],
            [2, "2분기"],
            [3, "3분기"],
            [4, "4분기"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={String(value)}
            type="button"
            onClick={() => setPeriod(value)}
            className={cn(
              "rounded-md px-1 py-1.5 text-[11px] font-medium",
              period === value
                ? "bg-white text-blue-700 shadow-sm"
                : "text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      ) : (
        <div className="mt-3">
          <PaidGate
            calendarId={calendarId}
            title="연간·분기 현황과 투표왕·참석왕은 이용권"
          />
        </div>
      )}

      <OverallRates
        title={`${periodLabel(selectedYear, period)} 총괄`}
        stats={selectedOverall}
      />

      <section className="mt-4">
        <div className="mb-2 flex items-end justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">{calendarId ? "이 캘린더 현황" : "캘린더별 현황"}</h4>
            <p className="text-[11px] text-muted-foreground">
              초록은 참석율, 파랑은 투표율입니다.
              {paidDetail ? " 왕 이름은 그 캘린더 기준입니다." : " 왕 이름은 이용권에서 열립니다."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-[10px] font-medium">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <span className="size-2 rounded-full bg-emerald-500" />
              참석
            </span>
            <span className="inline-flex items-center gap-1 text-blue-700">
              <span className="size-2 rounded-full bg-blue-500" />
              투표
            </span>
          </div>
        </div>
        {byCalendar.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            이 기간에 투표 일정이 있는 캘린더가 없습니다.
          </p>
        ) : (
          <div className="space-y-2">
            {byCalendar.map((row) => {
              const calendar = state.calendars.find((item) => item.id === row.calendarId);
              const locked = Boolean(
                calendar && isBillableCalendar(calendar) && !hasPaidBenefits(calendar),
              );
              return (
                <CalendarRateCard
                  key={row.calendarId}
                  row={row}
                  locked={locked}
                  onOpenKing={(kind) => setRankOpen({ calendarId: row.calendarId, kind })}
                />
              );
            })}
          </div>
        )}
      </section>

      <RankingDialog
        open={rankOpen !== null && Boolean(rankCalendar)}
        kind={rankOpen?.kind ?? "vote"}
        periodText={`${rankCalendar?.name ?? ""} · ${periodLabel(selectedYear, period)}`}
        currentUserId={state.currentUserId}
        rows={
          rankOpen?.kind === "attend"
            ? attendanceRanking(rankCalendar?.tallies ?? [])
            : voteRanking(rankCalendar?.tallies ?? [])
        }
        onOpenChange={(open) => {
          if (!open) setRankOpen(null);
        }}
      />

      <article className="mt-3 rounded-lg border p-3">
        <p className="text-xs font-semibold">내 참석 · 투표</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] text-emerald-700">참석율</p>
            <p className="text-2xl font-black text-emerald-700">{mine.rate}%</p>
          </div>
          <div>
            <p className="text-[11px] text-blue-700">투표율</p>
            <p className="text-2xl font-black text-blue-700">{mine.voteRate}%</p>
          </div>
        </div>
        <RateCopy stats={mine} />
      </article>

      {paidDetail ? (
      <div className="mt-3 grid grid-cols-2 gap-2">
        {quarters.map(({ quarter, stats }) => (
          <button
            key={quarter}
            type="button"
            onClick={() => setPeriod(quarter)}
            className={cn(
              "rounded-lg border p-3 text-left",
              period === quarter && "border-blue-400 bg-blue-50",
            )}
          >
            <p className="text-sm font-semibold">{quarter}분기</p>
            <p className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-emerald-700">참석</span>
              <span className="text-sm font-bold text-emerald-700">{stats.rate}%</span>
            </p>
            <p className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-blue-700">투표</span>
              <span className="text-sm font-bold text-blue-700">{stats.voteRate}%</span>
            </p>
          </button>
        ))}
      </div>
      ) : null}
    </section>
  );
}

function RankingDialog({
  open,
  kind,
  periodText,
  currentUserId,
  rows,
  onOpenChange,
}: {
  open: boolean;
  kind: KingKind;
  periodText: string;
  currentUserId: string;
  rows: MemberTally[];
  onOpenChange: (open: boolean) => void;
}) {
  const vote = kind === "vote";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[80] max-h-[80vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {periodText} {vote ? "투표 순위" : "참석 순위"}
          </DialogTitle>
          <DialogDescription>
            {vote
              ? "응답을 많이 남긴 순서입니다. 동점이면 참석이 많은 사람이 앞입니다."
              : "참석 확정이 많은 순서입니다. 미응답은 순위에 넣되 참석으로 치지 않습니다."}
          </DialogDescription>
        </DialogHeader>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">이 기간에 집계할 멤버가 없습니다.</p>
        ) : (
          <ol className="space-y-2">
            {rows.map((row, index) => {
              const mine = row.userId === currentUserId;
              return (
                <li
                  key={row.userId}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border px-3 py-2",
                    index === 0 &&
                      (vote
                        ? "border-amber-200 bg-amber-50"
                        : "border-emerald-200 bg-emerald-50"),
                    mine && "ring-1 ring-blue-300",
                  )}
                >
                  <span className="w-6 shrink-0 text-sm font-black text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {row.name}
                      {mine ? " · 나" : ""}
                      {index === 0 ? (vote ? " · 투표왕" : " · 참석왕") : ""}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {vote
                        ? `투표 ${row.votes}건 · 참석 ${row.confirmed}건 · 불참 ${row.declined}건`
                        : `참석 ${row.confirmed}건 · 불참 ${row.declined}건 · 투표 ${row.votes}건`}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold">
                    {vote ? `${row.votes}표` : `${row.confirmed}회`}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OverallRates({
  title,
  stats,
}: {
  title: string;
  stats: AttendanceCounts;
}) {
  return (
    <div className="mt-3 rounded-xl bg-zinc-900 p-4 text-white">
      <p className="text-xs text-zinc-400">{title}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-white/10 p-3">
          <p className="text-[11px] font-medium text-emerald-300">참석율</p>
          <p className="mt-1 text-3xl font-black tabular-nums">{stats.rate}%</p>
          <p className="mt-1 text-[10px] text-zinc-400">
            참석 {stats.confirmed}/{stats.pool} · 미응답 제외
          </p>
        </div>
        <div className="rounded-lg bg-white/10 p-3">
          <p className="text-[11px] font-medium text-blue-300">투표율</p>
          <p className="mt-1 text-3xl font-black tabular-nums">{stats.voteRate}%</p>
          <p className="mt-1 text-[10px] text-zinc-400">
            응답 {stats.voted}/{stats.invited}
          </p>
        </div>
      </div>
    </div>
  );
}

function CalendarRateCard({
  row,
  locked,
  onOpenKing,
}: {
  row: CalendarRates;
  locked?: boolean;
  onOpenKing: (kind: KingKind) => void;
}) {
  const { stats } = row;
  return (
    <article
      className="overflow-hidden rounded-xl border bg-white"
      style={{ borderLeftWidth: 4, borderLeftColor: row.color }}
    >
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{row.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {TYPE_LABEL[row.type]} · 투표 일정 {row.eventCount}건
            </p>
          </div>
        </div>
        <div className="mt-3 space-y-2.5">
          <RateBar
            label="참석율"
            value={stats.rate}
            tone="attend"
            hint={`참석 ${stats.confirmed} · 불참 ${stats.declined}`}
          />
          <RateBar
            label="투표율"
            value={stats.voteRate}
            tone="vote"
            hint={`응답 ${stats.voted} / 초대 ${stats.invited}`}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <CalendarKingChip
            kind="vote"
            tally={row.voter}
            locked={locked}
            onOpen={() => onOpenKing("vote")}
          />
          <CalendarKingChip
            kind="attend"
            tally={row.attendee}
            locked={locked}
            onOpen={() => onOpenKing("attend")}
          />
        </div>
      </div>
    </article>
  );
}

function CalendarKingChip({
  kind,
  tally,
  locked,
  onOpen,
}: {
  kind: KingKind;
  tally: MemberTally | null;
  locked?: boolean;
  onOpen: () => void;
}) {
  const vote = kind === "vote";
  if (locked) {
    return (
      <div className="rounded-lg border border-dashed px-2 py-2 text-left">
        <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
          {vote ? <Crown className="size-3" /> : <Trophy className="size-3" />}
          {vote ? "투표왕" : "참석왕"}
        </span>
        <span className="mt-1 block text-sm font-medium text-muted-foreground">이용권에서 열림</span>
        <span className="text-[10px] text-muted-foreground">방장이 이 캘린더 이용권을 켜면 순위가 보입니다.</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "rounded-lg border px-2 py-2 text-left",
        vote
          ? "border-amber-200 bg-amber-50"
          : "border-emerald-200 bg-emerald-50",
      )}
    >
      <span
        className={cn(
          "flex items-center gap-1 text-[10px] font-semibold",
          vote ? "text-amber-800" : "text-emerald-800",
        )}
      >
        {vote ? <Crown className="size-3" /> : <Trophy className="size-3" />}
        {vote ? "투표왕" : "참석왕"}
        <ChevronRight className="ml-auto size-3 opacity-70" />
      </span>
      <span
        className={cn(
          "mt-1 block truncate text-sm font-black",
          vote ? "text-amber-950" : "text-emerald-950",
        )}
      >
        {tally?.name ?? "없음"}
      </span>
      <span className={cn("text-[10px]", vote ? "text-amber-800" : "text-emerald-800")}>
        {tally
          ? vote
            ? `투표 ${tally.votes}건`
            : `참석 ${tally.confirmed}건`
          : "순위 보기"}
      </span>
    </button>
  );
}

function RateBar({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: number;
  tone: "attend" | "vote";
  hint: string;
}) {
  const attend = tone === "attend";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "text-[11px] font-semibold",
            attend ? "text-emerald-700" : "text-blue-700",
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "text-lg font-black tabular-nums leading-none",
            attend ? "text-emerald-700" : "text-blue-700",
          )}
        >
          {value}%
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-100">
        <div
          className={cn(
            "h-full rounded-full",
            attend ? "bg-emerald-500" : "bg-blue-500",
          )}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function RateCopy({ stats }: { stats: AttendanceCounts }) {
  return (
    <p className="mt-2 text-[11px] text-muted-foreground">
      참석 {stats.confirmed} · 불참 {stats.declined} · 대기 {stats.waitlist}
      <span className="block">
        참석 모수 {stats.pool}건 · 투표 {stats.voted}/{stats.invited}
      </span>
    </p>
  );
}

function ExpenseHistory({
  state,
  expenses,
  shareLabel,
}: {
  state: AppState;
  expenses: AppState["expenses"];
  shareLabel: string;
}) {
  const rows = [...expenses].sort((a, b) => b.spentOn.localeCompare(a.spentOn));
  const spent = rows.reduce((sum, expense) => sum + expense.amount, 0);
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">
        사용 이력 {rows.length}건 · {shareLabel}
      </p>
      <p className="text-[11px] text-muted-foreground">
        사용 {spent.toLocaleString()}원
      </p>
      {rows.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">기록된 사용 이력이 없습니다.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((expense) => {
            const who = state.members.find((member) => member.id === expense.createdBy);
            return (
              <li key={expense.id} className="rounded-md border bg-white px-2 py-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{expense.title}</span>
                  <span>{expense.amount.toLocaleString()}원</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {expense.spentOn}
                  {who ? ` · ${who.name}` : ""}
                  {expense.memo ? ` · ${expense.memo}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "green" | "red" | "amber";
}) {
  const styles = {
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <div className={cn("rounded-md px-2 py-1.5", styles[tone])}>
      <span className="block font-bold">{value}</span>
      {label}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
      {text}
    </p>
  );
}
