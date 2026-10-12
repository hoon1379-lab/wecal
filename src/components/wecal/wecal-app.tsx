"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { ALL_ID, EventModal } from "./event-modal";
import { MonthView } from "./month-view";
import { WeekView } from "./week-view";
import { DuesPanel } from "./dues-panel";
import { EventDetail } from "./event-detail";
import { WidgetGallery } from "./widgets";
import { InsightsMenu } from "./insights-menu";
import { CreateCalendarDialog } from "./create-calendar-dialog";
import { CalendarSettings } from "./calendar-settings";
import { InviteDialog } from "./invite-dialog";
import { UpcomingPollBanner } from "./upcoming-poll";
import { useSharedCalendar } from "./use-shared-calendar";
import { WeCalMark } from "./wecal-mark";
import { PROVIDER_LABEL } from "@/lib/auth-providers";
import { conflictGroups, confirmedSeats, displayTitle } from "@/lib/events";
import { eventDateKey, eventTimeLabel, monthTitle } from "@/lib/format";
import {
  addDays,
  getHoliday,
  startOfWeek,
  todayKey,
  weekdayIndex,
} from "@/lib/korean-calendar";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { moveCalendarId, normalizeCalendarPrefs, sortByCalendarOrder } from "@/lib/calendar-prefs";
import { canInviteToCalendar, TYPE_LABEL, WORK_TYPE_LABEL } from "@/lib/types";
import type { CalendarPrefs } from "@/lib/types";
import { cn } from "@/lib/utils";

