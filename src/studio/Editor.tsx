import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useAward, useProfile } from '../app/state';
import { saveProject } from '../data/profiles';
import {
  beatsPerBar, newTrack, quantize, sectionBeats, totalBeats, uid,
  type NoteEvent, type Project, type Section, type Track,
} from './model';
import { Back, Loader, Sheet, Toggle } from '../ui/common';
import { Icon } from '../ui/Icon';
import { InstrumentArt } from '../ui/Art';
import { Keyboard } from '../instruments/Keyboard';
import { useInstruments } from '../ui/touch';
import { audio, type Voice } from '../audio/engine';
import { DRUM_MAP, INSTRUMENTS, PLAYABLE, startNote, type InstrumentId } from '../audio/instruments';
import { PRESETS } from '../audio/synth';
import { transport } from '../audio/transport';
import { encodeWav, playProject, renderProject, safeFilename, shareOrDownload, trackBus } from '../audio/render';
import { helmholtz, isBlack, scaleNotes } from '../music/theory';
import { exportProjectFile } from './StudioScreen';

const STUDIO_INSTS: InstrumentId[] = [...PLAYABLE, 'cello', 'klarinette', 'horn'];
const DRUM_ROWS_FULL = [49, 55, 51, 53, 46, 42, 44, 38, 40, 37, 39, 48, 45, 43, 36, 56];
const DRUM_ROWS_EASY = [49, 42, 38, 39, 36];
const SEC_COLORS = ['#e2694a', '#27b0bf', '#58b04c', '#6f5bc8', '#f4b740', '#e2559e', '#9b6b3c', '#4a8fd8'];
const METERS: [number, number][] = [[2, 4], [3, 4], [4, 4], [6, 8]];

type Scope = 'section' | 'song';

