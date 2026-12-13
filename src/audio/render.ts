/**
 * Projekt abspielen (live über den Transport) und als WAV rendern
 * (OfflineAudioContext – identische Stimmen wie live).
 */
import { audio, makeImpulse } from './engine';
import { INSTRUMENTS, prepare, startNote, type InstrumentId } from './instruments';
import { transport, type ScheduledEvent } from './transport';
import { flatten, totalBeats, type Project, type Track } from '../studio/model';

const trackBuses = new Map<string, { gain: GainNode; pan: StereoPannerNode }>();

/** Bus je Spur (Lautstärke/Panorama), live. */
export function trackBus(t: Track) {
  let b = trackBuses.get(t.id);
  const ctx = audio.init();
  if (!b) {
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    gain.connect(pan).connect(audio.bus(`inst-${t.instrument}-studio`, { reverb: INSTRUMENTS[t.instrument].reverb }));
    b = { gain, pan };
    trackBuses.set(t.id, b);
  }
  b.gain.gain.setTargetAtTime(t.volume, ctx.currentTime, 0.02);
  b.pan.pan.setTargetAtTime(t.pan, ctx.currentTime, 0.02);
  return b.gain;
}

export async function prepareProject(p: Project) {
  const ids = new Set<InstrumentId>(p.tracks.map((t) => t.instrument));
  await Promise.all([...ids].map((i) => prepare(i)));
}

/** Transportquelle für ein Projekt (liest immer den aktuellen Stand über getter). */
export function projectSource(get: () => Project, onlySection?: () => string | undefined) {
  let cache: { p: Project; sec?: string; evs: ReturnType<typeof flatten>; len: number } | null = null;
  const data = () => {
    const p = get();
    const sec = onlySection?.();
    if (!cache || cache.p !== p || cache.sec !== sec) {
      const s = sec ? p.sections.find((x) => x.id === sec) : undefined;
      const len = s ? (s.bars * p.meter[0] * 4) / p.meter[1] : totalBeats(p);
      cache = { p, sec, evs: flatten(p, s?.id), len };
    }
    return cache;
  };
  return {
    length: () => data().len,
    events(from: number, to: number): ScheduledEvent[] {
      return data()
        .evs.filter((e) => e.abs >= from && e.abs < to)
        .map((e) => ({
          beat: e.abs,
          dur: e.dur,
          play: (when: number, durSec: number) => {
            startNote(e.track.instrument, e.pitch, { when, dur: durSec, vel: e.vel, art: e.art, dest: trackBus(e.track), patch: e.track.patch, owner: 'studio' });
          },
        }));
    },
  };
}

export function playProject(p: () => Project, from = 0, section?: () => string | undefined) {
  transport.setSource(projectSource(p, section));
  transport.bpm = p().bpm;
  transport.beatsPerBar = (p().meter[0] * 4) / p().meter[1];
  transport.play(from);
}

/** Offline rendern → AudioBuffer */
export async function renderProject(p: Project, sampleRate = 44100): Promise<AudioBuffer> {
  await prepareProject(p);
  const spb = 60 / p.bpm;
  const lenSec = totalBeats(p) * spb + 2.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(lenSec * sampleRate), sampleRate);
  const master = ctx.createGain();
  master.gain.value = audio.getVolume();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -8;
  comp.knee.value = 6;
  comp.ratio.value = 14;
  comp.attack.value = 0.002;
  comp.release.value = 0.18;
  master.connect(comp).connect(ctx.destination);
  const rv = ctx.createConvolver();
  rv.buffer = makeImpulse(ctx, 2.2, 2.6);
  const rvOut = ctx.createGain();
  rvOut.gain.value = 0.32;
  rv.connect(rvOut).connect(master);

  const dests = new Map<string, AudioNode>();
  for (const t of p.tracks) {
    const g = ctx.createGain();
    g.gain.value = t.volume;
    const pn = ctx.createStereoPanner();
    pn.pan.value = t.pan;
    const send = ctx.createGain();
    send.gain.value = INSTRUMENTS[t.instrument].reverb;
    g.connect(pn).connect(master);
    pn.connect(send).connect(rv);
    dests.set(t.id, g);
  }
  for (const e of flatten(p)) {
    startNote(e.track.instrument, e.pitch, { ctx, live: false, when: 0.05 + e.abs * spb, dur: e.dur * spb, vel: e.vel, art: e.art, dest: dests.get(e.track.id), patch: e.track.patch });
  }
  return ctx.startRendering();
}

/** 16-Bit-PCM-WAV kodieren */
export function encodeWav(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels;
  const n = buf.length;
  const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  data.setUint32(4, 36 + n * ch * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, ch, true);
  data.setUint32(24, buf.sampleRate, true);
  data.setUint32(28, buf.sampleRate * ch * 2, true);
  data.setUint16(32, ch * 2, true);
  data.setUint16(34, 16, true);
  w(36, 'data');
  data.setUint32(40, n * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      data.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  return new Blob([data.buffer], { type: 'audio/wav' });
}

/** Teilen (iPad-Teilen-Menü) oder herunterladen */
export async function shareOrDownload(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as any;
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return 'shared';
    } catch (e: any) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

export function safeFilename(name: string) {
  return (name || 'klangwerk').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'klangwerk';
}
