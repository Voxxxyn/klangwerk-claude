import { useEffect, useMemo, useRef, useState } from 'react';
import { useAward, useProfile } from '../app/state';
import { Back, Loader, SayButton } from '../ui/common';
import { useInstruments } from '../ui/touch';
import { Icon } from '../ui/Icon';
import { InstrumentArt } from '../ui/Art';
import { audio } from '../audio/engine';
import { INSTRUMENTS, startNote, type InstrumentId } from '../audio/instruments';
import { Transport, type ScheduledEvent } from '../audio/transport';
import { SONG_BY_ID, type Song } from '../music/songs';
import { chordNotes, DYNAMICS } from '../music/theory';
import { say } from '../app/speech';

/**
 * Virtuelles Orchester: ein Stück wird aus Melodie und Akkorden auf fünf
 * Instrumentengruppen verteilt. Jede Gruppe: Solo, Stumm, Lautstärke.
 * Dirigieren: Taktschläge auf der Dirigierfläche bestimmen das Tempo,
 * die Höhe des Taktstocks die Lautstärke.
 */
type SectionId = 'streicher' | 'holz' | 'blech' | 'harfe' | 'pauke';
interface Sec { id: SectionId; name: string; insts: InstrumentId[]; color: string; role: string }
const SECTIONS: Sec[] = [
  { id: 'streicher', name: 'Streicher', insts: ['geige', 'cello'], color: '#c8742f', role: 'Geigen spielen die Melodie, Celli den Bass' },
  { id: 'holz', name: 'Holzbläser', insts: ['floete', 'klarinette'], color: '#3aa58e', role: 'Flöte verdoppelt die Melodie, Klarinette spielt Mittelstimmen' },
  { id: 'blech', name: 'Blechbläser', insts: ['horn', 'trompete'], color: '#e0a526', role: 'Hörner halten Akkordtöne, die Trompete glänzt am Schluss' },
  { id: 'harfe', name: 'Harfe', insts: ['harfe'], color: '#9a87d6', role: 'Die Harfe spielt gebrochene Akkorde' },
  { id: 'pauke', name: 'Schlagwerk', insts: ['schlagzeug'], color: '#c95f42', role: 'Pauke (hier: tiefe Trommel) und Becken' },
];
const PIECES = ['ode', 'kanon', 'greensleeves', 'wiegenlied'];

const orchT = new Transport();
orchT.owner = 'orch';

function arrange(song: Song, dyn: () => number): (from: number, to: number) => ScheduledEvent[] {
  const bar = (song.meter[0] * 4) / song.meter[1];
  const evs: { beat: number; dur: number; sec: SectionId; inst: InstrumentId; midi: number; vel: number }[] = [];
  const lastPhrase = song.totalBeats - bar * 4;
  for (const n of song.notes) {
    if (n.midi === null) continue;
    evs.push({ beat: n.start, dur: n.beats, sec: 'streicher', inst: 'geige', midi: n.midi + 12, vel: 0.7 });
    evs.push({ beat: n.start, dur: n.beats, sec: 'holz', inst: 'floete', midi: n.midi + 12, vel: 0.5 });
    if (n.start >= lastPhrase) evs.push({ beat: n.start, dur: n.beats, sec: 'blech', inst: 'trompete', midi: n.midi, vel: 0.55 });
  }
  for (const c of song.chords) {
    const ch = chordNotes(48 + c.root, c.type);
    const root = 36 + c.root;
    evs.push({ beat: c.start, dur: c.beats, sec: 'streicher', inst: 'cello', midi: root, vel: 0.65 });
    evs.push({ beat: c.start, dur: c.beats, sec: 'holz', inst: 'klarinette', midi: ch[1] + 12, vel: 0.4 });
    evs.push({ beat: c.start, dur: c.beats, sec: 'blech', inst: 'horn', midi: ch[2] > 60 ? ch[2] - 12 : ch[2], vel: 0.45 });
    const arp = [...ch, ch[0] + 12, ch[1] + 12];
    const step = song.meter[1] === 8 ? 0.5 : 0.5;
    for (let b = 0, i = 0; b < c.beats - 1e-6; b += step, i++) evs.push({ beat: c.start + b, dur: 1.5, sec: 'harfe', inst: 'harfe', midi: arp[i % arp.length], vel: 0.45 });
    if (Math.abs(c.start % bar) < 1e-6) evs.push({ beat: c.start, dur: 1, sec: 'pauke', inst: 'schlagzeug', midi: 43, vel: 0.55 });
  }
  evs.push({ beat: 0, dur: 2, sec: 'pauke', inst: 'schlagzeug', midi: 49, vel: 0.5 });
  evs.push({ beat: song.totalBeats - bar, dur: 2, sec: 'pauke', inst: 'schlagzeug', midi: 49, vel: 0.7 });
  evs.sort((a, b) => a.beat - b.beat);
  return (from, to) => evs.filter((e) => e.beat >= from && e.beat < to).map((e) => ({
    beat: e.beat, dur: e.dur,
    play: (w: number, d: number) => {
      startNote(e.inst, e.midi, { when: w, dur: d * 0.95, vel: Math.min(1, e.vel * dyn()), dest: audio.bus(`orch-${e.sec}`, { reverb: 0.35 }), owner: 'orch' });
    },
  }));
}

