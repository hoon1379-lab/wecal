import { withSession } from "@/lib/api-session";
import { getAppState, markPaidApp, matchNames, requirePaidOfficerCalendar } from "@/lib/repository";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as { calendarId: string; text: string };
  const gate = await requirePaidOfficerCalendar(body.calendarId);
  if ("error" in gate && gate.error) {
    return Response.json(gate, { status: 400 });
  }
  const matches = [
    ...body.text.matchAll(/([가-힣]{2,4})\s*님?\s*([\d,]+)원/g),
  ];
  const names = matches.map((m) => m[1]);
  const members = await matchNames(names);
  for (const m of members) {
    await markPaidApp(body.calendarId, m.id, "입금 알림 파싱");
  }
  return Response.json({
    ok: true,
    matched: members.map((m) => m.name),
    state: await getAppState(),
  });
});