export function WecalApp({
  initial,
  initialCalendarId,
}: {
  initial: AppState;
  initialCalendarId?: string;
}) {
  const router = useRouter();
  const [state, setState] = useSharedCalendar(initial);
  const [active, setActive] = useState(() =>
    initial.calendars.some((calendar) => calendar.id === initialCalendarId)
      ? (initialCalendarId as string)
      : ALL_ID,
  );
  const [view, setView] = useState<"month" | "week">("month");
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(10);
  const [modal, setModal] = useState(false);
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const knownCalendarIds = useRef(new Set(initial.calendars.map((calendar) => calendar.id)));
  const calendarPrefs = normalizeCalendarPrefs(
    state.calendars.map((calendar) => calendar.id),
    state.calendarPrefs,
  );
  const selectedCalendarIds = new Set(calendarPrefs.visibleIds);
  const orderedCalendars = sortByCalendarOrder(state.calendars, calendarPrefs.order);
  const [mobileTab, setMobileTab] = useState<"cal" | "vote" | "dues" | "group">("cal");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("박민수");
  const [inviteCalendarId, setInviteCalendarId] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTarget, setSettingsTarget] = useState(ALL_ID);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertId, setConvertId] = useState<string | null>(null);
  const today = todayKey();
  const weekAnchor = `${year}-${String(month).padStart(2, "0")}-09`;

  const calendarsById = useMemo(
    () => new Map(state.calendars.map((c) => [c.id, c])),
    [state.calendars],
  );

  const visibleCalendars = state.calendars.filter((c) => {
    if (active !== ALL_ID) return c.id === active;
    return selectedCalendarIds.has(c.id);
  });
  const visibleIds = new Set(visibleCalendars.map((c) => c.id));
  const visibleEvents = state.events.filter((e) => visibleIds.has(e.calendarId));
  const conflicts = conflictGroups(visibleEvents);
  const selectedEvent = selectedEventId
    ? (state.events.find((e) => e.id === selectedEventId) ?? null)
    : null;

  const activeCal = state.calendars.find((c) => c.id === active);
  const showDues =
    activeCal &&
    (activeCal.type === "KYE" || activeCal.type === "CLUB") &&
    (activeCal.role === "OWNER" || activeCal.role === "ADMIN" || activeCal.type === "KYE");

  const briefing = useMemo(() => briefingText(state, today), [state, today]);

  const freeSlots = useMemo(() => {
    if (activeCal?.type !== "SMALL") return [];
    return suggestFree(state, activeCal, weekAnchor);
  }, [state, activeCal, weekAnchor]);

  function shiftMonth(delta: number) {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth() + 1);
  }

  const inviteTargets = orderedCalendars;

  function openInvite(calendarId?: string) {
    const preferred =
      (calendarId && inviteTargets.some((item) => item.id === calendarId && canInviteToCalendar(item))
        ? calendarId
        : undefined) ??
      (activeCal && canInviteToCalendar(activeCal) ? activeCal.id : undefined) ??
      inviteTargets.find((item) => canInviteToCalendar(item))?.id;
    if (!preferred) {
      toast.error("초대할 캘린더를 먼저 만들어 주세요.");
      return;
    }
    setInviteCalendarId(preferred);
    setInviteOpen(true);
  }

  async function invite() {
    const calendarId = inviteCalendarId || activeCal?.id;
    if (!calendarId || !inviteName.trim()) return;
    const res = await fetch(`/api/v1/calendars/${calendarId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: inviteName.trim() }),
    });
    const json = await res.json();
    if (json.state) setState(json.state);
    if (json.needsConvert) {
      setConvertId(calendarId);
      setConvertOpen(true);
      setInviteOpen(false);
      return;
    }
    if (json.needsBilling) {
      setInviteOpen(false);
      toast.message("이 캘린더 인원에 맞는 이용권을 먼저 선택해 주세요.");
      router.push(`/billing?calendar=${calendarId}`);
      return;
    }
    if (json.error) toast.error(json.error);
    else toast.success(`${json.member.name}님을 초대했습니다.`);
    setInviteOpen(false);
  }

  async function convert() {
    if (!convertId) return;
    const res = await fetch(`/api/v1/calendars/${convertId}/convert`, { method: "POST" });
    const json = await res.json();
    if (json.state) setState(json.state);
    toast.success("동호회 모드로 무료 전환되었습니다. 이제 5명 이상 초대할 수 있습니다.");
    setConvertOpen(false);
    if (inviteName) {
      await fetch(`/api/v1/calendars/${convertId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: inviteName }),
      })
        .then((r) => r.json())
        .then((j) => {
          if (j.state) setState(j.state);
        });
    }
  }

  const workToday = state.events.filter(
    (e) =>
      e.calendarId === "cal_work_team_01" &&
      eventDateKey(e.startTime) === today &&
      e.workType,
  );

  function openEventModal(date?: string) {
    setModalDate(date ?? null);
    setModal(true);
  }

  function openSettings(targetId: string = active) {
    setSettingsTarget(targetId);
    setSettingsOpen(true);
  }

  async function saveCalendarPrefs(next: CalendarPrefs) {
    const normalized = normalizeCalendarPrefs(
      state.calendars.map((calendar) => calendar.id),
      next,
    );
    setState({ ...state, calendarPrefs: normalized });
    await fetch("/api/v1/calendar-prefs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized),
    });
  }

  function toggleCalendarVisible(id: string, visible: boolean) {
    const current = new Set(calendarPrefs.visibleIds);
    if (visible) current.add(id);
    else current.delete(id);
    void saveCalendarPrefs({
      ...calendarPrefs,
      visibleIds: [...current],
    });
  }

  function reorderCalendars(fromId: string, toId: string) {
    void saveCalendarPrefs({
      ...calendarPrefs,
      order: moveCalendarId(calendarPrefs.order, fromId, toId),
    });
  }

  function showAllCalendars() {
    void saveCalendarPrefs({
      ...calendarPrefs,
      visibleIds: orderedCalendars.map((calendar) => calendar.id),
    });
    setActive(ALL_ID);
  }

  function hideAllCalendars() {
    void saveCalendarPrefs({
      ...calendarPrefs,
      visibleIds: [],
    });
    setActive(ALL_ID);
  }

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.refresh();
  }

  function handleCalendarCreated(nextState: AppState, calendarId: string) {
    setState(nextState);
    knownCalendarIds.current.add(calendarId);
    const prefs = normalizeCalendarPrefs(
      nextState.calendars.map((calendar) => calendar.id),
      nextState.calendarPrefs,
    );
    if (!prefs.visibleIds.includes(calendarId)) prefs.visibleIds.push(calendarId);
    if (!prefs.order.includes(calendarId)) prefs.order.push(calendarId);
    setState({ ...nextState, calendarPrefs: prefs });
    void fetch("/api/v1/calendar-prefs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    setActive(calendarId);
  }

  useEffect(() => {
    const newcomers = state.calendars.filter(
      (calendar) => !knownCalendarIds.current.has(calendar.id),
    );
    const gone = [...knownCalendarIds.current].filter(
      (id) => !state.calendars.some((calendar) => calendar.id === id),
    );
    if (newcomers.length === 0 && gone.length === 0) return;
    newcomers.forEach((calendar) => knownCalendarIds.current.add(calendar.id));
    gone.forEach((id) => knownCalendarIds.current.delete(id));
    const next = normalizeCalendarPrefs(
      state.calendars.map((calendar) => calendar.id),
      state.calendarPrefs,
    );
    setState({ ...state, calendarPrefs: next });
  }, [state.calendars]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("invite") !== "1") return;
    openInvite();
    params.delete("invite");
    const next = params.toString();
    router.replace(next ? `/?${next}` : "/");
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#1F2328]">
      <CalendarSettings
        calendar={state.calendars.find((item) => item.id === settingsTarget) ?? null}
        targetId={settingsTarget}
        state={state}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onInvite={() =>
          openInvite(
            settingsTarget !== ALL_ID
              ? settingsTarget
              : activeCal && canInviteToCalendar(activeCal)
                ? activeCal.id
                : undefined,
          )
        }
        onState={setState}
        orderedCalendars={orderedCalendars}
        visibleIds={selectedCalendarIds}
        onToggleVisible={toggleCalendarVisible}
        onReorder={reorderCalendars}
        onShowAll={showAllCalendars}
        onHideAll={hideAllCalendars}
      />
      <InsightsMenu
        state={state}
        onState={setState}
        selectedCalendarIds={selectedCalendarIds}
        onOpenCalendarSettings={(id) => {
          setInsightsOpen(false);
          openSettings(id);
        }}
        open={insightsOpen}
        onOpenChange={setInsightsOpen}
        hideTrigger
      />
      <EventModal
        key={`${modal ? "open" : "closed"}-${modalDate ?? "default"}`}
        open={modal}
        onOpenChange={setModal}
        state={state}
        activeCalendarId={active}
        initialDate={modalDate ?? "2026-10-16"}
        onCreated={(s) => setState(s)}
      />
      {selectedEvent && calendarsById.get(selectedEvent.calendarId) ? (
        <EventDetail
          key={selectedEvent.id}
          event={selectedEvent}
          calendar={calendarsById.get(selectedEvent.calendarId)!}
          state={state}
          onState={setState}
          onOpenEvent={setSelectedEventId}
          onClose={() => setSelectedEventId(null)}
        />
      ) : null}
      <AlertDialog open={convertOpen} onOpenChange={setConvertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>동호회 모드로 무료 전환</AlertDialogTitle>
            <AlertDialogDescription>
              소모임은 최대 4명입니다. 더 큰 모임 관리가 가능한 동호회 모드로 무료 전환
              하시겠습니까?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={convert}>전환하기</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Mobile */}
      <div className="lg:hidden">
        <header className="sticky top-0 z-20 space-y-2 border-b bg-white px-3 py-3">
          <div className="flex items-center justify-between">
            <div>
              <WeCalMark as="h1" className="text-base font-bold" />
              <button type="button" className="text-[11px] text-muted-foreground" onClick={logout}>
                로그아웃
              </button>
            </div>
            <div className="flex items-center gap-1">
              <div className="flex rounded-lg bg-zinc-100 p-0.5 text-xs">
                <button
                  className={cn("rounded-md px-2 py-1", view === "month" && "bg-white shadow")}
                  onClick={() => setView("month")}
                >
                  월간
                </button>
                <button
                  className={cn("rounded-md px-2 py-1", view === "week" && "bg-white shadow")}
                  onClick={() => setView("week")}
                >
                  주간
                </button>
              </div>
              <Button size="sm" variant="outline" onClick={() => openSettings()}>
                설정
              </Button>
              <Button
                size="sm"
                className="bg-[#1677FF] text-white hover:bg-[#1677FF]/90"
                onClick={() => openInvite()}
              >
                초대
              </Button>
              <Link
                href="/billing"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                이용권
              </Link>
            </div>
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1">
            <SheetBadge
              id={ALL_ID}
              label="⭐ 전체"
              color="#2D3748"
              active={active}
              onClick={(id) => {
                setActive(id);
                setMobileTab("cal");
              }}
            />
            {orderedCalendars
              .filter((c) => !c.isIcal)
              .map((c) => (
                <SheetBadge
                  key={c.id}
                  id={c.id}
                  label={c.name}
                  color={c.color}
                  active={active}
                  onClick={(id) => {
                    setActive(id);
                    setMobileTab("cal");
                  }}
                />
              ))}
            <CreateCalendarDialog
              compact
              onCreated={handleCalendarCreated}
            />
          </div>
        </header>
        {mobileTab === "cal" ? (
          <div className="space-y-3 p-3 pb-24 text-[12px]">
            <UpcomingPollBanner
              state={state}
              events={visibleEvents}
              today={today}
              onState={setState}
              onOpen={(event) => setSelectedEventId(event.id)}
            />
            <p className="text-[11px] text-muted-foreground">{briefing}</p>
            {active === ALL_ID ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => openSettings(ALL_ID)}
                  className="flex w-full items-center justify-between rounded-lg border bg-white px-3 py-2 text-left"
                >
                  <span className="text-[11px] font-semibold">겹쳐 보는 캘린더 {selectedCalendarIds.size}개</span>
                  <span className="text-[11px] text-[#1677FF]">설정에서 고르기</span>
                </button>
                {selectedCalendarIds.size === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    설정에서 겹쳐 볼 캘린더를 체크하면 일정이 다시 나타납니다.
                  </p>
                ) : null}
              </div>
            ) : null}
            {view === "month" ? (
              <MonthView
                year={year}
                month={month}
                today={today}
                state={state}
                events={visibleEvents}
                calendarsById={calendarsById}
                showLunar={state.settings.showLunar}
                mergeSameTime={active === ALL_ID}
                onSelectEvent={(e) => setSelectedEventId(e.id)}
                onPickDate={(date) => openEventModal(date)}
              />
            ) : (
              <WeekView
                anchor={weekAnchor}
                today={today}
                state={state}
                events={visibleEvents}
                calendarsById={calendarsById}
                showLunar={state.settings.showLunar}
                mergeSameTime={active === ALL_ID}
                onSelectEvent={(e) => setSelectedEventId(e.id)}
                onPickDate={(date) => openEventModal(date)}
              />
            )}
          </div>
        ) : null}
        {mobileTab === "vote" ? (
          <div className="space-y-2 p-3 pb-24">
            {visibleEvents
              .filter((e) => e.hasPoll)
              .map((e) => (
                <EventCard key={e.id} event={e} state={state} calendarsById={calendarsById} onOpen={(ev) => setSelectedEventId(ev.id)} />
              ))}
          </div>
        ) : null}
        {mobileTab === "dues" ? (
          <div className="p-3 pb-24">
            {activeCal && (activeCal.type === "KYE" || activeCal.type === "CLUB") ? (
              <DuesPanel state={state} calendar={activeCal} onState={setState} />
            ) : (
              <p className="text-sm text-muted-foreground">계모임 또는 동호회 시트를 선택하세요.</p>
            )}
          </div>
        ) : null}
        {mobileTab === "group" ? (
          <GroupPanel
            state={state}
            activeCal={activeCal}
            freeSlots={freeSlots}
            workToday={workToday}
            onInvite={() => openInvite(activeCal?.id)}
            onSettings={() => openSettings(activeCal?.id ?? ALL_ID)}
          />
        ) : null}
        <nav className="fixed right-0 bottom-0 left-0 z-20 grid grid-cols-5 border-t bg-white pb-[env(safe-area-inset-bottom)] text-xs">
          {(
            [
              ["cal", "달력"],
              ["vote", "투표"],
              ["dues", "회비"],
              ["group", "모임"],
              ["status", "현황"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={cn(
                "py-3",
                (id === "status" ? insightsOpen : mobileTab === id) &&
                  "font-bold text-[#1677FF]",
              )}
              onClick={() => {
                if (id === "status") {
                  setInsightsOpen(true);
                  return;
                }
                setMobileTab(id as typeof mobileTab);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Desktop */}
      <div className="hidden min-h-screen lg:grid lg:grid-cols-[240px_1fr_288px]">
        <aside className="border-r bg-white p-4">
          <WeCalMark
            as="p"
            className="text-lg font-black tracking-tight"
            iconClassName="size-6"
          />
          <p className="text-xs text-muted-foreground">모임·그룹 특화 공유 캘린더</p>
          <nav className="mt-6 space-y-1">
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <SideItem
                  active={active === ALL_ID}
                  onClick={() => setActive(ALL_ID)}
                  label="⭐ 전체 요약 / All"
                  hint={`${selectedCalendarIds.size}개 표시`}
                />
              </div>
              <button
                type="button"
                aria-label="전체 요약 설정"
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100",
                  active === ALL_ID && "text-zinc-900",
                )}
                onClick={() => openSettings(ALL_ID)}
              >
                <Settings className="size-3.5" />
              </button>
            </div>
            <p className="px-2 pt-3 text-[10px] font-semibold text-muted-foreground">
              캘린더 설정에서 투표·회비·멤버를 보고, 전체 요약은 설정에서 고릅니다.
            </p>
            <div className="space-y-0.5 pt-1">
              {orderedCalendars.map((calendar) => (
                <div key={calendar.id} className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <SideItem
                      active={active === calendar.id}
                      onClick={() => setActive(calendar.id)}
                      label={calendar.name}
                      color={calendar.color}
                      hint={TYPE_LABEL[calendar.type]}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`${calendar.name} 설정`}
                    className="flex size-8 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                    onClick={() => openSettings(calendar.id)}
                  >
                    <Settings className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <CreateCalendarDialog onCreated={handleCalendarCreated} />
            <div className="pt-3">
              <Link
                href="/billing"
                className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm hover:bg-zinc-100"
              >
                이용권
              </Link>
            </div>
          </nav>
          <label className="mt-6 flex items-center gap-2 px-2 text-xs">
            <Switch
              checked={state.settings.showLunar}
              onCheckedChange={async (v) => {
                const showLunar = Boolean(v);
                setState({ ...state, settings: { ...state.settings, showLunar } });
                await fetch("/api/v1/settings", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ showLunar }),
                });
              }}
            />
            음력 표기
          </label>
          <AccountFooter state={state} onLogout={logout} />
        </aside>

        <main className="min-w-0 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">
                {active === ALL_ID ? "전체 요약" : activeCal?.name}
              </h2>
              <p className="text-xs text-muted-foreground">{briefing}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border bg-white p-0.5 text-sm">
                <button
                  className={cn("rounded-md px-3 py-1", view === "month" && "bg-zinc-900 text-white")}
                  onClick={() => setView("month")}
                >
                  월간(기본)
                </button>
                <button
                  className={cn("rounded-md px-3 py-1", view === "week" && "bg-zinc-900 text-white")}
                  onClick={() => setView("week")}
                >
                  주간
                </button>
              </div>
              <Button variant="outline" size="sm" onClick={() => shiftMonth(-1)}>
                이전
              </Button>
              <span className="text-sm font-semibold">{monthTitle(year, month)}</span>
              <Button variant="outline" size="sm" onClick={() => shiftMonth(1)}>
                다음
              </Button>
              <Button variant="outline" onClick={() => openSettings()}>
                캘린더 설정
              </Button>
              <Button variant="outline" onClick={() => openInvite()}>
                멤버 초대
              </Button>
              <Link
                href="/billing"
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                이용권
              </Link>
              <Button variant="outline" onClick={() => setInsightsOpen(true)}>
                현황 메뉴
              </Button>
            </div>
          </div>

          <div className="mt-3">
            <UpcomingPollBanner
              state={state}
              events={visibleEvents}
              today={today}
              onState={setState}
              onOpen={(event) => setSelectedEventId(event.id)}
            />
          </div>

          {active === ALL_ID ? (
            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => openSettings(ALL_ID)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border bg-white px-3 py-2 text-left"
              >
                <div>
                  <p className="text-xs font-semibold">겹쳐 보는 캘린더 {selectedCalendarIds.size}개</p>
                  <p className="text-[11px] text-muted-foreground">
                    설정에서 캘린더를 고르고 :: 핸들로 순서를 바꿉니다.
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-[#1677FF]">설정</span>
              </button>
              {selectedCalendarIds.size === 0 ? (
                <p className="text-xs text-muted-foreground">
                  설정에서 겹쳐 볼 캘린더를 체크하면 일정이 다시 나타납니다.
                </p>
              ) : null}
              {conflicts.size > 0 ? (
                <span className="inline-flex rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                  ⚠️ 일정 겹침 {conflicts.size}건 (크로스포스트 복제는 제외)
                </span>
              ) : null}
            </div>
          ) : null}

          {getHoliday(`${year}-${String(month).padStart(2, "0")}-09`) && month === 10 ? (
            <p className="mt-2 text-xs text-[#FF4D4F]">오늘은 한글날입니다. 일·공휴일은 빨간색입니다.</p>
          ) : null}

          <div className="mt-4">
            {view === "month" ? (
              <MonthView
                year={year}
                month={month}
                today={today}
                state={state}
                events={visibleEvents}
                calendarsById={calendarsById}
                showLunar={state.settings.showLunar}
                mergeSameTime={active === ALL_ID}
                onSelectEvent={(e) => setSelectedEventId(e.id)}
                onPickDate={(date) => openEventModal(date)}
              />
            ) : (
              <WeekView
                anchor={weekAnchor}
                today={today}
                state={state}
                events={visibleEvents}
                calendarsById={calendarsById}
                showLunar={state.settings.showLunar}
                mergeSameTime={active === ALL_ID}
                onSelectEvent={(e) => setSelectedEventId(e.id)}
                onPickDate={(date) => openEventModal(date)}
              />
            )}
          </div>

          {activeCal?.type === "SMALL" ? (
            <div className="mt-4 rounded-xl border bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold">모두 비는 시간 추천</p>
                <Button size="sm" variant="outline" onClick={() => openInvite(activeCal.id)}>
                  멤버 초대
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {activeCal.memberIds.length}/4명 오버레이
              </p>
              <ul className="mt-2 text-sm">
                {freeSlots.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {activeCal?.type === "WORK" ? (
            <div className="mt-4 rounded-xl border bg-white p-4 text-sm">
              <p className="font-semibold">오늘의 팀 스케줄</p>
              <p className="mt-1 text-muted-foreground">
                {workToday.length
                  ? workToday
                      .map((e) => {
                        const who = state.members.find((m) => m.id === e.createdBy)?.name;
                        return `${e.workType ? WORK_TYPE_LABEL[e.workType] : ""}: ${who}`;
                      })
                      .join(" / ")
                  : "오늘 등록된 업무 태그가 없습니다."}
              </p>
            </div>
          ) : null}

          <section className="mt-8">
            <h3 className="mb-3 text-sm font-semibold">홈 위젯 미리보기</h3>
            <WidgetGallery
              state={state}
              events={visibleEvents}
              mergeSameTime={active === ALL_ID}
            />
          </section>
        </main>

        <div className="border-l bg-[#F4F6F8] p-4">
          {showDues && activeCal ? (
            <DuesPanel state={state} calendar={activeCal} onState={setState} />
          ) : (
            <div className="rounded-xl border bg-white p-4 text-sm">
              <p className="font-semibold">오늘 브리핑</p>
              <p className="mt-2 text-muted-foreground">{briefing}</p>
              {activeCal?.isIcal ? (
                <p className="mt-3 text-xs">읽기 전용 iCal URL 오버레이입니다. 일정 등록 대상이 아닙니다.</p>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <InviteDialog
        open={inviteOpen}
        calendars={inviteTargets}
        calendarId={inviteCalendarId}
        inviteName={inviteName}
        kakao={state.kakao}
        onCalendarId={setInviteCalendarId}
        onInviteName={setInviteName}
        onClose={() => setInviteOpen(false)}
        onInviteByName={invite}
      />
    </div>
  );
}

function AccountFooter({ state, onLogout }: { state: AppState; onLogout: () => void }) {
  const me = state.members.find((member) => member.id === state.currentUserId);
  return (
    <div className="mt-6 rounded-lg border px-3 py-3 text-xs">
      <p className="font-semibold">{me?.name ?? "가입 멤버"}</p>
      <p className="text-muted-foreground">
        {me?.provider ? `${PROVIDER_LABEL[me.provider]}로 가입` : "가입한 계정"}
      </p>
      <button type="button" className="mt-2 font-semibold text-[#1677FF]" onClick={onLogout}>
        로그아웃
      </button>
    </div>
  );
}

function SideItem({
  active,
  onClick,
  label,
  color,
  hint,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  color?: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm",
        active ? "bg-zinc-900 text-white" : "hover:bg-zinc-100",
      )}
    >
      {color ? <span className="size-2 rounded-full" style={{ background: color }} /> : null}
      <span className="truncate">{label}</span>
      {hint ? <span className="ml-auto text-[10px] opacity-70">{hint}</span> : null}
    </button>
  );
}

function SheetBadge({
  id,
  label,
  color,
  active,
  onClick,
}: {
  id: string;
  label: string;
  color: string;
  active: string;
  onClick: (id: string) => void;
}) {
  const on = active === id;
  return (
    <button
      type="button"
      onClick={() => onClick(id)}
      className={cn("shrink-0 rounded-md px-2 py-1 text-[11px] font-bold", on ? "ring-2 ring-offset-1 ring-blue-500" : "opacity-80")}
      style={{ background: color, color: contrastText(color) }}
    >
      {label}
    </button>
  );
}

function contrastText(hex: string) {
  const normalized = hex.replace("#", "");
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 155 ? "#111111" : "#ffffff";
}

function EventCard({
  event,
  state,
  calendarsById,
  onOpen,
}: {
  event: CalendarEvent;
  state: AppState;
  calendarsById: Map<string, Calendar>;
  onOpen: (e: CalendarEvent) => void;
}) {
  const cal = calendarsById.get(event.calendarId);
  if (!cal) return null;
  const declined = state.responses.filter((r) => r.eventId === event.id && r.status === "DECLINED").length;
  const wait = state.responses.filter((r) => r.eventId === event.id && r.status === "WAITLIST").length;
  return (
    <button
      type="button"
      onClick={() => onOpen(event)}
      className="w-full rounded-xl border bg-white p-3 text-left"
    >
      <p className="text-[11px]" style={{ color: cal.color }}>
        {cal.name}
      </p>
      <p className="font-semibold">{displayTitle(event, state.currentUserId, cal.type)}</p>
      <p className="text-[11px] text-muted-foreground">
        {eventTimeLabel(event)} · 참석 {event.capacityLimit ? `${confirmedSeats(event, state.responses)}/${event.capacityLimit}` : confirmedSeats(event, state.responses)} · 불참 {declined} · 대기 {wait}
      </p>
    </button>
  );
}

function GroupPanel({
  state,
  activeCal,
  freeSlots,
  workToday,
  onInvite,
  onSettings,
}: {
  state: AppState;
  activeCal?: Calendar;
  freeSlots: string[];
  workToday: CalendarEvent[];
  onInvite: () => void;
  onSettings: () => void;
}) {
  return (
    <div className="space-y-3 p-3 pb-24">
      <div className="rounded-xl border bg-white p-3">
        <p className="font-semibold">{activeCal?.name ?? "전체 요약"}</p>
        <ul className="mt-2 text-xs">
          {(activeCal ? activeCal.memberIds : []).map((id) => (
            <li key={id}>{state.members.find((m) => m.id === id)?.name}</li>
          ))}
        </ul>
        <Button
          className="mt-3 h-11 w-full bg-[#1677FF] text-white hover:bg-[#1677FF]/90"
          onClick={onInvite}
        >
          멤버 초대 · 링크 복사 / 바로 공유
        </Button>
        <Button
          className="mt-2 h-11 w-full"
          variant="outline"
          onClick={onSettings}
        >
          설정에서 투표·회비·멤버 보기
        </Button>
        {activeCal?.type === "SMALL" ? (
          <p className="mt-1 text-[11px] text-muted-foreground">
            5번째 멤버는 동호회 전환 안내가 뜹니다.
          </p>
        ) : null}
      </div>
      {freeSlots.length ? (
        <div className="rounded-xl border bg-white p-3 text-xs">
          <p className="font-semibold">빈 시간</p>
          {freeSlots.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </div>
      ) : null}
      {workToday.length ? (
        <div className="rounded-xl border bg-white p-3 text-xs">
          {workToday.map((e) => (
            <p key={e.id}>
              {e.workType ? WORK_TYPE_LABEL[e.workType] : ""}{" "}
              {state.members.find((m) => m.id === e.createdBy)?.name}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function briefingText(state: AppState, today: string) {
  const closingVotes = state.events.filter(
    (e) => e.hasPoll && eventDateKey(e.startTime) === today,
  ).length;
  const weekStart = addDays(today, -weekdayIndex(today));
  const duesWeek = state.dues
    .filter((d) => !d.paid && d.userId === state.currentUserId)
    .reduce((s, d) => s + d.amount, 0);
  const myWork = state.events.filter(
    (e) =>
      e.createdBy === state.currentUserId &&
      eventDateKey(e.startTime) === today &&
      state.calendars.find((c) => c.id === e.calendarId)?.type === "WORK",
  );
  void weekStart;
  return `오늘 마감 투표 ${closingVotes}건 / 이번 주 납부 회비 ${duesWeek.toLocaleString()}원 / 오늘 내 업무 ${myWork.length}건`;
}

function suggestFree(state: AppState, cal: Calendar, around: string) {
  const start = startOfWeek(around);
  const slots: string[] = [];
  for (let d = 0; d < 7; d++) {
    const key = addDays(start, d);
    if (weekdayIndex(key) === 0 || weekdayIndex(key) === 6) continue;
    const busy = state.events.some(
      (e) =>
        eventDateKey(e.startTime) === key &&
        !e.isAllDay &&
        e.startTime < `${key}T13:00:00+09:00` &&
        e.endTime > `${key}T12:00:00+09:00` &&
        (cal.memberIds.includes(e.createdBy) || e.calendarId === cal.id),
    );
    if (!busy) slots.push(`${key} 12:00–13:00 점심 빈 시간`);
  }
  return slots.slice(0, 4);
}
