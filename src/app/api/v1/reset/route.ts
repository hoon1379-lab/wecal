import { withSession } from "@/lib/api-session";
import { getAppState } from "@/lib/repository";

export const POST = withSession(async () => {
  return Response.json(await getAppState());
});
