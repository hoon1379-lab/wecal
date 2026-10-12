import { isOfficerRole, type Calendar, type Role } from "./types";

export function memberRoleOn(calendar: Calendar, userId: string, currentUserId?: string): Role {
  const stored = calendar.memberRoles?.[userId];
  if (stored) return stored;
  if (currentUserId && userId === currentUserId) return calendar.role;
  return "MEMBER";
}

export function applyCalendarRoleChange(
  calendar: Calendar,
  currentUserId: string,
  memberId: string,
  nextRole: Role,
): { error: string } | { calendar: Calendar } {
  if (calendar.isIcal || calendar.type === "ICAL" || calendar.type === "PERSONAL") {
    return { error: "이 캘린더는 권한을 넘길 수 없습니다." };
  }
  if (!calendar.memberIds.includes(memberId)) {
    return { error: "이 캘린더 멤버가 아닙니다." };
  }
  if (!isOfficerRole(calendar.role)) {
    return { error: "방장과 부관리자만 권한을 부여할 수 있습니다." };
  }
  if (nextRole !== "OWNER" && nextRole !== "ADMIN") {
    return { error: "방장 위임 또는 부관리자 등록만 할 수 있습니다." };
  }
  if (nextRole === "OWNER") {
    if (calendar.role !== "OWNER") {
      return { error: "방장만 방장 권한을 위임할 수 있습니다." };
    }
    if (memberId === currentUserId) {
      return { error: "다른 멤버에게 방장 권한을 넘기세요." };
    }
  }
  const targetRole = memberRoleOn(calendar, memberId, currentUserId);
  if (nextRole === "ADMIN" && targetRole === "OWNER") {
    return { error: "방장은 권한 위임으로만 바꿉니다." };
  }
  if (nextRole === "ADMIN" && targetRole === "ADMIN") {
    return { error: "이미 부관리자입니다." };
  }

  const roles: Record<string, Role> = {};
  for (const id of calendar.memberIds) {
    roles[id] = memberRoleOn(calendar, id, currentUserId);
  }
  if (nextRole === "OWNER") {
    for (const id of calendar.memberIds) {
      if (roles[id] === "OWNER") roles[id] = "ADMIN";
    }
  }
  roles[memberId] = nextRole;

  return {
    calendar: {
      ...calendar,
      memberRoles: roles,
      role: roles[currentUserId] ?? calendar.role,
    },
  };
}
