import { cookies } from "next/headers";

export const SESSION_COOKIE = "wecal_session";
export const AUTO_LOGIN_COOKIE = "wecal_auto_login";
const AUTO_LOGIN_MAX_AGE = 60 * 60 * 24 * 90;

function cookieBase() {
  return {
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
  };
}

export async function readSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function readAutoLogin() {
  return (await cookies()).get(AUTO_LOGIN_COOKIE)?.value === "1";
}

export async function writeAutoLoginFlag(persist: boolean) {
  const jar = await cookies();
  jar.set(AUTO_LOGIN_COOKIE, persist ? "1" : "0", {
    ...cookieBase(),
    httpOnly: false,
    ...(persist ? { maxAge: AUTO_LOGIN_MAX_AGE } : {}),
  });
}

export async function writeSessionToken(token: string, persist = true) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    ...cookieBase(),
    httpOnly: true,
    ...(persist ? { maxAge: AUTO_LOGIN_MAX_AGE } : {}),
  });
  await writeAutoLoginFlag(persist);
}

export async function clearSessionToken() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(AUTO_LOGIN_COOKIE);
}
