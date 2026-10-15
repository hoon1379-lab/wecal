import { billingGate, paidFeatureDenied } from "./billing-plans";
import { EXISTING_ACCOUNT_MESSAGE, hashBillingKey, isDuplicateIdentity, maskEmail, normalizePersonName } from "./identity";
import type { BillingCheckoutRecord, CalendarBillingSecret } from "./billing-records";
import { applyCalendarRoleChange } from "./member-roles";
import { applyRsvp, bulkCreate, displayTitle, nid, scopedSeriesEvents } from "./events";
import { addDays, dateKeyDiffDays, eventDateKey, isoOnDate } from "./korean-calendar";
import { inviteJoinBlocked, toInvitePreviewEvent, type InvitePreview } from "./invite";
import { formatBankLine, splitBill, splitPokeMessage } from "./split-bill";
import {
  canCreateCalendarEvents,
  canDeleteCalendarEvents,
  canEditCalendarEvents,
  coupleFullMessage,
  eventEditDeniedMessage,
  isOfficerRole,
  visibleMemberPhone,
  type AppState,
  type AttendanceStatus,
  type BillingPlanId,
  type BulkCreateRequest,
  type Calendar,
  type CalendarEvent,
  type DuesRecord,
  type Role,
  type SeriesScope,
} from "./types";

const ME = "user_me";

