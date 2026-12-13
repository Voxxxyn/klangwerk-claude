/**
 * Musiktheorie mit deutscher Notennamen-Konvention.
 * MIDI 60 = c' (eingestrichenes c, „mittleres C“). H statt B; B = Hes.
 */

export const PC_NAMES_SHARP = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'] as const;
export const PC_NAMES_FLAT = ['C', 'Des', 'D', 'Es', 'E', 'F', 'Ges', 'G', 'As', 'A', 'B', 'H'] as const;
/** Stammtöne für Kinder (ohne Vorzeichen) – Farb- und Formcodierung. */
export const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11] as const;

/** Farben (Boomwhacker-nah) und Formen je Stammton; Halbtöne erben die Farbe des tieferen Nachbarn mit Streifen. */
export const NOTE_COLORS: Record<number, string> = {
  0: '#e2453c', 2: '#f08c2a', 4: '#f2c718', 5: '#58b04c', 7: '#27b0bf', 9: '#6f5bc8', 11: '#e2559e',
};
export type NoteShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'hexagon' | 'dome' | 'star';
export const NOTE_SHAPES: Record<number, NoteShape> = {
  0: 'circle', 2: 'square', 4: 'triangle', 5: 'diamond', 7: 'hexagon', 9: 'dome', 11: 'star',
};

export const pc = (midi: number) => ((midi % 12) + 12) % 12;
export const octaveOf = (midi: number) => Math.floor(midi / 12) - 1;
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(pc(midi));
export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export function colorOf(midi: number): string {
  const p = pc(midi);
  return NOTE_COLORS[p] ?? NOTE_COLORS[p - 1];
}
export function shapeOf(midi: number): NoteShape {
  const p = pc(midi);
  return NOTE_SHAPES[p] ?? NOTE_SHAPES[p - 1];
}

/** Notenname ohne Oktave, z. B. „Fis“ oder „B“. */
export function noteName(midi: number, flat = false): string {
  return (flat ? PC_NAMES_FLAT : PC_NAMES_SHARP)[pc(midi)];
}

/**
 * Deutscher Name mit Oktavlage nach Helmholtz:
 * C (große Oktave, 36–47), c (kleine, 48–59), c' (60–71), c'' …, ,C (Kontra).
 */
export function helmholtz(midi: number, flat = false): string {
  const base = noteName(midi, flat);
  const o = octaveOf(midi);
  if (o >= 3) return base.toLowerCase() + "'".repeat(o - 3);
  if (o === 2) return base;
  return ','.repeat(2 - o) + base;
}

/** Wissenschaftlich mit deutschen Namen, z. B. „H4“ – nur für Komponist-Ansichten. */
export function sciName(midi: number) {
  return `${noteName(midi)}${octaveOf(midi)}`;
}

export const SOLFEGE = ['do', 'di', 're', 'ri', 'mi', 'fa', 'fi', 'so', 'si', 'la', 'li', 'ti'];

/* ---------- Intervalle ---------- */
export const INTERVALS = [
  { semis: 0, name: 'Prime', short: '1', song: 'gleicher Ton' },
  { semis: 1, name: 'kleine Sekunde', short: 'k2', song: 'Der weiße Hai (Filmmusik)' },
  { semis: 2, name: 'große Sekunde', short: 'g2', song: 'Alle meine Entchen (c–d)' },
  { semis: 3, name: 'kleine Terz', short: 'k3', song: 'Kuckuck, Kuckuck' },
  { semis: 4, name: 'große Terz', short: 'g3', song: 'Oh, when the saints' },
  { semis: 5, name: 'Quarte', short: '4', song: 'O Tannenbaum' },
  { semis: 6, name: 'Tritonus', short: 'Tri', song: 'Maria (West Side Story)' },
  { semis: 7, name: 'Quinte', short: '5', song: 'Morgen kommt der Weihnachtsmann (Anfang)' },
  { semis: 8, name: 'kleine Sexte', short: 'k6', song: 'Love Story (Filmmusik)' },
  { semis: 9, name: 'große Sexte', short: 'g6', song: 'Ein Prosit der Gemütlichkeit' },
  { semis: 10, name: 'kleine Septime', short: 'k7', song: 'Star Trek (Titelmelodie)' },
  { semis: 11, name: 'große Septime', short: 'g7', song: 'Take on me (Refrain-Sprung)' },
  { semis: 12, name: 'Oktave', short: '8', song: 'Somewhere over the rainbow' },
] as const;

