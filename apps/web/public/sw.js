// FUTBALLION servis çalışanı — GEL-06 (#309) tarayıcı bildirimleri.
// Sunucudan gelen bildirimi gösterir; tıklanınca oyunun ilgili sayfasını açar.
// Bildirim içeriği yalnızca başlık, metin ve oyun içi bağlantıdır; kişisel veri taşımaz.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" ? data.title : "FUTBALLION";
  // Sadece oyun içi yol kabul edilir (başka siteye yönlendirme yok).
  const link = typeof data.link === "string" && data.link.startsWith("/") && !data.link.startsWith("//") ? data.link : "/";
  event.waitUntil(self.registration.showNotification(title, {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/icon.png",
    badge: "/icon.png",
    tag: typeof data.tag === "string" ? data.tag : undefined,
    data: { link },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.link ?? "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin && "focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(url);
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
