import { dispatchTrialNotices } from "./billing";
import { sendPushToMembers } from "./push";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import { REMINDER_OPTIONS } from "./types";

function reminderLabel(offsetMinutes: number) {
  return REMINDER_OPTIONS.find((option) => option.value === offsetMinutes)?.label ?? "사전 알림";
}

async function deliver(
  memberIds: string[],
  title: string,
  body: string,
  url: string,
  tag?: string,
) {
  try {
    return await sendPushToMembers(memberIds, { title, body, url, tag });
  } catch {
    return { sent: 0 };
  }
}

export async function dispatchDueReminders(now = new Date()) {
  const trial = await dispatchTrialNotices(now);
  if (!isSupabaseConfigured()) {
    const due = memory.dispatchDueReminders(now);
    for (const item of due) {
      await deliver(
        item.memberIds,
        `사전 알림 · ${item.title}`,
        `${reminderLabel(item.offsetMinutes)}입니다. 지금 일정을 확인해 주세요.`,
        `/app?calendar=${item.calendarId}`,
        `wecal-reminder:${item.eventId}:${item.offsetMinutes}`,
      );
    }
    return { sent: due.length + trial.sent, trial: trial.sent };
  }

  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from("event_reminders")
    .select("event_id,offset_minutes,channel")
    .is("sent_at", null);
  if (error) throw new Error(`사전 알림 조회 실패: ${error.message}`);
  if (!rows?.length) return { sent: trial.sent, trial: trial.sent };

  const eventIds = [...new Set(rows.map((row) => row.event_id as string))];
  const { data: events, error: eventError } = await supabase
    .from("events")
    .select("id,title,calendar_id,start_time")
    .in("id", eventIds);
  if (eventError) throw new Error(`일정 조회 실패: ${eventError.message}`);
  const eventById = new Map((events ?? []).map((event) => [event.id as string, event]));
  const calendarIds = [
    ...new Set((events ?? []).map((event) => event.calendar_id as string).filter(Boolean)),
  ];
  const { data: members, error: memberError } = calendarIds.length
    ? await supabase.from("calendar_members").select("calendar_id,member_id").in("calendar_id", calendarIds)
    : { data: [], error: null };
  if (memberError) throw new Error(`멤버 조회 실패: ${memberError.message}`);
  const membersByCalendar = new Map<string, string[]>();
  for (const row of members ?? []) {
    const list = membersByCalendar.get(row.calendar_id as string) ?? [];
    list.push(row.member_id as string);
    membersByCalendar.set(row.calendar_id as string, list);
  }

  let sent = 0;
  const firedAt = now.toISOString();
  for (const row of rows) {
    const event = eventById.get(row.event_id as string);
    if (!event?.start_time) continue;
    const fireAt = new Date(event.start_time as string).getTime() - Number(row.offset_minutes) * 60_000;
    if (now.getTime() < fireAt) continue;
    const title = (event.title as string) || "일정";
    const delivered = await deliver(
      membersByCalendar.get(event.calendar_id as string) ?? [],
      `사전 알림 · ${title}`,
      `${reminderLabel(Number(row.offset_minutes))}입니다. 지금 일정을 확인해 주세요.`,
      `/app?calendar=${event.calendar_id}`,
      `wecal-reminder:${event.id}:${row.offset_minutes}`,
    );
    if (delivered.sent < 1) continue;
    const { error: updateError } = await supabase
      .from("event_reminders")
      .update({ sent_at: firedAt })
      .eq("event_id", row.event_id)
      .eq("offset_minutes", row.offset_minutes)
      .eq("channel", row.channel);
    if (updateError) throw new Error(`사전 알림 표시 실패: ${updateError.message}`);
    sent += 1;
  }
  return { sent: sent + trial.sent, trial: trial.sent };
}

let lastSweep = 0;
export function scheduleReminderSweep() {
  const now = Date.now();
  if (now - lastSweep < 30_000) return;
  lastSweep = now;
  void dispatchDueReminders().catch(() => {
    lastSweep = 0;
  });
}
