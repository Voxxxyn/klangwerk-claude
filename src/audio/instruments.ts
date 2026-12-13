/**
 * Instrumente: Zuordnung Instrument → Klangpaket und Spielverhalten.
 * Eine Funktion `startNote` erzeugt eine Stimme – im Live-Kontext ebenso wie
 * im OfflineAudioContext (WAV-Export), damit Aufnahme und Export identisch klingen.
 */
import { audio, type Voice } from './engine';
import { getLoaded, loadPack, pickDrum, pickZone, type Zone } from './samples';
import { synthVoice, type SynthPatch, DEFAULT_PATCH } from './synth';

export type InstrumentId =
  | 'klavier' | 'gitarre' | 'geige' | 'harfe' | 'ebass' | 'ukulele'
  | 'trompete' | 'floete' | 'saxophon' | 'schlagzeug' | 'xylophon' | 'synthesizer'
  | 'cello' | 'klarinette' | 'horn';

export interface InstrumentDef {
  id: InstrumentId;
  name: string;
  pack: string | null;
  inst?: string;
  /** spielbarer Bereich (klingend, MIDI) */
  range: [number, number];
  sustained: boolean;
  /** Ausklingzeit nach dem Loslassen (s) */
  release: number;
  reverb: number;
  gain: number;
  /** Klangfärbung bei leiser Anschlagstärke (für Pakete ohne Dynamikstufen) */
  velFilter: boolean;
  /** Transposition für die Anzeige (z. B. Trompete in B: notiert = klingend + 2) */
  writtenOffset?: number;
}

export const INSTRUMENTS: Record<InstrumentId, InstrumentDef> = {
  klavier: { id: 'klavier', name: 'Klavier', pack: 'klavier', range: [21, 108], sustained: false, release: 0.28, reverb: 0.22, gain: 1, velFilter: true },
  gitarre: { id: 'gitarre', name: 'Gitarre', pack: 'gitarre', range: [40, 86], sustained: false, release: 0.18, reverb: 0.16, gain: 1, velFilter: true, writtenOffset: 12 },
  geige: { id: 'geige', name: 'Geige', pack: 'geige', range: [55, 100], sustained: true, release: 0.22, reverb: 0.3, gain: 0.9, velFilter: false },
  harfe: { id: 'harfe', name: 'Harfe', pack: 'harfe', range: [24, 103], sustained: false, release: 1.6, reverb: 0.3, gain: 1, velFilter: true },
  ebass: { id: 'ebass', name: 'E-Bass', pack: 'ebass', range: [28, 67], sustained: false, release: 0.12, reverb: 0.05, gain: 1.05, velFilter: true, writtenOffset: 12 },
  ukulele: { id: 'ukulele', name: 'Ukulele', pack: 'ukulele', range: [55, 84], sustained: false, release: 0.15, reverb: 0.14, gain: 1, velFilter: true },
  trompete: { id: 'trompete', name: 'Trompete', pack: 'trompete', range: [52, 84], sustained: true, release: 0.12, reverb: 0.26, gain: 0.85, velFilter: false, writtenOffset: 2 },
  floete: { id: 'floete', name: 'Querflöte', pack: 'floete', range: [60, 98], sustained: true, release: 0.15, reverb: 0.3, gain: 0.95, velFilter: true },
  saxophon: { id: 'saxophon', name: 'Saxophon', pack: 'saxophon', range: [49, 81], sustained: true, release: 0.12, reverb: 0.2, gain: 0.95, velFilter: true, writtenOffset: 9 },
  schlagzeug: { id: 'schlagzeug', name: 'Schlagzeug', pack: 'schlagzeug', range: [35, 59], sustained: false, release: 0.1, reverb: 0.08, gain: 1, velFilter: false },
  xylophon: { id: 'xylophon', name: 'Xylophon', pack: 'xylophon', range: [65, 108], sustained: false, release: 0.3, reverb: 0.2, gain: 0.95, velFilter: true, writtenOffset: -12 },
  synthesizer: { id: 'synthesizer', name: 'Synthesizer', pack: null, range: [24, 108], sustained: true, release: 0.3, reverb: 0.15, gain: 0.8, velFilter: false },
  cello: { id: 'cello', name: 'Cello', pack: 'orchester', inst: 'cello', range: [36, 81], sustained: true, release: 0.25, reverb: 0.3, gain: 0.95, velFilter: true },
  klarinette: { id: 'klarinette', name: 'Klarinette', pack: 'orchester', inst: 'klarinette', range: [50, 91], sustained: true, release: 0.15, reverb: 0.28, gain: 0.95, velFilter: true, writtenOffset: 2 },
  horn: { id: 'horn', name: 'Horn', pack: 'orchester', inst: 'horn', range: [34, 77], sustained: true, release: 0.25, reverb: 0.32, gain: 0.95, velFilter: true, writtenOffset: 7 },
};

export const PLAYABLE: InstrumentId[] = ['klavier', 'synthesizer', 'gitarre', 'geige', 'harfe', 'ebass', 'ukulele', 'trompete', 'floete', 'saxophon', 'schlagzeug', 'xylophon'];

