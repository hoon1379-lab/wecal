import { withSession } from "@/lib/api-session";
import { getAppState } from "@/lib/repository";
import { scheduleReminderSweep } from "@/lib/reminders";

export const GET = withSession(async () => {
  scheduleReminderSweep();
  return Response.json(await getAppState());
});
