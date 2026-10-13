import { createHash, randomInt } from "node:crypto";
import { nid } from "./events";
import { sendMail } from "./mail";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export type EmailOtpPurpose = "signup" | "reset_password";

export type EmailOtpRecord = {
  id: string;
  email: string;
  purpose: EmailOtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: string;
  sentAt: string;
  consumedAt?: string;
};

function otpSecret() {
  const secret = process.env.EMAIL_OTP_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("EMAIL_OTP_SECRET가 필요합니다.");
  }
  return "wecal-dev-otp";
}

export function hashOtp(purpose: EmailOtpPurpose, email: string, code: string) {
  return createHash("sha256").update(`${otpSecret()}:${purpose}:${email}:${code}`).digest("hex");
}

export function makeOtpCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

function copyFor(purpose: EmailOtpPurpose, code: string) {
  if (purpose === "signup") {
    return {
      subject: "[WeCal] 회원가입 인증번호",
      text: `WeCal 회원가입 인증번호는 ${code} 입니다. 10분 안에 입력해 주세요. 본인이 요청하지 않았다면 이 메일을 무시하세요.`,
    };
  }
  return {
    subject: "[WeCal] 비밀번호 재설정 인증번호",
    text: `WeCal 비밀번호 재설정 인증번호는 ${code} 입니다. 10분 안에 입력해 주세요. 본인이 요청하지 않았다면 이 메일을 무시하세요.`,
  };
}

async function loadOpenOtp(email: string, purpose: EmailOtpPurpose) {
  if (!isSupabaseConfigured()) return memory.getEmailOtp(email, purpose);
  const { data, error } = await getSupabase()
    .from("email_otps")
    .select("id,email,purpose,code_hash,attempts,expires_at,created_at,consumed_at")
    .eq("email", email)
    .eq("purpose", purpose)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`인증번호 조회 실패: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id as string,
    email: data.email as string,
    purpose: data.purpose as EmailOtpPurpose,
    codeHash: data.code_hash as string,
    attempts: Number(data.attempts ?? 0),
    expiresAt: data.expires_at as string,
    sentAt: data.created_at as string,
    consumedAt: (data.consumed_at as string | null) ?? undefined,
  } satisfies EmailOtpRecord;
}

async function saveOtp(row: EmailOtpRecord) {
  if (!isSupabaseConfigured()) {
    memory.putEmailOtp(row);
    return;
  }
  const supabase = getSupabase();
  await supabase
    .from("email_otps")
    .update({ consumed_at: new Date().toISOString() })
    .eq("email", row.email)
    .eq("purpose", row.purpose)
    .is("consumed_at", null);
  const { error } = await supabase.from("email_otps").insert({
    id: row.id,
    email: row.email,
    purpose: row.purpose,
    code_hash: row.codeHash,
    attempts: row.attempts,
    expires_at: row.expiresAt,
    created_at: row.sentAt,
  });
  if (error) throw new Error(`인증번호 저장 실패: ${error.message}`);
}

async function touchOtp(row: EmailOtpRecord) {
  if (!isSupabaseConfigured()) {
    memory.putEmailOtp(row);
    return;
  }
  const { error } = await getSupabase()
    .from("email_otps")
    .update({
      attempts: row.attempts,
      consumed_at: row.consumedAt ?? null,
    })
    .eq("id", row.id);
  if (error) throw new Error(`인증번호 갱신 실패: ${error.message}`);
}

export async function issueEmailOtp(email: string, purpose: EmailOtpPurpose) {
  const now = Date.now();
  const open = await loadOpenOtp(email, purpose);
  if (open && now - new Date(open.sentAt).getTime() < OTP_COOLDOWN_MS) {
    const retryAfter = Math.ceil((OTP_COOLDOWN_MS - (now - new Date(open.sentAt).getTime())) / 1000);
    return { ok: false as const, error: `인증번호는 ${retryAfter}초 뒤에 다시 받을 수 있습니다.`, retryAfter };
  }
  const code = makeOtpCode();
  const row: EmailOtpRecord = {
    id: nid("otp"),
    email,
    purpose,
    codeHash: hashOtp(purpose, email, code),
    attempts: 0,
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
    sentAt: new Date(now).toISOString(),
  };
  await saveOtp(row);
  const mailed = await sendMail({ to: email, ...copyFor(purpose, code) });
  if (mailed.error) return { ok: false as const, error: mailed.error };
  return {
    ok: true as const,
    mailed: mailed.sent,
    previewCode: mailed.sent ? undefined : code,
    expiresInSec: Math.floor(OTP_TTL_MS / 1000),
  };
}

export async function verifyEmailOtp(email: string, purpose: EmailOtpPurpose, code: string) {
  const trimmed = code.trim();
  if (!/^\d{6}$/.test(trimmed)) return { ok: false as const, error: "인증번호 6자리를 입력해 주세요." };
  const open = await loadOpenOtp(email, purpose);
  if (!open || open.consumedAt) return { ok: false as const, error: "인증번호를 먼저 받아 주세요." };
  if (new Date(open.expiresAt).getTime() < Date.now()) {
    return { ok: false as const, error: "인증번호가 만료되었습니다. 다시 받아 주세요." };
  }
  if (open.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false as const, error: "인증 시도 횟수를 넘었습니다. 인증번호를 다시 받아 주세요." };
  }
  if (open.codeHash !== hashOtp(purpose, email, trimmed)) {
    open.attempts += 1;
    await touchOtp(open);
    return { ok: false as const, error: "인증번호가 올바르지 않습니다." };
  }
  open.consumedAt = new Date().toISOString();
  await touchOtp(open);
  return { ok: true as const };
}