/** GM-nahe Schlagzeug-Belegung (für Sequencer und Projektformat) */
export const DRUM_MAP: Record<number, { piece: string; name: string; short: string }> = {
  36: { piece: 'Kick', name: 'Bassdrum', short: 'BD' },
  37: { piece: 'SideStick', name: 'Rimclick', short: 'RC' },
  38: { piece: 'Snare', name: 'Snare', short: 'SN' },
  39: { piece: 'HandClap', name: 'Klatschen', short: 'CL' },
  40: { piece: 'SnareRimshot', name: 'Randschlag', short: 'RS' },
  42: { piece: 'HatClosed', name: 'Hi-Hat zu', short: 'HH' },
  44: { piece: 'HatPedal', name: 'Hi-Hat Pedal', short: 'HP' },
  46: { piece: 'HatOpen', name: 'Hi-Hat offen', short: 'HO' },
  43: { piece: 'TomFloor', name: 'Standtom', short: 'FT' },
  45: { piece: 'Tom2', name: 'Tom tief', short: 'T2' },
  48: { piece: 'Tom1', name: 'Tom hoch', short: 'T1' },
  49: { piece: 'Crash', name: 'Crash', short: 'CR' },
  51: { piece: 'Ride', name: 'Ride', short: 'RD' },
  53: { piece: 'Bell', name: 'Ride-Glocke', short: 'BL' },
  55: { piece: 'Splash', name: 'Splash', short: 'SP' },
  56: { piece: 'Cowbell', name: 'Kuhglocke', short: 'KG' },
};
const HAT_NOTES = new Set([42, 44, 46]);

export interface NoteOpts {
  vel?: number;
  art?: string;
  /** Startzeit (Kontextzeit); Standard sofort */
  when?: number;
  /** Feste Dauer (Sequencer); ohne Angabe bleibt die Stimme bis release() */
  dur?: number;
  dest?: AudioNode;
  ctx?: BaseAudioContext;
  owner?: string;
  pan?: number;
  patch?: SynthPatch;
  /** Wiedergabe registrieren (Panik/Polyphonie) – im Export aus */
  live?: boolean;
}

/** Paket(e) für ein Instrument laden. */
export async function prepare(id: InstrumentId, onProgress?: (d: number, t: number) => void) {
  const def = INSTRUMENTS[id];
  if (def.pack) await loadPack(def.pack, onProgress);
}

export function isReady(id: InstrumentId) {
  const def = INSTRUMENTS[id];
  return !def.pack || !!getLoaded(def.pack);
}

const openHats = new Set<Voice>();

/** Standard-Ausgang eines Instruments (eigener Bus mit Hall-Send). */
export function instrumentBus(id: InstrumentId) {
  return audio.bus(`inst-${id}`, { reverb: INSTRUMENTS[id].reverb });
}

/**
 * Note starten. Für Schlagzeug ist `midi` die GM-Nummer aus DRUM_MAP.
 * Gibt null zurück, wenn das Paket noch nicht geladen ist (Laden wird angestoßen).
 */
