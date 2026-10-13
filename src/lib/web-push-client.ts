export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    window.isSecureContext
  );
}

export function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iOS || iPadOs;
}

export function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return standalone || iosStandalone;
}

export function iosNeedsHomeScreen() {
  return isIosDevice() && !isStandaloneDisplay();
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export async function registerPushWorker() {
  if (!pushSupported()) return null;
  return navigator.serviceWorker.register("/sw.js");
}

export async function getPushSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

async function subscribeWithKey(publicKey: string) {
  const registration = await registerPushWorker();
  if (!registration) return null;
  await navigator.serviceWorker.ready;
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  });
}

async function saveSubscription(subscription: PushSubscription, welcome = false) {
  const json = subscription.toJSON();
  const response = await fetch("/api/v1/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      welcome,
    }),
  });
  const result = (await response.json()) as { error?: string };
  if (!response.ok) {
    return { ok: false as const, error: result.error ?? "앱 푸시를 켜지 못했습니다." };
  }
  return { ok: true as const };
}

export async function fetchPushConfig() {
  const response = await fetch("/api/v1/push");
  return (await response.json()) as { configured?: boolean; publicKey?: string };
}

export async function enablePushSubscription() {
  if (!pushSupported()) {
    return { ok: false as const, error: "이 기기는 앱 푸시를 지원하지 않습니다." };
  }
  if (iosNeedsHomeScreen()) {
    return {
      ok: false as const,
      error: "아이폰은 공유 → 홈 화면에 추가한 뒤, 홈 화면 앱에서 푸시를 켜 주세요.",
    };
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false as const, error: "브라우저에서 알림을 허용해 주세요." };
  }
  const keyJson = await fetchPushConfig();
  if (!keyJson.configured || !keyJson.publicKey) {
    return { ok: false as const, error: "앱 푸시 키가 아직 설정되지 않았습니다." };
  }
  const subscription = await subscribeWithKey(keyJson.publicKey);
  if (!subscription) {
    return { ok: false as const, error: "앱 푸시를 켜지 못했습니다." };
  }
  return saveSubscription(subscription, true);
}

export async function disablePushSubscription() {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await fetch("/api/v1/push", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    await subscription.unsubscribe();
  }
}

/** 이미 알림을 허용한 기기는 다시 묻지 않고 구독을 복구합니다. */
export async function syncPushSubscriptionIfGranted() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  if (iosNeedsHomeScreen()) return false;
  try {
    const keyJson = await fetchPushConfig();
    if (!keyJson.configured || !keyJson.publicKey) return false;
    const existing = await getPushSubscription();
    if (existing) {
      await saveSubscription(existing, false);
      return true;
    }
    const subscription = await subscribeWithKey(keyJson.publicKey);
    if (!subscription) return false;
    const saved = await saveSubscription(subscription, false);
    return saved.ok;
  } catch {
    return false;
  }
}

export async function showDeviceNotification(input: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}) {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(input.title, {
      body: input.body,
      icon: "/wecal-icon.png",
      badge: "/wecal-icon.png",
      data: { url: input.url || "/app" },
      ...({
        tag: input.tag || "wecal",
        renotify: true,
        lang: "ko",
      } as NotificationOptions),
    });
    return true;
  } catch {
    return false;
  }
}

export async function flushDueReminderPushes() {
  try {
    await fetch("/api/v1/reminders/dispatch", { method: "POST" });
  } catch {
    // 서버 푸시 실패는 무시하고, 매분 발송이 다시 보냅니다.
  }
}
