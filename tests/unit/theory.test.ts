import { describe, expect, it } from 'vitest';
import { chordNotes, chordSymbol, colorOf, helmholtz, hz, isBlack, noteName, parseChord, scaleNotes, shapeOf, staffStep, transpose } from '../../src/music/theory';

describe('Musiktheorie (deutsche Notennamen)', () => {
  it('verwendet H und B nach deutscher Konvention', () => {
    expect(noteName(71)).toBe('H');
    expect(noteName(70, true)).toBe('B');
    expect(noteName(66)).toBe('Fis');
    expect(noteName(63, true)).toBe('Es');
    expect(noteName(68, true)).toBe('As');
  });
  it('benennt Oktavlagen nach Helmholtz', () => {
    expect(helmholtz(60)).toBe("c'");
    expect(helmholtz(72)).toBe("c''");
    expect(helmholtz(48)).toBe('c');
    expect(helmholtz(36)).toBe('C');
    expect(helmholtz(24)).toBe(',C');
    expect(helmholtz(69)).toBe("a'");
  });
  it('rechnet Frequenzen gleichstufig', () => {
    expect(hz(69)).toBeCloseTo(440, 6);
    expect(hz(81)).toBeCloseTo(880, 6);
    expect(hz(60)).toBeCloseTo(261.63, 1);
  });
  it('erkennt schwarze Tasten', () => {
    expect([60, 61, 62, 63, 64, 65, 66].map(isBlack)).toEqual([false, true, false, true, false, false, true]);
  });
  it('gibt jedem Ton Farbe und Form; Halbtöne erben vom Stammton', () => {
    for (let m = 48; m < 84; m++) {
      expect(colorOf(m)).toMatch(/^#/);
      expect(shapeOf(m)).toBeTruthy();
    }
    expect(colorOf(61)).toBe(colorOf(60));
    expect(shapeOf(66)).toBe(shapeOf(65));
    const whites = [60, 62, 64, 65, 67, 69, 71];
    expect(new Set(whites.map(colorOf)).size).toBe(7);
    expect(new Set(whites.map(shapeOf)).size).toBe(7);
  });
  it('baut Tonleitern', () => {
    expect(scaleNotes(60, 'dur')).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(scaleNotes(57, 'moll')).toEqual([57, 59, 60, 62, 64, 65, 67, 69]);
    expect(scaleNotes(60, 'dur', 2)).toHaveLength(15);
  });
  it('parst deutsche Akkordsymbole', () => {
    expect(parseChord('C')).toEqual({ root: 0, type: '' });
    expect(parseChord('Am')).toEqual({ root: 9, type: 'm' });
    expect(parseChord('Fis7')).toEqual({ root: 6, type: '7' });
    expect(parseChord('B')).toEqual({ root: 10, type: '' });
    expect(parseChord('H')).toEqual({ root: 11, type: '' });
    expect(parseChord('Es')).toEqual({ root: 3, type: '' });
    expect(parseChord('As')).toEqual({ root: 8, type: '' });
    expect(parseChord('D/Fis')).toEqual({ root: 2, type: '' });
    expect(parseChord('X')).toBeNull();
    expect(chordNotes(60, 'm')).toEqual([60, 63, 67]);
    expect(chordSymbol(70, '')).toBe('B');
    expect(chordSymbol(66, 'm')).toBe('Fism');
  });
  it('setzt Noten auf die richtige Linie', () => {
    const e = staffStep(64), f = staffStep(65), fis = staffStep(66);
    expect(f.step - e.step).toBe(1);
    expect(fis.step).toBe(f.step);
    expect(fis.sharp).toBe(true);
    expect(staffStep(72).step - staffStep(60).step).toBe(7);
  });
  it('transponiert', () => {
    expect(transpose([60, 64, 67], 2)).toEqual([62, 66, 69]);
  });
});
