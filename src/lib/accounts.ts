import { issueEmailOtp, verifyEmailOtp } from "./email-otp";
import { nid } from "./events";
import {
  EXISTING_ACCOUNT_MESSAGE,
  hashBillingKey,
  isDuplicateIdentity,
  maskEmail,
  normalizePersonName,
  parseBirthDate,
} from "./identity";
import { sendMail } from "./mail";
import { hashPassword, isEmail, normalizeEmail, normalizePhone, verifyPassword } from "./passwords";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";
import type { AuthProvider } from "./types";

const AUTH_PROVIDERS: AuthProvider[] = ["kakao", "google", "naver", "apple", "email"];

async function getWorkspaceId() {
  const { data, error } = await getSupabase()
    .from("workspaces")
    .select("id")
    .eq("slug", "wecal-demo")
    .single();
  if (error) throw new Error(`워크스페이스 조회 실패: ${error.message}`);
  return data.id as string;
}

function assertNoError(error: { message: string } | null, context: string) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function findAccountByToken(token: string) {
  if (!token) return null;
  if (!isSupabaseConfigured()) return memory.findAccountByToken(token);
  const { data, error } = await getSupabase()
    .from("accounts")
    .select("member_id,display_name,provider,kakao_id")
    .eq("session_token", token)
    .maybeSingle();
  assertNoError(error, "세션 조회 실패");
  if (!data) return null;
  return {
    memberId: data.member_id as string,
    name: data.display_name as string,
    provider: data.provider as AuthProvider,
    kakaoAuthenticated: Boolean(data.kakao_id),
  };
}

async function ensurePersonalCalendar(memberId: string) {
  if (!isSupabaseConfigured()) {
    memory.ensurePersonalCalendar(memberId);
    return;
  }
  const supabase = getSupabase();
  const { data: links, error } = await supabase
    .from("calendar_members")
    .select("calendar_id")
    .eq("member_id", memberId);
  assertNoError(error, "캘린더 멤버 조회 실패");
  const ids = (links ?? []).map((row) => row.calendar_id as string);
  if (ids.length > 0) {
    const { data: calendars, error: calendarError } = await supabase
      .from("calendars")
      .select("id,type")
      .in("id", ids);
    assertNoError(calendarError, "캘린더 조회 실패");
    if ((calendars ?? []).some((row) => row.type === "PERSONAL")) return;
  }
  const workspaceId = await getWorkspaceId();
  const calendarId = nid("cal");
  const inserted = await supabase.from("calendars").insert({
    id: calendarId,
    workspace_id: workspaceId,
    name: "내 일정",
    type: "PERSONAL",
    color: "#0891b2",
    role: "OWNER",
    can_write: true,
    is_ical: false,
  });
  assertNoError(inserted.error, "개인 캘린더 저장 실패");
  const memberInsert = await supabase.from("calendar_members").insert({
    calendar_id: calendarId,
    member_id: memberId,
    role: "OWNER",
  });
  if (memberInsert.error) {
    await supabase.from("calendars").delete().eq("id", calendarId);
    throw new Error(`개인 캘린더 멤버 저장 실패: ${memberInsert.error.message}`);
  }
}

function parseSignupInput(input: {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  phone: string;
  birthDate: string;
}) {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const birthDate = parseBirthDate(input.birthDate);
  if (name.length < 1 || name.length > 20) {
    return { ok: false as const, error: "이름은 1자에서 20자까지 입력해 주세요." };
  }
  if (!isEmail(email)) return { ok: false as const, error: "아이디는 이메일 형태로 입력해 주세요." };
  if (input.password.length < 8) return { ok: false as const, error: "비밀번호는 8자 이상이어야 합니다." };
  if (input.password !== input.passwordConfirm) {
    return { ok: false as const, error: "비밀번호 확인이 같지 않습니다." };
  }
  if (!phone) return { ok: false as const, error: "휴대폰 번호를 올바르게 입력해 주세요." };
  if (!birthDate) return { ok: false as const, error: "생년월일을 올바르게 입력해 주세요." };
  return { ok: true as const, name, email, phone, birthDate, password: input.password };
}

