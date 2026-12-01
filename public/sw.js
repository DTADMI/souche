/*
 * Service worker de Souche : installabilite et lecture hors ligne du simulateur.
 *
 * Regles, et pourquoi :
 * - une navigation est servie par le reseau d'abord : un simulateur qui ouvre une
 *   version figee pendant qu'une neuve existe montre un resultat qui n'est plus
 *   celui du code ;
 * - seules les ressources de meme origine entrent en cache ;
 * - en hors-ligne, la coquille deja chargee sert de repli : la simulation tourne
 *   entierement dans la page, donc elle continue de fonctionner.
 */
const CACHE = "souche-shell-v1";
const PRECACHE = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          const cache = await caches.open(CACHE);
          cache.put(request, response.clone());
          return response;
        } catch {
          const cached = (await caches.match(request)) ?? (await caches.match("/"));
          return (
            cached ??
            new Response("Hors ligne", {
              status: 503,
              headers: { "content-type": "text/plain; charset=utf-8" },
            })
          );
        }
      })(),
    );
    return;
  }

  const cacheable = url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icon");
  if (!cacheable) return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(request, response.clone());
      }
      return response;
    })(),
  );
});
