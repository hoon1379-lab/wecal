export function kakaoRestKey() {
  return process.env.KAKAO_REST_API_KEY?.trim() || "";
}

export function kakaoClientSecret() {
  return process.env.KAKAO_CLIENT_SECRET?.trim() || "";
}

export function kakaoJsKey() {
  return process.env.NEXT_PUBLIC_KAKAO_JS_KEY?.trim() || "";
}

export function isKakaoRestConfigured() {
  return Boolean(kakaoRestKey());
}

export function isKakaoJsConfigured() {
  return Boolean(kakaoJsKey());
}

export function kakaoRedirectUri(origin: string) {
  return process.env.KAKAO_REDIRECT_URI?.trim() || `${origin}/api/v1/auth/kakao/callback`;
}

export function kakaoAuthorizeUrl(origin: string, state: string) {
  const params = new URLSearchParams({
    client_id: kakaoRestKey(),
    redirect_uri: kakaoRedirectUri(origin),
    response_type: "code",
    scope: "profile_nickname,talk_message",
    state,
  });
  return `https://kauth.kakao.com/oauth/authorize?${params}`;
}

export async function exchangeKakaoCode(origin: string, code: string) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: kakaoRestKey(),
    redirect_uri: kakaoRedirectUri(origin),
    code,
  });
  const secret = kakaoClientSecret();
  if (secret) body.set("client_secret", secret);
  const response = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body,
  });
  const json = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!json.access_token) {
    throw new Error(json.error_description || json.error || "카카오 토큰을 받지 못했습니다.");
  }
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
  };
}

export async function fetchKakaoProfile(accessToken: string) {
  const response = await fetch("https://kapi.kakao.com/v2/user/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await response.json()) as {
    id?: number;
    kakao_account?: { profile?: { nickname?: string } };
    properties?: { nickname?: string };
    msg?: string;
  };
  if (!json.id) {
    throw new Error(json.msg || "카카오 프로필을 읽지 못했습니다.");
  }
  return {
    kakaoId: String(json.id),
    name:
      json.kakao_account?.profile?.nickname?.trim() ||
      json.properties?.nickname?.trim() ||
      "카카오 사용자",
  };
}
