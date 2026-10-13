"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
import { CreateCalendarDialog } from "./create-calendar-dialog";
import { RenameCalendarButton } from "./rename-calendar-dialog";
import { CalendarSettings } from "./calendar-settings";
import { InviteDialog } from "./invite-dialog";
import { UpcomingPollBanner } from "./upcoming-poll";
import { TrialDecisionBanner, WriteLockBanner } from "./paid-gate";
import { PushEnableBanner } from "./push-enable-banner";
import { useSharedCalendar } from "./use-shared-calendar";
import { WeCalMark } from "./wecal-mark";
import { flushDueReminderPushes } from "@/lib/web-push-client";
import {
  dueReminderAlerts,
  dueTrialBillingAlerts,
  loadReminderAcks,
  saveReminderAcks,
} from "@/lib/reminder-alerts";
import { PROVIDER_LABEL } from "@/lib/auth-providers";
import { conflictGroups } from "@/lib/events";
import { eventDateKey, monthTitle } from "@/lib/format";
import { mergeCalendarEvents } from "@/lib/shared-state";
import {
  addDays,
  getHoliday,
  startOfWeek,
  todayKey,
  weekdayIndex,
} from "@/lib/korean-calendar";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { moveCalendarId, normalizeCalendarPrefs, sortByCalendarOrder } from "@/lib/calendar-prefs";
import { canCreateCalendarEvents, canInviteToCalendar, TYPE_LABEL, WORK_TYPE_LABEL } from "@/lib/types";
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
  const pathname = usePathname();
  const [state, setState] = useSharedCalendar(initial);
  const [active, setActive] = useState(() =>
    initial.calendars.some((calendar) => calendar.id === initialCalendarId)
      ? (initialCalendarId as string)
      : ALL_ID,
  );
  const [view, setView] = useState<"month" | "week">("month");
  const [year, setYear] = useState(() => Number(todayKey().slice(0, 4)));
  const [month, setMonth] = useState(() => Number(todayKey().slice(5, 7)));
  const [modal, setModal] = useState(false);
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const knownCalendarIds = useRef(new Set(initial.calendars.map((calendar) => calendar.id)));
  const prefsWrite = useRef(Promise.resolve());
  const prefsSeq = useRef(0);
  const latestPrefs = useRef<CalendarPrefs>(initial.calendarPrefs);
  const calendarPrefs = normalizeCalendarPrefs(
    state.calendars.map((calendar) => calendar.id),
    state.calendarPrefs,
  );
  const selectedCalendarIds = new Set(calendarPrefs.visibleIds);
  const orderedCalendars = sortByCalendarOrder(state.calendars, calendarPrefs.order);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteCalendarId, setInviteCalendarId] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTarget, setSettingsTarget] = useState(ALL_ID);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertId, setConvertId] = useState<string | null>(null);
  const today = todayKey();
  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7));
  const weekAnchor =
    year === todayYear && month === todayMonth
      ? today
      : `${year}-${String(month).padStart(2, "0")}-09`;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [ackedReminders, setAckedReminders] = useState<Set<string>>(new Set());
  const [acksReady, setAcksReady] = useState(false);
  const reminderQueue = acksReady
    ? [
        ...dueTrialBillingAlerts(state, nowMs, ackedReminders),
        ...dueReminderAlerts(state, nowMs, ackedReminders),
      ]
    : [];
  const reminderAlert = reminderQueue[0] ?? null;

  useEffect(() => {
    setAckedReminders(loadReminderAcks(state.currentUserId));
    setAcksReady(true);
  }, [state.currentUserId]);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const timer = window.setInterval(tick, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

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

  function goToday() {
    setYear(todayYear);
    setMonth(todayMonth);
  }

  async function persistLunar(showLunar: boolean) {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, showLunar },
    }));
    await fetch("/api/v1/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showLunar }),
    });
  }

  const inviteTargets = orderedCalendars;

  function goHome(event: MouseEvent<HTMLAnchorElement>) {
    setActive(ALL_ID);
    setSettingsOpen(false);
    setSettingsTarget(ALL_ID);
    setSelectedEventId(null);
    setModal(false);
    setInviteOpen(false);
    if (pathname === "/app" || pathname === "/app/") event.preventDefault();
  }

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

  async function convert() {
    if (!convertId) return;
    const res = await fetch(`/api/v1/calendars/${convertId}/convert`, { method: "POST" });
    const json = await res.json();
    if (json.state) setState(json.state);
    toast.success("동호회 모드로 무료 전환되었습니다. 이제 5명 이상 초대할 수 있습니다.");
    setConvertOpen(false);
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

  function saveCalendarPrefs(
    mutator: (prefs: CalendarPrefs, calendarIds: string[]) => CalendarPrefs,
  ) {
    const seq = ++prefsSeq.current;
    setState((prev) => {
      const calendarIds = prev.calendars.map((calendar) => calendar.id);
      const current = normalizeCalendarPrefs(calendarIds, prev.calendarPrefs);
      const next = normalizeCalendarPrefs(calendarIds, mutator(current, calendarIds));
      latestPrefs.current = next;
      return { ...prev, calendarPrefs: next };
    });
    prefsWrite.current = prefsWrite.current
      .catch(() => undefined)
      .then(async () => {
        if (seq !== prefsSeq.current) return;
        await fetch("/api/v1/calendar-prefs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(latestPrefs.current),
        });
      });
  }

  function toggleCalendarVisible(id: string, visible: boolean) {
    saveCalendarPrefs((prefs) => {
      const current = new Set(prefs.visibleIds);
      if (visible) current.add(id);
      else current.delete(id);
      return { ...prefs, visibleIds: [...current] };
    });
  }

  function reorderCalendars(fromId: string, toId: string) {
    saveCalendarPrefs((prefs) => ({
      ...prefs,
      order: moveCalendarId(prefs.order, fromId, toId),
    }));
  }

  function showAllCalendars() {
    saveCalendarPrefs((prefs, calendarIds) => ({
      ...prefs,
      visibleIds: calendarIds,
    }));
    setActive(ALL_ID);
  }

  function hideAllCalendars() {
    saveCalendarPrefs((prefs) => ({
      ...prefs,
      visibleIds: [],
    }));
    setActive(ALL_ID);
  }

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.refresh();
  }

  function handleCalendarCreated(nextState: AppState, calendarId: string) {
    knownCalendarIds.current.add(calendarId);
    let prefsToSave: CalendarPrefs | null = null;
    setState((prev) => {
      const calendarIds = nextState.calendars.map((calendar) => calendar.id);
      const prefs = normalizeCalendarPrefs(calendarIds, prev.calendarPrefs);
      if (!prefs.visibleIds.includes(calendarId)) prefs.visibleIds.push(calendarId);
      if (!prefs.order.includes(calendarId)) prefs.order.push(calendarId);
      latestPrefs.current = prefs;
      prefsToSave = prefs;
      return {
        ...nextState,
        calendarPrefs: prefs,
        events: mergeCalendarEvents(prev.events, nextState.events),
      };
    });
    void fetch("/api/v1/calendar-prefs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefsToSave ?? latestPrefs.current),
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
    setState((prev) => {
      const next = normalizeCalendarPrefs(
        prev.calendars.map((calendar) => calendar.id),
        prev.calendarPrefs,
      );
      latestPrefs.current = next;
      return { ...prev, calendarPrefs: next };
    });
  }, [state.calendars]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("invite") !== "1") return;
    openInvite();
    params.delete("invite");
    const next = params.toString();
    router.replace(next ? `/app?${next}` : "/app");
  }, [router]);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    void navigator.serviceWorker.register("/sw.js");
  }, []);

  const reminderNotifyKey = reminderAlert
    ? `${reminderAlert.eventId}:${reminderAlert.reminderKeys.join("|")}`
    : "";
  const reminderAlertRef = useRef(reminderAlert);
  reminderAlertRef.current = reminderAlert;

  useEffect(() => {
    const alert = reminderAlertRef.current;
    if (!alert || !reminderNotifyKey) return;
    void flushDueReminderPushes();
    setAckedReminders((current) => {
      const next = new Set(current);
      for (const key of alert.reminderKeys) next.add(key);
      saveReminderAcks(state.currentUserId, next);
      return next;
    });
  }, [reminderNotifyKey, state.currentUserId]);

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
        onSelectCalendar={setSettingsTarget}
        onLeave={(next) => {
          setState(next);
          setSettingsOpen(false);
          setSettingsTarget(ALL_ID);
          setActive(ALL_ID);
        }}
      />
      <EventModal
        key={`${modal ? "open" : "closed"}-${modalDate ?? "default"}`}
        open={modal}
        onOpenChange={setModal}
        state={state}
        activeCalendarId={active}
        overlayCalendarIds={orderedCalendars
          .filter((calendar) => selectedCalendarIds.has(calendar.id) && canCreateCalendarEvents(calendar))
          .map((calendar) => calendar.id)}
        initialDate={modalDate ?? today}
        onCreated={(next) => {
          setState((prev) => ({
            ...next,
            calendarPrefs: prev.calendarPrefs,
            events: mergeCalendarEvents(prev.events, next.events),
          }));
        }}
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
            <div className="min-w-0">
              <WeCalMark
                href="/app"
                onClick={goHome}
                subtitle="모임·그룹 특화 공유 캘린더"
                className="text-base font-bold"
                iconClassName="size-5"
              />
              <button type="button" className="text-[11px] text-muted-foreground" onClick={logout}>
                로그아웃
              </button>
            </div>
            <div className="flex items-center gap-1">
              <div className="flex rounded-lg bg-zinc-100 p-0.5 text-xs">
                <button
                  className={cn(
                    "whitespace-nowrap rounded-md px-2 py-1",
                    view === "month" && "bg-white shadow",
                  )}
                  onClick={() => setView("month")}
                >
                  월간
                </button>
                <button
                  className={cn(
                    "whitespace-nowrap rounded-md px-2 py-1",
                    view === "week" && "bg-white shadow",
                  )}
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
              onClick={setActive}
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
                  onClick={setActive}
                />
              ))}
            <CreateCalendarDialog
              compact
              onCreated={handleCalendarCreated}
            />
          </div>
        </header>
        <div className="space-y-3 p-3 pb-8 text-[12px]">
            <PushEnableBanner />
            <UpcomingPollBanner
              state={state}
              events={visibleEvents}
              today={today}
              onState={setState}
              onOpen={(event) => setSelectedEventId(event.id)}
            />
            {activeCal ? <WriteLockBanner calendar={activeCal} /> : null}
            {activeCal ? (
              <TrialDecisionBanner calendar={activeCal} userId={state.currentUserId} />
            ) : null}
            {active === ALL_ID
              ? orderedCalendars
                  .filter((calendar) => calendar.billingWriteLocked)
                  .map((calendar) => <WriteLockBanner key={calendar.id} calendar={calendar} />)
              : null}
            {active === ALL_ID
              ? orderedCalendars.map((calendar) => (
                  <TrialDecisionBanner
                    key={`trial-${calendar.id}`}
                    calendar={calendar}
                    userId={state.currentUserId}
                  />
                ))
              : null}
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => shiftMonth(-1)}>
                  이전
                </Button>
                <span className="whitespace-nowrap text-xs font-semibold">{monthTitle(year, month)}</span>
                <Button variant="outline" size="sm" onClick={() => shiftMonth(1)}>
                  다음
                </Button>
                <Button variant="ghost" size="sm" onClick={goToday}>
                  오늘
                </Button>
              </div>
              <label className="flex shrink-0 items-center gap-1 text-[11px]">
                <Switch
                  checked={state.settings.showLunar}
                  onCheckedChange={(value) => void persistLunar(Boolean(value))}
                />
                음력
              </label>
            </div>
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
                compact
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
      </div>

      {/* Desktop */}
      <div className="hidden min-h-screen lg:grid lg:grid-cols-[240px_1fr_288px]">
        <aside className="border-r bg-white p-4">
          <WeCalMark
            href="/app"
            onClick={goHome}
            subtitle="모임·그룹 특화 공유 캘린더"
            className="text-lg font-black tracking-tight"
            iconClassName="size-6"
          />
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
              설정에서 투표·회비·멤버·현황을 보고, 전체 요약은 겹칠 캘린더를 고릅니다.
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
                  <RenameCalendarButton calendar={calendar} onRenamed={setState} />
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
              <PushEnableBanner />
            </div>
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
              onCheckedChange={(v) => void persistLunar(Boolean(v))}
            />
            음력 표기
          </label>
          <AccountFooter state={state} onLogout={logout} />
        </aside>

        <main className="min-w-0 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-1 text-xl font-bold">
                <span className="min-w-0 truncate">
                  {active === ALL_ID ? "전체 요약" : activeCal?.name}
                </span>
                {activeCal ? <RenameCalendarButton calendar={activeCal} onRenamed={setState} /> : null}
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
              <Button variant="outline" size="sm" onClick={goToday}>
                오늘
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
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <UpcomingPollBanner
              state={state}
              events={visibleEvents}
              today={today}
              onState={setState}
              onOpen={(event) => setSelectedEventId(event.id)}
            />
            {activeCal ? <WriteLockBanner calendar={activeCal} /> : null}
            {activeCal ? (
              <TrialDecisionBanner calendar={activeCal} userId={state.currentUserId} />
            ) : null}
            {active === ALL_ID
              ? orderedCalendars
                  .filter((calendar) => calendar.billingWriteLocked)
                  .map((calendar) => <WriteLockBanner key={calendar.id} calendar={calendar} />)
              : null}
            {active === ALL_ID
              ? orderedCalendars.map((calendar) => (
                  <TrialDecisionBanner
                    key={`trial-desktop-${calendar.id}`}
                    calendar={calendar}
                    userId={state.currentUserId}
                  />
                ))
              : null}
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
        onCalendarId={setInviteCalendarId}
        onClose={() => setInviteOpen(false)}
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