async function assertSignupAvailable(input: {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
}) {
  if (!isSupabaseConfigured()) {
    if (memory.emailAccount(input.email)) return { error: "이미 가입된 이메일입니다." };
    if (isDuplicateIdentity({ name: input.name, birthDate: input.birthDate, phone: input.phone }, memory.emailIdentities())) {
      return { error: EXISTING_ACCOUNT_MESSAGE };
    }
    return { ok: true as const };
  }
  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data: existing, error: findError } = await supabase
    .from("accounts")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("email", input.email)
    .maybeSingle();
  assertNoError(findError, "계정 조회 실패");
  if (existing) return { error: "이미 가입된 이메일입니다." };
  const { data: people, error: peopleError } = await supabase
    .from("members")
    .select("name,phone,birth_date")
    .eq("workspace_id", workspaceId);
  assertNoError(peopleError, "회원 조회 실패");
  if (
    isDuplicateIdentity(
      { name: input.name, birthDate: input.birthDate, phone: input.phone },
      (people ?? []).map((row) => ({
        name: (row.name as string) ?? "",
        phone: normalizePhone((row.phone as string) ?? "") || ((row.phone as string) ?? ""),
        birthDate: row.birth_date ? String(row.birth_date).slice(0, 10) : "",
      })),
    )
  ) {
    return { error: EXISTING_ACCOUNT_MESSAGE };
  }
  return { ok: true as const };
}

export async function sendSignupEmailCode(input: {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  phone: string;
  birthDate: string;
}) {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const birthDate = parseBirthDate(input.birthDate);
  if (name.length < 1 || name.length > 20) {
    return { ok: false as const, error: "이름은 1자에서 20자까지 입력해 주세요." };
  }
  if (!isEmail(email)) return { ok: false as const, error: "아이디는 이메일 형태로 입력해 주세요." };
  if (!phone) return { ok: false as const, error: "휴대폰 번호를 올바르게 입력해 주세요." };
  if (!birthDate) return { ok: false as const, error: "생년월일을 올바르게 입력해 주세요." };
  if (input.password || input.passwordConfirm) {
    const parsed = parseSignupInput(input);
    if (!parsed.ok) return { ok: false as const, error: parsed.error };
  }
  const available = await assertSignupAvailable({ name, email, phone, birthDate });
  if (!available.ok) return { ok: false as const, error: available.error };
  return issueEmailOtp(email, "signup");
}

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  phone: string;
  birthDate: string;
  emailCode: string;
}) {
  const parsed = parseSignupInput(input);
  if (!parsed.ok) return { error: parsed.error };
  const available = await assertSignupAvailable(parsed);
  if (!available.ok) return { error: available.error };
  const verified = await verifyEmailOtp(parsed.email, "signup", input.emailCode);
  if (!verified.ok) return { error: verified.error };
  const { name, email, phone, birthDate, password } = parsed;

  if (!isSupabaseConfigured()) {
    return memory.signUpWithEmail({
      name,
      email,
      phone,
      birthDate,
      passwordHash: hashPassword(password),
    });
  }

  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const memberId = nid("user");
  const { error: memberError } = await supabase.from("members").insert({
    id: memberId,
    workspace_id: workspaceId,
    name,
    is_me: false,
    phone,
    birth_date: birthDate,
  });
  assertNoError(memberError, "멤버 저장 실패");
  const token = crypto.randomUUID();
  const { error } = await supabase.from("accounts").insert({
    id: nid("acct"),
    workspace_id: workspaceId,
    member_id: memberId,
    provider: "email",
    display_name: name,
    email,
    password_hash: hashPassword(password),
    session_token: token,
    email_verified_at: new Date().toISOString(),
  });
  assertNoError(error, "계정 저장 실패");
  await ensurePersonalCalendar(memberId);
  return { token, memberId, name, provider: "email" as const };
}

