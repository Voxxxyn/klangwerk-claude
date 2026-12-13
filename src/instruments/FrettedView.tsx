import { useEffect, useRef, useState } from 'react';
import type { PlayCtx } from './InstrumentScreen';
import { usePlayer } from './usePlayer';
import { useSurface } from '../ui/touch';
import { colorOf, helmholtz, noteName, shapeOf, isBlack } from '../music/theory';
import { SONGS, type Song } from '../music/songs';
import { startNote, type InstrumentId } from '../audio/instruments';
import { audio } from '../audio/engine';
import { Icon } from '../ui/Icon';

interface FretConfig {
  inst: InstrumentId;
  tuning: number[]; // tiefste Saite zuerst
  stringNames: string[];
  frets: Record<PlayCtx['level'], number>;
  chords: Record<string, number[]>;
  chordSets: Record<PlayCtx['level'], string[]>;
  body: 'guitar' | 'uke' | 'bass';
  basslines?: { name: string; notes: [number, number][]; bpm: number }[];
}

const GUITAR: FretConfig = {
  inst: 'gitarre', tuning: [40, 45, 50, 55, 59, 64], stringNames: ['E', 'A', 'd', 'g', 'h', "e'"],
  frets: { entdecker: 0, musiker: 5, komponist: 12 }, body: 'guitar',
  chords: {
    C: [-1, 3, 2, 0, 1, 0], G: [3, 2, 0, 0, 0, 3], D: [-1, -1, 0, 2, 3, 2], A: [-1, 0, 2, 2, 2, 0], E: [0, 2, 2, 1, 0, 0],
    Am: [-1, 0, 2, 2, 1, 0], Em: [0, 2, 2, 0, 0, 0], Dm: [-1, -1, 0, 2, 3, 1], F: [1, 3, 3, 2, 1, 1],
    D7: [-1, -1, 0, 2, 1, 2], G7: [3, 2, 0, 0, 0, 1], E7: [0, 2, 0, 1, 0, 0], A7: [-1, 0, 2, 0, 2, 0], C7: [-1, 3, 2, 3, 1, 0],
  },
  chordSets: { entdecker: ['C', 'G', 'Am', 'F'], musiker: ['C', 'G', 'D', 'Am', 'Em', 'F', 'A', 'E'], komponist: ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'G7', 'D7', 'E7', 'A7', 'C7'] },
};

const UKE: FretConfig = {
  inst: 'ukulele', tuning: [67, 60, 64, 69], stringNames: ["g'", "c'", "e'", "a'"],
  frets: { entdecker: 0, musiker: 5, komponist: 12 }, body: 'uke',
  chords: {
    C: [0, 0, 0, 3], G: [0, 2, 3, 2], Am: [2, 0, 0, 0], F: [2, 0, 1, 0], D: [2, 2, 2, 0], Em: [0, 4, 3, 2], Dm: [2, 2, 1, 0],
    A: [2, 1, 0, 0], E: [4, 4, 4, 2], G7: [0, 2, 1, 2], D7: [2, 2, 2, 3], C7: [0, 0, 0, 1], A7: [0, 1, 0, 0], E7: [1, 2, 0, 2],
  },
  chordSets: { entdecker: ['C', 'G', 'Am', 'F'], musiker: ['C', 'G', 'Am', 'F', 'D', 'Em', 'G7'], komponist: ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'G7', 'D7', 'C7', 'A7', 'E7'] },
};

const BASS: FretConfig = {
  inst: 'ebass', tuning: [28, 33, 38, 43], stringNames: ['E', 'A', 'd', 'g'],
  frets: { entdecker: 3, musiker: 7, komponist: 12 }, body: 'bass', chords: {}, chordSets: { entdecker: [], musiker: [], komponist: [] },
  basslines: [
    { name: 'Erster Bass (C – G)', bpm: 80, notes: [[1, 3], [1, 3], [0, 3], [0, 3]] },
    { name: 'Wandernder Bass', bpm: 90, notes: [[1, 3], [2, 0], [2, 2], [2, 3], [2, 5], [2, 3], [2, 2], [2, 0]] },
    { name: 'Rock-Achtel', bpm: 100, notes: [[0, 0], [0, 0], [0, 0], [0, 0], [1, 0], [1, 0], [2, 0], [2, 0]] },
    { name: 'Blues in A', bpm: 88, notes: [[1, 0], [2, 2], [2, 4], [2, 2], [2, 0], [2, 2], [2, 4], [2, 2]] },
  ],
};

export function GuitarView(p: { ctx: PlayCtx }) {
  return <FrettedView cfg={GUITAR} {...p} />;
}
export function UkuleleView(p: { ctx: PlayCtx }) {
  return <FrettedView cfg={UKE} {...p} />;
}
export function BassView(p: { ctx: PlayCtx }) {
  return <FrettedView cfg={BASS} {...p} />;
}

