import { getState, markPaid, matchNamesToMembers } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { calendarId: string; text: string };
  const matches = [
    ...body.text.matchAll(/([가-힣]{2,4})\s*님?\s*([\d,]+)원/g),
  ];
  const names = matches.map((m) => m[1]);
  const members = matchNamesToMembers(names);
  for (const m of members) markPaid(body.calendarId, m.id, "입금 알림 파싱");
  return Response.json({
    ok: true,
    matched: members.map((m) => m.name),
    state: getState(),
  });
}
