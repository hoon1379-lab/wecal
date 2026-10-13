self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {
    title: "WeCal",
    body: "새 알림이 있습니다.",
    url: "/app",
    icon: "/wecal-icon.png",
    tag: "wecal",
  };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    data.body = event.data ? event.data.text() : data.body;
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "WeCal", {
      body: data.body || "",
      icon: data.icon || "/wecal-icon.png",
      badge: "/wecal-icon.png",
      tag: data.tag || "wecal",
      renotify: true,
      lang: "ko",
      vibrate: [160, 80, 160],
      data: { url: data.url || "/app" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/app", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const existing = windows.find((client) => client.url.startsWith(self.location.origin));
      if (existing) {
        await existing.focus();
        if ("navigate" in existing) return existing.navigate(target);
        return;
      }
      return self.clients.openWindow(target);
    }),
  );
});
