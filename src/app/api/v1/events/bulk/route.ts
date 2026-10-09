import { bulkCreateFromRequest } from "@/lib/store";
import type { BulkCreateRequest } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as BulkCreateRequest;
  const result = bulkCreateFromRequest(body);
  return Response.json(result.response, { status: result.status });
}