export async function findIdByProfile(input: { name: string; birthDate: string; phone: string }) {
  const name = input.name.trim();
  const phone = normalizePhone(input.phone);
  const birthDate = parseBirthDate(input.birthDate);
  if (name.length < 1 || name.length > 20) {
    return { error: "이름을 입력해 주세요." };
  }
  if (!birthDate) return { error: "생년월일을 올바르게 입력해 주세요." };
  if (!phone) return { error: "휴대폰 번호를 올바르게 입력해 주세요." };

  if (!isSupabaseConfigured()) {
    const found = memory.findEmailByProfile({ name, birthDate, phone });
    if (!found) return { error: "일치하는 계정을 찾지 못했습니다." };
    const mailed = await sendMail({
      to: found.email,
      subject: "[WeCal] 아이디 안내",
      text: `${found.name}님의 WeCal 아이디는 ${found.email} 입니다. 이 메일은 아이디 찾기 요청으로 보내졌습니다.`,
    });
    if (mailed.error) return { error: mailed.error };
    return {
      ok: true as const,
      maskedEmail: found.maskedEmail,
      mailed: mailed.sent,
      previewEmail: mailed.sent ? undefined : found.email,
    };
  }

  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data: accounts, error } = await supabase
    .from("accounts")
    .select("email,display_name,member_id")
    .eq("workspace_id", workspaceId)
    .eq("provider", "email");
  assertNoError(error, "아이디 조회 실패");
  const memberIds = (accounts ?? []).map((row) => row.member_id as string).filter(Boolean);
  const { data: people, error: peopleError } = memberIds.length
    ? await supabase.from("members").select("id,name,phone,birth_date").in("id", memberIds)
    : { data: [], error: null };
  assertNoError(peopleError, "회원 조회 실패");
  const byId = new Map((people ?? []).map((row) => [row.id as string, row]));
  const match = (accounts ?? []).find((row) => {
    const member = byId.get(row.member_id as string);
    if (!member || !row.email) return false;
    const memberPhone = normalizePhone((member.phone as string) ?? "") || ((member.phone as string) ?? "");
    const memberBirth = member.birth_date ? String(member.birth_date).slice(0, 10) : "";
    return (
      normalizePersonName((member.name as string) ?? "") === normalizePersonName(name) &&
      memberBirth === birthDate &&
      memberPhone === phone
    );
  });
  if (!match?.email) return { error: "일치하는 계정을 찾지 못했습니다." };
  const emailed = String(match.email);
  const mailed = await sendMail({
    to: emailed,
    subject: "[WeCal] 아이디 안내",
    text: `${match.display_name ?? name}님의 WeCal 아이디는 ${emailed} 입니다. 이 메일은 아이디 찾기 요청으로 보내졌습니다.`,
  });
  if (mailed.error) return { error: mailed.error };
  return {
    ok: true as const,
    maskedEmail: maskEmail(emailed),
    mailed: mailed.sent,
    previewEmail: mailed.sent ? undefined : emailed,
  };
}

export async function sendResetPasswordCode(rawEmail: string) {
  const email = normalizeEmail(rawEmail);
  if (!isEmail(email)) return { ok: false as const, error: "아이디는 이메일 형태로 입력해 주세요." };
  const exists = isSupabaseConfigured()
    ? await (async () => {
        const workspaceId = await getWorkspaceId();
        const { data, error } = await getSupabase()
          .from("accounts")
          .select("id")
          .eq("workspace_id", workspaceId)
          .eq("email", email)
          .maybeSingle();
        assertNoError(error, "계정 조회 실패");
        return Boolean(data);
      })()
    : Boolean(memory.emailAccount(email));
  if (!exists) return { ok: false as const, error: "가입된 이메일이 아닙니다." };
  return issueEmailOtp(email, "reset_password");
}

export async function resetPasswordWithEmail(input: {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
}) {
  const email = normalizeEmail(input.email);
  if (!isEmail(email)) return { error: "아이디는 이메일 형태로 입력해 주세요." };
  if (input.password.length < 8) return { error: "비밀번호는 8자 이상이어야 합니다." };
  if (input.password !== input.passwordConfirm) {
    return { error: "비밀번호 확인이 같지 않습니다." };
  }
  const verified = await verifyEmailOtp(email, "reset_password", input.code);
  if (!verified.ok) return { error: verified.error };
  const passwordHash = hashPassword(input.password);
  if (!isSupabaseConfigured()) return memory.resetEmailPassword(email, passwordHash);
  const workspaceId = await getWorkspaceId();
  const { data, error } = await getSupabase()
    .from("accounts")
    .update({ password_hash: passwordHash })
    .eq("workspace_id", workspaceId)
    .eq("email", email)
    .select("id")
    .maybeSingle();
  assertNoError(error, "비밀번호 저장 실패");
  if (!data) return { error: "가입된 이메일이 아닙니다." };
  return { ok: true as const };
}

