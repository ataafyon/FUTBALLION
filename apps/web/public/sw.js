// FUTBALLION servis çalışanı.
// GEL-06 (#309): tarayıcı bildirimleri. GEL-12 (#315): çevrimdışı kabuk.
//
// Önbellek kuralları (kasıtlı olarak dar):
// - Yalnızca aynı sitenin GET istekleri. Supabase (başka alan adı) ve /api/* ASLA önbelleğe girmez.
// - /_next/static/* (adı içeriğe göre değişen dosyalar): önce önbellek.
// - Sayfa açılışları: önce ağ. Ağ yoksa yalnızca /fikstur ve /kadro'nun son hali, yoksa "Bağlantı yok" sayfası.
// - POST (taktik kaydı, transfer…) hiç işlenmez: çevrimdışı yapılamaz, sunucu doğrular.

const VERSION = "v1";
const SHELL_CACHE = `futballion-shell-${VERSION}`;
const PAGE_CACHE = `futballion-pages-${VERSION}`;
const OFFLINE_URL = "/cevrimdisi";
const SHELL_FILES = [OFFLINE_URL, "/icon.png", "/brand/arma.webp", "/manifest.webmanifest"];
const OFFLINE_PAGES = ["/fikstur", "/kadro"];

/** İsteğin nasıl ele alınacağı: "page" | "static" | null (servis çalışanı karışmaz). */
function cacheRule(request, origin) {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (url.origin !== origin) return null;
  if (url.pathname.startsWith("/api/")) return null;
  if (request.mode === "navigate") return "page";
  if (url.pathname.startsWith("/_next/static/")) return "static";
  return null;
}
self.cacheRule = cacheRule;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, PAGE_CACHE]);
    for (const key of await caches.keys()) {
      if (key.startsWith("futballion-") && !keep.has(key)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const rule = cacheRule(event.request, self.location.origin);
  if (rule === "static") {
    event.respondWith((async () => {
      const cached = await caches.match(event.request, { cacheName: SHELL_CACHE });
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok && response.type === "basic") (await caches.open(SHELL_CACHE)).put(event.request, response.clone());
      return response;
    })());
  } else if (rule === "page") {
    const path = new URL(event.request.url).pathname;
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request);
        if (OFFLINE_PAGES.includes(path) && response.ok && response.type === "basic" && !response.redirected) {
          (await caches.open(PAGE_CACHE)).put(path, response.clone());
        }
        return response;
      } catch {
        const saved = OFFLINE_PAGES.includes(path) ? await caches.match(path, { cacheName: PAGE_CACHE }) : undefined;
        return saved ?? (await caches.match(OFFLINE_URL, { cacheName: SHELL_CACHE })) ?? Response.error();
      }
    })());
  }
});

// Çıkış yapılınca son görülen kişisel sayfalar silinir (aynı cihazı kullanan başka kişi göremesin).
self.addEventListener("message", (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  if (event.data && event.data.type === "clear-pages") event.waitUntil(caches.delete(PAGE_CACHE));
});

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
