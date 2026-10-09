import { rsvp } from "@/lib/store";
import { getState } from "@/lib/store";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as {
    status: "CONFIRMED" | "WAITLIST" | "DECLINED";
    guestCount?: number;
  };
  const result = rsvp(id, body.status, body.guestCount ?? 0);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ ok: true, promoted: result.promoted, state: getState() });
}