function seed(): AppState {
  const members = [
    { id: ME, name: "김뉴비", isMe: true },
    { id: "user_hong", name: "홍길동" },
    { id: "user_kim", name: "김철수" },
    { id: "user_lee", name: "이영희" },
    { id: "user_park", name: "박민수" },
    { id: "user_choi", name: "최다은" },
  ];

  const calendars: Calendar[] = [
    {
      id: "cal_personal_01",
      name: "내 일정",
      type: "PERSONAL",
      color: "#0891b2",
      role: "OWNER",
      canWrite: true,
      isIcal: false,
      memberIds: [ME],
    },
    {
      id: "cal_couple_01",
      name: "우리 둘",
      type: "COUPLE",
      color: "#db2777",
      role: "OWNER",
      canWrite: true,
      isIcal: false,
      memberIds: [ME],
    },
    {
      id: "cal_kye_01",
      name: "삼총사 곗돈",
      type: "KYE",
      color: "#16a34a",
      role: "OWNER",
      canWrite: true,
      isIcal: false,
      memberIds: [ME, "user_hong", "user_kim", "user_lee"],
      duesAmount: 50000,
      kyeRecipientMonth: "2026-10",
      kyeRecipientId: "user_hong",
      kyeDay: 15,
    },
    {
      id: "cal_club_01",
      name: "서울 러닝 크루",
      type: "CLUB",
      color: "#ca8a04",
      role: "ADMIN",
      canWrite: true,
      isIcal: false,
      memberIds: [ME, "user_hong", "user_kim", "user_lee", "user_park", "user_choi"],
      duesAmount: 10000,
      bankName: "카카오뱅크",
      bankAccount: "3333-01-1234567",
      bankHolder: "김뉴비",
    },
    {
      id: "cal_small_board_01",
      name: "보드게임 4인",
      type: "SMALL",
      color: "#ea580c",
      role: "OWNER",
      canWrite: true,
      isIcal: false,
      memberIds: [ME, "user_hong", "user_kim", "user_lee"],
      bankName: "카카오뱅크",
      bankAccount: "3333-01-1234567",
      bankHolder: "김뉴비",
    },
    {
      id: "cal_work_team_01",
      name: "프로덕트 TF",
      type: "WORK",
      color: "#7c3aed",
      role: "MEMBER",
      canWrite: true,
      isIcal: false,
      memberIds: [ME, "user_hong", "user_kim", "user_lee"],
    },
    {
      id: "cal_ical_google_01",
      name: "Google 휴가 (읽기)",
      type: "ICAL",
      color: "#64748b",
      role: "VIEWER",
      canWrite: false,
      isIcal: true,
      memberIds: [ME],
      icalUrl: "webcal://calendar.google.com/example/wecal.ics",
    },
    {
      id: "cal_hr_readonly",
      name: "인사팀",
      type: "WORK",
      color: "#9333ea",
      role: "VIEWER",
      canWrite: false,
      isIcal: false,
      memberIds: [ME, "user_hong"],
    },
  ].map((calendar) => ({
    ...calendar,
    memberRoles: Object.fromEntries(
      calendar.memberIds.map((id) => [id, (id === ME ? calendar.role : "MEMBER") as Role]),
    ),
  })) as Calendar[];

  const events: AppState["events"] = [
    {
      id: "evt_personal_13",
      calendarId: "cal_personal_01",
      title: "치과 정기검진",
      startTime: isoOnDate("2026-10-13", 10),
      endTime: isoOnDate("2026-10-13", 11),
      isAllDay: false,
      location: "합정 치과",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: false,
      showDday: true,
      createdBy: ME,
    },
    {
      id: "evt_couple_18",
      calendarId: "cal_couple_01",
      title: "저녁 약속",
      startTime: isoOnDate("2026-10-18", 19),
      endTime: isoOnDate("2026-10-18", 21),
      isAllDay: false,
      location: "합정",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: false,
      createdBy: ME,
    },
    {
      id: "evt_wfh_06",
      calendarId: "cal_work_team_01",
      title: "재택근무 (Remote)",
      startTime: isoOnDate("2026-10-06", 9),
      endTime: isoOnDate("2026-10-06", 18),
      isAllDay: true,
      workType: "WORK_FROM_HOME",
      visibility: "PUBLIC",
      hasPoll: false,
      createdBy: ME,
    },
    {
      id: "evt_wfh_08",
      calendarId: "cal_work_team_01",
      title: "재택근무 (Remote)",
      startTime: isoOnDate("2026-10-08", 9),
      endTime: isoOnDate("2026-10-08", 18),
      isAllDay: true,
      workType: "WORK_FROM_HOME",
      visibility: "PUBLIC",
      hasPoll: false,
      createdBy: ME,
    },
    {
      id: "evt_run_10",
      calendarId: "cal_club_01",
      title: "한강 정기런",
      startTime: isoOnDate("2026-10-10", 7),
      endTime: isoOnDate("2026-10-10", 9),
      isAllDay: false,
      location: "여의도 공원",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: true,
      pollId: "poll_run_10",
      capacityLimit: 8,
      allowWaitlist: true,
      allowGuest: true,
      createdBy: ME,
    },
    {
      id: "evt_cap_11",
      calendarId: "cal_club_01",
      title: "나이트런 (정원 2)",
      startTime: isoOnDate("2026-10-11", 20),
      endTime: isoOnDate("2026-10-11", 21, 30),
      isAllDay: false,
      location: "반포 한강공원",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: true,
      pollId: "poll_cap_11",
      capacityLimit: 2,
      allowWaitlist: true,
      allowGuest: false,
      createdBy: ME,
    },
    {
      id: "evt_kye_15",
      calendarId: "cal_kye_01",
      title: "10월 곗날 · 홍길동 수령",
      startTime: isoOnDate("2026-10-15", 19),
      endTime: isoOnDate("2026-10-15", 21),
      isAllDay: false,
      location: "마포 삼겹살",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: true,
      pollId: "poll_kye_15",
      isKyeDay: true,
      showDday: true,
      createdBy: ME,
    },
    {
      id: "evt_board_09",
      calendarId: "cal_small_board_01",
      title: "한글날 보드게임",
      startTime: isoOnDate("2026-10-09", 14),
      endTime: isoOnDate("2026-10-09", 18),
      isAllDay: false,
      location: "합정 보드카페",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: true,
      pollId: "poll_board_09",
      capacityLimit: 4,
      allowWaitlist: false,
      allowGuest: false,
      createdBy: ME,
    },
    {
      id: "evt_busy_14",
      calendarId: "cal_work_team_01",
      title: "임원 보고 준비",
      startTime: isoOnDate("2026-10-14", 14),
      endTime: isoOnDate("2026-10-14", 16),
      isAllDay: false,
      workType: "MEETING",
      visibility: "BUSY",
      hasPoll: false,
      createdBy: "user_hong",
    },
    {
      id: "evt_field_14",
      calendarId: "cal_work_team_01",
      title: "고객사 외근",
      startTime: isoOnDate("2026-10-14", 10),
      endTime: isoOnDate("2026-10-14", 12),
      isAllDay: false,
      workType: "FIELD",
      visibility: "PUBLIC",
      hasPoll: false,
      createdBy: "user_kim",
    },
    {
      id: "evt_club_overlap",
      calendarId: "cal_club_01",
      title: "코스 답사",
      startTime: isoOnDate("2026-10-14", 14),
      endTime: isoOnDate("2026-10-14", 16),
      isAllDay: false,
      location: "남산",
      workType: null,
      visibility: "PUBLIC",
      hasPoll: false,
      showDday: true,
      createdBy: ME,
    },
    {
      id: "evt_ical_20",
      calendarId: "cal_ical_google_01",
      title: "개인 연차 (iCal)",
      startTime: isoOnDate("2026-10-20", 9),
      endTime: isoOnDate("2026-10-20", 18),
      isAllDay: true,
      workType: "LEAVE",
      visibility: "PUBLIC",
      hasPoll: false,
      createdBy: "ical",
    },
    {
      id: "evt_vote_today",
      calendarId: "cal_club_01",
      title: "주말 코스 투표 마감",
      startTime: isoOnDate("2026-10-09", 18),
      endTime: isoOnDate("2026-10-09", 21),
      isAllDay: false,
      visibility: "PUBLIC",
      hasPoll: true,
      pollId: "poll_today_vote",
      capacityLimit: 10,
      allowWaitlist: true,
      allowGuest: true,
      createdBy: ME,
    },
  ];

  const responses: AppState["responses"] = [
    { pollId: "poll_cap_11", eventId: "evt_cap_11", userId: ME, status: "CONFIRMED", guestCount: 0 },
    {
      pollId: "poll_cap_11",
      eventId: "evt_cap_11",
      userId: "user_hong",
      status: "CONFIRMED",
      guestCount: 0,
    },
    {
      pollId: "poll_cap_11",
      eventId: "evt_cap_11",
      userId: "user_kim",
      status: "WAITLIST",
      guestCount: 0,
    },
    {
      pollId: "poll_run_10",
      eventId: "evt_run_10",
      userId: ME,
      status: "CONFIRMED",
      guestCount: 1,
    },
    {
      pollId: "poll_run_10",
      eventId: "evt_run_10",
      userId: "user_lee",
      status: "DECLINED",
      guestCount: 0,
    },
    {
      pollId: "poll_board_09",
      eventId: "evt_board_09",
      userId: ME,
      status: "CONFIRMED",
      guestCount: 0,
    },
    {
      pollId: "poll_board_09",
      eventId: "evt_board_09",
      userId: "user_hong",
      status: "CONFIRMED",
      guestCount: 0,
    },
    {
      pollId: "poll_today_vote",
      eventId: "evt_vote_today",
      userId: "user_hong",
      status: "CONFIRMED",
      guestCount: 0,
    },
  ];

  const dues: DuesRecord[] = [
    { calendarId: "cal_kye_01", month: "2026-10", userId: ME, paid: true, amount: 50000, matchedFrom: "CSV" },
    { calendarId: "cal_kye_01", month: "2026-10", userId: "user_hong", paid: true, amount: 50000, matchedFrom: "SMS" },
    { calendarId: "cal_kye_01", month: "2026-10", userId: "user_kim", paid: false, amount: 50000 },
    { calendarId: "cal_kye_01", month: "2026-10", userId: "user_lee", paid: false, amount: 50000 },
    { calendarId: "cal_club_01", month: "2026-10", userId: ME, paid: true, amount: 10000 },
    { calendarId: "cal_club_01", month: "2026-10", userId: "user_hong", paid: true, amount: 10000 },
    { calendarId: "cal_club_01", month: "2026-10", userId: "user_kim", paid: false, amount: 10000 },
    { calendarId: "cal_club_01", month: "2026-10", userId: "user_lee", paid: true, amount: 10000 },
    { calendarId: "cal_club_01", month: "2026-10", userId: "user_park", paid: false, amount: 10000 },
    { calendarId: "cal_club_01", month: "2026-10", userId: "user_choi", paid: true, amount: 10000 },
  ];

  return {
    currentUserId: ME,
    members,
    calendars,
    events,
    responses,
    dues,
    expenses: [
      {
        id: "exp_kye_meal",
        calendarId: "cal_kye_01",
        title: "모임 회식",
        amount: 120000,
        spentOn: "2026-10-02",
        memo: "삼겹살",
        createdBy: ME,
      },
      {
        id: "exp_kye_room",
        calendarId: "cal_kye_01",
        title: "장소 대관",
        amount: 30000,
        spentOn: "2026-10-05",
        memo: "동네 모임방",
        createdBy: "user_hong",
      },
      {
        id: "exp_club_drink",
        calendarId: "cal_club_01",
        title: "러닝 후 음료",
        amount: 25000,
        spentOn: "2026-10-03",
        memo: "한강 공원",
        createdBy: ME,
      },
    ],
    notifications: [
      {
        id: "ntf_seed",
        channel: "KAKAO",
        calendarId: "cal_kye_01",
        createdAt: "2026-10-12T09:00:00+09:00",
        title: "회비 D-3",
        message:
          "📢 [계모임 알림] 이번 달 회비(5만원) 입금일입니다. 잊지 말고 송금해 주세요!",
      },
    ],
    reminders: [
      {
        eventId: "evt_run_10",
        offsetMinutes: 1440,
        channel: "PUSH",
      },
      {
        eventId: "evt_run_10",
        offsetMinutes: 60,
        channel: "PUSH",
      },
    ],
    improvements: [],
    trialUsed: false,
    firstPaymentUsed: false,
    settings: { showLunar: true, billingPlan: null },
    kakao: {
      jsConfigured: false,
      restConfigured: false,
      authenticated: false,
    },
    calendarPrefs: {
      order: calendars.map((calendar) => calendar.id),
      visibleIds: calendars.map((calendar) => calendar.id),
    },
  };
}

