import { useEffect, useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { Keyboard } from './Keyboard';
import { PRESETS, type SynthPatch, type Wave } from '../audio/synth';
import { startNote } from '../audio/instruments';
import { audio, type Voice } from '../audio/engine';
import { useSurface } from '../ui/touch';
import { scaleNotes, helmholtz } from '../music/theory';

/** Effekte am Synthesizer-Bus: Echo (Delay mit Rückkopplung) und Hall-Anteil */
function useFx(echo: number, space: number) {
  useEffect(() => {
    const ctx = audio.init();
    const bus = audio.bus('inst-synthesizer', { reverb: 0.15 });
    const send = (bus as any)._send as GainNode | undefined;
    if (send) send.gain.setTargetAtTime(space, ctx.currentTime, 0.05);
    const d = ctx.createDelay(1.5);
    d.delayTime.value = 0.32;
    const fb = ctx.createGain();
    fb.gain.value = echo * 0.6;
    const wet = ctx.createGain();
    wet.gain.value = echo * 0.5;
    bus.connect(d);
    d.connect(fb).connect(d);
    d.connect(wet).connect(audio.master);
    return () => {
      try {
        bus.disconnect(d);
      } catch {
        /* */
      }
      wet.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      setTimeout(() => wet.disconnect(), 1500);
    };
  }, [echo, space]);
}

const WAVES: [Wave, string][] = [['sine', 'Sinus'], ['triangle', 'Dreieck'], ['sawtooth', 'Sägezahn'], ['square', 'Rechteck']];

function Knob({ label, value, min, max, step, onChange, unit = '' }: { label: string; value: number; min: number; max: number; step: number; onChange(v: number): void; unit?: string }) {
  return (
    <label className="knob">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{Number.isInteger(step) ? value : value.toLocaleString('de-DE', { maximumFractionDigits: 2 })}{unit}</output>
    </label>
  );
}

export default function SynthView({ ctx }: { ctx: PlayCtx }) {
  const [patch, setPatch] = useState<SynthPatch>(PRESETS[0]);
  const [mode, setMode] = useState<'einfach' | 'profi'>(ctx.level === 'komponist' ? 'profi' : 'einfach');
  const [echo, setEcho] = useState(0.2);
  const [space, setSpace] = useState(0.15);
  const [oct, setOct] = useState(0);
  useFx(echo, space);
  const voices = useRef(new Map<number, Voice>());
  const pad = useRef<HTMLDivElement>(null);
  const [dot, setDot] = useState<Record<number, { x: number; y: number }>>({});
  const set = <K extends keyof SynthPatch>(k: K, v: SynthPatch[K]) => setPatch((p) => ({ ...p, [k]: v, name: 'Eigener Klang' }));

  // XY-Klangfeld: x = Tonhöhe (pentatonisch, rastend), y = Filterhelligkeit
  const scale = scaleNotes(48 + oct, 'pentatonik', 3);
  const fromXY = (el: Element, e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const x = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
    return { x, y, midi: scale[Math.floor(x * scale.length)] };
  };
  useSurface(pad, {
    down(el, e) {
      const { x, y, midi } = fromXY(el, e);
      const v = startNote('synthesizer', midi, { patch, vel: 0.8, owner: ctx.owner });
      v?.setLevel?.(y);
      if (v) voices.current.set(e.pointerId, v);
      setDot((d) => ({ ...d, [e.pointerId]: { x, y } }));
      ctx.onPlay(midi);
      return { id: e.pointerId, base: midi };
    },
    move(h, el, e) {
      const { x, y, midi } = fromXY(el, e);
      const v = voices.current.get(h.id);
      v?.setPitch?.(midi - h.base);
      v?.setLevel?.(y);
      setDot((d) => ({ ...d, [h.id]: { x, y } }));
    },
    up(h) {
      voices.current.get(h.id)?.release();
      voices.current.delete(h.id);
      setDot((d) => {
        const n = { ...d };
        delete n[h.id];
        return n;
      });
    },
  });

  const kVoices = useRef(new Map<number, Voice>());
  const from = (ctx.level === 'entdecker' ? 60 : 48) + oct;
  const to = from + (ctx.level === 'entdecker' ? 12 : 24);

  return (
    <div className="synth">
      <div className="synth-top">
        <div className="presets" role="group" aria-label="Klangfarben">
          {PRESETS.map((p) => (
            <button key={p.name} className="preset" aria-pressed={patch.name === p.name} onClick={() => setPatch(p)}>
              {p.name}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Ansicht">
          <button aria-pressed={mode === 'einfach'} onClick={() => setMode('einfach')}>Einfach</button>
          <button aria-pressed={mode === 'profi'} onClick={() => setMode('profi')}>Profi</button>
        </div>
      </div>
      <div className="synth-main">
        <div ref={pad} className="xypad play-surface" data-hit role="application" aria-label="Klangfeld: links tief, rechts hoch, oben hell">
          {scale.map((m, i) => (
            <span key={m} className="xycol" style={{ left: `${(i / scale.length) * 100}%`, width: `${100 / scale.length}%` }}>
              {ctx.aids.names && <em>{helmholtz(m)}</em>}
            </span>
          ))}
          {Object.entries(dot).map(([k, d]) => <i key={k} className="xydot" style={{ left: `${d.x * 100}%`, top: `${(1 - d.y) * 100}%` }} />)}
          <span className="xylabel">hell ↑ · hoch →</span>
        </div>
        <div className="synth-panel">
          <div className="row">
            <button className="chip sm" onClick={() => setOct((o) => Math.max(-24, o - 12))}>Oktave −</button>
            <button className="chip sm" onClick={() => setOct((o) => Math.min(24, o + 12))}>Oktave +</button>
          </div>
          <Knob label="Echo" value={echo} min={0} max={0.9} step={0.05} onChange={setEcho} />
          <Knob label="Hall" value={space} min={0} max={0.8} step={0.05} onChange={setSpace} />
          <Knob label="Helligkeit (Filter)" value={patch.cutoff} min={120} max={12000} step={10} onChange={(v) => set('cutoff', v)} unit=" Hz" />
          {mode === 'profi' && (
            <>
              <div className="wavepick">
                <span>Oszillator 1</span>
                <div className="seg">{WAVES.map(([w, n]) => <button key={w} aria-pressed={patch.osc1 === w} onClick={() => set('osc1', w)}>{n}</button>)}</div>
                <span>Oszillator 2</span>
                <div className="seg">{WAVES.map(([w, n]) => <button key={w} aria-pressed={patch.osc2 === w} onClick={() => set('osc2', w)}>{n}</button>)}</div>
              </div>
              <Knob label="Mischung 1↔2" value={patch.mix} min={0} max={1} step={0.05} onChange={(v) => set('mix', v)} />
              <Knob label="Verstimmung" value={patch.detune} min={0} max={50} step={1} onChange={(v) => set('detune', v)} unit=" ct" />
              <Knob label="Oktave Osz. 2" value={patch.octave2} min={-1} max={2} step={1} onChange={(v) => set('octave2', v)} />
              <Knob label="Rauschen" value={patch.noise} min={0} max={1} step={0.05} onChange={(v) => set('noise', v)} />
              <Knob label="Resonanz" value={patch.resonance} min={0.1} max={20} step={0.1} onChange={(v) => set('resonance', v)} />
              <Knob label="Filter-Hüllkurve" value={patch.filterEnv} min={0} max={5} step={0.1} onChange={(v) => set('filterEnv', v)} unit=" Okt." />
              <Knob label="Attack (Einschwingen)" value={patch.attack} min={0.002} max={2} step={0.002} onChange={(v) => set('attack', v)} unit=" s" />
              <Knob label="Decay (Abfallen)" value={patch.decay} min={0.02} max={2} step={0.01} onChange={(v) => set('decay', v)} unit=" s" />
              <Knob label="Sustain (Halten)" value={patch.sustain} min={0} max={1} step={0.05} onChange={(v) => set('sustain', v)} />
              <Knob label="Release (Ausklingen)" value={patch.release} min={0.02} max={3} step={0.01} onChange={(v) => set('release', v)} unit=" s" />
              <Knob label="Vibrato-Tiefe" value={patch.lfoDepth} min={0} max={60} step={1} onChange={(v) => set('lfoDepth', v)} unit=" ct" />
              <Knob label="Vibrato-Tempo" value={patch.lfoRate} min={0.5} max={12} step={0.1} onChange={(v) => set('lfoRate', v)} unit=" Hz" />
              <Knob label="Verzerrung" value={patch.drive} min={0} max={1} step={0.05} onChange={(v) => set('drive', v)} />
            </>
          )}
        </div>
      </div>
      <div className="kwrap synth-keys">
        <Keyboard
          from={from} to={to} colors={ctx.aids.colors} names={ctx.aids.names} naming={ctx.naming}
          onDown={(m, vel) => {
            kVoices.current.get(m)?.release();
            const v = startNote('synthesizer', m, { patch, vel, owner: ctx.owner });
            if (v) kVoices.current.set(m, v);
            ctx.onPlay(m);
          }}
          onUp={(m) => {
            kVoices.current.get(m)?.release();
            kVoices.current.delete(m);
          }}
          label="Synthesizer-Tasten"
        />
      </div>
    </div>
  );
}
