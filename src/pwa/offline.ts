/**
 * Offline-Manager: Service Worker registrieren, Klangpakete vollständig
 * herunterladen, Bereitschaft ehrlich prüfen (Datei für Datei im Cache).
 */
import { loadManifest, sampleUrl, SAMPLE_CACHE, type Manifest } from '../audio/samples';

export interface PackStatus {
  id: string;
  name: string;
  bytes: number;
  files: number;
  cached: number;
}
export interface OfflineStatus {
  swSupported: boolean;
  swActive: boolean;
  shellVersion: string | null;
  shellCached: boolean;
  packs: PackStatus[];
  ready: boolean;
  missing: number;
  persisted: boolean;
}

let updateCb: ((reg: ServiceWorkerRegistration) => void) | null = null;
export function onUpdateAvailable(fn: (reg: ServiceWorkerRegistration) => void) {
  updateCb = fn;
}

export async function registerSW() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    const check = () => {
      if (reg.waiting && navigator.serviceWorker.controller) updateCb?.(reg);
    };
    reg.addEventListener('updatefound', () => {
      reg.installing?.addEventListener('statechange', check);
    });
    check();
    // Alle 30 Minuten nach Updates sehen (nur wenn online)
    setInterval(() => navigator.onLine && reg.update().catch(() => undefined), 30 * 60 * 1000);
    // Nur neu laden, wenn ein Update ausdrücklich angefordert wurde. Beim allerersten
    // Besuch übernimmt der Service Worker die Seite (clients.claim) ebenfalls –
    // ein Neuladen würde dann z. B. einen gerade eingetippten Namen verwerfen.
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !updateRequested) return;
      reloading = true;
      location.reload();
    });
  } catch (e) {
    console.warn('Service Worker nicht registriert', e);
  }
}

let updateRequested = false;
export function applyUpdate(reg: ServiceWorkerRegistration) {
  updateRequested = true;
  reg.waiting?.postMessage('skipWaiting');
}

async function shellInfo(): Promise<{ version: string | null; cached: boolean }> {
  try {
    const r = await fetch('./version.json', { cache: 'no-store' });
    const { version } = await r.json();
    return { version, cached: await caches.has(`kw-shell-${version}`) };
  } catch {
    // offline: irgendein Shell-Cache vorhanden?
    const keys = await caches.keys().catch(() => [] as string[]);
    const k = keys.find((x) => x.startsWith('kw-shell-'));
    return { version: k?.slice(9) ?? null, cached: !!k };
  }
}

export async function offlineStatus(): Promise<OfflineStatus> {
  const swSupported = 'serviceWorker' in navigator && 'caches' in window;
  const persisted = (await navigator.storage?.persisted?.().catch(() => false)) ?? false;
  let m: Manifest | null = null;
  try {
    m = await loadManifest();
  } catch {
    /* */
  }
  const packs: PackStatus[] = [];
  if (m && swSupported) {
    const c = await caches.open(SAMPLE_CACHE);
    const keys = new Set((await c.keys()).map((r) => r.url));
    for (const [id, p] of Object.entries(m.packs)) {
      const urls = p.files.map((f) => new URL(sampleUrl(f, p), location.href).href);
      packs.push({ id, name: p.name, bytes: p.bytes, files: urls.length, cached: urls.filter((u) => keys.has(u)).length });
    }
  }
  const shell = swSupported ? await shellInfo() : { version: null, cached: false };
  const swActive = !!navigator.serviceWorker?.controller;
  const missing = packs.reduce((s, p) => s + (p.files - p.cached), 0);
  return {
    swSupported, swActive, shellVersion: shell.version, shellCached: shell.cached, packs, missing, persisted,
    ready: swSupported && swActive && shell.cached && packs.length > 0 && missing === 0,
  };
}

/** Alle (oder ausgewählte) Pakete herunterladen; Fortschritt in Bytes. */
export async function downloadPacks(ids: string[] | null, onProgress: (done: number, total: number, label: string) => void, signal?: AbortSignal) {
  const m = await loadManifest();
  const c = await caches.open(SAMPLE_CACHE);
  // Manifest selbst für Offline-Start speichern
  const mUrl = `${import.meta.env.BASE_URL}samples/manifest.json`;
  await c.put(mUrl, await fetch(mUrl, { cache: 'no-store' }));
  const list = Object.entries(m.packs).filter(([id]) => !ids || ids.includes(id));
  const total = list.reduce((s, [, p]) => s + p.bytes, 0);
  let done = 0;
  const failed: string[] = [];
  for (const [, p] of list) {
    // 4 parallele Downloads pro Paket
    const queue = [...p.files];
    const worker = async () => {
      while (queue.length) {
        if (signal?.aborted) throw new DOMException('abgebrochen', 'AbortError');
        const f = queue.shift()!;
        const url = sampleUrl(f, p);
        if (!(await c.match(url))) {
          let ok = false;
          for (let attempt = 0; attempt < 3 && !ok; attempt++) {
            try {
              const r = await fetch(url, { cache: 'no-store', signal });
              if (!r.ok) throw new Error(String(r.status));
              await c.put(url, r);
              ok = true;
            } catch (e) {
              if ((e as Error).name === 'AbortError') throw e;
            }
          }
          if (!ok) failed.push(f.file);
        }
        done += f.bytes;
        onProgress(done, total, p.name);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  await cleanupStale(m);
  return { failed };
}

/** Veraltete Klangdateien (alte Paket-Hashes) entfernen. */
export async function cleanupStale(m: Manifest) {
  const c = await caches.open(SAMPLE_CACHE);
  const valid = new Set<string>();
  for (const p of Object.values(m.packs)) for (const f of p.files) valid.add(new URL(sampleUrl(f, p), location.href).href);
  for (const r of await c.keys()) if (r.url.includes('/samples/') && !r.url.endsWith('manifest.json') && !valid.has(r.url)) await c.delete(r);
}

export async function clearSampleCache() {
  await caches.delete(SAMPLE_CACHE);
}
