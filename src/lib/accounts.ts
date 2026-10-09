import { nid } from "./events";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { AuthProvider } from "./types";

const AUTH_PROVIDERS: AuthProvider[] = ["kakao", "google", "naver", "apple"];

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
  if (!token || !isSupabaseConfigured()) return null;
  const { data, error } = await getSupabase()
    .from("accounts")
    .select("member_id,display_name,provider")
    .eq("session_token", token)
    .maybeSingle();
  assertNoError(error, "세션 조회 실패");
  if (!data) return null;
  return {
    memberId: data.member_id as string,
    name: data.display_name as string,
    provider: data.provider as AuthProvider,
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
  return { token, memberId, name, provider: provider as AuthProvider };
}