/** Next.js 라우트마다 store 모듈이 갈라져도 이용권·일정이 같은 메모리를 보게 합니다. */
const globalForMemory = globalThis as typeof globalThis & {
  __wecalMemory?: { current: AppState };
  __wecalBilling?: {
    secrets: Record<string, CalendarBillingSecret>;
    checkouts: Record<string, BillingCheckoutRecord>;
    usedAuthKeys: Record<string, { calendarId: string; plan: BillingPlanId }>;
  };
  __wecalMeta?: {
    departures: Record<string, true>;
    push: Record<string, { memberId: string; endpoint: string; p256dh: string; auth: string }>;
    emails: Record<
      string,
      {
        memberId: string;
        name: string;
        phone: string;
        birthDate: string;
        passwordHash: string;
        token: string;
        trialUsedAt?: string;
        firstPaidAt?: string;
        emailVerifiedAt?: string;
      }
    >;
    trialClaims: Record<string, string>;
    otps: Record<
      string,
      {
        id: string;
        email: string;
        purpose: "signup" | "reset_password";
        codeHash: string;
        attempts: number;
        expiresAt: string;
        sentAt: string;
        consumedAt?: string;
      }
    >;
  };
};
const box = (globalForMemory.__wecalMemory ??= { current: seed() });
const billingBox = (globalForMemory.__wecalBilling ??= {
  secrets: {},
  checkouts: {},
  usedAuthKeys: {},
});
const metaBox = (globalForMemory.__wecalMeta ??= {
  departures: {},
  push: {},
  emails: {},
  trialClaims: {},
  otps: {},
});
metaBox.emails ??= {};
metaBox.trialClaims ??= {};
metaBox.otps ??= {};

function otpKey(email: string, purpose: "signup" | "reset_password") {
  return `${purpose}:${email}`;
}

export function getEmailOtp(email: string, purpose: "signup" | "reset_password") {
  return metaBox.otps[otpKey(email, purpose)] ?? null;
}

export function putEmailOtp(row: {
  id: string;
  email: string;
  purpose: "signup" | "reset_password";
  codeHash: string;
  attempts: number;
  expiresAt: string;
  sentAt: string;
  consumedAt?: string;
}) {
  metaBox.otps[otpKey(row.email, row.purpose)] = row;
}

function departureKey(calendarId: string, memberId: string) {
  return `${calendarId}:${memberId}`;
}

function withPublicBilling(calendars: Calendar[]): Calendar[] {
  return calendars.map((calendar) => {
    const secret = billingBox.secrets[calendar.id];
    if (!secret) return calendar;
    return {
      ...calendar,
      billingPlan: secret.lapsedAt ? null : secret.plan,
      billingCardLabel: secret.cardLabel,
      billingNextChargeAt: secret.nextChargeAt,
      billingLastChargedAt: secret.lastChargedAt || undefined,
      billingTrialStartedAt: secret.trialStartedAt || undefined,
      billingCancelAt: secret.cancelAt || undefined,
      billingWriteLocked: secret.writeLocked || undefined,
    };
  });
}

export function publicUsageStats() {
  const calendars = box.current.calendars.filter((calendar) => !calendar.isIcal && calendar.type !== "ICAL");
  return {
    members: box.current.members.length,
    calendars: calendars.length,
    clubs: calendars.filter((calendar) => calendar.type === "CLUB").length,
    smallGroups: calendars.filter((calendar) => calendar.type === "SMALL").length,
    companies: calendars.filter((calendar) => calendar.type === "WORK").length,
  };
}

export function getState(): AppState {
  const state = structuredClone(box.current);
  const me = state.currentUserId;
  state.calendars = withPublicBilling(state.calendars)
    .filter((calendar) => calendar.memberIds.includes(me))
    .map((calendar) => ({
      ...calendar,
      role: calendar.memberRoles?.[me] ?? "MEMBER",
    }));
  const calendarIds = new Set(state.calendars.map((calendar) => calendar.id));
  const calendarById = new Map(state.calendars.map((calendar) => [calendar.id, calendar]));
  state.events = state.events
    .filter((event) => calendarIds.has(event.calendarId))
    .map((event) => ({
      ...event,
      title: displayTitle(event, me, calendarById.get(event.calendarId)?.type ?? "PERSONAL"),
    }));
  const eventIds = new Set(state.events.map((event) => event.id));
  state.responses = state.responses.filter((item) => eventIds.has(item.eventId));
  state.dues = state.dues.filter((item) => calendarIds.has(item.calendarId));
  state.expenses = state.expenses.filter((item) => calendarIds.has(item.calendarId));
  state.notifications = state.notifications.filter((item) => calendarIds.has(item.calendarId));
  state.reminders = state.reminders.filter((item) => eventIds.has(item.eventId));
  const visibleMemberIds = new Set<string>([me]);
  for (const calendar of state.calendars) {
    for (const memberId of calendar.memberIds) visibleMemberIds.add(memberId);
  }
  state.trialUsed = Object.values(metaBox.emails).some(
    (item) => item.memberId === state.currentUserId && Boolean(item.trialUsedAt),
  );
  state.firstPaymentUsed =
    Object.values(metaBox.emails).some(
      (item) => item.memberId === me && Boolean(item.firstPaidAt),
    ) ||
    Object.values(billingBox.secrets).some(
      (secret) => secret.payerId === me && Boolean(secret.lastChargedAt),
    );
  state.members = state.members
    .filter((member) => visibleMemberIds.has(member.id))
    .map((member) => ({
      ...member,
      phone: visibleMemberPhone(state.currentUserId, member, state.calendars),
    }));
  return state;
}

