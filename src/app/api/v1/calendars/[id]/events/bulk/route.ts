import { withSession } from "@/lib/api-session";
import { bulkCreateApp } from "@/lib/repository";
import type { BulkCreateRequest } from "@/lib/types";

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as BulkCreateRequest;
  const result = await bulkCreateApp({
    ...body,
    calendar_ids: [...new Set([...(body.calendar_ids ?? []), id])],
  });
  return Response.json(result.response, { status: result.status });
});
