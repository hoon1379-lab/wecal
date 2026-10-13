import { findIdByProfile } from "@/lib/accounts";

export async function POST(request: Request) {
  const body = (await request.json()) as { name?: string; birthDate?: string; phone?: string };
  const result = await findIdByProfile({
    name: body.name ?? "",
    birthDate: body.birthDate ?? "",
    phone: body.phone ?? "",
  });
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}
