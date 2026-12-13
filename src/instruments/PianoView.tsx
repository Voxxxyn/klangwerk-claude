import { useEffect, useMemo, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { Keyboard } from './Keyboard';
import { usePlayer, useSongGuide } from './usePlayer';
import { Staff } from '../ui/Staff';
import { Icon } from '../ui/Icon';
import { SONGS } from '../music/songs';
import { chordNotes, chordSymbol, type ChordType, helmholtz } from '../music/theory';

const RANGES = { entdecker: [60, 72], musiker: [48, 72], komponist: [48, 84] } as const;
const CHORDS: Record<string, [number, ChordType][]> = {
  entdecker: [[0, ''], [7, ''], [5, '']],
  musiker: [[0, ''], [5, ''], [7, ''], [9, 'm'], [2, 'm'], [4, 'm']],
  komponist: [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, '7'], [9, 'm'], [11, 'dim'], [0, 'maj7'], [10, '']],
};

export default function PianoView({ ctx }: { ctx: PlayCtx }) {
  const [oct, setOct] = useState(0);
  const [portrait, setPortrait] = useState(innerHeight > innerWidth);
  const p = usePlayer('klavier', ctx.owner, ctx.onPlay);
  const guide = useSongGuide();
  const [recent, setRecent] = useState<number[]>([]);
  const [chordHint, setChordHint] = useState<number[]>([]);
  useEffect(() => {
    const h = () => setPortrait(innerHeight > innerWidth);
    addEventListener('resize', h);
    return () => removeEventListener('resize', h);
  }, []);
  let [from, to] = RANGES[ctx.level];
  if (portrait && to - from > 24) to = from + 24;
  from += oct;
  to += oct;

  // Lied in den sichtbaren Bereich transponieren (Oktaven)
  const songShift = useMemo(() => {
    if (!guide.song) return 0;
    const ms = guide.playable.map((n) => n.midi!);
    const lo = Math.min(...ms);
    const hi = Math.max(...ms);
    let s = 0;
    while (lo + s < from) s += 12;
    while (hi + s > to && lo + s - 12 >= from) s -= 12;
    return s;
  }, [guide.song, guide.playable, from, to]);

  const onDown = (m: number, vel: number) => {
    p.down(m, m, { vel });
    setRecent((r) => [...r.slice(-5), m]);
    guide.hit(m - songShift, ctx.level === 'entdecker');
  };
  const playChord = (root: number, type: ChordType) => {
    const base = Math.max(from, 48) + root;
    const notes = chordNotes(base > to - 7 ? base - 12 : base, type);
    notes.forEach((n, i) => p.down(`ch${i}`, n, { vel: 0.65 }));
    setChordHint(ctx.aids.chords ? notes : []);
    setRecent(notes);
  };
  const releaseChord = () => {
    for (let i = 0; i < 4; i++) p.up(`ch${i}`);
  };

  const next = guide.target !== null ? [guide.target + songShift] : [];
  const lit = guide.demo !== null ? [guide.demo + songShift] : [];
  const staffNotes = guide.song
    ? guide.playable.slice(Math.max(0, guide.idx - 2), guide.idx + 6).map((n, i) => ({ midi: n.midi! + songShift, beats: n.beats, active: i === Math.min(2, guide.idx), lyric: n.lyric }))
    : recent.map((m) => ({ midi: m, beats: 1 }));

  return (
    <div className="piano">
      <div className="cab">
        <div className="side">
          <button className="pbtn" onClick={() => setOct((o) => Math.max(-24, o - 12))} disabled={from - 12 < 21} aria-label="Eine Oktave tiefer"><Icon name="back" />tiefer</button>
          <button className="pbtn" onClick={() => setOct((o) => Math.min(24, o + 12))} disabled={to + 12 > 108} aria-label="Eine Oktave höher"><Icon name="next" />höher</button>
        </div>
        <div className="sheet">
          {ctx.aids.pitch || guide.song ? <Staff notes={staffNotes} colors={ctx.aids.colors} names={ctx.aids.names} compact height={140} /> : <div className="sheet-empty">Spiel los!</div>}
          <div className="songbox">
            <select value={guide.songId ?? ''} onChange={(e) => guide.start(e.target.value || null)} aria-label="Lied zum Mitspielen">
              <option value="">Frei spielen</option>
              {SONGS.filter((s) => s.level <= (ctx.level === 'entdecker' ? 1 : ctx.level === 'musiker' ? 2 : 3)).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            {guide.song && (
              <>
                <div className="prog"><i style={{ width: `${(guide.idx / guide.playable.length) * 100}%` }} /></div>
                <div className="row">
                  <button className="chip sm" onClick={() => guide.playDemo('klavier', songShift)}><Icon name="ear" />Vorspielen</button>
                  {guide.wrong > 1 && ctx.aids.hints && guide.target !== null && <span className="small">Gesucht: {helmholtz(guide.target + songShift)} – die hüpfende Taste</span>}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="side">
          <button className="pbtn" aria-pressed={p.sustain} onPointerDown={() => p.setSustain(!p.sustain)}><Icon name="wave" />Pedal</button>
        </div>
      </div>
      {ctx.level !== 'entdecker' || ctx.aids.chords ? (
        <div className="chordrow" role="group" aria-label="Akkorde">
          {CHORDS[ctx.level].map(([r, t]) => (
            <button key={`${r}${t}`} className="chordbtn" onPointerDown={() => playChord(r, t)} onPointerUp={releaseChord} onPointerLeave={releaseChord} onPointerCancel={releaseChord}>
              {chordSymbol(r, t)}
            </button>
          ))}
        </div>
      ) : null}
      <div className="kwrap">
        <Keyboard
          from={from} to={to} colors={ctx.aids.colors} names={ctx.aids.names} naming={ctx.naming} octaveMarks={ctx.level === 'komponist'}
          next={next} lit={[...lit, ...p.lit]} marks={chordHint} onDown={onDown} onUp={(m) => p.up(m, m)} label="Klaviertasten"
        />
      </div>
    </div>
  );
}
