/**
 * Transport: taktgenauer Vorausplaner (Lookahead-Scheduler).
 *
 * Ein Timer (25 ms) plant alle Ereignisse der nächsten 150 ms auf der
 * AudioContext-Uhr. Damit ist das Timing unabhängig von der Bildrate und
 * von kurzen Rucklern des Hauptthreads. Die Oberfläche (Abspielkopf) wird nur
 * informiert und läuft über requestAnimationFrame hinterher.
 */
import { audio } from './engine';

export interface ScheduledEvent {
  /** absolute Position in Schlägen (Viertel) */
  beat: number;
  /** Dauer in Schlägen */
  dur: number;
  play(when: number, durSec: number): void;
}

export interface TransportSource {
  /** Ereignisse im Intervall [from, to) in Schlägen. */
  events(from: number, to: number): ScheduledEvent[];
  /** Gesamtlänge in Schlägen (für Schleife/Ende). */
  length(): number;
}

type BeatFn = (beat: number, when: number) => void;

const LOOKAHEAD = 0.15;
const TICK_MS = 25;

export class Transport {
  bpm = 100;
  beatsPerBar = 4;
  loop = true;
  metronome = false;
  countIn = 0;
  playing = false;
  /** Besitzer der geplanten Töne: werden beim Stoppen sofort beendet (auch die bereits vorausgeplanten). */
  owner?: string;
  private source: TransportSource | null = null;
  private startTime = 0;
  private startBeat = 0;
  private scheduledTo = 0;
  private timer: number | null = null;
  private beatListeners = new Set<BeatFn>();
  private stopListeners = new Set<() => void>();
  private lastBeatInt = -1;

  get secPerBeat() {
    return 60 / this.bpm;
  }

  setSource(s: TransportSource) {
    this.source = s;
  }

  /** aktuelle Position in Schlägen (kann während des Einzählens negativ sein) */
  get position(): number {
    if (!this.playing) return this.startBeat;
    const raw = this.startBeat + (audio.now - this.startTime) / this.secPerBeat;
    if (raw < 0) return raw;
    const len = this.source?.length() ?? 0;
    return this.loop && len > 0 ? raw % len : raw;
  }

  /** absolute (nicht gefaltete) Position → Kontextzeit */
  timeAt(absBeat: number) {
    return this.startTime + (absBeat - this.startBeat) * this.secPerBeat;
  }

  /** Kontextzeit → absolute Schlagposition */
  beatAt(time: number) {
    return this.startBeat + (time - this.startTime) / this.secPerBeat;
  }

  play(fromBeat = 0) {
    if (!this.source) return;
    audio.unlock();
    this.stop(true);
    this.playing = true;
    this.startBeat = fromBeat - this.countIn * this.beatsPerBar;
    this.startTime = audio.now + 0.06;
    this.scheduledTo = this.startBeat;
    this.lastBeatInt = Math.floor(this.startBeat) - 1;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  stop(silent = false) {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const was = this.playing;
    this.playing = false;
    this.startBeat = 0;
    if (was && this.owner) audio.stopOwner(this.owner);
    if (was && !silent) for (const f of this.stopListeners) f();
  }

  setBpm(bpm: number) {
    if (this.playing) {
      // Position erhalten
      const pos = this.beatAt(audio.now);
      this.bpm = bpm;
      this.startBeat = pos;
      this.startTime = audio.now;
      this.scheduledTo = Math.max(this.scheduledTo, pos);
    } else this.bpm = bpm;
  }

  onBeat(fn: BeatFn) {
    this.beatListeners.add(fn);
    return () => { this.beatListeners.delete(fn); };
  }
  onStop(fn: () => void) {
    this.stopListeners.add(fn);
    return () => { this.stopListeners.delete(fn); };
  }

  private tick() {
    if (!this.source || !this.playing) return;
    const horizon = this.beatAt(audio.now + LOOKAHEAD);
    const len = this.source.length();
    while (this.scheduledTo < horizon) {
      const from = this.scheduledTo;
      // in Stücken von höchstens einem Schlag planen, damit Schleifen sauber umbrechen
      const to = Math.min(horizon, Math.floor(from) + 1);
      // Metronom/Einzähler + Schlag-Callback
      for (let b = Math.ceil(from); b < to; b++) {
        if (b > this.lastBeatInt) {
          this.lastBeatInt = b;
          const when = this.timeAt(b);
          const inCount = b < this.startBeat + this.countIn * this.beatsPerBar;
          if (this.metronome || inCount) click(when, ((b % this.beatsPerBar) + this.beatsPerBar) % this.beatsPerBar === 0);
          const fold = b < 0 ? b : this.loop && len > 0 ? b % len : b;
          for (const f of this.beatListeners) f(fold, when);
        }
      }
      if (to > 0 && len > 0) {
        const f0 = Math.max(0, from);
        if (!this.loop && f0 >= len) {
          // Ende erreicht
          const endAt = this.timeAt(len);
          window.setTimeout(() => this.stop(), Math.max(0, (endAt - audio.now) * 1000 + 50));
          this.scheduledTo = Infinity;
          break;
        }
        const cycle = this.loop ? Math.floor(f0 / len) : 0;
        const a = f0 - cycle * len;
        const b = to - cycle * len;
        for (const ev of this.source.events(a, Math.min(b, len))) {
          const abs = ev.beat + cycle * len;
          ev.play(this.timeAt(abs), ev.dur * this.secPerBeat);
        }
      }
      this.scheduledTo = to;
    }
  }
}

/** Metronom-Klick (kurzer, synthetischer Holzblock-Klick – bewusst kein Instrument) */
export function click(when: number, accent: boolean, ctx: BaseAudioContext = audio.init(), dest?: AudioNode) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = accent ? 1760 : 1320;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(accent ? 0.35 : 0.22, when + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  o.connect(g).connect(dest ?? audio.bus('metronom'));
  o.start(when);
  o.stop(when + 0.06);
}

export const transport = new Transport();
transport.owner = 'studio';
