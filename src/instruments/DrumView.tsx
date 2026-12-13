import { useEffect, useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { startNote } from '../audio/instruments';
import { useSurface } from '../ui/touch';
import { Transport } from '../audio/transport';
import { Icon } from '../ui/Icon';

/** Grooves (16 Schritte, GM-Nummern) */
export const PATTERNS: { name: string; bpm: number; steps: Record<number, number[]> }[] = [
  { name: 'Rock', bpm: 100, steps: { 36: [0, 8, 10], 38: [4, 12], 42: [0, 2, 4, 6, 8, 10, 12, 14] } },
  { name: 'Marsch', bpm: 112, steps: { 36: [0, 8], 38: [4, 12, 14], 42: [0, 4, 8, 12] } },
  { name: 'Disco', bpm: 116, steps: { 36: [0, 4, 8, 12], 38: [4, 12], 46: [2, 6, 10, 14], 42: [0, 8] } },
  { name: 'Walzer (3/4)', bpm: 120, steps: { 36: [0], 38: [4, 8], 42: [0, 4, 8] } },
  { name: 'Bossa', bpm: 96, steps: { 36: [0, 6, 8, 14], 37: [0, 6, 10, 12], 42: [0, 2, 4, 6, 8, 10, 12, 14] } },
  { name: 'Funk', bpm: 98, steps: { 36: [0, 3, 10], 38: [4, 12, 7, 15], 42: [0, 2, 4, 6, 8, 10, 12, 14] } },
];

const groove = new Transport();
groove.owner = 'groove';

export default function DrumView({ ctx }: { ctx: PlayCtx }) {
  const [hhOpen, setHhOpen] = useState(false);
  const [pat, setPat] = useState<number | null>(null);
  const [bpm, setBpm] = useState(100);
  const [step, setStep] = useState(-1);
  const kit = useRef<SVGSVGElement>(null);
  const hhRef = useRef(hhOpen);
  hhRef.current = hhOpen;

  useSurface(kit, {
    down(el, e) {
      const d = (el as SVGElement).dataset.d!;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const dist = Math.min(1, Math.hypot(dx, dy));
      // Mitte = kräftig, außen = sanfter
      const vel = Math.max(0.25, 1 - dist * 0.55);
      let n = 38;
      switch (d) {
        case 'kick': n = 36; break;
        case 'snare': n = dist > 0.82 ? 40 : 38; break;
        case 'hat': n = hhRef.current ? 46 : 42; break;
        case 'hatpedal': n = 44; break;
        case 'tom1': n = 48; break;
        case 'tom2': n = 45; break;
        case 'floor': n = 43; break;
        case 'crash': n = 49; break;
        case 'ride': n = dist < 0.28 ? 53 : 51; break;
        case 'splash': n = 55; break;
        case 'cowbell': n = 56; break;
        case 'clap': n = 39; break;
        case 'stick': n = 37; break;
      }
      startNote('schlagzeug', n, { vel, owner: ctx.owner });
      ctx.onPlay(n);
      el.classList.remove('hit');
      void (el as SVGGraphicsElement).getBBox?.();
      el.classList.add('hit');
      return undefined;
    },
  });

  useEffect(() => {
    if (pat === null) {
      groove.stop();
      setStep(-1);
      return;
    }
    const P = PATTERNS[pat];
    const waltz = P.name.startsWith('Walzer');
    const len = waltz ? 12 : 16;
    groove.bpm = bpm;
    groove.beatsPerBar = waltz ? 3 : 4;
    groove.setSource({
      length: () => len / 4,
      events(from, to) {
        const out = [];
        for (let s = Math.ceil(from * 4); s < to * 4; s++) {
          for (const [n, steps] of Object.entries(P.steps))
            if (steps.includes(s % len)) out.push({ beat: s / 4, dur: 0.25, play: (w: number) => startNote('schlagzeug', Number(n), { when: w, vel: s % 4 === 0 ? 0.75 : 0.55, owner: 'groove' }) });
        }
        return out;
      },
    });
    const off = groove.onBeat((b) => setStep(Math.floor(b)));
    groove.play();
    return () => {
      off();
      groove.stop();
    };
  }, [pat, bpm]);

  const cyl = (x: number, y: number, rx: number, ry: number, h: number) => (
    <>
      <path className="shell" d={`M${x - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${rx * 2} 0v-${h}Z`} />
      <path className="shell2" d={`M${x - rx} ${y + h * 0.5}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${h * 0.5}a${rx} ${ry} 0 0 1 -${rx * 2} 0Z`} />
      <ellipse className="hoop" cx={x} cy={y} rx={rx + 4} ry={ry + 3} />
      <ellipse className="drhead" cx={x} cy={y} rx={rx} ry={ry} />
    </>
  );
  const extra = ctx.level !== 'entdecker';
  return (
    <div className="drums">
      <svg ref={kit} className="kit play-surface" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" aria-label="Schlagzeug">
        <line className="stnd" x1="200" y1="140" x2="230" y2="590" /><line className="stnd" x1="810" y1="160" x2="780" y2="590" /><line className="stnd" x1="110" y1="300" x2="110" y2="590" />
        <g className="dr cym" data-hit data-d="crash" role="button" aria-label="Crash-Becken"><ellipse className="cymb" cx="210" cy="140" rx="125" ry="22" /><ellipse className="cymb2" cx="210" cy="136" rx="20" ry="6" /></g>
        <g className="dr cym" data-hit data-d="ride" role="button" aria-label="Ride-Becken (Mitte: Glocke)"><ellipse className="cymb" cx="810" cy="160" rx="140" ry="24" /><ellipse className="cymb2" cx="810" cy="156" rx="32" ry="8" /></g>
        {extra && <g className="dr cym" data-hit data-d="splash" role="button" aria-label="Splash-Becken"><ellipse className="cymb" cx="500" cy="70" rx="70" ry="13" /><ellipse className="cymb2" cx="500" cy="67" rx="12" ry="4" /></g>}
        <g className="dr cym" data-hit data-d="hat" role="button" aria-label="Hi-Hat"><ellipse className="cymb2" cx="110" cy="310" rx="88" ry="14" /><ellipse className="cymb" cx="110" cy={hhOpen ? 290 : 300} rx="88" ry="14" /></g>
        <g className="dr" data-hit data-d="kick" role="button" aria-label="Bassdrum"><circle className="shell" cx="500" cy="430" r="160" /><circle className="hoop" cx="500" cy="430" r="148" /><circle className="drhead" cx="500" cy="430" r="138" /><text x="500" y="420" textAnchor="middle" className="kicklogo">Klangwerk</text><path d="M410 450q22-18 45 0t45 0 45 0 45 0" className="kickwave" /></g>
        <g className="dr" data-hit data-d="tom1" role="button" aria-label="Hänge-Tom hoch">{cyl(390, 240, 72, 22, 70)}</g>
        <g className="dr" data-hit data-d="tom2" role="button" aria-label="Hänge-Tom tief">{cyl(610, 240, 76, 23, 74)}</g>
        <g className="dr" data-hit data-d="snare" role="button" aria-label="Snare (Rand: Randschlag)">{cyl(250, 410, 96, 26, 52)}</g>
        <g className="dr" data-hit data-d="floor" role="button" aria-label="Standtom">{cyl(790, 410, 104, 29, 150)}</g>
        {extra && (
          <>
            <g className="dr" data-hit data-d="hatpedal" role="button" aria-label="Hi-Hat-Pedal"><rect className="pedal" x="60" y="545" width="100" height="40" rx="12" /><text x="110" y="571" textAnchor="middle" className="padtxt">Fuß</text></g>
            <g className="dr" data-hit data-d="cowbell" role="button" aria-label="Kuhglocke"><path className="cowb" d="M650 330 l40 -8 l18 60 l-70 14 z" /></g>
            <g className="dr" data-hit data-d="clap" role="button" aria-label="Klatschen"><rect className="pedal" x="860" y="545" width="110" height="40" rx="12" /><text x="915" y="571" textAnchor="middle" className="padtxt">Klatsch</text></g>
          </>
        )}
      </svg>
      <div className="row drumtools">
        <button className="chip" aria-pressed={hhOpen} onClick={() => setHhOpen(!hhOpen)}>Hi-Hat {hhOpen ? 'offen' : 'zu'}</button>
        <span className="f">Rhythmus:</span>
        {PATTERNS.slice(0, ctx.level === 'entdecker' ? 3 : 6).map((p, i) => (
          <button key={p.name} className="chip sm" aria-pressed={pat === i} onClick={() => { setPat(pat === i ? null : i); setBpm(p.bpm); }}>
            {pat === i ? <Icon name="stop" fill /> : <Icon name="play" fill />}{p.name}
          </button>
        ))}
        {pat !== null && (
          <label className="tempo">Tempo <input type="range" min={60} max={160} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /> <span>{bpm}</span></label>
        )}
        {pat !== null && <span className="beatdots" aria-hidden="true">{[0, 1, 2, 3].slice(0, PATTERNS[pat].name.startsWith('Walzer') ? 3 : 4).map((b) => <i key={b} className={step === b ? 'on' : ''} />)}</span>}
      </div>
    </div>
  );
}
