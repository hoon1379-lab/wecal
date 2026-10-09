import { pokeApp } from "@/lib/repository";

export async function POST(request: Request) {
  const body = (await request.json()) as { calendarId: string; userId: string };
  const result = await pokeApp(body.calendarId, body.userId);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json({ ok: true, ...result });
}
