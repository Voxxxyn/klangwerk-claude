/** Kleine Klang-Helfer für Lernbereich, Spiele und Geschichten. */
import { audio } from '../audio/engine';
import { prepare, startNote, type InstrumentId } from '../audio/instruments';

export async function playNote(inst: InstrumentId, midi: number, o: { dur?: number; vel?: number; art?: string; delay?: number; owner?: string } = {}) {
  await prepare(inst);
  audio.unlock();
  return startNote(inst, midi, { when: audio.now + (o.delay ?? 0) + 0.02, dur: o.dur ?? 0.9, vel: o.vel ?? 0.75, art: o.art, owner: o.owner ?? 'learn' });
}

export interface SeqNote { midi: number | number[] | null; beats: number; vel?: number; art?: string }

/**
 * Spielt eine Tonfolge; `onStep(i)` wird (ungefähr) im Takt aufgerufen, für die Anzeige.
 * Rückgabe: Stopp-Funktion. Das Timing des Klangs selbst läuft über die AudioContext-Uhr.
 */
export async function playSeq(inst: InstrumentId, seq: SeqNote[], bpm: number, onStep?: (i: number | null) => void, owner = 'learn') {
  await prepare(inst);
  audio.unlock();
  const spb = 60 / bpm;
  const t0 = audio.now + 0.08;
  const timers: number[] = [];
  let t = 0;
  seq.forEach((n, i) => {
    const ms = n.midi === null ? [] : Array.isArray(n.midi) ? n.midi : [n.midi];
    for (const m of ms) startNote(inst, m, { when: t0 + t * spb, dur: Math.max(0.08, n.beats * spb * 0.9), vel: n.vel ?? 0.75, art: n.art, owner });
    if (onStep) timers.push(window.setTimeout(() => onStep(i), (t * spb + 0.08) * 1000));
    t += n.beats;
  });
  const total = t * spb + 0.1;
  const done = new Promise<void>((res) => timers.push(window.setTimeout(() => { onStep?.(null); res(); }, total * 1000 + 150)));
  return {
    done,
    stop() {
      timers.forEach(clearTimeout);
      audio.stopOwner(owner);
      onStep?.(null);
    },
  };
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
