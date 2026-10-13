import { nid } from "./events";
import {
  EXISTING_ACCOUNT_MESSAGE,
  hashBillingKey,
  isDuplicateIdentity,
  parseBirthDate,
} from "./identity";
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

export async function joinSharedCalendars(memberId: string) {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data: calendars, error } = await supabase
    .from("calendars")
    .select("id,type,is_ical,can_write")
    .eq("workspace_id", workspaceId);
  assertNoError(error, "공유 캘린더 조회 실패");
  const shared = (calendars ?? []).filter(
    (calendar) => calendar.type !== "PERSONAL" && calendar.type !== "COUPLE" && !calendar.is_ical,
  );
  if (shared.length === 0) return;
  const { data: existing, error: existingError } = await supabase
    .from("calendar_members")
    .select("calendar_id")
    .eq("member_id", memberId);
  assertNoError(existingError, "캘린더 멤버 조회 실패");
  const have = new Set((existing ?? []).map((row) => row.calendar_id));
  const { data: departed, error: departedError } = await supabase
    .from("calendar_departures")
    .select("calendar_id")
    .eq("member_id", memberId);
  assertNoError(departedError, "나간 캘린더 조회 실패");
  const left = new Set((departed ?? []).map((row) => row.calendar_id));
  const rows = shared
    .filter((calendar) => !have.has(calendar.id) && !left.has(calendar.id))
    .map((calendar) => ({
      calendar_id: calendar.id,
      member_id: memberId,
      role: calendar.can_write === false ? "VIEWER" : "MEMBER",
    }));
  if (rows.length === 0) return;
  const { error: insertError } = await supabase.from("calendar_members").insert(rows);
  assertNoError(insertError, "공유 캘린더 참여 실패");
}

export async function signUpWithEmail(input: {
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
    return { error: "이름은 1자에서 20자까지 입력해 주세요." };
  }
  if (!isEmail(email)) return { error: "아이디는 이메일 형태로 입력해 주세요." };
  if (input.password.length < 8) return { error: "비밀번호는 8자 이상이어야 합니다." };
  if (input.password !== input.passwordConfirm) {
    return { error: "비밀번호 확인이 같지 않습니다." };
  }
  if (!phone) return { error: "휴대폰 번호를 올바르게 입력해 주세요." };
  if (!birthDate) return { error: "생년월일을 올바르게 입력해 주세요." };

  if (!isSupabaseConfigured()) {
    return memory.signUpWithEmail({
      name,
      email,
      phone,
      birthDate,
      passwordHash: hashPassword(input.password),
    });
  }

  const supabase = getSupabase();
  const workspaceId = await getWorkspaceId();
  const { data: existing, error: findError } = await supabase
    .from("accounts")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("email", email)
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
      { name, birthDate, phone },
      (people ?? []).map((row) => ({
        name: (row.name as string) ?? "",
        phone: normalizePhone((row.phone as string) ?? "") || ((row.phone as string) ?? ""),
        birthDate: row.birth_date ? String(row.birth_date).slice(0, 10) : "",
      })),
    )
  ) {
    return { error: EXISTING_ACCOUNT_MESSAGE };
  }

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
    password_hash: hashPassword(input.password),
    session_token: token,
  });
  assertNoError(error, "계정 저장 실패");
  await joinSharedCalendars(memberId);
  return { token, memberId, name, provider: "email" as const };
}

export async function loginWithEmail(rawEmail: string, password: string) {
  const email = normalizeEmail(rawEmail);
  if (!isEmail(email) || !password) {
    return { error: "이메일과 비밀번호를 입력해 주세요." };
  }
  if (!isSupabaseConfigured()) {
    const stored = memory.emailAccount(email);
    return memory.loginWithEmail(email, Boolean(stored && verifyPassword(password, stored.passwordHash)), stored);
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
  await joinSharedCalendars(data.member_id as string);
  return {
    token: data.session_token as string,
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
    await joinSharedCalendars(existing.member_id as string);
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
      await joinSharedCalendars(memberId);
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
  await joinSharedCalendars(memberId);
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
    await joinSharedCalendars(byKakao.member_id as string);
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
      await joinSharedCalendars(current.memberId);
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
