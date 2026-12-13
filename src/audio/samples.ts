/**
 * Klangpakete: Manifest laden, Dateien holen (Cache/Netz), dekodieren und im
 * Speicher halten – mit Speicherbudget (LRU), damit das iPad nicht wegen
 * zu vieler dekodierter Puffer die Seite neu lädt.
 */
import { audio } from './engine';

export interface SampleFile {
  file: string;
  bytes: number;
  dur: number;
  midi?: number;
  cents?: number;
  vel?: string;
  art?: string;
  inst?: string;
  piece?: string;
  src: string;
  orig: string;
}
export interface PackInfo {
  name: string;
  kind: 'pitched' | 'drum';
  loop: boolean;
  bytes: number;
  hash: string;
  sources: string[];
  notes: string[];
  files: SampleFile[];
}
export interface Manifest {
  version: number;
  sampleRate: number;
  packs: Record<string, PackInfo>;
  sources: Record<string, { title: string; author: string; license: string; url: string }>;
}

export interface Zone {
  buffer: AudioBuffer;
  /** Startversatz (Encoder-Vorlauf der MP3) in Sekunden. */
  offset: number;
  midi: number;
  cents: number;
  vel: number;
  art: string;
  inst: string;
  piece: string;
  loopStart?: number;
  loopEnd?: number;
}

export const SAMPLE_CACHE = 'kw-samples-v1';
const BASE = `${import.meta.env.BASE_URL}samples/`;

let manifestP: Promise<Manifest> | null = null;
export function loadManifest(): Promise<Manifest> {
  if (!manifestP) {
    manifestP = fetch(`${BASE}manifest.json`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error('Manifest nicht erreichbar');
        return r.json();
      })
      .catch(async (e) => {
        // offline: aus dem Cache
        const c = await caches?.open(SAMPLE_CACHE).catch(() => null);
        const hit = await c?.match(`${BASE}manifest.json`);
        if (hit) return hit.json();
        manifestP = null;
        throw e;
      });
  }
  return manifestP;
}

export function sampleUrl(f: SampleFile, pack: PackInfo) {
  return `${BASE}${f.file}?v=${pack.hash}`;
}

const VEL: Record<string, number> = { softest: 0.15, p: 0.3, soft: 0.3, mp: 0.45, med: 0.6, mf: 0.6, hard: 0.8, f: 0.85, hardest: 1 };

/* ---------- Speicherverwaltung ---------- */
interface LoadedPack {
  id: string;
  zones: Zone[];
  bytes: number;
  lastUse: number;
  pins: number;
}
const loaded = new Map<string, LoadedPack>();
const loading = new Map<string, Promise<LoadedPack>>();
/** Budget für dekodierte Puffer (Float32). Konservativ fürs iPad. */
let BUDGET = 160 * 1024 * 1024;
export function setMemoryBudget(mb: number) {
  BUDGET = mb * 1024 * 1024;
}

export function memoryUse() {
  let total = 0;
  for (const p of loaded.values()) total += p.bytes;
  return { bytes: total, budget: BUDGET, packs: [...loaded.keys()] };
}

function evict(keep: string) {
  let total = 0;
  for (const p of loaded.values()) total += p.bytes;
  const order = [...loaded.values()].filter((p) => p.id !== keep && p.pins === 0).sort((a, b) => a.lastUse - b.lastUse);
  while (total > BUDGET && order.length) {
    const p = order.shift()!;
    loaded.delete(p.id);
    total -= p.bytes;
  }
}

/** Erstes hörbares Sample suchen (kompensiert MP3-Encoder-Verzögerung). */
export function findOnset(buf: AudioBuffer): number {
  const d = buf.getChannelData(0);
  let peak = 0;
  const n = Math.min(d.length, Math.floor(buf.sampleRate * 0.5));
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const thr = peak * 0.02;
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > thr) return Math.max(0, i - Math.floor(buf.sampleRate * 0.002)) / buf.sampleRate;
  return 0;
}

/**
 * Für gehaltene Töne (Bogen, Atem) eine knackfreie Schleife einbacken:
 * Das Ende der Schleife wird mit gleicher Leistung in den Bereich vor dem
 * Schleifenanfang überblendet.
 */
export function bakeLoop(ctx: BaseAudioContext, buf: AudioBuffer, offset: number) {
  const sr = buf.sampleRate;
  const len = buf.length;
  const start = Math.floor(offset * sr + (len - offset * sr) * 0.35);
  const end = Math.floor(len * 0.86);
  const xf = Math.min(Math.floor(sr * 0.12), Math.floor((end - start) / 3));
  if (end - start < sr * 0.3 || xf < 64) return null;
  const out = ctx.createBuffer(buf.numberOfChannels, len, sr);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const src = buf.getChannelData(c);
    const dst = out.getChannelData(c);
    dst.set(src);
    for (let i = 0; i < xf; i++) {
      const t = i / xf;
      const a = Math.cos(t * Math.PI * 0.5);
      const b = Math.sin(t * Math.PI * 0.5);
      dst[end - xf + i] = src[end - xf + i] * a + src[start - xf + i] * b;
    }
  }
  return { buffer: out, loopStart: start / sr, loopEnd: end / sr };
}

