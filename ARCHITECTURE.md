# Architektur

Klangwerk ist eine rein clientseitige Single-Page-App (TypeScript, React 19, Vite). Es gibt keinen Server-Code: GitHub Pages liefert nur statische Dateien aus, alles Weitere passiert im Browser.

```
src/
  app/          Einstieg, Router (Hash), globaler Zustand, Kopfleiste/Dock, Sprachausgabe, Katalog
  audio/        Audio-Engine, Sampler, Synthesizer, Transport/Scheduler, Begleitband, Offline-Rendering + WAV
  data/         IndexedDB-Zugriff, Profile, Einstellungen, Sicherung/Wiederherstellung
  instruments/  Spielansichten der 12 Instrumente + gemeinsame Spiel-Logik (usePlayer)
  learn/        Musikschule: Spiele, Lektionen, Theorie, Lieder (Bibliothek + Player), Instrumentenkunde
  music/        Musiktheorie (Notennamen, Skalen, Akkorde, Notensystem), Liederdaten
  stage/        Orchester, Duett, Klanggeschichten
  studio/       Projektmodell, Projektliste, Editor
  world/        Profilwahl, Inselkarte, Inseln, Instrumentenpass
  parents/      Elternbereich
  pwa/          Service-Worker-Vorlage, Offline-Verwaltung
  ui/           Grafiken (SVG), Icons, Notensystem, Touch-Hilfen, Bausteine
  styles/       CSS je Bereich, Designvariablen in base.css
public/samples/ Klangpakete (MP3) + manifest.json
scripts/        Beschaffung und Aufbereitung der Samples, Icon-Erzeugung
tests/unit      Vitest
tests/e2e       Playwright (iPad Pro 11 quer und hoch)
```

## Navigation und Bildschirme

- **Hash-Routing** (`#/spielen/geige`, `#/lieder/ode`). Es funktioniert auf GitHub Pages ohne Server-Umleitungen, und Zurück/Vor im Browser bleibt intakt.
- Jeder Bereich ist ein eigener, **nachgeladener Chunk** (`React.lazy`). Der Startbundle bleibt klein (≈ 96 kB gzip); der Service Worker speichert trotzdem alle Chunks vorab.
- Kopfleiste (Profil, Lernstufe, Tag/Nacht) und Dock (Karte, Fernrohr, Schule, Lieder, Studio, Pass) liegen über den Bildschirmen. Duett und laufende Klanggeschichte nutzen den Vollbildmodus ohne beide.

## Audio-Engine (`src/audio`)

```
Stimme (Sample oder Synth) → Instrument-Bus → Hall-Send ─┐
                                          └──────────────┴→ Master-Gain → Limiter (DynamicsCompressor) → Ausgang
```

- **Ein AudioContext** für die ganze App. Er wird beim ersten Fingertipp entsperrt (iPadOS-Vorgabe). `navigator.audioSession.type = 'playback'` sorgt dafür, dass der Stummschalter nicht stört. Bei Sperrbildschirm oder Unterbrechung werden alle Stimmen weich beendet; danach wird der Kontext wieder aufgenommen.
- **Stimmenverwaltung:** höchstens 64 gleichzeitige Stimmen, älteste zuerst ausgeblendet. Jede Stimme trägt einen *Besitzer* (`learn`, `studio`, `story`, `duet-a` …). `audio.stopOwner()` beendet gezielt alle Töne eines Bereichs, auch bereits vorausgeplante.
- **Sampler:** Multisamples je Instrument mit Tonhöhenzonen, Dynamikstufen und Artikulationen (Geige arco/pizzicato, Trompete gehalten/staccato). Der nächstgelegene Ton wird per `playbackRate` transponiert, höchstens wenige Halbtöne. Gehaltene Instrumente (Streicher, Bläser) nutzen eine beim Laden „gebackene“ Schleife mit Überblendung, damit Töne beliebig lange halten.
- **Synthesizer:** subtraktive Synthese (Oszillatoren, Rauschen, Filter mit Hüllkurve, LFO, Verzerrung) mit Klangvoreinstellungen. Nur der Synthesizer und Effektklänge sind synthetisch.
- **Speicherbudget:** dekodierte Pakete werden nach Nutzung verdrängt (LRU). Gerade spielende Pakete sind gepinnt.
- **Transport** (`transport.ts`): Lookahead-Scheduler nach dem „Two Clocks“-Prinzip. Ein 25-ms-Timer plant alle Ereignisse der nächsten 150 ms sampelgenau auf der AudioContext-Uhr. Er unterstützt Schleifen, Einzählen, Metronom, Tempowechsel ohne Positionssprung und Schlag-Callbacks. Mehrere unabhängige Instanzen laufen parallel: Studio, Begleitband, Lied-Player, Orchester, Lernspiele.
- **Offline-Rendering:** Für den WAV-Export rendert das Studio dasselbe Projekt mit denselben Instrumentenfunktionen in einen `OfflineAudioContext` und kodiert 16-Bit-PCM.

