import {
  readAutoLogin,
  readSessionToken,
  writeAutoLoginFlag,
  writeSessionToken,
} from "@/lib/session";

export async function GET() {
  const token = await readSessionToken();
  return Response.json({ persist: await readAutoLogin(), signedIn: Boolean(token) });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { persist?: boolean };
  const persist = Boolean(body.persist);
  const token = await readSessionToken();
  if (token) await writeSessionToken(token, persist);
  else await writeAutoLoginFlag(persist);
  return Response.json({ persist, signedIn: Boolean(token) });
}
