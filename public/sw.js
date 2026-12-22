const prefix = "metalingo-" + self.registration.scope + "@";
const version = prefix + "c68de9423adb724e";
const files = ["index.html", "icon.svg", "icon-192.png", "icon-512.png", "app.webmanifest"];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        files.map((path) => new Request(path, { cache: "reload" })),
      );
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    !event.request.url.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      // Both launch URLs serve the same self-contained course.
      const url = new URL(event.request.url);
      url.search = "";
      if (url.href === self.registration.scope) url.pathname += "index.html";
      return (
        (await cache.match(url.href)) ||
        fetch(event.request)
      );
    })(),
  );
});
