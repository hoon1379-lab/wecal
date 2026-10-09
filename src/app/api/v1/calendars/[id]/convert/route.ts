import { convertToClub, getState } from "@/lib/store";

export async function POST(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const result = convertToClub(id);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json({ ...result, state: getState() });
}
