/**
 * Liederbibliothek – ausschließlich gemeinfreie Melodien (Volkslieder bzw.
 * Komponisten, die vor über 70 Jahren gestorben sind). Bearbeitungen
 * (Tonart, Vereinfachung) sind eigene Arbeit.
 *
 * Notenformat: „E4 D#4:0.5 R:1 |“ – Ton + Oktave (C4 = c'), Dauer in Schlägen
 * nach dem Doppelpunkt (Standard 1), R = Pause, | = Taktstrich (nur Lesbarkeit).
 * Liedtext: Silben getrennt durch Leerzeichen, je Ton eine Silbe, „_“ = keine Silbe.
 * Akkorde: je Takt, mehrere Akkorde in einem Takt teilen ihn gleichmäßig.
 */
import { parseChord, chordNotes, type ChordType } from './theory';

export interface SongNote {
  midi: number | null;
  beats: number;
  start: number;
  lyric?: string;
}

export interface Song {
  id: string;
  title: string;
  origin: string;
  meter: [number, number];
  bpm: number;
  level: 1 | 2 | 3;
  key: string;
  notes: SongNote[];
  chords: { start: number; beats: number; symbol: string; root: number; type: ChordType }[];
  totalBeats: number;
  note?: string;
}

interface RawSong {
  id: string;
  title: string;
  origin: string;
  meter: [number, number];
  bpm: number;
  level: 1 | 2 | 3;
  key: string;
  melody: string;
  lyrics?: string;
  chords: string;
  note?: string;
}

const PCS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };

