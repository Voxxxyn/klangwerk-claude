import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useProfile, withBadge } from '../app/state';
import { navigate } from '../app/router';
import { SONG_BY_ID, chordVoicing, type Song } from '../music/songs';
import { Back, Loader, SayButton, Seg, Toggle } from '../ui/common';
import { useInstruments } from '../ui/touch';
import { Icon } from '../ui/Icon';
import { Staff } from '../ui/Staff';
import { Keyboard } from '../instruments/Keyboard';
import { audio } from '../audio/engine';
import { startNote, type InstrumentId } from '../audio/instruments';
import { Transport, type ScheduledEvent } from '../audio/transport';
import { say } from '../app/speech';
import { helmholtz, noteName } from '../music/theory';
import type { Voice } from '../audio/engine';

type Mode = 'gefuehrt' | 'lernen' | 'profi';
const MODES: [Mode, string][] = [['gefuehrt', 'Geführt'], ['lernen', 'Lernen'], ['profi', 'Nur Noten']];
const MODE_HELP: Record<Mode, string> = {
  gefuehrt: 'Die hüpfende Taste zeigt dir den nächsten Ton. Es geht erst weiter, wenn du ihn gespielt hast – ganz ohne Zeitdruck.',
  lernen: 'Das Lied läuft im Tempo, die Tasten leuchten mit. Spiel mit! Mit „Schleife“ übst du einen Teil immer wieder.',
  profi: 'Nur die Noten – ohne Farben und Leuchttasten. Spiel im Tempo mit.',
};

const songT = new Transport();
songT.owner = 'song';
const HIT_WINDOW = 0.2; // Sekunden

export default function SongPlayer({ id }: { id: string }) {
  const s = SONG_BY_ID[id];
  useEffect(() => {
    if (!s) navigate('/lieder', true);
  }, [s]);
  return s ? <Player key={s.id} song={s} /> : null;
}

