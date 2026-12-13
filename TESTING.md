# Testen

## Automatisierte Tests

| Ebene | Befehl | Umfang | Stand |
|---|---|---|---|
| Typprüfung | `npm run typecheck` | gesamter Quellcode inkl. Tests, `strict` | grün |
| Lint | `npm run lint` | ESLint (TypeScript, React Hooks, Service Worker) | grün |
| Unit | `npm test` | 50 Tests in 5 Dateien | grün |
| E2E | `npm run build && npm run test:e2e` | 6 Szenarien × 2 Geräteprofile = 12 Läufe | grün |

### Unit-Tests (`tests/unit`)

- **theory.test.ts:** deutsche Notennamen (H/B, Fis/Es), Helmholtz-Oktavlagen, Frequenzen, Farb- und Formcode (7 weiße Tasten = 7 verschiedene Farben und Formen), Skalen, Akkordsymbole, Notensystem-Positionen, Transposition
- **content.test.ts:** jedes Lied wird einzeln geprüft (Taktsummen, Tonumfang, Akkordabdeckung bis zum Liedende, Quellenangabe, Pflichtlieder); 10 Lektionen, 12 Spiele, 12 Instrumente in der Instrumentenkunde, 5 Klanggeschichten mit gültigen Instrumenten und Aufgaben; Sternevergabe; Rhythmusbewertung (tempounabhängig)
- **model.test.ts:** Studio-Projekt: Taktarten, Arrangement, Abflachen mit absoluten Positionen, Stumm/Solo, Quantisieren, Migration v1 → v2, Abweisen kaputter Dateien, Wertebegrenzung
- **profiles.test.ts** (mit `fake-indexeddb`): Profile anlegen/migrieren/zurücksetzen, Trennung der Projekte je Profil, Löschen kaskadiert, Sicherung ohne Eltern-PIN, Zusammenführen und Ersetzen, beschädigte Sicherungen ändern nichts
- **audio.test.ts** (AudioContext simuliert): WAV-Kopf und Kanalverschränkung, Begrenzung bei Übersteuerung; Transport plant jeden Ton genau einmal zum exakten Zeitpunkt über Schleifengrenzen, Einzählen mit Klicks, Ende ohne Schleife, Tempowechsel ohne Positionssprung, Stoppen beendet die Töne des Besitzers

### E2E-Tests (`tests/e2e`, Playwright, Chromium mit iPad-Pro-11-Profil quer und hoch)

1. Profil anlegen, alle Hauptbereiche öffnen – keine Laufzeit- oder Konsolenfehler
2. Alle 12 Instrumente öffnen, laden und anspielen; danach Stempel im Pass sichtbar
3. Studio: Projekt anlegen, Note setzen, Rückgängig/Wiederholen, Umbenennen, nach Neuladen noch vorhanden
4. Elternbereich: falsche Antwort wird abgewiesen, richtige öffnet; Offline-Status und Datenschutz sichtbar
5. App-Grundgerüst startet nach erstem Besuch ohne Netz
6. Alle 12 Klangpakete über den Elternbereich laden, dann ohne Netz ein Instrument spielen

### Grenzen der Automatisierung

- Die E2E-Tests laufen in **Chromium mit iPad-Emulation**, nicht in WebKit/Safari. Safari-spezifisches Verhalten ist damit **nicht** abgedeckt: Audio-Entsperrung, `audioSession`, Speicherverdrängung, Home-Bildschirm-Modus, Sprachstimmen.
- Ob es *richtig klingt*, prüft kein automatischer Test. Klangqualität, Latenz und Lautstärkeverhältnisse müssen am Gerät gehört werden.
- **Es wurden bisher keine Tests auf einem echten iPad durchgeführt.** Die folgende Prüfliste ist dafür vorbereitet.

## Prüfliste für echte iPads

Empfohlen: ein aktuelles iPad (iPadOS 17/18) und, falls vorhanden, ein älteres (z. B. iPad 9. Generation), jeweils in Safari **und** als Home-Bildschirm-App.

