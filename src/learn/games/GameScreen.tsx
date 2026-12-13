import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp, useProfile, withBadge } from '../../app/state';
import { navigate } from '../../app/router';
import { GAME_BY_ID, GAMES, rhythmError, starsFor, type GameDef } from './games';
import { Back, Loader, SayButton, Stars } from '../../ui/common';
import { useInstruments } from '../../ui/touch';
import { say } from '../../app/speech';
import { Pic } from '../../ui/Pics';
import { InstrumentArt } from '../../ui/Art';
import { Icon } from '../../ui/Icon';
import { Staff } from '../../ui/Staff';
import { Keyboard } from '../../instruments/Keyboard';
import { audio } from '../../audio/engine';
import { signature, startNote, type InstrumentId } from '../../audio/instruments';
import { FAMILIES, FAMILY_OF, INSTRUMENT_NAMES, type FamilyId } from '../../app/catalog';
import { chordNotes, colorOf, helmholtz, scaleNotes, type ChordType } from '../../music/theory';
import { SONGS } from '../../music/songs';
import { Transport } from '../../audio/transport';
import { pick, playNote, playSeq, shuffle, wait } from '../sound';
import type { Level, Aids } from '../../data/profiles';

export interface GameProps {
  level: Level;
  aids: Aids;
  /** score = Anteil der Runden, die beim ersten Versuch gelangen (0..1) */
  onFinish(score: number): void;
}

const ROUNDS: Record<Level, number> = { entdecker: 5, musiker: 6, komponist: 8 };

export default function GameScreen({ id }: { id?: string }) {
  const g = id ? GAME_BY_ID[id] : undefined;
  useEffect(() => {
    if (!g) navigate('/schule', true);
  }, [g]);
  if (!g) return null;
  return <GameHost key={g.id} g={g} />;
}

function GameHost({ g }: { g: GameDef }) {
  const p = useProfile();
  const { update } = useApp();
  const load = useInstruments(g.insts);
  const [result, setResult] = useState<number | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    say(g.intro);
    return () => audio.stopOwner('learn');
  }, [g.intro]);

  const finish = useCallback((score: number) => {
    const stars = starsFor(score);
    setResult(score);
    say(stars === 3 ? 'Super gemacht!' : 'Gut gemacht! Du kannst es jederzeit noch einmal spielen.');
    void playSeq('xylophon', [{ midi: 72, beats: 0.5 }, { midi: 76, beats: 0.5 }, { midi: 79, beats: 0.5 }, { midi: 84, beats: 1.5 }], 140);
    update((pr) => {
      const prev = pr.progress.games[g.id] ?? { plays: 0, stars: 0, best: 0 };
      const games = { ...pr.progress.games, [g.id]: { plays: prev.plays + 1, stars: Math.max(prev.stars, stars), best: Math.max(prev.best, Math.round(score * 100)) } };
      let n = { ...pr, progress: { ...pr.progress, games } };
      const earDone = GAMES.filter((x) => x.skill === 'ohr' && games[x.id]?.plays).length;
      if (earDone >= 3) n = withBadge(n, 'ohr');
      if (g.id === 'rhythmus' && stars === 3) n = withBadge(n, 'rhythmus');
      return n;
    });
  }, [g.id, update]);

  const props: GameProps = { level: p.level, aids: p.settings.aids, onFinish: finish };
  const View = VIEWS[g.id];

  return (
    <section className="screen learn game" style={{ ['--gc' as string]: g.color }}>
      <div className="bar">
        <Back to="/schule" label="Musikschule" />
        <h1 className="title">{g.title}</h1>
        <SayButton text={g.intro} label="Anleitung" />
      </div>
      {load.error ? (
        <div className="panel">Die Klänge fehlen ({load.error}). Im Elternbereich können alle Klänge für offline geladen werden.</div>
      ) : !load.ready ? (
        <Loader done={load.done} total={load.total} />
      ) : result !== null ? (
        <div className="gamedone panel">
          <Stars n={starsFor(result)} />
          <h2>{starsFor(result) === 3 ? 'Super gemacht!' : 'Gut gemacht!'}</h2>
          <p className="muted">Du kannst jedes Spiel so oft spielen, wie du magst.</p>
          <div className="row">
            <button className="chip primary" onClick={() => { setResult(null); setRun((r) => r + 1); }}><Icon name="loop" />Noch einmal</button>
            <a className="chip" href="#/schule">Andere Spiele</a>
          </div>
        </div>
      ) : (
        <View key={run} {...props} />
      )}
    </section>
  );
}

