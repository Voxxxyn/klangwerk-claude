import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp, useProfile } from '../app/state';
import { Back, Loader, SayButton, Seg } from '../ui/common';
import { useInstruments } from '../ui/touch';
import { Icon } from '../ui/Icon';
import { Pic } from '../ui/Pics';
import { Staff } from '../ui/Staff';
import { Keyboard } from '../instruments/Keyboard';
import { audio } from '../audio/engine';
import { startNote } from '../audio/instruments';
import { click } from '../audio/transport';
import { playSeq, type SeqNote } from './sound';
import {
  CHORD_TYPES, DYNAMICS, INTERVALS, NOTE_VALUES, PC_NAMES_FLAT, PC_NAMES_SHARP, SCALES, SOLFEGE, TEMPO_TERMS,
  chordNotes, chordSymbol, helmholtz, hz, isBlack, pc, scaleNotes, staffStep, tempoTerm, type ChordType, type ScaleId,
} from '../music/theory';

interface Topic { id: string; title: string; group: string; short: string; more: string; Widget: () => ReactNode }

/* ---------------------------------------------------------------- Widgets */

function Tonhoehe() {
  const [m, setM] = useState(60);
  const pos = (m - 36) / 60;
  return (
    <div className="tw">
      <div className="pitchscene">
        <Pic id="baer" className="pp low" />
        <div className="pitchtrack"><i style={{ bottom: `${pos * 100}%` }} /></div>
        <Pic id="vogel" className="pp high" />
      </div>
      <input className="wide" type="range" min={36} max={96} value={m} aria-label="Tonhöhe"
        onChange={(e) => setM(Number(e.target.value))} onPointerUp={() => void playSeq('klavier', [{ midi: m, beats: 1.5 }], 80)} />
      <div className="row">
        <button className="chip primary" onClick={() => void playSeq('klavier', [{ midi: m, beats: 1.5 }], 80)}><Icon name="play" />Anhören</button>
        <span className="readout">{helmholtz(m)} · {hz(m).toFixed(0).replace('.', ',')} Schwingungen pro Sekunde (Hz)</span>
      </div>
    </div>
  );
}

function Notennamen() {
  const p = useProfile();
  const [naming, setNaming] = useState<'de' | 'solmisation'>(p.settings.naming);
  const [last, setLast] = useState<number | null>(null);
  return (
    <div className="tw">
      <Seg<'de' | 'solmisation'> label="Benennung" value={naming} onChange={setNaming} options={[['de', 'C D E …'], ['solmisation', 'do re mi …']]} />
      <div className="twkeys"><Keyboard from={60} to={72} colors names naming={naming} onDown={(x, v) => { setLast(x); startNote('klavier', x, { vel: v, dur: 1, owner: 'learn' }); }} onUp={() => undefined} /></div>
      {last !== null && (
        <p className="readout">
          {isBlack(last) ? <>Diese Taste hat zwei Namen: <b>{PC_NAMES_SHARP[pc(last)]}</b> (mit Kreuz ♯ erhöht) oder <b>{PC_NAMES_FLAT[pc(last)]}</b> (mit ♭ erniedrigt).</> : <>Das ist <b>{PC_NAMES_SHARP[pc(last)]}</b> – Silbe „{SOLFEGE[pc(last)]}“.</>}
          {pc(last) === 10 && ' Im Deutschen heißt das erniedrigte H einfach „B“.'}
          {pc(last) === 11 && ' Achtung: Im Englischen heißt dieser Ton „B“, im Deutschen „H“.'}
        </p>
      )}
    </div>
  );
}

function placeText(m: number) {
  const s = staffStep(m).step;
  if (s < -2) return 'unter dem System mit Hilfslinien';
  if (s === -2) return 'auf einer Hilfslinie unter dem System';
  if (s > 10) return 'über dem System mit Hilfslinien';
  if (s === 10) return 'auf einer Hilfslinie über dem System';
  if (s === -1) return 'unter der untersten Linie';
  if (s === 9) return 'über der obersten Linie';
  return s % 2 === 0 ? `auf der ${s / 2 + 1}. Linie` : `im ${(s + 1) / 2}. Zwischenraum`;
}

