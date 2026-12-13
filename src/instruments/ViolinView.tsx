import { useEffect, useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { startNote } from '../audio/instruments';
import type { Voice } from '../audio/engine';
import { useSurface } from '../ui/touch';
import { colorOf, helmholtz, isBlack, shapeOf } from '../music/theory';

const OPEN = [55, 62, 69, 76]; // g d' a' e''
const SNAMES = ['G', 'D', 'A', 'E'];
type Art = 'arco' | 'pizz' | 'stac' | 'trem';
const ARTS: [Art, string, string][] = [
  ['arco', 'Streichen', 'arco – mit dem Bogen gestrichen'],
  ['pizz', 'Zupfen', 'pizzicato – mit dem Finger gezupft'],
  ['stac', 'Kurz', 'staccato – kurz und abgesetzt'],
  ['trem', 'Zittern', 'tremolo – schnelles Hin und Her des Bogens'],
];

interface Bow { s: number; voice: Voice | null; lastX: number; lastT: number; level: number; dir: number; idle?: number; trem?: number; midi: number }

export default function ViolinView({ ctx }: { ctx: PlayCtx }) {
  const [art, setArt] = useState<Art>('arco');
  const [fingers, setFingers] = useState<Record<number, number>>({}); // pointerId → s*100+semi
  const fingersRef = useRef(fingers);
  fingersRef.current = fingers;
  const bows = useRef(new Map<number, Bow>());
  const [active, setActive] = useState<Record<number, number>>({}); // Saite → Pegel (Anzeige)
  const positions = ctx.level === 'entdecker' ? 0 : ctx.level === 'musiker' ? 5 : 7;

  const semiOf = (s: number) => {
    let semi = 0;
    for (const v of Object.values(fingersRef.current)) if (Math.floor(v / 100) === s) semi = Math.max(semi, v % 100);
    return semi;
  };
  const midiOf = (s: number) => OPEN[s] + semiOf(s);

  const show = (s: number, lvl: number) => setActive((a) => ({ ...a, [s]: lvl }));

  // Bogenbereich
  const bowRef = useRef<HTMLDivElement>(null);
  useSurface(bowRef, {
    down(el, e) {
      const s = Number((el as HTMLElement).dataset.s);
      const midi = midiOf(s);
      ctx.onPlay(midi);
      if (art === 'pizz') {
        startNote('geige', midi, { art: 'pizz', vel: 0.8, owner: ctx.owner, dur: 1.2 });
        show(s, 1);
        setTimeout(() => show(s, 0), 300);
        return undefined;
      }
      if (art === 'stac') {
        startNote('geige', midi, { art: 'arco', vel: 0.85, owner: ctx.owner, dur: 0.16 });
        show(s, 1);
        setTimeout(() => show(s, 0), 200);
        return undefined;
      }
      const b: Bow = { s, voice: null, lastX: e.clientX, lastT: performance.now(), level: 0.35, dir: 0, midi };
      if (art === 'trem') {
        const fire = () => {
          startNote('geige', midiOf(s), { art: 'arco', vel: 0.7, owner: ctx.owner, dur: 0.09 });
        };
        fire();
        b.trem = window.setInterval(fire, 75);
        show(s, 0.8);
      } else {
        b.voice = startNote('geige', midi, { art: 'arco', vel: 0.6, owner: ctx.owner });
        b.voice?.setLevel?.(0.35);
        show(s, 0.35);
      }
      bows.current.set(e.pointerId, b);
      return e.pointerId;
    },
    move(id, _el, e) {
      const b = bows.current.get(id);
      if (!b || !b.voice) return;
      const now = performance.now();
      const dx = e.clientX - b.lastX;
      const dt = Math.max(8, now - b.lastT);
      const speed = Math.abs(dx) / dt; // px/ms
      const dir = Math.sign(dx);
      // Bogenwechsel: kleine Betonung
      const accent = dir !== 0 && b.dir !== 0 && dir !== b.dir ? 0.15 : 0;
      if (dir !== 0) b.dir = dir;
      const target = Math.min(1.1, 0.12 + speed * 0.9 + accent);
      b.level = b.level * 0.6 + target * 0.4;
      b.voice.setLevel?.(b.level);
      show(b.s, b.level);
      b.lastX = e.clientX;
      b.lastT = now;
      clearTimeout(b.idle);
      // Bogen steht still → Ton wird leiser, klingt aber weiter (wie auf der Saite liegen lassen)
      b.idle = window.setTimeout(() => {
        b.level = 0.12;
        b.voice?.setLevel?.(0.12);
        show(b.s, 0.12);
      }, 140);
      // Finger gewechselt? → Ton gebunden neu ansetzen
      const m = midiOf(b.s);
      if (m !== b.midi) {
        b.voice.release();
        b.voice = startNote('geige', m, { art: 'arco', vel: 0.6, owner: ctx.owner });
        b.voice?.setLevel?.(b.level);
        b.midi = m;
        ctx.onPlay(m);
      }
    },
    up(id) {
      const b = bows.current.get(id);
      if (!b) return;
      b.voice?.release();
      clearTimeout(b.idle);
      clearInterval(b.trem);
      bows.current.delete(id);
      show(b.s, 0);
    },
  });

  // Griffbrett
  const boardRef = useRef<HTMLDivElement>(null);
  useSurface(boardRef, {
    glide: true,
    down(el, e) {
      const s = Number((el as HTMLElement).dataset.s);
      const semi = Number((el as HTMLElement).dataset.p);
      setFingers((f) => ({ ...f, [e.pointerId]: s * 100 + semi }));
      fingersRef.current = { ...fingersRef.current, [e.pointerId]: s * 100 + semi };
      // Entdecker/Musiker: Antippen des Griffbretts im Zupfmodus spielt sofort
      if (art === 'pizz') {
        startNote('geige', OPEN[s] + semi, { art: 'pizz', vel: 0.75, owner: ctx.owner, dur: 1 });
        ctx.onPlay(OPEN[s] + semi);
      }
      return e.pointerId;
    },
    up(id) {
      setFingers((f) => {
        const n = { ...f };
        delete n[id];
        return n;
      });
      const n = { ...fingersRef.current };
      delete n[id];
      fingersRef.current = n;
    },
  });

  useEffect(() => () => {
    for (const b of bows.current.values()) {
      b.voice?.release();
      clearInterval(b.trem);
    }
  }, []);

  const held = new Set(Object.values(fingers).map((v) => `${Math.floor(v / 100)}-${v % 100}`));
  return (
    <div className="violin">
      <div className="row artrow" role="group" aria-label="Spielart">
        {ARTS.map(([a, n, d]) => (
          <button key={a} className="chip" aria-pressed={art === a} onClick={() => setArt(a)} title={d}>{n}</button>
        ))}
        {ctx.level !== 'entdecker' && <span className="small muted">{ARTS.find((x) => x[0] === art)![2]}</span>}
      </div>
      <div className="vbody">
        {positions > 0 && (
          <div ref={boardRef} className="vboard play-surface" aria-label="Griffbrett">
            {[3, 2, 1, 0].map((s) => (
              <div key={s} className="vrow">
                {[...Array(positions).keys()].map((i) => {
                  const semi = i + 1;
                  const m = OPEN[s] + semi;
                  const k = `${s}-${semi}`;
                  return (
                    <div key={semi} className={`vpos ${held.has(k) ? 'held' : ''}`} data-hit data-s={s} data-p={semi} aria-label={`${SNAMES[s]}-Saite: ${helmholtz(m)}`}>
                      {ctx.aids.colors && <span className={`nd ${isBlack(m) ? 'sharp' : ''}`} data-shape={shapeOf(m)} style={{ ['--c' as any]: colorOf(m), ['--s' as any]: '16px' }} />}
                      {ctx.aids.names && <em>{helmholtz(m)}</em>}
                    </div>
                  );
                })}
                <span className="string" />
              </div>
            ))}
          </div>
        )}
        <div ref={bowRef} className="bowzone play-surface" aria-label={art === 'arco' ? 'Bogenbereich: hin und her streichen' : 'Saiten antippen'}>
          {[3, 2, 1, 0].map((s) => (
            <div key={s} className={`brow ${active[s] ? 'on' : ''}`} data-hit data-s={s} style={{ ['--lvl' as any]: active[s] ?? 0 }}>
              <span className="string" />
              <b>{SNAMES[s]}</b>
              {ctx.aids.names && <em>{helmholtz(midiOf(s))}</em>}
            </div>
          ))}
          <div className="bowhint" aria-hidden="true">{art === 'arco' ? '⟵ streichen ⟶' : art === 'trem' ? 'gedrückt halten' : 'tippen'}</div>
        </div>
      </div>
    </div>
  );
}