export function resetState() {
  box.current = seed();
  return getState();
}

export function setState(next: AppState) {
  box.current = next;
}

export function setCalendarPrefs(prefs: AppState["calendarPrefs"]) {
  box.current = { ...box.current, calendarPrefs: prefs };
}

export function bulkCreateFromRequest(req: BulkCreateRequest) {
  const result = bulkCreate(box.current, req, box.current.currentUserId);
  if (result.response.created_count > 0) box.current = result.state;
  return result;
}

export function updateEvent(
  eventId: string,
  patch: Partial<CalendarEvent>,
  scope: SeriesScope = "this",
) {
  const event = box.current.events.find((item) => item.id === eventId);
  if (!event) return { error: "일정을 찾을 수 없습니다." };
  const calendar = box.current.calendars.find((item) => item.id === event.calendarId);
  if (!calendar || !canEditCalendarEvents(calendar)) {
    return { error: eventEditDeniedMessage(calendar) };
  }
  const title = patch.title?.trim() ?? event.title;
  if (!title) return { error: "제목을 입력해 주세요." };
  const startTime = patch.startTime ?? event.startTime;
  const endTime = patch.endTime ?? event.endTime;
  if (endTime <= startTime) return { error: "끝나는 시각이 시작보다 뒤여야 합니다." };
  const targets = new Set(scopedSeriesEvents(box.current, event, scope).map((item) => item.id));
  const dayDelta = dateKeyDiffDays(eventDateKey(event.startTime), eventDateKey(startTime));
  const startClock = startTime.slice(11, 16);
  const endClock = endTime.slice(11, 16);
  const [sh, sm] = startClock.split(":").map(Number);
  const [eh, em] = endClock.split(":").map(Number);
  const now = patch.updatedAt ?? new Date().toISOString();
  box.current = {
    ...box.current,
    events: box.current.events.map((item) => {
      if (!targets.has(item.id)) return item;
      const nextDate = addDays(eventDateKey(item.startTime), dayDelta);
      const nextStart = isoOnDate(nextDate, sh, sm);
      const nextEnd = isoOnDate(nextDate, eh, em);
      const hasPoll = patch.hasPoll ?? item.hasPoll;
      return {
        ...item,
        title,
        location: patch.location,
        isAllDay: patch.isAllDay ?? item.isAllDay,
        startTime: nextStart,
        endTime: nextEnd,
        hasPoll,
        pollId: hasPoll ? (item.pollId ?? nid("poll")) : undefined,
        capacityLimit: patch.capacityLimit ?? item.capacityLimit,
        allowWaitlist: patch.allowWaitlist ?? item.allowWaitlist,
        allowGuest: patch.allowGuest ?? item.allowGuest,
        showDday: patch.showDday ?? item.showDday,
        workType: patch.workType ?? item.workType,
        visibility: patch.visibility ?? item.visibility,
        updatedAt: now,
      };
    }),
  };
  return {
    ok: true as const,
    event: box.current.events.find((item) => item.id === eventId),
    state: getState(),
  };
}

export function deleteEvent(eventId: string, scope: SeriesScope = "this") {
  const event = box.current.events.find((item) => item.id === eventId);
  if (!event) return { error: "일정을 찾을 수 없습니다." };
  const calendar = box.current.calendars.find((item) => item.id === event.calendarId);
  if (!calendar || !canDeleteCalendarEvents(calendar)) {
    return { error: "이 캘린더에서는 일정을 삭제할 수 없습니다." };
  }
  const ids = new Set(scopedSeriesEvents(box.current, event, scope).map((item) => item.id));
  box.current = {
    ...box.current,
    events: box.current.events.filter((item) => !ids.has(item.id)),
    responses: box.current.responses.filter((item) => !ids.has(item.eventId)),
    reminders: box.current.reminders.filter((item) => !ids.has(item.eventId)),
  };
  return { ok: true as const, state: getState() };
}

export function rsvp(eventId: string, status: AttendanceStatus, guestCount = 0) {
  const result = applyRsvp(box.current, eventId, box.current.currentUserId, status, guestCount);
  if (!result.error) box.current = result.state;
  return result;
}

export function poke(calendarId: string, userId: string) {
  const cal = box.current.calendars.find((c) => c.id === calendarId);
  const member = box.current.members.find((m) => m.id === userId);
  if (!cal || !member) return { error: "대상을 찾을 수 없습니다" };
  if (cal.role !== "OWNER" && cal.role !== "ADMIN") {
    return { error: "방장과 부관리자만 미납자에게 콕콕 찌르기를 보낼 수 있습니다" };
  }
  const denied = paidFeatureDenied(cal);
  if (denied) return { error: denied };
  const msg = `💌 회비 미납 콕콕. 총무님이 입금을 기다리고 있어요! [원클릭 송금하기] (${member.name})`;
  box.current = {
    ...box.current,
    notifications: [
      {
        id: nid("ntf"),
        channel: "PUSH",
        calendarId,
        createdAt: new Date().toISOString(),
        title: "콕 찌르기",
        message: msg,
      },
      ...box.current.notifications,
    ],
  };
  return { message: msg };
}