/* ---------- Tonleitern ---------- */
export const SCALES = {
  dur: { name: 'Dur', steps: [0, 2, 4, 5, 7, 9, 11] },
  moll: { name: 'natürliches Moll', steps: [0, 2, 3, 5, 7, 8, 10] },
  pentatonik: { name: 'Pentatonik (Dur)', steps: [0, 2, 4, 7, 9] },
  chromatisch: { name: 'chromatisch', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
} as const;
export type ScaleId = keyof typeof SCALES;

export function scaleNotes(root: number, id: ScaleId, octaves = 1): number[] {
  const out: number[] = [];
  for (let o = 0; o < octaves; o++) for (const s of SCALES[id].steps) out.push(root + o * 12 + s);
  out.push(root + octaves * 12);
  return out;
}

/* ---------- Akkorde ---------- */
export const CHORD_TYPES = {
  '': { name: 'Dur', iv: [0, 4, 7] },
  m: { name: 'Moll', iv: [0, 3, 7] },
  '7': { name: 'Dominantseptakkord', iv: [0, 4, 7, 10] },
  maj7: { name: 'großer Septakkord', iv: [0, 4, 7, 11] },
  m7: { name: 'Moll-Septakkord', iv: [0, 3, 7, 10] },
  dim: { name: 'vermindert', iv: [0, 3, 6] },
  sus4: { name: 'Quartvorhalt', iv: [0, 5, 7] },
} as const;
export type ChordType = keyof typeof CHORD_TYPES;

/** Akkordsymbol in deutscher Schreibweise: Dur groß („G“), Moll klein mit m („a“ bzw. „Am“). */
export function chordSymbol(root: number, type: ChordType): string {
  const n = noteName(root, [1, 3, 8, 10].includes(pc(root)));
  return `${n}${type}`;
}

export function chordNotes(root: number, type: ChordType): number[] {
  return CHORD_TYPES[type].iv.map((i) => root + i);
}

/** Parst „C“, „Am“, „Fis7“, „B“, „Hm“, „Es“, „D/Fis“ (Bass wird ignoriert). */
export function parseChord(sym: string): { root: number; type: ChordType } | null {
  const m = /^([A-H])(is|es|s)?(maj7|m7|m|7|dim|sus4)?(?:\/.*)?$/.exec(sym.trim());
  if (!m) return null;
  const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: 10 };
  let r = base[m[1]];
  if (m[2] === 'is') r += 1;
  if (m[2] === 'es' || m[2] === 's') r -= 1;
  return { root: (r + 12) % 12, type: (m[3] ?? '') as ChordType };
}

/* ---------- Notenwerte, Takt ---------- */
export const NOTE_VALUES = [
  { beats: 4, name: 'ganze Note', rest: 'ganze Pause', glyph: '𝅝', restGlyph: '𝄻' },
  { beats: 2, name: 'halbe Note', rest: 'halbe Pause', glyph: '𝅗𝅥', restGlyph: '𝄼' },
  { beats: 1, name: 'Viertelnote', rest: 'Viertelpause', glyph: '♩', restGlyph: '𝄽' },
  { beats: 0.5, name: 'Achtelnote', rest: 'Achtelpause', glyph: '♪', restGlyph: '𝄾' },
  { beats: 0.25, name: 'Sechzehntelnote', rest: 'Sechzehntelpause', glyph: '𝅘𝅥𝅯', restGlyph: '𝄿' },
] as const;

export const TEMPO_TERMS = [
  { bpm: 50, name: 'Largo', de: 'sehr langsam, breit' },
  { bpm: 70, name: 'Adagio', de: 'langsam' },
  { bpm: 90, name: 'Andante', de: 'gehend' },
  { bpm: 110, name: 'Moderato', de: 'mäßig schnell' },
  { bpm: 130, name: 'Allegro', de: 'schnell, fröhlich' },
  { bpm: 170, name: 'Presto', de: 'sehr schnell' },
] as const;

export function tempoTerm(bpm: number) {
  let best: (typeof TEMPO_TERMS)[number] = TEMPO_TERMS[0];
  for (const t of TEMPO_TERMS) if (bpm >= t.bpm - 10) best = t;
  return best;
}

export const DYNAMICS = [
  { sign: 'pp', name: 'pianissimo', de: 'sehr leise', vel: 0.25 },
  { sign: 'p', name: 'piano', de: 'leise', vel: 0.4 },
  { sign: 'mp', name: 'mezzopiano', de: 'halbleise', vel: 0.55 },
  { sign: 'mf', name: 'mezzoforte', de: 'halblaut', vel: 0.7 },
  { sign: 'f', name: 'forte', de: 'laut', vel: 0.85 },
  { sign: 'ff', name: 'fortissimo', de: 'sehr laut', vel: 1 },
] as const;

/**
 * Position im Violinschlüssel-System: 0 = unterste Linie (e'), jede Stufe = halber Linienabstand.
 * Liefert auch, ob ein Kreuz nötig ist.
 */
export function staffStep(midi: number): { step: number; sharp: boolean } {
  const letters = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // c c# d d# e f f# g g# a a# h → Stammtonindex
  const sharp = isBlack(midi);
  const diatonic = octaveOf(midi) * 7 + letters[pc(midi)];
  const e4 = 4 * 7 + 2;
  return { step: diatonic - e4, sharp };
}

export function transpose(notes: number[], semis: number) {
  return notes.map((n) => n + semis);
}
