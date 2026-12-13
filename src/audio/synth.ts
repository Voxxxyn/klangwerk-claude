/**
 * Synthesizer (bewusst synthetisch – das einzige Instrument ohne Aufnahmen).
 * Zwei Oszillatoren, Rauschen, Filter mit eigener Hüllkurve, Lautstärke-Hüllkurve,
 * LFO, Effekte (Verzerrung, Echo, Hall über Bus).
 */
import { audio, type Voice } from './engine';
import { hz } from '../music/theory';

export type Wave = 'sine' | 'triangle' | 'sawtooth' | 'square';
export interface SynthPatch {
  name: string;
  osc1: Wave;
  osc2: Wave;
  mix: number; // 0 = nur osc1, 1 = nur osc2
  detune: number; // Cent osc2
  octave2: number; // Oktavversatz osc2
  noise: number;
  cutoff: number; // Hz
  resonance: number; // Q
  filterEnv: number; // Oktaven
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  lfoRate: number;
  lfoDepth: number; // Cent (Vibrato)
  drive: number; // 0..1
  glide: number;
}

export const DEFAULT_PATCH: SynthPatch = {
  name: 'Sonnenstrahl', osc1: 'sawtooth', osc2: 'square', mix: 0.35, detune: 7, octave2: 0, noise: 0,
  cutoff: 2400, resonance: 4, filterEnv: 2, attack: 0.01, decay: 0.3, sustain: 0.6, release: 0.35,
  lfoRate: 5, lfoDepth: 0, drive: 0, glide: 0,
};

export const PRESETS: SynthPatch[] = [
  DEFAULT_PATCH,
  { ...DEFAULT_PATCH, name: 'Weltraum', osc1: 'sine', osc2: 'triangle', mix: 0.5, detune: 12, octave2: 1, cutoff: 5000, resonance: 1, filterEnv: 0.5, attack: 0.6, decay: 1, sustain: 0.8, release: 1.6, lfoRate: 4.5, lfoDepth: 18 },
  { ...DEFAULT_PATCH, name: 'Blubberbass', osc1: 'sawtooth', osc2: 'square', mix: 0.5, detune: 3, octave2: -1, cutoff: 380, resonance: 12, filterEnv: 3.5, attack: 0.005, decay: 0.22, sustain: 0.3, release: 0.15 },
  { ...DEFAULT_PATCH, name: 'Orgelpfeife', osc1: 'sine', osc2: 'sine', mix: 0.45, detune: 0, octave2: 1, cutoff: 8000, resonance: 0.5, filterEnv: 0, attack: 0.02, decay: 0.1, sustain: 1, release: 0.12, lfoRate: 6, lfoDepth: 6 },
  { ...DEFAULT_PATCH, name: 'Roboter', osc1: 'square', osc2: 'square', mix: 0.5, detune: 25, octave2: 0, cutoff: 1400, resonance: 8, filterEnv: 1, attack: 0.005, decay: 0.15, sustain: 0.7, release: 0.1, drive: 0.5 },
  { ...DEFAULT_PATCH, name: 'Glöckchen', osc1: 'sine', osc2: 'triangle', mix: 0.3, detune: 0, octave2: 2, cutoff: 9000, resonance: 0.5, filterEnv: 0, attack: 0.002, decay: 0.9, sustain: 0, release: 0.8 },
  { ...DEFAULT_PATCH, name: 'Wind', osc1: 'sine', osc2: 'sine', mix: 0, detune: 0, noise: 0.9, cutoff: 900, resonance: 9, filterEnv: 1.5, attack: 0.4, decay: 0.8, sustain: 0.5, release: 1.2 },
];

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext) {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

const curves = new Map<number, Float32Array>();
function driveCurve(amount: number) {
  const k = Math.round(amount * 20) / 20;
  let c = curves.get(k);
  if (!c) {
    c = new Float32Array(1024);
    const g = 1 + k * 25;
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      c[i] = Math.tanh(x * g) / Math.tanh(g);
    }
    curves.set(k, c);
  }
  return c;
}