export function pokePoll(eventId: string) {
  const event = box.current.events.find((item) => item.id === eventId);
  if (!event?.hasPoll) return { error: "투표 일정을 찾을 수 없습니다" };
  const calendar = box.current.calendars.find(
    (item) => item.id === event.calendarId,
  );
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다" };
  const denied = paidFeatureDenied(calendar);
  if (denied) return { error: denied };
  const responded = new Set(
    box.current.responses
      .filter((response) => response.eventId === eventId)
      .map((response) => response.userId),
  );
  const recipients = calendar.memberIds.filter(
    (memberId) => memberId !== box.current.currentUserId && !responded.has(memberId),
  );
  const createdAt = new Date().toISOString();
  const notifications = recipients.map((memberId) => {
    const member = box.current.members.find((item) => item.id === memberId);
    return {
      id: nid("ntf"),
      channel: "PUSH" as const,
      calendarId: calendar.id,
      createdAt,
      title: "투표 콕콕 찌르기",
      message: `⏰ [${event.title} 투표] ${member?.name ?? "멤버"}님, 아직 투표하지 않으셨어요. 참석 여부를 체크해 주세요!`,
    };
  });
  box.current = {
    ...box.current,
    notifications: [...notifications, ...box.current.notifications],
  };
  return {
    pokedCount: recipients.length,
    names: recipients.map(
      (id) => box.current.members.find((member) => member.id === id)?.name ?? id,
    ),
    recipientIds: recipients,
  };
}

export function pokeUnpaid(calendarId: string) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar || (calendar.role !== "OWNER" && calendar.role !== "ADMIN")) {
    return { error: "방장과 부관리자만 미납자에게 콕콕 찌르기를 보낼 수 있습니다" };
  }
  const denied = paidFeatureDenied(calendar);
  if (denied) return { error: denied };
  const unpaid = box.current.dues.filter(
    (record) =>
      record.calendarId === calendarId &&
      record.month === "2026-10" &&
      !record.paid &&
      !record.userId.startsWith("hidden:"),
  );
  if (unpaid.length === 0) {
    return { pokedCount: 0, names: [] as string[], recipientIds: [] as string[] };
  }
  const createdAt = new Date().toISOString();
  const names = unpaid.map(
    (record) => box.current.members.find((member) => member.id === record.userId)?.name ?? record.userId,
  );
  box.current = {
    ...box.current,
    notifications: [
      ...unpaid.map((record, index) => ({
        id: nid("ntf"),
        channel: "PUSH" as const,
        calendarId,
        createdAt,
        title: "회비 미납 콕콕",
        message: `💌 회비 미납 콕콕. ${names[index]}님, 이번 달 회비 입금을 기다리고 있어요. [원클릭 송금하기]`,
      })),
      ...box.current.notifications,
    ],
  };
  return {
    pokedCount: unpaid.length,
    names,
    recipientIds: unpaid.map((record) => record.userId),
  };
}

export function markPaid(calendarId: string, userId: string, source: string) {
  const month = "2026-10";
  box.current = {
    ...box.current,
    dues: box.current.dues.map((d) =>
      d.calendarId === calendarId && d.userId === userId && d.month === month
        ? { ...d, paid: true, matchedFrom: source }
        : d,
    ),
  };
}

export function matchNamesToMembers(names: string[]) {
  return box.current.members.filter((m) =>
    names.some((n) => m.name.replace(/\s/g, "").includes(n.replace(/\s/g, "")) || n.includes(m.name)),
  );
}

export function inviteMember(calendarId: string, name: string) {
  const cal = box.current.calendars.find((c) => c.id === calendarId);
  if (!cal) return { error: "캘린더 없음" as const };
  const coupleFull = coupleFullMessage(cal);
  if (coupleFull) return { error: coupleFull };
  if (cal.type === "SMALL" && cal.memberIds.length >= 4) {
    return { needsConvert: true as const, calendarId };
  }
  const gate = billingGate(cal);
  if (gate) return gate;
  let member = box.current.members.find((m) => m.name === name);
  if (!member) {
    member = { id: nid("user"), name };
    box.current = { ...box.current, members: [...box.current.members, member] };
  }
  if (cal.memberIds.includes(member.id)) return { error: "이미 멤버입니다" as const };
  delete metaBox.departures[departureKey(calendarId, member.id)];
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((c) =>
      c.id === calendarId
        ? {
            ...c,
            memberIds: [...c.memberIds, member!.id],
            memberRoles: { ...c.memberRoles, [member!.id]: "MEMBER" as const },
          }
        : c,
    ),
  };
  return { ok: true as const, member };
}

export function createCalendar(input: {
  name: string;
  type: Exclude<Calendar["type"], "ICAL">;
  color: string;
}) {
  const calendar = {
    id: nid("cal"),
    name: input.name,
    type: input.type,
    color: input.color,
    role: "OWNER" as const,
    canWrite: true,
    isIcal: false,
    memberIds: [box.current.currentUserId],
    memberRoles: { [box.current.currentUserId]: "OWNER" as const },
  };
  box.current = { ...box.current, calendars: [...box.current.calendars, calendar] };
  return { calendar, state: getState() };
}

export function renameCalendar(calendarId: string, name: string) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다" as const };
  const me = box.current.currentUserId;
  const role = calendar.memberRoles?.[me] ?? "VIEWER";
  if (!isOfficerRole(role)) {
    return { error: "방장과 부관리자만 캘린더 이름을 바꿀 수 있습니다" as const };
  }
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === calendarId ? { ...item, name } : item,
    ),
  };
  return { ok: true as const, state: getState() };
}

export function convertToClub(calendarId: string) {
  const cal = box.current.calendars.find((c) => c.id === calendarId);
  if (!cal) return { error: "캘린더 없음" };
  if (cal.type !== "SMALL") return { error: "소모임만 전환할 수 있습니다" };
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((c) =>
      c.id === calendarId
        ? { ...c, type: "CLUB", name: c.name.replace("4인", "클럽"), color: "#ca8a04" }
        : c,
    ),
  };
  return { ok: true, calendar: box.current.calendars.find((c) => c.id === calendarId) };
}

export function setShowLunar(showLunar: boolean) {
  box.current = { ...box.current, settings: { ...box.current.settings, showLunar } };
  return box.current.settings;
}

export function setCalendarBillingPlan(
  calendarId: string,
  billingPlan: AppState["settings"]["billingPlan"],
) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더 없음" as const };
  if (calendar.role !== "OWNER" && calendar.role !== "ADMIN") {
    return { error: "이 캘린더의 방장과 부관리자만 이용권을 바꿀 수 있습니다." as const };
  }
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === calendarId ? { ...item, billingPlan } : item,
    ),
  };
  return { ok: true as const, calendar: box.current.calendars.find((item) => item.id === calendarId) };
}