async function fetchArrayBuffer(url: string): Promise<ArrayBuffer> {
  try {
    const c = await caches.open(SAMPLE_CACHE);
    const hit = await c.match(url);
    if (hit) return hit.arrayBuffer();
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status}`);
    // nebenbei speichern, damit gespielte Instrumente offline weiter klingen
    void c.put(url, r.clone()).catch(() => undefined);
    return r.arrayBuffer();
  } catch {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Sample fehlt: ${url}`);
    return r.arrayBuffer();
  }
}

function decode(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((res, rej) => ctx.decodeAudioData(data, res, rej));
}

export type ProgressFn = (done: number, total: number) => void;

/** Paket laden und dekodieren (einmal je Sitzung, danach aus dem Speicher). */
export function loadPack(id: string, onProgress?: ProgressFn): Promise<LoadedPack> {
  const have = loaded.get(id);
  if (have) {
    have.lastUse = performance.now();
    return Promise.resolve(have);
  }
  const pending = loading.get(id);
  if (pending) return pending;
  const p = (async () => {
    const ctx = audio.init();
    const m = await loadManifest();
    const pack = m.packs[id];
    if (!pack) throw new Error(`Unbekanntes Klangpaket ${id}`);
    let done = 0;
    let bytes = 0;
    const zones = await Promise.all(
      pack.files.map(async (f) => {
        const buf = await decode(ctx, await fetchArrayBuffer(sampleUrl(f, pack)));
        const offset = findOnset(buf);
        let z: Zone = {
          buffer: buf,
          offset,
          midi: f.midi ?? 60,
          cents: f.cents ?? 0,
          vel: VEL[f.vel ?? 'mf'] ?? 0.6,
          art: f.art ?? 'norm',
          inst: f.inst ?? id,
          piece: f.piece ?? '',
        };
        if (pack.loop && z.art !== 'pizz' && z.art !== 'stac') {
          const l = bakeLoop(ctx, buf, offset);
          if (l) z = { ...z, buffer: l.buffer, loopStart: l.loopStart, loopEnd: l.loopEnd };
        }
        bytes += z.buffer.length * z.buffer.numberOfChannels * 4;
        onProgress?.(++done, pack.files.length);
        return z;
      }),
    );
    const lp: LoadedPack = { id, zones, bytes, lastUse: performance.now(), pins: 0 };
    loaded.set(id, lp);
    loading.delete(id);
    evict(id);
    return lp;
  })();
  p.catch(() => loading.delete(id));
  loading.set(id, p);
  return p;
}

export function getLoaded(id: string) {
  const p = loaded.get(id);
  if (p) p.lastUse = performance.now();
  return p;
}

/** Paket vor dem Verdrängen schützen (z. B. solange das Studio es nutzt). */
export function pinPack(id: string, on: boolean) {
  const p = loaded.get(id);
  if (p) p.pins = Math.max(0, p.pins + (on ? 1 : -1));
}

/** Passende Zone wählen: gleiche Artikulation/Instrument, nächste Tonhöhe, nächste Dynamik. */
export function pickZone(zones: Zone[], midi: number, vel: number, art = 'norm', inst?: string): Zone | null {
  let cand = zones.filter((z) => (inst ? z.inst === inst : true));
  const withArt = cand.filter((z) => z.art === art);
  if (withArt.length) cand = withArt;
  else if (cand.some((z) => z.art === 'norm' || z.art === 'arco' || z.art === 'sus')) cand = cand.filter((z) => ['norm', 'arco', 'sus'].includes(z.art));
  if (!cand.length) return null;
  let best: Zone | null = null;
  let bestScore = Infinity;
  for (const z of cand) {
    // Hochtransponieren klingt schneller künstlich als Heruntertransponieren → leichte Strafe
    const d = midi - z.midi;
    const score = Math.abs(d) * (d > 0 ? 1.15 : 1) + Math.abs(z.vel - vel) * 6;
    if (score < bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best;
}

export function pickDrum(zones: Zone[], piece: string, vel: number): Zone | null {
  const c = zones.filter((z) => z.piece === piece);
  if (!c.length) return null;
  return c.reduce((a, b) => (Math.abs(b.vel - vel) < Math.abs(a.vel - vel) ? b : a));
}
