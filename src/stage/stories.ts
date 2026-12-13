/**
 * Klanggeschichten – ohne Lesen benutzbar: Jede Szene wird vorgelesen
 * (mit Untertitel), die gesuchte Figur hüpft, ein großer Pfeil führt weiter.
 * Alle Figuren sind jederzeit antippbar und klingen.
 */
import type { InstrumentId } from '../audio/instruments';

export interface Layer { inst: InstrumentId; seq: [number | number[] | null, number, number?][]; bpm: number; patch?: string; art?: string }
export interface Sprite { id: string; pic: string; kind?: 'pic' | 'inst'; x: number; y: number; size: number; label: string; sound: Layer[] }
export type Backdrop = 'wald' | 'wald-abend' | 'sonnig' | 'sturm' | 'regenbogen' | 'land' | 'meer' | 'berge' | 'stadt' | 'nacht' | 'buehne';
export interface Scene { bg: Backdrop; text: string; sprites: Sprite[]; task?: string }
export interface Story { id: string; title: string; pic: string; color: string; scenes: Scene[] }

const birdSong: Layer[] = [{ inst: 'floete', bpm: 220, seq: [[91, 0.5], [93, 0.5], [91, 0.5], [96, 1], [null, 0.5], [93, 0.5], [96, 1.5]] }];
const woodpecker: Layer[] = [{ inst: 'schlagzeug', bpm: 300, seq: [[37, 1], [37, 1], [37, 1], [37, 1], [37, 1], [37, 1], [37, 2]] }];
const bear: Layer[] = [{ inst: 'cello', bpm: 70, seq: [[36, 1.5], [43, 1.5], [36, 3]] }];
const frog: Layer[] = [{ inst: 'klarinette', bpm: 160, seq: [[50, 0.5], [null, 0.5], [50, 0.5], [null, 0.5], [53, 1.5]] }];
const owl: Layer[] = [{ inst: 'horn', bpm: 70, seq: [[60, 1], [55, 2]] }];
const cricket: Layer[] = [{ inst: 'geige', art: 'pizz', bpm: 400, seq: [[88, 1], [88, 1], [88, 1], [null, 3], [88, 1], [88, 1], [88, 1]] }];
const windSound: Layer[] = [{ inst: 'synthesizer', patch: 'Wind', bpm: 60, seq: [[55, 3]] }];
const rain: Layer[] = [
  { inst: 'schlagzeug', bpm: 240, seq: Array.from({ length: 16 }, (_, i) => [42, 1, 0.3 + (i % 3) * 0.15] as [number, number, number]) },
  { inst: 'xylophon', bpm: 240, seq: [[96, 2], [91, 3], [100, 2], [93, 3], [98, 4]] },
];
const thunder: Layer[] = [{ inst: 'schlagzeug', bpm: 400, seq: [[43, 1, 0.9], [43, 1, 0.8], [43, 1, 0.7], [43, 1, 0.8], [[43, 49], 4, 1]] }];
const rainbow: Layer[] = [{ inst: 'harfe', bpm: 600, seq: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84].map((m) => [m, 1] as [number, number]) }];
const sun: Layer[] = [{ inst: 'xylophon', bpm: 160, seq: [[72, 1], [76, 1], [79, 1], [84, 2]] }];
const train: Layer[] = [
  { inst: 'schlagzeug', bpm: 180, seq: [[38, 1, 0.5], [38, 1, 0.3], [38, 1, 0.5], [38, 1, 0.3], [38, 1, 0.6], [38, 1, 0.3], [38, 1, 0.6], [38, 1, 0.3]] },
  { inst: 'floete', bpm: 90, seq: [[null, 2], [84, 1], [79, 2]] },
];
const ship: Layer[] = [{ inst: 'horn', bpm: 50, seq: [[41, 3], [null, 0.5], [41, 2]] }];
const echo: Layer[] = [
  { inst: 'trompete', bpm: 120, seq: [[67, 1, 0.9], [72, 1, 0.9], [76, 2, 0.9], [null, 2], [67, 1, 0.35], [72, 1, 0.35], [76, 2, 0.35], [null, 2], [67, 1, 0.12], [72, 1, 0.12], [76, 2, 0.12]] },
];
const party: Layer[] = [
  { inst: 'schlagzeug', bpm: 120, seq: [[[36, 42], 1], [[38, 42], 1], [[36, 42], 1], [[38, 42], 1], [[36, 42], 1], [[38, 42], 1], [[36, 49], 2]] },
  { inst: 'klavier', bpm: 120, seq: [[[60, 64, 67], 2], [[65, 69, 72], 2], [[67, 71, 74], 2], [[72, 76, 79], 2]] },
];
const moon: Layer[] = [{ inst: 'harfe', bpm: 90, seq: [[57, 1], [64, 1], [69, 1], [72, 1], [76, 3]] }];
const star: Layer[] = [{ inst: 'xylophon', bpm: 200, seq: [[96, 1], [103, 1], [100, 2]] }];
const lullaby: Layer[] = [{ inst: 'klavier', bpm: 76, seq: [[64, 0.5, 0.35], [64, 0.5, 0.35], [67, 2, 0.35], [64, 0.5, 0.35], [64, 0.5, 0.35], [67, 2, 0.35], [64, 0.5, 0.35], [67, 0.5, 0.35], [72, 1, 0.35], [71, 1.5, 0.35], [69, 0.5, 0.35], [69, 1, 0.35], [67, 2, 0.35]] }];
const tuning: Layer[] = [{ inst: 'geige', bpm: 60, seq: [[69, 3]] }, { inst: 'cello', bpm: 60, seq: [[57, 3]] }];
const violinTheme: Layer[] = [{ inst: 'geige', bpm: 110, seq: [[76, 1], [76, 1], [77, 1], [79, 1], [79, 1], [77, 1], [76, 1], [74, 1]] }];
const celloTheme: Layer[] = [{ inst: 'cello', bpm: 90, seq: [[48, 1], [55, 1], [52, 1], [48, 2]] }];
const trumpetCall: Layer[] = [{ inst: 'trompete', bpm: 130, seq: [[60, 0.5], [64, 0.5], [67, 1], [72, 2]] }];
const fluteTheme: Layer[] = [{ inst: 'floete', bpm: 120, seq: [[84, 0.5], [86, 0.5], [88, 1], [86, 0.5], [84, 0.5], [79, 2]] }];
const drumRoll: Layer[] = [{ inst: 'schlagzeug', bpm: 360, seq: [...Array.from({ length: 12 }, (_, i) => [38, 1, 0.3 + i * 0.05] as [number, number, number]), [[36, 49], 4, 1]] }];
const finale: Layer[] = [
  { inst: 'geige', bpm: 100, seq: [[76, 1], [76, 1], [77, 1], [79, 1], [79, 1], [77, 1], [76, 1], [74, 1], [72, 1], [72, 1], [74, 1], [76, 1], [76, 1.5], [74, 0.5], [74, 2]] },
  { inst: 'floete', bpm: 100, seq: [[88, 1], [88, 1], [89, 1], [91, 1], [91, 1], [89, 1], [88, 1], [86, 1], [84, 1], [84, 1], [86, 1], [88, 1], [88, 1.5], [86, 0.5], [86, 2]] },
  { inst: 'cello', bpm: 100, seq: [[48, 4], [43, 4], [48, 4], [43, 4]] },
  { inst: 'horn', bpm: 100, seq: [[55, 4], [55, 4], [55, 4], [55, 4]] },
  { inst: 'schlagzeug', bpm: 100, seq: [[[43, 49], 4], [43, 4], [43, 4], [[43, 49], 4]] },
];

