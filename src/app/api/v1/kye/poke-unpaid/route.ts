import { pokeUnpaidApp } from "@/lib/repository";

export async function POST(request: Request) {
  const body = (await request.json()) as { calendarId?: string };
  const result = await pokeUnpaidApp(body.calendarId ?? "");
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
}
