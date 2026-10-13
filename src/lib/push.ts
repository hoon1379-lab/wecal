import webpush from "web-push";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import * as memory from "./store";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

type StoredSub = {
  memberId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

function vapidPublicKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";
}

function vapidPrivateKey() {
  return process.env.VAPID_PRIVATE_KEY?.trim() ?? "";
}

export function isPushConfigured() {
  return Boolean(vapidPublicKey() && vapidPrivateKey());
}

export function publicVapidKey() {
  return vapidPublicKey();
}

function ensureVapid() {
  if (!isPushConfigured()) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT?.trim() || "mailto:wecal@localhost",
    vapidPublicKey(),
    vapidPrivateKey(),
  );
  return true;
}

export async function savePushSubscription(input: StoredSub) {
  if (!isSupabaseConfigured()) {
    memory.savePushSubscription(input);
    return;
  }
  const { error } = await getSupabase().from("push_subscriptions").upsert({
    endpoint: input.endpoint,
    member_id: input.memberId,
    p256dh: input.p256dh,
    auth: input.auth,
  });
  if (error) throw new Error(`앱 푸시 저장 실패: ${error.message}`);
}

export async function deletePushSubscription(endpoint: string, memberId?: string) {
  if (!isSupabaseConfigured()) {
    memory.deletePushSubscription(endpoint);
    return;
  }
  let query = getSupabase().from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (memberId) query = query.eq("member_id", memberId);
  const { error } = await query;
  if (error) throw new Error(`앱 푸시 해제 실패: ${error.message}`);
}

async function loadSubscriptions(memberIds: string[]) {
  if (memberIds.length === 0) return [] as StoredSub[];
  if (!isSupabaseConfigured()) return memory.pushSubscriptionsFor(memberIds);
  const { data, error } = await getSupabase()
    .from("push_subscriptions")
    .select("endpoint,member_id,p256dh,auth")
    .in("member_id", memberIds);
  if (error) throw new Error(`앱 푸시 조회 실패: ${error.message}`);
  return (data ?? []).map((row) => ({
    memberId: row.member_id as string,
    endpoint: row.endpoint as string,
    p256dh: row.p256dh as string,
    auth: row.auth as string,
  }));
}

export async function sendPushToMembers(memberIds: string[], payload: PushPayload) {
  if (!ensureVapid()) return { sent: 0 };
  const unique = [...new Set(memberIds)];
  const subscriptions = await loadSubscriptions(unique);
  let sent = 0;
  await Promise.all(
    subscriptions.map(async (item) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: item.endpoint,
            keys: { p256dh: item.p256dh, auth: item.auth },
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            icon: "/wecal-icon.png",
            url: payload.url ?? "/app",
            tag: payload.tag ?? "wecal",
          }),
        );
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await deletePushSubscription(item.endpoint);
        }
      }
    }),
  );
  return { sent };
}
