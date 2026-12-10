/* Mandy service worker: installable app, fast repeat loads, an offline page.
 *
 * - /api/* is never cached (personal data, always live).
 * - Build assets (/_next/static) are immutable: cache first.
 * - Images, fonts and icons: stale-while-revalidate, capped.
 * - Pages: network first (with navigation preload), then the last good copy, then /offline.
 * - Signing out (POST /auth/logout) drops the cached pages, so a shared device can't show them offline.
 * - Push: shows job-mail notifications from the API, and opens /mail?id=… when one is tapped.
 */
const VERSION = "mandy-v3";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const MEDIA = `${VERSION}-media`;
const PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"];
const MEDIA_LIMIT = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC, PAGES, MEDIA]);
      for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

const trim = async (name, max) => {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
};

const cacheFirst = async (request) => {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(STATIC)).put(request, response.clone());
  return response;
};

const staleWhileRevalidate = async (event) => {
  const cache = await caches.open(MEDIA);
  const cached = await cache.match(event.request);
  const network = fetch(event.request)
    .then((response) => {
      if (response.ok || response.type === "opaque") {
        cache.put(event.request, response.clone()).then(() => trim(MEDIA, MEDIA_LIMIT));
      }
      return response;
    })
    .catch(() => cached);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  return network;
};

const page = async (event) => {
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    if (response.ok && !response.redirected) (await caches.open(PAGES)).put(event.request, response.clone());
    return response;
  } catch {
    const cached = await caches.match(event.request, { ignoreSearch: true });
    return cached || (await caches.match("/offline")) || Response.error();
  }
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === "POST" && url.origin === self.location.origin && url.pathname === "/auth/logout") {
    event.waitUntil(caches.delete(PAGES));
    return;
  }
  if (request.method !== "GET") return;

  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) return; // always live
  if (request.mode === "navigate") return event.respondWith(page(event));
  if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/"))
    return event.respondWith(cacheFirst(request));
  if (["image", "font"].includes(request.destination) || url.pathname.startsWith("/icons/"))
    return event.respondWith(staleWhileRevalidate(event));
});

// --- Push notifications ----------------------------------------------------------

const notifyOpenClients = async (message) => {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) client.postMessage(message);
};

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  // Always show something: browsers penalise pushes that don't display a notification.
  const title = data.title || "New job email";
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || "Open Mandy to see it.",
        tag: data.tag || "job-mail",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        data: { url: data.url || "/mail" },
      }),
      notifyOpenClients({ type: "job-mail", category: data.category }),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/mail", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((c) => new URL(c.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        return existing.navigate(target);
      }
      return self.clients.openWindow(target);
    })(),
  );
});

// The browser rotated the subscription: subscribe again with the same key and tell the API.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const key = event.oldSubscription?.options?.applicationServerKey;
      if (!key) return;
      const subscription = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await fetch("/api/v1/push/subscriptions", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
    })(),
  );
});