function Notensystem() {
  const [m, setM] = useState(64);
  const whites = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
  return (
    <div className="tw">
      <div className="twstaff"><Staff notes={[{ midi: m, beats: 4 }]} colors names height={160} width={260} /></div>
      <p className="readout"><b>{helmholtz(m)}</b> steht {placeText(m)}.</p>
      <div className="notebtns">
        {whites.map((x) => <button key={x} className={`chip sm ${x === m ? 'on' : ''}`} onClick={() => { setM(x); startNote('klavier', x, { dur: 1, owner: 'learn' }); }}>{helmholtz(x)}</button>)}
      </div>
    </div>
  );
}

function Violinschluessel() {
  return (
    <div className="tw">
      <div className="twstaff"><Staff notes={[{ midi: 67, beats: 4, active: true }]} colors names height={160} width={220} /></div>
      <p>Der Schlüssel beginnt mit einer Schnecke um die <b>2. Linie</b>. Dort steht das <b>g¹</b> – darum heißt er auch G-Schlüssel. Von dort aus kann man alle anderen Töne abzählen.</p>
      <button className="chip primary" onClick={() => void playSeq('klavier', [{ midi: 67, beats: 2 }], 80)}><Icon name="play" />g¹ anhören</button>
    </div>
  );
}

function Notenwerte() {
  const [sel, setSel] = useState(2);
  const v = NOTE_VALUES[sel];
  const play = () => {
    const n = Math.round(4 / v.beats);
    const t0 = audio.now + 0.1;
    for (let b = 0; b < 4; b++) click(t0 + b * 0.75, b === 0);
    void playSeq('floete', Array.from({ length: n }, () => ({ midi: 72, beats: v.beats })), 80);
  };
  return (
    <div className="tw">
      <div className="valuerow">
        {NOTE_VALUES.map((x, i) => (
          <button key={x.name} className={`valbtn ${i === sel ? 'on' : ''}`} onClick={() => setSel(i)}>
            <span className="glyph">{x.glyph}</span><span>{x.name}</span><small>{String(x.beats).replace('.', ',')} {x.beats === 1 ? 'Schlag' : 'Schläge'}</small>
          </button>
        ))}
      </div>
      <div className="twstaff"><Staff notes={Array.from({ length: Math.min(8, Math.round(4 / v.beats)) }, () => ({ midi: 72, beats: v.beats }))} colors={false} timeSig={[4, 4]} height={140} compact /></div>
      <button className="chip primary" onClick={play}><Icon name="play" />Einen Takt anhören (mit Klick)</button>
    </div>
  );
}

function Pausen() {
  const pats: [string, SeqNote[]][] = [
    ['Ton – Pause – Ton – Pause', [{ midi: 67, beats: 1 }, { midi: null, beats: 1 }, { midi: 67, beats: 1 }, { midi: null, beats: 1 }]],
    ['Ton – Ton – halbe Pause', [{ midi: 67, beats: 1 }, { midi: 67, beats: 1 }, { midi: null, beats: 2 }]],
    ['Achtelpausen', [{ midi: 67, beats: 0.5 }, { midi: null, beats: 0.5 }, { midi: 67, beats: 0.5 }, { midi: null, beats: 0.5 }, { midi: 67, beats: 2 }]],
  ];
  const [i, setI] = useState(0);
  return (
    <div className="tw">
      <div className="valuerow">
        {NOTE_VALUES.map((x) => <div key={x.rest} className="valbtn static"><span className="glyph">{x.restGlyph}</span><span>{x.rest}</span></div>)}
      </div>
      <Seg<string> label="Beispiel" value={String(i)} onChange={(v) => setI(Number(v))} options={pats.map((p, n) => [String(n), p[0]])} />
      <div className="twstaff"><Staff notes={pats[i][1].map((n) => ({ midi: n.midi as number | null, beats: n.beats }))} colors={false} timeSig={[4, 4]} height={140} compact /></div>
      <button className="chip primary" onClick={() => { const t0 = audio.now + 0.1; for (let b = 0; b < 4; b++) click(t0 + b * 0.667, b === 0); void playSeq('klavier', pats[i][1], 90); }}><Icon name="play" />Anhören – in der Pause ist es still</button>
    </div>
  );
}

