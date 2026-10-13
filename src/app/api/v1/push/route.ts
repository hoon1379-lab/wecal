import { withSession } from "@/lib/api-session";
import {
  deletePushSubscription,
  isPushConfigured,
  publicVapidKey,
  savePushSubscription,
  sendPushToMembers,
} from "@/lib/push";
import { getAppState } from "@/lib/repository";

export async function GET() {
  return Response.json({
    configured: isPushConfigured(),
    publicKey: publicVapidKey(),
  });
}

export const POST = withSession(async (request: Request) => {
  if (!isPushConfigured()) {
    return Response.json({ error: "앱 푸시 키가 아직 설정되지 않았습니다." }, { status: 400 });
  }
  const state = await getAppState();
  const body = (await request.json()) as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
    welcome?: boolean;
  };
  if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    return Response.json({ error: "구독 정보가 부족합니다." }, { status: 400 });
  }
  await savePushSubscription({
    memberId: state.currentUserId,
    endpoint: body.endpoint,
    p256dh: body.keys.p256dh,
    auth: body.keys.auth,
  });
  if (body.welcome) {
    await sendPushToMembers([state.currentUserId], {
      title: "WeCal 푸시 알림이 켜졌어요",
      body: "일정 사전 알림과 투표·회비 콕콕이 이 휴대폰으로 옵니다.",
      url: "/app",
      tag: "wecal-push-on",
    });
  }
  return Response.json({ ok: true, subscribed: true });
});

export const DELETE = withSession(async (request: Request) => {
  const body = (await request.json()) as { endpoint?: string };
  if (!body.endpoint) {
    return Response.json({ error: "구독 정보가 부족합니다." }, { status: 400 });
  }
  const state = await getAppState();
  await deletePushSubscription(body.endpoint, state.currentUserId);
  return Response.json({ ok: true, subscribed: false });
});
