/**
 * Begleitung (Lernhilfe): leiser Groove aus echtem Schlagzeug und E-Bass,
 * optional Klavierakkorde. Nutzt einen eigenen Transport, damit das Studio
 * davon unberührt bleibt.
 */
import { Transport, type ScheduledEvent } from './transport';
import { prepare, startNote } from './instruments';
import { audio } from './engine';
import { chordNotes, parseChord, type ChordType } from '../music/theory';

export interface BackingChord { start: number; beats: number; root: number; type: ChordType }

const FREE_LOOP = ['C', 'G', 'Am', 'F'].map((s, i) => ({ start: i * 4, beats: 4, ...parseChord(s)! }));

export const backing = new Transport();
backing.owner = 'backing';
let chords: BackingChord[] = FREE_LOOP;
let len = 16;
let withPiano = false;
let level = 0.55;

function bus() {
  const b = audio.bus('backing');
  b.gain.value = level;
  return b;
}

backing.setSource({
  length: () => len,
  events(from: number, to: number): ScheduledEvent[] {
    const out: ScheduledEvent[] = [];
    const bpb = backing.beatsPerBar;
    const dest = bus();
    for (let b = Math.ceil(from * 2) / 2; b < to; b += 0.5) {
      const inBar = b % bpb;
      const drum = (n: number, v: number) => out.push({ beat: b, dur: 0.25, play: (w) => startNote('schlagzeug', n, { when: w, vel: v, dest, owner: 'backing' }) });
      drum(42, inBar % 1 === 0 ? 0.45 : 0.3);
      if (inBar === 0 || (bpb === 4 && inBar === 2.5)) drum(36, 0.7);
      if (bpb >= 4 && (inBar === 1 || inBar === 3)) drum(38, 0.5);
      if (bpb === 3 && (inBar === 1 || inBar === 2)) drum(37, 0.4);
      const c = chords.find((x) => b >= x.start && b < x.start + x.beats);
      if (c && (b === c.start || inBar === 0 || (bpb === 4 && inBar === 2))) {
        const root = 36 + c.root;
        out.push({ beat: b, dur: 1.8, play: (w, d) => startNote('ebass', root, { when: w, dur: Math.min(d, 1.2), vel: 0.6, dest, owner: 'backing' }) });
        if (withPiano && b === c.start) {
          for (const n of chordNotes(48 + c.root + (c.root > 7 ? -12 : 0) + 12, c.type))
            out.push({ beat: b, dur: c.beats, play: (w, d) => startNote('klavier', n, { when: w, dur: d * 0.95, vel: 0.35, dest, owner: 'backing' }) });
        }
      }
    }
    return out.filter((e) => e.beat >= from && e.beat < to);
  },
});

export async function startBacking(opts: { bpm?: number; chords?: BackingChord[]; length?: number; beatsPerBar?: number; piano?: boolean; loop?: boolean; from?: number } = {}) {
  await Promise.all([prepare('schlagzeug'), prepare('ebass'), opts.piano ? prepare('klavier') : Promise.resolve()]);
  chords = opts.chords ?? FREE_LOOP;
  len = opts.length ?? 16;
  withPiano = !!opts.piano;
  backing.bpm = opts.bpm ?? 92;
  backing.beatsPerBar = opts.beatsPerBar ?? 4;
  backing.loop = opts.loop ?? true;
  backing.play(opts.from ?? 0);
}

export function stopBacking() {
  backing.stop();
  audio.releaseOwner('backing');
}

export function setBackingLevel(v: number) {
  level = v;
  bus().gain.value = v;
}

/** Nur Metronom (ohne Begleitung) */
export const metronome = new Transport();
metronome.metronome = true;
metronome.setSource({ length: () => 4, events: () => [] });
