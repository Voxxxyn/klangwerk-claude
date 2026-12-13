import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Steuerbare Audiozeit statt echtem AudioContext
const clock = vi.hoisted(() => ({ now: 0, stopped: [] as string[], clicks: [] as number[] }));
const fakeCtx = vi.hoisted(() => {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (): any => ({ type: '', frequency: param(), gain: param(), connect: (n: unknown) => n ?? node(), start: (w: number) => clock.clicks.push(w), stop() {} });
  return { createOscillator: node, createGain: node };
});
vi.mock('../../src/audio/engine', () => ({
  audio: {
    get now() { return clock.now; },
    unlock: () => {},
    init: () => fakeCtx,
    bus: () => ({}),
    stopOwner: (o: string) => { clock.stopped.push(o); },
  },
  makeImpulse: () => ({}),
}));

import { Transport, type ScheduledEvent } from '../../src/audio/transport';
import { encodeWav } from '../../src/audio/render';

function fakeBuffer(ch: number[][], sampleRate = 44100) {
  return { numberOfChannels: ch.length, length: ch[0].length, sampleRate, getChannelData: (c: number) => Float32Array.from(ch[c]) } as unknown as AudioBuffer;
}

describe('WAV-Export', () => {
  it('schreibt einen korrekten 16-Bit-PCM-Kopf und verschränkte Kanäle', async () => {
    const blob = encodeWav(fakeBuffer([[0, 1, -1, 0.5], [0, -1, 1, 2]]));
    expect(blob.type).toBe('audio/wav');
    const v = new DataView(await blob.arrayBuffer());
    const str = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(o + i)));
    expect(str(0)).toBe('RIFF');
    expect(str(8)).toBe('WAVE');
    expect(str(36)).toBe('data');
    expect(v.byteLength).toBe(44 + 4 * 2 * 2);
    expect(v.getUint32(4, true)).toBe(v.byteLength - 8);
    expect(v.getUint16(22, true)).toBe(2);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint16(34, true)).toBe(16);
    const s = (i: number) => v.getInt16(44 + i * 2, true);
    expect([s(0), s(1)]).toEqual([0, 0]);
    expect([s(2), s(3)]).toEqual([32767, -32768]);
    expect([s(4), s(5)]).toEqual([-32768, 32767]);
    expect(s(7)).toBe(32767); // Übersteuerung wird begrenzt
  });
});

describe('Transport (Vorausplanung)', () => {
  beforeEach(() => { vi.useFakeTimers(); clock.now = 0; clock.stopped = []; clock.clicks = []; });
  afterEach(() => vi.useRealTimers());

  function source(len: number, beats: number[]) {
    const played: { beat: number; when: number }[] = [];
    return {
      played,
      src: {
        length: () => len,
        events: (a: number, b: number): ScheduledEvent[] =>
          beats.filter((x) => x >= a && x < b).map((x) => ({ beat: x, dur: 0.5, play: (when: number) => played.push({ beat: x, when }) }) as ScheduledEvent),
      },
    };
  }
  const advance = (sec: number) => {
    for (let t = 0; t < sec; t += 0.025) { clock.now += 0.025; vi.advanceTimersByTime(25); }
  };

  it('plant jeden Ton genau einmal zum richtigen Zeitpunkt, auch über Schleifengrenzen', () => {
    const t = new Transport();
    t.bpm = 120; // 0,5 s pro Schlag
    const { src, played } = source(4, [0, 1, 2, 3]);
    t.setSource(src);
    t.play();
    advance(4.1); // etwas mehr als zwei Durchläufe
    t.stop();
    const firstTen = played.slice(0, 9);
    expect(firstTen.map((p) => p.beat)).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0]);
    firstTen.forEach((p, i) => expect(p.when).toBeCloseTo(0.06 + i * 0.5, 6));
  });

  it('meldet Schläge und beendet beim Stoppen die Töne des Besitzers', () => {
    const t = new Transport();
    t.owner = 'test';
    t.bpm = 60;
    const { src } = source(4, [0]);
    t.setSource(src);
    const beats: number[] = [];
    const off = t.onBeat((b) => beats.push(b));
    let stopped = 0;
    t.onStop(() => stopped++);
    t.play();
    advance(2.05);
    expect(beats.slice(0, 2)).toEqual([0, 1]);
    t.stop();
    expect(clock.stopped).toEqual(['test']);
    expect(stopped).toBe(1);
    off();
    expect(t.playing).toBe(false);
  });

  it('hält beim Tempowechsel die Position', () => {
    const t = new Transport();
    t.bpm = 60;
    t.loop = false;
    const { src } = source(100, []);
    t.setSource(src);
    t.play();
    advance(2.06);
    const before = t.position;
    t.setBpm(120);
    expect(t.position).toBeCloseTo(before, 6);
    advance(1);
    expect(t.position).toBeCloseTo(before + 2, 1);
    t.stop();
  });

  it('zählt mit countIn vor (negative Position) und stoppt ohne Schleife am Ende', () => {
    const t = new Transport();
    t.bpm = 120;
    t.countIn = 1;
    t.loop = false;
    const { src, played } = source(2, [0, 1]);
    t.setSource(src);
    let ended = false;
    t.onStop(() => { ended = true; });
    t.play();
    advance(0.2);
    expect(t.position).toBeLessThan(0);
    advance(3.5);
    expect(played.map((p) => p.beat)).toEqual([0, 1]);
    expect(played[0].when).toBeCloseTo(0.06 + 4 * 0.5, 6);
    expect(ended).toBe(true);
    // vier Einzählklicks im Abstand eines Schlags, danach kein Metronom
    expect(clock.clicks).toHaveLength(4);
    clock.clicks.forEach((w, i) => expect(w).toBeCloseTo(0.06 + i * 0.5, 6));
  });
});
