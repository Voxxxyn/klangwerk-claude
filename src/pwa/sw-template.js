/* Klangwerk Service Worker – Version __VERSION__
 *
 * Caches:
 *  - kw-shell-<version>: App-Shell (HTML/JS/CSS/Schriften/Icons), bei jedem Update neu
 *  - kw-samples-v1:      Klangpakete, vom Offline-Manager befüllt; überstehen Updates
 * Nutzerdaten liegen in IndexedDB und werden vom Service Worker nie angefasst.
 */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const SHELL_CACHE = 'kw-shell-' + VERSION;
const SAMPLE_CACHE = 'kw-samples-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('kw-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
  if (event.data === 'version') event.source?.postMessage({ type: 'version', version: VERSION });
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Klangdateien: zuerst Cache (exakte URL inkl. ?v=hash), sonst Netz
  if (url.pathname.includes('/samples/')) {
    event.respondWith(
      (async () => {
        const c = await caches.open(SAMPLE_CACHE);
        const hit = await c.match(req, { ignoreVary: true });
        if (hit) return hit;
        try {
          return await fetch(req);
        } catch {
          return new Response('', { status: 504, statusText: 'offline' });
        }
      })(),
    );
    return;
  }

  // Navigation: App-Shell (Hash-Routing → immer index.html)
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const c = await caches.open(SHELL_CACHE);
        try {
          const net = await fetch(req);
          return net;
        } catch {
          return (await c.match('./', { ignoreVary: true })) || (await c.match('index.html', { ignoreVary: true })) || Response.error();
        }
      })(),
    );
    return;
  }

  // Sonstige Dateien: Cache zuerst (Dateinamen enthalten Hashes)
  event.respondWith(
    (async () => {
      // ignoreVary: Modul-Skripte werden mit Origin-Kopf angefragt; antwortet der Server mit
      // „Vary: Origin“, fände der Cache die vorab gespeicherte Datei sonst nicht.
      const hit = await caches.match(req, { ignoreSearch: !url.pathname.endsWith('version.json'), ignoreVary: true });
      if (hit && !url.pathname.endsWith('version.json')) return hit;
      try {
        return await fetch(req);
      } catch {
        return hit || Response.error();
      }
    })(),
  );
});
