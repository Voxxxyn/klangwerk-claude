/**
 * Zehn geführte Musikstunden. Jede Stunde besteht aus kleinen Schritten:
 * erklären (mit Klangbeispiel), selbst spielen (wird geprüft), hören & wählen,
 * im Puls klatschen oder frei erfinden. Jeder Schritt ist überspringbar.
 */
import type { InstrumentId } from '../audio/instruments';
import type { SeqNote } from './sound';

export type KeyTask =
  | { type: 'sequence'; notes: number[]; loose?: boolean }
  | { type: 'test'; count: number; test: (midi: number, vel: number) => boolean; label: string }
  | { type: 'chord'; notes: number[] };

export type Step =
  | { kind: 'info'; text: string; pic?: string; inst?: InstrumentId; demo?: SeqNote[]; bpm?: number }
  | { kind: 'keys'; text: string; from: number; to: number; task: KeyTask; showNext?: boolean }
  | { kind: 'choose'; text: string; inst: InstrumentId; play: SeqNote[]; bpm: number; options: { key: string; label: string; pic?: string }[]; answer: string }
  | { kind: 'pulse'; text: string; bpm: number; count: number }
  | { kind: 'free'; text: string; from: number; to: number; count: number };

export interface Lesson {
  id: string;
  title: string;
  goal: string;
  color: string;
  steps: Step[];
}

const C = 60;
const scale = [60, 62, 64, 65, 67, 69, 71, 72];

