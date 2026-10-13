import { findAccountByToken } from "@/lib/accounts";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

export class UnauthorizedError extends Error {
  constructor(message = "로그인이 필요합니다.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export async function requireApiSession() {
  if (!isSupabaseConfigured()) return null;
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) throw new UnauthorizedError();
  return account;
}

export function withSession<T extends unknown[]>(
  handler: (...args: T) => Promise<Response>,
): (...args: T) => Promise<Response> {
  return async (...args: T) => {
    try {
      await requireApiSession();
      return await handler(...args);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        return Response.json({ error: error.message }, { status: 401 });
      }
      throw error;
    }
  };
}
