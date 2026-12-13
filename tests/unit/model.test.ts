import { describe, expect, it } from 'vitest';
import { flatten, migrateProject, newProject, quantize, sectionBeats, totalBeats, uid, validateProject, type Project } from '../../src/studio/model';

function sample(): Project {
  const p = newProject('kind1', 'Test');
  const a = p.sections[0];
  const b = { id: 'b', name: 'B', bars: 1 };
  p.sections.push(b);
  p.arrangement = [a.id, b.id, a.id];
  p.tracks[1].clips[a.id] = [{ id: 'e1', pitch: 60, start: 0, dur: 1, vel: 0.8 }, { id: 'e2', pitch: 64, start: 4, dur: 1, vel: 0.8 }];
  p.tracks[1].clips.b = [{ id: 'e3', pitch: 67, start: 2, dur: 1, vel: 0.8 }];
  return p;
}

describe('Studio-Projektmodell', () => {
  it('erzeugt ein gültiges neues Projekt mit drei Spuren', () => {
    const p = newProject('x');
    expect(p.format).toBe('klangwerk-projekt');
    expect(p.tracks.map((t) => t.instrument)).toEqual(['schlagzeug', 'klavier', 'ebass']);
    expect(() => validateProject(structuredClone(p))).not.toThrow();
  });
  it('rechnet Takte, Abschnitte und Arrangement', () => {
    const p = sample();
    expect(sectionBeats(p, p.sections[0])).toBe(8);
    expect(totalBeats(p)).toBe(8 + 4 + 8);
    p.meter = [3, 4];
    expect(totalBeats(p)).toBe(6 + 3 + 6);
    p.meter = [6, 8];
    expect(sectionBeats(p, p.sections[0])).toBe(6);
  });
  it('flacht das Arrangement mit absoluten Positionen ab', () => {
    const p = sample();
    const ev = flatten(p);
    expect(ev.map((e) => [e.pitch, e.abs])).toEqual([[60, 0], [64, 4], [67, 10], [60, 12], [64, 16]]);
    expect(flatten(p, 'b').map((e) => e.abs)).toEqual([2]);
  });
  it('beachtet Stumm und Solo', () => {
    const p = sample();
    p.tracks[1].mute = true;
    expect(flatten(p)).toHaveLength(0);
    p.tracks[1].mute = false;
    p.tracks[0].solo = true;
    expect(flatten(p)).toHaveLength(0);
    p.tracks[1].solo = true;
    expect(flatten(p)).toHaveLength(5);
  });
  it('quantisiert auf das Raster', () => {
    expect(quantize(1.24, 4)).toBe(1.25);
    expect(quantize(0.74, 2)).toBe(0.5);
  });
  it('erzeugt eindeutige IDs', () => {
    expect(new Set(Array.from({ length: 500 }, uid)).size).toBe(500);
  });
  it('migriert Projekte der Version 1', () => {
    const v1 = { format: 'klangwerk-projekt', version: 1, name: 'Alt', bpm: 90, meter: [4, 4], bars: 4, tracks: [{ id: 't', name: 'K', instrument: 'klavier', events: [{ pitch: 60, start: 0, dur: 1, vel: 1 }] }] };
    const p = migrateProject(v1);
    expect(p.version).toBe(2);
    expect(p.sections).toHaveLength(1);
    expect(p.sections[0].bars).toBe(4);
    expect(p.tracks[0].clips[p.sections[0].id]).toHaveLength(1);
    expect(p.tracks[0].volume).toBe(0.8);
  });
  it('weist kaputte oder fremde Dateien ab', () => {
    expect(() => migrateProject(null)).toThrow();
    expect(() => migrateProject({ format: 'anders' })).toThrow(/Dateiformat/);
    const p = newProject('x');
    expect(() => migrateProject({ ...structuredClone(p), version: 99 })).toThrow(/neueren/);
    expect(() => validateProject({ ...structuredClone(p), bpm: 1000 })).toThrow(/Tempo/);
    expect(() => validateProject({ ...structuredClone(p), meter: [9, 4] })).toThrow(/Taktart/);
    expect(() => validateProject({ ...structuredClone(p), arrangement: ['gibtsnicht'] })).toThrow(/Arrangement/);
    const bad = structuredClone(p);
    bad.tracks[0].instrument = 'dudelsack' as never;
    expect(() => validateProject(bad)).toThrow(/Instrument/);
    const badNote = structuredClone(p);
    badNote.tracks[0].clips[p.sections[0].id] = [{ id: 'e4', pitch: 60, start: -1, dur: 1, vel: 1 }];
    expect(() => validateProject(badNote)).toThrow(/Note/);
  });
  it('begrenzt Lautstärke und Panorama', () => {
    const p = structuredClone(newProject('x'));
    p.tracks[0].volume = 9;
    p.tracks[0].pan = -5;
    const v = validateProject(p);
    expect(v.tracks[0].volume).toBe(1.2);
    expect(v.tracks[0].pan).toBe(-1);
  });
});
