import type { AuthProvider } from "@/lib/types";

export const AUTH_PROVIDERS: Array<{
  id: AuthProvider;
  label: string;
  hint: string;
  recommended?: boolean;
  background: string;
  color: string;
  border?: string;
}> = [
  {
    id: "kakao",
    label: "카카오로 시작하기",
    hint: "카카오톡 계정",
    recommended: true,
    background: "#FEE500",
    color: "#191919",
  },
  {
    id: "google",
    label: "Google로 시작하기",
    hint: "Google 계정",
    background: "#ffffff",
    color: "#1f1f1f",
    border: "#dadce0",
  },
  {
    id: "naver",
    label: "네이버로 시작하기",
    hint: "네이버 계정",
    background: "#03C75A",
    color: "#ffffff",
  },
  {
    id: "apple",
    label: "Apple로 시작하기",
    hint: "Apple 계정",
    background: "#111111",
    color: "#ffffff",
  },
];

export const PROVIDER_LABEL: Record<AuthProvider, string> = {
  kakao: "카카오",
  google: "Google",
  naver: "네이버",
  apple: "Apple",
  email: "이메일",
};