export function putBillingCheckout(record: BillingCheckoutRecord) {
  billingBox.checkouts[record.customerKey] = record;
}

export function getBillingCheckout(customerKey: string) {
  return billingBox.checkouts[customerKey] ?? null;
}

export function completeBillingCheckout(customerKey: string) {
  const current = billingBox.checkouts[customerKey];
  if (!current) return;
  billingBox.checkouts[customerKey] = {
    ...current,
    completedAt: new Date().toISOString(),
  };
}

export function getCalendarBillingSecret(calendarId: string) {
  return billingBox.secrets[calendarId] ?? null;
}

export function findBillingSecretByCustomer(customerKey: string) {
  return (
    Object.values(billingBox.secrets).find((item) => item.customerKey === customerKey) ?? null
  );
}

export function rememberAuthKey(
  authKey: string,
  value: { calendarId: string; plan: BillingPlanId },
) {
  billingBox.usedAuthKeys[authKey] = value;
}

export function peekAuthKey(authKey: string) {
  return billingBox.usedAuthKeys[authKey] ?? null;
}

export function activateCalendarSubscription(secret: CalendarBillingSecret) {
  billingBox.secrets[secret.calendarId] = secret;
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === secret.calendarId
        ? {
            ...item,
            billingPlan: secret.lapsedAt ? null : secret.plan,
            billingCardLabel: secret.cardLabel,
            billingNextChargeAt: secret.nextChargeAt,
            billingLastChargedAt: secret.lastChargedAt || undefined,
            billingTrialStartedAt: secret.trialStartedAt || undefined,
            billingCancelAt: secret.cancelAt || undefined,
            billingWriteLocked: secret.writeLocked || undefined,
          }
        : item,
    ),
  };
}

export function listDueBillingSecrets(nowIso = new Date().toISOString()) {
  return Object.values(billingBox.secrets).filter(
    (item) => !item.lapsedAt && item.nextChargeAt <= nowIso,
  );
}

export function listTrialBillingSecrets() {
  return Object.values(billingBox.secrets).filter(
    (item) => item.trialStartedAt && !item.lastChargedAt && !item.lapsedAt,
  );
}

export function listAllBillingSecrets() {
  return Object.values(billingBox.secrets);
}

export function calendarSeatCount(calendarId: string) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return 0;
  return calendar.memberIds.filter((id) => calendar.memberRoles?.[id] !== "VIEWER").length;
}

export function billingNoticeMemberIds(calendarId: string, payerId = "") {
  const ids = new Set<string>();
  if (payerId) ids.add(payerId);
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return [...ids];
  for (const memberId of calendar.memberIds) {
    const role = calendar.memberRoles?.[memberId];
    if (role === "OWNER" || role === "ADMIN") ids.add(memberId);
  }
  if (isOfficerRole(calendar.role)) ids.add(box.current.currentUserId);
  return [...ids];
}

const inviteTokens = new Map<string, string>([
  ["acaabc0c-7e8a-49e5-96c8-493704b699d4", "cal_club_01"],
  ["03281983-851b-4a12-b958-35d3abf45eb9", "cal_kye_01"],
  ["d0aa1db2-e644-48af-9104-4f6b2de7a00b", "cal_small_board_01"],
]);

export function ensureInviteLink(calendarId: string, origin: string) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar || calendar.isIcal) return { error: "초대할 수 없는 캘린더입니다." };
  if (calendar.role === "VIEWER") {
    return { error: "이 캘린더의 멤버만 초대 링크를 만들 수 있습니다." };
  }
  if (calendar.billingWriteLocked) {
    return { error: "이용권이 없어 보기만 할 수 있습니다. 초대는 방장이 이용권을 결제하면 다시 열립니다." };
  }
  let token = [...inviteTokens.entries()].find(([, id]) => id === calendarId)?.[0];
  if (!token) {
    token = crypto.randomUUID();
    inviteTokens.set(token, calendarId);
  }
  return { url: `${origin}/invite/${token}` };
}

export function getInvitePreview(token: string): InvitePreview | { error: string } {
  const calendarId = inviteTokens.get(token);
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "초대 링크가 유효하지 않습니다." };
  return {
    calendarId: calendar.id,
    name: calendar.name,
    type: calendar.type,
    color: calendar.color,
    events: box.current.events
      .filter((event) => event.calendarId === calendar.id)
      .map((event) => toInvitePreviewEvent(event, calendar.type)),
    joinBlocked: inviteJoinBlocked(calendar),
  };
}

export function acceptInvite(token: string) {
  const calendarId = inviteTokens.get(token);
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "초대 링크가 유효하지 않습니다." };
  if (calendar.memberIds.includes(box.current.currentUserId)) {
    return { ok: true as const, calendarId: calendar.id, already: true };
  }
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
  delete metaBox.departures[departureKey(calendar.id, box.current.currentUserId)];
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === calendar.id
        ? {
            ...item,
            memberIds: [...item.memberIds, box.current.currentUserId],
            memberRoles: { ...item.memberRoles, [box.current.currentUserId]: "MEMBER" as const },
          }
        : item,
    ),
  };
  return { ok: true as const, calendarId: calendar.id };
}

export function addDuesExpense(input: {
  calendarId: string;
  title: string;
  amount: number;
  spentOn: string;
  memo?: string;
}) {
  const calendar = box.current.calendars.find((item) => item.id === input.calendarId);
  if (!calendar || (calendar.role !== "OWNER" && calendar.role !== "ADMIN")) {
    return { error: "방장과 부관리자만 사용 이력을 기록할 수 있습니다" };
  }
  box.current = {
    ...box.current,
    expenses: [
      {
        id: nid("exp"),
        calendarId: input.calendarId,
        title: input.title,
        amount: input.amount,
        spentOn: input.spentOn,
        memo: input.memo,
        createdBy: box.current.currentUserId,
      },
      ...box.current.expenses,
    ],
  };
  return { ok: true as const, state: getState() };
}

export function setMemberRole(calendarId: string, memberId: string, role: Role) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다" };
  const result = applyCalendarRoleChange(calendar, box.current.currentUserId, memberId, role);
  if ("error" in result) return result;
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) => (item.id === calendarId ? result.calendar : item)),
  };
  return { ok: true as const, state: getState() };
}

