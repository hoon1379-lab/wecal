import { getSupabase, isSupabaseConfigured } from "./supabase";

export type SupportInquiry = {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
};

const inquiries: SupportInquiry[] = [];

function nid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function createSupportInquiry(input: {
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
}) {
  const name = input.name?.trim() ?? "";
  const email = input.email?.trim() ?? "";
  const phone = input.phone?.trim() ?? "";
  const subject = input.subject?.trim() ?? "";
  const message = input.message?.trim() ?? "";
  if (name.length < 1 || name.length > 40) {
    return { error: "이름은 1자에서 40자까지 입력해 주세요." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { error: "이메일 주소를 확인해 주세요." };
  }
  if (phone.length > 30) {
    return { error: "연락처는 30자 이내로 입력해 주세요." };
  }
  if (subject.length < 1 || subject.length > 80) {
    return { error: "제목은 1자에서 80자까지 입력해 주세요." };
  }
  if (message.length < 1 || message.length > 2000) {
    return { error: "내용은 1자에서 2000자까지 입력해 주세요." };
  }
  const row: SupportInquiry = {
    id: nid("sup"),
    name,
    email,
    phone,
    subject,
    message,
    createdAt: new Date().toISOString(),
  };
  inquiries.unshift(row);
  if (isSupabaseConfigured()) {
    const { error } = await getSupabase().from("support_inquiries").insert({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone || null,
      subject: row.subject,
      message: row.message,
      created_at: row.createdAt,
    });
    if (error) {
      console.warn("support_inquiries 저장을 건너뜁니다.", error.message);
    }
  }
  return { ok: true as const, id: row.id };
}