const SYLL: Record<string, { label: string; seq: SeqNote[] }> = {
  ta: { label: 'Ta (Viertel)', seq: [{ midi: 39, beats: 1 }] },
  titi: { label: 'Ti-Ti (zwei Achtel)', seq: [{ midi: 39, beats: 0.5 }, { midi: 39, beats: 0.5 }] },
  taa: { label: 'Ta-a (Halbe)', seq: [{ midi: 39, beats: 2 }] },
  sch: { label: 'Sch (Pause)', seq: [{ midi: null, beats: 1 }] },
};

function Rhythmus() {
  const [slots, setSlots] = useState<string[]>(['ta', 'ta', 'titi', 'ta']);
  const beats = slots.reduce((a, s) => a + SYLL[s].seq.reduce((x, y) => x + y.beats, 0), 0);
  const cycle = (i: number) => setSlots((s) => s.map((x, n) => (n === i ? (['ta', 'titi', 'sch', 'taa'][(['ta', 'titi', 'sch', 'taa'].indexOf(x) + 1) % 4]) : x)));
  return (
    <div className="tw">
      <p>Mit Rhythmus-Silben kann man Rhythmen sprechen: <b>Ta</b> für einen Schlag, <b>Ti-Ti</b> für zwei schnelle, <b>Ta-a</b> für einen langen Ton, <b>Sch</b> für eine Pause. Tippe die Kästchen an, um sie zu ändern.</p>
      <div className="syllrow">
        {slots.map((s, i) => <button key={i} className={`syll s-${s}`} onClick={() => cycle(i)}>{SYLL[s].label.split(' ')[0]}</button>)}
      </div>
      <div className="row">
        <button className="chip primary" onClick={() => void playSeq('schlagzeug', slots.flatMap((s) => SYLL[s].seq), 90)}><Icon name="play" />Klatschen lassen</button>
        <span className="muted small">{String(beats).replace('.', ',')} Schläge</span>
      </div>
    </div>
  );
}

function meterSeq(beatsPer: number, bars: number, eighth = false): SeqNote[] {
  const out: SeqNote[] = [];
  const unit = eighth ? 0.5 : 1;
  for (let b = 0; b < bars * beatsPer; b++) {
    const i = b % beatsPer;
    const accent = i === 0 || (eighth && i === 3);
    out.push({ midi: accent ? [36, 42] : i % (eighth ? 3 : 2) === 0 ? [38, 42] : 42, beats: unit, vel: accent ? 0.95 : 0.5 });
  }
  return out;
}

function Takt() {
  const [beat, setBeat] = useState<number | null>(null);
  return (
    <div className="tw">
      <p>Musik ist in <b>Takte</b> eingeteilt, getrennt durch <b>Taktstriche</b>. Der erste Schlag jedes Taktes ist betont – er heißt <b>Eins</b> oder Schwerpunkt.</p>
      <div className="beatdots big">{[0, 1, 2, 3].map((b) => <i key={b} className={beat !== null && beat % 4 === b ? 'on' : ''}>{b + 1}</i>)}</div>
      <button className="chip primary" onClick={() => void playSeq('schlagzeug', meterSeq(4, 4), 96, setBeat)}><Icon name="play" />Mitzählen: 1 2 3 4</button>
    </div>
  );
}

function Taktarten() {
  const kinds: [string, string, number, boolean, string][] = [
    ['2/4', '2/4 – Marsch', 2, false, 'Links, rechts – wie beim Marschieren.'],
    ['3/4', '3/4 – Walzer', 3, false, 'Eins-zwei-drei, eins-zwei-drei: zum Drehen und Tanzen.'],
    ['4/4', '4/4 – der häufigste Takt', 4, false, 'Die meisten Pop- und Kinderlieder stehen im 4/4-Takt.'],
    ['6/8', '6/8 – schaukelnd', 6, true, 'Sechs Achtel, betont auf 1 und 4 – wie ein Schaukelboot.'],
  ];
  const [k, setK] = useState('3/4');
  const [beat, setBeat] = useState<number | null>(null);
  const cur = kinds.find((x) => x[0] === k)!;
  return (
    <div className="tw">
      <Seg<string> label="Taktart" value={k} onChange={setK} options={kinds.map((x) => [x[0], x[1]])} />
      <p>{cur[4]} Die obere Zahl sagt, wie viele Schläge ein Takt hat, die untere, welcher Notenwert ein Schlag ist (4 = Viertel, 8 = Achtel).</p>
      <div className="beatdots big">{Array.from({ length: cur[2] }, (_, b) => <i key={b} className={`${beat !== null && beat % cur[2] === b ? 'on' : ''} ${b === 0 || (cur[3] && b === 3) ? 'acc' : ''}`}>{b + 1}</i>)}</div>
      <button className="chip primary" onClick={() => void playSeq('schlagzeug', meterSeq(cur[2], 4, cur[3]), cur[3] ? 70 : 100, setBeat)}><Icon name="play" />Anhören</button>
    </div>
  );
}

