import { withSession } from "@/lib/api-session";
import { setMemberRoleApp } from "@/lib/repository";
import type { Role } from "@/lib/types";

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as { memberId?: string; role?: Role };
  if (!body.memberId || (body.role !== "OWNER" && body.role !== "ADMIN")) {
    return Response.json({ error: "멤버와 권한을 선택해 주세요." }, { status: 400 });
  }
  const result = await setMemberRoleApp(id, body.memberId, body.role);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
});