/* ================================================================
 * Gemeinsames Gerüst für Auswahlspiele
 * ================================================================ */

interface Option { key: string; label: string; pic?: ReactNode; preview?: () => void }
interface Round {
  prompt: string;
  play: () => Promise<unknown> | void;
  options: Option[];
  answer: string;
  /** erst antippen (vorhören), dann bestätigen */
  confirm?: boolean;
  /** eigene Antwortfläche statt Knöpfen */
  render?: (choose: (k: string) => void, wrongKey: string | null) => ReactNode;
  extra?: ReactNode;
}

function ChoiceGame({ level, onFinish, make }: GameProps & { make: (level: Level, i: number) => Round }) {
  const total = ROUNDS[level];
  const [i, setI] = useState(0);
  const [round, setRound] = useState<Round>(() => make(level, 0));
  const [wrong, setWrong] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const firstTry = useRef(0);
  const missed = useRef(false);
  const busy = useRef(false);

  const replay = useCallback(() => {
    audio.stopOwner('learn');
    void round.play();
  }, [round]);

  useEffect(() => {
    const t = window.setTimeout(() => void round.play(), 500);
    return () => clearTimeout(t);
  }, [round]);

  const choose = async (k: string) => {
    if (busy.current) return;
    if (k === round.answer) {
      busy.current = true;
      setRight(k);
      setWrong(null);
      if (!missed.current) firstTry.current++;
      void playSeq('xylophon', [{ midi: 79, beats: 0.4 }, { midi: 84, beats: 1 }], 160, undefined, 'fx');
      say(pick(['Richtig!', 'Genau!', 'Toll!', 'Super!']));
      await wait(1100);
      busy.current = false;
      setRight(null);
      setSel(null);
      missed.current = false;
      if (i + 1 >= total) onFinish(firstTry.current / total);
      else {
        setI(i + 1);
        setRound(make(level, i + 1));
      }
    } else {
      missed.current = true;
      setWrong(k);
      say(pick(['Fast! Hör noch einmal.', 'Probier es noch einmal.', 'Hmm, hör noch mal genau hin.']));
      window.setTimeout(() => setWrong((w) => (w === k ? null : w)), 900);
    }
  };

  const tap = (o: Option) => {
    if (round.confirm) {
      setSel(o.key);
      o.preview?.();
    } else void choose(o.key);
  };

  return (
    <div className="choicegame">
      <div className="gameprog" aria-label={`Runde ${i + 1} von ${total}`}>
        {Array.from({ length: total }, (_, n) => <i key={n} className={n < i ? 'done' : n === i ? 'cur' : ''} />)}
      </div>
      <div className="prompt">
        <button className="bigplay" onClick={replay} aria-label="Noch einmal anhören"><Icon name="speaker" size={44} /></button>
        <p>{round.prompt}</p>
      </div>
      {round.extra}
      {round.render ? round.render((k) => void choose(k), wrong) : (
        <div className={`options n${round.options.length}`}>
          {round.options.map((o) => (
            <button key={o.key} onClick={() => tap(o)}
              className={`option ${wrong === o.key ? 'wrong' : ''} ${right === o.key ? 'right' : ''} ${sel === o.key ? 'sel' : ''}`}>
              {o.pic}
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      )}
      {round.confirm && (
        <button className="chip primary confirm" disabled={!sel} onClick={() => sel && void choose(sel)}><Icon name="check" />Das passt!</button>
      )}
    </div>
  );
}

/* ================================================================
 * 1 Instrumente erkennen
 * ================================================================ */
const GUESS: InstrumentId[] = ['klavier', 'gitarre', 'geige', 'harfe', 'trompete', 'floete', 'saxophon', 'schlagzeug', 'xylophon', 'ebass', 'ukulele'];
const EASY: InstrumentId[] = ['klavier', 'gitarre', 'trompete', 'schlagzeug', 'geige', 'floete', 'xylophon'];

function InstrumentGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    const pool = level === 'entdecker' ? EASY : GUESS;
    const n = level === 'entdecker' ? 3 : 4;
    const ans = pick(pool);
    let others = shuffle(pool.filter((x) => x !== ans));
    // Entdecker: Antworten aus verschiedenen Familien (leichter unterscheidbar)
    if (level === 'entdecker') others = others.filter((x) => FAMILY_OF[x] !== FAMILY_OF[ans]);
    // Komponist: bevorzugt aus derselben Familie (schwerer)
    if (level === 'komponist') others.sort((a, b) => Number(FAMILY_OF[b] === FAMILY_OF[ans]) - Number(FAMILY_OF[a] === FAMILY_OF[ans]));
    const opts = shuffle([ans, ...others.slice(0, n - 1)]);
    return {
      prompt: 'Welches Instrument hörst du?',
      play: () => { audio.unlock(); signature(ans); },
      options: opts.map((x) => ({ key: x, label: INSTRUMENT_NAMES[x], pic: <InstrumentArt id={x} /> })),
      answer: ans,
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 2 Hoch oder tief
 * ================================================================ */
function HighLowGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    if (level === 'entdecker') {
      const high = Math.random() < 0.5;
      const m = high ? pick([84, 86, 88, 91]) : pick([36, 38, 40, 43]);
      return {
        prompt: 'Hoch wie ein Vogel oder tief wie ein Bär?',
        play: () => playSeq('klavier', [{ midi: m, beats: 1 }, { midi: m, beats: 1.5 }], 90),
        options: [{ key: 'hoch', label: 'Hoch', pic: <Pic id="vogel" /> }, { key: 'tief', label: 'Tief', pic: <Pic id="baer" /> }],
        answer: high ? 'hoch' : 'tief',
      };
    }
    const a = 55 + Math.floor(Math.random() * 14);
    const same = level === 'komponist' && Math.random() < 0.2;
    const dist = level === 'musiker' ? 3 + Math.floor(Math.random() * 6) : 1 + Math.floor(Math.random() * 4);
    const up = Math.random() < 0.5;
    const b = same ? a : a + (up ? dist : -dist);
    const opts: Option[] = [{ key: 'hoch', label: 'Höher', pic: <Pic id="hoch" /> }, { key: 'tief', label: 'Tiefer', pic: <Pic id="tief" /> }];
    if (level === 'komponist') opts.push({ key: 'gleich', label: 'Gleich', pic: <Pic id="gleich" /> });
    return {
      prompt: 'Ist der zweite Ton höher oder tiefer als der erste?',
      play: () => playSeq('klavier', [{ midi: a, beats: 1 }, { midi: b, beats: 1.5 }], 80),
      options: opts,
      answer: same ? 'gleich' : up ? 'hoch' : 'tief',
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 3 Familien sortieren
 * ================================================================ */
function FamilyGame(p: GameProps) {
  const make = useCallback((): Round => {
    const ans = pick(GUESS);
    const fam = FAMILY_OF[ans];
    return {
      prompt: `Zu welcher Familie gehört ${ans === 'floete' ? 'die Querflöte' : INSTRUMENT_NAMES[ans]}?`,
      play: () => { audio.unlock(); signature(ans); },
      extra: <div className="gamestage"><InstrumentArt id={ans} title={INSTRUMENT_NAMES[ans]} /></div>,
      options: (Object.keys(FAMILIES) as FamilyId[]).map((f) => ({
        key: f, label: FAMILIES[f].name,
        pic: <span className="famdot" style={{ background: FAMILIES[f].color }}><InstrumentArt id={FAMILIES[f].instruments[0]} /></span>,
      })),
      answer: fam,
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 4 Melodie nachspielen
 * ================================================================ */
function MelodyGame({ level, aids, onFinish }: GameProps) {
  const bars = useMemo(() => (level === 'entdecker' ? [72, 74, 76, 79, 81] : scaleNotes(72, 'dur').concat(84)), [level]);
  const len = level === 'entdecker' ? 3 : level === 'musiker' ? 4 : 5;
  const total = ROUNDS[level];
  const [round, setRound] = useState(0);
  const makeMel = useCallback(() => {
    const m = [pick(bars.slice(0, 3))];
    while (m.length < len + Math.floor(round / 3)) {
      const idx = bars.indexOf(m[m.length - 1]);
      const step = pick([-2, -1, 1, 1, 2]);
      m.push(bars[Math.max(0, Math.min(bars.length - 1, idx + step))]);
    }
    return m;
  }, [bars, len, round]);
  const [mel, setMel] = useState<number[]>(makeMel);
  const [pos, setPos] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const first = useRef(0);
  const missed = useRef(false);
  const showLit = level !== 'komponist' || aids.hints;

  const play = useCallback(async () => {
    setListening(true);
    setPos(0);
    const s = await playSeq('xylophon', mel.map((m) => ({ midi: m, beats: 1 })), 96, (i) => setLit(i === null ? null : mel[i]));
    await s.done;
    setListening(false);
  }, [mel]);

  useEffect(() => {
    const t = setTimeout(() => void play(), 600);
    return () => clearTimeout(t);
  }, [play]);

  const hitBar = async (m: number) => {
    if (listening) return;
    startNote('xylophon', m, { vel: 0.8, owner: 'learn' });
    if (m === mel[pos]) {
      if (pos + 1 >= mel.length) {
        if (!missed.current) first.current++;
        missed.current = false;
        say(pick(['Richtig nachgespielt!', 'Genau so!', 'Super!']));
        await wait(1000);
        if (round + 1 >= total) return onFinish(first.current / total);
        setRound(round + 1);
        setMel(makeMel());
      } else setPos(pos + 1);
    } else {
      missed.current = true;
      setPos(0);
      say('Fast! Fang noch einmal von vorne an.');
    }
  };

  return (
    <div className="choicegame">
      <div className="gameprog">{Array.from({ length: total }, (_, n) => <i key={n} className={n < round ? 'done' : n === round ? 'cur' : ''} />)}</div>
      <div className="prompt">
        <button className="bigplay" onClick={() => void play()} aria-label="Melodie anhören"><Icon name="speaker" size={44} /></button>
        <p>{listening ? 'Hör gut zu …' : `Jetzt du! (${pos} von ${mel.length})`}</p>
      </div>
      <div className="echodots">{mel.map((m, n) => <i key={n} className={n < pos ? 'done' : ''} style={n < pos && aids.colors ? { background: colorOf(m) } : undefined} />)}</div>
      <div className="gamebars">
        {bars.map((m, n) => (
          <button key={m} className={`gbar ${showLit && lit === m ? 'lit' : ''}`} onPointerDown={() => void hitBar(m)}
            style={{ ['--c' as string]: aids.colors ? colorOf(m) : '#b98a52', height: `${92 - n * (40 / bars.length)}%` }} aria-label={helmholtz(m)}>
            {aids.names && <em>{helmholtz(m - 12).replace(/[¹²']/g, '')}</em>}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================================================================
 * 5 Rhythmus nachklopfen
 * ================================================================ */
const RHYTHMS: Record<Level, number[][]> = {
  entdecker: [[1, 1, 2], [2, 1, 1], [1, 1, 1, 1], [1, 2, 1], [2, 2]],
  musiker: [[1, 0.5, 0.5, 2], [0.5, 0.5, 1, 1, 1], [1, 1, 0.5, 0.5, 1], [1.5, 0.5, 2], [1, 0.5, 0.5, 1, 1]],
  komponist: [[0.5, 0.5, 0.5, 0.5, 1, 1], [1.5, 0.5, 1, 1], [0.5, 1, 0.5, 2], [0.75, 0.25, 1, 1, 1], [1, 0.5, 0.5, 0.5, 0.5, 1]],
};

/** Vergleicht Abstände relativ (Tempo frei): mittlere Abweichung der normierten Abstände. */

function RhythmGame({ level, onFinish }: GameProps) {
  const total = ROUNDS[level];
  const [round, setRound] = useState(0);
  const order = useMemo(() => shuffle(RHYTHMS[level]), [level]);
  const pat = order[round % order.length];
  const [taps, setTaps] = useState<number[]>([]);
  const [listening, setListening] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);
  const [hit, setHit] = useState(false);
  const first = useRef(0);
  const missed = useRef(false);
  const idle = useRef<number | null>(null);
  const tol = level === 'entdecker' ? 0.14 : level === 'musiker' ? 0.09 : 0.065;

  const play = useCallback(async () => {
    setListening(true);
    setTaps([]);
    const s = await playSeq('schlagzeug', pat.map((b) => ({ midi: 39, beats: b, vel: 0.85 })), 90, setBeat);
    await s.done;
    setListening(false);
  }, [pat]);

  useEffect(() => {
    const t = setTimeout(() => void play(), 600);
    return () => clearTimeout(t);
  }, [play]);

  const evaluate = useCallback(async (ts: number[]) => {
    const err = rhythmError(pat, ts);
    if (err <= tol) {
      if (!missed.current) first.current++;
      missed.current = false;
      say(pick(['Genau im Rhythmus!', 'Super getrommelt!', 'Richtig!']));
      await wait(1100);
      setTaps([]);
      if (round + 1 >= total) onFinish(first.current / total);
      else setRound(round + 1);
    } else {
      missed.current = true;
      say(ts.length !== pat.length ? `Das waren ${ts.length} Schläge. Hör noch mal genau hin.` : 'Fast! Hör noch einmal zu und trommle mit.');
      setTaps([]);
    }
  }, [pat, tol, round, total, onFinish]);

  const tap = () => {
    if (listening) return;
    startNote('schlagzeug', 38, { vel: 0.8, owner: 'learn' });
    setHit(true);
    window.setTimeout(() => setHit(false), 90);
    const now = performance.now() / 1000;
    const ts = [...taps, now];
    setTaps(ts);
    if (idle.current) clearTimeout(idle.current);
    if (ts.length >= pat.length) void evaluate(ts);
    else idle.current = window.setTimeout(() => void evaluate(ts), 2600);
  };
  useEffect(() => () => { if (idle.current) clearTimeout(idle.current); }, []);

  return (
    <div className="choicegame">
      <div className="gameprog">{Array.from({ length: total }, (_, n) => <i key={n} className={n < round ? 'done' : n === round ? 'cur' : ''} />)}</div>
      <div className="prompt">
        <button className="bigplay" onClick={() => void play()} aria-label="Rhythmus anhören"><Icon name="speaker" size={44} /></button>
        <p>{listening ? 'Hör gut zu …' : 'Jetzt du! Trommle nach.'}</p>
      </div>
      <div className="rhythmline" aria-hidden="true">
        {pat.map((b, n) => <i key={n} className={`${beat === n ? 'on' : ''} ${n < taps.length ? 'done' : ''}`} style={{ flexGrow: b }} />)}
      </div>
      <button className={`drumpad ${hit ? 'hit' : ''}`} onPointerDown={tap} disabled={listening} aria-label="Trommel"><Pic id="trommel" /></button>
    </div>
  );
}

/* ================================================================
 * 6 Noten zu Tasten
 * ================================================================ */
function NoteKeyGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    const pool = level === 'entdecker' ? [60, 62, 64, 65, 67] : level === 'musiker' ? [60, 62, 64, 65, 67, 69, 71, 72] : [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 74, 76, 77, 79];
    const ans = pick(pool);
    const hi = level === 'komponist' ? 79 : 72;
    return {
      prompt: 'Welche Taste gehört zu dieser Note?',
      play: () => playNote('klavier', ans, { dur: 1.2 }),
      options: [],
      answer: String(ans),
      extra: <div className="gamestaff"><Staff notes={[{ midi: ans, beats: 4 }]} colors={p.aids.colors} names={false} height={150} width={220} /></div>,
      render: (choose) => (
        <div className="gamekeys">
          <Keyboard from={60} to={hi} colors={p.aids.colors} names={level === 'entdecker' || p.aids.names}
            onDown={(m, v) => { startNote('klavier', m, { vel: v, dur: 0.8, owner: 'learn' }); choose(String(m)); }} onUp={() => undefined} />
        </div>
      ),
    };
  }, [p.aids.colors, p.aids.names]);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 7 Tempo
 * ================================================================ */
const JAKOB = [60, 62, 64, 60, 60, 62, 64, 60];
function TempoGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    const seq = JAKOB.map((m) => ({ midi: m + 12, beats: 1 }));
    if (level === 'komponist') {
      const terms: [string, string, number][] = [['adagio', 'Adagio (langsam)', 60], ['moderato', 'Moderato (mäßig)', 100], ['allegro', 'Allegro (schnell)', 152]];
      const ans = pick(terms);
      return {
        prompt: 'Welche Tempobezeichnung passt?',
        play: () => playSeq('xylophon', seq, ans[2]),
        options: terms.map(([k, l]) => ({ key: k, label: l })),
        answer: ans[0],
      };
    }
    const fast = Math.random() < 0.5;
    return {
      prompt: 'Schnell wie ein Hase oder langsam wie eine Schnecke?',
      play: () => playSeq('xylophon', seq, fast ? (level === 'entdecker' ? 170 : 140) : (level === 'entdecker' ? 56 : 70)),
      options: [{ key: 'schnell', label: 'Schnell', pic: <Pic id="hase" /> }, { key: 'langsam', label: 'Langsam', pic: <Pic id="schnecke" /> }],
      answer: fast ? 'schnell' : 'langsam',
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 8 Kurz oder lang
 * ================================================================ */
function ShortLongGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    if (level === 'entdecker') {
      const long = Math.random() < 0.5;
      const m = pick([72, 74, 76, 79]);
      return {
        prompt: 'War der Ton kurz oder lang?',
        play: () => playSeq('floete', [{ midi: m, beats: long ? 4 : 0.25 }], 80),
        options: [{ key: 'kurz', label: 'Kurz', pic: <Pic id="kurz" /> }, { key: 'lang', label: 'Lang', pic: <Pic id="lang" /> }],
        answer: long ? 'lang' : 'kurz',
      };
    }
    const n = level === 'musiker' ? 3 : 4;
    const which = Math.floor(Math.random() * n);
    const seq = Array.from({ length: n }, (_, i) => ({ midi: [72, 74, 76, 77][i], beats: i === which ? 3 : level === 'musiker' ? 0.5 : 1.25 }));
    return {
      prompt: 'Welcher Ton war der lange?',
      play: () => playSeq('floete', seq, 90),
      options: seq.map((_, i) => ({ key: String(i), label: `${i + 1}. Ton` })),
      answer: String(which),
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 9 Akkorde
 * ================================================================ */
function ChordGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    const root = 55 + Math.floor(Math.random() * 10);
    if (level === 'entdecker') {
      const many = Math.random() < 0.5;
      return {
        prompt: 'Ein Ton oder viele Töne zusammen?',
        play: () => playSeq('klavier', [{ midi: many ? chordNotes(root, '') : root, beats: 3 }], 80),
        options: [{ key: '1', label: 'Ein Ton', pic: <Pic id="einer" /> }, { key: 'n', label: 'Viele Töne', pic: <Pic id="viele" /> }],
        answer: many ? 'n' : '1',
      };
    }
    if (level === 'musiker') {
      const n = 1 + Math.floor(Math.random() * 3);
      const notes = [root, root + 4, root + 7].slice(0, n);
      return {
        prompt: 'Wie viele Töne klingen zusammen?',
        play: () => playSeq('klavier', [{ midi: notes, beats: 3 }], 80),
        options: [{ key: '1', label: 'Einer', pic: <Pic id="einer" /> }, { key: '2', label: 'Zwei', pic: <Pic id="zwei" /> }, { key: '3', label: 'Drei', pic: <Pic id="drei" /> }],
        answer: String(n),
      };
    }
    const chords: [string, number][] = [['C', 48], ['F', 53], ['G', 55]];
    const ans = pick(chords);
    const v = (r: number) => chordNotes(r + 12, '');
    return {
      prompt: 'Welcher Akkord war das? (Zum Vergleich kannst du die Akkorde antippen.)',
      play: () => playSeq('klavier', [{ midi: [ans[1], ...v(ans[1])], beats: 3 }], 80),
      confirm: true,
      options: chords.map(([k, r]) => ({ key: k, label: `${k}-Dur`, preview: () => void playSeq('klavier', [{ midi: [r, ...v(r)], beats: 2 }], 80) })),
      answer: ans[0],
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 10 Dur oder Moll
 * ================================================================ */
function MajorMinorGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    const root = level === 'entdecker' ? 60 : 55 + Math.floor(Math.random() * 10);
    const major = Math.random() < 0.5;
    const type: ChordType = major ? '' : 'm';
    const n = chordNotes(root, type);
    const seq = level === 'komponist'
      ? n.map((m) => ({ midi: m, beats: 0.75 })).concat([{ midi: n[0] + 12, beats: 1.5 }])
      : [{ midi: n, beats: 2 }, ...n.map((m) => ({ midi: m, beats: 0.5 })), { midi: n, beats: 2 }];
    return {
      prompt: level === 'entdecker' ? 'Fröhlich wie die Sonne oder traurig wie Regen?' : 'Dur oder Moll?',
      play: () => playSeq('klavier', seq, 92),
      options: [{ key: 'dur', label: level === 'entdecker' ? 'Fröhlich' : 'Dur', pic: <Pic id="sonne" /> }, { key: 'moll', label: level === 'entdecker' ? 'Traurig' : 'Moll', pic: <Pic id="regen" /> }],
      answer: major ? 'dur' : 'moll',
    };
  }, []);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 11 Melodie ergänzen
 * ================================================================ */
function CompleteGame(p: GameProps) {
  const make = useCallback((level: Level): Round => {
    const songs = SONGS.filter((s) => s.level <= (level === 'entdecker' ? 1 : level === 'musiker' ? 2 : 3) && s.meter[1] === 4);
    const s = pick(songs);
    // erste Phrase: bis zum ersten Ton ≥ 2 Schläge oder 8 Töne
    const notes = s.notes.filter((n) => n.midi !== null);
    let end = notes.findIndex((n, i) => i >= 4 && n.beats >= 2);
    if (end < 0 || end > 10) end = Math.min(7, notes.length - 1);
    const phrase = notes.slice(0, end + 1);
    const last = phrase[phrase.length - 1].midi!;
    const cands = shuffle([last + 2, last - 2, last + 4, last - 3, last + 5].filter((x) => x !== last)).slice(0, level === 'entdecker' ? 1 : 2);
    const opts = shuffle([last, ...cands]);
    const body = phrase.slice(0, -1).map((n) => ({ midi: n.midi! + 12, beats: n.beats }));
    const withEnd = (m: number) => [...body, { midi: m + 12, beats: 2 }];
    const labels = ['Ton A', 'Ton B', 'Ton C'];
    return {
      prompt: `„${s.title}“ hört zu früh auf. Tippe die Töne an und hör, welcher passt.`,
      play: () => playSeq('xylophon', body, s.bpm),
      confirm: true,
      options: opts.map((m, i) => ({
        key: String(m), label: labels[i],
        pic: <span className="ndot" style={{ background: p.aids.colors ? colorOf(m) : '#9aa7b0' }} />,
        preview: () => { audio.stopOwner('learn'); void playSeq('xylophon', withEnd(m), s.bpm * 1.15); },
      })),
      answer: String(last),
    };
  }, [p.aids.colors]);
  return <ChoiceGame {...p} make={make} />;
}

/* ================================================================
 * 12 Rhythmus erfinden (kreativ, kein Richtig/Falsch)
 * ================================================================ */
const ROWS: [number, string][] = [[49, 'Becken'], [42, 'Hi-Hat'], [38, 'Snare'], [39, 'Klatschen'], [36, 'Bassdrum']];
const loopT = new Transport();
loopT.owner = 'game-loop';

function BuildGame({ level, onFinish }: GameProps) {
  const steps = level === 'entdecker' ? 8 : 16;
  const rows = useMemo(() => (level === 'entdecker' ? ROWS.filter((r) => r[0] !== 49) : ROWS), [level]);
  const [grid, setGrid] = useState<Record<string, boolean>>({ '36-0': true });
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(96);
  const [pos, setPos] = useState(-1);
  const gridRef = useRef(grid);
  gridRef.current = grid;
  const div = steps === 8 ? 2 : 4;

  useEffect(() => {
    loopT.setSource({
      length: () => steps / div,
      events: (from, to) => {
        const out = [];
        for (let s = Math.ceil(from * div - 1e-6); s < to * div; s++) {
          const st = ((s % steps) + steps) % steps;
          for (const [n] of rows) if (gridRef.current[`${n}-${st}`]) out.push({ beat: s / div, dur: 0.25, play: (w: number) => startNote('schlagzeug', n, { when: w, vel: st % div === 0 ? 0.85 : 0.6, owner: 'game-loop' }) });
        }
        return out;
      },
    });
    return () => loopT.stop();
  }, [steps, div, rows]);

  // Abspielkopf folgt der Audiouhr (requestAnimationFrame), nicht dem Timer
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const f = () => {
      const b = loopT.position;
      setPos(b < 0 ? -1 : Math.floor(b * div) % steps);
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [playing, div, steps]);

  useEffect(() => { loopT.setBpm(bpm); }, [bpm]);

  const toggle = (n: number, s: number) => {
    const k = `${n}-${s}`;
    setGrid((g) => ({ ...g, [k]: !g[k] }));
    if (!grid[k]) startNote('schlagzeug', n, { vel: 0.75, owner: 'learn' });
  };
  const count = Object.values(grid).filter(Boolean).length;

  return (
    <div className="buildgame">
      <div className="row">
        <button className="chip primary" onClick={() => { if (playing) { loopT.stop(); setPlaying(false); setPos(-1); } else { loopT.bpm = bpm; loopT.loop = true; loopT.play(); setPlaying(true); } }}>
          <Icon name={playing ? 'stop' : 'play'} />{playing ? 'Stopp' : 'Abspielen'}
        </button>
        <label className="tempo"><Icon name="tempo" />Tempo <input type="range" min={60} max={150} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /> {bpm}</label>
        <button className="chip" onClick={() => setGrid({})}>Alles löschen</button>
        <div className="grow" />
        <button className="chip primary" disabled={count < 4} onClick={() => { loopT.stop(); onFinish(1); }}><Icon name="check" />Fertig!</button>
      </div>
      <div className="stepgrid" style={{ ['--steps' as string]: steps }}>
        {rows.map(([n, name]) => (
          <div key={n} className="steprow">
            <span className="stepname">{name}</span>
            {Array.from({ length: steps }, (_, s) => (
              <button key={s} className={`step ${grid[`${n}-${s}`] ? 'on' : ''} ${pos === s ? 'cur' : ''} ${s % div === 0 ? 'beat' : ''}`}
                onClick={() => toggle(n, s)} aria-pressed={!!grid[`${n}-${s}`]} aria-label={`${name}, Schritt ${s + 1}`} />
            ))}
          </div>
        ))}
      </div>
      {count < 4 && <p className="muted">Setze mindestens vier Schläge, dann kannst du „Fertig“ drücken. Hier gibt es kein Falsch!</p>}
    </div>
  );
}

const VIEWS: Record<string, (p: GameProps) => ReactNode> = {
  instrumente: InstrumentGame,
  hochtief: HighLowGame,
  familien: FamilyGame,
  melodie: MelodyGame,
  rhythmus: RhythmGame,
  notentasten: NoteKeyGame,
  tempo: TempoGame,
  kurzlang: ShortLongGame,
  akkorde: ChordGame,
  durmoll: MajorMinorGame,
  ergaenzen: CompleteGame,
  rhythmusbauen: BuildGame,
};
