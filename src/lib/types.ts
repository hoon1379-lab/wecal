export type CalendarType = "KYE" | "CLUB" | "SMALL" | "WORK" | "PERSONAL" | "COUPLE" | "ICAL";

export type WorkType =
  | "FIELD"
  | "TRIP"
  | "WORK_FROM_HOME"
  | "LEAVE"
  | "MEETING";

export type Visibility = "PUBLIC" | "BUSY";
export type AttendanceStatus = "CONFIRMED" | "WAITLIST" | "DECLINED";
export type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
export type ReminderOffset = 10080 | 2880 | 1440 | 720 | 240 | 120 | 60 | 30 | 10;

export type AuthProvider = "kakao" | "google" | "naver" | "apple" | "email";
export type BillingPlanId = "seat4" | "seat14" | "seat100";

export interface Member {
  id: string;
  name: string;
  isMe?: boolean;
  provider?: AuthProvider;
  kakaoAuthenticated?: boolean;
  phone?: string;
}

export interface KakaoAuthState {
  jsConfigured: boolean;
  restConfigured: boolean;
  authenticated: boolean;
}

export interface Calendar {
  id: string;
  name: string;
  type: CalendarType;
  color: string;
  role: Role;
  canWrite: boolean;
  isIcal: boolean;
  memberIds: string[];
  duesAmount?: number;
  kyeRecipientMonth?: string;
  kyeRecipientId?: string;
  kyeDay?: number;
  icalUrl?: string;
  shareDuesHistory?: boolean;
  shareMemberPhones?: boolean;
  bankName?: string;
  bankAccount?: string;
  bankHolder?: string;
  memberRoles?: Record<string, Role>;
  billingPlan?: BillingPlanId | null;
  billingCardLabel?: string;
  billingNextChargeAt?: string;
  billingLastChargedAt?: string;
  billingTrialStartedAt?: string;
  billingCancelAt?: string;
  billingWriteLocked?: boolean;
}

export type SeriesScope = "this" | "future" | "all";

export interface UpdateEventInput {
  title: string;
  location?: string;
  date: string;
  start: string;
  end: string;
  isAllDay: boolean;
  hasPoll?: boolean;
  capacityLimit?: number | null;
  allowWaitlist?: boolean;
  allowGuest?: boolean;
  showDday?: boolean;
  workType?: WorkType | null;
  visibility?: Visibility;
  updatedAt?: string;
  scope?: SeriesScope;
}

export interface CreateCalendarInput {
  name: string;
  type: Exclude<CalendarType, "ICAL">;
  color: string;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  location?: string;
  workType?: WorkType | null;
  visibility: Visibility;
  hasPoll: boolean;
  pollId?: string;
  capacityLimit?: number | null;
  allowWaitlist?: boolean;
  allowGuest?: boolean;
  isKyeDay?: boolean;
  showDday?: boolean;
  bulkGroupId?: string;
  crossPostGroupId?: string;
  createdBy: string;
  recurrenceNote?: string;
  updatedAt?: string;
}

export interface PollResponse {
  pollId: string;
  eventId: string;
  userId: string;
  status: AttendanceStatus;
  guestCount: number;
}

export interface DuesRecord {
  calendarId: string;
  month: string;
  userId: string;
  paid: boolean;
  amount: number;
  matchedFrom?: string;
}

export interface DuesExpense {
  id: string;
  calendarId: string;
  title: string;
  amount: number;
  spentOn: string;
  memo?: string;
  createdBy: string;
}

export interface AppNotification {
  id: string;
  channel: "KAKAO" | "PUSH";
  message: string;
  createdAt: string;
  calendarId: string;
  title: string;
}

export interface EventReminder {
  eventId: string;
  offsetMinutes: ReminderOffset;
  channel: "PUSH" | "KAKAO";
  sentAt?: string;
}

export interface AppSettings {
  showLunar: boolean;
  billingPlan: BillingPlanId | null;
}

export interface CalendarPrefs {
  order: string[];
  visibleIds: string[];
}

export interface Improvement {
  id: string;
  title: string;
  body: string;
  createdBy: string;
  createdAt: string;
}

