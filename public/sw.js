// Service worker: aplikacja otwiera się bez sieci. W pamięci są tylko pliki aplikacji, nigdy listy zadań.
const PREFIX = "todo-shell-";
const CACHE = `${PREFIX}v49`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  // Ten sam adres (….github.io) dzielą inne strony właściciela: czyścimy tylko własne pamięci.
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function answer(request) {
  const cache = await caches.open(CACHE);
  // Pliki z sumą kontrolną w nazwie nigdy się nie zmieniają: od razu z pamięci.
  if (new URL(request.url).pathname.includes("/assets/")) {
    const hit = await cache.match(request);
    if (hit) return hit;
  }
  try {
    const response = await fetch(request);
    if (response.status === 200) await cache.put(request, response.clone()).catch(() => undefined);
    return response;
  } catch (err) {
    const hit = (await cache.match(request, { ignoreSearch: request.mode === "navigate" })) ?? (request.mode === "navigate" ? await cache.match("./") : undefined);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(request));
});