export function synthVoice(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, when: number, p: SynthPatch): Voice {
  const f = hz(midi);
  const o1 = ctx.createOscillator();
  o1.type = p.osc1;
  o1.frequency.value = f;
  const o2 = ctx.createOscillator();
  o2.type = p.osc2;
  o2.frequency.value = f * Math.pow(2, p.octave2);
  o2.detune.value = p.detune;
  const g1 = ctx.createGain();
  g1.gain.value = (1 - p.mix) * 0.5;
  const g2 = ctx.createGain();
  g2.gain.value = p.mix * 0.5;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.Q.value = p.resonance;
  const env = ctx.createGain();
  o1.connect(g1).connect(filt);
  o2.connect(g2).connect(filt);
  let nsrc: AudioBufferSourceNode | null = null;
  if (p.noise > 0) {
    nsrc = ctx.createBufferSource();
    nsrc.buffer = noise(ctx);
    nsrc.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = p.noise * 0.5;
    nsrc.connect(ng).connect(filt);
  }
  let chain: AudioNode = filt;
  if (p.drive > 0) {
    const ws = ctx.createWaveShaper();
    ws.curve = driveCurve(p.drive) as any;
    ws.oversample = '2x';
    filt.connect(ws);
    chain = ws;
  }
  chain.connect(env).connect(dest);

  let lfo: OscillatorNode | null = null;
  if (p.lfoDepth > 0) {
    lfo = ctx.createOscillator();
    lfo.frequency.value = p.lfoRate;
    const lg = ctx.createGain();
    lg.gain.value = p.lfoDepth;
    lfo.connect(lg);
    lg.connect(o1.detune);
    lg.connect(o2.detune);
    lfo.start(when);
  }

  const peak = 0.55 * (0.35 + 0.65 * vel);
  const sus = peak * p.sustain;
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(peak, when + Math.max(0.003, p.attack));
  env.gain.setTargetAtTime(sus, when + p.attack, Math.max(0.01, p.decay / 3));
  const base = Math.min(p.cutoff, ctx.sampleRate / 2 - 100);
  const top = Math.min(base * Math.pow(2, p.filterEnv * (0.5 + vel * 0.5)), ctx.sampleRate / 2 - 100);
  filt.frequency.setValueAtTime(base, when);
  filt.frequency.linearRampToValueAtTime(top, when + Math.max(0.003, p.attack));
  filt.frequency.setTargetAtTime(base, when + p.attack, Math.max(0.01, p.decay / 2));
  o1.start(when);
  o2.start(when);
  nsrc?.start(when);

  const stopAll = (t: number) => {
    for (const n of [o1, o2, nsrc, lfo]) {
      try {
        n?.stop(t);
      } catch {
        /* */
      }
    }
  };
  const live = ctx === audio.ctx;
  const v: Voice = {
    id: audio.newId(),
    ended: false,
    startedAt: when,
    release(at?: number) {
      if (v.ended) return;
      v.ended = true;
      const t = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      env.gain.setTargetAtTime(0, t, Math.max(0.01, p.release / 3));
      stopAll(t + p.release * 2 + 0.05);
      if (live) setTimeout(() => audio.unregister(v), (t - ctx.currentTime + p.release * 2 + 0.1) * 1000);
    },
    kill() {
      v.ended = true;
      const t = ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      env.gain.linearRampToValueAtTime(0, t + 0.015);
      stopAll(t + 0.03);
      audio.unregister(v);
    },
    setPitch(semis: number, at?: number) {
      const t = at ?? ctx.currentTime;
      o1.detune.setTargetAtTime(semis * 100, t, 0.01 + p.glide);
      o2.detune.setTargetAtTime(p.detune + semis * 100, t, 0.01 + p.glide);
    },
    setLevel(l: number, at?: number) {
      const t = at ?? ctx.currentTime;
      filt.frequency.setTargetAtTime(Math.min(base * Math.pow(2, l * 4), 18000), t, 0.03);
    },
  };
  o1.onended = () => {
    v.ended = true;
    if (live) audio.unregister(v);
  };
  return v;
}
