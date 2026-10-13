import { withSession } from "@/lib/api-session";
import { rsvpApp } from "@/lib/repository";

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as {
    status: "CONFIRMED" | "WAITLIST" | "DECLINED";
    guestCount?: number;
  };
  const result = await rsvpApp(id, body.status, body.guestCount ?? 0);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ ok: true, promoted: result.promoted, state: result.state });
});
