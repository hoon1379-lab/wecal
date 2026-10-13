import { renewDueSubscriptions } from "@/lib/billing";
import { cronAuthorized } from "@/lib/toss";

async function run(request: Request) {
  if (!cronAuthorized(request)) {
    return Response.json({ error: "자동청구 권한이 없습니다." }, { status: 401 });
  }
  const result = await renewDueSubscriptions();
  if ("error" in result && result.error && result.charged === 0 && result.failed === 0) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
