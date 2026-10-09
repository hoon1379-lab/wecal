import { setShowLunarApp } from "@/lib/repository";

export async function POST(request: Request) {
  const body = (await request.json()) as { showLunar: boolean };
  const settings = await setShowLunarApp(body.showLunar);
  return Response.json({ settings });
}
