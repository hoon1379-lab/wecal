import { setDaySchemeApp } from "@/lib/repository";
import { parseDayScheme, type DayScheme } from "@/lib/types";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as { dayScheme?: DayScheme };
  if (body.dayScheme !== "NONE" && body.dayScheme !== "FIVE" && body.dayScheme !== "TEN") {
    return Response.json({ error: "5부제 또는 10부제를 선택해 주세요." }, { status: 400 });
  }
  const result = await setDaySchemeApp(id, parseDayScheme(body.dayScheme));
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
}