## Datenhaltung (`src/data`)

| Speicher | Inhalt | Lebensdauer |
|---|---|---|
| IndexedDB `klangwerk` → `profiles` | Profile inkl. Einstellungen, Fortschritt, Pass | dauerhaft, übersteht App-Updates |
| IndexedDB → `projects` (Index `profileId`) | Studio-Projekte je Profil | dauerhaft |
| IndexedDB → `meta` | globale Einstellungen (Lautstärke, Tag/Nacht, Stimme, Eltern-PIN) | dauerhaft |
| Cache Storage `kw-shell-<version>` | App-Dateien | wird bei jedem Update ersetzt |
| Cache Storage `kw-samples-v1` | Klangpakete | übersteht Updates; Dateien tragen Inhalts-Hash |

- **Versionierung und Migration:** Strukturmigrationen der Datenbank laufen je Zielversion (`db.ts`). Datenmigrationen ergänzen fehlende Felder und brechen nie mit Datenverlust ab (`migrateProfile`, `migrateProject`; Projektformat v1 → v2 getestet).
- **Validierung:** Importierte Projekte und Sicherungen werden vollständig geprüft, bevor etwas gespeichert wird. Geprüft werden Format, Version, Wertebereiche, Instrumente und Notenereignisse.
- **Speicherschutz:** Klangwerk bittet um dauerhaften Speicher (`navigator.storage.persist()`), damit iPadOS die Daten nicht verdrängt.
- **Rückgängig im Studio:** Projektänderungen laufen über eine zentrale `commit`-Funktion mit bis zu 80 Schritten Verlauf. Das Speichern geschieht automatisch, 0,7 s verzögert und zusätzlich beim Verlassen.

## Offline-Strategie (`src/pwa`)

- Der Build (`vite.config.ts`) erzeugt `sw.js` aus `sw-template.js`. Dabei werden die Liste aller App-Dateien und eine Inhaltsversion (SHA-256 über alle Dateien) eingesetzt; zusätzlich entsteht `version.json`.
- **Installation:** alle App-Dateien werden vorab gespeichert. Seitenaufrufe gehen zuerst ins Netz und fallen sonst auf die gespeicherte `index.html` zurück. Gehashte Dateien werden aus dem Cache bedient (`ignoreVary`, da Modul-Skripte mit Origin-Kopf angefragt werden).
- **Klangpakete** lädt der Elternbereich gezielt herunter, mit Fortschritt und Abbrechen. Instrumente laden bei Bedarf auch einzeln. Die Offline-Anzeige ist ehrlich: Sie prüft Service Worker aktiv, App-Dateien der aktuellen Version vorhanden, jede einzelne Klangdatei vorhanden, Speicher dauerhaft.
- **Updates:** Eine neue Version wartet, bis die Familie „Jetzt aktualisieren“ tippt. Erst dann wird neu geladen. Beim allerersten Besuch wird bewusst *nicht* neu geladen, sonst ginge z. B. ein gerade eingetippter Name verloren.

## Barrierearmut und Bedienung für Kleine

- Große Trefferflächen (≥ 48 px, Spielflächen deutlich größer). Mehrfingerbedienung über Pointer Events mit eigener Finger-Zuordnung (`ui/touch.ts`), kein Zoom, kein Textmarkieren auf Spielflächen.
- Vorlesen jeder Aufgabe (Web Speech API, Systemstimme). Bildhafte Hinweise (Piktogramme, pulsierende Ziele) ersetzen Text für Kinder, die noch nicht lesen.
- Farbe *und* Form je Ton, damit Farbe nie die einzige Information ist.
- Fehler werden freundlich kommentiert. Es gibt keine Zeitlimits, keine Strafpunkte und keine Bestenlisten.

## Qualitätssicherung

Typprüfung (strict), ESLint, 50 Unit-Tests (Theorie, Liederdaten, Projektmodell/Migration, Profile und Sicherung mit fake-indexeddb, Transport-Timing, WAV-Kodierung, Rhythmusbewertung) und 12 E2E-Läufe (6 Szenarien × iPad quer/hoch), einschließlich Offline-Start und Offline-Spielen. Siehe [TESTING.md](TESTING.md).
