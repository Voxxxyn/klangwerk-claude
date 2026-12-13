import type { InstrumentId } from '../audio/instruments';

export type FamilyId = 'saiten' | 'blaeser' | 'rhythmus' | 'tasten';

export const FAMILIES: Record<FamilyId, { name: string; world: string; color: string; instruments: InstrumentId[]; intro: string }> = {
  saiten: {
    name: 'Saiten-Hain', world: 'Saitenwelt', color: 'var(--coral)', instruments: ['gitarre', 'geige', 'harfe', 'ebass', 'ukulele'],
    intro: 'Im Saiten-Hain wohnen Instrumente mit Saiten. Man zupft sie, schlägt sie an oder streicht sie mit einem Bogen.',
  },
  blaeser: {
    name: 'Bläser-Bucht', world: 'Bläserwelt', color: 'var(--sun)', instruments: ['trompete', 'floete', 'saxophon'],
    intro: 'In der Bläser-Bucht klingt alles durch Luft. Wer hineinbläst, bringt die Luft im Rohr zum Schwingen.',
  },
  rhythmus: {
    name: 'Trommel-Vulkan', world: 'Rhythmuswelt', color: 'var(--terra)', instruments: ['schlagzeug', 'xylophon'],
    intro: 'Am Trommel-Vulkan wird geschlagen: auf Felle, Becken und Holzplatten. Hier entsteht der Rhythmus.',
  },
  tasten: {
    name: 'Tasten-Berg', world: 'Tastenwelt', color: 'var(--lilac)', instruments: ['klavier', 'synthesizer'],
    intro: 'Auf dem Tasten-Berg drückst du Tasten. Beim Klavier schlagen dann kleine Hämmer auf Saiten, beim Synthesizer rechnet ein Computer den Klang.',
  },
};

export const FAMILY_OF: Record<string, FamilyId> = Object.fromEntries(
  Object.entries(FAMILIES).flatMap(([f, d]) => d.instruments.map((i) => [i, f])),
) as Record<string, FamilyId>;

export const INSTRUMENT_NAMES: Record<string, string> = {
  klavier: 'Klavier', synthesizer: 'Synthesizer', gitarre: 'Gitarre', geige: 'Geige', harfe: 'Harfe', ebass: 'E-Bass', ukulele: 'Ukulele',
  trompete: 'Trompete', floete: 'Querflöte', saxophon: 'Saxophon', schlagzeug: 'Schlagzeug', xylophon: 'Xylophon',
  cello: 'Cello', klarinette: 'Klarinette', horn: 'Horn',
};

export const ALL_PLAYABLE: InstrumentId[] = ['klavier', 'synthesizer', 'gitarre', 'geige', 'harfe', 'ebass', 'ukulele', 'trompete', 'floete', 'saxophon', 'schlagzeug', 'xylophon'];
