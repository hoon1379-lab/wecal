import { bulkCreateFromRequest } from "@/lib/store";
import type { BulkCreateRequest } from "@/lib/types";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as BulkCreateRequest;
  const result = bulkCreateFromRequest({
    ...body,
    calendar_ids: [...new Set([...(body.calendar_ids ?? []), id])],
  });
  return Response.json(result.response, { status: result.status });
}
