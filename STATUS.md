# Umsetzungsstand

Stand: 13.12.2026, Version 1.0.0 (Branch `claude/phase2-implementation`)

Legende: **vollständig** = umgesetzt und automatisiert getestet · **teilweise** = nutzbar, mit benannter Einschränkung · **offen** = noch nicht begonnen · **blockiert** = wartet auf eine Entscheidung oder Freigabe von außen

## Übersicht

| Status | Anzahl |
|---|---|
| vollständig | 33 |
| teilweise | 3 |
| offen | 1 |
| blockiert | 1 |

## Anforderungen im Einzelnen

### Instrumente und Klang

| Anforderung | Status | Anmerkung |
|---|---|---|
| 12 wirklich spielbare Instrumente | vollständig | eigene Spielansicht je Instrument, Mehrfingerbedienung, E2E-getestet |
| Authentische Multisamples (außer Synthesizer) | vollständig | 11 Instrumente + Orchesterpaket aus echten Aufnahmen, frei lizenziert |
| Ukulele | **teilweise** | Nylonsaiten-Aufnahmen im Ukulelen-Register, weil keine freie Ukulele-Multisample-Bibliothek in ausreichender Qualität gefunden wurde (siehe ASSET_LICENSES.md); Griffe und Stimmung sind echte Ukulele |
| Synthesizer als Klangsynthese | vollständig | Voreinstellungen, Filter, Hüllkurve |
| Zentrale Web-Audio-Engine | vollständig | ein Kontext, Busse, Hall, Limiter, Stimmenbegrenzung, Besitzer-Stopp, Lookahead-Scheduler |
| Abschaltbare Lernhilfen | vollständig | 7 Hilfen je Profil, Voreinstellung je Lernstufe |

### Lernen

| Anforderung | Status | Anmerkung |
|---|---|---|
| 3 Lernstufen (Entdecker 3+, Musiker 6+, Komponist 8+) | vollständig | jederzeit umschaltbar |
| 12 Lernspiele ohne Zeitdruck, freundliche Fehler | vollständig | Sterne nur als Rückmeldung, mindestens 1 Stern |
| 10 geführte Lektionen, überspringbar, Fortschritt je Profil | vollständig | Fortschritt je Schritt gespeichert |
| Instrumentenkunde mit 2 Tiefen und Vorlesen | vollständig | Bauteile zum Anhören, Rätselfrage |
| Interaktive Theorie, deutsche Notennamen (H/B) | vollständig | 17 Themen |
| Liederbibliothek mit Pflichtliedern | vollständig | 13 Lieder |
| Melodie „Summ, summ, summ“ | **teilweise** | Mittelteil aus dem Gedächtnis notiert, nicht mit einer Druckvorlage abgeglichen. In der App als Hinweis vermerkt |
| 3 Liedmodi, Tempo, Vorhören, Schleife, Transposition | vollständig | Geführt / Lernen / Nur Noten |
| Fortschritt je Lied, persönliches Liederbuch | vollständig | |

### Kreativ und Bühne

| Anforderung | Status | Anmerkung |
|---|---|---|
| Studio: Mehrspur, Sequencer, Live-Aufnahme | vollständig | bis 16 Spuren, Einzählen, Quantisieren |
| Arrangement aus Abschnitten | vollständig | |
| Rückgängig / Wiederholen | vollständig | 80 Schritte |
| Projekte verwalten (anlegen, umbenennen, duplizieren, löschen) | vollständig | |
| WAV-Export, JSON-Export/-Import, Teilen | vollständig | Teilen über das iPad-Teilen-Menü, sonst Download |
| Orchester mit Dirigiersteuerung | vollständig | Tempo tippen, Dynamik über Höhe, Gruppen solo/stumm |
| Duettmodus | vollständig | quer nebeneinander, hoch gegenüber |
| 5 Klanggeschichten ohne Lesen bedienbar | vollständig | Vorlesen, pulsierende Ziele, Bild-Navigation |

### Profile, Motivation, Darstellung

| Anforderung | Status | Anmerkung |
|---|---|---|
| Mehrere Profile mit getrenntem Fortschritt | vollständig | |
| Sanfte Gamification (Pass, Stempel, Abzeichen) | vollständig | keine Bestenlisten, Tagespflichten, Werbung, Käufe oder gesperrten Kernfunktionen |
| Tag-/Nachtmodus | vollständig | automatisch oder manuell |
| Vorlesen | vollständig | Systemstimme des iPads; Qualität hängt von installierten Stimmen ab |
| Elternbereich | vollständig | Schutz, Profile, Fortschritt, Klang, Offline, Daten, Lizenzen |

### Technik und Betrieb

| Anforderung | Status | Anmerkung |
|---|---|---|
| PWA mit ehrlicher Offline-Bereitschaft | vollständig | Prüfung bis auf Einzeldatei-Ebene; E2E-getestet inkl. Offline-Spielen |
| Datenhaltung lokal, versioniert, Migration, Sicherung | vollständig | IndexedDB, Sicherung ohne PIN |
| Stack TS/Vite/React/IndexedDB/Service Worker | vollständig | |
| Tests (Vitest, Playwright) | vollständig | 50 Unit-Tests, 12 E2E-Läufe |
| CI mit Pages-Deployment | vollständig | Workflow liegt bereit; greift erst auf `main` |
| Dokumentation | vollständig | README, ARCHITECTURE, ROADMAP, CHANGELOG, ASSET_LICENSES, TESTING, STATUS |
| Keine Schlüssel, Geheimnisse oder privaten Daten im Repository | vollständig | geprüft |
| Test auf echten iPads | **offen** | Prüfliste in TESTING.md vorbereitet; bisher nur Chromium-Emulation |
| Veröffentlichung auf GitHub Pages | **blockiert** | wartet auf Freigabe: Merge nach `main` und Aktivierung von Pages (Settings → Pages → Source: GitHub Actions) |
| Klangqualität im Gesamtbild | **teilweise** | Aufnahmen angeglichen und mit Hall/Limiter versehen. Abgehört nur am Entwicklungsrechner; ein Hörtest auf iPad-Lautsprechern und Kopfhörern steht aus |

## Bekannte Einschränkungen

1. **Kein Test auf echter Hardware.** Safari-spezifisches Audioverhalten (Entsperrung, Stummschalter, Unterbrechungen, Latenz) ist implementiert, aber nicht am Gerät bestätigt.
2. **Schlagzeug unter GPL-3.0.** Für das offene Projekt unkritisch; bei anderer Lizenzierung austauschbar (siehe ASSET_LICENSES.md).
3. **Vorlesen über Systemstimmen.** Es gibt keine eingesprochene Kinderstimme. Ohne installierte deutsche Stimme klingt das Vorlesen auf manchen Geräten roboterhaft.
4. **Speicher.** Alle Pakete zusammen belegen dekodiert mehr Arbeitsspeicher, als ältere iPads gleichzeitig halten wollen. Die Engine verdrängt deshalb nicht genutzte Pakete. Bei sehr schnellem Wechsel zwischen vielen Instrumenten kann ein Paket kurz neu dekodiert werden (ohne Netz, aus dem Offline-Speicher).