export default function OrchestraScreen() {
  const p = useProfile();
  const award = useAward();
  const load = useInstruments(['geige', 'cello', 'floete', 'klarinette', 'horn', 'trompete', 'harfe', 'schlagzeug']);
  const [piece, setPiece] = useState('ode');
  const song = SONG_BY_ID[piece];
  const [playing, setPlaying] = useState(false);
  const [vol, setVol] = useState<Record<SectionId, number>>({ streicher: 0.9, holz: 0.8, blech: 0.8, harfe: 0.7, pauke: 0.8 });
  const [mute, setMute] = useState<Record<string, boolean>>({});
  const [solo, setSolo] = useState<SectionId | null>(null);
  const [tempo, setTempo] = useState(song.bpm);
  const [dyn, setDyn] = useState(0.75);
  const dynRef = useRef(dyn);
  dynRef.current = dyn;
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  const conducted = useRef(0);

  useEffect(() => { setTempo(song.bpm); }, [song.bpm]);

  // Lautstärke je Gruppe (Solo/Stumm)
  useEffect(() => {
    for (const s of SECTIONS) {
      const on = solo ? solo === s.id : !mute[s.id];
      audio.bus(`orch-${s.id}`, { reverb: 0.35 });
      audio.setBusGain(`orch-${s.id}`, on ? vol[s.id] : 0);
    }
  }, [vol, mute, solo]);

  const source = useMemo(() => {
    const ev = arrange(song, () => 0.55 + dynRef.current * 0.6);
    return { length: () => song.totalBeats, events: ev };
  }, [song]);

  useEffect(() => orchT.onStop(() => setPlaying(false)), []);
  useEffect(() => orchT.onBeat((b) => setBeat(b)), []);
  useEffect(() => () => { orchT.stop(true); }, []);
  useEffect(() => { if (orchT.playing) orchT.setBpm(tempo); }, [tempo]);

  const start = () => {
    audio.unlock();
    orchT.setSource(source);
    orchT.bpm = tempo;
    orchT.beatsPerBar = (song.meter[0] * 4) / song.meter[1];
    orchT.loop = false;
    orchT.countIn = 0;
    orchT.play();
    setPlaying(true);
    say('Das Orchester spielt. Tippe im Takt auf das Pult, dann folgt es deinem Tempo.');
  };
  const stop = () => { orchT.stop(); setPlaying(false); };

  // Dirigieren
  const conduct = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const y = 1 - (e.clientY - r.top) / r.height;
    setDyn(Math.max(0.1, Math.min(1, y)));
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now].slice(-5);
    if (taps.current.length >= 3) {
      const iv = taps.current.slice(1).map((t, i) => t - taps.current[i]);
      const avg = iv.reduce((a, b) => a + b, 0) / iv.length;
      const bpm = Math.round(Math.max(50, Math.min(170, 60000 / avg)));
      setTempo(bpm);
    }
    if (!playing) start();
    if (++conducted.current === 8) award('dirigent');
  };

  const dynName = DYNAMICS[Math.min(DYNAMICS.length - 1, Math.floor(dyn * DYNAMICS.length))];
  const bpb = (song.meter[0] * 4) / song.meter[1];

  return (
    <section className="screen buehne orchestra">
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">Orchester</h1>
        <SayButton text="Du bist die Dirigentin! Tippe im Takt auf das Pult: schnell getippt wird die Musik schnell. Tippst du weit oben, spielt das Orchester laut, unten leise. Tippe auf eine Gruppe, um sie allein zu hören." />
        <div className="grow" />
        <select value={piece} onChange={(e) => { stop(); setPiece(e.target.value); }} aria-label="Stück">
          {PIECES.map((id) => <option key={id} value={id}>{SONG_BY_ID[id].title}</option>)}
        </select>
        <a className="chip" href="#/duett"><Icon name="people" />Duett</a>
      </div>
      {!load.ready ? (load.error ? <div className="panel">Klänge fehlen ({load.error}).</div> : <Loader done={load.done} total={load.total} />) : (
        <div className="orchbody">
          <div className="podium">
            {SECTIONS.map((s, i) => {
              const audible = solo ? solo === s.id : !mute[s.id];
              return (
                <div key={s.id} className={`orchsec s${i} ${audible ? '' : 'off'} ${solo === s.id ? 'solo' : ''} ${playing && audible ? 'playing' : ''}`} style={{ ['--sc' as string]: s.color }}>
                  <button className="secart" onClick={() => setSolo(solo === s.id ? null : s.id)} aria-pressed={solo === s.id} aria-label={`${s.name} allein hören`}>
                    {s.insts.map((x) => <InstrumentArt key={x} id={x} title={INSTRUMENTS[x].name} />)}
                  </button>
                  <b>{s.name}</b>
                  {p.level !== 'entdecker' && <small>{s.role}</small>}
                  <div className="secctl">
                    <button className={`ms ${mute[s.id] ? 'on' : ''}`} aria-pressed={!!mute[s.id]} onClick={() => setMute({ ...mute, [s.id]: !mute[s.id] })} aria-label={`${s.name} stumm`}>
                      <Icon name={mute[s.id] ? 'close' : 'speaker'} />
                    </button>
                    <input type="range" min={0} max={1.2} step={0.05} value={vol[s.id]} aria-label={`Lautstärke ${s.name}`} onChange={(e) => setVol({ ...vol, [s.id]: Number(e.target.value) })} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="conductor">
            <div className="baton play-surface" onPointerDown={conduct} role="button" aria-label="Dirigierpult: im Takt tippen, oben laut, unten leise">
              <span className="dynmark" style={{ bottom: `${dyn * 100}%` }}>{dynName.sign}</span>
              <div className="beatdots big">{Array.from({ length: bpb }, (_, b) => <i key={b} className={playing && ((beat % bpb) + bpb) % bpb === b ? 'on' : ''}>{b + 1}</i>)}</div>
              <span className="batonhint">{playing ? 'Tippe im Takt!' : 'Tippe zum Starten'}</span>
            </div>
            <div className="row">
              {playing ? <button className="chip primary" onClick={stop}><Icon name="stop" />Stopp</button> : <button className="chip primary" onClick={start}><Icon name="play" />Start</button>}
              <button className="chip sm" onClick={() => setTempo((t) => Math.max(50, t - 8))} aria-label="langsamer"><Icon name="minus" /></button>
              <span className="readout">{tempo} BPM</span>
              <button className="chip sm" onClick={() => setTempo((t) => Math.min(170, t + 8))} aria-label="schneller"><Icon name="plus" /></button>
              <span className="readout">{dynName.name}</span>
              {solo && <button className="chip sm" onClick={() => setSolo(null)}>Alle wieder hören</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