const ENTCHEN: SeqNote[] = [60, 62, 64, 65, 67, 67].map((m, i) => ({ midi: m + 12, beats: i >= 4 ? 2 : 1 }));

function Tempo() {
  const [bpm, setBpm] = useState(100);
  const t = tempoTerm(bpm);
  return (
    <div className="tw">
      <input className="wide" type="range" min={40} max={200} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Tempo" />
      <p className="readout"><b>{bpm}</b> Schläge pro Minute · <b>{t.name}</b> ({t.de})</p>
      <div className="row">
        <button className="chip primary" onClick={() => void playSeq('xylophon', ENTCHEN, bpm)}><Icon name="play" />„Alle meine Entchen“ in diesem Tempo</button>
      </div>
      <div className="termrow">{TEMPO_TERMS.map((x) => <button key={x.name} className="chip sm" onClick={() => setBpm(x.bpm)}>{x.name}</button>)}</div>
    </div>
  );
}

function Tonleitern() {
  const [id, setId] = useState<ScaleId>('dur');
  const [root, setRoot] = useState(60);
  const notes = scaleNotes(root, id);
  const [lit, setLit] = useState<number[]>([]);
  return (
    <div className="tw">
      <div className="row">
        <Seg<ScaleId> label="Tonleiter" value={id} onChange={setId} options={(Object.keys(SCALES) as ScaleId[]).map((k) => [k, SCALES[k].name])} />
        <select value={root} onChange={(e) => setRoot(Number(e.target.value))} aria-label="Grundton">
          {[60, 62, 64, 65, 67, 69, 57].map((r) => <option key={r} value={r}>{PC_NAMES_SHARP[pc(r)]}</option>)}
        </select>
      </div>
      <p className="muted small">{id === 'dur' ? 'Dur: Halbtonschritte zwischen 3.–4. und 7.–8. Ton.' : id === 'moll' ? 'Natürliches Moll: Halbtonschritte zwischen 2.–3. und 5.–6. Ton.' : id === 'pentatonik' ? 'Fünf Töne ohne Halbtonschritte – klingt immer schön, auch durcheinander.' : 'Alle zwölf Halbtöne.'}</p>
      <div className="twkeys"><Keyboard from={57} to={84} colors names marks={notes} lit={lit} onDown={(x, v) => startNote('klavier', x, { vel: v, dur: 1, owner: 'learn' })} onUp={() => undefined} /></div>
      <button className="chip primary" onClick={() => void playSeq('klavier', notes.map((m) => ({ midi: m, beats: 0.5 })), 100, (i) => setLit(i === null ? [] : [notes[i]]))}><Icon name="play" />Tonleiter spielen</button>
    </div>
  );
}

function Oktaven() {
  const cs = [36, 48, 60, 72, 84, 96];
  return (
    <div className="tw">
      <p>Von einem C bis zum nächsten C sind es acht weiße Tasten – eine <b>Oktave</b>. Der höhere Ton schwingt genau doppelt so schnell. Darum klingen beide „gleich, nur höher“.</p>
      <div className="notebtns">
        {cs.map((m) => <button key={m} className="chip" onClick={() => startNote('klavier', m, { dur: 1.5, owner: 'learn' })}><b>{helmholtz(m)}</b>&nbsp;<small>{hz(m).toFixed(0)} Hz</small></button>)}
      </div>
      <button className="chip primary" onClick={() => void playSeq('klavier', cs.map((m) => ({ midi: m, beats: 0.75 })), 90)}><Icon name="play" />Alle C nacheinander</button>
      <p className="muted small">Deutsche Schreibweise (Helmholtz): C – c – c¹ – c² – c³. Das c¹ ist das „eingestrichene C“ in der Mitte des Klaviers.</p>
    </div>
  );
}