export interface AppState {
  currentUserId: string;
  members: Member[];
  trialUsed: boolean;
  firstPaymentUsed: boolean;
  kakao: KakaoAuthState;
  calendars: Calendar[];
  events: CalendarEvent[];
  responses: PollResponse[];
  dues: DuesRecord[];
  expenses: DuesExpense[];
  notifications: AppNotification[];
  reminders: EventReminder[];
  improvements: Improvement[];
  settings: AppSettings;
  calendarPrefs: CalendarPrefs;
}

export interface OccurrenceInput {
  start_time: string;
  end_time: string;
}

export interface CommonPayload {
  title: string;
  work_type?: WorkType | null;
  is_all_day?: boolean;
  has_poll?: boolean;
  visibility?: Visibility;
  location?: string;
  capacity_limit?: number | null;
  allow_waitlist?: boolean;
  allow_guest?: boolean;
  is_kye_day?: boolean;
  show_dday?: boolean;
  reminder_offsets?: ReminderOffset[];
  recurrence_note?: string;
}

export interface TypeOverride {
  work_type?: WorkType | null;
  visibility?: Visibility;
  has_poll?: boolean;
  capacity_limit?: number | null;
  allow_waitlist?: boolean;
  allow_guest?: boolean;
  is_kye_day?: boolean;
  show_dday?: boolean;
}

export interface BulkCreateRequest {
  calendar_ids?: string[];
  calendar_id?: string;
  common_payload: CommonPayload;
  type_overrides?: Record<string, TypeOverride>;
  occurrences: OccurrenceInput[];
}

export interface BulkCreatedEvent {
  id: string;
  calendar_id: string;
  date: string;
  title: string;
}

export interface PartialFailure {
  calendar_id: string;
  reason: string;
}

export interface BulkCreateResponse {
  success: boolean;
  created_count: number;
  cross_post_group_id: string | null;
  bulk_group_id: string | null;
  partial_failures: PartialFailure[];
  events: BulkCreatedEvent[];
}

export const REMINDER_OPTIONS: ReadonlyArray<{
  value: ReminderOffset;
  label: string;
}> = [
  { value: 10080, label: "일주일 전" },
  { value: 2880, label: "2일 전" },
  { value: 1440, label: "하루 전" },
  { value: 720, label: "12시간 전" },
  { value: 240, label: "4시간 전" },
  { value: 120, label: "2시간 전" },
  { value: 60, label: "1시간 전" },
  { value: 30, label: "30분 전" },
  { value: 10, label: "10분 전" },
];

export const TYPE_DOT: Record<Exclude<CalendarType, "ICAL">, string> = {
  KYE: "#22c55e",
  CLUB: "#eab308",
  SMALL: "#f97316",
  WORK: "#8b5cf6",
  PERSONAL: "#0891b2",
  COUPLE: "#db2777",
};

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "방장",
  ADMIN: "부관리자",
  MEMBER: "멤버",
  VIEWER: "보기",
};

export function isOfficerRole(role: Role) {
  return role === "OWNER" || role === "ADMIN";
}

export function canRenameCalendar(calendar: Calendar) {
  return isOfficerRole(calendar.role);
}

export function canSeePhoneOnCalendar(calendar: Calendar, viewerId: string, memberId: string) {
  if (memberId === viewerId) return true;
  if (isOfficerRole(calendar.role)) return true;
  return Boolean(calendar.shareMemberPhones);
}

export function visibleMemberPhone(viewerId: string, member: Member, calendars: Calendar[]) {
  if (!member.phone) return undefined;
  if (member.id === viewerId) return member.phone;
  const allowed = calendars.some(
    (calendar) =>
      calendar.memberIds.includes(viewerId) &&
      calendar.memberIds.includes(member.id) &&
      canSeePhoneOnCalendar(calendar, viewerId, member.id),
  );
  return allowed ? member.phone : undefined;
}

/** 13명 이하 일반 캘린더는 멤버도 일정을 수정한다. 14명부터는 운영진만 수정한다. */
export const OPEN_EVENT_EDIT_LIMIT = 13;

/** 개인·업무·커플은 멤버면 누구나 일정을 등록·수정한다. */
export const OPEN_CREATE_TYPES: CalendarType[] = ["PERSONAL", "WORK", "COUPLE"];

