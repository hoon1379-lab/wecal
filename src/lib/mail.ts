const RESEND_URL = "https://api.resend.com/emails";

function mailFrom() {
  const raw = process.env.MAIL_FROM?.trim() || process.env.WECAL_SUPPORT_EMAIL?.trim() || "";
  if (!raw) return "";
  if (raw.includes("<")) return raw;
  return `WeCal <${raw}>`;
}

export function isMailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && mailFrom());
}

export async function sendMail(input: { to: string; subject: string; text: string }) {
  if (!isMailConfigured()) return { sent: false as const };
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: mailFrom(),
      to: [input.to],
      subject: input.subject,
      text: input.text,
    }),
  });
  if (!response.ok) {
    return { sent: false as const, error: "인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
  return { sent: true as const };
}