export async function loginWithEmail(rawEmail: string, password: string) {
  const email = normalizeEmail(rawEmail);
  if (!isEmail(email) || !password) {
    return { error: "이메일과 비밀번호를 입력해 주세요." };
  }
  if (!isSupabaseConfigured()) {
    const stored = memory.emailAccount(email);
    return memory.loginWithEmail(
      email,
      Boolean(stored && verifyPassword(password, stored.passwordHash)),
      stored,
    );
  }
  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data, error } = await supabase
    .from("accounts")
    .select("member_id,display_name,session_token,password_hash,provider")
    .eq("workspace_id", workspaceId)
    .eq("email", email)
    .maybeSingle();
  assertNoError(error, "로그인 조회 실패");
  if (!data?.password_hash || !verifyPassword(password, data.password_hash as string)) {
    return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  }
  const token = crypto.randomUUID();
  const { error: rotateError } = await supabase
    .from("accounts")
    .update({ session_token: token })
    .eq("member_id", data.member_id as string)
    .eq("workspace_id", workspaceId);
  assertNoError(rotateError, "세션 갱신 실패");
  await ensurePersonalCalendar(data.member_id as string);
  return {
    token,
    memberId: data.member_id as string,
    name: data.display_name as string,
    provider: (data.provider as AuthProvider) ?? "email",
  };
}

export async function signUpAccount(provider: string, rawName: string) {
  const name = rawName.trim();
  if (!AUTH_PROVIDERS.includes(provider as AuthProvider)) {
    return { error: "지원하지 않는 가입 방법입니다." };
  }
  if (name.length < 1 || name.length > 20) {
    return { error: "이름은 1자에서 20자까지 입력해 주세요." };
  }
  if (!isSupabaseConfigured()) {
    return { error: "회원가입 저장소를 사용할 수 없습니다." };
  }

  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data: existing, error: findError } = await supabase
    .from("accounts")
    .select("member_id,provider,session_token")
    .eq("workspace_id", workspaceId)
    .eq("provider", provider)
    .eq("display_name", name)
    .maybeSingle();
  assertNoError(findError, "계정 조회 실패");
  if (existing) {
    await ensurePersonalCalendar(existing.member_id as string);
    return {
      token: existing.session_token as string,
      memberId: existing.member_id as string,
      name,
      provider: existing.provider as AuthProvider,
    };
  }

  const { data: sameName, error: memberFindError } = await supabase
    .from("members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("name", name)
    .maybeSingle();
  assertNoError(memberFindError, "멤버 조회 실패");

  let memberId = sameName?.id as string | undefined;
  if (memberId) {
    const linked = await supabase
      .from("accounts")
      .select("session_token,provider")
      .eq("member_id", memberId)
      .maybeSingle();
    assertNoError(linked.error, "계정 조회 실패");
    if (linked.data) {
      await ensurePersonalCalendar(memberId);
      return {
        token: linked.data.session_token as string,
        memberId,
        name,
        provider: linked.data.provider as AuthProvider,
      };
    }
  } else {
    memberId = nid("user");
    const { error } = await supabase.from("members").insert({
      id: memberId,
      workspace_id: workspaceId,
      name,
      is_me: false,
    });
    assertNoError(error, "멤버 저장 실패");
  }

  const token = crypto.randomUUID();
  const { error } = await supabase.from("accounts").insert({
    id: nid("acct"),
    workspace_id: workspaceId,
    member_id: memberId,
    provider,
    display_name: name,
    session_token: token,
  });
  assertNoError(error, "계정 저장 실패");
  await ensurePersonalCalendar(memberId);
  return { token, memberId, name, provider: provider as AuthProvider };
}

