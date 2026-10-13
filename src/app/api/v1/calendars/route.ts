import { withSession } from "@/lib/api-session";
import { createCalendarApp } from "@/lib/repository";
import type { CreateCalendarInput } from "@/lib/types";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as CreateCalendarInput;
  const result = await createCalendarApp(body);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json({ ok: true, ...result }, { status: 201 });
});
