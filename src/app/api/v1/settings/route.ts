import { getState, setShowLunar } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { showLunar: boolean };
  setShowLunar(body.showLunar);
  return Response.json({ settings: getState().settings });
}
