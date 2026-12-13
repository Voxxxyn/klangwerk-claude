import type { InstrumentId } from '../../audio/instruments';

export type GameSkill = 'ohr' | 'rhythmus' | 'noten' | 'kreativ';

export interface GameDef {
  id: string;
  title: string;
  /** gesprochene Anleitung (kurz, ohne Lesen verständlich) */
  intro: string;
  skill: GameSkill;
  insts: InstrumentId[];
  color: string;
}

export const GAMES: GameDef[] = [
  { id: 'instrumente', title: 'Wer spielt da?', intro: 'Hör gut zu. Welches Instrument spielt? Tippe auf das richtige Bild.', skill: 'ohr', insts: ['klavier', 'gitarre', 'geige', 'harfe', 'trompete', 'floete', 'saxophon', 'schlagzeug', 'xylophon', 'ebass', 'ukulele'], color: '#e2694a' },
  { id: 'hochtief', title: 'Hoch oder tief?', intro: 'Ist der Ton hoch wie ein Vogel oder tief wie ein Bär?', skill: 'ohr', insts: ['klavier'], color: '#27b0bf' },
  { id: 'familien', title: 'Instrumenten-Familien', intro: 'Zu welcher Familie gehört das Instrument? Tippe auf die richtige Insel.', skill: 'ohr', insts: ['klavier', 'gitarre', 'geige', 'harfe', 'trompete', 'floete', 'saxophon', 'schlagzeug', 'xylophon', 'ebass', 'ukulele'], color: '#58b04c' },
  { id: 'melodie', title: 'Melodie-Echo', intro: 'Hör dir die Melodie an und spiel sie nach.', skill: 'ohr', insts: ['xylophon'], color: '#f2c718' },
  { id: 'rhythmus', title: 'Rhythmus-Echo', intro: 'Hör dir den Rhythmus an und trommle ihn nach.', skill: 'rhythmus', insts: ['schlagzeug'], color: '#f08c2a' },
  { id: 'notentasten', title: 'Noten finden', intro: 'Welche Taste gehört zu der Note? Tippe sie an.', skill: 'noten', insts: ['klavier'], color: '#6f5bc8' },
  { id: 'tempo', title: 'Hase oder Schnecke?', intro: 'Ist die Musik schnell wie ein Hase oder langsam wie eine Schnecke?', skill: 'ohr', insts: ['xylophon'], color: '#e2559e' },
  { id: 'kurzlang', title: 'Kurz oder lang?', intro: 'War der Ton kurz oder lang?', skill: 'ohr', insts: ['floete'], color: '#4a8fd8' },
  { id: 'akkorde', title: 'Ein Ton oder viele?', intro: 'Hörst du einen Ton oder viele Töne zusammen?', skill: 'ohr', insts: ['klavier'], color: '#9b6b3c' },
  { id: 'durmoll', title: 'Sonne oder Regen?', intro: 'Klingt der Akkord fröhlich wie die Sonne oder traurig wie Regen?', skill: 'ohr', insts: ['klavier'], color: '#f4b740' },
  { id: 'ergaenzen', title: 'Melodie zu Ende bringen', intro: 'Die Melodie hört zu früh auf. Welcher Ton passt am Schluss?', skill: 'ohr', insts: ['xylophon'], color: '#3aa58e' },
  { id: 'rhythmusbauen', title: 'Rhythmus-Werkstatt', intro: 'Bau dir einen eigenen Rhythmus. Tippe Kästchen an und hör zu.', skill: 'kreativ', insts: ['schlagzeug'], color: '#c95f42' },
];

export const GAME_BY_ID: Record<string, GameDef> = Object.fromEntries(GAMES.map((g) => [g.id, g]));

/** Sterne aus Anteil der beim ersten Versuch richtigen Antworten (mind. 1 Stern fürs Durchhalten). */
export function starsFor(score: number) {
  return score >= 0.85 ? 3 : score >= 0.6 ? 2 : 1;
}

/** Rhythmusabweichung: vergleicht die normierten Abstände zwischen den Schlägen (tempounabhängig). 0 = perfekt. */
export function rhythmError(expected: number[], taps: number[]) {
  if (taps.length !== expected.length) return Infinity;
  if (expected.length < 2) return 0;
  const e = expected.slice(0, -1);
  const eSum = e.reduce((a, b) => a + b, 0);
  const t = taps.slice(1).map((x, i) => x - taps[i]);
  const tSum = t.reduce((a, b) => a + b, 0);
  if (tSum <= 0) return Infinity;
  return e.reduce((acc, v, i) => acc + Math.abs(v / eSum - t[i] / tSum), 0) / e.length;
}
