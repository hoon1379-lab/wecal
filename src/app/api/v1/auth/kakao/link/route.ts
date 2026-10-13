import { withSession } from "@/lib/api-session";
import { linkKakaoAccount } from "@/lib/accounts";
import { fetchKakaoProfile } from "@/lib/kakao-oauth";
import { readSessionToken, writeSessionToken } from "@/lib/session";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as { accessToken?: string };
  if (!body.accessToken) {
    return Response.json({ error: "카카오 토큰이 없습니다." }, { status: 400 });
  }
  try {
    const profile = await fetchKakaoProfile(body.accessToken);
    const linked = await linkKakaoAccount({
      kakaoId: profile.kakaoId,
      name: profile.name,
      accessToken: body.accessToken,
      currentToken: await readSessionToken(),
    });
    if ("error" in linked) {
      return Response.json({ error: linked.error }, { status: 400 });
    }
    await writeSessionToken(linked.token);
    return Response.json({ ok: true, name: linked.name, authenticated: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "카카오 인증에 실패했습니다." },
      { status: 400 },
    );
  }
});
