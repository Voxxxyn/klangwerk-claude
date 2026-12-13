import { describe, expect, it } from 'vitest';
import { SONGS, buildSong, parseNote } from '../../src/music/songs';
import { LESSONS } from '../../src/learn/lessons';
import { GAMES, rhythmError, starsFor } from '../../src/learn/games/games';
import { KNOWLEDGE } from '../../src/learn/knowledge';
import { STORIES, storyInstruments } from '../../src/stage/stories';
import { ALL_PLAYABLE } from '../../src/app/catalog';
import { INSTRUMENTS } from '../../src/audio/instruments';

const REQUIRED_SONGS = ['entchen', 'jakob', 'haenschen', 'weihnachtsmann', 'ode'];

describe('Liederbibliothek', () => {
  it('parst Töne in deutscher und internationaler Schreibweise', () => {
    expect(parseNote('C4')).toEqual({ midi: 60, beats: 1 });
    expect(parseNote('A4:2')).toEqual({ midi: 69, beats: 2 });
    expect(parseNote('H3')).toEqual({ midi: 59, beats: 1 });
    expect(parseNote('F#4:0.5')).toEqual({ midi: 66, beats: 0.5 });
    expect(parseNote('Bb3')).toEqual({ midi: 58, beats: 1 });
    expect(parseNote('R:2')).toEqual({ midi: null, beats: 2 });
    expect(() => parseNote('X9')).toThrow();
  });
  it('enthält die Pflichtlieder', () => {
    const ids = SONGS.map((s) => s.id);
    for (const id of REQUIRED_SONGS) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it.each(SONGS.map((s) => [s.id, s] as const))('%s: Melodie, Akkorde und Takte sind stimmig', (_id, s) => {
    expect(s.notes.length).toBeGreaterThan(8);
    const bar = (s.meter[0] * 4) / s.meter[1];
    // ganze Takte (ein Auftakt wird durch einen verkürzten Schlusstakt ausgeglichen)
    expect((s.totalBeats / bar) % 1).toBeCloseTo(0, 6);
    for (const n of s.notes) {
      expect(n.beats).toBeGreaterThan(0);
      if (n.midi !== null) {
        expect(n.midi).toBeGreaterThanOrEqual(43);
        expect(n.midi).toBeLessThanOrEqual(88);
      }
    }
    expect(s.chords.length).toBeGreaterThan(0);
    for (const c of s.chords) expect(c.start).toBeLessThan(s.totalBeats + 1e-6);
    const lastChordEnd = Math.max(...s.chords.map((c) => c.start + c.beats));
    expect(lastChordEnd).toBeCloseTo(s.totalBeats, 6);
    expect(s.bpm).toBeGreaterThanOrEqual(40);
    expect(s.bpm).toBeLessThanOrEqual(200);
    expect(s.origin.length).toBeGreaterThan(3);
  });
  it('verteilt Silben auf Töne und überspringt "_"', () => {
    const s = buildSong({ id: 't', title: 't', origin: 'Test', meter: [4, 4], bpm: 100, level: 1, key: 'C-Dur', melody: 'C4 D4 E4 F4', lyrics: 'a _ c', chords: 'C' });
    expect(s.notes.map((n) => n.lyric)).toEqual(['a', undefined, 'c', undefined]);
    expect(s.totalBeats).toBe(4);
  });
});

describe('Lerninhalte', () => {
  it('hat 10 Lektionen und 12 Spiele mit eindeutigen IDs', () => {
    expect(LESSONS).toHaveLength(10);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(10);
    expect(GAMES).toHaveLength(12);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(12);
    for (const l of LESSONS) expect(l.steps.length).toBeGreaterThan(1);
  });
  it('Instrumentenkunde deckt alle 12 Instrumente ab', () => {
    expect(new Set(KNOWLEDGE.map((k) => k.id))).toEqual(new Set(ALL_PLAYABLE));
    for (const k of KNOWLEDGE) {
      expect(k.more.length).toBeGreaterThan(0);
      expect(k.quiz.q.length).toBeGreaterThan(0);
      expect(k.parts.length).toBeGreaterThan(0);
    }
  });
  it('5 Klanggeschichten mit gültigen Instrumenten', () => {
    expect(STORIES).toHaveLength(5);
    for (const s of STORIES) {
      expect(s.scenes.length).toBeGreaterThanOrEqual(4);
      for (const id of storyInstruments(s)) expect(INSTRUMENTS[id]).toBeDefined();
      for (const sc of s.scenes) if (sc.task) expect(sc.sprites.map((x) => x.id)).toContain(sc.task);
    }
  });
});

describe('Spielauswertung', () => {
  it('vergibt Sterne freundlich (mindestens 1)', () => {
    expect(starsFor(0)).toBe(1);
    expect(starsFor(0.6)).toBe(2);
    expect(starsFor(0.85)).toBe(3);
    expect(starsFor(1)).toBe(3);
  });
  it('bewertet Rhythmen tempounabhängig', () => {
    const pat = [1, 1, 2, 1];
    const perfect = [0, 1, 2, 4];
    expect(rhythmError(pat, perfect)).toBeCloseTo(0, 6);
    expect(rhythmError(pat, perfect.map((t) => t * 0.6 + 3))).toBeCloseTo(0, 6);
    expect(rhythmError(pat, [0, 1, 2, 3])).toBeGreaterThan(0.1);
    expect(rhythmError(pat, [0, 1, 2])).toBe(Infinity);
    expect(rhythmError(pat, [0, 0, 0, 0])).toBe(Infinity);
  });
});
