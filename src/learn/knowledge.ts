/**
 * Instrumentenkunde – zwei Tiefenstufen je Instrument.
 * „kurz“ für Entdecker (zum Vorlesen, ein bis zwei Sätze),
 * „mehr“ für Musiker/Komponisten (Bauweise, Klangerzeugung, Tonumfang, Geschichte).
 * Teile sind antippbar; `demo` spielt einen passenden Klang.
 */
import type { InstrumentId } from '../audio/instruments';

export interface Part {
  name: string;
  text: string;
  /** Tonbeispiel: MIDI-Ton (bei Schlagzeug GM-Nummer) und Spielart */
  demo?: { midi: number; art?: string };
}

export interface Knowledge {
  id: InstrumentId;
  family: string;
  short: string;
  more: string[];
  facts: { label: string; value: string }[];
  parts: Part[];
  /** Frage zum Mitdenken – Antwort wird erst nach Antippen verraten */
  quiz: { q: string; a: string };
}

export const KNOWLEDGE: Knowledge[] = [
  {
    id: 'klavier', family: 'Tasteninstrument (zugleich Saiten- und Schlaginstrument)',
    short: 'Wenn du eine Taste drückst, schlägt innen ein kleiner Filzhammer auf eine Saite. Links klingt es tief, rechts hoch.',
    more: [
      'Das Klavier heißt eigentlich Pianoforte: Es kann leise (piano) und laut (forte) spielen – je nachdem, wie kräftig man anschlägt. Das war um 1700 neu; das Cembalo davor zupfte die Saiten nur an und konnte das kaum.',
      'Ein Konzertflügel hat 88 Tasten, 52 weiße und 36 schwarze, und über 200 Saiten. Hohe Töne haben drei Saiten pro Ton, ganz tiefe nur eine, dafür dick und mit Kupferdraht umwickelt.',
      'Das rechte Pedal hebt alle Dämpfer von den Saiten: Die Töne klingen weiter, auch wenn man die Taste loslässt.',
    ],
    facts: [{ label: 'Tonumfang', value: 'A₂ bis c⁵ (über 7 Oktaven)' }, { label: 'Tasten', value: '88' }, { label: 'Erfunden', value: 'um 1700, Bartolomeo Cristofori, Florenz' }],
    parts: [
      { name: 'Tasten', text: 'Weiße Tasten sind die Stammtöne C D E F G A H. Schwarze Tasten liegen dazwischen, in Gruppen zu zwei und drei.', demo: { midi: 60 } },
      { name: 'Hammer', text: 'Mit Filz bezogene Holzhämmer schlagen die Saiten an und springen sofort zurück, damit die Saite frei schwingen kann.', demo: { midi: 72 } },
      { name: 'Saiten', text: 'Lange, dicke Saiten klingen tief, kurze, dünne Saiten hoch.', demo: { midi: 33 } },
      { name: 'Dämpfer', text: 'Lässt man die Taste los, legt sich ein Filzdämpfer auf die Saite und der Ton hört auf.' },
      { name: 'Pedal', text: 'Das rechte Pedal (Fortepedal) hebt alle Dämpfer an: Die Töne klingen nach und verschmelzen.' },
      { name: 'Resonanzboden', text: 'Eine große, dünne Holzplatte unter den Saiten macht den Klang laut – wie der Bauch einer Gitarre.' },
    ],
    quiz: { q: 'Ist das Klavier ein Saiten- oder ein Schlaginstrument?', a: 'Beides! Hämmer schlagen auf Saiten. Man zählt es meist zu den Tasteninstrumenten.' },
  },
  {
    id: 'synthesizer', family: 'Elektronisches Instrument',
    short: 'Der Synthesizer macht Klänge mit Strom. Mit Knöpfen kannst du den Klang verbiegen – wie ein Klang-Labor.',
    more: [
      'Ein Oszillator erzeugt eine einfache Schwingung: Sinus (weich), Dreieck, Sägezahn (scharf, hell) oder Rechteck (hohl, wie alte Videospiele).',
      'Der Filter nimmt hohe Anteile weg und macht den Klang dumpfer oder heller. Die Hüllkurve (ADSR: Attack, Decay, Sustain, Release) bestimmt, wie ein Ton einsetzt und ausklingt.',
      'Bekannt wurden Synthesizer in den 1960er-Jahren (Robert Moog). Heute stecken sie in fast jeder Pop-Produktion, auch als Programm im Computer.',
    ],
    facts: [{ label: 'Klangerzeugung', value: 'elektronisch (hier: Web Audio)' }, { label: 'Erste Serie', value: '1960er, Moog / Buchla' }, { label: 'Tonumfang', value: 'beliebig' }],
    parts: [
      { name: 'Oszillator', text: 'Erzeugt die Grundschwingung. Die Wellenform bestimmt die Klangfarbe.', demo: { midi: 60 } },
      { name: 'Filter', text: 'Wie ein Vorhang vor dem Klang: zu = dumpf, offen = hell.', demo: { midi: 48 } },
      { name: 'Hüllkurve', text: 'Attack: wie schnell der Ton kommt. Decay und Sustain: wie er sich hält. Release: wie lange er nachklingt.' },
      { name: 'LFO', text: 'Ein sehr langsamer Oszillator, den man nicht hört, sondern der etwas bewegt – etwa die Tonhöhe für ein Vibrato.' },
      { name: 'Effekte', text: 'Echo wiederholt den Ton, Hall lässt ihn klingen wie in einer großen Halle.' },
    ],
    quiz: { q: 'Welche Wellenform klingt am weichsten?', a: 'Der Sinus – er hat keine Obertöne.' },
  },
  {
    id: 'gitarre', family: 'Zupfinstrument (Saiteninstrument)',
    short: 'Die Gitarre hat sechs Saiten. Links drückst du die Saiten auf das Griffbrett, rechts zupfst oder schlägst du sie an.',
    more: [
      'Die sechs Saiten sind gestimmt auf E A D G H E (tief nach hoch). Metallstäbchen im Griffbrett, die Bünde, teilen die Saite in Halbtonschritte.',
      'Drückt man eine Saite im 12. Bund, ist sie halb so lang und klingt eine Oktave höher.',
      'Gitarrennoten werden eine Oktave höher notiert, als sie klingen – so bleiben sie im Violinschlüssel lesbar.',
    ],
    facts: [{ label: 'Stimmung', value: 'E A D G H E' }, { label: 'Tonumfang', value: 'E bis etwa h² (klingend)' }, { label: 'Saiten', value: '6 (Nylon oder Stahl)' }],
    parts: [
      { name: 'Saiten', text: 'Tiefe E-Saite oben (dick), hohe E-Saite unten (dünn).', demo: { midi: 40 } },
      { name: 'Bünde', text: 'Jeder Bund macht den Ton einen Halbton höher.', demo: { midi: 45 } },
      { name: 'Schallloch', text: 'Durch das Loch im hohlen Körper kommt der Klang heraus.' },
      { name: 'Wirbel', text: 'Mit den Stimmwirbeln am Kopf spannt man die Saiten und stimmt sie.' },
      { name: 'Akkord', text: 'Mehrere Saiten zugleich ergeben einen Akkord – etwa C-Dur oder a-Moll.', demo: { midi: 52 } },
    ],
    quiz: { q: 'Warum klingt eine gedrückte Saite höher?', a: 'Der schwingende Teil wird kürzer – kürzere Saiten schwingen schneller.' },
  },
  {
    id: 'geige', family: 'Streichinstrument',
    short: 'Die Geige streicht man mit einem Bogen aus Pferdehaar. Sie ist das höchste Streichinstrument im Orchester.',
    more: [
      'Die vier Saiten sind in Quinten gestimmt: g, d¹, a¹, e². Das Bogenhaar wird mit Kolophonium (Harz) eingerieben, damit es an der Saite haftet und sie ins Schwingen bringt.',
      'Die Geige hat keine Bünde: Die Tonhöhe muss man nach Gehör greifen. Dafür kann sie Töne gleiten lassen und mit Vibrato beleben.',
      'Spieltechniken: arco (gestrichen), pizzicato (gezupft), staccato (kurz abgesetzt), tremolo (schnell hin und her).',
    ],
    facts: [{ label: 'Stimmung', value: 'g d¹ a¹ e²' }, { label: 'Tonumfang', value: 'g bis etwa e⁴' }, { label: 'Familie', value: 'Geige, Bratsche, Cello, Kontrabass' }],
    parts: [
      { name: 'Bogen', text: 'Ein Holzstab mit etwa 150 Pferdehaaren. Langsam streichen klingt ruhig, schnell klingt kräftig.', demo: { midi: 69, art: 'arco' } },
      { name: 'Saiten', text: 'G, D, A, E – von tief nach hoch.', demo: { midi: 55, art: 'arco' } },
      { name: 'Griffbrett', text: 'Ohne Bünde: Die Finger müssen genau die richtige Stelle treffen.' },
      { name: 'Steg', text: 'Ein dünnes Holzplättchen, das die Saiten hält und die Schwingung auf den Körper überträgt.' },
      { name: 'F-Löcher', text: 'Zwei Schalllöcher in Form eines f lassen den Klang heraus.' },
      { name: 'Pizzicato', text: 'Statt zu streichen zupft man die Saite mit dem Finger.', demo: { midi: 69, art: 'pizz' } },
    ],
    quiz: { q: 'Wozu braucht man Kolophonium?', a: 'Es macht das Bogenhaar griffig, sonst würde der Bogen nur über die Saite rutschen.' },
  },
  {
    id: 'harfe', family: 'Zupfinstrument (Saiteninstrument)',
    short: 'Die Harfe hat viele Saiten in einem großen Rahmen. Man zupft sie mit beiden Händen. Die roten Saiten sind die C-Saiten.',
    more: [
      'Eine Konzertharfe hat 47 Saiten und sieben Pedale. Jedes Pedal stimmt alle Saiten eines Tonnamens (zum Beispiel alle F-Saiten) um einen Halbton höher oder tiefer.',
      'Zur Orientierung sind alle C-Saiten rot und alle F-Saiten blau oder schwarz gefärbt.',
      'Streicht man über viele Saiten, entsteht ein Glissando – der typische „Zauberklang“ der Harfe.',
    ],
    facts: [{ label: 'Saiten', value: '47 (Konzertharfe)' }, { label: 'Tonumfang', value: 'Ces₁ bis gis⁴' }, { label: 'Pedale', value: '7' }],
    parts: [
      { name: 'Saiten', text: 'Kurze Saiten oben klingen hoch, lange unten tief.', demo: { midi: 72 } },
      { name: 'Rote C-Saiten', text: 'Damit findet man sich zwischen den vielen Saiten zurecht.', demo: { midi: 60 } },
      { name: 'Säule', text: 'Die senkrechte Stange hält die Spannung von zusammen fast eine Tonne aus.' },
      { name: 'Pedale', text: 'Sieben Pedale – eines für jeden Tonnamen – verändern die Stimmung.' },
      { name: 'Glissando', text: 'Mit dem Finger über alle Saiten streichen.', demo: { midi: 79 } },
    ],
    quiz: { q: 'Warum sind manche Saiten rot?', a: 'Rot sind alle C-Saiten – so sieht man sofort, wo man ist.' },
  },
  {
    id: 'ebass', family: 'Zupfinstrument (elektrisch verstärkt)',
    short: 'Der E-Bass spielt die tiefen Töne einer Band. Er hat vier dicke Saiten und braucht einen Verstärker.',
    more: [
      'Die vier Saiten sind gestimmt wie die tiefsten vier des Kontrabasses: E A D G – eine Oktave tiefer als die Gitarre.',
      'Tonabnehmer (Magnete mit Spulen) wandeln die Saitenschwingung in Strom um; der Verstärker macht daraus Klang.',
      'Der Bass verbindet Rhythmus und Harmonie: Er spielt meist die Grundtöne der Akkorde, zusammen mit dem Schlagzeug.',
    ],
    facts: [{ label: 'Stimmung', value: 'E₁ A₁ D G' }, { label: 'Erfunden', value: '1951, Leo Fender (Precision Bass)' }, { label: 'Saiten', value: '4 (auch 5 oder 6)' }],
    parts: [
      { name: 'Saiten', text: 'Dick und lang – darum so tief.', demo: { midi: 28 } },
      { name: 'Bünde', text: 'Wie bei der Gitarre: ein Bund = ein Halbton.', demo: { midi: 33 } },
      { name: 'Tonabnehmer', text: 'Magnete unter den Saiten machen aus der Schwingung ein elektrisches Signal.' },
      { name: 'Grundton', text: 'Der Bass spielt oft den tiefsten Ton eines Akkords, den Grundton.', demo: { midi: 36 } },
    ],
    quiz: { q: 'Mit welchem Instrument spielt der Bass besonders eng zusammen?', a: 'Mit dem Schlagzeug – zusammen bilden sie die Rhythmusgruppe.' },
  },
  {
    id: 'ukulele', family: 'Zupfinstrument (Saiteninstrument)',
    short: 'Die Ukulele ist eine kleine Gitarre mit vier Saiten. Sie kommt aus Hawaii und klingt fröhlich.',
    more: [
      'Portugiesische Einwanderer brachten um 1879 kleine Gitarren nach Hawaii; daraus wurde die Ukulele. Der Name bedeutet ungefähr „hüpfender Floh“.',
      'Die Stimmung ist g¹ c¹ e¹ a¹. Die oberste Saite ist höher als die zweite – man nennt das „re-entrant“. Deshalb klingt sie so hell.',
      'Hinweis zum Klang in Klangwerk: Für die Ukulele gibt es keine freien Aufnahmen in passender Qualität; wir nutzen gefilterte Nylongitarren-Aufnahmen (siehe Lizenzen).',
    ],
    facts: [{ label: 'Stimmung', value: 'g¹ c¹ e¹ a¹' }, { label: 'Herkunft', value: 'Hawaii, um 1880' }, { label: 'Saiten', value: '4' }],
    parts: [
      { name: 'G-Saite', text: 'Oben, aber höher als die C-Saite darunter.', demo: { midi: 67 } },
      { name: 'Saiten', text: 'G C E A – merke: „Gute Cola Erfrischt Alle“.', demo: { midi: 60 } },
      { name: 'Schlagen', text: 'Mit dem Finger über alle Saiten schlagen ergibt einen Akkord.', demo: { midi: 64 } },
    ],
    quiz: { q: 'Was ist besonders an der Stimmung?', a: 'Die oberste G-Saite ist höher als die C-Saite – das macht den hellen Klang.' },
  },
  {
    id: 'trompete', family: 'Blechblasinstrument',
    short: 'Bei der Trompete summen die Lippen ins Mundstück. Mit drei Ventilen macht man den Weg der Luft länger oder kürzer.',
    more: [
      'Der Ton entsteht durch die schwingenden Lippen. Spannt man sie stärker, springt der Ton auf den nächsten Naturton (Teilton): c¹, g¹, c², e², g², c³ …',
      'Die drei Ventile öffnen zusätzliche Rohrbögen. Ventil 1 macht den Ton zwei Halbtöne tiefer, Ventil 2 einen Halbton, Ventil 3 drei Halbtöne. Kombiniert ergeben sich alle Töne dazwischen.',
      'Die übliche Trompete steht in B: Ein notiertes c¹ klingt als b. In Klangwerk werden Griffe und Notennamen notiert gezeigt, wie in Trompetennoten.',
    ],
    facts: [{ label: 'Rohrlänge', value: 'etwa 1,4 m' }, { label: 'Stimmung', value: 'in B (transponierend)' }, { label: 'Ventile', value: '3' }],
    parts: [
      { name: 'Mundstück', text: 'Hier summen die Lippen – das ist der eigentliche Tonerzeuger.', demo: { midi: 70 } },
      { name: 'Ventil 1', text: 'Zwei Halbtöne tiefer.', demo: { midi: 68 } },
      { name: 'Ventil 2', text: 'Ein Halbton tiefer.', demo: { midi: 69 } },
      { name: 'Ventil 3', text: 'Drei Halbtöne tiefer (meist mit Ventil 1 zusammen genutzt).', demo: { midi: 67 } },
      { name: 'Schalltrichter', text: 'Die Öffnung am Ende strahlt den Klang nach vorne ab.' },
      { name: 'Naturtöne', text: 'Ohne Ventile nur über die Lippenspannung: wie ein Signalhorn.', demo: { midi: 77 } },
    ],
    quiz: { q: 'Welche Ventile drückt man für einen Ton drei Halbtöne tiefer?', a: 'Ventil 3 – oder gleichwertig 1 und 2 zusammen.' },
  },
  {
    id: 'floete', family: 'Holzblasinstrument (obwohl meist aus Metall)',
    short: 'Bei der Querflöte bläst man über ein Loch, wie über eine Flasche. Mit den Klappen macht man die Töne.',
    more: [
      'Die Querflöte zählt zu den Holzblasinstrumenten, weil die Tonerzeugung zählt, nicht das Material: Ein Luftstrahl bricht sich an der Kante des Mundlochs (Anblaskante).',
      'Je mehr Klappen geschlossen sind, desto länger die schwingende Luftsäule und desto tiefer der Ton. Bläst man stärker, springt der Ton eine Oktave höher (Überblasen).',
      'Das Klappensystem stammt von Theobald Böhm (1847).',
    ],
    facts: [{ label: 'Tonumfang', value: 'c¹ bis etwa d⁴' }, { label: 'Material', value: 'meist Silber' }, { label: 'Klappensystem', value: 'Böhm, 1847' }],
    parts: [
      { name: 'Mundloch', text: 'Man bläst über die Kante, nicht hinein.', demo: { midi: 72 } },
      { name: 'Klappen', text: 'Alle zu = tiefster Ton. Von unten nach oben öffnen = höher.', demo: { midi: 62 } },
      { name: 'Überblasen', text: 'Stärker blasen bringt denselben Griff eine Oktave höher.', demo: { midi: 84 } },
    ],
    quiz: { q: 'Warum ist die Querflöte ein Holzblasinstrument?', a: 'Weil der Ton an einer Kante entsteht, nicht durch Lippen wie bei Blechbläsern.' },
  },
  {
    id: 'saxophon', family: 'Holzblasinstrument (mit Rohrblatt)',
    short: 'Das Saxophon ist aus Messing, aber ein Holzblasinstrument: Ein dünnes Holzblättchen am Mundstück schwingt.',
    more: [
      'Am Mundstück ist ein Rohrblatt aus Schilfrohr befestigt. Beim Blasen schwingt es gegen das Mundstück und öffnet und schließt den Luftweg sehr schnell.',
      'Erfunden hat es Adolphe Sax um 1840. Das Altsaxophon steht in Es: Notiertes c² klingt als es¹ – Klangwerk zeigt notierte Griffe.',
      'Mit der Oktavklappe springt der Ton eine Oktave höher. Saxophone sind im Jazz und Pop besonders beliebt.',
    ],
    facts: [{ label: 'Erfinder', value: 'Adolphe Sax, um 1840' }, { label: 'Stimmung', value: 'Alt in Es (transponierend)' }, { label: 'Rohrblatt', value: 'Schilfrohr (Arundo donax)' }],
    parts: [
      { name: 'Rohrblatt', text: 'Das schwingende Blättchen – es erzeugt den Ton.', demo: { midi: 61 } },
      { name: 'Klappen', text: 'Polster schließen die Tonlöcher; je mehr geschlossen, desto tiefer.', demo: { midi: 56 } },
      { name: 'Oktavklappe', text: 'Ein kleines Loch hilft, eine Oktave höher zu springen.', demo: { midi: 68 } },
      { name: 'S-Bogen', text: 'Das gebogene Rohr zwischen Mundstück und Körper.' },
    ],
    quiz: { q: 'Warum zählt das Saxophon zu den Holzbläsern?', a: 'Es hat ein Rohrblatt aus Schilfrohr – das ist entscheidend, nicht das Messing.' },
  },
  {
    id: 'schlagzeug', family: 'Schlaginstrumente',
    short: 'Das Schlagzeug sind viele Trommeln und Becken zusammen. Mit Stöcken und Füßen spielst du den Rhythmus.',
    more: [
      'Die große Trommel (Bassdrum) spielt man mit dem Fuß über ein Pedal. Die kleine Trommel (Snare) hat unten Metallspiralen, die schnarren.',
      'Die Hi-Hat sind zwei Becken übereinander: geschlossen klingt sie kurz „tss“, offen lang „tsch“. Ein zweites Pedal öffnet und schließt sie.',
      'Crash-Becken setzen Akzente, das Ride-Becken spielt gleichmäßige Muster. Toms sind gestimmte Trommeln für Übergänge (Fills).',
    ],
    facts: [{ label: 'Grundmuster', value: 'Bassdrum 1 + 3, Snare 2 + 4' }, { label: 'Hände + Füße', value: '4 Gliedmaßen unabhängig' }, { label: 'Entstanden', value: 'um 1900, New Orleans' }],
    parts: [
      { name: 'Bassdrum', text: 'Tief und rund – spielt man mit dem Fuß.', demo: { midi: 36 } },
      { name: 'Snare', text: 'Hell und knackig durch den Schnarrteppich.', demo: { midi: 38 } },
      { name: 'Hi-Hat', text: 'Zwei Becken: geschlossen kurz, offen lang.', demo: { midi: 42 } },
      { name: 'Toms', text: 'Gestimmte Trommeln, hoch bis tief.', demo: { midi: 45 } },
      { name: 'Crash', text: 'Lautes Becken für Akzente.', demo: { midi: 49 } },
      { name: 'Ride', text: 'Großes Becken für gleichmäßige Muster.', demo: { midi: 51 } },
    ],
    quiz: { q: 'Welche Trommel spielt man mit dem Fuß?', a: 'Die Bassdrum (große Trommel).' },
  },
  {
    id: 'xylophon', family: 'Stabspiel (Schlaginstrument mit Tonhöhe)',
    short: 'Das Xylophon hat Holzplatten. Kurze Platten klingen hoch, lange Platten tief. Man schlägt sie mit Schlägeln.',
    more: [
      '„Xylon“ ist griechisch für Holz. Konzertxylophone haben Platten aus Palisander und Röhren darunter (Resonatoren), die den Ton verstärken.',
      'Das Xylophon klingt eine Oktave höher, als es notiert wird. Ähnliche Instrumente: Marimba (tiefer, weicher), Glockenspiel und Vibraphon (Metall).',
      'Im Kindergarten nutzt man oft Glockenspiele mit farbigen Platten – das Prinzip ist dasselbe.',
    ],
    facts: [{ label: 'Material', value: 'Palisander oder Kunststoff' }, { label: 'Notation', value: 'klingt 1 Oktave höher' }, { label: 'Verwandte', value: 'Marimba, Glockenspiel, Vibraphon' }],
    parts: [
      { name: 'Klangplatten', text: 'Kurz = hoch, lang = tief.', demo: { midi: 84 } },
      { name: 'Schlägel', text: 'Harte Köpfe klingen hell, weiche Köpfe sanft.', demo: { midi: 79 } },
      { name: 'Resonatoren', text: 'Röhren unter den Platten verstärken den Klang.' },
    ],
    quiz: { q: 'Welche Platte klingt höher – die lange oder die kurze?', a: 'Die kurze.' },
  },
];

export const KNOWLEDGE_BY_ID: Record<string, Knowledge> = Object.fromEntries(KNOWLEDGE.map((k) => [k.id, k]));