function Intervalle() {
  const [i, setI] = useState(7);
  const iv = INTERVALS[i];
  return (
    <div className="tw">
      <div className="ivgrid">
        {INTERVALS.map((x, n) => <button key={x.name} className={`chip sm ${n === i ? 'on' : ''}`} onClick={() => { setI(n); void playSeq('klavier', [{ midi: 60, beats: 0.8 }, { midi: 60 + x.semis, beats: 0.8 }, { midi: [60, 60 + x.semis], beats: 1.6 }], 90); }}>{x.name}</button>)}
      </div>
      <p className="readout"><b>{iv.name}</b>: {iv.semis} Halbtonschritte · Merkhilfe: {iv.song}</p>
      <div className="twstaff"><Staff notes={[{ midi: 60, beats: 2 }, { midi: 60 + iv.semis, beats: 2 }]} colors names height={150} /></div>
    </div>
  );
}

function Akkorde() {
  const [root, setRoot] = useState(60);
  const [type, setType] = useState<ChordType>('');
  const notes = chordNotes(root, type);
  return (
    <div className="tw">
      <div className="row">
        <select value={root} onChange={(e) => setRoot(Number(e.target.value))} aria-label="Grundton">
          {[60, 62, 64, 65, 67, 57, 59].map((r) => <option key={r} value={r}>{PC_NAMES_SHARP[pc(r)]}</option>)}
        </select>
        <div className="notebtns">{(Object.keys(CHORD_TYPES) as ChordType[]).map((t) => <button key={t} className={`chip sm ${t === type ? 'on' : ''}`} onClick={() => setType(t)}>{CHORD_TYPES[t].name}</button>)}</div>
      </div>
      <p className="readout"><b>{chordSymbol(root, type)}</b> = {notes.map((n) => helmholtz(n)).join(' – ')}</p>
      <div className="twkeys"><Keyboard from={57} to={84} colors names marks={notes} onDown={(x, v) => startNote('klavier', x, { vel: v, dur: 1, owner: 'learn' })} onUp={() => undefined} /></div>
      <div className="row">
        <button className="chip primary" onClick={() => void playSeq('klavier', [{ midi: notes, beats: 2 }], 80)}><Icon name="play" />Zusammen</button>
        <button className="chip" onClick={() => void playSeq('klavier', [...notes.map((m): SeqNote => ({ midi: m, beats: 0.5 })), { midi: notes, beats: 2 }], 100)}>Gebrochen (Arpeggio)</button>
      </div>
    </div>
  );
}

function DurMoll() {
  const [root, setRoot] = useState(60);
  const maj = chordNotes(root, '');
  const min = chordNotes(root, 'm');
  return (
    <div className="tw">
      <p>Dur und Moll unterscheiden sich nur im mittleren Ton (der <b>Terz</b>): Bei Dur ist sie groß (4 Halbtöne), bei Moll klein (3 Halbtöne).</p>
      <select value={root} onChange={(e) => setRoot(Number(e.target.value))} aria-label="Grundton">{[60, 62, 64, 65, 67, 69].map((r) => <option key={r} value={r}>{PC_NAMES_SHARP[pc(r)]}</option>)}</select>
      <div className="options n2">
        <button className="option" onClick={() => void playSeq('klavier', [{ midi: maj, beats: 2 }, ...maj.map((m) => ({ midi: m, beats: 0.5 }))], 90)}><Pic id="sonne" /><span>{chordSymbol(root, '')}-Dur</span></button>
        <button className="option" onClick={() => void playSeq('klavier', [{ midi: min, beats: 2 }, ...min.map((m) => ({ midi: m, beats: 0.5 }))], 90)}><Pic id="regen" /><span>{PC_NAMES_SHARP[pc(root)].toLowerCase()}-Moll</span></button>
      </div>
      <div className="twkeys"><Keyboard from={root} to={root + 12} colors names marks={[...maj, min[1]]} onDown={(x, v) => startNote('klavier', x, { vel: v, dur: 1, owner: 'learn' })} onUp={() => undefined} /></div>
    </div>
  );
}

