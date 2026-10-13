import { withSession } from "@/lib/api-session";
import { setShowLunarApp } from "@/lib/repository";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as { showLunar: boolean };
  const settings = await setShowLunarApp(body.showLunar);
  return Response.json({ settings });
});