export function Editor({ initial }: { initial: Project }) {
  const prof = useProfile();
  const { toast } = useApp();
  const award = useAward();
  const level = prof.level;

  /* ---------------- Projektzustand + Rückgängig ---------------- */
  const [proj, setProjState] = useState<Project>(initial);
  const projRef = useRef(proj);
  const past = useRef<Project[]>([]);
  const future = useRef<Project[]>([]);
  const [, bump] = useState(0);
  const commit = useCallback((fn: (p: Project) => Project, undoable = true) => {
    const prev = projRef.current;
    const next = fn(prev);
    if (next === prev) return;
    if (undoable) {
      past.current.push(prev);
      if (past.current.length > 80) past.current.shift();
      future.current = [];
    }
    projRef.current = next;
    setProjState(next);
  }, []);
  const undo = () => {
    const p = past.current.pop();
    if (!p) return;
    future.current.push(projRef.current);
    projRef.current = p;
    setProjState(p);
    bump((x) => x + 1);
  };
  const redo = () => {
    const p = future.current.pop();
    if (!p) return;
    past.current.push(projRef.current);
    projRef.current = p;
    setProjState(p);
    bump((x) => x + 1);
  };

  // Automatisch speichern (entprellt) – und beim Verlassen sofort
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    if (proj === initial) return;
    setSaved(false);
    const t = window.setTimeout(() => {
      void saveProject(proj).then(() => setSaved(true));
      if (proj.tracks.some((t) => Object.values(t.clips).some((c) => c.length > 0))) award('komponist');
    }, 700);
    return () => clearTimeout(t);
  }, [proj, initial, award]);
  useEffect(() => () => { void saveProject(projRef.current); }, []);

  /* ---------------- Auswahl ---------------- */
  const [trackId, setTrackId] = useState(initial.tracks[0]?.id ?? '');
  const [secId, setSecId] = useState(initial.sections[0].id);
  const [scope, setScope] = useState<Scope>('section');
  const track = proj.tracks.find((t) => t.id === trackId) ?? proj.tracks[0];
  const section = proj.sections.find((s) => s.id === secId) ?? proj.sections[0];
  const secRef = useRef(section.id);
  secRef.current = section.id;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  const load = useInstruments(useMemo(() => Array.from(new Set(proj.tracks.map((t) => t.instrument))), [proj.tracks]));

  /* ---------------- Transport ---------------- */
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [metro, setMetro] = useState(false);
  const [countIn, setCountIn] = useState(true);
  const [quantRec, setQuantRec] = useState(level !== 'komponist');
  const [head, setHead] = useState<{ sec: string; beat: number } | null>(null);

  useEffect(() => transport.onStop(() => { setPlaying(false); setRecording(false); setHead(null); }), []);
  useEffect(() => () => { transport.stop(true); audio.stopOwner('studio'); audio.stopOwner('studio-live'); }, []);
  useEffect(() => { transport.metronome = metro; }, [metro]);
  useEffect(() => { if (transport.playing) transport.setBpm(proj.bpm); }, [proj.bpm]);
  useEffect(() => { transport.beatsPerBar = beatsPerBar(proj); }, [proj]);

  const play = (rec = false) => {
    audio.unlock();
    transport.stop(true);
    transport.loop = scopeRef.current === 'section' || rec;
    transport.countIn = rec && countIn ? 1 : 0;
    transport.metronome = metro || rec;
    playProject(() => projRef.current, 0, () => (scopeRef.current === 'section' || rec ? secRef.current : undefined));
    setPlaying(true);
    setRecording(rec);
  };
  const stop = () => {
    transport.stop();
    transport.metronome = metro;
    setPlaying(false);
    setRecording(false);
    setHead(null);
  };

  // Abspielkopf (folgt der Audiouhr)
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const f = () => {
      const pos = transport.position;
      const p = projRef.current;
      if (pos < 0) setHead(null);
      else if (scopeRef.current === 'section' || recording) setHead({ sec: secRef.current, beat: pos });
      else {
        let off = 0;
        for (const id of p.arrangement) {
          const s = p.sections.find((x) => x.id === id)!;
          const len = sectionBeats(p, s);
          if (pos < off + len) { setHead({ sec: id, beat: pos - off }); break; }
          off += len;
        }
      }
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [playing, recording]);

  /* ---------------- Bearbeitung ---------------- */
  const setTrack = (id: string, fn: (t: Track) => Track, undoable = true) =>
    commit((p) => ({ ...p, tracks: p.tracks.map((t) => (t.id === id ? fn(t) : t)) }), undoable);
  const setClip = (tid: string, sid: string, fn: (evs: NoteEvent[]) => NoteEvent[], undoable = true) =>
    setTrack(tid, (t) => ({ ...t, clips: { ...t.clips, [sid]: fn(t.clips[sid] ?? []) } }), undoable);

  const secLen = sectionBeats(proj, section);
  const grid = proj.grid;
  const steps = Math.round(secLen * grid);
  const [noteLen, setNoteLen] = useState(level === 'entdecker' ? 2 : 1);
  const [octave, setOctave] = useState(0);
  const [chromatic, setChromatic] = useState(false);
  const isDrum = track?.instrument === 'schlagzeug';
  const rows = useMemo(() => {
    if (!track) return [];
    if (isDrum) return level === 'entdecker' ? DRUM_ROWS_EASY : DRUM_ROWS_FULL;
    const def = INSTRUMENTS[track.instrument];
    const mid = Math.round((def.range[0] + def.range[1]) / 2 / 12) * 12 - 12 + octave * 12;
    const lo = Math.max(def.range[0], Math.min(mid, def.range[1] - 24));
    const base = lo - (lo % 12);
    const all = chromatic ? Array.from({ length: 25 }, (_, i) => base + i) : scaleNotes(base, 'dur', 2);
    return all.filter((m) => m >= def.range[0] - 2 && m <= def.range[1]).reverse();
  }, [track, isDrum, level, octave, chromatic]);

  const toggleCell = (pitch: number, step: number) => {
    if (!track) return;
    const evs = track.clips[section.id] ?? [];
    const hit = evs.find((e) => e.pitch === pitch && Math.round(e.start * grid) <= step && step < Math.round((e.start + e.dur) * grid));
    if (hit) setClip(track.id, section.id, (x) => x.filter((e) => e !== hit));
    else {
      const len = isDrum ? 1 : Math.min(noteLen, steps - step);
      setClip(track.id, section.id, (x) => [...x, { id: uid(), pitch, start: step / grid, dur: len / grid, vel: isDrum ? (step % grid === 0 ? 0.85 : 0.65) : 0.75 }]);
      startNote(track.instrument, pitch, { vel: 0.75, dur: Math.min(1, len / grid * 60 / proj.bpm), dest: trackBus(track), patch: track.patch, owner: 'studio-live' });
    }
  };

  /* ---------------- Live-Spiel & Aufnahme ---------------- */
  const voices = useRef(new Map<number, Voice | null>());
  const pending = useRef(new Map<number, { start: number; vel: number }>());
  const recPos = () => {
    const pos = transport.position;
    return pos < -0.3 ? null : Math.max(0, pos);
  };
  const liveDown = (m: number, vel: number) => {
    if (!track) return;
    voices.current.get(m)?.release();
    voices.current.set(m, startNote(track.instrument, m, { vel, dest: trackBus(track), patch: track.patch, owner: 'studio-live', ...(isDrum ? { dur: 1 } : {}) }));
    if (!recording || !transport.playing) return;
    const pos = recPos();
    if (pos === null) return;
    if (isDrum) {
      const start = quantRec ? quantize(pos, grid) % secLen : pos;
      setClip(track.id, section.id, (x) => [...x, { id: uid(), pitch: m, start, dur: 1 / grid, vel }], false);
    } else pending.current.set(m, { start: pos, vel });
  };
  const liveUp = (m: number) => {
    if (!isDrum) voices.current.get(m)?.release();
    voices.current.delete(m);
    const pnd = pending.current.get(m);
    if (!pnd || !track) return;
    pending.current.delete(m);
    const end = Math.max(0, transport.position);
    let dur = end - pnd.start;
    if (dur <= 0) dur += secLen;
    let start = pnd.start;
    if (quantRec) {
      start = quantize(start, grid) % secLen;
      dur = Math.max(1 / grid, quantize(dur, grid));
    }
    dur = Math.max(1 / 16, Math.min(dur, secLen - start));
    setClip(track.id, section.id, (x) => [...x, { id: uid(), pitch: m, start, dur, vel: pnd.vel }], false);
  };
  const startRecording = () => {
    commit((p) => ({ ...p }), true); // Rückgängig-Punkt vor der Aufnahme
    setScope('section');
    scopeRef.current = 'section';
    play(true);
  };

  /* ---------------- Abschnitte & Arrangement ---------------- */
  const [arrSel, setArrSel] = useState<number | null>(null);
  const addSection = () => {
    const letter = String.fromCharCode(65 + (proj.sections.length % 26));
    const s: Section = { id: uid(), name: letter, bars: section.bars };
    commit((p) => ({ ...p, sections: [...p.sections, s], arrangement: [...p.arrangement, s.id] }));
    setSecId(s.id);
  };
  const dupSection = () => {
    const s: Section = { id: uid(), name: `${section.name}′`, bars: section.bars };
    commit((p) => ({
      ...p, sections: [...p.sections, s], arrangement: [...p.arrangement, s.id],
      tracks: p.tracks.map((t) => ({ ...t, clips: { ...t.clips, [s.id]: (t.clips[section.id] ?? []).map((e) => ({ ...e, id: uid() })) } })),
    }));
    setSecId(s.id);
  };
  const delSection = () => {
    if (proj.sections.length < 2) return;
    const id = section.id;
    commit((p) => {
      const sections = p.sections.filter((s) => s.id !== id);
      let arrangement = p.arrangement.filter((x) => x !== id);
      if (!arrangement.length) arrangement = [sections[0].id];
      return { ...p, sections, arrangement, tracks: p.tracks.map((t) => { const c = { ...t.clips }; delete c[id]; return { ...t, clips: c }; }) };
    });
    setSecId(proj.sections.find((s) => s.id !== id)!.id);
  };
  const setBars = (bars: number) => {
    const id = section.id;
    commit((p) => {
      const len = bars * beatsPerBar(p);
      return {
        ...p, sections: p.sections.map((s) => (s.id === id ? { ...s, bars } : s)),
        tracks: p.tracks.map((t) => ({ ...t, clips: { ...t.clips, [id]: (t.clips[id] ?? []).filter((e) => e.start < len).map((e) => ({ ...e, dur: Math.min(e.dur, len - e.start) })) } })),
      };
    });
  };
  const arrMove = (d: number) => {
    if (arrSel === null) return;
    const j = arrSel + d;
    if (j < 0 || j >= proj.arrangement.length) return;
    commit((p) => { const a = [...p.arrangement]; [a[arrSel], a[j]] = [a[j], a[arrSel]]; return { ...p, arrangement: a }; });
    setArrSel(j);
  };
  const arrRemove = () => {
    if (arrSel === null || proj.arrangement.length < 2) return;
    commit((p) => ({ ...p, arrangement: p.arrangement.filter((_, i) => i !== arrSel) }));
    setArrSel(null);
  };

  /* ---------------- Spuren ---------------- */
  const [addOpen, setAddOpen] = useState(false);
  const [renameSec, setRenameSec] = useState(false);
  const [secName, setSecName] = useState('');
  const addTrack = (i: InstrumentId) => {
    if (proj.tracks.length >= 16) return toast('Höchstens 16 Spuren');
    const t = newTrack(i);
    commit((p) => ({ ...p, tracks: [...p.tracks, t] }));
    setTrackId(t.id);
    setAddOpen(false);
  };
  const delTrack = (id: string) => {
    if (proj.tracks.length < 2) return;
    commit((p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== id) }));
    if (id === trackId) setTrackId(proj.tracks.find((t) => t.id !== id)!.id);
  };

  /* ---------------- Export ---------------- */
  const [busy, setBusy] = useState<string | null>(null);
  const exportWav = async () => {
    try {
      setBusy('Lied wird als WAV berechnet …');
      const buf = await renderProject(projRef.current);
      const r = await shareOrDownload(encodeWav(buf), `${safeFilename(proj.name)}.wav`);
      if (r !== 'cancelled') toast(r === 'shared' ? 'Geteilt' : 'WAV-Datei gespeichert');
    } catch (e) {
      toast(`Export fehlgeschlagen: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  /* ---------------- Darstellung ---------------- */
  const evs = useMemo(() => track?.clips[section.id] ?? [], [track, section.id]);
  const cellMap = useMemo(() => {
    const m = new Map<string, 'start' | 'tail'>();
    for (const e of evs) {
      const s0 = Math.round(e.start * grid);
      const s1 = Math.max(s0 + 1, Math.round((e.start + e.dur) * grid));
      m.set(`${e.pitch}:${s0}`, 'start');
      for (let s = s0 + 1; s < s1; s++) if (!m.has(`${e.pitch}:${s}`)) m.set(`${e.pitch}:${s}`, 'tail');
    }
    return m;
  }, [evs, grid]);
  const headStep = head && head.sec === section.id ? head.beat * grid : null;
  const bpb = beatsPerBar(proj);
  const kRange: [number, number] = rows.length ? [Math.min(...rows), Math.max(...rows)] : [48, 72];
  const totalSec = Math.round(totalBeats(proj) * 60 / proj.bpm);
  const secIndex = (id: string) => proj.sections.findIndex((s) => s.id === id);

  const onGridDown = (e: React.PointerEvent) => {
    const el = (e.target as HTMLElement).closest('[data-s]') as HTMLElement | null;
    if (!el) return;
    toggleCell(Number(el.dataset.r), Number(el.dataset.s));
  };

  return (
    <section className="screen studio editor">
      <div className="bar studiobar">
        <Back to="/studio" label="Projekte" />
        <input className="projname" type="text" value={proj.name} maxLength={40} aria-label="Name des Lieds"
          onChange={(e) => commit((p) => ({ ...p, name: e.target.value }), false)} />
        <span className={`savestate ${saved ? 'ok' : ''}`}>{saved ? 'gespeichert' : 'speichert …'}</span>
        <div className="grow" />
        <button className="chip sm icon" onClick={undo} disabled={!past.current.length} aria-label="Rückgängig"><Icon name="undo" /></button>
        <button className="chip sm icon" onClick={redo} disabled={!future.current.length} aria-label="Wiederholen"><Icon name="redo" /></button>
        <button className="chip sm" onClick={() => void exportWav()} disabled={!!busy}><Icon name="download" />WAV</button>
        <button className="chip sm" onClick={() => void exportProjectFile(projRef.current)}><Icon name="share" />Projektdatei</button>
      </div>

      <div className="transportbar">
        {playing ? (
          <button className="tbtn stop" onClick={stop} aria-label="Stopp"><Icon name="stop" size={30} /></button>
        ) : (
          <button className="tbtn play" onClick={() => play(false)} aria-label="Abspielen"><Icon name="play" size={30} /></button>
        )}
        <button className={`tbtn rec ${recording ? 'on' : ''}`} onClick={() => (recording ? stop() : startRecording())} aria-label={recording ? 'Aufnahme beenden' : 'Aufnehmen'} disabled={!track}>
          <Icon name="rec" size={30} />
        </button>
        <div className="seg" role="group" aria-label="Abspielbereich">
          <button aria-pressed={scope === 'section'} onClick={() => setScope('section')}>Abschnitt {section.name}</button>
          <button aria-pressed={scope === 'song'} onClick={() => setScope('song')}>Ganzes Lied</button>
        </div>
        <label className="tempo"><Icon name="tempo" />
          <input type="range" min={50} max={200} value={proj.bpm} onChange={(e) => commit((p) => ({ ...p, bpm: Number(e.target.value) }), false)} aria-label="Tempo" />
          <b>{proj.bpm}</b>&nbsp;BPM
        </label>
        <button className={`chip sm ${metro ? 'on' : ''}`} onClick={() => setMetro(!metro)} aria-pressed={metro}><Icon name="metronome" />Metronom</button>
        {level !== 'entdecker' && (
          <>
            <select value={`${proj.meter[0]}/${proj.meter[1]}`} aria-label="Taktart" onChange={(e) => { const [a, b] = e.target.value.split('/').map(Number); commit((p) => clampClips({ ...p, meter: [a, b] })); }}>
              {METERS.map(([a, b]) => <option key={`${a}/${b}`}>{a}/{b}</option>)}
            </select>
            <select value={grid} aria-label="Raster" onChange={(e) => commit((p) => ({ ...p, grid: Number(e.target.value) }))}>
              <option value={2}>Raster: Achtel</option><option value={4}>Raster: Sechzehntel</option>
            </select>
          </>
        )}
        <span className="muted small">{Math.floor(totalSec / 60)}:{String(totalSec % 60).padStart(2, '0')} min</span>
      </div>

      <div className="arrange">
        <div className="sections" role="tablist" aria-label="Abschnitte">
          {proj.sections.map((s, i) => (
            <button key={s.id} role="tab" aria-selected={s.id === section.id} className={`secchip ${s.id === section.id ? 'on' : ''}`}
              style={{ ['--sc' as string]: SEC_COLORS[i % SEC_COLORS.length] }} onClick={() => setSecId(s.id)}>
              {s.name} <small>{s.bars} T.</small>
            </button>
          ))}
          <button className="chip sm" onClick={addSection}><Icon name="plus" />Abschnitt</button>
          <button className="chip sm icon" onClick={dupSection} aria-label="Abschnitt duplizieren"><Icon name="copy" /></button>
          <button className="chip sm icon" onClick={() => { setSecName(section.name); setRenameSec(true); }} aria-label="Abschnitt umbenennen"><Icon name="edit" /></button>
          <button className="chip sm icon" onClick={delSection} disabled={proj.sections.length < 2} aria-label="Abschnitt löschen"><Icon name="trash" /></button>
          <select value={section.bars} onChange={(e) => setBars(Number(e.target.value))} aria-label="Länge des Abschnitts">
            {[1, 2, 4, 8].map((b) => <option key={b} value={b}>{b} {b === 1 ? 'Takt' : 'Takte'}</option>)}
          </select>
        </div>
        <div className="arrstrip" aria-label="Arrangement (Reihenfolge)">
          <span className="muted small">Reihenfolge:</span>
          {proj.arrangement.map((id, i) => {
            const s = proj.sections.find((x) => x.id === id)!;
            const live = head && !recording && scope === 'song' && head.sec === id && i === arrIndexOf(proj);
            return (
              <button key={i} className={`arrchip ${arrSel === i ? 'sel' : ''} ${live ? 'live' : ''}`}
                style={{ ['--sc' as string]: SEC_COLORS[secIndex(id) % SEC_COLORS.length], flexGrow: s.bars }}
                onClick={() => { setArrSel(arrSel === i ? null : i); setSecId(id); }}>{s.name}</button>
            );
          })}
          <span className="arrtools">
            {proj.sections.map((s, i) => (
              <button key={s.id} className="chip sm" style={{ ['--sc' as string]: SEC_COLORS[i % SEC_COLORS.length] }}
                onClick={() => commit((p) => ({ ...p, arrangement: [...p.arrangement, s.id].slice(0, 64) }))} aria-label={`${s.name} anhängen`}>+{s.name}</button>
            ))}
            {arrSel !== null && (
              <>
                <button className="chip sm icon" onClick={() => arrMove(-1)} aria-label="nach vorn"><Icon name="back" /></button>
                <button className="chip sm icon" onClick={() => arrMove(1)} aria-label="nach hinten"><Icon name="next" /></button>
                <button className="chip sm icon" onClick={arrRemove} disabled={proj.arrangement.length < 2} aria-label="aus der Reihenfolge entfernen"><Icon name="close" /></button>
              </>
            )}
          </span>
        </div>
      </div>

      <div className="studiomain">
        <aside className="tracks" aria-label="Spuren">
          {proj.tracks.map((t) => (
            <div key={t.id} className={`trk ${t.id === track?.id ? 'on' : ''}`} onClick={() => setTrackId(t.id)}>
              <InstrumentArt id={t.instrument} />
              <div className="trkbody">
                <select value={t.instrument} aria-label="Instrument der Spur" onClick={(e) => e.stopPropagation()}
                  onChange={(e) => { const i = e.target.value as InstrumentId; setTrack(t.id, (x) => ({ ...x, instrument: i, name: INSTRUMENTS[i].name })); }}>
                  {STUDIO_INSTS.map((i) => <option key={i} value={i}>{INSTRUMENTS[i].name}</option>)}
                </select>
                <div className="trkctl">
                  <button className={`ms ${t.mute ? 'on' : ''}`} aria-pressed={t.mute} onClick={(e) => { e.stopPropagation(); setTrack(t.id, (x) => ({ ...x, mute: !x.mute })); }}>M</button>
                  <button className={`ms solo ${t.solo ? 'on' : ''}`} aria-pressed={t.solo} onClick={(e) => { e.stopPropagation(); setTrack(t.id, (x) => ({ ...x, solo: !x.solo })); }}>S</button>
                  <input type="range" min={0} max={1.2} step={0.02} value={t.volume} aria-label={`Lautstärke ${t.name}`}
                    onClick={(e) => e.stopPropagation()} onChange={(e) => { const v = Number(e.target.value); setTrack(t.id, (x) => ({ ...x, volume: v }), false); trackBus({ ...t, volume: v }); }} />
                  <button className="ms del" onClick={(e) => { e.stopPropagation(); delTrack(t.id); }} disabled={proj.tracks.length < 2} aria-label={`Spur ${t.name} löschen`}><Icon name="trash" /></button>
                </div>
                {t.instrument === 'synthesizer' && (
                  <select value={t.patch?.name ?? PRESETS[0].name} aria-label="Klangfarbe" onClick={(e) => e.stopPropagation()}
                    onChange={(e) => { const pp = PRESETS.find((x) => x.name === e.target.value); setTrack(t.id, (x) => ({ ...x, patch: pp })); }}>
                    {PRESETS.map((pp) => <option key={pp.name}>{pp.name}</option>)}
                  </select>
                )}
              </div>
            </div>
          ))}
          <button className="chip" onClick={() => setAddOpen(true)} disabled={proj.tracks.length >= 16}><Icon name="plus" />Spur</button>
        </aside>

        <div className="seqwrap">
          <div className="seqtools row">
            <b>{track ? INSTRUMENTS[track.instrument].name : ''} · Abschnitt {section.name}</b>
            <div className="grow" />
            {!isDrum && (
              <>
                <span className="muted small">Notenlänge</span>
                <div className="seg" role="group" aria-label="Notenlänge">
                  {[1, 2, 4, 8].filter((n) => n <= steps).map((n) => <button key={n} aria-pressed={noteLen === n} onClick={() => setNoteLen(n)}>{lenName(n, grid)}</button>)}
                </div>
                <button className="chip sm icon" onClick={() => setOctave((o) => o - 1)} aria-label="Oktave tiefer"><Icon name="minus" /></button>
                <button className="chip sm icon" onClick={() => setOctave((o) => o + 1)} aria-label="Oktave höher"><Icon name="plus" /></button>
                {level === 'komponist' && <Toggle label="chromatisch" checked={chromatic} onChange={setChromatic} />}
              </>
            )}
            {level !== 'entdecker' && <button className="chip sm" onClick={() => track && setClip(track.id, section.id, (x) => x.map((e) => ({ ...e, start: quantize(e.start, grid) % secLen, dur: Math.max(1 / grid, quantize(e.dur, grid)) })))}>Quantisieren</button>}
            <button className="chip sm" onClick={() => track && setClip(track.id, section.id, () => [])} disabled={!evs.length}><Icon name="trash" />Leeren</button>
          </div>
          <div className="seq" onPointerDown={onGridDown} style={{ ['--steps' as string]: steps }}>
            {rows.map((r) => (
              <div key={r} className={`seqrow ${!isDrum && isBlack(r) ? 'blk' : ''} ${!isDrum && r % 12 === 0 ? 'cc' : ''}`}>
                <span className="seqlabel">{isDrum ? DRUM_MAP[r]?.name ?? r : helmholtz(r)}</span>
                {Array.from({ length: steps }, (_, s) => {
                  const st = cellMap.get(`${r}:${s}`);
                  return <div key={s} data-r={r} data-s={s} className={`cell ${st ?? ''} ${s % grid === 0 ? 'beat' : ''} ${s % (grid * bpb) === 0 ? 'barl' : ''}`} />;
                })}
              </div>
            ))}
            {headStep !== null && <i className="playhead" style={{ left: `calc(var(--lw) + (100% - var(--lw)) * ${headStep / steps})` }} />}
          </div>
        </div>
      </div>

      <div className="liveinput">
        {!load.ready ? (load.error ? <div className="panel">Klänge fehlen ({load.error}).</div> : <Loader done={load.done} total={load.total} />) : isDrum ? (
          <div className="pads">
            {(level === 'entdecker' ? DRUM_ROWS_EASY : DRUM_ROWS_FULL.slice(0, 10)).map((n) => (
              <button key={n} className="pad" onPointerDown={() => liveDown(n, 0.85)} onPointerUp={() => liveUp(n)}>{DRUM_MAP[n]?.name}</button>
            ))}
          </div>
        ) : (
          <Keyboard from={kRange[0]} to={kRange[1]} colors={prof.settings.aids.colors} names={prof.settings.aids.names} naming={prof.settings.naming}
            onDown={liveDown} onUp={liveUp} label="Live spielen und aufnehmen" />
        )}
        <div className="livectl">
          <Toggle label="Einzählen" checked={countIn} onChange={setCountIn} />
          <Toggle label="Aufnahme ins Raster ziehen" checked={quantRec} onChange={setQuantRec} />
          {recording && <span className="recdot">Aufnahme läuft – spiel mit!</span>}
        </div>
      </div>

      {addOpen && (
        <Sheet title="Neue Spur" onClose={() => setAddOpen(false)}>
          <div className="instpick">
            {STUDIO_INSTS.map((i) => (
              <button key={i} className="instopt" onClick={() => addTrack(i)}><InstrumentArt id={i} /><span>{INSTRUMENTS[i].name}</span></button>
            ))}
          </div>
        </Sheet>
      )}
      {renameSec && (
        <Sheet title="Abschnitt umbenennen" center onClose={() => setRenameSec(false)}>
          <label className="field">Name<input type="text" value={secName} maxLength={16} onChange={(e) => setSecName(e.target.value)} autoFocus /></label>
          <div className="row" style={{ marginTop: 12 }}>
            {['Strophe', 'Refrain', 'Intro', 'Schluss'].map((n) => <button key={n} className="chip sm" onClick={() => setSecName(n)}>{n}</button>)}
            <button className="chip primary" onClick={() => { const id = section.id; const nm = secName.trim() || section.name; commit((p) => ({ ...p, sections: p.sections.map((s) => (s.id === id ? { ...s, name: nm } : s)) })); setRenameSec(false); }}><Icon name="check" />Speichern</button>
          </div>
        </Sheet>
      )}
      {busy && <div className="busy" role="status"><Loader done={0} total={1} label={busy} /></div>}
    </section>
  );
}

/** Ereignisse, die nach einer Längenänderung über das Abschnittsende ragen, kürzen oder entfernen. */
function clampClips(p: Project): Project {
  return {
    ...p,
    tracks: p.tracks.map((t) => {
      const clips: Track['clips'] = {};
      for (const [sid, evs] of Object.entries(t.clips)) {
        const s = p.sections.find((x) => x.id === sid);
        if (!s) continue;
        const len = sectionBeats(p, s);
        clips[sid] = evs.filter((e) => e.start < len).map((e) => ({ ...e, dur: Math.min(e.dur, len - e.start) }));
      }
      return { ...t, clips };
    }),
  };
}

function lenName(n: number, grid: number) {
  const beats = n / grid;
  return beats === 0.25 ? '𝅘𝅥𝅯' : beats === 0.5 ? '♪' : beats === 1 ? '♩' : beats === 2 ? '𝅗𝅥' : beats === 4 ? '𝅝' : `${beats}`;
}

/** Index des gerade laufenden Arrangement-Eintrags (für die Markierung). */
function arrIndexOf(p: Project) {
  const pos = transport.position;
  let off = 0;
  for (let i = 0; i < p.arrangement.length; i++) {
    const s = p.sections.find((x) => x.id === p.arrangement[i])!;
    const len = sectionBeats(p, s);
    if (pos < off + len) return i;
    off += len;
  }
  return -1;
}
