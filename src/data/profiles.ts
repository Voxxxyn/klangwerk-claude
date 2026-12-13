/**
 * Profile: Name, Avatar, Lernstufe, Einstellungen, Fortschritt, Pass,
 * Abzeichen, Liederbuch, Favoriten. Versioniert mit Datenmigration.
 */
import * as db from './db';
import type { Project } from '../studio/model';
import { migrateProject } from '../studio/model';

export const PROFILE_SCHEMA = 1;

export type Level = 'entdecker' | 'musiker' | 'komponist';
export type AvatarId = 'fuchs' | 'eule' | 'hase' | 'baer' | 'wal' | 'igel';

export interface Aids {
  colors: boolean;
  names: boolean;
  chords: boolean;
  hints: boolean;
  pitch: boolean;
  metronome: boolean;
  accompaniment: boolean;
}

export interface ProfileSettings {
  aids: Aids;
  /** Notennamen: deutsch (C D E … H) oder Silben (do re mi) */
  naming: 'de' | 'solmisation';
  readAloud: boolean;
  leftHanded: boolean;
}

export interface Progress {
  lessons: Record<string, { step: number; done: boolean; at?: number }>;
  games: Record<string, { plays: number; stars: number; best: number }>;
  songs: Record<string, { plays: number; best: number; mode?: string }>;
  played: Record<string, number>;
  theory: Record<string, boolean>;
  knowledge: Record<string, number>;
  stories: Record<string, boolean>;
  isles: string[];
}

export interface Profile {
  schema: number;
  id: string;
  name: string;
  avatar: AvatarId;
  level: Level;
  created: number;
  settings: ProfileSettings;
  progress: Progress;
  /** Stempel im Instrumentenpass (Instrument-IDs) */
  stamps: string[];
  badges: string[];
  favorites: string[];
  /** Persönliches Liederbuch: Lied-IDs */
  songbook: string[];
}

export const DEFAULT_AIDS: Record<Level, Aids> = {
  entdecker: { colors: true, names: false, chords: false, hints: true, pitch: true, metronome: false, accompaniment: true },
  musiker: { colors: true, names: true, chords: true, hints: true, pitch: true, metronome: false, accompaniment: false },
  komponist: { colors: false, names: true, chords: true, hints: false, pitch: false, metronome: false, accompaniment: false },
};

export function newProfile(name: string, avatar: AvatarId, level: Level): Profile {
  return {
    schema: PROFILE_SCHEMA,
    id: Math.random().toString(36).slice(2, 10),
    name: name.trim().slice(0, 20) || 'Musiker',
    avatar,
    level,
    created: Date.now(),
    settings: { aids: { ...DEFAULT_AIDS[level] }, naming: 'de', readAloud: true, leftHanded: false },
    progress: { lessons: {}, games: {}, songs: {}, played: {}, theory: {}, knowledge: {}, stories: {}, isles: [] },
    stamps: [],
    badges: [],
    favorites: [],
    songbook: [],
  };
}

/** Fehlende Felder ergänzen, alte Schemata anheben – bricht nie mit Datenverlust ab. */
export function migrateProfile(raw: any): Profile {
  const base = newProfile(String(raw?.name ?? 'Musiker'), (raw?.avatar ?? 'fuchs') as AvatarId, (raw?.level ?? 'entdecker') as Level);
  const p: Profile = {
    ...base,
    ...raw,
    settings: { ...base.settings, ...(raw?.settings ?? {}), aids: { ...base.settings.aids, ...(raw?.settings?.aids ?? {}) } },
    progress: { ...base.progress, ...(raw?.progress ?? {}) },
    stamps: Array.isArray(raw?.stamps) ? raw.stamps : [],
    badges: Array.isArray(raw?.badges) ? raw.badges : [],
    favorites: Array.isArray(raw?.favorites) ? raw.favorites : [],
    songbook: Array.isArray(raw?.songbook) ? raw.songbook : [],
    id: typeof raw?.id === 'string' ? raw.id : base.id,
  };
  if (!['entdecker', 'musiker', 'komponist'].includes(p.level)) p.level = 'entdecker';
  p.schema = PROFILE_SCHEMA;
  return p;
}

export async function listProfiles(): Promise<Profile[]> {
  const all = await db.getAll<any>('profiles');
  return all.map(migrateProfile).sort((a, b) => a.created - b.created);
}

export const saveProfile = (p: Profile) => db.put('profiles', p);

export async function deleteProfile(id: string) {
  for (const pr of await listProjects(id)) await db.del('projects', pr.id);
  await db.del('profiles', id);
}

/** Fortschritt eines Profils zurücksetzen (Name/Avatar/Projekte bleiben). */
export function resetProgress(p: Profile): Profile {
  const fresh = newProfile(p.name, p.avatar, p.level);
  return { ...p, progress: fresh.progress, stamps: [], badges: [], songbook: [], favorites: [] };
}

export async function listProjects(profileId: string): Promise<Project[]> {
  const all = await db.getAllBy<any>('projects', 'profileId', profileId);
  const out: Project[] = [];
  for (const r of all) {
    try {
      out.push(migrateProject(r));
    } catch (e) {
      console.warn('Projekt übersprungen', e);
    }
  }
  return out.sort((a, b) => b.updated - a.updated);
}
export const saveProject = (p: Project) => db.put('projects', { ...p, updated: Date.now() });
export const deleteProject = (id: string) => db.del('projects', id);

/* ---------- Globale Einstellungen ---------- */
export interface AppSettings {
  theme: 'system' | 'day' | 'night';
  volume: number;
  lastProfile?: string;
  parentPin?: string;
  voice?: string;
  onboarded?: boolean;
}
export const DEFAULT_APP: AppSettings = { theme: 'system', volume: 0.85 };

export async function loadAppSettings(): Promise<AppSettings> {
  return { ...DEFAULT_APP, ...((await db.get<AppSettings>('meta', 'app')) ?? {}) };
}
export const saveAppSettings = (s: AppSettings) => db.put('meta', s, 'app');

/* ---------- Sicherung ---------- */
export interface Backup {
  format: 'klangwerk-sicherung';
  version: 1;
  created: string;
  app: AppSettings;
  profiles: Profile[];
  projects: Project[];
}

export async function makeBackup(): Promise<Backup> {
  const profiles = await listProfiles();
  const projects = (await Promise.all(profiles.map((p) => listProjects(p.id)))).flat();
  const app = await loadAppSettings();
  return { format: 'klangwerk-sicherung', version: 1, created: new Date().toISOString(), app: { ...app, parentPin: undefined }, profiles, projects };
}

/** Sicherung prüfen und einspielen. mode 'merge' ersetzt nur gleiche IDs, 'replace' löscht vorher alles. */
export async function restoreBackup(raw: unknown, mode: 'merge' | 'replace'): Promise<{ profiles: number; projects: number }> {
  const b = raw as Backup;
  if (!b || b.format !== 'klangwerk-sicherung') throw new Error('Das ist keine Klangwerk-Sicherung.');
  if (b.version !== 1) throw new Error('Sicherung aus einer unbekannten Version.');
  if (!Array.isArray(b.profiles) || !Array.isArray(b.projects)) throw new Error('Sicherung ist beschädigt.');
  const profiles = b.profiles.map(migrateProfile);
  const projects = b.projects.map((p) => migrateProject(p));
  if (mode === 'replace') {
    await db.clearStore('profiles');
    await db.clearStore('projects');
  }
  for (const p of profiles) await db.put('profiles', p);
  for (const p of projects) await db.put('projects', p);
  return { profiles: profiles.length, projects: projects.length };
}
