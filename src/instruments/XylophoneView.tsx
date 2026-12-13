import { useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { usePlayer, useSongGuide } from './usePlayer';
import { useSurface } from '../ui/touch';
import { colorOf, helmholtz, isBlack, noteName, scaleNotes, shapeOf } from '../music/theory';
import { SONGS } from '../music/songs';
import { Icon } from '../ui/Icon';
import { say } from '../app/speech';

/** Klingend eine Oktave höher als notiert – wir zeigen die notierten Namen (c' …). */
const OFFSET = 12;

const EXERCISES: { name: string; notes: number[]; text: string }[] = [
  { name: 'Tonleiter', notes: scaleNotes(60, 'dur'), text: 'Spiele die Tonleiter von c bis c hinauf.' },
  { name: 'Treppe runter', notes: [...scaleNotes(60, 'dur')].reverse(), text: 'Und jetzt die Treppe hinunter.' },
  { name: 'Dreiklang', notes: [60, 64, 67, 72, 67, 64, 60], text: 'Ein Dreiklang: c, e, g – und zurück.' },
  { name: 'Kuckuck', notes: [67, 64, 67, 64], text: 'So ruft der Kuckuck: g und e.' },
  { name: 'Echo', notes: [60, 62, 64, 60, 64, 62, 60], text: 'Hör zu und spiele nach.' },
];

export default function XylophoneView({ ctx }: { ctx: PlayCtx }) {
  const chromatic = ctx.level === 'komponist';
  const lo = 60;
  const hi = ctx.level === 'entdecker' ? 72 : 84;
  const bars: number[] = [];
  for (let m = lo; m <= hi; m++) if (chromatic || !isBlack(m)) bars.push(m);
  const p = usePlayer('xylophon', ctx.owner, ctx.onPlay);
  const guide = useSongGuide();
  const [ex, setEx] = useState<number | null>(null);
  const [exIdx, setExIdx] = useState(0);
  const [stars, setStars] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const hitExercise = (m: number) => {
    if (ex === null) return;
    const e = EXERCISES[ex];
    if (m === e.notes[exIdx]) {
      if (exIdx + 1 >= e.notes.length) {
        setStars((s) => s + 1);
        say('Toll gemacht!');
        setExIdx(0);
        setEx(null);
      } else setExIdx(exIdx + 1);
    }
  };

  useSurface(ref, {
    glide: true,
    down(el) {
      const w = Number((el as HTMLElement).dataset.m);
      p.down(w, w + OFFSET, { vel: 0.8 });
      guide.hit(w, ctx.level === 'entdecker');
      hitExercise(w);
      return w;
    },
  });

  const next = ex !== null ? EXERCISES[ex].notes[exIdx] : guide.target;
  const playEx = (i: number) => {
    setEx(i);
    setExIdx(0);
    guide.start(null);
    const e = EXERCISES[i];
    say(e.text);
    e.notes.forEach((m, j) => setTimeout(() => p.down(`demo${j}`, m + OFFSET, { vel: 0.6 }), 900 + j * 380));
  };
  const whiteCount = bars.filter((m) => !isBlack(m)).length;

  return (
    <div className="xylo">
      <div className="row">
        <span className="f">Übungen:</span>
        {EXERCISES.map((e, i) => (
          <button key={e.name} className="chip sm" aria-pressed={ex === i} onClick={() => playEx(i)}>{e.name}</button>
        ))}
        <select value={guide.songId ?? ''} onChange={(e) => { setEx(null); guide.start(e.target.value || null); }} aria-label="Lied zum Mitspielen">
          <option value="">Lied …</option>
          {SONGS.filter((s) => s.level <= 2 && s.notes.every((n) => n.midi === null || (n.midi >= lo && n.midi <= hi && (chromatic || !isBlack(n.midi))))).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        {guide.song && <button className="chip sm" onClick={() => guide.playDemo('xylophon', OFFSET)}><Icon name="ear" />Vorspielen</button>}
        {stars > 0 && <span className="f">⭐ × {stars}</span>}
      </div>
      <div className="xyframe">
        <div ref={ref} className={`xybars play-surface ${chromatic ? 'chrom' : ''}`} aria-label="Klangplatten">
          {bars.map((m) => {
            const wi = bars.filter((x) => !isBlack(x) && x < m).length;
            const t = (m - lo) / (hi - lo);
            const black = isBlack(m);
            return (
              <div
                key={m}
                data-hit data-m={m}
                className={`xbar ${black ? 'b' : 'w'} ${next === m ? 'next' : ''} ${guide.demo !== null && guide.demo - OFFSET === m ? 'lit' : ''}`}
                style={{
                  ['--h' as any]: `${(black ? 52 : 96) - t * 34}%`,
                  ['--c' as any]: ctx.aids.colors ? colorOf(m) : black ? '#5b3a22' : '#b5793f',
                  ...(black ? { left: `${(wi / whiteCount) * 100 - 100 / whiteCount / 3}%`, width: `${(100 / whiteCount) * 0.66}%` } : {}),
                }}
                role="button"
                aria-label={helmholtz(m)}
              >
                <i className="nail top" /><i className="nail bot" />
                {ctx.aids.colors && <span className="nd" data-shape={shapeOf(m)} style={{ ['--c' as any]: 'rgba(255,255,255,.85)', ['--s' as any]: '16px' }} />}
                {ctx.aids.names && <em>{ctx.level === 'entdecker' ? noteName(m) : helmholtz(m)}</em>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
