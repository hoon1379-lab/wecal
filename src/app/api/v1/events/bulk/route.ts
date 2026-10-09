import { bulkCreateApp } from "@/lib/repository";
import type { BulkCreateRequest } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as BulkCreateRequest;
  const result = await bulkCreateApp(body);
  return Response.json(result.response, { status: result.status });
}