export async function linkKakaoAccount(input: {
  kakaoId: string;
  name: string;
  accessToken: string;
  refreshToken?: string;
  currentToken?: string | null;
}) {
  if (!isSupabaseConfigured()) {
    return { error: "카카오 인증 저장소를 사용할 수 없습니다." };
  }
  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const now = new Date().toISOString();
  const { data: byKakao, error: kakaoError } = await supabase
    .from("accounts")
    .select("member_id,display_name,provider,session_token")
    .eq("workspace_id", workspaceId)
    .eq("kakao_id", input.kakaoId)
    .maybeSingle();
  assertNoError(kakaoError, "카카오 계정 조회 실패");

  if (byKakao) {
    const { error } = await supabase
      .from("accounts")
      .update({
        kakao_access_token: input.accessToken,
        kakao_refresh_token: input.refreshToken ?? null,
        kakao_authenticated_at: now,
        provider: "kakao",
      })
      .eq("kakao_id", input.kakaoId);
    assertNoError(error, "카카오 계정 갱신 실패");
    await ensurePersonalCalendar(byKakao.member_id as string);
    return {
      token: byKakao.session_token as string,
      memberId: byKakao.member_id as string,
      name: byKakao.display_name as string,
      provider: "kakao" as const,
    };
  }

  if (input.currentToken) {
    const current = await findAccountByToken(input.currentToken);
    if (current) {
      const { error } = await supabase
        .from("accounts")
        .update({
          kakao_id: input.kakaoId,
          kakao_access_token: input.accessToken,
          kakao_refresh_token: input.refreshToken ?? null,
          kakao_authenticated_at: now,
          provider: "kakao",
        })
        .eq("member_id", current.memberId);
      assertNoError(error, "카카오 계정 연결 실패");
      await ensurePersonalCalendar(current.memberId);
      return {
        token: input.currentToken,
        memberId: current.memberId,
        name: current.name,
        provider: "kakao" as const,
      };
    }
  }

  const created = await signUpAccount("kakao", input.name);
  if ("error" in created) return created;
  const { error } = await supabase
    .from("accounts")
    .update({
      kakao_id: input.kakaoId,
      kakao_access_token: input.accessToken,
      kakao_refresh_token: input.refreshToken ?? null,
      kakao_authenticated_at: now,
    })
    .eq("session_token", created.token);
  assertNoError(error, "카카오 계정 저장 실패");
  return created;
}

export async function hasUsedTrial(memberId: string) {
  if (!memberId) return false;
  if (!isSupabaseConfigured()) return memory.hasUsedTrial(memberId);
  const { data, error } = await getSupabase()
    .from("accounts")
    .select("trial_used_at")
    .eq("member_id", memberId)
    .maybeSingle();
  assertNoError(error, "체험 이력 조회 실패");
  return Boolean(data?.trial_used_at);
}

export async function hasUsedFirstPayment(memberId: string) {
  if (!memberId) return false;
  if (!isSupabaseConfigured()) return memory.hasUsedFirstPayment(memberId);
  const { data, error } = await getSupabase()
    .from("accounts")
    .select("first_paid_at")
    .eq("member_id", memberId)
    .maybeSingle();
  assertNoError(error, "첫결제 이력 조회 실패");
  return Boolean(data?.first_paid_at);
}

export async function markFirstPaid(memberId: string) {
  if (!memberId) return;
  if (!isSupabaseConfigured()) {
    memory.markFirstPaid(memberId);
    return;
  }
  const { error } = await getSupabase()
    .from("accounts")
    .update({ first_paid_at: new Date().toISOString() })
    .eq("member_id", memberId)
    .is("first_paid_at", null);
  assertNoError(error, "첫결제 이력 저장 실패");
}

export async function markTrialUsed(memberId: string) {
  if (!memberId) return;
  if (!isSupabaseConfigured()) {
    memory.markTrialUsed(memberId);
    return;
  }
  const { error } = await getSupabase()
    .from("accounts")
    .update({ trial_used_at: new Date().toISOString() })
    .eq("member_id", memberId)
    .is("trial_used_at", null);
  assertNoError(error, "체험 이력 저장 실패");
}

export async function billingKeyAlreadyTried(billingKey: string) {
  if (!billingKey) return false;
  if (!isSupabaseConfigured()) return memory.hasTrialBillingClaim(billingKey);
  const { data, error } = await getSupabase()
    .from("billing_trial_claims")
    .select("member_id")
    .eq("billing_key_hash", hashBillingKey(billingKey))
    .maybeSingle();
  assertNoError(error, "카드 체험 이력 조회 실패");
  return Boolean(data);
}

export async function claimTrialBillingKey(billingKey: string, memberId: string) {
  if (!billingKey || !memberId) return;
  if (!isSupabaseConfigured()) {
    memory.claimTrialBillingKey(billingKey, memberId);
    return;
  }
  const { error } = await getSupabase().from("billing_trial_claims").upsert(
    {
      billing_key_hash: hashBillingKey(billingKey),
      member_id: memberId,
    },
    { onConflict: "billing_key_hash", ignoreDuplicates: true },
  );
  assertNoError(error, "카드 체험 이력 저장 실패");
}
