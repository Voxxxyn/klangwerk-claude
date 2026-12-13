import { beforeEach, describe, expect, it } from 'vitest';
import * as db from '../../src/data/db';
import { deleteProfile, listProfiles, listProjects, loadAppSettings, makeBackup, migrateProfile, newProfile, resetProgress, restoreBackup, saveAppSettings, saveProfile, saveProject } from '../../src/data/profiles';
import { newProject } from '../../src/studio/model';

beforeEach(async () => {
  await db.clearStore('profiles');
  await db.clearStore('projects');
  await db.clearStore('meta');
});

describe('Profile', () => {
  it('legt Profile mit stufengerechten Lernhilfen an', () => {
    const a = newProfile('  Lina  ', 'eule', 'entdecker');
    expect(a.name).toBe('Lina');
    expect(a.settings.aids.colors).toBe(true);
    expect(a.settings.aids.names).toBe(false);
    const b = newProfile('', 'fuchs', 'komponist');
    expect(b.name).toBe('Musiker');
    expect(b.settings.aids.colors).toBe(false);
  });
  it('migriert unvollständige Datensätze ohne Datenverlust', () => {
    const p = migrateProfile({ id: 'x1', name: 'Mia', level: 'quatsch', progress: { songs: { ode: { plays: 2, best: 80 } } }, stamps: ['klavier'] });
    expect(p.id).toBe('x1');
    expect(p.level).toBe('entdecker');
    expect(p.progress.songs.ode.best).toBe(80);
    expect(p.progress.lessons).toEqual({});
    expect(p.stamps).toEqual(['klavier']);
    expect(p.settings.aids).toBeDefined();
  });
  it('setzt Fortschritt zurück, behält aber Name und Figur', () => {
    const p = newProfile('Mia', 'hase', 'musiker');
    p.stamps = ['klavier'];
    p.progress.games.tempo = { plays: 1, stars: 3, best: 1 };
    const r = resetProgress(p);
    expect(r.name).toBe('Mia');
    expect(r.avatar).toBe('hase');
    expect(r.id).toBe(p.id);
    expect(r.stamps).toEqual([]);
    expect(r.progress.games).toEqual({});
  });
  it('speichert getrennt je Profil und löscht Projekte mit dem Profil', async () => {
    const a = newProfile('A', 'fuchs', 'entdecker');
    const b = newProfile('B', 'eule', 'komponist');
    await saveProfile(a);
    await saveProfile(b);
    await saveProject(newProject(a.id, 'A1'));
    await saveProject(newProject(b.id, 'B1'));
    expect((await listProfiles()).map((p) => p.name).sort()).toEqual(['A', 'B']);
    expect((await listProjects(a.id)).map((p) => p.name)).toEqual(['A1']);
    await deleteProfile(a.id);
    expect((await listProfiles()).map((p) => p.name)).toEqual(['B']);
    expect(await listProjects(a.id)).toEqual([]);
    expect(await listProjects(b.id)).toHaveLength(1);
  });
});

describe('Sicherung', () => {
  it('exportiert ohne Eltern-PIN und spielt zusammenführend wieder ein', async () => {
    const a = newProfile('A', 'fuchs', 'entdecker');
    await saveProfile(a);
    await saveProject(newProject(a.id, 'Lied'));
    await saveAppSettings({ theme: 'night', volume: 0.5, parentPin: '1234' });
    const backup = JSON.parse(JSON.stringify(await makeBackup()));
    expect(backup.format).toBe('klangwerk-sicherung');
    expect(backup.app.parentPin).toBeUndefined();
    expect(backup.profiles).toHaveLength(1);
    expect(backup.projects).toHaveLength(1);

    await saveProfile(newProfile('Neu', 'wal', 'musiker'));
    const r = await restoreBackup(backup, 'merge');
    expect(r).toEqual({ profiles: 1, projects: 1 });
    expect(await listProfiles()).toHaveLength(2);
    await restoreBackup(backup, 'replace');
    expect((await listProfiles()).map((p) => p.name)).toEqual(['A']);
    expect((await loadAppSettings()).theme).toBe('night');
  });
  it('lehnt fremde oder beschädigte Dateien ab und ändert dann nichts', async () => {
    await saveProfile(newProfile('Bleibt', 'igel', 'entdecker'));
    await expect(restoreBackup({ format: 'x' }, 'replace')).rejects.toThrow(/keine Klangwerk/);
    await expect(restoreBackup({ format: 'klangwerk-sicherung', version: 7, profiles: [], projects: [] }, 'replace')).rejects.toThrow(/Version/);
    await expect(restoreBackup({ format: 'klangwerk-sicherung', version: 1, profiles: [], projects: [{ format: 'klangwerk-projekt', version: 2, name: 'x', bpm: 5 }] }, 'replace')).rejects.toThrow();
    expect((await listProfiles()).map((p) => p.name)).toEqual(['Bleibt']);
  });
});