export const LESSONS: Lesson[] = [
  {
    id: 'hoch-tief', title: 'Hoch und tief', goal: 'Hohe und tiefe Töne hören und finden', color: '#27b0bf',
    steps: [
      { kind: 'info', text: 'Musik hat hohe und tiefe Töne. Hör mal: Erst tief wie ein Bär …', pic: 'baer', inst: 'klavier', demo: [{ midi: 36, beats: 1 }, { midi: 40, beats: 1 }, { midi: 43, beats: 2 }], bpm: 80 },
      { kind: 'info', text: '… dann hoch wie ein Vogel.', pic: 'vogel', inst: 'klavier', demo: [{ midi: 84, beats: 0.5 }, { midi: 88, beats: 0.5 }, { midi: 91, beats: 1 }], bpm: 100 },
      { kind: 'info', text: 'Auf dem Klavier sind links die tiefen Töne und rechts die hohen.', pic: 'hoch' },
      { kind: 'keys', text: 'Spiele drei tiefe Töne – ganz links.', from: 36, to: 84, task: { type: 'test', count: 3, test: (m) => m < 52, label: 'tiefe Töne' } },
      { kind: 'keys', text: 'Und jetzt drei hohe Töne – ganz rechts.', from: 36, to: 84, task: { type: 'test', count: 3, test: (m) => m > 70, label: 'hohe Töne' } },
      { kind: 'choose', text: 'War das hoch oder tief?', inst: 'klavier', play: [{ midi: 38, beats: 2 }], bpm: 80, options: [{ key: 'h', label: 'Hoch', pic: 'vogel' }, { key: 't', label: 'Tief', pic: 'baer' }], answer: 't' },
    ],
  },
  {
    id: 'laut-leise', title: 'Laut und leise', goal: 'Dynamik: piano und forte', color: '#e2559e',
    steps: [
      { kind: 'info', text: 'Musik kann leise sein, wie ein Flüstern. In der Musik sagt man dazu „piano“.', inst: 'klavier', demo: [{ midi: 64, beats: 1, vel: 0.2 }, { midi: 67, beats: 1, vel: 0.2 }, { midi: 72, beats: 2, vel: 0.2 }], bpm: 80 },
      { kind: 'info', text: 'Oder laut, wie ein Ruf. Das heißt „forte“.', inst: 'klavier', demo: [{ midi: 64, beats: 1, vel: 0.95 }, { midi: 67, beats: 1, vel: 0.95 }, { midi: 72, beats: 2, vel: 0.95 }], bpm: 80 },
      { kind: 'keys', text: 'Spiel drei leise Töne: Tippe ganz oben auf die Tasten, ganz sanft.', from: 60, to: 76, task: { type: 'test', count: 3, test: (_m, v) => v < 0.62, label: 'leise Töne' } },
      { kind: 'keys', text: 'Jetzt drei laute Töne: Tippe weit unten auf die Tasten.', from: 60, to: 76, task: { type: 'test', count: 3, test: (_m, v) => v > 0.7, label: 'laute Töne' } },
      { kind: 'choose', text: 'Leise oder laut?', inst: 'klavier', play: [{ midi: 67, beats: 1, vel: 0.95 }, { midi: 72, beats: 2, vel: 0.95 }], bpm: 80, options: [{ key: 'p', label: 'Leise (piano)', pic: 'kurz' }, { key: 'f', label: 'Laut (forte)', pic: 'viele' }], answer: 'f' },
    ],
  },
  {
    id: 'puls', title: 'Der Puls', goal: 'Gleichmäßig im Takt klatschen', color: '#f08c2a',
    steps: [
      { kind: 'info', text: 'Fast jede Musik hat einen Puls – wie dein Herz: bum, bum, bum, bum. Das Metronom zeigt ihn an.', pic: 'trommel' },
      { kind: 'pulse', text: 'Trommle mit dem Metronom mit. Acht Schläge!', bpm: 80, count: 8 },
      { kind: 'pulse', text: 'Etwas schneller jetzt.', bpm: 104, count: 8 },
    ],
  },
  {
    id: 'tonleiter', title: 'Die Tonleiter', goal: 'C D E F G A H C spielen', color: '#58b04c',
    steps: [
      { kind: 'info', text: 'Die weißen Tasten heißen C, D, E, F, G, A, H – und dann kommt wieder C. Das ist die C-Dur-Tonleiter.', inst: 'klavier', demo: scale.map((m) => ({ midi: m, beats: 0.6 })), bpm: 90 },
      { kind: 'keys', text: 'Spiel die Tonleiter von C bis zum nächsten C. Die hüpfende Taste zeigt dir den Weg.', from: 60, to: 72, task: { type: 'sequence', notes: scale }, showNext: true },
      { kind: 'keys', text: 'Und jetzt rückwärts – wie eine Treppe nach unten.', from: 60, to: 72, task: { type: 'sequence', notes: [...scale].reverse() }, showNext: true },
    ],
  },
  {
    id: 'notennamen', title: 'Noten finden', goal: 'C, E und G auf den Tasten finden', color: '#6f5bc8',
    steps: [
      { kind: 'info', text: 'Das C findest du immer links neben den zwei schwarzen Tasten. In Klangwerk ist C rot und rund.' },
      { kind: 'keys', text: 'Finde alle C auf der Klaviatur. Spiele drei verschiedene!', from: 48, to: 84, task: { type: 'test', count: 3, test: (m) => m % 12 === 0, label: 'C-Tasten' } },
      { kind: 'info', text: 'E ist gelb und ein Dreieck. G ist türkis und ein Sechseck.' },
      { kind: 'keys', text: 'Spiele C, dann E, dann G.', from: 60, to: 72, task: { type: 'sequence', notes: [60, 64, 67] }, showNext: true },
    ],
  },
  {
    id: 'notenwerte', title: 'Lange und kurze Noten', goal: 'Ganze, halbe und Viertelnoten', color: '#4a8fd8',
    steps: [
      { kind: 'info', text: 'Eine Viertelnote dauert einen Schlag.', inst: 'floete', demo: [{ midi: 72, beats: 1 }, { midi: 72, beats: 1 }, { midi: 72, beats: 1 }, { midi: 72, beats: 1 }], bpm: 80 },
      { kind: 'info', text: 'Eine halbe Note dauert zwei Schläge.', inst: 'floete', demo: [{ midi: 72, beats: 2 }, { midi: 72, beats: 2 }], bpm: 80 },
      { kind: 'info', text: 'Eine ganze Note dauert vier Schläge – einen ganzen Takt.', inst: 'floete', demo: [{ midi: 72, beats: 4 }], bpm: 80 },
      { kind: 'choose', text: 'Wie viele Schläge dauerte der Ton?', inst: 'floete', play: [{ midi: 74, beats: 2 }], bpm: 80, options: [{ key: '1', label: '1 Schlag (Viertel)' }, { key: '2', label: '2 Schläge (Halbe)' }, { key: '4', label: '4 Schläge (Ganze)' }], answer: '2' },
      { kind: 'choose', text: 'Und dieser?', inst: 'floete', play: [{ midi: 76, beats: 4 }], bpm: 80, options: [{ key: '1', label: '1 Schlag (Viertel)' }, { key: '2', label: '2 Schläge (Halbe)' }, { key: '4', label: '4 Schläge (Ganze)' }], answer: '4' },
    ],
  },
  {
    id: 'erstes-lied', title: 'Das erste Lied', goal: '„Alle meine Entchen“ spielen', color: '#f2c718',
    steps: [
      { kind: 'info', text: 'Hör dir den Anfang von „Alle meine Entchen“ an.', inst: 'klavier', demo: [60, 62, 64, 65, 67, 67].map((m, i) => ({ midi: m, beats: i >= 4 ? 2 : 1 })), bpm: 100 },
      { kind: 'keys', text: 'Spiel nach: C D E F G G.', from: 60, to: 72, task: { type: 'sequence', notes: [60, 62, 64, 65, 67, 67] }, showNext: true },
      { kind: 'info', text: 'Weiter geht es mit „schwimmen auf dem See“.', inst: 'klavier', demo: [69, 69, 69, 69, 67].map((m, i) => ({ midi: m, beats: i === 4 ? 2 : 1 })), bpm: 100 },
      { kind: 'keys', text: 'Spiel: A A A A G.', from: 60, to: 72, task: { type: 'sequence', notes: [69, 69, 69, 69, 67] }, showNext: true },
      { kind: 'info', text: 'Prima! Das ganze Lied findest du in der Liederbibliothek.' },
    ],
  },
  {
    id: 'akkorde', title: 'Akkorde', goal: 'Drei Töne zusammen: C-Dur', color: '#9b6b3c',
    steps: [
      { kind: 'info', text: 'Spielt man mehrere Töne gleichzeitig, entsteht ein Akkord. C-Dur besteht aus C, E und G.', inst: 'klavier', demo: [{ midi: [60, 64, 67], beats: 3 }], bpm: 80 },
      { kind: 'keys', text: 'Drück C, E und G gleichzeitig – mit drei Fingern.', from: 60, to: 72, task: { type: 'chord', notes: [60, 64, 67] }, showNext: true },
      { kind: 'info', text: 'F-Dur ist F, A und C. G-Dur ist G, H und D. Mit diesen drei Akkorden kann man viele Lieder begleiten.', inst: 'klavier', demo: [{ midi: [60, 64, 67], beats: 2 }, { midi: [60, 65, 69], beats: 2 }, { midi: [59, 62, 67], beats: 2 }, { midi: [60, 64, 67], beats: 3 }], bpm: 80 },
      { kind: 'keys', text: 'Probier F-Dur: F, A und C zusammen.', from: 60, to: 72, task: { type: 'chord', notes: [65, 69, 72] }, showNext: true },
    ],
  },
  {
    id: 'dur-moll', title: 'Dur und Moll', goal: 'Fröhlich und traurig hören', color: '#f4b740',
    steps: [
      { kind: 'info', text: 'C-Dur klingt hell und fröhlich.', pic: 'sonne', inst: 'klavier', demo: [{ midi: [C, C + 4, C + 7], beats: 3 }], bpm: 80 },
      { kind: 'info', text: 'Rutscht der mittlere Ton einen Halbton tiefer – von E auf Es –, wird daraus c-Moll. Das klingt dunkler, ein bisschen traurig.', pic: 'regen', inst: 'klavier', demo: [{ midi: [C, C + 3, C + 7], beats: 3 }], bpm: 80 },
      { kind: 'keys', text: 'Spiel c-Moll: C, Es (die schwarze Taste) und G zusammen.', from: 60, to: 72, task: { type: 'chord', notes: [60, 63, 67] }, showNext: true },
      { kind: 'choose', text: 'Dur oder Moll?', inst: 'klavier', play: [{ midi: [57, 60, 64], beats: 3 }], bpm: 80, options: [{ key: 'dur', label: 'Dur', pic: 'sonne' }, { key: 'moll', label: 'Moll', pic: 'regen' }], answer: 'moll' },
      { kind: 'choose', text: 'Und das?', inst: 'klavier', play: [{ midi: [55, 59, 62], beats: 3 }], bpm: 80, options: [{ key: 'dur', label: 'Dur', pic: 'sonne' }, { key: 'moll', label: 'Moll', pic: 'regen' }], answer: 'dur' },
    ],
  },
  {
    id: 'erfinden', title: 'Deine eigene Melodie', goal: 'Eine Melodie erfinden und anhören', color: '#c95f42',
    steps: [
      { kind: 'info', text: 'Komponisten erfinden Musik. Ein Trick: Fang mit C an und hör mit C auf – dann klingt die Melodie fertig.' },
      { kind: 'free', text: 'Erfinde eine Melodie aus acht Tönen. Danach spielt Klangwerk sie dir vor.', from: 60, to: 72, count: 8 },
      { kind: 'info', text: 'Im Musikstudio kannst du deine Musik aufnehmen, mit Schlagzeug und Bass ergänzen und speichern.' },
    ],
  },
];

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
