import type { Level } from '../data/profiles';

/** Kurze Spielanleitung je Instrument und Stufe (wird auf Wunsch vorgelesen). */
export const HELP: Record<string, Record<Level, string>> = {
  klavier: {
    entdecker: 'Tippe auf die Tasten. Links klingt es tief, rechts hoch. Du kannst mit vielen Fingern gleichzeitig spielen.',
    musiker: 'Spiele mit mehreren Fingern. Unten auf der Taste klingt es lauter. Mit dem Pedal klingen die Töne weiter. Die Akkordknöpfe spielen drei Töne auf einmal.',
    komponist: 'Volle Klaviatur, Oktaven verschieben, Pedal, Akkorde in Dur, Moll und mit Septime. Unten auf der Taste spielst du kräftiger.',
  },
  synthesizer: {
    entdecker: 'Wähle einen Klang und streiche über das Klangfeld. Nach oben wird es heller, nach rechts höher.',
    musiker: 'Probiere die Klangfarben aus. Mit Filter, Hall und Echo veränderst du den Klang.',
    komponist: 'Profi-Modus: Wellenformen, Filter mit Hüllkurve, Lautstärke-Hüllkurve (ADSR), Vibrato, Verzerrung, Echo.',
  },
  gitarre: {
    entdecker: 'Streiche mit dem Finger über die Saiten im Schallloch. Tippe vorher oben einen Akkord an.',
    musiker: 'Wähle einen Akkord und schlage die Saiten an: nach unten oder oben wischen. Einzelne Saiten kannst du zupfen.',
    komponist: 'Greife auf dem Griffbrett selbst: Finger auf einen Bund halten und die Saite rechts anzupfen. Oder Akkorde wählen und schlagen.',
  },
  ukulele: {
    entdecker: 'Wische über die vier Saiten. Oben wählst du einen Akkord.',
    musiker: 'Akkord wählen, dann schlagen. Probiere ein Lied aus dem Liederbuch mit den Akkordknöpfen.',
    komponist: 'Vier Saiten in g c e a. Greife auf dem Griffbrett oder spiele Akkorde.',
  },
  ebass: {
    entdecker: 'Zupfe die dicken Saiten. Der Bass klingt tief und brummig.',
    musiker: 'Halte einen Bund gedrückt und zupfe die Saite. Unten findest du Basslinien zum Mitspielen.',
    komponist: 'Vier Saiten E A D G. Griffbrett frei bespielbar, Basslinien als Vorlage, Begleitung einschaltbar.',
  },
  geige: {
    entdecker: 'Streiche mit dem Finger über den Bogenbereich hin und her. Tippen zupft die Saite.',
    musiker: 'Wähle eine Saite und streiche hin und her. Schneller streichen klingt lauter. Mit den Fingerfeldern veränderst du den Ton.',
    komponist: 'Bogen: Geschwindigkeit = Lautstärke. Spielarten: gestrichen (arco), gezupft (pizzicato), kurz (staccato), Tremolo.',
  },
  harfe: {
    entdecker: 'Zupfe die Saiten oder streiche mit dem Finger über alle – das ist ein Glissando.',
    musiker: 'Die roten Saiten sind die C-Saiten, die blauen die F-Saiten – genau wie bei einer echten Harfe.',
    komponist: 'Diatonisch gestimmt wie eine Konzertharfe in C-Dur. Glissando durch Wischen.',
  },
  trompete: {
    entdecker: 'Halte den Mundstück-Knopf gedrückt, um zu blasen. Die Ventile verändern den Ton.',
    musiker: 'Blasen und Ventile drücken. Mit dem Regler wählst du, wie fest du bläst: so springt der Ton höher.',
    komponist: 'Drei Ventile verlängern das Rohr: 1 = Ganzton, 2 = Halbton, 3 = anderthalb Töne. Zusammen mit der Lippenspannung (Naturtöne) entsteht jede Tonhöhe.',
  },
  floete: {
    entdecker: 'Halte den Blasknopf gedrückt und tippe die Farbtasten.',
    musiker: 'Blasen und Klappen schließen. Je mehr Löcher zu sind, desto tiefer der Ton.',
    komponist: 'Querflöte in C. Grifflöcher schließen, mit stärkerem Anblasen in die höhere Oktave überblasen.',
  },
  saxophon: {
    entdecker: 'Blasknopf festhalten und Farbtasten drücken.',
    musiker: 'Wie bei der Flöte: Je mehr Klappen zu, desto tiefer. Die Oktavklappe springt eine Oktave höher.',
    komponist: 'Altsaxophon in Es: notiert klingt eine große Sexte höher als gespielt. Das Rohrblatt am Mundstück schwingt beim Blasen.',
  },
  schlagzeug: {
    entdecker: 'Haue auf die Trommeln und Becken! Mit mehreren Fingern gleichzeitig.',
    musiker: 'Am Rand der Snare klingt ein Randschlag, in der Mitte vom Ride-Becken die Glocke. Unten kannst du einen Rhythmus mitlaufen lassen.',
    komponist: 'Leise oder laut: weiter außen spielst du sanfter. Hi-Hat offen, geschlossen und mit dem Fuß. Grooves zum Mitspielen.',
  },
  xylophon: {
    entdecker: 'Tippe auf die bunten Holzplatten. Große Platten klingen tief, kleine hoch.',
    musiker: 'Spiele nach den Farben – oder probiere eine Übung unten.',
    komponist: 'Das Xylophon klingt eine Oktave höher als notiert. Übungen: Tonleiter, Dreiklang, Lied nachspielen.',
  },
};
