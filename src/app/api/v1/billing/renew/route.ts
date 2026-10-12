import { renewDueSubscriptions } from "@/lib/billing";
import { tossCronSecret } from "@/lib/toss";

function authorized(request: Request) {
  const secret = tossCronSecret();
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const query = new URL(request.url).searchParams.get("secret") ?? "";
  return bearer === secret || query === secret;
}

async function run(request: Request) {
  if (!authorized(request)) {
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
