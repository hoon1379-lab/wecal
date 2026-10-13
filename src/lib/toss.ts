const TOSS_API = "https://api.tosspayments.com";

export function tossClientKey() {
  return process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY?.trim() ?? "";
}

export function tossSecretKey() {
  return process.env.TOSS_SECRET_KEY?.trim() ?? "";
}

export function tossCronSecret() {
  return process.env.TOSS_CRON_SECRET?.trim() || process.env.CRON_SECRET?.trim() || "";
}

export function cronAuthorized(request: Request) {
  const secrets = [process.env.TOSS_CRON_SECRET?.trim(), process.env.CRON_SECRET?.trim()].filter(
    (value): value is string => Boolean(value),
  );
  if (secrets.length === 0) return false;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const query = new URL(request.url).searchParams.get("secret") ?? "";
  return secrets.includes(bearer) || secrets.includes(query);
}

export function isTossConfigured() {
  return Boolean(tossClientKey() && tossSecretKey());
}

export function publicAppOrigin(request: Request, bodyOrigin?: string) {
  const allowed = (value: string) => {
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) return "";
      if (!parsed.hostname || parsed.hostname === "0.0.0.0") return "";
      return parsed.origin;
    } catch {
      return "";
    }
  };
  const fromBody = bodyOrigin ? allowed(bodyOrigin) : "";
  if (fromBody) return fromBody;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  const fromHost = host ? allowed(`${proto}://${host}`) : "";
  if (fromHost) return fromHost;
  return "http://127.0.0.1:43123";
}

function authHeader() {
  return `Basic ${Buffer.from(`${tossSecretKey()}:`).toString("base64")}`;
}

export type TossError = { error: string; code?: string };

async function tossRequest<T>(path: string, init: RequestInit): Promise<{ data: T } | TossError> {
  if (!isTossConfigured()) {
    return { error: "토스페이먼츠 키가 없습니다. 테스트 클라이언트 키와 시크릿 키를 환경 변수에 넣어 주세요." };
  }
  try {
    const response = await fetch(`${TOSS_API}${path}`, {
      ...init,
      headers: {
        Authorization: authHeader(),
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(60_000),
    });
    const json = (await response.json()) as T & { message?: string; code?: string };
    if (!response.ok) {
      return {
        error: json.message ?? "토스페이먼츠 요청이 실패했습니다.",
        code: json.code,
      };
    }
    return { data: json };
  } catch {
    return { error: "토스페이먼츠에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}

export interface TossBilling {
  billingKey: string;
  customerKey: string;
  card?: { number?: string; cardType?: string };
}

export interface TossPayment {
  paymentKey: string;
  orderId: string;
  status: string;
  card?: { number?: string };
}

export function issueBillingKey(authKey: string, customerKey: string) {
  return tossRequest<TossBilling>("/v1/billing/authorizations/issue", {
    method: "POST",
    body: JSON.stringify({ authKey, customerKey }),
  });
}

export function chargeBilling(input: {
  billingKey: string;
  customerKey: string;
  amount: number;
  orderId: string;
  orderName: string;
  customerName?: string;
}) {
  return tossRequest<TossPayment>(`/v1/billing/${encodeURIComponent(input.billingKey)}`, {
    method: "POST",
    body: JSON.stringify({
      customerKey: input.customerKey,
      amount: input.amount,
      orderId: input.orderId,
      orderName: input.orderName,
      customerName: input.customerName,
    }),
  });
}

export function makeCustomerKey() {
  return crypto.randomUUID();
}

export function makeOrderId(calendarId: string) {
  const safe = calendarId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "cal";
  return `wecal-${safe}-${Date.now()}`;
}

export function addOneMonth(iso: string) {
  const date = new Date(iso);
  date.setMonth(date.getMonth() + 1);
  return date.toISOString();
}

export function cardLabel(card?: { number?: string; cardType?: string } | null) {
  if (!card?.number) return "등록 카드";
  return card.cardType ? `${card.cardType} ${card.number}` : card.number;
}
