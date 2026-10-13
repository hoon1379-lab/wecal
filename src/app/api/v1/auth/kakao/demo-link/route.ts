import { withSession } from "@/lib/api-session";
import { findAccountByToken, linkKakaoAccount, signUpAccount } from "@/lib/accounts";
import { isKakaoJsConfigured, isKakaoRestConfigured } from "@/lib/kakao-oauth";
import { readSessionToken, writeSessionToken } from "@/lib/session";

export const POST = withSession(async (request: Request) => {
  if (process.env.NODE_ENV === "production" || isKakaoRestConfigured() || isKakaoJsConfigured()) {
    return Response.json(
      { error: "카카오 앱 키가 있습니다. 카카오 로그인으로 인증해 주세요." },
      { status: 400 },
    );
  }
  const body = (await request.json()) as { name?: string };
  const token = await readSessionToken();
  const current = token ? await findAccountByToken(token) : null;
  const name = (body.name ?? current?.name ?? "").trim();
  if (!name) {
    return Response.json({ error: "카카오 프로필 이름을 입력해 주세요." }, { status: 400 });
  }
  const created = current
    ? { token, memberId: current.memberId, name: current.name, provider: "kakao" as const }
    : await signUpAccount("kakao", name);
  if ("error" in created) {
    return Response.json({ error: created.error }, { status: 400 });
  }
  const linked = await linkKakaoAccount({
    kakaoId: `demo:${created.memberId}`,
    name: created.name,
    accessToken: "demo",
    currentToken: created.token,
  });
  if ("error" in linked) {
    return Response.json({ error: linked.error }, { status: 400 });
  }
  await writeSessionToken(linked.token);
  return Response.json({ ok: true, name: linked.name, authenticated: true, demo: true });
});
