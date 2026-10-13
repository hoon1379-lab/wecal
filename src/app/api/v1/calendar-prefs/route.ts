import { withSession } from "@/lib/api-session";
import { setCalendarPrefsApp } from "@/lib/repository";
import type { CalendarPrefs } from "@/lib/types";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as CalendarPrefs;
  const result = await setCalendarPrefsApp({
    order: Array.isArray(body.order) ? body.order : [],
    visibleIds: Array.isArray(body.visibleIds) ? body.visibleIds : [],
  });
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});
