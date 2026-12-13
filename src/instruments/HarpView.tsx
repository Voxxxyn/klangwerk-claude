import { useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { usePlayer } from './usePlayer';
import { useSurface } from '../ui/touch';
import { colorOf, helmholtz, pc, shapeOf, scaleNotes } from '../music/theory';
import { useSongGuide } from './usePlayer';
import { SONGS } from '../music/songs';
import { Icon } from '../ui/Icon';

const RANGE = { entdecker: [60, 84], musiker: [48, 84], komponist: [36, 96] } as const;

export default function HarpView({ ctx }: { ctx: PlayCtx }) {
  const [lo, hi] = RANGE[ctx.level];
  const notes = scaleNotes(lo, 'dur', Math.round((hi - lo) / 12)).filter((m) => m <= hi);
  const p = usePlayer('harfe', ctx.owner, ctx.onPlay);
  const guide = useSongGuide();
  const [pluckT, setPluckT] = useState<Record<number, number>>({});
  const ref = useRef<HTMLDivElement>(null);
  useSurface(ref, {
    glide: true,
    down(el, e) {
      const m = Number((el as HTMLElement).dataset.m);
      const r = el.getBoundingClientRect();
      // In der Saitenmitte gezupft klingt voller, nah am Rand heller/leiser
      const y = (e.clientY - r.top) / r.height;
      const vel = 0.55 + (1 - Math.abs(y - 0.5) * 2) * 0.4;
      p.down(m, m, { vel });
      guide.hit(m, ctx.level === 'entdecker');
      setPluckT((t) => ({ ...t, [m]: Date.now() }));
      return m;
    },
    // Harfensaiten klingen nach dem Loslassen weiter – kein up()
  });
  const target = guide.target;
  return (
    <div className="harp">
      <div className="row">
        <select value={guide.songId ?? ''} onChange={(e) => guide.start(e.target.value || null)} aria-label="Lied zum Mitspielen">
          <option value="">Frei spielen</option>
          {SONGS.filter((s) => s.level <= 2 && s.notes.every((n) => n.midi === null || [0, 2, 4, 5, 7, 9, 11].includes(pc(n.midi)))).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        {guide.song && <button className="chip sm" onClick={() => guide.playDemo('harfe')}><Icon name="ear" />Vorspielen</button>}
        <span className="small muted">Wische über alle Saiten für ein Glissando.</span>
      </div>
      <div className="harpframe">
        <svg className="harpart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M2 98 L2 6 C 30 0 60 30 98 18 L 98 24 C 60 40 30 12 8 16 L 8 98 Z" className="harpwood" />
          <path d="M8 98 L 98 24 L 98 30 L 12 98 Z" className="harpwood2" />
        </svg>
        <div ref={ref} className="harpstrings play-surface" aria-label="Harfensaiten">
          {notes.map((m, i) => {
            const t = i / (notes.length - 1);
            const top = 10 + t * 2 + Math.sin(t * Math.PI) * -4 + (1 - t) * 6;
            const p0 = pc(m);
            const cls = p0 === 0 ? 'c' : p0 === 5 ? 'f' : '';
            return (
              <div
                key={m}
                className={`hs ${cls} ${guide.demo === m || target === m ? 'next' : ''}`}
                data-hit data-m={m}
                style={{ ['--top' as any]: `${top + t * 18}%`, ['--bot' as any]: `${4 + t * 8}%` }}
                aria-label={helmholtz(m)}
              >
                <span key={pluckT[m]} className={`hstr ${pluckT[m] ? 'pl' : ''}`} style={{ ['--w' as any]: `${3.2 - t * 1.8}px` }} />
                {ctx.aids.colors && <span className="nd" data-shape={shapeOf(m)} style={{ ['--c' as any]: colorOf(m), ['--s' as any]: '16px' }} />}
                {ctx.aids.names && <em>{helmholtz(m)}</em>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
