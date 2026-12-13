import { useEffect, useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { startNote, type InstrumentId } from '../audio/instruments';
import type { Voice } from '../audio/engine';
import { useSurface } from '../ui/touch';
import { colorOf, helmholtz, shapeOf } from '../music/theory';

const SCALE = [0, 2, 4, 5, 7, 9, 11]; // c d e f g a h

interface WindCfg {
  inst: InstrumentId;
  /** tiefster notierter Grundton */
  base: number;
  /** notiert → klingend */
  offset: number;
  holes: 7;
  overblow: 'breath' | 'key';
  info: (lvl: PlayCtx['level']) => React.ReactNode;
  art: 'flute' | 'sax';
}

const FLUTE: WindCfg = {
  inst: 'floete', base: 60, offset: 0, holes: 7, overblow: 'breath', art: 'flute',
  info: (lvl) => (
    <>
      <p><b>Die Querflöte</b> hat kein Rohrblatt: Du bläst über das Mundloch, ähnlich wie über eine Flasche. Der Luftstrahl bricht sich an der Kante und bringt die Luft im Rohr zum Schwingen.</p>
      <p><b>Klappen:</b> Je mehr Löcher geschlossen sind, desto länger ist die schwingende Luftsäule – der Ton wird tiefer.</p>
      {lvl !== 'entdecker' && <p><b>Überblasen:</b> Bläst du kräftiger und schneller, springt der Ton bei gleichem Griff eine Oktave höher.</p>}
    </>
  ),
};

const SAX: WindCfg = {
  inst: 'saxophon', base: 60, offset: -9, holes: 7, overblow: 'key', art: 'sax',
  info: (lvl) => (
    <>
      <p><b>Das Rohrblatt:</b> Am Mundstück ist ein dünnes Blättchen aus Schilfrohr befestigt. Beim Blasen schwingt es sehr schnell gegen das Mundstück und lässt die Luft stoßweise ins Rohr – so entsteht der Ton. Deshalb zählt das Saxophon zu den Holzblasinstrumenten, obwohl es aus Metall ist.</p>
      <p><b>Klappen:</b> Mehr Klappen zu = längeres Rohr = tieferer Ton. Die <b>Oktavklappe</b> am Daumen lässt den Ton eine Oktave höher springen.</p>
      {lvl === 'komponist' && <p><b>Transposition:</b> Das Altsaxophon steht in Es. Ein notiertes c'' klingt als es' – eine große Sexte tiefer.</p>}
    </>
  ),
};

export function FluteView(p: { ctx: PlayCtx }) {
  return <WindView cfg={FLUTE} {...p} />;
}
export function SaxView(p: { ctx: PlayCtx }) {
  return <WindView cfg={SAX} {...p} />;
}

function WindView({ cfg, ctx }: { cfg: WindCfg; ctx: PlayCtx }) {
  const [mode, setMode] = useState<'einfach' | 'echt'>(ctx.level === 'entdecker' ? 'einfach' : 'echt');
  const [closed, setClosed] = useState<boolean[]>(Array(7).fill(false));
  const closedRef = useRef(closed);
  closedRef.current = closed;
  const [octKey, setOctKey] = useState(false);
  const octRef = useRef(false);
  const [sharp, setSharp] = useState(false);
  const sharpRef = useRef(false);
  const [breath, setBreath] = useState(0);
  const breathRef = useRef(0);
  const voice = useRef<Voice | null>(null);
  const cur = useRef<number | null>(null);
  const [written, setWritten] = useState<number | null>(null);
  const [info, setInfo] = useState(false);

  const writtenNow = () => {
    let n = 0;
    while (n < 7 && closedRef.current[n]) n++;
    // 0 geschlossen → c'' (Oktave), 7 geschlossen → c'
    const step = 7 - n;
    let w = step === 7 ? cfg.base + 12 : cfg.base + SCALE[step];
    if (sharpRef.current) w += 1;
    const up = cfg.overblow === 'key' ? octRef.current : breathRef.current > 0.72;
    if (up) w += 12;
    return w;
  };
  const sound = () => {
    if (breathRef.current <= 0) return;
    const w = writtenNow();
    const m = w + cfg.offset;
    if (cur.current !== m || !voice.current) {
      voice.current?.release();
      voice.current = startNote(cfg.inst, m, { vel: 0.5 + breathRef.current * 0.4, owner: ctx.owner });
      cur.current = m;
      setWritten(w);
      ctx.onPlay(m);
    }
    voice.current?.setLevel?.(0.35 + breathRef.current * 0.7);
  };
  const stop = () => {
    voice.current?.release();
    voice.current = null;
    cur.current = null;
    breathRef.current = 0;
    setBreath(0);
  };
  useEffect(() => () => voice.current?.release(), []);

  const href = useRef<HTMLDivElement>(null);
  useSurface(href, {
    down(el) {
      const i = Number((el as HTMLElement).dataset.h);
      if (i === 7) { octRef.current = true; setOctKey(true); } else if (i === 8) { sharpRef.current = true; setSharp(true); } else {
        const c = [...closedRef.current];
        c[i] = true;
        closedRef.current = c;
        setClosed(c);
      }
      sound();
      return i;
    },
    up(i) {
      if (i === 7) { octRef.current = false; setOctKey(false); } else if (i === 8) { sharpRef.current = false; setSharp(false); } else {
        const c = [...closedRef.current];
        c[i] = false;
        closedRef.current = c;
        setClosed(c);
      }
      sound();
    },
  });

  const bref = useRef<HTMLDivElement>(null);
  const bfromY = (el: Element, y: number) => {
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0.1, 1 - (y - r.top) / r.height));
  };
  useSurface(bref, {
    down(el, e) {
      breathRef.current = bfromY(el, e.clientY);
      setBreath(breathRef.current);
      sound();
      return 1;
    },
    move(_h, el, e) {
      breathRef.current = bfromY(el, e.clientY);
      setBreath(breathRef.current);
      sound();
    },
    up() {
      stop();
    },
  });

  // Einfacher Modus
  const sref = useRef<HTMLDivElement>(null);
  const simple = [...SCALE.map((s) => cfg.base + s), cfg.base + 12];
  useSurface(sref, {
    down(el) {
      const w = simple[Number((el as HTMLElement).dataset.i)];
      const n = w === cfg.base + 12 ? 0 : 7 - SCALE.indexOf(w - cfg.base);
      const c = Array(7).fill(false).map((_, i) => i < n);
      closedRef.current = c;
      setClosed(c);
      breathRef.current = 0.6;
      setBreath(0.6);
      sound();
      return 1;
    },
    up() {
      stop();
      closedRef.current = Array(7).fill(false);
      setClosed(Array(7).fill(false));
    },
  });

  const holeNote = (i: number) => (i === 6 ? cfg.base : cfg.base + SCALE[6 - i]);
  return (
    <div className={`wind wind-${cfg.art}`}>
      <div className="row">
        <div className="seg" role="group" aria-label="Spielweise">
          <button aria-pressed={mode === 'einfach'} onClick={() => setMode('einfach')}>Einfach</button>
          <button aria-pressed={mode === 'echt'} onClick={() => setMode('echt')}>Wie echt</button>
        </div>
        <button className="chip sm" aria-pressed={info} onClick={() => setInfo(!info)}>{cfg.art === 'sax' ? 'Das Rohrblatt' : "So funktioniert's"}</button>
        {written !== null && ctx.aids.names && <span className="f readout">gegriffen: {helmholtz(written)}{cfg.offset !== 0 && ctx.level === 'komponist' && <> · klingt: {helmholtz(written + cfg.offset)}</>}</span>}
      </div>
      {mode === 'einfach' ? (
        <div ref={sref} className="simplebtns play-surface" role="group" aria-label="Töne">
          {simple.map((w, i) => (
            <button key={i} data-hit data-i={i} className="sbtn" style={{ ['--c' as any]: colorOf(w) }}>
              <span className="nd" data-shape={shapeOf(w)} style={{ ['--c' as any]: '#fffaf0', ['--s' as any]: '22px' }} />
              {ctx.aids.names && <b>{helmholtz(w)}</b>}
            </button>
          ))}
        </div>
      ) : (
        <div className="windbody">
          <div ref={bref} className={`blowpad ${breath > 0 ? 'on' : ''}`} data-hit aria-label="Blasen: gedrückt halten, höher = kräftiger" style={{ ['--b' as any]: breath }}>
            <b>blasen</b>
            <span className="breathbar"><i /></span>
            {cfg.overblow === 'breath' && <span className="small">oben: überblasen</span>}
          </div>
          <div ref={href} className={`tube tube-${cfg.art} play-surface`} role="group" aria-label="Klappen">
            {[...Array(7).keys()].map((i) => {
              const m = holeNote(i);
              return (
                <div key={i} data-hit data-h={i} className={`hole ${closed[i] ? 'on' : ''}`} role="button" aria-pressed={closed[i]} aria-label={`Klappe ${i + 1}`}>
                  {ctx.aids.colors && <span className="nd" data-shape={shapeOf(m)} style={{ ['--c' as any]: colorOf(m), ['--s' as any]: '14px' }} />}
                </div>
              );
            })}
            {cfg.overblow === 'key' && <div data-hit data-h={7} className={`hole octkey ${octKey ? 'on' : ''}`} role="button" aria-pressed={octKey} aria-label="Oktavklappe">8va</div>}
            {ctx.level === 'komponist' && <div data-hit data-h={8} className={`hole sidekey ${sharp ? 'on' : ''}`} role="button" aria-pressed={sharp} aria-label="Halbton-Klappe">♯</div>}
          </div>
        </div>
      )}
      {info && (
        <div className="panel info">
          {cfg.art === 'sax' && (
            <svg viewBox="0 0 300 80" className="reedart" aria-hidden="true">
              <path d="M10 40 L200 22 L260 30 L260 50 L200 58 Z" className="mpc" />
              <path className="reed" d="M60 52 L250 50" />
            </svg>
          )}
          {cfg.info(ctx.level)}
        </div>
      )}
    </div>
  );
}