export const STORIES: Story[] = [
  {
    id: 'wald', title: 'Ein Tag im Wald', pic: 'vogel', color: '#58b04c',
    scenes: [
      { bg: 'wald', text: 'Die Sonne geht auf über dem Wald. Ein kleiner Vogel wacht auf und singt sein Morgenlied. Tippe auf den Vogel!', task: 'vogel',
        sprites: [{ id: 'vogel', pic: 'vogel', x: 62, y: 30, size: 15, label: 'Vogel', sound: birdSong }] },
      { bg: 'wald', text: 'Tock, tock, tock! Wer klopft da am Baum? Das ist der Specht. Tippe auf den Specht!', task: 'specht',
        sprites: [{ id: 'vogel', pic: 'vogel', x: 80, y: 22, size: 11, label: 'Vogel', sound: birdSong }, { id: 'specht', pic: 'specht', x: 28, y: 40, size: 18, label: 'Specht', sound: woodpecker }] },
      { bg: 'wald', text: 'Da kommt ein großer, brummiger Bär. Er stapft ganz langsam und tief. Tippe auf den Bären!', task: 'baer',
        sprites: [{ id: 'specht', pic: 'specht', x: 15, y: 40, size: 13, label: 'Specht', sound: woodpecker }, { id: 'baer', pic: 'baer', x: 58, y: 60, size: 24, label: 'Bär', sound: bear }] },
      { bg: 'wald', text: 'Am Bach sitzt ein Frosch und quakt. Tippe auf den Frosch!', task: 'frosch',
        sprites: [{ id: 'frosch', pic: 'frosch', x: 70, y: 76, size: 14, label: 'Frosch', sound: frog }, { id: 'baer', pic: 'baer', x: 20, y: 60, size: 16, label: 'Bär', sound: bear }] },
      { bg: 'wald-abend', text: 'Am Abend singen alle zusammen. Tippe auf alle Tiere und mach ein Waldkonzert!',
        sprites: [
          { id: 'vogel', pic: 'vogel', x: 72, y: 22, size: 12, label: 'Vogel', sound: birdSong }, { id: 'specht', pic: 'specht', x: 22, y: 36, size: 13, label: 'Specht', sound: woodpecker },
          { id: 'baer', pic: 'baer', x: 46, y: 62, size: 18, label: 'Bär', sound: bear }, { id: 'frosch', pic: 'frosch', x: 78, y: 78, size: 12, label: 'Frosch', sound: frog },
        ] },
    ],
  },
  {
    id: 'gewitter', title: 'Das Gewitter', pic: 'blitz', color: '#5f6d80',
    scenes: [
      { bg: 'sonnig', text: 'Es ist ein warmer Sommertag. Die Sonne lacht. Tippe auf die Sonne!', task: 'sonne',
        sprites: [{ id: 'sonne', pic: 'sonne', x: 74, y: 22, size: 20, label: 'Sonne', sound: sun }, { id: 'vogel', pic: 'vogel', x: 30, y: 50, size: 12, label: 'Vogel', sound: birdSong }] },
      { bg: 'sturm', text: 'Oh! Der Wind wird stärker. Er pfeift und rauscht. Tippe auf den Wind!', task: 'wind',
        sprites: [{ id: 'wind', pic: 'wind', x: 40, y: 34, size: 24, label: 'Wind', sound: windSound }] },
      { bg: 'sturm', text: 'Jetzt fängt es an zu regnen. Tropf, tropf, tropf. Tippe auf die Regenwolke!', task: 'regen',
        sprites: [{ id: 'regen', pic: 'regen', x: 55, y: 26, size: 24, label: 'Regenwolke', sound: rain }, { id: 'wind', pic: 'wind', x: 18, y: 50, size: 14, label: 'Wind', sound: windSound }] },
      { bg: 'sturm', text: 'Ein Blitz! Und dann donnert es laut. Tippe auf den Blitz – keine Angst, das ist nur Musik!', task: 'blitz',
        sprites: [{ id: 'blitz', pic: 'blitz', x: 42, y: 26, size: 26, label: 'Gewitterwolke', sound: thunder }, { id: 'regen', pic: 'regen', x: 76, y: 30, size: 16, label: 'Regenwolke', sound: rain }] },
      { bg: 'regenbogen', text: 'Das Gewitter ist vorbei. Schau, ein Regenbogen! Tippe auf den Regenbogen-Klang.', task: 'bogen',
        sprites: [{ id: 'bogen', pic: 'regenbogen', x: 50, y: 44, size: 26, label: 'Regenbogen', sound: rainbow }, { id: 'sonne', pic: 'sonne', x: 82, y: 20, size: 14, label: 'Sonne', sound: sun }] },
    ],
  },
  {
    id: 'reise', title: 'Die große Reise', pic: 'zug', color: '#e2453c',
    scenes: [
      { bg: 'land', text: 'Wir gehen auf Reise! Zuerst fahren wir mit dem Zug. Tschu-tschu! Tippe auf den Zug.', task: 'zug',
        sprites: [{ id: 'zug', pic: 'zug', x: 45, y: 62, size: 26, label: 'Zug', sound: train }] },
      { bg: 'meer', text: 'Am Hafen wartet ein großes Schiff. Es tutet ganz tief. Tippe auf das Schiff!', task: 'schiff',
        sprites: [{ id: 'schiff', pic: 'schiff', x: 50, y: 58, size: 28, label: 'Schiff', sound: ship }] },
      { bg: 'berge', text: 'In den Bergen spielt jemand Trompete. Hör mal – die Berge antworten als Echo! Tippe auf die Trompete.', task: 'trompete',
        sprites: [{ id: 'trompete', pic: 'trompete', kind: 'inst', x: 30, y: 62, size: 20, label: 'Trompete', sound: echo }, { id: 'berg', pic: 'berg', x: 75, y: 40, size: 26, label: 'Berg', sound: echo }] },
      { bg: 'stadt', text: 'Wir sind angekommen! Zur Begrüßung gibt es ein Fest mit Musik. Tippe auf das Geschenk!', task: 'fest',
        sprites: [{ id: 'fest', pic: 'geschenk', x: 50, y: 62, size: 18, label: 'Geschenk', sound: party }, { id: 'zug', pic: 'zug', x: 18, y: 70, size: 14, label: 'Zug', sound: train }, { id: 'schiff', pic: 'schiff', x: 82, y: 70, size: 14, label: 'Schiff', sound: ship }] },
    ],
  },
  {
    id: 'nacht', title: 'Gute Nacht', pic: 'mond', color: '#3b4a7a',
    scenes: [
      { bg: 'nacht', text: 'Es wird dunkel. Der Mond geht auf und leuchtet sanft. Tippe auf den Mond.', task: 'mond',
        sprites: [{ id: 'mond', pic: 'mond', x: 72, y: 22, size: 20, label: 'Mond', sound: moon }] },
      { bg: 'nacht', text: 'Ein Stern nach dem anderen funkelt am Himmel. Tippe auf die Sterne!', task: 'stern1',
        sprites: [
          { id: 'stern1', pic: 'stern', x: 22, y: 18, size: 9, label: 'Stern', sound: star }, { id: 'stern2', pic: 'stern', x: 42, y: 12, size: 7, label: 'Stern', sound: [{ ...star[0], seq: [[98, 1], [105, 1], [103, 2]] }] },
          { id: 'stern3', pic: 'stern', x: 56, y: 26, size: 8, label: 'Stern', sound: [{ ...star[0], seq: [[93, 1], [100, 1], [96, 2]] }] }, { id: 'mond', pic: 'mond', x: 80, y: 20, size: 14, label: 'Mond', sound: moon },
        ] },
      { bg: 'nacht', text: 'Im Baum sitzt eine Eule. Sie ruft: Huhuu! Tippe auf die Eule.', task: 'eule',
        sprites: [{ id: 'eule', pic: 'eule', x: 30, y: 42, size: 16, label: 'Eule', sound: owl }, { id: 'mond', pic: 'mond', x: 80, y: 20, size: 12, label: 'Mond', sound: moon }] },
      { bg: 'nacht', text: 'Im Gras zirpt eine Grille ganz leise. Tippe auf die Grille.', task: 'grille',
        sprites: [{ id: 'grille', pic: 'grille', x: 62, y: 80, size: 13, label: 'Grille', sound: cricket }, { id: 'eule', pic: 'eule', x: 22, y: 42, size: 12, label: 'Eule', sound: owl }] },
      { bg: 'nacht', text: 'Jetzt schlafen alle. Hör das Schlaflied. Tippe auf das Herz. Gute Nacht!', task: 'herz',
        sprites: [{ id: 'herz', pic: 'herz', x: 50, y: 56, size: 16, label: 'Schlaflied', sound: lullaby }, { id: 'mond', pic: 'mond', x: 80, y: 20, size: 12, label: 'Mond', sound: moon }] },
    ],
  },
  {
    id: 'orchester', title: 'Das Orchester-Abenteuer', pic: 'stern', color: '#c8742f',
    scenes: [
      { bg: 'buehne', text: 'Wir sind im Konzertsaal. Bevor es losgeht, stimmen die Musiker ihre Instrumente. Tippe auf die Geige!', task: 'geige',
        sprites: [{ id: 'geige', pic: 'geige', kind: 'inst', x: 50, y: 56, size: 22, label: 'Geige', sound: tuning }] },
      { bg: 'buehne', text: 'Zuerst spielen die Streicher: die Geige hoch, das Cello tief. Tippe auf das Cello!', task: 'cello',
        sprites: [{ id: 'geige', pic: 'geige', kind: 'inst', x: 32, y: 56, size: 18, label: 'Geige', sound: violinTheme }, { id: 'cello', pic: 'cello', kind: 'inst', x: 66, y: 56, size: 22, label: 'Cello', sound: celloTheme }] },
      { bg: 'buehne', text: 'Jetzt sind die Bläser dran. Die Trompete schmettert, die Flöte zwitschert. Tippe auf die Trompete!', task: 'trompete',
        sprites: [{ id: 'trompete', pic: 'trompete', kind: 'inst', x: 34, y: 56, size: 20, label: 'Trompete', sound: trumpetCall }, { id: 'floete', pic: 'floete', kind: 'inst', x: 66, y: 56, size: 20, label: 'Querflöte', sound: fluteTheme }] },
      { bg: 'buehne', text: 'Trommelwirbel! Das Schlagwerk macht es spannend. Tippe auf das Schlagzeug!', task: 'schlagzeug',
        sprites: [{ id: 'schlagzeug', pic: 'schlagzeug', kind: 'inst', x: 50, y: 58, size: 24, label: 'Schlagzeug', sound: drumRoll }] },
      { bg: 'buehne', text: 'Und jetzt alle zusammen – das große Finale! Tippe auf den Stern.', task: 'stern',
        sprites: [
          { id: 'stern', pic: 'stern', x: 50, y: 26, size: 14, label: 'Finale', sound: finale },
          { id: 'geige', pic: 'geige', kind: 'inst', x: 18, y: 64, size: 14, label: 'Geige', sound: violinTheme }, { id: 'cello', pic: 'cello', kind: 'inst', x: 38, y: 66, size: 15, label: 'Cello', sound: celloTheme },
          { id: 'trompete', pic: 'trompete', kind: 'inst', x: 62, y: 66, size: 14, label: 'Trompete', sound: trumpetCall }, { id: 'schlagzeug', pic: 'schlagzeug', kind: 'inst', x: 82, y: 64, size: 15, label: 'Schlagzeug', sound: drumRoll },
        ] },
    ],
  },
];

export function storyInstruments(s: Story): InstrumentId[] {
  const set = new Set<InstrumentId>();
  for (const sc of s.scenes) for (const sp of sc.sprites) for (const l of sp.sound) set.add(l.inst);
  return [...set];
}
