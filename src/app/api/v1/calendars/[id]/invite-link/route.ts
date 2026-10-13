import { withSession } from "@/lib/api-session";
import { ensureInviteLinkApp } from "@/lib/repository";

function requestOrigin(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const forwarded = request.headers.get("x-forwarded-proto");
  const proto = forwarded ?? new URL(request.url).protocol.replace(":", "");
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const origin = requestOrigin(request);
  const result = await ensureInviteLinkApp(id, origin);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
});
