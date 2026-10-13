import { withSession } from "@/lib/api-session";
import { createImprovementApp } from "@/lib/repository";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as { title?: string; body?: string };
  const result = await createImprovementApp(body.title ?? "", body.body ?? "");
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});
