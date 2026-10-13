import { withSession } from "@/lib/api-session";
import { pokeUnpaidApp } from "@/lib/repository";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as { calendarId?: string };
  const result = await pokeUnpaidApp(body.calendarId ?? "");
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
});
