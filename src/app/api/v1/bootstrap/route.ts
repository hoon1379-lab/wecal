import { getAppState } from "@/lib/repository";

export async function GET() {
  return Response.json(await getAppState());
}