export function setShareMemberPhones(calendarId: string, share: boolean) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  const role =
    calendar?.memberRoles?.[box.current.currentUserId] ??
    (calendar?.memberIds.includes(box.current.currentUserId) ? calendar.role : "VIEWER");
  if (!calendar || calendar.type === "PERSONAL" || calendar.type === "ICAL" || calendar.isIcal) {
    return { error: "이 캘린더에서는 전화번호 공개를 바꿀 수 없습니다" };
  }
  if (role !== "OWNER" && role !== "ADMIN") {
    return { error: "방장과 부관리자만 전화번호 공개를 바꿀 수 있습니다" };
  }
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === calendarId ? { ...item, shareMemberPhones: share } : item,
    ),
  };
  return { ok: true as const, state: getState() };
}

export function setCalendarBank(
  calendarId: string,
  input: { bankName: string; bankAccount: string; bankHolder: string },
) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar || calendar.isIcal || calendar.type === "ICAL") {
    return { error: "이 캘린더에는 입금 계좌를 넣을 수 없습니다" };
  }
  if (!isOfficerRole(calendar.role)) {
    return { error: "방장과 부관리자만 입금 계좌를 저장할 수 있습니다" };
  }
  const bankName = input.bankName.trim();
  const bankAccount = input.bankAccount.trim();
  const bankHolder = input.bankHolder.trim();
  if (!bankName || !bankAccount || !bankHolder) {
    return { error: "은행, 계좌번호, 예금주를 모두 넣어 주세요." };
  }
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === calendarId ? { ...item, bankName, bankAccount, bankHolder } : item,
    ),
  };
  return { ok: true as const, state: getState() };
}

export function pokeSplit(input: {
  eventId: string;
  memberIds: string[];
  total: number;
  people: number;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  saveAccount?: boolean;
}) {
  const event = box.current.events.find((item) => item.id === input.eventId);
  if (!event) return { error: "일정을 찾을 수 없습니다" };
  const calendar = box.current.calendars.find((item) => item.id === event.calendarId);
  if (!calendar) return { error: "캘린더를 찾을 수 없습니다" };
  if (!canCreateCalendarEvents(calendar)) {
    return { error: "이 캘린더에서는 엔빵 콕콕을 보낼 수 없습니다." };
  }
  const uniqueIds = [...new Set(input.memberIds)].filter((id) => calendar.memberIds.includes(id));
  if (uniqueIds.length === 0) {
    return { error: "콕콕을 받을 멤버를 선택해 주세요." };
  }
  const people = Math.floor(input.people);
  const total = Math.floor(input.total);
  if (people < 1 || total < 1) {
    return { error: "총 금액과 나눌 인원을 확인해 주세요." };
  }
  const bankName = input.bankName.trim();
  const bankAccount = input.bankAccount.trim();
  const bankHolder = input.bankHolder.trim();
  if (!formatBankLine({ bankName, bankAccount, bankHolder })) {
    return { error: "입금 계좌(은행·계좌번호·예금주)를 넣어 주세요." };
  }
  if (input.saveAccount && isOfficerRole(calendar.role)) {
    const saved = setCalendarBank(calendar.id, { bankName, bankAccount, bankHolder });
    if ("error" in saved && saved.error) return saved;
  }
  const { perPerson, remainder } = splitBill(total, people);
  const sender =
    box.current.members.find((member) => member.id === box.current.currentUserId)?.name ?? "멤버";
  const createdAt = new Date().toISOString();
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
  const notifications = uniqueIds.map(() => ({
    id: nid("ntf"),
    channel: "PUSH" as const,
    calendarId: calendar.id,
    createdAt,
    title: "엔빵 콕콕",
    message,
  }));
  box.current = {
    ...box.current,
    notifications: [...notifications, ...box.current.notifications],
  };
  return {
    pokedCount: uniqueIds.length,
    names: uniqueIds.map(
      (id) => box.current.members.find((member) => member.id === id)?.name ?? id,
    ),
    perPerson,
    remainder,
    message,
    recipientIds: uniqueIds,
  };
}

export function findAccountByToken(token: string) {
  const row = Object.values(metaBox.emails).find((item) => item.token === token);
  if (!row) return null;
  return {
    memberId: row.memberId,
    name: row.name,
    provider: "email" as const,
    kakaoAuthenticated: false,
  };
}

export function ensurePersonalCalendar(memberId: string) {
  const has = box.current.calendars.some(
    (calendar) => calendar.type === "PERSONAL" && calendar.memberIds.includes(memberId),
  );
  if (has) return;
  box.current = {
    ...box.current,
    calendars: [
      ...box.current.calendars,
      {
        id: nid("cal"),
        name: "내 일정",
        type: "PERSONAL" as const,
        color: "#0891b2",
        role: "OWNER" as const,
        canWrite: true,
        isIcal: false,
        memberIds: [memberId],
        memberRoles: { [memberId]: "OWNER" as const },
      },
    ],
  };
}

export function signUpWithEmail(input: {
  name: string;
  email: string;
  passwordHash: string;
  phone: string;
  birthDate: string;
}) {
  if (metaBox.emails[input.email]) return { error: "이미 가입된 이메일입니다." };
  if (
    isDuplicateIdentity(
      { name: input.name, birthDate: input.birthDate, phone: input.phone },
      Object.values(metaBox.emails),
    )
  ) {
    return { error: EXISTING_ACCOUNT_MESSAGE };
  }
  const memberId = nid("user");
  const token = crypto.randomUUID();
  metaBox.emails[input.email] = {
    memberId,
    name: input.name,
    phone: input.phone,
    birthDate: input.birthDate,
    passwordHash: input.passwordHash,
    token,
    emailVerifiedAt: new Date().toISOString(),
  };
  box.current = {
    ...box.current,
    currentUserId: memberId,
    members: [
      ...box.current.members,
      { id: memberId, name: input.name, isMe: true, provider: "email" as const, phone: input.phone },
    ].map((member) => ({ ...member, isMe: member.id === memberId })),
  };
  ensurePersonalCalendar(memberId);
  return { token, memberId, name: input.name, provider: "email" as const };
}

