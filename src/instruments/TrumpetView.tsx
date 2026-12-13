import { useEffect, useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { startNote } from '../audio/instruments';
import type { Voice } from '../audio/engine';
import { useSurface } from '../ui/touch';
import { colorOf, helmholtz, shapeOf } from '../music/theory';
import { Staff } from '../ui/Staff';

/** Naturtöne der B-Trompete (notiert): c' g' c'' e'' g'' c''' */
export const PARTIALS = [60, 67, 72, 76, 79, 84];
/** Ventil → Erniedrigung in Halbtönen */
export const VALVE_SEMIS = [2, 1, 3];
export function valveLowering(v: boolean[]) {
  return v.reduce((s, on, i) => s + (on ? VALVE_SEMIS[i] : 0), 0);
}
/** Notiert → klingend: B-Trompete klingt einen Ganzton tiefer */
export const writtenToSounding = (m: number) => m - 2;

/** Einfache Griffe für die C-Dur-Tonleiter (notiert) */
const SIMPLE: { written: number; valves: [boolean, boolean, boolean]; partial: number }[] = [
  { written: 60, valves: [false, false, false], partial: 0 },
  { written: 62, valves: [true, false, true], partial: 1 },
  { written: 64, valves: [true, true, false], partial: 1 },
  { written: 65, valves: [true, false, false], partial: 1 },
  { written: 67, valves: [false, false, false], partial: 1 },
  { written: 69, valves: [true, true, false], partial: 2 },
  { written: 71, valves: [false, true, false], partial: 2 },
  { written: 72, valves: [false, false, false], partial: 2 },
];

export default function TrumpetView({ ctx }: { ctx: PlayCtx }) {
  const [mode, setMode] = useState<'einfach' | 'echt'>(ctx.level === 'entdecker' ? 'einfach' : 'echt');
  const [valves, setValves] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const valvesRef = useRef(valves);
  valvesRef.current = valves;
  const [partial, setPartial] = useState(1);
  const partialRef = useRef(partial);
  partialRef.current = partial;
  const [blowing, setBlowing] = useState(false);
  const voice = useRef<Voice | null>(null);
  const curMidi = useRef<number | null>(null);
  const [written, setWritten] = useState<number | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const writtenNow = () => PARTIALS[partialRef.current] - valveLowering(valvesRef.current);
  const sound = (strength = 0.75) => {
    const w = writtenNow();
    const m = writtenToSounding(w);
    if (curMidi.current === m && voice.current) return;
    voice.current?.release();
    voice.current = startNote('trompete', m, { vel: strength, owner: ctx.owner });
    curMidi.current = m;
    setWritten(w);
    ctx.onPlay(m);
  };
  const stop = () => {
    voice.current?.release();
    voice.current = null;
    curMidi.current = null;
    setBlowing(false);
  };
  useEffect(() => () => voice.current?.release(), []);

  // Ventile (mehrere Finger)
  const vref = useRef<HTMLDivElement>(null);
  useSurface(vref, {
    down(el) {
      const i = Number((el as HTMLElement).dataset.v);
      const nv = [...valvesRef.current] as [boolean, boolean, boolean];
      nv[i] = true;
      valvesRef.current = nv;
      setValves(nv);
      if (voice.current) sound();
      return i;
    },
    up(i) {
      const nv = [...valvesRef.current] as [boolean, boolean, boolean];
      nv[i] = false;
      valvesRef.current = nv;
      setValves(nv);
      if (voice.current) sound();
    },
  });

  // Mundstück / Blasfeld: senkrechte Position = Lippenspannung (Naturton)
  const bref = useRef<HTMLDivElement>(null);
  const partialFromY = (el: Element, y: number) => {
    const r = el.getBoundingClientRect();
    const f = 1 - (y - r.top) / r.height;
    const max = ctx.level === 'komponist' ? 5 : 4;
    return Math.min(max, Math.max(0, Math.floor(f * (max + 1))));
  };
  useSurface(bref, {
    down(el, e) {
      const pa = partialFromY(el, e.clientY);
      partialRef.current = pa;
      setPartial(pa);
      setBlowing(true);
      sound(0.8);
      return 1;
    },
    move(_h, el, e) {
      const pa = partialFromY(el, e.clientY);
      if (pa !== partialRef.current) {
        partialRef.current = pa;
        setPartial(pa);
        sound(0.8);
      }
    },
    up() {
      stop();
    },
  });

  // Einfacher Modus: Farbknöpfe
  const sref = useRef<HTMLDivElement>(null);
  useSurface(sref, {
    down(el) {
      const s = SIMPLE[Number((el as HTMLElement).dataset.i)];
      valvesRef.current = s.valves;
      partialRef.current = s.partial;
      setValves(s.valves);
      setPartial(s.partial);
      setBlowing(true);
      sound(0.8);
      return 1;
    },
    up() {
      stop();
      valvesRef.current = [false, false, false];
      setValves([false, false, false]);
    },
  });

  const lowering = valveLowering(valves);
  return (
    <div className="trumpet">
      <div className="row">
        <div className="seg" role="group" aria-label="Spielweise">
          <button aria-pressed={mode === 'einfach'} onClick={() => setMode('einfach')}>Einfach</button>
          <button aria-pressed={mode === 'echt'} onClick={() => setMode('echt')}>Wie echt</button>
        </div>
        <button className="chip sm" aria-pressed={showInfo} onClick={() => setShowInfo(!showInfo)}>So funktioniert's</button>
        {written !== null && ctx.aids.names && (
          <span className="f readout">
            gegriffen: {helmholtz(written)}{ctx.level === 'komponist' && <> · klingt: {helmholtz(writtenToSounding(written))}</>}
          </span>
        )}
      </div>
      <div className="tbody">
        <svg className="trumpet-art" viewBox="0 0 600 220" aria-hidden="true">
          <path d="M40 104 H330 M330 104 C420 104 470 70 580 30 L580 178 C470 138 420 104 330 104" className="brassline" />
          <path d="M330 92 C 430 92 480 50 580 22 V 186 C 480 158 430 116 330 116 Z" className="bell" />
          <rect x="20" y="96" width="30" height="16" rx="6" className="mouthpiece" />
          <path d="M140 140 h200 a24 24 0 0 1 0 48 h-200 a24 24 0 0 1 0 -48" className="tubeloop" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${190 + i * 56} 0)`}>
              <rect x="-16" y="60" width="32" height="120" rx="8" className="casing" />
              <rect x="-10" y={valves[i] ? 52 : 30} width="20" height="40" rx="5" className="piston" />
              <circle cx="0" cy={valves[i] ? 50 : 28} r="15" className="cap" />
            </g>
          ))}
          {blowing && <g className="air"><circle cx="560" cy="104" r="8" /><circle cx="590" cy="80" r="5" /><circle cx="595" cy="128" r="6" /></g>}
        </svg>
        {mode === 'einfach' ? (
          <div ref={sref} className="simplebtns play-surface" role="group" aria-label="Töne">
            {SIMPLE.map((s, i) => (
              <button key={i} data-hit data-i={i} className="sbtn" style={{ ['--c' as any]: colorOf(s.written) }}>
                <span className="nd" data-shape={shapeOf(s.written)} style={{ ['--c' as any]: '#fffaf0', ['--s' as any]: '22px' }} />
                {ctx.aids.names && <b>{helmholtz(s.written)}</b>}
                <small>{s.valves.map((v, j) => (v ? j + 1 : '')).join('') || '0'}</small>
              </button>
            ))}
          </div>
        ) : (
          <div className="tcontrols">
            <div ref={bref} className="blowpad play-surface" data-hit aria-label="Mundstück: gedrückt halten zum Blasen, höher = stärkere Lippenspannung">
              {PARTIALS.slice(0, ctx.level === 'komponist' ? 6 : 5).map((pp, i) => (
                <span key={i} className={`partial ${partial === i && blowing ? 'on' : ''}`} style={{ bottom: `${(i / (ctx.level === 'komponist' ? 6 : 5)) * 100}%`, height: `${100 / (ctx.level === 'komponist' ? 6 : 5)}%` }}>
                  {ctx.aids.names ? helmholtz(pp - lowering) : ''}
                </span>
              ))}
              <b>blasen</b>
            </div>
            <div ref={vref} className="valvepads play-surface" role="group" aria-label="Ventile">
              {[0, 1, 2].map((i) => (
                <div key={i} data-hit data-v={i} className={`vpad ${valves[i] ? 'on' : ''}`} role="button" aria-pressed={valves[i]} aria-label={`Ventil ${i + 1}`}>{i + 1}</div>
              ))}
            </div>
          </div>
        )}
      </div>
      {showInfo && (
        <div className="panel info">
          <p><b>Ohne Ventile</b> spielt die Trompete nur die Naturtöne – welcher davon klingt, entscheidet die Lippenspannung: locker = tief, fest = hoch.</p>
          <p><b>Die Ventile</b> schalten zusätzliche Rohrstücke dazu. Längeres Rohr = tieferer Ton: Ventil 2 = einen Halbton, Ventil 1 = einen Ganzton, Ventil 3 = anderthalb Töne tiefer. Gemeinsam addieren sie sich (1+2 = anderthalb, 1+2+3 = drei Töne).</p>
          {ctx.level !== 'entdecker' && <p><b>Transposition:</b> Die Trompete in B klingt einen Ganzton tiefer als notiert. Greifst du c'', hörst du b'.</p>}
          {written !== null && ctx.level === 'komponist' && <Staff notes={[{ midi: written, beats: 2 }]} colors={ctx.aids.colors} names height={130} width={200} />}
        </div>
      )}
    </div>
  );
}