function Dynamik() {
  const phrase = (vel: number): SeqNote[] => [67, 64, 67, 72].map((m) => ({ midi: m, beats: 0.75, vel }));
  return (
    <div className="tw">
      <div className="dynrow">
        {DYNAMICS.map((d) => (
          <button key={d.sign} className="dynbtn" style={{ fontSize: `${18 + d.vel * 22}px` }} onClick={() => void playSeq('klavier', phrase(d.vel), 100)}>
            <i>{d.sign}</i><small>{d.name} – {d.de}</small>
          </button>
        ))}
      </div>
      <div className="row">
        <button className="chip" onClick={() => void playSeq('klavier', [60, 62, 64, 65, 67, 69, 71, 72].map((m, i) => ({ midi: m, beats: 0.5, vel: 0.2 + i * 0.11 })), 100)}><i className="cresc" />crescendo (lauter werden)</button>
        <button className="chip" onClick={() => void playSeq('klavier', [72, 71, 69, 67, 65, 64, 62, 60].map((m, i) => ({ midi: m, beats: 0.5, vel: 1 - i * 0.11 })), 100)}><i className="decresc" />decrescendo (leiser werden)</button>
      </div>
    </div>
  );
}

function Ausdruck() {
  const mel = [67, 69, 71, 72];
  const items: [string, string, () => void][] = [
    ['legato', 'gebunden, weich verbunden', () => void playSeq('geige', mel.map((m) => ({ midi: m, beats: 1.1, art: 'arco' })), 80)],
    ['staccato', 'kurz und abgesetzt (Punkt über der Note)', () => void playSeq('geige', mel.flatMap((m) => [{ midi: m, beats: 0.2, art: 'arco' }, { midi: null, beats: 0.7 }]), 80)],
    ['Akzent', 'einzelne Töne betont (>)', () => void playSeq('klavier', mel.map((m, i) => ({ midi: m, beats: 1, vel: i % 2 === 0 ? 1 : 0.35 })), 90)],
    ['Fermate', 'Ton länger aushalten (𝄐)', () => void playSeq('floete', [{ midi: 72, beats: 1 }, { midi: 74, beats: 1 }, { midi: 76, beats: 5 }], 90)],
    ['pizzicato', 'Streicher zupfen statt streichen', () => void playSeq('geige', mel.map((m) => ({ midi: m, beats: 1, art: 'pizz' })), 90)],
    ['Tremolo', 'sehr schnell wiederholt – spannend', () => void playSeq('geige', Array.from({ length: 24 }, () => ({ midi: 67, beats: 0.125, art: 'arco', vel: 0.7 })), 80)],
  ];
  return (
    <div className="tw">
      <div className="exprgrid">
        {items.map(([n, d, f]) => <button key={n} className="exprbtn" onClick={f}><b>{n}</b><span>{d}</span><Icon name="play" /></button>)}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Themen */

const TOPICS: Topic[] = [
  { id: 'tonhoehe', group: 'Töne', title: 'Tonhöhe', short: 'Töne können hoch oder tief sein.', more: 'Ein Ton ist eine Schwingung. Je schneller etwas schwingt, desto höher klingt es. Die Zahl der Schwingungen pro Sekunde heißt Frequenz und wird in Hertz (Hz) gemessen. Der Kammerton a¹ hat 440 Hz.', Widget: Tonhoehe },
  { id: 'notennamen', group: 'Töne', title: 'Notennamen', short: 'Die weißen Tasten heißen C D E F G A H.', more: 'Im Deutschen heißen die Stammtöne C D E F G A H. Ein Kreuz (♯) erhöht um einen Halbton, die Silbe „-is“ wird angehängt: Cis, Dis, Fis. Ein ♭ erniedrigt, Silbe „-es“: Des, Es, As. Das erniedrigte H heißt B. Im Englischen heißt H dagegen „B“ – Vorsicht bei englischen Noten!', Widget: Notennamen },
  { id: 'notensystem', group: 'Noten lesen', title: 'Notensystem', short: 'Noten stehen auf fünf Linien.', more: 'Das Notensystem hat fünf Linien und vier Zwischenräume, gezählt von unten. Je höher eine Note steht, desto höher klingt sie. Für Töne außerhalb gibt es kurze Hilfslinien – das c¹ steht auf der ersten Hilfslinie unter dem System.', Widget: Notensystem },
  { id: 'violinschluessel', group: 'Noten lesen', title: 'Violinschlüssel', short: 'Der Schlüssel sagt, welcher Ton wo steht.', more: 'Der Violinschlüssel (G-Schlüssel) legt fest, dass auf der 2. Linie das g¹ steht. Für tiefe Instrumente gibt es den Bassschlüssel (F-Schlüssel).', Widget: Violinschluessel },
  { id: 'notenwerte', group: 'Rhythmus', title: 'Notenwerte', short: 'Noten sagen, wie lange ein Ton dauert.', more: 'Eine ganze Note dauert vier Schläge, eine halbe zwei, eine Viertel einen, eine Achtel einen halben. Ein Punkt hinter der Note verlängert sie um die Hälfte: Eine punktierte Halbe dauert drei Schläge.', Widget: Notenwerte },
  { id: 'pausen', group: 'Rhythmus', title: 'Pausen', short: 'Auch Stille gehört zur Musik.', more: 'Zu jedem Notenwert gibt es eine Pause gleicher Länge. Die ganze Pause hängt unter der 4. Linie, die halbe Pause sitzt auf der 3. Linie.', Widget: Pausen },
  { id: 'rhythmus', group: 'Rhythmus', title: 'Rhythmus', short: 'Rhythmus ist das Muster aus langen und kurzen Tönen.', more: 'Ein Rhythmus entsteht, wenn lange und kurze Töne und Pausen aufeinanderfolgen. Rhythmussilben helfen beim Lesen und Sprechen.', Widget: Rhythmus },
  { id: 'takt', group: 'Rhythmus', title: 'Takt', short: 'Musik wird in gleich lange Stücke eingeteilt.', more: 'Ein Takt fasst eine feste Zahl von Schlägen zusammen. Taktstriche trennen die Takte. Am Ende eines Stücks steht ein doppelter Schlussstrich.', Widget: Takt },
  { id: 'taktarten', group: 'Rhythmus', title: 'Taktarten', short: 'Zweier, Dreier, Vierer – jeder Takt fühlt sich anders an.', more: 'Die Taktangabe am Anfang (zum Beispiel 3/4) sieht aus wie ein Bruch, ist aber keiner: oben die Anzahl der Schläge, unten der Notenwert eines Schlags.', Widget: Taktarten },
  { id: 'tempo', group: 'Rhythmus', title: 'Tempo', short: 'Musik kann schnell oder langsam sein.', more: 'Das Tempo wird in Schlägen pro Minute (BPM) angegeben oder mit italienischen Wörtern: Largo, Adagio, Andante, Moderato, Allegro, Presto. Ein Metronom gibt das Tempo vor.', Widget: Tempo },
  { id: 'tonleitern', group: 'Harmonie', title: 'Tonleitern', short: 'Eine Tonleiter ist eine Treppe aus Tönen.', more: 'Eine Tonleiter ordnet Töne stufenweise vom Grundton bis zur Oktave. Die Abstände (Ganz- und Halbtonschritte) bestimmen, ob sie nach Dur, Moll oder anders klingt.', Widget: Tonleitern },
  { id: 'oktaven', group: 'Töne', title: 'Oktaven', short: 'Acht Töne weiter klingt derselbe Ton höher.', more: 'Töne im Abstand einer Oktave haben denselben Namen. Im Deutschen unterscheidet man sie mit Strichen: c¹ (eingestrichen), c² (zweigestrichen) usw. Das Frequenzverhältnis ist genau 2 : 1.', Widget: Oktaven },
  { id: 'intervalle', group: 'Harmonie', title: 'Intervalle', short: 'Ein Intervall ist der Abstand zwischen zwei Tönen.', more: 'Intervalle werden mit lateinischen Ordnungszahlen benannt: Prime, Sekunde, Terz, Quarte, Quinte, Sexte, Septime, Oktave. Bekannte Liedanfänge helfen beim Hören.', Widget: Intervalle },
  { id: 'akkorde', group: 'Harmonie', title: 'Akkorde', short: 'Mehrere Töne zusammen ergeben einen Akkord.', more: 'Ein Dreiklang besteht aus Grundton, Terz und Quinte. Kommt die Septime dazu, entsteht ein Septakkord. In deutschen Akkordsymbolen steht „C“ für C-Dur und „Cm“ (oder klein „c“) für c-Moll.', Widget: Akkorde },
  { id: 'durmoll', group: 'Harmonie', title: 'Dur und Moll', short: 'Dur klingt hell, Moll klingt dunkler.', more: 'Dur und Moll unterscheiden sich in der Terz. Jede Dur-Tonart hat eine „parallele“ Moll-Tonart mit denselben Tönen: C-Dur und a-Moll.', Widget: DurMoll },
  { id: 'dynamik', group: 'Ausdruck', title: 'Dynamik', short: 'Musik kann leise oder laut sein.', more: 'Lautstärkezeichen kommen aus dem Italienischen: pp (pianissimo, sehr leise) bis ff (fortissimo, sehr laut). Gabeln zeigen an, wann die Musik lauter (crescendo) oder leiser (decrescendo) wird.', Widget: Dynamik },
  { id: 'ausdruck', group: 'Ausdruck', title: 'Ausdruck', short: 'Wie ein Ton gespielt wird, verändert die Stimmung.', more: 'Artikulationszeichen sagen, ob Töne gebunden (legato), kurz (staccato) oder betont (Akzent) gespielt werden. Eine Fermate bedeutet: Hier anhalten und den Ton länger klingen lassen.', Widget: Ausdruck },
];

const GROUPS = ['Töne', 'Noten lesen', 'Rhythmus', 'Harmonie', 'Ausdruck'];

export default function TheoryScreen({ topic }: { topic?: string }) {
  const t = topic ? TOPICS.find((x) => x.id === topic) : undefined;
  const load = useInstruments(['klavier', 'xylophon', 'floete', 'geige', 'schlagzeug']);
  return t ? <TopicView key={t.id} t={t} load={load} /> : <TopicList />;
}

function TopicList() {
  const p = useProfile();
  return (
    <section className="screen learn theory">
      <div className="bar">
        <Back to="/schule" label="Musikschule" />
        <h1 className="title">Musiktheorie zum Anfassen</h1>
      </div>
      <div className="topicgroups">
        {GROUPS.map((g) => (
          <div key={g} className="topicgroup">
            <h2>{g}</h2>
            <div className="topiclist">
              {TOPICS.filter((x) => x.group === g).map((x) => (
                <a key={x.id} className={`topic ${p.progress.theory[x.id] ? 'seen' : ''}`} href={`#/theorie/${x.id}`}>
                  <b>{x.title}</b><span>{x.short}</span>
                  {p.progress.theory[x.id] && <Icon name="check" />}
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function TopicView({ t, load }: { t: Topic; load: ReturnType<typeof useInstruments> }) {
  const p = useProfile();
  const { update } = useApp();
  const [deep, setDeep] = useState(p.level !== 'entdecker');
  const marked = useRef(false);
  useEffect(() => () => audio.stopOwner('learn'), []);
  const idx = TOPICS.indexOf(t);
  const next = TOPICS[idx + 1];
  const mark = () => {
    if (marked.current || p.progress.theory[t.id]) return;
    marked.current = true;
    update((pr) => ({ ...pr, progress: { ...pr.progress, theory: { ...pr.progress.theory, [t.id]: true } } }));
  };
  const text = useMemo(() => (deep ? `${t.short} ${t.more}` : t.short), [deep, t]);
  return (
    <section className="screen learn theory" onPointerDown={mark}>
      <div className="bar">
        <Back to="/theorie" label="Alle Themen" />
        <h1 className="title">{t.title}</h1>
        <SayButton text={text} />
        <div className="grow" />
        <Seg<'kurz' | 'mehr'> label="Erklärtiefe" value={deep ? 'mehr' : 'kurz'} onChange={(v) => setDeep(v === 'mehr')} options={[['kurz', 'Kurz'], ['mehr', 'Mehr wissen']]} />
      </div>
      <div className="theorybody">
        <div className="theorytext">
          <p className="lead">{t.short}</p>
          {deep && <p>{t.more}</p>}
        </div>
        <div className="panel theorywidget">
          {load.ready ? <t.Widget /> : load.error ? <p>Klänge fehlen ({load.error}).</p> : <Loader done={load.done} total={load.total} />}
        </div>
      </div>
      {next && <div className="row"><div className="grow" /><a className="chip" href={`#/theorie/${next.id}`}>Weiter: {next.title} →</a></div>}
    </section>
  );
}
