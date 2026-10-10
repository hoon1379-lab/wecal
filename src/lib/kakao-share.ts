import { kakaoJsKey } from "./kakao-oauth";

const KAKAO_SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.5/kakao.min.js";

type KakaoAuthResult = {
  access_token?: string;
};

type KakaoSdk = {
  isInitialized: () => boolean;
  init: (key: string) => void;
  Auth: {
    login: (options: {
      scope?: string;
      throughTalk?: boolean;
      success: (auth: KakaoAuthResult) => void;
      fail: (error: { error?: string; error_description?: string }) => void;
    }) => void;
    setAccessToken: (token: string) => void;
  };
  Share: {
    sendDefault: (options: {
      objectType: "feed";
      content: {
        title: string;
        description: string;
        imageUrl: string;
        link: { mobileWebUrl: string; webUrl: string };
      };
      buttons: Array<{
        title: string;
        link: { mobileWebUrl: string; webUrl: string };
      }>;
    }) => void;
  };
};

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

export { kakaoJsKey };

async function ensureKakao(key: string) {
  if (window.Kakao?.isInitialized()) return;
  if (!window.Kakao) {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>("script[data-kakao-sdk]");
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("kakao-sdk")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = KAKAO_SDK;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.kakaoSdk = "1";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("kakao-sdk"));
      document.head.appendChild(script);
    });
  }
  if (window.Kakao && !window.Kakao.isInitialized()) window.Kakao.init(key);
}

export async function loginWithKakaoSdk() {
  const key = kakaoJsKey();
  if (!key) return { status: "missing-key" as const };
  await ensureKakao(key);
  const auth = await new Promise<KakaoAuthResult>((resolve, reject) => {
    if (!window.Kakao?.Auth) {
      reject(new Error("kakao-auth"));
      return;
    }
    window.Kakao.Auth.login({
      scope: "profile_nickname,talk_message",
      throughTalk: true,
      success: resolve,
      fail: (error) => reject(new Error(error.error_description || error.error || "kakao-login")),
    });
  });
  if (!auth.access_token) return { status: "denied" as const };
  const linked = await fetch("/api/v1/auth/kakao/link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: auth.access_token }),
  });
  if (!linked.ok) return { status: "denied" as const };
  return { status: "ok" as const, accessToken: auth.access_token };
}

export async function shareInviteToKakao(input: {
  calendarName: string;
  url: string;
  message: string;
  authenticated?: boolean;
}) {
  const key = kakaoJsKey();
  if (key) {
    try {
      if (!input.authenticated) {
        const login = await loginWithKakaoSdk();
        if (login.status !== "ok") return login.status === "missing-key" ? ("copy" as const) : login.status;
      }
      await ensureKakao(key);
      window.Kakao?.Share.sendDefault({
        objectType: "feed",
        content: {
          title: `WeCal 초대: ${input.calendarName}`,
          description: "링크를 열면 이 캘린더 멤버로 들어옵니다.",
          imageUrl: "https://developers.kakao.com/assets/img/about/logos/kakaolink/kakaolink_btn_medium.png",
          link: { mobileWebUrl: input.url, webUrl: input.url },
        },
        buttons: [
          {
            title: "캘린더 들어가기",
            link: { mobileWebUrl: input.url, webUrl: input.url },
          },
        ],
      });
      return "kakao" as const;
    } catch {
      /* fall through */
    }
  }
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: `WeCal 초대: ${input.calendarName}`,
        text: input.message,
        url: input.url,
      });
      return "sheet" as const;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "abort" as const;
    }
  }
  return "copy" as const;
}

export async function shareInviteGeneric(input: {
  calendarName: string;
  url: string;
  message: string;
}) {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: `WeCal 초대: ${input.calendarName}`,
        text: input.message,
        url: input.url,
      });
      return "sheet" as const;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "abort" as const;
    }
  }
  return "copy" as const;
}
