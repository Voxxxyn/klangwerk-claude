import { useEffect, useRef, useState } from 'react';
import { useAward, useProfile } from '../app/state';
import { Back, Loader, SayButton } from '../ui/common';
import { useInstruments, useSurface } from '../ui/touch';
import { Icon } from '../ui/Icon';
import { InstrumentArt } from '../ui/Art';
import { Keyboard } from '../instruments/Keyboard';
import { audio, type Voice } from '../audio/engine';
import { startNote } from '../audio/instruments';
import { colorOf, helmholtz, scaleNotes } from '../music/theory';
import { startBacking, stopBacking } from '../audio/backing';

/**
 * Duett: Zwei Kinder spielen gleichzeitig auf einem iPad. Im Querformat
 * nebeneinander, im Hochformat gegenüber (obere Hälfte gedreht).
 * Jede Hälfte hat eine eigene Mehrfinger-Spielfläche.
 */
type DuetInst = 'klavier' | 'xylophon' | 'schlagzeug' | 'harfe' | 'ebass';
const CHOICES: DuetInst[] = ['klavier', 'xylophon', 'harfe', 'schlagzeug', 'ebass'];
const NAMES: Record<DuetInst, string> = { klavier: 'Klavier', xylophon: 'Xylophon', harfe: 'Harfe', schlagzeug: 'Schlagzeug', ebass: 'E-Bass' };

export default function DuetScreen() {
  const award = useAward();
  const [a, setA] = useState<DuetInst>('xylophon');
  const [b, setB] = useState<DuetInst>('schlagzeug');
  const [groove, setGroove] = useState(false);
  const load = useInstruments([a, b]);
  const played = useRef({ a: false, b: false });

  const onPlay = (side: 'a' | 'b') => {
    if (played.current[side]) return;
    played.current[side] = true;
    if (played.current.a && played.current.b) award('duett');
  };

  useEffect(() => {
    if (groove) void startBacking({ bpm: 96, piano: false });
    else stopBacking();
    return () => stopBacking();
  }, [groove]);
  useEffect(() => () => { audio.stopOwner('duet-a'); audio.stopOwner('duet-b'); }, []);

  return (
    <section className="screen buehne duet full">
      <div className="bar duetbar">
        <Back to="/orchester" label="Orchester" />
        <h1 className="title">Duett</h1>
        <SayButton text="Spielt zu zweit! Jede von euch sucht sich ein Instrument aus. Ihr könnt gleichzeitig spielen." />
        <div className="grow" />
        <button className={`chip ${groove ? 'on' : ''}`} aria-pressed={groove} onClick={() => setGroove(!groove)}><Icon name="metronome" />Begleitband</button>
      </div>
      {!load.ready ? (load.error ? <div className="panel">Klänge fehlen ({load.error}).</div> : <Loader done={load.done} total={load.total} />) : (
        <div className="duethalves">
          <Half side="b" inst={b} setInst={setB} onPlay={() => onPlay('b')} flipped />
          <Half side="a" inst={a} setInst={setA} onPlay={() => onPlay('a')} />
        </div>
      )}
      <p className="muted small duethint">Tipp: Im Querformat sitzt ihr nebeneinander, im Hochformat euch gegenüber.</p>
    </section>
  );
}

function Half({ side, inst, setInst, onPlay, flipped = false }: { side: 'a' | 'b'; inst: DuetInst; setInst(i: DuetInst): void; onPlay(): void; flipped?: boolean }) {
  const p = useProfile();
  const owner = `duet-${side}`;
  return (
    <div className={`half h-${side} ${flipped ? 'flipped' : ''}`}>
      <div className="halfpick" role="group" aria-label={`Instrument Spieler ${side === 'a' ? 1 : 2}`}>
        {CHOICES.map((c) => (
          <button key={c} className={`pickbtn ${c === inst ? 'on' : ''}`} aria-pressed={c === inst} onClick={() => setInst(c)} aria-label={NAMES[c]}>
            <InstrumentArt id={c} />
          </button>
        ))}
      </div>
      <div className="halfplay">
        {inst === 'klavier' ? (
          <Keyboard from={60} to={76} colors={p.settings.aids.colors} names={p.settings.aids.names}
            onDown={(m, v) => { onPlay(); pianoDown(owner, m, v); }} onUp={(m) => pianoUp(owner, m)} />
        ) : inst === 'schlagzeug' ? <DrumPads owner={owner} onPlay={onPlay} /> : <Bars inst={inst} owner={owner} onPlay={onPlay} />}
      </div>
    </div>
  );
}

const held = new Map<string, Voice | null>();
function pianoDown(owner: string, m: number, v: number) {
  held.get(`${owner}${m}`)?.release();
  held.set(`${owner}${m}`, startNote('klavier', m, { vel: v, owner }));
}
function pianoUp(owner: string, m: number) {
  held.get(`${owner}${m}`)?.release();
  held.delete(`${owner}${m}`);
}

function Bars({ inst, owner, onPlay }: { inst: 'xylophon' | 'harfe' | 'ebass'; owner: string; onPlay(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const base = inst === 'ebass' ? 36 : inst === 'harfe' ? 60 : 72;
  const notes = inst === 'ebass' ? scaleNotes(base, 'pentatonik', 1) : scaleNotes(base, 'dur', 1);
  useSurface(ref, {
    glide: inst !== 'ebass',
    down(el) {
      const m = Number((el as HTMLElement).dataset.m);
      startNote(inst, m, { vel: 0.8, owner, dur: inst === 'harfe' ? 2.5 : 1.2 });
      onPlay();
      return m;
    },
  });
  return (
    <div ref={ref} className={`duetbars play-surface d-${inst}`}>
      {notes.map((m, i) => (
        <div key={m} data-hit data-m={m} className="dbar" style={{ ['--c' as string]: colorOf(m), height: inst === 'xylophon' ? `${96 - i * 5}%` : undefined }} aria-label={helmholtz(m)} />
      ))}
    </div>
  );
}

const PADS: [number, string, string][] = [[49, 'Becken', '#e0a526'], [42, 'Hi-Hat', '#27b0bf'], [38, 'Snare', '#e2694a'], [45, 'Tom', '#9a87d6'], [39, 'Klatschen', '#e2559e'], [36, 'Bassdrum', '#3f9a5a']];
function DrumPads({ owner, onPlay }: { owner: string; onPlay(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  useSurface(ref, {
    down(el) {
      startNote('schlagzeug', Number((el as HTMLElement).dataset.m), { vel: 0.85, owner });
      onPlay();
      return 1;
    },
  });
  return (
    <div ref={ref} className="duetpads play-surface">
      {PADS.map(([m, n, c]) => <div key={m} data-hit data-m={m} className="dpad" style={{ ['--c' as string]: c }}>{n}</div>)}
    </div>
  );
}