export function isOpenCreateType(type: CalendarType) {
  return OPEN_CREATE_TYPES.includes(type);
}

function isWritableMember(calendar: Calendar) {
  if (calendar.billingWriteLocked) return false;
  return !calendar.isIcal && calendar.type !== "ICAL" && calendar.role !== "VIEWER";
}

export function canCreateCalendarEvents(calendar: Calendar) {
  return canEditCalendarEvents(calendar);
}

export function canInviteToCalendar(calendar: Calendar) {
  if (calendar.billingWriteLocked) return false;
  return !calendar.isIcal && calendar.type !== "ICAL" && calendar.role !== "VIEWER";
}

export function canVoteOnCalendar(calendar: Calendar) {
  return calendar.role !== "VIEWER" && !calendar.isIcal && !calendar.billingWriteLocked;
}

export function canEditCalendarEvents(calendar: Calendar) {
  if (!isWritableMember(calendar)) return false;
  if (isOfficerRole(calendar.role) || isOpenCreateType(calendar.type)) {
    return true;
  }
  return calendar.memberIds.length <= OPEN_EVENT_EDIT_LIMIT;
}

export function canDeleteCalendarEvents(calendar: Calendar) {
  return canEditCalendarEvents(calendar);
}

export function eventEditDeniedMessage(calendar: Calendar | undefined) {
  if (!calendar || calendar.isIcal || calendar.type === "ICAL" || calendar.role === "VIEWER") {
    return "보기 권한과 구독 캘린더에서는 일정을 수정할 수 없습니다.";
  }
  if (calendar.billingWriteLocked) {
    return "이용권이 없어 보기만 할 수 있습니다. 이후 일정 권한은 방장이 이용권을 결제하면 다시 열립니다.";
  }
  if (!isOpenCreateType(calendar.type) && calendar.memberIds.length > OPEN_EVENT_EDIT_LIMIT) {
    return "14명 이상 캘린더는 방장과 부관리자만 일정을 수정할 수 있습니다.";
  }
  return "이 캘린더에서는 일정을 수정할 수 없습니다.";
}

export function eventAuthorName(members: Member[], createdBy: string) {
  if (!createdBy || createdBy === "ical") return "";
  return members.find((member) => member.id === createdBy)?.name ?? "";
}

export const COUPLE_MEMBER_LIMIT = 2;

export function coupleFullMessage(calendar: Pick<Calendar, "type" | "memberIds">) {
  if (calendar.type === "COUPLE" && calendar.memberIds.length >= COUPLE_MEMBER_LIMIT) {
    return "커플 캘린더는 두 명까지입니다.";
  }
  return null;
}

export const TYPE_LABEL: Record<CalendarType, string> = {
  KYE: "계모임",
  CLUB: "동호회",
  SMALL: "소모임",
  WORK: "업무",
  PERSONAL: "개인",
  COUPLE: "커플",
  ICAL: "iCal",
};

export const WORK_TYPE_LABEL: Record<WorkType, string> = {
  FIELD: "외근",
  TRIP: "출장",
  WORK_FROM_HOME: "재택",
  LEAVE: "연차·휴가",
  MEETING: "회의",
};

export const COLOR_SUNDAY = "#FF4D4F";
export const COLOR_SATURDAY = "#1890FF";
export const COLOR_WEEKDAY = "#1F2328";
export const COLOR_LUNAR = "#8C8C8C";

export const MOBILE_BADGE: Record<
  "ALL" | Exclude<CalendarType, "ICAL">,
  { bg: string; fg: string; border?: string }
> = {
  ALL: { bg: "#2D3748", fg: "#ffffff" },
  KYE: { bg: "#135D84", fg: "#ffffff" },
  CLUB: { bg: "#000000", fg: "#ffffff" },
  SMALL: { bg: "#ffffff", fg: "#111111", border: "#2E7D32" },
  WORK: { bg: "#D95C1C", fg: "#ffffff" },
  PERSONAL: { bg: "#0891b2", fg: "#ffffff" },
  COUPLE: { bg: "#db2777", fg: "#ffffff" },
};
