import { billingGate, paidFeatureDenied, parseBillingPlan } from "./billing-plans";
import { applyCalendarRoleChange } from "./member-roles";
import { normalizeCalendarPrefs, parseCalendarPrefs } from "./calendar-prefs";
import { isKakaoJsConfigured, isKakaoRestConfigured } from "./kakao-oauth";
import { applyRsvp, bulkCreate, displayTitle, nid, NO_POLL_TYPES, scopedSeriesEvents } from "./events";
import { addDays, dateKeyDiffDays, eventDateKey, isoOnDate } from "./korean-calendar";
import { UnauthorizedError } from "./api-session";
import { readSessionToken } from "./session";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import { sendPushToMembers } from "./push";
import { inviteJoinBlocked, toInvitePreviewEvent, type InvitePreview } from "./invite";
import { formatBankLine, splitBill, splitPokeMessage } from "./split-bill";
import {
  canCreateCalendarEvents,
  canDeleteCalendarEvents,
  canEditCalendarEvents,
  canRenameCalendar,
  coupleFullMessage,
  eventEditDeniedMessage,
  isOfficerRole,
  visibleMemberPhone,
  type AppState,
  type AttendanceStatus,
  type AuthProvider,
  type CalendarPrefs,
  type BulkCreateRequest,
  type BulkCreateResponse,
  type Calendar,
  type CalendarEvent,
  type CreateCalendarInput,
  type DuesRecord,
  type Improvement,
  type Member,
  type PollResponse,
  type Role,
  type SeriesScope,
  type UpdateEventInput,
} from "./types";

const WORKSPACE_SLUG = "wecal-demo";

