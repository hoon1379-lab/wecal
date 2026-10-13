self.addEventListener("push", (event) => {
  let data = { title: "WeCal", body: "새 알림이 있습니다.", url: "/app", icon: "/wecal-icon.png" };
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
      data: { url: data.url || "/app" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/app";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const existing = windows.find((client) => "focus" in client);
      if (existing) {
        existing.focus();
        if ("navigate" in existing) return existing.navigate(url);
        return;
      }
      return clients.openWindow(url);
    }),
  );
});
