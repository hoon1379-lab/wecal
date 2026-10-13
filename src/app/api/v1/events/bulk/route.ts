import { withSession } from "@/lib/api-session";
import { bulkCreateApp } from "@/lib/repository";
import type { BulkCreateRequest } from "@/lib/types";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as BulkCreateRequest;
  const result = await bulkCreateApp(body);
  return Response.json(result.response, { status: result.status });
});