function kstIso(value: string) {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}:${pick("second")}+09:00`;
}

async function getWorkspaceId() {
  const { data, error } = await getSupabase()
    .from("workspaces")
    .select("id")
    .eq("slug", WORKSPACE_SLUG)
    .single();
  if (error) throw new Error(`워크스페이스 조회 실패: ${error.message}`);
  return data.id as string;
}

function assertNoError(error: { message: string } | null, context: string) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

async function deliverPokePush(
  memberIds: string[],
  title: string,
  body: string,
  url?: string,
) {
  try {
    await sendPushToMembers(memberIds, { title, body, url });
  } catch {
    // 콕콕 기록은 남기고 푸시 실패는 무시한다.
  }
}

export async function getAppState(): Promise<AppState> {
  if (!isSupabaseConfigured()) return memory.getState();

  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const [
    membersResult,
    calendarsResult,
    calendarMembersResult,
    eventsResult,
    responsesResult,
    duesResult,
    notificationsResult,
    remindersResult,
    settingsResult,
    accountsResult,
    expensesResult,
    improvementsResult,
  ] = await Promise.all([
    supabase
      .from("members")
      .select("id,name,is_me,phone")
      .eq("workspace_id", workspaceId)
      .order("created_at"),
    supabase
      .from("calendars")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at"),
    supabase.from("calendar_members").select("calendar_id,member_id,role"),
    supabase
      .from("events")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("start_time"),
    supabase.from("poll_responses").select("*").order("responded_at"),
    supabase.from("dues_records").select("*").order("month"),
    supabase
      .from("notifications")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false }),
    supabase.from("event_reminders").select("*").order("offset_minutes", {
      ascending: false,
    }),
    supabase
      .from("workspace_settings")
      .select("show_lunar,billing_plan")
      .eq("workspace_id", workspaceId)
      .single(),
    supabase
      .from("accounts")
      .select("member_id,provider,session_token,kakao_id,calendar_prefs,trial_used_at,first_paid_at"),
    supabase.from("dues_expenses").select("*").order("spent_on", { ascending: false }),
    supabase
      .from("improvements")
      .select("id,title,body,created_by,created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false }),
  ]);

  assertNoError(membersResult.error, "멤버 조회 실패");
  assertNoError(calendarsResult.error, "캘린더 조회 실패");
  assertNoError(calendarMembersResult.error, "캘린더 멤버 조회 실패");
  assertNoError(eventsResult.error, "일정 조회 실패");
  assertNoError(responsesResult.error, "투표 조회 실패");
  assertNoError(duesResult.error, "회비 조회 실패");
  assertNoError(notificationsResult.error, "알림 조회 실패");
  assertNoError(remindersResult.error, "사전 알림 조회 실패");
  assertNoError(settingsResult.error, "설정 조회 실패");
  assertNoError(accountsResult.error, "계정 조회 실패");
  assertNoError(expensesResult.error, "회비 사용 이력 조회 실패");
  assertNoError(improvementsResult.error, "개선 제안 조회 실패");

  const accounts = accountsResult.data ?? [];
  const token = await readSessionToken();
  const sessionAccount = token
    ? accounts.find((account) => account.session_token === token)
    : undefined;
  if (!sessionAccount?.member_id) {
    throw new UnauthorizedError();
  }
  const viewerId = sessionAccount.member_id as string;
  const providerByMember = new Map(
    accounts.map((account) => [account.member_id, account.provider as AuthProvider]),
  );
  const kakaoByMember = new Set(
    accounts.filter((account) => account.kakao_id).map((account) => account.member_id),
  );

  const links = calendarMembersResult.data ?? [];
  const calendars: Calendar[] = (calendarsResult.data ?? []).map((row) => {
    const memberships = links.filter((link) => link.calendar_id === row.id);
    const mine = memberships.find((link) => link.member_id === viewerId);
    const memberRoles = Object.fromEntries(
      memberships.map((link) => [link.member_id, (link.role ?? "MEMBER") as Calendar["role"]]),
    );
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      color: row.color,
      role: (mine?.role ?? "VIEWER") as Calendar["role"],
      canWrite: row.can_write,
      isIcal: row.is_ical,
      memberIds: memberships.map((link) => link.member_id),
      memberRoles,
      duesAmount: row.dues_amount ?? undefined,
      kyeRecipientMonth: row.kye_recipient_month ?? undefined,
      kyeRecipientId: row.kye_recipient_id ?? undefined,
      kyeDay: row.kye_day ?? undefined,
      icalUrl: row.ical_url ?? undefined,
      shareDuesHistory: Boolean(row.share_dues_history),
      shareMemberPhones: Boolean(row.share_member_phones),
      bankName: row.bank_name ?? undefined,
      bankAccount: row.bank_account ?? undefined,
      bankHolder: row.bank_holder ?? undefined,
      billingPlan: row.billing_lapsed_at ? null : parseBillingPlan(row.billing_plan),
      billingCardLabel: row.billing_card_label ?? undefined,
      billingNextChargeAt: row.billing_next_charge_at ?? undefined,
      billingLastChargedAt: row.billing_last_charged_at ?? undefined,
      billingTrialStartedAt: row.billing_trial_started_at ?? undefined,
      billingCancelAt: row.billing_cancel_at ?? undefined,
      billingWriteLocked: Boolean(row.billing_write_locked),
    };
  }).filter((calendar) => calendar.memberIds.includes(viewerId));
  const calendarIds = new Set(calendars.map((calendar) => calendar.id));
  const visibleMemberIds = new Set<string>([viewerId]);
  for (const calendar of calendars) {
    for (const memberId of calendar.memberIds) visibleMemberIds.add(memberId);
  }
  const members: Member[] = (membersResult.data ?? [])
    .filter((row) => visibleMemberIds.has(row.id as string))
    .map((row) => ({
      id: row.id,
      name: row.name,
      isMe: row.id === viewerId,
      provider: providerByMember.get(row.id),
      kakaoAuthenticated: kakaoByMember.has(row.id),
      phone: (row.phone as string | null) ?? undefined,
    }));
  const events: CalendarEvent[] = (eventsResult.data ?? [])
    .filter((row) => calendarIds.has(row.calendar_id as string))
    .map((row) => {
    const calendar = calendars.find((item) => item.id === row.calendar_id);
    const event: CalendarEvent = {
    id: row.id,
    calendarId: row.calendar_id,
    title: row.title,
    startTime: kstIso(row.start_time),
    endTime: kstIso(row.end_time),
    isAllDay: row.is_all_day,
    location: row.location ?? undefined,
    workType: row.work_type,
    visibility: row.visibility,
    hasPoll: row.has_poll,
    pollId: row.poll_id ?? undefined,
    capacityLimit: row.capacity_limit,
    allowWaitlist: row.allow_waitlist,
    allowGuest: row.allow_guest,
    isKyeDay: row.is_kye_day,
    showDday: Boolean(row.show_dday),
    bulkGroupId: row.bulk_group_id ?? undefined,
    crossPostGroupId: row.cross_post_group_id ?? undefined,
    createdBy: row.created_by,
    recurrenceNote: row.recurrence_note ?? undefined,
    updatedAt: row.updated_at ?? row.created_at ?? undefined,
    };
    return {
      ...event,
      title: displayTitle(event, viewerId, calendar?.type ?? "PERSONAL"),
    };
  });
  const eventIds = new Set(events.map((event) => event.id));
  const responses: PollResponse[] = (responsesResult.data ?? [])
    .filter((row) => eventIds.has(row.event_id as string))
    .map((row) => ({
    pollId: row.poll_id,
    eventId: row.event_id,
    userId: row.user_id,
    status: row.status,
    guestCount: row.guest_count,
  }));
  let hiddenCount = 0;
  const dues: DuesRecord[] = (duesResult.data ?? [])
    .filter((row) => calendarIds.has(row.calendar_id as string))
    .map((row) => {
    const calendar = calendars.find((item) => item.id === row.calendar_id);
    const officer = calendar?.role === "OWNER" || calendar?.role === "ADMIN";
    const hidden = !officer && !row.paid && row.user_id !== viewerId;
    hiddenCount += hidden ? 1 : 0;
    return {
      calendarId: row.calendar_id,
      month: row.month,
      userId: hidden ? `hidden:${hiddenCount}` : row.user_id,
      paid: row.paid,
      amount: row.amount,
      matchedFrom: hidden ? undefined : (row.matched_from ?? undefined),
    };
  });
  const expenses = (expensesResult.data ?? [])
    .filter((row) => {
      const calendar = calendars.find((item) => item.id === row.calendar_id);
      const officer = calendar?.role === "OWNER" || calendar?.role === "ADMIN";
      return officer || Boolean(calendar?.shareDuesHistory);
    })
    .map((row) => ({
      id: row.id,
      calendarId: row.calendar_id,
      title: row.title,
      amount: row.amount,
      spentOn: String(row.spent_on).slice(0, 10),
      memo: row.memo ?? undefined,
      createdBy: row.created_by,
    }));
  const improvements: Improvement[] = (improvementsResult.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    createdBy: row.created_by,
    createdAt: row.created_at,
  }));

  return {
    currentUserId: viewerId,
    members: members.map((member) => ({
      ...member,
      phone: visibleMemberPhone(viewerId, member, calendars),
    })),
    kakao: {
      jsConfigured: isKakaoJsConfigured(),
      restConfigured: isKakaoRestConfigured(),
      authenticated: kakaoByMember.has(viewerId),
    },
    calendars,
    events,
    responses,
    dues,
    expenses,
    improvements,
    trialUsed: Boolean(
      accounts.find((account) => account.member_id === viewerId)?.trial_used_at,
    ),
    firstPaymentUsed:
      Boolean(accounts.find((account) => account.member_id === viewerId)?.first_paid_at) ||
      calendars.some((calendar) => Boolean(calendar.billingLastChargedAt)),
    notifications: (notificationsResult.data ?? [])
      .filter((row) => !row.calendar_id || calendarIds.has(row.calendar_id as string))
      .map((row) => ({
      id: row.id,
      channel: row.channel,
      message: row.message,
      createdAt: row.created_at,
      calendarId: row.calendar_id,
      title: row.title,
    })),
    reminders: (remindersResult.data ?? [])
      .filter((row) => eventIds.has(row.event_id as string))
      .map((row) => ({
      eventId: row.event_id,
      offsetMinutes: row.offset_minutes,
      channel: row.channel,
      sentAt: row.sent_at ?? undefined,
    })),
    settings: {
      showLunar: settingsResult.data?.show_lunar ?? true,
      billingPlan: parseBillingPlan(settingsResult.data?.billing_plan),
    },
    calendarPrefs: normalizeCalendarPrefs(
      calendars.map((calendar) => calendar.id),
      parseCalendarPrefs(sessionAccount?.calendar_prefs),
    ),
  };
}

function eventRow(event: CalendarEvent, workspaceId: string) {
  return {
    id: event.id,
    workspace_id: workspaceId,
    calendar_id: event.calendarId,
    title: event.title,
    start_time: event.startTime,
    end_time: event.endTime,
    is_all_day: event.isAllDay,
    location: event.location ?? null,
    work_type: event.workType ?? null,
    visibility: event.visibility,
    has_poll: event.hasPoll,
    poll_id: event.pollId ?? null,
    capacity_limit: event.capacityLimit ?? null,
    allow_waitlist: event.allowWaitlist ?? false,
    allow_guest: event.allowGuest ?? false,
    is_kye_day: event.isKyeDay ?? false,
    show_dday: event.showDday ?? false,
    bulk_group_id: event.bulkGroupId ?? null,
    cross_post_group_id: event.crossPostGroupId ?? null,
    created_by: event.createdBy,
    recurrence_note: event.recurrenceNote ?? null,
  };
}

export async function bulkCreateApp(req: BulkCreateRequest): Promise<{
  response: BulkCreateResponse;
  status: number;
}> {
  if (!isSupabaseConfigured()) {
    const result = memory.bulkCreateFromRequest(req);
    return { response: result.response, status: result.status };
  }

  const state = await getAppState();
  const result = bulkCreate(state, req, state.currentUserId);
  if (result.response.created_count === 0) {
    return { response: result.response, status: result.status };
  }

  const createdIds = new Set(result.response.events.map((event) => event.id));
  const created = result.state.events.filter((event) => createdIds.has(event.id));
  const workspaceId = await getWorkspaceId();
  const { error } = await getSupabase()
    .from("events")
    .insert(created.map((event) => eventRow(event, workspaceId)));
  if (error) {
    return {
      status: 400,
      response: {
        success: false,
        created_count: 0,
        cross_post_group_id: null,
        bulk_group_id: null,
        partial_failures: [{ calendar_id: "", reason: error.message }],
        events: [],
      },
    };
  }
  const reminders = result.state.reminders.filter((reminder) =>
    createdIds.has(reminder.eventId),
  );
  if (reminders.length) {
    const reminderInsert = await getSupabase().from("event_reminders").insert(
      reminders.map((reminder) => ({
        event_id: reminder.eventId,
        offset_minutes: reminder.offsetMinutes,
        channel: reminder.channel,
      })),
    );
    if (reminderInsert.error) {
      await getSupabase().from("events").delete().in("id", [...createdIds]);
      return {
        status: 400,
        response: {
          success: false,
          created_count: 0,
          cross_post_group_id: null,
          bulk_group_id: null,
          partial_failures: [
            { calendar_id: "", reason: reminderInsert.error.message },
          ],
          events: [],
        },
      };
    }
  }
  return { response: result.response, status: result.status };
}

function parseClock(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export async function updateEventApp(eventId: string, input: UpdateEventInput) {
  const title = input.title.trim();
  if (!title) return { error: "제목을 입력해 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { error: "날짜를 다시 선택해 주세요." };
  }
  const startClock = input.isAllDay ? { hour: 9, minute: 0 } : parseClock(input.start);
  const endClock = input.isAllDay ? { hour: 18, minute: 0 } : parseClock(input.end);
  if (!startClock || !endClock) return { error: "시작과 끝 시각을 확인해 주세요." };
  const startTime = isoOnDate(input.date, startClock.hour, startClock.minute);
  const endTime = isoOnDate(input.date, endClock.hour, endClock.minute);
  if (endTime <= startTime) return { error: "끝나는 시각이 시작보다 뒤여야 합니다." };

  const current = isSupabaseConfigured() ? await getAppState() : memory.getState();
  const event = current.events.find((item) => item.id === eventId);
  if (!event) return { error: "일정을 찾을 수 없습니다." };
  const calendar = current.calendars.find((item) => item.id === event.calendarId);
  if (!calendar || !canEditCalendarEvents(calendar)) {
    return { error: eventEditDeniedMessage(calendar) };
  }
  if (input.updatedAt && event.updatedAt && input.updatedAt !== event.updatedAt) {
    return {
      error: "다른 멤버가 먼저 수정했습니다.",
      conflict: true as const,
      state: current,
    };
  }

  const scope: SeriesScope = input.scope ?? "this";
  const targets = scopedSeriesEvents(current, event, scope);
  const dayDelta = dateKeyDiffDays(eventDateKey(event.startTime), input.date);
  const [sh, sm] = startTime.slice(11, 16).split(":").map(Number);
  const [eh, em] = endTime.slice(11, 16).split(":").map(Number);
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return memory.updateEvent(
      eventId,
      {
        title,
        location: input.location?.trim() || undefined,
        startTime,
        endTime,
        isAllDay: input.isAllDay,
        hasPoll: input.hasPoll,
        capacityLimit: input.hasPoll ? (input.capacityLimit ?? null) : null,
        allowWaitlist: Boolean(input.hasPoll && input.allowWaitlist),
        allowGuest: Boolean(input.hasPoll && input.allowGuest),
        workType: input.workType,
        visibility: input.visibility,
        showDday: Boolean(input.showDday),
        updatedAt: now,
      },
      scope,
    );
  }

  const supabase = getSupabase();
  for (const target of targets) {
    const nextDate = addDays(eventDateKey(target.startTime), dayDelta);
    const nextStart = isoOnDate(nextDate, sh, sm);
    const nextEnd = isoOnDate(nextDate, eh, em);
    const hasPoll = NO_POLL_TYPES.includes(calendar.type) ? false : Boolean(input.hasPoll);
    const pollId = hasPoll ? target.pollId ?? nid("poll") : null;
    let query = supabase
      .from("events")
      .update({
        title,
        location: input.location?.trim() || null,
        start_time: nextStart,
        end_time: nextEnd,
        is_all_day: input.isAllDay,
        has_poll: hasPoll,
        poll_id: pollId,
        capacity_limit: hasPoll ? (input.capacityLimit ?? null) : null,
        allow_waitlist: hasPoll && Boolean(input.allowWaitlist),
        allow_guest: hasPoll && Boolean(input.allowGuest),
        work_type: calendar.type === "WORK" ? (input.workType ?? null) : null,
        visibility: input.visibility ?? target.visibility,
        show_dday: Boolean(input.showDday),
        updated_at: now,
      })
      .eq("id", target.id);
    if (input.updatedAt && target.id === eventId) {
      query = query.eq("updated_at", input.updatedAt);
    }
    const { data, error } = await query.select("id");
    assertNoError(error, "일정 수정 실패");
    if (input.updatedAt && target.id === eventId && (!data || data.length === 0)) {
      return {
        error: "다른 멤버가 먼저 수정했습니다.",
        conflict: true as const,
        state: await getAppState(),
      };
    }
  }
  return { ok: true as const, state: await getAppState() };
}

export async function deleteEventApp(eventId: string, scope: SeriesScope = "this") {
  if (!isSupabaseConfigured()) {
    return memory.deleteEvent(eventId, scope);
  }

  const state = await getAppState();
  const event = state.events.find((item) => item.id === eventId);
  if (!event) return { error: "일정을 찾을 수 없습니다." };
  const calendar = state.calendars.find((item) => item.id === event.calendarId);
  if (!calendar || !canDeleteCalendarEvents(calendar)) {
    return { error: "이 캘린더에서는 일정을 삭제할 수 없습니다." };
  }
  const ids = scopedSeriesEvents(state, event, scope).map((item) => item.id);

  const supabase = getSupabase();
  const responses = await supabase.from("poll_responses").delete().in("event_id", ids);
  assertNoError(responses.error, "참석 응답 삭제 실패");
  const reminders = await supabase.from("event_reminders").delete().in("event_id", ids);
  assertNoError(reminders.error, "알림 삭제 실패");
  const { error } = await supabase.from("events").delete().in("id", ids);
  assertNoError(error, "일정 삭제 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function rsvpApp(
  eventId: string,
  status: AttendanceStatus,
  guestCount = 0,
) {
  if (!isSupabaseConfigured()) {
    const result = memory.rsvp(eventId, status, guestCount);
    if (result.promoted) {
      const event = memory.getState().events.find((item) => item.id === eventId);
      await deliverPokePush(
        [result.promoted.userId],
        "대기 승격",
        `🎉 자리가 나서 [${event?.title ?? "일정"}] 참석이 확정되었습니다.`,
        `/app?calendar=${event?.calendarId ?? ""}`,
      );
    }
    return { ...result, state: memory.getState() };
  }

  const before = await getAppState();
  const result = applyRsvp(
    before,
    eventId,
    before.currentUserId,
    status,
    guestCount,
  );
  if (result.error) return result;

  const changedResponses = result.state.responses.filter(
    (response) =>
      response.eventId === eventId &&
      (response.userId === before.currentUserId ||
        response.userId === result.promoted?.userId),
  );
  const { error } = await getSupabase().from("poll_responses").upsert(
    changedResponses.map((response) => ({
      event_id: response.eventId,
      poll_id: response.pollId,
      user_id: response.userId,
      status: response.status,
      guest_count: response.guestCount,
      responded_at: new Date().toISOString(),
    })),
    { onConflict: "event_id,user_id" },
  );
  assertNoError(error, "참석 응답 저장 실패");

  const added = result.state.notifications.filter(
    (notification) =>
      !before.notifications.some((existing) => existing.id === notification.id),
  );
  if (added.length) {
    const workspaceId = await getWorkspaceId();
    const insert = await getSupabase().from("notifications").insert(
      added.map((notification) => ({
        id: notification.id,
        workspace_id: workspaceId,
        channel: notification.channel,
        message: notification.message,
        created_at: notification.createdAt,
        calendar_id: notification.calendarId,
        title: notification.title,
      })),
    );
    assertNoError(insert.error, "승격 알림 저장 실패");
  }
  if (result.promoted) {
    const event = before.events.find((item) => item.id === eventId);
    await deliverPokePush(
      [result.promoted.userId],
      "대기 승격",
      `🎉 자리가 나서 [${event?.title ?? "일정"}] 참석이 확정되었습니다.`,
      `/app?calendar=${event?.calendarId ?? ""}`,
    );
  }
  return { ...result, state: result.state };
}

export async function pokeApp(calendarId: string, userId: string) {
  if (!isSupabaseConfigured()) {
    const result = memory.poke(calendarId, userId);
    if (!("error" in result) && result.message) {
      await deliverPokePush([userId], "회비 미납 콕콕", result.message, `/app?calendar=${calendarId}`);
    }
    return { ...result, state: memory.getState() };
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  const member = state.members.find((item) => item.id === userId);
  if (!calendar || !member) return { error: "대상을 찾을 수 없습니다" };
  if (calendar.role !== "OWNER" && calendar.role !== "ADMIN") {
    return { error: "방장과 부관리자만 미납자에게 콕콕 찌르기를 보낼 수 있습니다", state };
  }
  const denied = paidFeatureDenied(calendar);
  if (denied) return { error: denied, state };
  const unpaid = state.dues.some(
    (record) =>
      record.calendarId === calendarId &&
      record.userId === userId &&
      !record.paid &&
      record.month === "2026-10",
  );
  if (!unpaid) return { error: "이번 달 미납자가 아닙니다", state };
  const workspaceId = await getWorkspaceId();
  const message = `💌 회비 미납 콕콕. 총무님이 입금을 기다리고 있어요! [원클릭 송금하기] (${member.name})`;
  const { error } = await getSupabase().from("notifications").insert({
    id: nid("ntf"),
    workspace_id: workspaceId,
    channel: "PUSH",
    calendar_id: calendarId,
    created_at: new Date().toISOString(),
    title: "콕 찌르기",
    message,
  });
  assertNoError(error, "콕 찌르기 저장 실패");
  await deliverPokePush([userId], "회비 미납 콕콕", message, `/app?calendar=${calendarId}`);
  return { message, state: await getAppState() };
}

export async function pokePollApp(eventId: string) {
  if (!isSupabaseConfigured()) {
    const result = memory.pokePoll(eventId);
    if (!("error" in result) && result.recipientIds.length > 0) {
      const event = memory.getState().events.find((item) => item.id === eventId);
      await deliverPokePush(
        result.recipientIds,
        "투표 콕콕 찌르기",
        `⏰ [${event?.title ?? "일정"} 투표] 아직 투표하지 않으셨어요. 참석 여부를 체크해 주세요!`,
        `/app?calendar=${event?.calendarId ?? ""}`,
      );
    }
    return { ...result, state: memory.getState() };
  }

  const state = await getAppState();
  const event = state.events.find((item) => item.id === eventId);
  if (!event?.hasPoll) {
    return { error: "투표 일정을 찾을 수 없습니다", state };
  }
  const calendar = state.calendars.find(
    (item) => item.id === event.calendarId,
  );
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다", state };
  const denied = paidFeatureDenied(calendar);
  if (denied) return { error: denied, state };

  const responded = new Set(
    state.responses
      .filter((response) => response.eventId === eventId)
      .map((response) => response.userId),
  );
  const recipients = calendar.memberIds.filter(
    (memberId) =>
      memberId !== state.currentUserId && !responded.has(memberId),
  );
  if (recipients.length === 0) {
    return { pokedCount: 0, names: [], state };
  }

  const workspaceId = await getWorkspaceId();
  const createdAt = new Date().toISOString();
  const names = recipients.map(
    (id) => state.members.find((member) => member.id === id)?.name ?? id,
  );
  const { error } = await getSupabase().from("notifications").insert(
    recipients.map((memberId, index) => ({
      id: nid("ntf"),
      workspace_id: workspaceId,
      channel: "PUSH",
      calendar_id: calendar.id,
      created_at: createdAt,
      title: "투표 콕콕 찌르기",
      message: `⏰ [${event.title} 투표] ${names[index]}님, 아직 투표하지 않으셨어요. 참석 여부를 체크해 주세요!`,
    })),
  );
  assertNoError(error, "투표 콕콕 찌르기 저장 실패");
  await deliverPokePush(
    recipients,
    "투표 콕콕 찌르기",
    `⏰ [${event.title} 투표] 아직 투표하지 않으셨어요. 참석 여부를 체크해 주세요!`,
    `/app?calendar=${calendar.id}`,
  );
  return {
    pokedCount: recipients.length,
    names,
    state: await getAppState(),
  };
}

export async function markPaidApp(
  calendarId: string,
  userId: string,
  source: string,
) {
  if (!isSupabaseConfigured()) {
    memory.markPaid(calendarId, userId, source);
    return;
  }
  const { error } = await getSupabase()
    .from("dues_records")
    .update({
      paid: true,
      matched_from: source,
      updated_at: new Date().toISOString(),
    })
    .eq("calendar_id", calendarId)
    .eq("user_id", userId)
    .eq("month", "2026-10");
  assertNoError(error, "회비 저장 실패");
}

export async function matchNames(names: string[]) {
  const state = await getAppState();
  return state.members.filter((member) =>
    names.some(
      (name) =>
        member.name.replace(/\s/g, "").includes(name.replace(/\s/g, "")) ||
        name.includes(member.name),
    ),
  );
}

export async function inviteMemberApp(calendarId: string, name: string) {
  if (!isSupabaseConfigured()) {
    return { ...memory.inviteMember(calendarId, name), state: memory.getState() };
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더 없음", state };
  const coupleFull = coupleFullMessage(calendar);
  if (coupleFull) return { error: coupleFull, state };
  if (calendar.type === "SMALL" && calendar.memberIds.length >= 4) {
    return { needsConvert: true as const, calendarId, state };
  }
  const gate = billingGate(calendar);
  if (gate) return { ...gate, state };
  let member = state.members.find((item) => item.name === name);
  if (!member) {
    member = { id: nid("user"), name };
    const workspaceId = await getWorkspaceId();
    const { error } = await getSupabase().from("members").insert({
      id: member.id,
      workspace_id: workspaceId,
      name: member.name,
      is_me: false,
    });
    assertNoError(error, "멤버 저장 실패");
  }
  if (calendar.memberIds.includes(member.id)) {
    return { error: "이미 멤버입니다", state: await getAppState() };
  }
  await getSupabase()
    .from("calendar_departures")
    .delete()
    .eq("calendar_id", calendarId)
    .eq("member_id", member.id);
  const { error } = await getSupabase().from("calendar_members").insert({
    calendar_id: calendarId,
    member_id: member.id,
    role: "MEMBER",
  });
  assertNoError(error, "초대 저장 실패");
  return { ok: true as const, member, state: await getAppState() };
}

export async function createCalendarApp(input: CreateCalendarInput) {
  const name = input.name.trim();
  if (!name) return { error: "캘린더 이름을 입력해 주세요" };
  if (!/^#[0-9a-fA-F]{6}$/.test(input.color)) {
    return { error: "올바른 캘린더 색상을 선택해 주세요" };
  }
  if (!isSupabaseConfigured()) {
    return memory.createCalendar({ ...input, name });
  }

  const viewer = await getAppState();
  const workspaceId = await getWorkspaceId();
  const calendarId = nid("cal");
  const calendarInsert = await getSupabase().from("calendars").insert({
    id: calendarId,
    workspace_id: workspaceId,
    name,
    type: input.type,
    color: input.color,
    role: "OWNER",
    can_write: true,
    is_ical: false,
  });
  assertNoError(calendarInsert.error, "캘린더 저장 실패");

  const memberInsert = await getSupabase().from("calendar_members").insert({
    calendar_id: calendarId,
    member_id: viewer.currentUserId,
    role: "OWNER",
  });
  if (memberInsert.error) {
    await getSupabase().from("calendars").delete().eq("id", calendarId);
    throw new Error(`캘린더 멤버 저장 실패: ${memberInsert.error.message}`);
  }
  const state = await getAppState();
  return {
    calendar: state.calendars.find((calendar) => calendar.id === calendarId),
    state,
  };
}

export async function renameCalendarApp(calendarId: string, rawName: string) {
  const name = rawName.trim();
  if (!name) return { error: "캘린더 이름을 입력해 주세요" };
  if (name.length > 40) return { error: "캘린더 이름은 40자까지 입력할 수 있습니다" };

  if (!isSupabaseConfigured()) {
    return memory.renameCalendar(calendarId, name);
  }

  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다" };
  if (!canRenameCalendar(calendar)) {
    return { error: "방장과 부관리자만 캘린더 이름을 바꿀 수 있습니다" };
  }
  const { error } = await getSupabase().from("calendars").update({ name }).eq("id", calendarId);
  assertNoError(error, "캘린더 이름 저장 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function convertToClubApp(calendarId: string) {
  if (!isSupabaseConfigured()) {
    return { ...memory.convertToClub(calendarId), state: memory.getState() };
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더 없음", state };
  if (calendar.type !== "SMALL") {
    return { error: "소모임만 전환할 수 있습니다", state };
  }
  const { error } = await getSupabase()
    .from("calendars")
    .update({
      type: "CLUB",
      name: calendar.name.replace("4인", "클럽"),
      color: "#ca8a04",
    })
    .eq("id", calendarId);
  assertNoError(error, "동호회 전환 저장 실패");
  return { ok: true, state: await getAppState() };
}

export async function setCalendarPrefsApp(prefs: CalendarPrefs) {
  const state = await getAppState();
  const next = normalizeCalendarPrefs(
    state.calendars.map((calendar) => calendar.id),
    prefs,
  );
  if (!isSupabaseConfigured()) {
    memory.setCalendarPrefs(next);
    return { prefs: next, state: memory.getState() };
  }
  const token = await readSessionToken();
  if (!token) return { error: "로그인이 필요합니다.", state };
  const { error } = await getSupabase()
    .from("accounts")
    .update({ calendar_prefs: next })
    .eq("session_token", token);
  assertNoError(error, "캘린더 순서 저장 실패");
  return { prefs: next, state: await getAppState() };
}

export async function setShowLunarApp(showLunar: boolean) {
  if (!isSupabaseConfigured()) {
    memory.setShowLunar(showLunar);
    return memory.getState().settings;
  }
  await getAppState();
  const workspaceId = await getWorkspaceId();
  const { error } = await getSupabase()
    .from("workspace_settings")
    .update({ show_lunar: showLunar, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  assertNoError(error, "설정 저장 실패");
  return { showLunar };
}

function duesOfficer(role: string | undefined) {
  return role === "OWNER" || role === "ADMIN";
}

export async function setMemberRoleApp(calendarId: string, memberId: string, role: Role) {
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다", state };
  const result = applyCalendarRoleChange(calendar, state.currentUserId, memberId, role);
  if ("error" in result) return { error: result.error, state };
  if (!isSupabaseConfigured()) {
    return memory.setMemberRole(calendarId, memberId, role);
  }
  if (role === "OWNER") {
    const previousOwners = calendar.memberIds.filter(
      (id) => (calendar.memberRoles?.[id] ?? (id === state.currentUserId ? calendar.role : "MEMBER")) === "OWNER",
    );
    if (previousOwners.length) {
      const demote = await getSupabase()
        .from("calendar_members")
        .update({ role: "ADMIN" })
        .eq("calendar_id", calendarId)
        .in("member_id", previousOwners);
      assertNoError(demote.error, "이전 방장 권한 저장 실패");
    }
  }
  const { error } = await getSupabase()
    .from("calendar_members")
    .update({ role })
    .eq("calendar_id", calendarId)
    .eq("member_id", memberId);
  assertNoError(error, "멤버 권한 저장 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function requirePaidOfficerCalendar(calendarId: string) {
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다", state };
  if (!isOfficerRole(calendar.role)) {
    return { error: "방장과 부관리자만 이 기능을 쓸 수 있습니다", state };
  }
  const denied = paidFeatureDenied(calendar);
  if (denied) return { error: denied, state };
  return { calendar, state };
}

export async function pokeUnpaidApp(calendarId: string) {
  if (!isSupabaseConfigured()) {
    const result = memory.pokeUnpaid(calendarId);
    if (!("error" in result) && result.recipientIds.length > 0) {
      await deliverPokePush(
        result.recipientIds,
        "회비 미납 콕콕",
        "💌 이번 달 회비 입금을 기다리고 있어요.",
        `/app?calendar=${calendarId}`,
      );
    }
    return { ...result, state: memory.getState() };
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar || !duesOfficer(calendar.role)) {
    return { error: "방장과 부관리자만 미납자에게 콕콕 찌르기를 보낼 수 있습니다", state };
  }
  const denied = paidFeatureDenied(calendar);
  if (denied) return { error: denied, state };
  const unpaid = state.dues.filter(
    (record) =>
      record.calendarId === calendarId &&
      record.month === "2026-10" &&
      !record.paid &&
      !record.userId.startsWith("hidden:"),
  );
  if (unpaid.length === 0) {
    return { pokedCount: 0, names: [] as string[], state };
  }
  const names = unpaid.map(
    (record) => state.members.find((member) => member.id === record.userId)?.name ?? record.userId,
  );
  const createdAt = new Date().toISOString();
  const workspaceId = await getWorkspaceId();
  const { error } = await getSupabase().from("notifications").insert(
    unpaid.map((record, index) => ({
      id: nid("ntf"),
      workspace_id: workspaceId,
      channel: "PUSH",
      calendar_id: calendarId,
      created_at: createdAt,
      title: "회비 미납 콕콕",
      message: `💌 회비 미납 콕콕. ${names[index]}님, 이번 달 회비 입금을 기다리고 있어요. [원클릭 송금하기]`,
    })),
  );
  assertNoError(error, "미납 콕콕 저장 실패");
  await deliverPokePush(
    unpaid.map((record) => record.userId),
    "회비 미납 콕콕",
    "💌 이번 달 회비 입금을 기다리고 있어요.",
    `/app?calendar=${calendarId}`,
  );
  return { pokedCount: unpaid.length, names, state: await getAppState() };
}

export async function addDuesExpenseApp(input: {
  calendarId: string;
  title: string;
  amount: number;
  spentOn: string;
  memo?: string;
}) {
  const title = input.title.trim();
  if (!title || title.length > 80) return { error: "사용 내역은 1자에서 80자까지 입력해 주세요" };
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    return { error: "사용 금액을 입력해 주세요" };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.spentOn)) {
    return { error: "사용일을 선택해 주세요" };
  }
  if (!isSupabaseConfigured()) {
    return memory.addDuesExpense({
      calendarId: input.calendarId,
      title,
      amount: input.amount,
      spentOn: input.spentOn,
      memo: input.memo?.trim() || undefined,
    });
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === input.calendarId);
  if (!calendar || !duesOfficer(calendar.role)) {
    return { error: "방장과 부관리자만 사용 이력을 기록할 수 있습니다", state };
  }
  const { error } = await getSupabase().from("dues_expenses").insert({
    id: nid("exp"),
    calendar_id: input.calendarId,
    title,
    amount: input.amount,
    spent_on: input.spentOn,
    memo: input.memo?.trim() || null,
    created_by: state.currentUserId,
  });
  assertNoError(error, "회비 사용 이력 저장 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function setShareDuesHistoryApp(calendarId: string, share: boolean) {
  if (!isSupabaseConfigured()) return memory.setShareDuesHistory(calendarId, share);
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar || !duesOfficer(calendar.role)) {
    return { error: "방장과 부관리자만 공개 범위를 바꿀 수 있습니다", state };
  }
  const { error } = await getSupabase()
    .from("calendars")
    .update({ share_dues_history: share })
    .eq("id", calendarId);
  assertNoError(error, "회비 공개 설정 저장 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function setShareMemberPhonesApp(calendarId: string, share: boolean) {
  if (!isSupabaseConfigured()) return memory.setShareMemberPhones(calendarId, share);
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar || calendar.type === "PERSONAL" || calendar.type === "ICAL" || calendar.isIcal) {
    return { error: "이 캘린더에서는 전화번호 공개를 바꿀 수 없습니다", state };
  }
  if (!duesOfficer(calendar.role)) {
    return { error: "방장과 부관리자만 전화번호 공개를 바꿀 수 있습니다", state };
  }
  const { error } = await getSupabase()
    .from("calendars")
    .update({ share_member_phones: share })
    .eq("id", calendarId);
  assertNoError(error, "전화번호 공개 설정 저장 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function setCalendarBankApp(
  calendarId: string,
  input: { bankName: string; bankAccount: string; bankHolder: string },
) {
  if (!isSupabaseConfigured()) return memory.setCalendarBank(calendarId, input);
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar || calendar.isIcal || calendar.type === "ICAL") {
    return { error: "이 캘린더에는 입금 계좌를 넣을 수 없습니다", state };
  }
  if (!duesOfficer(calendar.role)) {
    return { error: "방장과 부관리자만 입금 계좌를 저장할 수 있습니다", state };
  }
  const bankName = input.bankName.trim();
  const bankAccount = input.bankAccount.trim();
  const bankHolder = input.bankHolder.trim();
  if (!bankName || !bankAccount || !bankHolder) {
    return { error: "은행, 계좌번호, 예금주를 모두 넣어 주세요.", state };
  }
  const { error } = await getSupabase()
    .from("calendars")
    .update({
      bank_name: bankName,
      bank_account: bankAccount,
      bank_holder: bankHolder,
    })
    .eq("id", calendarId);
  assertNoError(error, "입금 계좌 저장 실패");
  return { ok: true as const, state: await getAppState() };
}

export async function pokeSplitApp(input: {
  eventId: string;
  memberIds: string[];
  total: number;
  people: number;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  saveAccount?: boolean;
}) {
  if (!isSupabaseConfigured()) {
    const result = memory.pokeSplit(input);
    if (!("error" in result) && result.recipientIds.length > 0) {
      const event = memory.getState().events.find((item) => item.id === input.eventId);
      await deliverPokePush(
        result.recipientIds,
        "엔빵 콕콕",
        result.message,
        `/app?calendar=${event?.calendarId ?? ""}`,
      );
    }
    return { ...result, state: memory.getState() };
  }

  const state = await getAppState();
  const event = state.events.find((item) => item.id === input.eventId);
  if (!event) return { error: "일정을 찾을 수 없습니다", state };
  const calendar = state.calendars.find((item) => item.id === event.calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다", state };
  if (!canCreateCalendarEvents(calendar)) {
    return { error: "이 캘린더에서는 엔빵 콕콕을 보낼 수 없습니다.", state };
  }
  const uniqueIds = [...new Set(input.memberIds)].filter((id) => calendar.memberIds.includes(id));
  if (uniqueIds.length === 0) {
    return { error: "콕콕을 받을 멤버를 선택해 주세요.", state };
  }
  const people = Math.floor(input.people);
  const total = Math.floor(input.total);
  if (people < 1 || total < 1) {
    return { error: "총 금액과 나눌 인원을 확인해 주세요.", state };
  }
  const bankName = input.bankName.trim();
  const bankAccount = input.bankAccount.trim();
  const bankHolder = input.bankHolder.trim();
  if (!formatBankLine({ bankName, bankAccount, bankHolder })) {
    return { error: "입금 계좌(은행·계좌번호·예금주)를 넣어 주세요.", state };
  }
  if (input.saveAccount && duesOfficer(calendar.role)) {
    const saved = await setCalendarBankApp(calendar.id, { bankName, bankAccount, bankHolder });
    if ("error" in saved && saved.error) return saved;
  }
  const { perPerson, remainder } = splitBill(total, people);
  const sender = state.members.find((member) => member.id === state.currentUserId)?.name ?? "멤버";
  const message = splitPokeMessage({
    eventTitle: event.title,
    senderName: sender,
    total,
    people,
    perPerson,
    remainder,
    bankName,
    bankAccount,
    bankHolder,
  });
  const workspaceId = await getWorkspaceId();
  const createdAt = new Date().toISOString();
  const names = uniqueIds.map(
    (id) => state.members.find((member) => member.id === id)?.name ?? id,
  );
  const { error } = await getSupabase().from("notifications").insert(
    uniqueIds.map(() => ({
      id: nid("ntf"),
      workspace_id: workspaceId,
      channel: "PUSH",
      calendar_id: calendar.id,
      created_at: createdAt,
      title: "엔빵 콕콕",
      message,
    })),
  );
  assertNoError(error, "엔빵 콕콕 저장 실패");
  await deliverPokePush(uniqueIds, "엔빵 콕콕", message, `/app?calendar=${calendar.id}`);
  return {
    pokedCount: uniqueIds.length,
    names,
    perPerson,
    remainder,
    message,
    recipientIds: uniqueIds,
    state: await getAppState(),
  };
}

export async function ensureInviteLinkApp(calendarId: string, origin: string) {
  if (!isSupabaseConfigured()) return memory.ensureInviteLink(calendarId, origin);
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar || calendar.isIcal) return { error: "초대할 수 없는 캘린더입니다." };
  if (!calendar.memberIds.includes(state.currentUserId) || calendar.role === "VIEWER") {
    return { error: "이 캘린더의 멤버만 초대 링크를 만들 수 있습니다." };
  }
  if (calendar.billingWriteLocked) {
    return { error: "이용권이 없어 보기만 할 수 있습니다. 초대는 방장이 이용권을 결제하면 다시 열립니다." };
  }

  const supabase = getSupabase();
  const existing = await supabase
    .from("calendar_invites")
    .select("token")
    .eq("calendar_id", calendarId)
    .maybeSingle();
  assertNoError(existing.error, "초대 링크 조회 실패");
  let token = existing.data?.token as string | undefined;
  if (!token) {
    token = crypto.randomUUID();
    const inserted = await supabase.from("calendar_invites").insert({
      token,
      calendar_id: calendarId,
      created_by: state.currentUserId,
    });
    if (inserted.error) {
      const raced = await supabase
        .from("calendar_invites")
        .select("token")
        .eq("calendar_id", calendarId)
        .maybeSingle();
      assertNoError(raced.error, "초대 링크 조회 실패");
      token = raced.data?.token as string | undefined;
      if (!token) throw new Error(`초대 링크 저장 실패: ${inserted.error.message}`);
    }
  }
  return { url: `${origin}/invite/${token}` };
}

export async function getInvitePreviewApp(token: string): Promise<InvitePreview | { error: string }> {
  if (!isSupabaseConfigured()) return memory.getInvitePreview(token);
  const lookup = await getSupabase()
    .from("calendar_invites")
    .select("calendar_id")
    .eq("token", token)
    .maybeSingle();
  assertNoError(lookup.error, "초대 링크 조회 실패");
  const calendarId = lookup.data?.calendar_id as string | undefined;
  if (!calendarId) return { error: "초대 링크가 유효하지 않습니다." };

  const [calendarResult, memberships, eventsResult] = await Promise.all([
    getSupabase()
      .from("calendars")
      .select(
        "id,name,type,color,can_write,is_ical,billing_plan,billing_lapsed_at,billing_write_locked",
      )
      .eq("id", calendarId)
      .maybeSingle(),
    getSupabase().from("calendar_members").select("member_id,role").eq("calendar_id", calendarId),
    getSupabase()
      .from("events")
      .select("id,title,start_time,is_all_day,visibility")
      .eq("calendar_id", calendarId)
      .order("start_time"),
  ]);
  assertNoError(calendarResult.error, "캘린더 조회 실패");
  assertNoError(memberships.error, "캘린더 멤버 조회 실패");
  assertNoError(eventsResult.error, "일정 조회 실패");
  const calendar = calendarResult.data;
  if (!calendar) return { error: "초대 링크가 유효하지 않습니다." };

  const memberIds = (memberships.data ?? []).map((row) => row.member_id as string);
  const memberRoles = Object.fromEntries(
    (memberships.data ?? []).map((row) => [row.member_id, (row.role ?? "MEMBER") as Role]),
  );
  const previewCalendar: Calendar = {
    id: calendar.id as string,
    name: calendar.name as string,
    type: calendar.type as Calendar["type"],
    color: calendar.color as string,
    role: "VIEWER",
    canWrite: Boolean(calendar.can_write),
    isIcal: Boolean(calendar.is_ical),
    memberIds,
    memberRoles,
    billingPlan: calendar.billing_lapsed_at
      ? null
      : parseBillingPlan(calendar.billing_plan as string | null),
    billingWriteLocked: Boolean(calendar.billing_write_locked),
  };

  return {
    calendarId: previewCalendar.id,
    name: previewCalendar.name,
    type: previewCalendar.type,
    color: previewCalendar.color,
    events: (eventsResult.data ?? []).map((row) =>
      toInvitePreviewEvent(
        {
          id: row.id as string,
          title: row.title as string,
          startTime: kstIso(row.start_time as string),
          isAllDay: Boolean(row.is_all_day),
          visibility: (row.visibility as CalendarEvent["visibility"]) ?? "PUBLIC",
        },
        previewCalendar.type,
      ),
    ),
    joinBlocked: inviteJoinBlocked(previewCalendar),
  };
}

export async function acceptInviteApp(token: string) {
  if (!isSupabaseConfigured()) return memory.acceptInvite(token);
  const supabase = getSupabase();
  const lookup = await supabase
    .from("calendar_invites")
    .select("calendar_id")
    .eq("token", token)
    .maybeSingle();
  assertNoError(lookup.error, "초대 링크 조회 실패");
  const calendarId = lookup.data?.calendar_id as string | undefined;
  if (!calendarId) return { error: "초대 링크가 유효하지 않습니다." };

  const session = await readSessionToken();
  if (!session) return { error: "로그인이 필요합니다." };
  const account = await supabase
    .from("accounts")
    .select("member_id")
    .eq("session_token", session)
    .maybeSingle();
  assertNoError(account.error, "세션 조회 실패");
  const currentUserId = account.data?.member_id as string | undefined;
  if (!currentUserId) return { error: "로그인이 필요합니다." };

  const calendarRow = await supabase.from("calendars").select("*").eq("id", calendarId).maybeSingle();
  assertNoError(calendarRow.error, "캘린더 조회 실패");
  if (!calendarRow.data) return { error: "초대 링크가 유효하지 않습니다." };

  const memberships = await supabase
    .from("calendar_members")
    .select("member_id,role")
    .eq("calendar_id", calendarId);
  assertNoError(memberships.error, "캘린더 멤버 조회 실패");
  const memberIds = (memberships.data ?? []).map((row) => row.member_id as string);
  const memberRoles = Object.fromEntries(
    (memberships.data ?? []).map((row) => [row.member_id, (row.role ?? "MEMBER") as Role]),
  );
  if (memberIds.includes(currentUserId)) {
    return { ok: true as const, calendarId, already: true };
  }

  const calendar: Calendar = {
    id: calendarRow.data.id as string,
    name: calendarRow.data.name as string,
    type: calendarRow.data.type as Calendar["type"],
    color: calendarRow.data.color as string,
    role: "VIEWER",
    canWrite: Boolean(calendarRow.data.can_write),
    isIcal: Boolean(calendarRow.data.is_ical),
    memberIds,
    memberRoles,
    billingPlan: calendarRow.data.billing_lapsed_at
      ? null
      : parseBillingPlan(calendarRow.data.billing_plan as string | null),
    billingWriteLocked: Boolean(calendarRow.data.billing_write_locked),
  };
  if (calendar.billingWriteLocked) {
    return { error: "이용권이 없어 보기만 할 수 있습니다. 초대는 방장이 이용권을 결제하면 다시 열립니다." };
  }
  const coupleFull = coupleFullMessage(calendar);
  if (coupleFull) return { error: coupleFull };
  if (calendar.type === "SMALL" && calendar.memberIds.length >= 4) {
    return {
      error: "소모임은 4명까지입니다. 방장에게 동호회 전환을 요청한 뒤 다시 열어 주세요.",
    };
  }
  const gate = billingGate(calendar);
  if (gate) {
    return {
      error: "이 캘린더 인원에 맞는 이용권이 필요합니다. 방장·부방장 또는 회장·부회장에게 이용권을 요청해 주세요.",
    };
  }
  await supabase
    .from("calendar_departures")
    .delete()
    .eq("calendar_id", calendar.id)
    .eq("member_id", currentUserId);
  const { error } = await supabase.from("calendar_members").insert({
    calendar_id: calendar.id,
    member_id: currentUserId,
    role: "MEMBER",
  });
  if (error && !error.message.includes("duplicate")) {
    throw new Error(`초대 수락 실패: ${error.message}`);
  }
  return { ok: true as const, calendarId: calendar.id };
}

export async function leaveCalendarApp(calendarId: string) {
  if (!isSupabaseConfigured()) return memory.leaveCalendar(calendarId);
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (calendar.type === "PERSONAL") return { error: "개인 캘린더는 나갈 수 없습니다." };
  if (calendar.role === "OWNER") {
    return { error: "방장은 다른 멤버에게 권한을 넘긴 뒤에 나갈 수 있습니다." };
  }
  if (!calendar.memberIds.includes(state.currentUserId)) {
    return { error: "이미 이 캘린더에 없습니다." };
  }
  const supabase = getSupabase();
  const { error: departureError } = await supabase.from("calendar_departures").upsert({
    calendar_id: calendarId,
    member_id: state.currentUserId,
  });
  assertNoError(departureError, "나가기 기록 실패");
  const { error } = await supabase
    .from("calendar_members")
    .delete()
    .eq("calendar_id", calendarId)
    .eq("member_id", state.currentUserId);
  assertNoError(error, "나가기 실패");
  const token = await readSessionToken();
  if (token) {
    const nextPrefs = {
      order: state.calendarPrefs.order.filter((id) => id !== calendarId),
      visibleIds: state.calendarPrefs.visibleIds.filter((id) => id !== calendarId),
    };
    const { error: prefsError } = await supabase
      .from("accounts")
      .update({ calendar_prefs: nextPrefs })
      .eq("session_token", token);
    assertNoError(prefsError, "캘린더 표시 저장 실패");
  }
  return { ok: true as const, calendarId, state: await getAppState() };
}

export async function createImprovementApp(titleRaw: string, bodyRaw: string) {
  if (!isSupabaseConfigured()) return memory.addImprovement(titleRaw, bodyRaw);
  const title = titleRaw.trim();
  const body = bodyRaw.trim();
  if (title.length < 1 || title.length > 80) {
    return { error: "제목은 1자에서 80자까지 입력해 주세요." };
  }
  if (body.length < 1 || body.length > 1000) {
    return { error: "내용은 1자에서 1000자까지 입력해 주세요." };
  }
  const state = await getAppState();
  const { error } = await getSupabase().from("improvements").insert({
    id: nid("imp"),
    workspace_id: await getWorkspaceId(),
    title,
    body,
    created_by: state.currentUserId,
  });
  assertNoError(error, "개선 제안 저장 실패");
  return { ok: true as const, state: await getAppState() };
}