function Player({ song }: { song: Song }) {
  const p = useProfile();
  const { update, toast } = useApp();
  const aids = p.settings.aids;
  const [mode, setMode] = useState<Mode>(p.level === 'entdecker' ? 'gefuehrt' : p.level === 'musiker' ? 'lernen' : 'profi');
  const [tempo, setTempo] = useState(p.level === 'entdecker' ? 0.8 : 1);
  const [tr, setTr] = useState(0);
  const [inst, setInst] = useState<InstrumentId>('klavier');
  const [accomp, setAccomp] = useState(aids.accompaniment || p.level !== 'komponist');
  const [guideMel, setGuideMel] = useState(true);
  const [loop, setLoop] = useState(false);
  const [loopBar, setLoopBar] = useState(0);
  const [loopLen, setLoopLen] = useState(2);
  const load = useInstruments(['klavier', 'ebass', inst]);

  const bar = (song.meter[0] * 4) / song.meter[1];
  const bars = Math.ceil(song.totalBeats / bar);
  const notes = song.notes;
  const playIdx = useMemo(() => notes.map((n, i) => (n.midi !== null ? i : -1)).filter((i) => i >= 0), [notes]);

  // ---------- Zustand Wiedergabe / Führung
  const [cur, setCur] = useState(-1); // Index in notes
  const [gIdx, setGIdx] = useState(0); // geführter Modus: Index in playIdx
  const [hits, setHits] = useState<Set<number>>(new Set());
  const [running, setRunning] = useState(false);
  const [lit, setLit] = useState<number[]>([]);
  const hitsRef = useRef(hits);
  hitsRef.current = hits;
  const offsetRef = useRef(0);
  const scoringRef = useRef(false);
  const [playingAny, setPlayingAny] = useState(false);
  const voices = useRef(new Map<number, Voice | null>());

  const inBook = p.songbook.includes(song.id);

  // ---------- Fortschritt
  const finish = useCallback((score: number) => {
    const pct = Math.round(score * 100);
    update((pr) => {
      const prev = pr.progress.songs[song.id] ?? { plays: 0, best: 0 };
      const songs = { ...pr.progress.songs, [song.id]: { plays: prev.plays + 1, best: Math.max(prev.best, pct), mode } };
      let n = { ...pr, progress: { ...pr.progress, songs } };
      n = withBadge(n, 'lied-1');
      if (Object.keys(songs).length >= 5) n = withBadge(n, 'lieder-5');
      return n;
    });
    toast(mode === 'gefuehrt' ? `Geschafft: „${song.title}“!` : `„${song.title}“: ${pct} % der Töne getroffen`);
    say(pct >= 80 ? `Super! Du hast ${song.title} gespielt.` : 'Gut gemacht! Übung macht den Meister.');
  }, [update, toast, song, mode]);

  // ---------- Transport für Lern-/Profimodus und Vorhören
  const sourceFor = useCallback((withMelody: boolean) => {
    const start = loop ? loopBar * bar : 0;
    const len = loop ? Math.min(loopLen * bar, song.totalBeats - start) : song.totalBeats;
    offsetRef.current = start;
    return {
      length: () => len,
      events(from: number, to: number): ScheduledEvent[] {
        const out: ScheduledEvent[] = [];
        const a = from + start;
        const b = to + start;
        if (withMelody) for (const n of notes) {
          if (n.midi === null || n.start < a || n.start >= b) continue;
          const m = n.midi + tr;
          out.push({ beat: n.start - start, dur: n.beats, play: (w, d) => { startNote(inst, m, { when: w, dur: d * 0.92, vel: scoringRef.current ? 0.4 : 0.7, owner: 'song' }); } });
        }
        if (accomp) for (const c of song.chords) {
          if (c.start < a || c.start >= b) continue;
          const v = chordVoicing(c.root + tr, c.type, 48);
          out.push({ beat: c.start - start, dur: c.beats, play: (w, d) => {
            startNote('ebass', v.bass, { when: w, dur: Math.min(d, 2) * 0.9, vel: 0.55, owner: 'song' });
            for (const x of v.chord) startNote('klavier', x, { when: w, dur: d * 0.9, vel: 0.28, owner: 'song' });
          } });
        }
        return out;
      },
    };
  }, [loop, loopBar, loopLen, bar, song, notes, tr, inst, accomp]);

  const stop = useCallback(() => {
    songT.stop(true);
    audio.stopOwner('song');
    setRunning(false);
    setCur(-1);
  }, []);

  const start = (withMelody: boolean, scoring: boolean) => {
    stop();
    setHits(new Set());
    songT.setSource(sourceFor(withMelody));
    songT.bpm = song.bpm * tempo;
    songT.beatsPerBar = bar;
    songT.loop = loop;
    songT.countIn = scoring ? 1 : 0;
    songT.metronome = aids.metronome;
    scoringRef.current = scoring;
    songT.play();
    setRunning(scoring);
    setPlayingAny(true);
  };

  // Ende (ohne Schleife) → Bewertung
  useEffect(() => songT.onStop(() => {
    setPlayingAny(false);
    setCur(-1);
    if (scoringRef.current) {
      scoringRef.current = false;
      setRunning(false);
      const n = playIdx.length;
      finish(n ? hitsRef.current.size / n : 0);
    }
  }), [playIdx.length, finish]);

  // Anzeige folgt der Audiouhr
  useEffect(() => {
    if (!playingAny) return;
    let raf = 0;
    const f = () => {
      const b = songT.position;
      if (b >= 0) {
        const sb = b + offsetRef.current;
        let c = -1;
        for (let i = 0; i < notes.length; i++) if (notes[i].start <= sb + 1e-6) c = i; else break;
        setCur(c);
        const n = notes[c];
        setLit(n && n.midi !== null && sb < n.start + n.beats && mode !== 'profi' && aids.hints ? [n.midi + tr] : []);
      }
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [playingAny, notes, mode, tr, aids.hints]);

  useEffect(() => () => { songT.stop(true); audio.stopOwner('song'); audio.stopOwner('songplay'); }, []);
  useEffect(() => { if (songT.playing) songT.setBpm(song.bpm * tempo); }, [tempo, song.bpm]);
  useEffect(() => { stop(); setGIdx(0); }, [mode, tr, stop]);
  useEffect(() => { say(MODE_HELP[mode]); }, [mode]);

  // ---------- Spielen auf der Klaviatur
  const down = (m: number, v: number) => {
    voices.current.get(m)?.release();
    voices.current.set(m, startNote(inst, m, { vel: v, owner: 'songplay' }));
    if (mode === 'gefuehrt') {
      const target = notes[playIdx[gIdx]]?.midi;
      if (target == null) return;
      const ok = p.level === 'entdecker' ? (m - tr) % 12 === target % 12 : m - tr === target;
      if (ok) {
        if (gIdx + 1 >= playIdx.length) {
          setGIdx(0);
          finish(1);
        } else setGIdx(gIdx + 1);
      }
      return;
    }
    if (!running || !songT.playing) return;
    const spb = 60 / songT.bpm;
    const b = songT.position + offsetRef.current;
    for (const i of playIdx) {
      const n = notes[i];
      if (Math.abs(n.start - b) * spb < HIT_WINDOW && n.midi! + tr === m && !hitsRef.current.has(i)) {
        setHits((h) => new Set(h).add(i));
        break;
      }
    }
  };
  const up = (m: number) => {
    voices.current.get(m)?.release();
    voices.current.delete(m);
  };

  // ---------- Anzeige
  const focus = mode === 'gefuehrt' ? playIdx[gIdx] : Math.max(0, cur);
  const win = Math.max(0, Math.min(focus - 2, notes.length - 10));
  const shown = notes.slice(win, win + 10).map((n, k) => {
    const i = win + k;
    return {
      midi: n.midi, beats: n.beats, lyric: n.lyric,
      active: i === focus && (mode === 'gefuehrt' || cur >= 0),
      done: mode === 'gefuehrt' ? i < focus : hits.has(i),
    };
  });
  const lo = Math.min(...playIdx.map((i) => notes[i].midi!)) + tr;
  const hi = Math.max(...playIdx.map((i) => notes[i].midi!)) + tr;
  const kFrom = Math.floor((lo - 1) / 12) * 12 + (lo % 12 >= 5 ? 5 : 0);
  const kTo = Math.max(kFrom + 14, Math.ceil((hi + 1) / 12) * 12);
  const nextKey = mode === 'gefuehrt' && aids.hints ? [notes[playIdx[gIdx]].midi! + tr] : [];
  const showColors = mode !== 'profi' && aids.colors;
  const showNames = mode !== 'profi' && aids.names;
  const curChord = song.chords.filter((c) => {
    const b = mode === 'gefuehrt' ? notes[playIdx[gIdx]].start : notes[Math.max(0, cur)]?.start ?? 0;
    return c.start <= b + 1e-6;
  }).pop();

  return (
    <section className="screen learn songplayer">
      <div className="bar">
        <Back to="/lieder" label="Lieder" />
        <h1 className="title">{song.title}</h1>
        <button className={`chip icon fav ${inBook ? 'on' : ''}`} aria-pressed={inBook} aria-label={inBook ? 'Aus dem Liederbuch nehmen' : 'Ins Liederbuch'}
          onClick={() => update((pr) => ({ ...pr, songbook: inBook ? pr.songbook.filter((x) => x !== song.id) : [...pr.songbook, song.id] }))}><Icon name="heart" fill={inBook} /></button>
        <SayButton text={MODE_HELP[mode]} label="Erklärung" />
        <div className="grow" />
        <Seg<Mode> label="Modus" value={mode} onChange={setMode} options={MODES} />
      </div>
      <div className="songctl row">
        {mode === 'gefuehrt' ? (
          <button className="chip primary" onClick={() => start(true, false)}><Icon name="play" />Vorspielen</button>
        ) : playingAny ? (
          <button className="chip primary" onClick={stop}><Icon name="stop" />Stopp</button>
        ) : (
          <>
            <button className="chip primary" onClick={() => start(mode === 'lernen' && guideMel, true)}><Icon name="play" />Mitspielen</button>
            <button className="chip" onClick={() => start(true, false)}><Icon name="speaker" />Vorhören</button>
          </>
        )}
        {mode === 'gefuehrt' && playingAny && <button className="chip" onClick={stop}><Icon name="stop" />Stopp</button>}
        <label className="tempo"><Icon name="tempo" />Tempo
          <input type="range" min={0.5} max={1.25} step={0.05} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} />
          {Math.round(tempo * 100)} %</label>
        <label className="tempo">Tonart
          <button className="chip sm icon" onClick={() => setTr((t) => Math.max(-6, t - 1))} aria-label="tiefer"><Icon name="minus" /></button>
          <span>{tr === 0 ? song.key : `${tr > 0 ? '+' : ''}${tr} (${noteName(60 + tr, [1, 3, 8, 10].includes(((tr % 12) + 12) % 12))}…)`}</span>
          <button className="chip sm icon" onClick={() => setTr((t) => Math.min(7, t + 1))} aria-label="höher"><Icon name="plus" /></button>
        </label>
        <select value={inst} onChange={(e) => setInst(e.target.value as InstrumentId)} aria-label="Klang">
          <option value="klavier">Klavier</option><option value="xylophon">Xylophon</option><option value="harfe">Harfe</option><option value="floete">Querflöte</option><option value="geige">Geige</option>
        </select>
      </div>
      {mode !== 'gefuehrt' && (
        <div className="songctl row">
          <Toggle label="Begleitung" checked={accomp} onChange={setAccomp} />
          {mode === 'lernen' && <Toggle label="Melodie leise mitspielen" checked={guideMel} onChange={setGuideMel} />}
          <Toggle label="Schleife" checked={loop} onChange={setLoop} />
          {loop && (
            <label className="tempo">Takt
              <select value={loopBar} onChange={(e) => setLoopBar(Number(e.target.value))}>{Array.from({ length: bars }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select>
              Länge
              <select value={loopLen} onChange={(e) => setLoopLen(Number(e.target.value))}>{[1, 2, 4].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'Takt' : 'Takte'}</option>)}</select>
            </label>
          )}
          {running && <span className="readout">{hits.size} von {playIdx.length} Tönen</span>}
        </div>
      )}
      {mode === 'gefuehrt' && <Toggle label="Begleitung beim Vorspielen" checked={accomp} onChange={setAccomp} />}
      <div className="songsheet">
        {curChord && aids.chords && mode !== 'profi' && <span className="chordtag">{curChord.symbol}</span>}
        <Staff notes={shown} colors={showColors} names={showNames} timeSig={win === 0 ? song.meter : undefined} transpose={tr} height={170} />
        {mode === 'gefuehrt' && <div className="prog"><i style={{ width: `${(gIdx / playIdx.length) * 100}%` }} /></div>}
      </div>
      {!load.ready ? (load.error ? <div className="panel">Klänge fehlen ({load.error}).</div> : <Loader done={load.done} total={load.total} />) : (
        <div className="songkeys">
          <Keyboard from={kFrom} to={kTo} colors={showColors} names={showNames} naming={p.settings.naming}
            next={nextKey} lit={lit} onDown={down} onUp={up} label={`Klaviatur, gesuchter Ton ${nextKey[0] ? helmholtz(nextKey[0]) : ''}`} />
        </div>
      )}
      {song.note && <p className="muted small">{song.note}</p>}
    </section>
  );
}