export function startNote(id: InstrumentId, midi: number, o: NoteOpts = {}): Voice | null {
  const def = INSTRUMENTS[id];
  const live = o.live ?? !o.ctx;
  const ctx = o.ctx ?? audio.init();
  const when = Math.max(o.when ?? 0, ctx.currentTime);
  const vel = clamp(o.vel ?? 0.75, 0.05, 1);
  const dest = o.dest ?? instrumentBus(id);

  if (id === 'synthesizer') {
    const v = synthVoice(ctx, dest, midi, vel, when, o.patch ?? DEFAULT_PATCH);
    return finish(v, o, live, when);
  }

  const pack = def.pack ? getLoaded(def.pack) : null;
  if (!pack) {
    if (def.pack) void loadPack(def.pack);
    return null;
  }

  let zone: Zone | null;
  let rate = 1;
  if (id === 'schlagzeug') {
    const d = DRUM_MAP[midi];
    if (!d) return null;
    zone = pickDrum(pack.zones, d.piece, vel);
    if (HAT_NOTES.has(midi) && live) {
      // Hi-Hat-Choke: geschlossene/Pedal-Hi-Hat würgt die offene ab
      for (const h of openHats) h.release(when + 0.005);
      openHats.clear();
    }
  } else {
    const art = o.art ?? (def.sustained ? (id === 'geige' || id === 'cello' ? 'arco' : 'sus') : 'norm');
    zone = pickZone(pack.zones, midi, vel, art, def.inst);
    if (zone) rate = Math.pow(2, (midi - zone.midi - zone.cents / 100) / 12);
  }
  if (!zone) return null;

  const src = ctx.createBufferSource();
  src.buffer = zone.buffer;
  src.playbackRate.value = rate;
  const sustained = def.sustained && zone.loopEnd !== undefined && o.art !== 'stac' && o.art !== 'pizz';
  if (sustained) {
    src.loop = true;
    src.loopStart = zone.loopStart!;
    src.loopEnd = zone.loopEnd!;
  }
  const env = ctx.createGain();
  // Lautstärkekurve: Wahrnehmung ~ exponentiell; Pakete mit Dynamikstufen brauchen weniger Spreizung
  const layered = pack.zones.some((z) => z.inst === zone!.inst && z.art === zone!.art && z.midi === zone!.midi && z !== zone);
  const amp = def.gain * (layered ? 0.55 + 0.45 * vel : Math.pow(vel, 1.5) * 1.1);
  let node: AudioNode = src;
  if (def.velFilter && !layered) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800 + Math.pow(vel, 2) * 16000;
    lp.Q.value = 0.4;
    node.connect(lp);
    node = lp;
  }
  if (id === 'ukulele') {
    // Nylon-Aufnahmen Richtung Ukulele färben: weniger Bass, kürzerer Körper, mehr Präsenz
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 260;
    const pk = ctx.createBiquadFilter();
    pk.type = 'peaking';
    pk.frequency.value = 2400;
    pk.gain.value = 4;
    node.connect(hp).connect(pk);
    node = pk;
  }
  node.connect(env);
  let out: AudioNode = env;
  if (o.pan) {
    const p = ctx.createStereoPanner();
    p.pan.value = o.pan;
    env.connect(p);
    out = p;
  }
  out.connect(dest);

  const attack = sustained ? (o.art === 'marc' ? 0.01 : 0.03) : 0.002;
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(amp, when + attack);
  if (id === 'ukulele') env.gain.setTargetAtTime(amp * 0.25, when + 0.15, 0.6);
  src.start(when, zone.offset);

  const v: Voice = {
    id: audio.newId(),
    ended: false,
    startedAt: when,
    owner: o.owner,
    release(at?: number) {
      if (v.ended) return;
      v.ended = true;
      const t = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      const r = id === 'schlagzeug' && midi === 46 ? 0.08 : def.release;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      env.gain.setTargetAtTime(0, t, r / 3);
      try {
        src.stop(t + r * 2 + 0.05);
      } catch {
        /* schon gestoppt */
      }
      if (live) setTimeout(() => audio.unregister(v), (t - ctx.currentTime + r * 2 + 0.1) * 1000);
    },
    kill() {
      if (v.ended && !live) return;
      v.ended = true;
      const t = ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      env.gain.linearRampToValueAtTime(0, t + 0.015);
      try {
        src.stop(t + 0.03);
      } catch {
        /* */
      }
      audio.unregister(v);
    },
    setLevel(l: number, at?: number) {
      if (v.ended) return;
      const t = at ?? ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      env.gain.setTargetAtTime(def.gain * clamp(l, 0, 1.2), t, 0.04);
    },
    setPitch(semis: number, at?: number) {
      const t = at ?? ctx.currentTime;
      src.playbackRate.setTargetAtTime(rate * Math.pow(2, semis / 12), t, 0.02);
    },
  };
  src.onended = () => {
    v.ended = true;
    if (live) audio.unregister(v);
    openHats.delete(v);
  };
  if (id === 'schlagzeug' && midi === 46 && live) openHats.add(v);
  return finish(v, o, live, when);
}

function finish(v: Voice, o: NoteOpts, live: boolean, when: number) {
  if (live) audio.register(v);
  if (o.dur !== undefined) v.release(when + o.dur);
  return v;
}

/** Kurzer Vorhörton – lädt bei Bedarf und spielt dann. */
export async function previewNote(id: InstrumentId, midi?: number, vel = 0.75) {
  await prepare(id);
  const def = INSTRUMENTS[id];
  const m = midi ?? (id === 'schlagzeug' ? 38 : Math.round((def.range[0] + def.range[1]) / 2 / 12) * 12);
  startNote(id, m, { vel, dur: def.sustained ? 0.8 : 1.5 });
}

/** Typische Erkennungsmelodie je Instrument (Instrumenten-Rätsel, Familie). */
export function signature(id: InstrumentId, when = 0, ctx?: BaseAudioContext, dest?: AudioNode) {
  const c = ctx ?? audio.init();
  const t0 = Math.max(when, c.currentTime + 0.05);
  const base: Record<InstrumentId, number[]> = {
    klavier: [60, 64, 67, 72], gitarre: [40, 47, 52, 55, 59, 64], geige: [67, 74, 76, 79], harfe: [55, 59, 62, 67, 71, 74, 79],
    ebass: [33, 40, 45, 43], ukulele: [67, 60, 64, 69], trompete: [60, 64, 67, 72], floete: [79, 81, 84, 88],
    saxophon: [62, 65, 67, 70], schlagzeug: [36, 42, 38, 42], xylophon: [72, 76, 79, 84], synthesizer: [48, 55, 60, 67],
    cello: [43, 50, 55, 59], klarinette: [62, 65, 69, 74], horn: [53, 58, 62, 65],
  };
  const notes = base[id];
  const step = id === 'harfe' || id === 'gitarre' ? 0.09 : 0.32;
  notes.forEach((m, i) => startNote(id, m, { when: t0 + i * step, dur: id === 'harfe' || id === 'gitarre' ? 1.6 - i * step : step * 0.9, vel: 0.7, ctx, dest, live: !ctx }));
  return t0 + notes.length * step + 0.6;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
