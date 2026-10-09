import { applyRsvp, bulkCreate, nid } from "./events";
import { readSessionToken } from "./session";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import type {
  AppState,
  AttendanceStatus,
  AuthProvider,
  BulkCreateRequest,
  BulkCreateResponse,
  Calendar,
  CalendarEvent,
  CreateCalendarInput,
  DuesRecord,
  Member,
  PollResponse,
} from "./types";

const WORKSPACE_SLUG = "wecal-demo";
const CURRENT_USER_ID = "user_me";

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
  ] = await Promise.all([
    supabase
      .from("members")
      .select("id,name,is_me")
      .eq("workspace_id", workspaceId)
      .order("created_at"),
    supabase
      .from("calendars")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at"),
    supabase.from("calendar_members").select("calendar_id,member_id"),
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
      .select("show_lunar")
      .eq("workspace_id", workspaceId)
      .single(),
    supabase.from("accounts").select("member_id,provider,session_token"),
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

  const accounts = accountsResult.data ?? [];
  const token = await readSessionToken();
  const sessionAccount = token
    ? accounts.find((account) => account.session_token === token)
    : undefined;
  const viewerId = sessionAccount?.member_id ?? CURRENT_USER_ID;
  const providerByMember = new Map(
    accounts.map((account) => [account.member_id, account.provider as AuthProvider]),
  );

  const members: Member[] = (membersResult.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    isMe: row.id === viewerId,
    provider: providerByMember.get(row.id),
  }));
  const links = calendarMembersResult.data ?? [];
  const calendars: Calendar[] = (calendarsResult.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
    role: row.role,
    canWrite: row.can_write,
    isIcal: row.is_ical,
    memberIds: links
      .filter((link) => link.calendar_id === row.id)
      .map((link) => link.member_id),
    duesAmount: row.dues_amount ?? undefined,
    kyeRecipientMonth: row.kye_recipient_month ?? undefined,
    kyeRecipientId: row.kye_recipient_id ?? undefined,
    kyeDay: row.kye_day ?? undefined,
    icalUrl: row.ical_url ?? undefined,
  }));
  const events: CalendarEvent[] = (eventsResult.data ?? []).map((row) => ({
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
    bulkGroupId: row.bulk_group_id ?? undefined,
    crossPostGroupId: row.cross_post_group_id ?? undefined,
    createdBy: row.created_by,
    recurrenceNote: row.recurrence_note ?? undefined,
  }));
  const responses: PollResponse[] = (responsesResult.data ?? []).map((row) => ({
    pollId: row.poll_id,
    eventId: row.event_id,
    userId: row.user_id,
    status: row.status,
    guestCount: row.guest_count,
  }));
  const dues: DuesRecord[] = (duesResult.data ?? []).map((row) => ({
    calendarId: row.calendar_id,
    month: row.month,
    userId: row.user_id,
    paid: row.paid,
    amount: row.amount,
    matchedFrom: row.matched_from ?? undefined,
  }));

  return {
    currentUserId: viewerId,
    members,
    calendars,
    events,
    responses,
    dues,
    notifications: (notificationsResult.data ?? []).map((row) => ({
      id: row.id,
      channel: row.channel,
      message: row.message,
      createdAt: row.created_at,
      calendarId: row.calendar_id,
      title: row.title,
    })),
    reminders: (remindersResult.data ?? []).map((row) => ({
      eventId: row.event_id,
      offsetMinutes: row.offset_minutes,
      channel: row.channel,
      sentAt: row.sent_at ?? undefined,
    })),
    settings: { showLunar: settingsResult.data?.show_lunar ?? true },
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

export async function rsvpApp(
  eventId: string,
  status: AttendanceStatus,
  guestCount = 0,
) {
  if (!isSupabaseConfigured()) {
    const result = memory.rsvp(eventId, status, guestCount);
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
  return { ...result, state: await getAppState() };
}

export async function pokeApp(calendarId: string, userId: string) {
  if (!isSupabaseConfigured()) {
    const result = memory.poke(calendarId, userId);
    return { ...result, state: memory.getState() };
  }
  const state = await getAppState();
  const calendar = state.calendars.find((item) => item.id === calendarId);
  const member = state.members.find((item) => item.id === userId);
  if (!calendar || !member) return { error: "대상을 찾을 수 없습니다" };
  const workspaceId = await getWorkspaceId();
  const message = `💌 총무님이 회비 확인을 기다리고 있어요! [원클릭 송금하기] (${member.name})`;
  const { error } = await getSupabase().from("notifications").insert({
    id: nid("ntf"),
    workspace_id: workspaceId,
    channel: "KAKAO",
    calendar_id: calendarId,
    created_at: new Date().toISOString(),
    title: "콕 찌르기",
    message,
  });
  assertNoError(error, "콕 찌르기 저장 실패");
  return { message, state: await getAppState() };
}

export async function pokePollApp(eventId: string) {
  if (!isSupabaseConfigured()) {
    const result = memory.pokePoll(eventId);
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
  if (calendar.type === "SMALL" && calendar.memberIds.length >= 4) {
    return { needsConvert: true as const, calendarId, state };
  }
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
  const { error } = await getSupabase().from("calendar_members").insert({
    calendar_id: calendarId,
    member_id: member.id,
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
    member_id: CURRENT_USER_ID,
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

export async function setShowLunarApp(showLunar: boolean) {
  if (!isSupabaseConfigured()) {
    memory.setShowLunar(showLunar);
    return memory.getState().settings;
  }
  const workspaceId = await getWorkspaceId();
  const { error } = await getSupabase()
    .from("workspace_settings")
    .update({ show_lunar: showLunar, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  assertNoError(error, "설정 저장 실패");
  return { showLunar };
}

const AUTH_PROVIDERS: AuthProvider[] = ["kakao", "google", "naver", "apple"];

export async function findAccountByToken(token: string) {
  if (!token || !isSupabaseConfigured()) return null;
  const { data, error } = await getSupabase()
    .from("accounts")
    .select("member_id,display_name,provider")
    .eq("session_token", token)
    .maybeSingle();
  assertNoError(error, "세션 조회 실패");
  if (!data) return null;
  return {
    memberId: data.member_id as string,
    name: data.display_name as string,
    provider: data.provider as AuthProvider,
  };
}

export async function signUpAccount(provider: string, rawName: string) {
  const name = rawName.trim();
  if (!AUTH_PROVIDERS.includes(provider as AuthProvider)) {
    return { error: "지원하지 않는 가입 방법입니다." };
  }
  if (name.length < 1 || name.length > 20) {
    return { error: "이름은 1자에서 20자까지 입력해 주세요." };
  }
  if (!isSupabaseConfigured()) {
    return { error: "회원가입 저장소를 사용할 수 없습니다." };
  }

  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data: existing, error: findError } = await supabase
    .from("accounts")
    .select("member_id,provider,session_token")
    .eq("workspace_id", workspaceId)
    .eq("provider", provider)
    .eq("display_name", name)
    .maybeSingle();
  assertNoError(findError, "계정 조회 실패");
  if (existing) {
    return {
      token: existing.session_token as string,
      memberId: existing.member_id as string,
      name,
      provider: existing.provider as AuthProvider,
    };
  }

  const { data: sameName, error: memberFindError } = await supabase
    .from("members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("name", name)
    .maybeSingle();
  assertNoError(memberFindError, "멤버 조회 실패");

  let memberId = sameName?.id as string | undefined;
  if (memberId) {
    const linked = await supabase
      .from("accounts")
      .select("session_token,provider")
      .eq("member_id", memberId)
      .maybeSingle();
    assertNoError(linked.error, "계정 조회 실패");
    if (linked.data) {
      return {
        token: linked.data.session_token as string,
        memberId,
        name,
        provider: linked.data.provider as AuthProvider,
      };
    }
  } else {
    memberId = nid("user");
    const { error } = await supabase.from("members").insert({
      id: memberId,
      workspace_id: workspaceId,
      name,
      is_me: false,
    });
    assertNoError(error, "멤버 저장 실패");
  }

  const token = crypto.randomUUID();
  const { error } = await supabase.from("accounts").insert({
    id: nid("acct"),
    workspace_id: workspaceId,
    member_id: memberId,
    provider,
    display_name: name,
    session_token: token,
  });
  assertNoError(error, "계정 저장 실패");
  return { token, memberId, name, provider: provider as AuthProvider };
}
