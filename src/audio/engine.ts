/**
 * Zentrale Audio-Engine.
 *
 * Signalfluss:  Stimmen → Kanal-Busse → (Hall-Send) → Master-Gain → Limiter → Ausgang
 *
 * - Ein einziger AudioContext für die ganze App (iPadOS erlaubt nur wenige).
 * - Entsperren beim ersten Fingertipp (iPadOS verlangt eine Nutzergeste),
 *   navigator.audioSession.type = 'playback', damit der Stummschalter nicht stört.
 * - Bei Tab-Wechsel, Sperrbildschirm oder Unterbrechung (Anruf) werden alle
 *   Stimmen weich beendet („keine hängenden Töne“) und der Kontext danach
 *   wieder aufgenommen.
 */

export interface Voice {
  id: number;
  /** Weiches Ende zum Zeitpunkt `when` (AudioContext-Zeit), Standard: sofort. */
  release(when?: number): void;
  /** Hartes, aber knackfreies Ende (Panik). */
  kill(): void;
  ended: boolean;
  startedAt: number;
  owner?: string;
  /** Echtzeit-Modulation (z. B. Bogendruck, Blasstärke). */
  setLevel?(v: number, when?: number): void;
  setPitch?(semis: number, when?: number): void;
}

type Listener = () => void;

const MAX_VOICES = 64;

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  limiter!: DynamicsCompressorNode;
  reverb!: ConvolverNode;
  reverbIn!: GainNode;
  /** Kanal-Busse nach Name (z. B. "main", "studio-1", "orchester-floete"). */
  private buses = new Map<string, GainNode>();
  private voices = new Set<Voice>();
  private nextId = 1;
  private listeners = new Set<Listener>();
  private volume = 0.85;
  unlocked = false;

  /** Kontext erzeugen (noch ohne Ton); idempotent. */
  init(): AudioContext {
    if (this.ctx) return this.ctx;
    const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.limiter = ctx.createDynamicsCompressor();
    // Weicher Brickwall-ähnlicher Limiter gegen Übersteuerung bei vielen Stimmen
    this.limiter.threshold.value = -8;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 14;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.18;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.limiter).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = makeImpulse(ctx, 2.2, 2.6);
    this.reverbIn = ctx.createGain();
    this.reverbIn.gain.value = 1;
    const rvOut = ctx.createGain();
    rvOut.gain.value = 0.32;
    this.reverbIn.connect(this.reverb).connect(rvOut).connect(this.master);

    ctx.addEventListener('statechange', () => this.emit());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.panic();
      else this.resume();
    });
    window.addEventListener('pagehide', () => this.panic());
    window.addEventListener('blur', () => this.releaseAll());
    return ctx;
  }

  /** Muss aus einer Nutzergeste (pointerdown/touchend/click) aufgerufen werden. */
  unlock() {
    const ctx = this.init();
    try {
      const nav = navigator as any;
      if (nav.audioSession) nav.audioSession.type = 'playback';
    } catch {
      /* nicht unterstützt */
    }
    if (ctx.state !== 'running') void ctx.resume();
    if (!this.unlocked) {
      // stiller Puffer: älteres iOS-Safari schaltet erst damit wirklich frei
      const b = ctx.createBuffer(1, 1, ctx.sampleRate);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start();
      this.unlocked = true;
      this.emit();
    }
  }

  resume() {
    if (this.ctx && this.ctx.state !== 'running' && this.unlocked) void this.ctx.resume();
  }

  get state(): AudioContextState | 'none' | 'interrupted' {
    return (this.ctx?.state as any) ?? 'none';
  }

  get now() {
    return this.init().currentTime;
  }

  /** Bus anlegen/holen. Busse laufen in den Master; optionaler Hall-Send. */
  bus(name: string, opts: { reverb?: number } = {}): GainNode {
    const ctx = this.init();
    let b = this.buses.get(name);
    if (!b) {
      b = ctx.createGain();
      b.connect(this.master);
      if (opts.reverb) {
        const send = ctx.createGain();
        send.gain.value = opts.reverb;
        b.connect(send).connect(this.reverbIn);
        (b as any)._send = send;
      }
      this.buses.set(name, b);
    }
    return b;
  }

  setBusGain(name: string, g: number) {
    const b = this.bus(name);
    b.gain.setTargetAtTime(g, this.now, 0.02);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }
  getVolume() {
    return this.volume;
  }

  /* ---------- Stimmenverwaltung ---------- */
  newId() {
    return this.nextId++;
  }

  register(v: Voice) {
    this.voices.add(v);
    if (this.voices.size > MAX_VOICES) {
      // älteste Stimme stehlen (weich)
      let oldest: Voice | null = null;
      for (const x of this.voices) if (!oldest || x.startedAt < oldest.startedAt) oldest = x;
      oldest?.kill();
    }
  }

  unregister(v: Voice) {
    this.voices.delete(v);
  }

  get activeVoices() {
    return this.voices.size;
  }

  /** Alle Töne eines Besitzers (z. B. Instrumentenansicht) beenden. */
  releaseOwner(owner: string) {
    for (const v of [...this.voices]) if (v.owner === owner) v.release();
  }

  /** Alle Töne eines Besitzers sofort (knackfrei) beenden – auch vorgeplante Töne mit fester Dauer. */
  stopOwner(owner: string) {
    for (const v of [...this.voices]) if (v.owner === owner) v.kill();
  }

  releaseAll() {
    for (const v of [...this.voices]) v.release();
  }

  /** Not-Aus: alles sofort (aber mit 15-ms-Rampe) stumm. */
  panic() {
    for (const v of [...this.voices]) v.kill();
    this.voices.clear();
    this.emit();
  }

  on(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    for (const l of this.listeners) l();
  }
}

/** Erzeugt eine synthetische Hall-Impulsantwort (Stereo, exponentiell abklingendes Rauschen). */
export function makeImpulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // frühe Reflexionen etwas dichter, dann Abklingen; leichte Höhendämpfung über Glättung
      d[i] = rnd() * Math.pow(1 - t, decay) * (i < 400 ? i / 400 : 1);
    }
    for (let i = 1; i < len; i++) d[i] = d[i] * 0.6 + d[i - 1] * 0.4;
  }
  return buf;
}

export const audio = new AudioEngine();

/** Einmalig global: jede erste Berührung entsperrt Audio. */
export function installUnlock() {
  const h = () => audio.unlock();
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, h, { capture: true, passive: true });
}
