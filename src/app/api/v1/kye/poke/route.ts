import { getState, poke } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { calendarId: string; userId: string };
  const result = poke(body.calendarId, body.userId);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json({ ok: true, ...result, state: getState() });
}