### Installation und Offline
- [ ] Seite in Safari öffnen, „Zum Home-Bildschirm“ – Symbol und Name „Klangwerk“ korrekt, Start im Vollbild ohne Safari-Leisten
- [ ] Elternbereich → Offline → „Alles für offline laden“: Fortschritt läuft, Abbrechen funktioniert, danach alle Pakete „bereit“, Gesamtstatus grün
- [ ] Flugmodus an, App komplett schließen und neu starten → alles funktioniert, alle 12 Instrumente klingen
- [ ] Nach einem Update (neuer Push auf `main`): Hinweis „Neue Version bereit“ erscheint; nach Tippen läuft die neue Version, Profile und Projekte sind unverändert

### Audio
- [ ] Erster Ton erklingt beim ersten Antippen (Entsperrung)
- [ ] Ton erklingt auch bei eingeschaltetem **Stummschalter** bzw. Stumm-Modus (Kontrollzentrum)
- [ ] Latenz Klavier/Schlagzeug fühlt sich direkt an (kein spürbarer Verzug beim Trommeln)
- [ ] 10 Finger gleichzeitig auf dem Klavier: kein Knacken, keine hängenden Töne
- [ ] Geige, Flöte, Trompete, Saxophon: langes Halten klingt gleichmäßig (Schleife ohne hörbaren Sprung)
- [ ] Sperrbildschirm während Wiedergabe → zurück: keine hängenden Töne, Ton funktioniert wieder
- [ ] Anruf/FaceTime-Unterbrechung bzw. Siri → danach Ton wieder da
- [ ] Kopfhörer (kabelgebunden und Bluetooth) ein-/ausstecken während des Spielens
- [ ] Lautstärkeverhältnisse: kein Instrument deutlich lauter als die anderen; Begleitband übertönt die Melodie nicht
- [ ] Studio: WAV-Export → Teilen-Menü → in „Dateien“ sichern → Datei spielt in der Dateien-App korrekt ab

### Bedienung
- [ ] Quer- und Hochformat bei allen Bildschirmen, Drehen während des Spielens
- [ ] Split View / Slide Over: App bleibt bedienbar (kleinere Breite)
- [ ] Keine Zoom-Gesten, kein Textmarkieren und kein Lupen-Effekt auf Spielflächen; Wischen vom Rand löst keine Zurück-Navigation mitten im Spiel aus
- [ ] Gitarre/Harfe: Streichen über mehrere Saiten; Geige: Streichen mit dem Bogen; Trompete: Ventile + Anblasen
- [ ] Duett: zwei Kinder gleichzeitig, beide Hälften reagieren unabhängig; im Hochformat steht die obere Hälfte auf dem Kopf
- [ ] Apple Pencil funktioniert wie ein Finger
- [ ] Tag/Nacht automatisch nach Systemeinstellung und manuell

### Vorlesen
- [ ] Deutsche Stimme wird verwendet (Elternbereich → Klang & Hilfen → Stimme wählen, Probe hören)
- [ ] Klanggeschichten sind ohne Lesen bedienbar (3-jähriges Kind: Ziel pulsiert, Weiter-Pfeil erscheint)

### Daten
- [ ] Zwei Profile anlegen; Fortschritt, Pass und Projekte bleiben getrennt
- [ ] Sicherung speichern (Teilen-Menü → Dateien), Profil löschen, Sicherung einspielen (Zusammenführen und Ersetzen) → alles wieder da
- [ ] Eltern-PIN setzen, App neu starten → Elternbereich verlangt PIN
- [ ] Elternbereich → Daten: Speicheranzeige plausibel; Offline → „Dauerhafter Speicher“ nach Home-Bildschirm-Installation „gewährt“

### Für die Kinder (Beobachtung, keine Technik)
- [ ] 3-Jährige findet ohne Hilfe: Insel → Instrument → spielen → zurück zur Karte
- [ ] 9-Jährige: ein Lied im Modus „Lernen“ durchspielen, im Studio ein 8-Takte-Stück bauen und exportieren
- [ ] Gibt es Stellen, an denen ein Kind hängen bleibt, sich ärgert oder etwas „kaputt“ wirkt? → als Issue notieren

Ergebnisse bitte mit Gerät, iPadOS-Version und Datum in einem Issue festhalten.