export function loginWithEmail(
  email: string,
  passwordHashMatch: boolean,
  stored?: { memberId: string; name: string; token: string },
) {
  if (!stored || !passwordHashMatch) return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  box.current = {
    ...box.current,
    currentUserId: stored.memberId,
    members: box.current.members.map((member) => ({ ...member, isMe: member.id === stored.memberId })),
  };
  ensurePersonalCalendar(stored.memberId);
  return { token: stored.token, memberId: stored.memberId, name: stored.name, provider: "email" as const };
}

export function emailAccount(email: string) {
  return metaBox.emails[email];
}

export function emailIdentities() {
  return Object.values(metaBox.emails).map((item) => ({
    name: item.name,
    phone: item.phone,
    birthDate: item.birthDate,
  }));
}

export function findEmailByProfile(input: { name: string; birthDate: string; phone: string }) {
  const row = Object.entries(metaBox.emails).find(([, item]) => {
    return (
      normalizePersonName(item.name) === normalizePersonName(input.name) &&
      item.birthDate === input.birthDate &&
      item.phone === input.phone
    );
  });
  if (!row) return null;
  return { email: row[0], name: row[1].name, maskedEmail: maskEmail(row[0]) };
}

export function resetEmailPassword(email: string, passwordHash: string) {
  const row = metaBox.emails[email];
  if (!row) return { error: "가입된 이메일이 아닙니다." };
  row.passwordHash = passwordHash;
  return { ok: true as const };
}

export function hasUsedTrial(memberId: string) {
  return Object.values(metaBox.emails).some((item) => item.memberId === memberId && Boolean(item.trialUsedAt));
}

export function markTrialUsed(memberId: string) {
  for (const row of Object.values(metaBox.emails)) {
    if (row.memberId === memberId) row.trialUsedAt = new Date().toISOString();
  }
}

export function hasUsedFirstPayment(memberId: string) {
  if (
    Object.values(metaBox.emails).some((item) => item.memberId === memberId && Boolean(item.firstPaidAt))
  ) {
    return true;
  }
  return Object.values(billingBox.secrets).some(
    (secret) => secret.payerId === memberId && Boolean(secret.lastChargedAt),
  );
}

export function markFirstPaid(memberId: string) {
  for (const row of Object.values(metaBox.emails)) {
    if (row.memberId === memberId) row.firstPaidAt = new Date().toISOString();
  }
}

export function hasTrialBillingClaim(billingKey: string) {
  return Boolean(metaBox.trialClaims[hashBillingKey(billingKey)]);
}

export function claimTrialBillingKey(billingKey: string, memberId: string) {
  const hash = hashBillingKey(billingKey);
  if (metaBox.trialClaims[hash] && metaBox.trialClaims[hash] !== memberId) return false;
  metaBox.trialClaims[hash] = memberId;
  return true;
}

export function setShareDuesHistory(calendarId: string, share: boolean) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar || (calendar.role !== "OWNER" && calendar.role !== "ADMIN")) {
    return { error: "방장과 부관리자만 공개 범위를 바꿀 수 있습니다" };
  }
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) =>
      item.id === calendarId ? { ...item, shareDuesHistory: share } : item,
    ),
  };
  return { ok: true as const, state: getState() };
}

export function leaveCalendar(calendarId: string) {
  const calendar = box.current.calendars.find((item) => item.id === calendarId);
  if (!calendar) return { error: "캘린더를 찾지 못했습니다." };
  if (calendar.type === "PERSONAL") return { error: "개인 캘린더는 나갈 수 없습니다." };
  if (calendar.role === "OWNER") {
    return { error: "방장은 다른 멤버에게 권한을 넘긴 뒤에 나갈 수 있습니다." };
  }
  const me = box.current.currentUserId;
  if (!calendar.memberIds.includes(me)) return { error: "이미 이 캘린더에 없습니다." };
  metaBox.departures[departureKey(calendarId, me)] = true;
  box.current = {
    ...box.current,
    calendars: box.current.calendars.map((item) => {
      if (item.id !== calendarId) return item;
      const memberRoles = { ...item.memberRoles };
      delete memberRoles[me];
      return {
        ...item,
        memberIds: item.memberIds.filter((id) => id !== me),
        memberRoles,
      };
    }),
    calendarPrefs: {
      order: box.current.calendarPrefs.order.filter((id) => id !== calendarId),
      visibleIds: box.current.calendarPrefs.visibleIds.filter((id) => id !== calendarId),
    },
  };
  return { ok: true as const, calendarId, state: getState() };
}

export function savePushSubscription(input: {
  memberId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}) {
  metaBox.push[input.endpoint] = input;
}

export function deletePushSubscription(endpoint: string) {
  delete metaBox.push[endpoint];
}

export function pushSubscriptionsFor(memberIds: string[]) {
  const want = new Set(memberIds);
  return Object.values(metaBox.push).filter((item) => want.has(item.memberId));
}

export function dispatchDueReminders(now = new Date()) {
  const due: Array<{
    eventId: string;
    calendarId: string;
    title: string;
    offsetMinutes: number;
    memberIds: string[];
  }> = [];
  box.current = {
    ...box.current,
    reminders: box.current.reminders.map((reminder) => {
      if (reminder.sentAt) return reminder;
      const event = box.current.events.find((item) => item.id === reminder.eventId);
      if (!event) return reminder;
      const fireAt = new Date(event.startTime).getTime() - reminder.offsetMinutes * 60_000;
      if (now.getTime() < fireAt) return reminder;
      const calendar = box.current.calendars.find((item) => item.id === event.calendarId);
      due.push({
        eventId: event.id,
        calendarId: event.calendarId,
        title: event.title,
        offsetMinutes: reminder.offsetMinutes,
        memberIds: calendar?.memberIds ?? [],
      });
      return { ...reminder, sentAt: now.toISOString() };
    }),
  };
  return due;
}

export function addImprovement(titleRaw: string, bodyRaw: string) {
  const title = titleRaw.trim();
  const body = bodyRaw.trim();
  if (title.length < 1 || title.length > 80) {
    return { error: "제목은 1자에서 80자까지 입력해 주세요." };
  }
  if (body.length < 1 || body.length > 1000) {
    return { error: "내용은 1자에서 1000자까지 입력해 주세요." };
  }
  box.current = {
    ...box.current,
    improvements: [
      {
        id: nid("imp"),
        title,
        body,
        createdBy: box.current.currentUserId,
        createdAt: new Date().toISOString(),
      },
      ...box.current.improvements,
    ],
  };
  return { ok: true as const, state: getState() };
}