export function parseNote(tok: string): { midi: number | null; beats: number } {
  const [n, d] = tok.split(':');
  const beats = d ? Number(d) : 1;
  if (n === 'R') return { midi: null, beats };
  const m = /^([A-H])([#b]?)(\d)$/.exec(n);
  if (!m) throw new Error(`Ungültiger Ton: ${tok}`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return { midi: (Number(m[3]) + 1) * 12 + PCS[m[1]] + acc, beats };
}

export function buildSong(r: RawSong): Song {
  const toks = r.melody.split(/\s+/).filter((t) => t && t !== '|');
  const syl = r.lyrics ? r.lyrics.split(/\s+/).filter(Boolean) : [];
  let t = 0;
  let si = 0;
  const notes: SongNote[] = toks.map((tok) => {
    const n = parseNote(tok);
    const note: SongNote = { ...n, start: t };
    if (n.midi !== null && si < syl.length) {
      const s = syl[si++];
      if (s !== '_') note.lyric = s;
    }
    t += n.beats;
    return note;
  });
  const bar = (r.meter[0] * 4) / r.meter[1];
  const chords: Song['chords'] = [];
  r.chords.split('|').forEach((b, i) => {
    const syms = b.trim().split(/\s+/).filter(Boolean);
    syms.forEach((s, j) => {
      const c = parseChord(s);
      if (c) chords.push({ start: i * bar + (j * bar) / syms.length, beats: bar / syms.length, symbol: s, ...c });
    });
  });
  return { id: r.id, title: r.title, origin: r.origin, meter: r.meter, bpm: r.bpm, level: r.level, key: r.key, notes, chords, totalBeats: t, note: r.note };
}

const RAW: RawSong[] = [
  {
    id: 'entchen', title: 'Alle meine Entchen', origin: 'Volkslied, 19. Jh.', meter: [4, 4], bpm: 96, level: 1, key: 'C-Dur',
    melody: 'C4 D4 E4 F4 | G4:2 G4:2 | A4 A4 A4 A4 | G4:4 | A4 A4 A4 A4 | G4:4 | F4 F4 F4 F4 | E4:2 E4:2 | D4 D4 D4 D4 | C4:4',
    lyrics: 'Al- le mei- ne Ent- chen schwim- men auf dem See, schwim- men auf dem See, Köpf- chen in das Was- ser, Schwänz- chen in die Höh.',
    chords: 'C | C | F | C | F | C | F | C | G | C',
  },
  {
    id: 'jakob', title: 'Bruder Jakob', origin: 'Volkslied (Kanon), Frankreich, 18. Jh.', meter: [4, 4], bpm: 100, level: 1, key: 'C-Dur',
    melody: 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2',
    lyrics: 'Bru- der Ja- kob, Bru- der Ja- kob, schläfst du noch? Schläfst du noch? Hörst du nicht die Glo- cken? Hörst du nicht die Glo- cken? Ding, dang, dong. Ding, dang, dong.',
    chords: 'C | C | C | C | C | C | C | C',
  },
  {
    id: 'haenschen', title: 'Hänschen klein', origin: 'Volkslied, Text: Franz Wiedemann (1821–1882)', meter: [4, 4], bpm: 104, level: 1, key: 'C-Dur',
    melody: 'G4 E4 E4:2 | F4 D4 D4:2 | C4 D4 E4 F4 | G4 G4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4 | D4 D4 D4 D4 | D4 E4 F4:2 | E4 E4 E4 E4 | E4 F4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4',
    lyrics: 'Häns- chen klein ging al- lein in die wei- te Welt hin- ein. Stock und Hut steht ihm gut, ist gar wohl- ge- mut. A- ber Ma- ma wei- net sehr, hat ja nun kein Häns- chen mehr. Da be- sinnt sich das Kind, eilt nach Haus ge- schwind.',
    chords: 'C | G | C | C | C | G | C | C | G | G | C | C | C | G | C | C',
  },
  {
    id: 'weihnachtsmann', title: 'Morgen kommt der Weihnachtsmann', origin: 'Melodie: Frankreich, 18. Jh.; Text: Hoffmann von Fallersleben (1798–1874)', meter: [4, 4], bpm: 100, level: 1, key: 'C-Dur',
    melody: 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2',
    lyrics: 'Mor- gen kommt der Weih- nachts- mann, kommt mit sei- nen Ga- _ ben.',
    chords: 'C | F C | F C | G C | C G | C G | C G | C G | C | F C | F C | G C',
    note: 'Nur die ersten beiden Zeilen mit Text; die Melodie ist dieselbe wie „Ah, vous dirai-je, maman“.',
  },
  {
    id: 'summ', title: 'Summ, summ, summ', origin: 'Volkslied aus Böhmen; Text: Hoffmann von Fallersleben', meter: [4, 4], bpm: 100, level: 1, key: 'C-Dur',
    melody: 'G4 F4 E4:2 | D4 E4 F4 D4 | C4:2 R:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | E4 E4 F4 G4 | G4 F4 E4 D4 | G4 F4 E4:2 | D4 E4 F4 D4 | C4:2 R:2',
    lyrics: 'Summ, summ, summ! Bien- chen summ her- um! Ei, wir tun dir nichts zu Lei- de, flieg nur aus in Wald und Hei- de! Summ, summ, summ! Bien- chen summ her- um!',
    chords: 'C | G | C | C | G | C | G | C | G | C',
    note: 'Der Mittelteil („Ei, wir tun dir nichts zu Leide“) ist eine vereinfachte Fassung. Sie ist aus dem Gedächtnis notiert und nicht mit einer Druckvorlage abgeglichen.',
  },
  {
    id: 'ode', title: 'Ode an die Freude', origin: 'Ludwig van Beethoven (1770–1827), 9. Sinfonie; Text: Friedrich Schiller', meter: [4, 4], bpm: 96, level: 2, key: 'C-Dur',
    melody: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 | D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G3:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2',
    lyrics: 'Freu- de, schö- ner Göt- ter- fun- ken, Toch- ter aus E- ly- si- um, wir be- tre- ten feu- er- trun- ken, Himm- li- sche, dein Hei- lig- tum!',
    chords: 'C | G | C | G | C | G | C | G C | G | G C | G C | C G | C | G | C | G C',
  },
  {
    id: 'elise', title: 'Für Elise (vereinfacht)', origin: 'Ludwig van Beethoven (1770–1827), Bagatelle WoO 59', meter: [3, 8], bpm: 60, level: 3, key: 'a-Moll',
    melody: 'R:1 E5:0.25 D#5:0.25 | E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 | A4:0.5 R:0.25 C4:0.25 E4:0.25 A4:0.25 | B4:0.5 R:0.25 E4:0.25 G#4:0.25 B4:0.25 | C5:0.5 R:0.25 E4:0.25 E5:0.25 D#5:0.25 | E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 | A4:0.5 R:0.25 C4:0.25 E4:0.25 A4:0.25 | B4:0.5 R:0.25 E4:0.25 C5:0.25 B4:0.25 | A4:1.5',
    chords: 'Am | Am | Am | E | Am | Am | Am | E | Am',
    note: 'Nur das bekannte Hauptthema, ohne Begleitung der linken Hand.',
  },
  {
    id: 'greensleeves', title: 'Greensleeves', origin: 'England, 16. Jh., anonym', meter: [3, 4], bpm: 92, level: 3, key: 'a-Moll',
    melody: 'R:2 A4 | C5:2 D5 | E5:1.5 F5:0.5 E5 | D5:2 B4 | G4:1.5 A4:0.5 B4 | C5:2 A4 | A4:1.5 G#4:0.5 A4 | B4:2 G#4 | E4:2 A4 | C5:2 D5 | E5:1.5 F5:0.5 E5 | D5:2 B4 | G4:1.5 A4:0.5 B4 | C5:1.5 B4:0.5 A4 | G#4:1.5 F#4:0.5 G#4 | A4:3',
    chords: 'Am | Am | C | G | Em | Am | F | E | E | Am | C | G | Em | Am | E | Am',
  },
  {
    id: 'jinglebells', title: 'Jingle Bells (Refrain)', origin: 'James Lord Pierpont (1822–1893), USA', meter: [4, 4], bpm: 112, level: 2, key: 'C-Dur',
    melody: 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4 D4 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4:0.5 E4:0.5 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4 D4 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4:0.5 E4:0.5 | G4 G4 F4 D4 | C4:4',
    lyrics: 'Jin- gle bells, jin- gle bells, jin- gle all the way! Oh what fun it is to ride in a one- horse o- pen sleigh, hey! Jin- gle bells, jin- gle bells, jin- gle all the way! Oh what fun it is to ride in a one- horse o- pen sleigh!',
    chords: 'C | C | C | C | F | C | D7 | G | C | C | C | C | F | C | G | C',
  },
  {
    id: 'lamm', title: 'Mary had a little lamb', origin: 'Kinderlied, USA, 19. Jh.', meter: [4, 4], bpm: 104, level: 1, key: 'C-Dur',
    melody: 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4',
    lyrics: 'Ma- ry had a lit- tle lamb, lit- tle lamb, lit- tle lamb, Ma- ry had a lit- tle lamb, its fleece was white as snow.',
    chords: 'C | C | G | C | C | C | G | C',
  },
  {
    id: 'tonleiter', title: 'Die Tonleiter hinauf und hinab', origin: 'Übung (eigene Bearbeitung)', meter: [4, 4], bpm: 90, level: 1, key: 'C-Dur',
    melody: 'C4 D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4',
    lyrics: 'c d e f g a h c c h a g f e d c',
    chords: 'C | C G | C G | G C',
  },
  {
    id: 'wiegenlied', title: 'Guten Abend, gut\u2019 Nacht (Wiegenlied)', origin: 'Johannes Brahms (1833–1897), op. 49 Nr. 4; Text: Des Knaben Wunderhorn', meter: [3, 4], bpm: 84, level: 2, key: 'C-Dur',
    melody: 'R:2 E4:0.5 E4:0.5 | G4:2 E4:0.5 E4:0.5 | G4:2 E4:0.5 G4:0.5 | C5:1 B4:1.5 A4:0.5 | A4:1 G4:1 D4:0.5 E4:0.5 | F4:1 D4:1 D4:0.5 E4:0.5 | F4:2 D4:0.5 F4:0.5 | B4:0.5 A4:0.5 G4:1 B4:1 | C5:3',
    chords: 'C | C | C | C | F C | G | G | G | C',
    note: 'Erster Teil der Melodie, ohne Text.',
  },
  {
    id: 'kanon', title: 'Kanon – Thema', origin: 'Johann Pachelbel (1653–1706), Kanon und Gigue D-Dur', meter: [4, 4], bpm: 72, level: 1, key: 'C-Dur (Original: D-Dur)',
    melody: 'E5:2 D5:2 | C5:2 B4:2 | A4:2 G4:2 | A4:2 B4:2 | E5:2 D5:2 | C5:2 B4:2 | A4:2 G4:2 | A4:2 B4:2 | C5:4',
    chords: 'C G | Am Em | F C | F G | C G | Am Em | F C | F G | C',
    note: 'Erste Stimme des Kanons über dem berühmten Bassmodell, nach C-Dur transponiert.',
  },
];

export const SONGS: Song[] = RAW.map(buildSong);
export const SONG_BY_ID: Record<string, Song> = Object.fromEntries(SONGS.map((s) => [s.id, s]));

/** Begleitakkord als Stimmen (Grundton tief + Dreiklang in der Mitte). */
export function chordVoicing(root: number, type: ChordType, base = 48) {
  const r = base + ((root - base) % 12 + 12) % 12;
  return { bass: r - 12, chord: chordNotes(r, type) };
}
