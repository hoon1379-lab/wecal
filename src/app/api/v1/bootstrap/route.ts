import { getAppState } from "@/lib/repository";
import { scheduleReminderSweep } from "@/lib/reminders";

export async function GET() {
  scheduleReminderSweep();
  return Response.json(await getAppState());
}