function FrettedView({ cfg, ctx }: { cfg: FretConfig; ctx: PlayCtx }) {
  const n = cfg.tuning.length;
  const frets = cfg.frets[ctx.level];
  const [chord, setChord] = useState<string | null>(cfg.chordSets[ctx.level][0] ?? null);
  const [held, setHeld] = useState<Record<number, number>>({}); // pointerId → string*100+fret
  const heldRef = useRef(held);
  heldRef.current = held;
  const chordRef = useRef(chord);
  chordRef.current = chord;
  const p = usePlayer(cfg.inst, ctx.owner, ctx.onPlay);
  const [vibr, setVibr] = useState<Record<number, number>>({});
  const [songMode, setSongMode] = useState<Song | null>(null);
  const [songBar, setSongBar] = useState(-1);
  const [line, setLine] = useState<number | null>(null);
  const [lineIdx, setLineIdx] = useState(0);

  /** aktueller Bund je Saite: gehaltene Finger > Akkordgriff > leer */
  const fretOf = (s: number) => {
    let f = -2;
    for (const v of Object.values(heldRef.current)) if (Math.floor(v / 100) === s) f = Math.max(f, v % 100);
    if (f >= 0) return f;
    const c = chordRef.current ? cfg.chords[chordRef.current] : null;
    return c ? c[s] : 0;
  };

  const pluck = (s: number, vel = 0.75) => {
    const f = fretOf(s);
    if (f < 0) return; // gedämpfte Saite
    const midi = cfg.tuning[s] + f;
    p.down(`s${s}`, midi, { vel });
    setVibr((v) => ({ ...v, [s]: Date.now() }));
    if (line !== null && cfg.basslines) {
      const [ts, tf] = cfg.basslines[line].notes[lineIdx];
      if (s === ts && f === tf) setLineIdx((i) => (i + 1) % cfg.basslines![line].notes.length);
    }
  };

  // Anschlagfläche: Tippen = zupfen, Wischen über Saiten = schlagen (Glissando-Erkennung)
  const strum = useRef<HTMLDivElement>(null);
  useSurface(strum, {
    glide: true,
    down(el, e) {
      const s = Number((el as HTMLElement).dataset.s);
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      pluck(s, 0.55 + x * 0.4);
      return s;
    },
  });

  // Griffbrett: Finger halten Bünde
  const board = useRef<HTMLDivElement>(null);
  useSurface(board, {
    glide: true,
    down(el, e) {
      const s = Number((el as HTMLElement).dataset.s);
      const f = Number((el as HTMLElement).dataset.f);
      setHeld((h) => ({ ...h, [e.pointerId]: s * 100 + f }));
      heldRef.current = { ...heldRef.current, [e.pointerId]: s * 100 + f };
      // Hammer-on-Gefühl: auf dem Griffbrett tippen spielt den Ton leise an (Komponist/Bass)
      if (ctx.level !== 'entdecker') pluck(s, 0.5);
      return e.pointerId;
    },
    up(id) {
      setHeld((h) => {
        const nn = { ...h };
        delete nn[id];
        return nn;
      });
    },
  });

  // Liedbegleitung: Melodie leise vorspielen, Akkord je Takt automatisch wählen
  const timers = useRef<number[]>([]);
  const stopSong = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    audio.releaseOwner('songmode');
    setSongBar(-1);
  };
  useEffect(() => stopSong, []);
  const playSong = (s: Song) => {
    stopSong();
    const spb = 60 / (s.bpm * 0.8);
    const t0 = audio.now + 0.8;
    for (const nn of s.notes) if (nn.midi !== null) startNote('xylophon', nn.midi + 12, { when: t0 + nn.start * spb, dur: nn.beats * spb, vel: 0.45, owner: 'songmode' });
    s.chords.forEach((c, i) => {
      timers.current.push(window.setTimeout(() => { setChord(c.symbol in cfg.chords ? c.symbol : chordRef.current); setSongBar(i); }, (0.8 + c.start * spb - 0.25) * 1000));
    });
    timers.current.push(window.setTimeout(() => setSongBar(-1), (0.8 + s.totalBeats * spb) * 1000));
  };

  const chordShape = chord ? cfg.chords[chord] : null;
  const marks = new Set<string>();
  if (ctx.aids.chords && chordShape) chordShape.forEach((f, s) => f > 0 && marks.add(`${s}-${f}`));
  if (line !== null && cfg.basslines) {
    const [s, f] = cfg.basslines[line].notes[lineIdx];
    marks.add(`${s}-${f}`);
  }
  const heldSet = new Set(Object.values(held).map((v) => `${Math.floor(v / 100)}-${v % 100}`));
  const strings = [...Array(n).keys()].reverse(); // höchste Saite oben (wie Tabulatur)
  const songs = SONGS.filter((s) => s.chords.every((c) => c.symbol in cfg.chords));

  return (
    <div className={`fretted body-${cfg.body}`}>
      {cfg.chordSets[ctx.level].length > 0 && (
        <div className="chordrow" role="group" aria-label="Akkorde">
          {cfg.chordSets[ctx.level].map((c) => (
            <button key={c} className="chordbtn" aria-pressed={chord === c} onClick={() => setChord(chord === c && ctx.level !== 'entdecker' ? null : c)}>{c}</button>
          ))}
          {ctx.level !== 'entdecker' && <button className="chordbtn ghost" aria-pressed={chord === null} onClick={() => setChord(null)}>leer</button>}
        </div>
      )}
      <div className="neck">
        {frets > 0 && (
          <div ref={board} className="board play-surface" style={{ ['--frets' as any]: frets }} aria-label="Griffbrett">
            {strings.map((s) => (
              <div key={s} className="frow">
                {[...Array(frets + 1).keys()].slice(1).map((f) => {
                  const midi = cfg.tuning[s] + f;
                  const k = `${s}-${f}`;
                  return (
                    <div key={f} className={`fret ${marks.has(k) ? 'mark' : ''} ${heldSet.has(k) ? 'held' : ''}`} data-hit data-s={s} data-f={f} aria-label={`${cfg.stringNames[s]}-Saite, ${f}. Bund: ${helmholtz(midi)}`}>
                      {(marks.has(k) || heldSet.has(k)) && (ctx.aids.colors ? <span className={`nd ${isBlack(midi) ? 'sharp' : ''}`} data-shape={shapeOf(midi)} style={{ ['--c' as any]: colorOf(midi) }} /> : <span className="dotm" />)}
                      {ctx.aids.names && (marks.has(k) || heldSet.has(k)) && <em>{noteName(midi)}</em>}
                    </div>
                  );
                })}
                <span className="string" style={{ ['--w' as any]: `${1 + (n - s) * (cfg.body === 'bass' ? 0.9 : 0.45)}px` }} />
              </div>
            ))}
            <div className="inlays">{[3, 5, 7, 9, 12].filter((f) => f <= frets).map((f) => <i key={f} style={{ left: `${((f - 0.5) / frets) * 100}%` }} className={f === 12 ? 'dbl' : ''} />)}</div>
          </div>
        )}
        <div ref={strum} className="strumzone play-surface" aria-label="Saiten anschlagen">
          {strings.map((s) => {
            const f = fretOf(s);
            const midi = f >= 0 ? cfg.tuning[s] + f : null;
            return (
              <div key={s} className={`srow ${vibr[s] && Date.now() - vibr[s] < 600 ? 'vib' : ''}`} data-hit data-s={s} aria-label={`${cfg.stringNames[s]}-Saite zupfen`}>
                <span key={vibr[s]} className="string" style={{ ['--w' as any]: `${1.5 + (n - s) * (cfg.body === 'bass' ? 1.1 : 0.55)}px` }} />
                <b className="sname">{cfg.stringNames[s]}</b>
                {midi !== null && ctx.aids.names && <em className="snote">{helmholtz(midi)}</em>}
                {midi === null && <em className="snote mute">×</em>}
              </div>
            );
          })}
          <div className="hole" aria-hidden="true" />
        </div>
      </div>
      <div className="row frettools">
        {cfg.basslines && (
          <>
            <span className="f">Basslinie:</span>
            {cfg.basslines.map((b, i) => (
              <button key={b.name} className="chip sm" aria-pressed={line === i} onClick={() => { setLine(line === i ? null : i); setLineIdx(0); }}>{b.name}</button>
            ))}
            {line !== null && (
              <button className="chip sm" onClick={() => {
                const b = cfg.basslines![line];
                const t0 = audio.now + 0.1;
                const spb = 60 / b.bpm;
                b.notes.forEach(([s, f], i) => startNote('ebass', cfg.tuning[s] + f, { when: t0 + i * spb, dur: spb * 0.9, vel: 0.75, owner: ctx.owner }));
              }}><Icon name="ear" />Vorspielen</button>
            )}
          </>
        )}
        {songs.length > 0 && ctx.level !== 'entdecker' && (
          <>
            <span className="f">Liedbegleitung:</span>
            <select value={songMode?.id ?? ''} onChange={(e) => { stopSong(); setSongMode(songs.find((s) => s.id === e.target.value) ?? null); }} aria-label="Lied zur Begleitung">
              <option value="">–</option>
              {songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            {songMode && (
              <>
                <button className="chip sm primary" onClick={() => playSong(songMode)}><Icon name="play" fill />Start</button>
                <button className="chip sm" onClick={stopSong}><Icon name="stop" fill />Stopp</button>
                <span className="songchords">{songMode.chords.map((c, i) => <b key={i} className={i === songBar ? 'cur' : ''}>{c.symbol}</b>)}</span>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
