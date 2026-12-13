/**
 * Projektformat des Musikstudios (versioniert, ereignisbasiert).
 *
 * Jede Note ist ein Ereignis mit Instrument (über die Spur), Tonhöhe, Start,
 * Dauer, Anschlagstärke und Artikulation. Zeiten in Schlägen (Viertelnoten),
 * relativ zum Anfang ihres Abschnitts. Das Arrangement ist eine Folge von
 * Abschnitts-IDs; Wiederholungen entstehen durch mehrfaches Aufführen.
 */
import type { InstrumentId } from '../audio/instruments';
import { INSTRUMENTS } from '../audio/instruments';
import type { SynthPatch } from '../audio/synth';

export const PROJECT_VERSION = 2;

export interface NoteEvent {
  id: string;
  pitch: number;
  start: number;
  dur: number;
  vel: number;
  art?: string;
}

export interface Track {
  id: string;
  name: string;
  instrument: InstrumentId;
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  /** Ereignisse je Abschnitt */
  clips: Record<string, NoteEvent[]>;
  patch?: SynthPatch;
}

export interface Section {
  id: string;
  name: string;
  bars: number;
}

export interface Project {
  format: 'klangwerk-projekt';
  version: number;
  id: string;
  profileId: string;
  name: string;
  bpm: number;
  meter: [number, number];
  /** Rasterauflösung: Schritte pro Schlag (2 = Achtel, 4 = Sechzehntel) */
  grid: number;
  sections: Section[];
  arrangement: string[];
  tracks: Track[];
  created: number;
  updated: number;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function newTrack(instrument: InstrumentId, name?: string): Track {
  return {
    id: uid(), name: name ?? INSTRUMENTS[instrument].name, instrument, volume: 0.8, pan: 0, mute: false, solo: false, clips: {},
  };
}

export function newProject(profileId: string, name = 'Mein Lied'): Project {
  const a: Section = { id: uid(), name: 'A', bars: 2 };
  const now = Date.now();
  return {
    format: 'klangwerk-projekt', version: PROJECT_VERSION, id: uid(), profileId, name, bpm: 100, meter: [4, 4], grid: 2,
    sections: [a], arrangement: [a.id],
    tracks: [newTrack('schlagzeug'), newTrack('klavier'), newTrack('ebass')],
    created: now, updated: now,
  };
}

export const beatsPerBar = (p: Project) => (p.meter[0] * 4) / p.meter[1];
export const sectionBeats = (p: Project, s: Section) => s.bars * beatsPerBar(p);

export function totalBeats(p: Project) {
  return p.arrangement.reduce((sum, id) => {
    const s = p.sections.find((x) => x.id === id);
    return sum + (s ? sectionBeats(p, s) : 0);
  }, 0);
}

export interface FlatEvent extends NoteEvent {
  abs: number;
  track: Track;
}

/** Alle hörbaren Ereignisse des Arrangements mit absoluter Position. */
export function flatten(p: Project, onlySection?: string): FlatEvent[] {
  const anySolo = p.tracks.some((t) => t.solo);
  const audible = p.tracks.filter((t) => !t.mute && (!anySolo || t.solo));
  const out: FlatEvent[] = [];
  let off = 0;
  const order = onlySection ? [onlySection] : p.arrangement;
  for (const sid of order) {
    const s = p.sections.find((x) => x.id === sid);
    if (!s) continue;
    for (const t of audible) for (const e of t.clips[sid] ?? []) out.push({ ...e, abs: off + e.start, track: t });
    off += sectionBeats(p, s);
  }
  return out.sort((a, b) => a.abs - b.abs);
}

export function quantize(beat: number, grid: number) {
  return Math.round(beat * grid) / grid;
}

/* ---------- Validierung & Migration ---------- */
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function migrateProject(raw: any): Project {
  if (!raw || typeof raw !== 'object') throw new Error('Keine Projektdatei');
  let p = { ...raw };
  if (p.format !== 'klangwerk-projekt') throw new Error('Unbekanntes Dateiformat');
  if (!isNum(p.version) || p.version > PROJECT_VERSION) throw new Error('Projekt stammt aus einer neueren Klangwerk-Version');
  if (p.version < 2) {
    // v1: Spuren hatten eine flache Ereignisliste ohne Abschnitte
    const s: Section = { id: uid(), name: 'A', bars: p.bars ?? 2 };
    p = {
      ...p, version: 2, sections: [s], arrangement: [s.id],
      tracks: (p.tracks ?? []).map((t: any) => ({ ...t, clips: { [s.id]: t.events ?? [] } })),
    };
    delete p.bars;
  }
  return validateProject(p);
}

export function validateProject(p: any): Project {
  const err = (m: string) => {
    throw new Error(`Projekt ungültig: ${m}`);
  };
  if (typeof p.name !== 'string') err('Name');
  if (!isNum(p.bpm) || p.bpm < 30 || p.bpm > 260) err('Tempo');
  if (!Array.isArray(p.meter) || p.meter.length !== 2 || ![2, 3, 4, 5, 6, 7].includes(p.meter[0]) || ![4, 8].includes(p.meter[1])) err('Taktart');
  if (!Array.isArray(p.sections) || !p.sections.length) err('Abschnitte');
  for (const s of p.sections) if (typeof s.id !== 'string' || !isNum(s.bars) || s.bars < 1 || s.bars > 64) err('Abschnitt');
  if (!Array.isArray(p.arrangement) || p.arrangement.some((id: string) => !p.sections.find((s: Section) => s.id === id))) err('Arrangement');
  if (!Array.isArray(p.tracks) || p.tracks.length > 16) err('Spuren');
  for (const t of p.tracks) {
    if (!(t.instrument in INSTRUMENTS)) err(`Instrument ${t.instrument}`);
    if (!t.clips || typeof t.clips !== 'object') err('Spurinhalt');
    for (const evs of Object.values(t.clips) as NoteEvent[][]) {
      if (!Array.isArray(evs) || evs.length > 5000) err('Ereignisse');
      for (const e of evs) if (!isNum(e.pitch) || !isNum(e.start) || !isNum(e.dur) || !isNum(e.vel) || e.start < 0 || e.dur <= 0) err('Note');
    }
    t.volume = isNum(t.volume) ? Math.min(1.2, Math.max(0, t.volume)) : 0.8;
    t.pan = isNum(t.pan) ? Math.min(1, Math.max(-1, t.pan)) : 0;
    t.mute = !!t.mute;
    t.solo = !!t.solo;
  }
  if (!isNum(p.grid)) p.grid = 2;
  if (typeof p.id !== 'string') p.id = uid();
  if (!isNum(p.created)) p.created = Date.now();
  p.updated = isNum(p.updated) ? p.updated : Date.now();
  return p as Project;
}
