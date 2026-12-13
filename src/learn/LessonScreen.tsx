import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, useProfile, withBadge } from '../app/state';
import { navigate } from '../app/router';
import { LESSON_BY_ID, LESSONS, type Lesson, type Step } from './lessons';
import { Back, Loader, SayButton } from '../ui/common';
import { useInstruments } from '../ui/touch';
import { say } from '../app/speech';
import { Pic } from '../ui/Pics';
import { Icon } from '../ui/Icon';
import { Keyboard } from '../instruments/Keyboard';
import { audio } from '../audio/engine';
import { startNote, type InstrumentId } from '../audio/instruments';
import { metronome } from '../audio/backing';
import { playSeq, pick, wait } from './sound';

export default function LessonScreen({ id }: { id?: string }) {
  const l = id ? LESSON_BY_ID[id] : undefined;
  useEffect(() => {
    if (!l) navigate('/schule', true);
  }, [l]);
  return l ? <LessonRun key={l.id} lesson={l} /> : null;
}

function LessonRun({ lesson }: { lesson: Lesson }) {
  const p = useProfile();
  const { update, toast } = useApp();
  const saved = p.progress.lessons[lesson.id];
  const [step, setStep] = useState(() => (saved && !saved.done ? Math.min(saved.step, lesson.steps.length - 1) : 0));
  const [ok, setOk] = useState(false);
  const [finished, setFinished] = useState(false);
  const insts = Array.from(new Set<InstrumentId>(['klavier', 'schlagzeug', ...lesson.steps.flatMap((s) => ('inst' in s && s.inst ? [s.inst] : []))]));
  const load = useInstruments(insts);
  const s = lesson.steps[step];

  useEffect(() => () => audio.stopOwner('learn'), []);
  useEffect(() => {
    setOk(s.kind === 'info');
    if (load.ready) say(s.text);
  }, [step, s, load.ready]);

  const save = useCallback((n: number, done: boolean) => {
    update((pr) => {
      const lessons = { ...pr.progress.lessons, [lesson.id]: { step: n, done: done || !!pr.progress.lessons[lesson.id]?.done, at: Date.now() } };
      let x = { ...pr, progress: { ...pr.progress, lessons } };
      if (done) {
        x = withBadge(x, 'lektion-1');
        if (LESSONS.every((l) => lessons[l.id]?.done)) x = withBadge(x, 'lektionen-alle');
      }
      return x;
    });
  }, [lesson.id, update]);

  const next = () => {
    audio.stopOwner('learn');
    if (step + 1 >= lesson.steps.length) {
      save(0, true);
      setFinished(true);
      toast(`Stunde „${lesson.title}“ geschafft!`);
      say('Toll! Diese Stunde hast du geschafft.');
      void playSeq('xylophon', [{ midi: 72, beats: 0.5 }, { midi: 76, beats: 0.5 }, { midi: 79, beats: 0.5 }, { midi: 84, beats: 1.5 }], 140);
    } else {
      setStep(step + 1);
      save(step + 1, false);
    }
  };
  const prev = () => step > 0 && setStep(step - 1);

  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const nextLesson = LESSONS[idx + 1];

  return (
    <section className="screen learn lesson" style={{ ['--gc' as string]: lesson.color }}>
      <div className="bar">
        <Back to="/schule" label="Musikschule" />
        <h1 className="title">{idx + 1}. {lesson.title}</h1>
        <div className="grow" />
        {!finished && <span className="muted small">Schritt {step + 1} von {lesson.steps.length}</span>}
      </div>
      <div className="lessonprog">{lesson.steps.map((_, n) => <i key={n} className={finished || n < step ? 'done' : n === step ? 'cur' : ''} />)}</div>
      {!load.ready ? (
        load.error ? <div className="panel">Die Klänge fehlen ({load.error}).</div> : <Loader done={load.done} total={load.total} />
      ) : finished ? (
        <div className="panel gamedone">
          <h2>Geschafft!</h2>
          <p>Du hast die Stunde „{lesson.title}“ abgeschlossen: {lesson.goal}.</p>
          <div className="row">
            {nextLesson && <a className="chip primary" href={`#/stunde/${nextLesson.id}`}>Nächste Stunde: {nextLesson.title}</a>}
            <button className="chip" onClick={() => { setFinished(false); setStep(0); }}>Noch einmal</button>
            <a className="chip" href="#/schule">Zur Musikschule</a>
          </div>
        </div>
      ) : (
        <>
          <div className="lessonstep">
            <div className="stepsay">
              <p>{s.text}</p>
              <SayButton text={s.text} />
            </div>
            <StepView key={step} step={s} onOk={() => setOk(true)} />
          </div>
          <div className="lessonnav row">
            <button className="chip" onClick={prev} disabled={step === 0}><Icon name="back" />Zurück</button>
            <div className="grow" />
            {!ok && <button className="chip ghost" onClick={next}>Überspringen</button>}
            <button className={`chip ${ok ? 'primary pulse' : ''}`} onClick={next} disabled={!ok}>
              {step + 1 >= lesson.steps.length ? 'Abschließen' : 'Weiter'}<Icon name="next" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function StepView({ step, onOk }: { step: Step; onOk(): void }) {
  switch (step.kind) {
    case 'info': return <InfoStep step={step} />;
    case 'keys': return <KeysStep step={step} onOk={onOk} />;
    case 'choose': return <ChooseStep step={step} onOk={onOk} />;
    case 'pulse': return <PulseStep step={step} onOk={onOk} />;
    case 'free': return <FreeStep step={step} onOk={onOk} />;
  }
}

function InfoStep({ step }: { step: Extract<Step, { kind: 'info' }> }) {
  const play = useCallback(() => {
    if (step.demo && step.inst) { audio.stopOwner('learn'); void playSeq(step.inst, step.demo, step.bpm ?? 90); }
  }, [step]);
  useEffect(() => {
    const t = setTimeout(play, 700);
    return () => clearTimeout(t);
  }, [play]);
  return (
    <div className="stepbody info">
      {step.pic && <Pic id={step.pic} className="steppic" />}
      {step.demo && <button className="bigplay" onClick={play} aria-label="Klangbeispiel anhören"><Icon name="speaker" size={44} /></button>}
    </div>
  );
}

function KeysStep({ step, onOk }: { step: Extract<Step, { kind: 'keys' }>; onOk(): void }) {
  const p = useProfile();
  const aids = p.settings.aids;
  const t = step.task;
  const [pos, setPos] = useState(0);
  const [hits, setHits] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const held = useRef(new Map<number, ReturnType<typeof startNote>>());
  const chordTimer = useRef<number | null>(null);

  const success = () => {
    setDone(true);
    onOk();
    say(pick(['Super!', 'Richtig!', 'Toll gemacht!']));
  };

  const down = (m: number, v: number) => {
    held.current.get(m)?.release();
    held.current.set(m, startNote('klavier', m, { vel: v, owner: 'learn' }));
    if (done) return;
    if (t.type === 'sequence') {
      if (m === t.notes[pos] || (t.loose && m % 12 === t.notes[pos] % 12)) {
        if (pos + 1 >= t.notes.length) success();
        setPos(pos + 1);
      } else if (pos > 0 && m !== t.notes[pos - 1]) {
        say('Fast! Versuch es noch einmal.');
        setPos(0);
      }
    } else if (t.type === 'test') {
      if (t.test(m, v) && !hits.includes(m)) {
        const h = [...hits, m];
        setHits(h);
        if (h.length >= t.count) success();
      }
    } else {
      // Akkord: alle Töne gleichzeitig gehalten (kleines Zeitfenster für ungleichzeitige Finger)
      if (chordTimer.current) clearTimeout(chordTimer.current);
      chordTimer.current = window.setTimeout(() => {
        const now = [...held.current.keys()];
        if (t.notes.every((n) => now.includes(n))) success();
      }, 120);
    }
  };
  const up = (m: number) => {
    held.current.get(m)?.release();
    held.current.delete(m);
  };

  const nextKeys = done ? [] : t.type === 'sequence' && step.showNext ? [t.notes[pos]] : t.type === 'chord' && step.showNext ? t.notes : [];
  const progressText = t.type === 'sequence' ? `${Math.min(pos, t.notes.length)} von ${t.notes.length}` : t.type === 'test' ? `${hits.length} von ${t.count} ${t.label}` : '';

  return (
    <div className="stepbody keys">
      {progressText && <div className={`steptally ${done ? 'ok' : ''}`}>{done ? <><Icon name="check" /> Geschafft!</> : progressText}</div>}
      {t.type === 'chord' && done && <div className="steptally ok"><Icon name="check" /> Akkord geschafft!</div>}
      <div className="lessonkeys">
        <Keyboard from={step.from} to={step.to} colors={aids.colors} names={aids.names} naming={p.settings.naming}
          next={nextKeys} lit={t.type === 'test' ? hits : []} onDown={down} onUp={up} />
      </div>
    </div>
  );
}

function ChooseStep({ step, onOk }: { step: Extract<Step, { kind: 'choose' }>; onOk(): void }) {
  const [wrong, setWrong] = useState<string | null>(null);
  const [right, setRight] = useState(false);
  const play = useCallback(() => { audio.stopOwner('learn'); void playSeq(step.inst, step.play, step.bpm); }, [step]);
  useEffect(() => {
    const t = setTimeout(play, 700);
    return () => clearTimeout(t);
  }, [play]);
  return (
    <div className="stepbody choose">
      <button className="bigplay" onClick={play} aria-label="Noch einmal anhören"><Icon name="speaker" size={44} /></button>
      <div className={`options n${step.options.length}`}>
        {step.options.map((o) => (
          <button key={o.key} className={`option ${wrong === o.key ? 'wrong' : ''} ${right && o.key === step.answer ? 'right' : ''}`}
            onClick={() => {
              if (right) return;
              if (o.key === step.answer) { setRight(true); onOk(); say('Richtig!'); }
              else { setWrong(o.key); say('Hör noch einmal genau hin.'); }
            }}>
            {o.pic && <Pic id={o.pic} />}<span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Im Puls trommeln: Abweichung jedes Schlags vom nächsten Metronom-Schlag. */
function PulseStep({ step, onOk }: { step: Extract<Step, { kind: 'pulse' }>; onOk(): void }) {
  const [running, setRunning] = useState(false);
  const [good, setGood] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'off' | null>(null);
  const [beat, setBeat] = useState(-1);
  const done = good >= step.count;

  useEffect(() => {
    const off = metronome.onBeat((b) => setBeat(b));
    return () => { off(); metronome.stop(); };
  }, []);

  const start = () => {
    metronome.bpm = step.bpm;
    metronome.play();
    setRunning(true);
    setGood(0);
  };
  const stop = () => { metronome.stop(); setRunning(false); };

  const tap = () => {
    startNote('schlagzeug', 38, { vel: 0.8, owner: 'learn' });
    if (!running || done) return;
    const pos = metronome.position;
    const dev = Math.abs(pos - Math.round(pos)) * (60 / step.bpm);
    if (dev < 0.12) {
      setFlash('ok');
      const g = good + 1;
      setGood(g);
      if (g >= step.count) { onOk(); stop(); say('Super im Takt!'); }
    } else setFlash('off');
    window.setTimeout(() => setFlash(null), 150);
  };

  return (
    <div className="stepbody pulse">
      <div className="beatdots big">{[0, 1, 2, 3].map((b) => <i key={b} className={running && ((beat % 4) + 4) % 4 === b ? 'on' : ''} />)}</div>
      <div className="steptally">{done ? <><Icon name="check" /> Geschafft!</> : `${good} von ${step.count} Schlägen im Takt`}</div>
      <div className="row">
        {!running ? <button className="chip primary" onClick={start}><Icon name="metronome" />Metronom starten</button> : <button className="chip" onClick={stop}><Icon name="stop" />Stopp</button>}
      </div>
      <button className={`drumpad ${flash ?? ''}`} onPointerDown={tap} aria-label="Trommel"><Pic id="trommel" /></button>
    </div>
  );
}

function FreeStep({ step, onOk }: { step: Extract<Step, { kind: 'free' }>; onOk(): void }) {
  const p = useProfile();
  const [notes, setNotes] = useState<number[]>([]);
  const [lit, setLit] = useState<number[]>([]);
  const held = useRef(new Map<number, ReturnType<typeof startNote>>());
  const full = notes.length >= step.count;
  const playBack = useCallback(async (ns: number[]) => {
    await wait(400);
    const s = await playSeq('klavier', ns.map((m, i) => ({ midi: m, beats: i === ns.length - 1 ? 2 : 1 })), 100, (i) => setLit(i === null ? [] : [ns[i]]));
    await s.done;
  }, []);
  const down = (m: number, v: number) => {
    held.current.set(m, startNote('klavier', m, { vel: v, owner: 'learn' }));
    if (full) return;
    const ns = [...notes, m];
    setNotes(ns);
    if (ns.length >= step.count) {
      onOk();
      say(ns[ns.length - 1] % 12 === 0 ? 'Wunderschön, und mit C am Schluss klingt sie fertig! Hör mal.' : 'Schön! Hör mal, so klingt deine Melodie.');
      void playBack(ns);
    }
  };
  return (
    <div className="stepbody keys">
      <div className="steptally">{full ? 'Deine Melodie' : `${notes.length} von ${step.count} Tönen`}</div>
      <div className="row">
        {full && <button className="chip primary" onClick={() => void playBack(notes)}><Icon name="play" />Noch einmal anhören</button>}
        {full && <button className="chip" onClick={() => setNotes([])}>Neue Melodie</button>}
      </div>
      <div className="lessonkeys">
        <Keyboard from={step.from} to={step.to} colors={p.settings.aids.colors} names={p.settings.aids.names} naming={p.settings.naming} lit={lit}
          onDown={down} onUp={(m) => { held.current.get(m)?.release(); held.current.delete(m); }} />
      </div>
    </div>
  );
}
