# Klangwerk – Entdecken. Spielen. Komponieren.

Eine Musikwelt für das iPad: Kinder ab 3 Jahren entdecken zwölf echte Instrumente, spielen Lieder, lernen Musiktheorie spielerisch und komponieren im eigenen Studio. Klangwerk läuft als Web-App (PWA) im Browser, funktioniert nach einmaligem Laden vollständig offline und kommt ohne Server, Konto, Werbung, Tracking und Kosten aus.

> Leitidee „Klanginseln“: Jede Instrumentenfamilie ist eine Insel auf einer Seekarte. Töne haben eine feste **Farbe und Form** (c = roter Kreis, d = oranges Quadrat …), damit auch Kinder, die noch nicht lesen, Melodien nachspielen können. Die Instrumente sind **realistisch gezeichnet**, damit das Wiedererkennen im Konzertsaal klappt.

## Was Klangwerk kann

| Bereich | Inhalt |
|---|---|
| **12 spielbare Instrumente** | Klavier, Synthesizer, Gitarre, Geige, Harfe, E-Bass, Ukulele, Trompete, Querflöte, Saxophon, Schlagzeug, Xylophon – mit echten Aufnahmen (Synthesizer: Klangsynthese), Mehrfingerbedienung, abschaltbaren Lernhilfen |
| **3 Lernstufen** | Entdecker (ab 3), Musiker (ab 6), Komponist (ab 8) – frei wählbar, nicht ans Alter gebunden |
| **Musikschule** | 12 Lernspiele ohne Zeitdruck, 10 geführte Musikstunden, 17 interaktive Theoriethemen (deutsche Notennamen mit H und B) |
| **Instrumentenkunde** | „Logbuch“ mit zwei Erklärtiefen, Bauteilen zum Anhören, Vorlesefunktion, Rätselfrage |
| **Liederbibliothek** | 13 Lieder mit Modi Geführt / Lernen / Nur Noten, Tempo, Transposition, Schleife, Begleitband, Vorspielen, persönlichem Liederbuch |
| **Studio** | Mehrspur-Sequencer, Live-Aufnahme mit Einzählen und Quantisierung, Abschnitte und Arrangement, Rückgängig/Wiederholen, WAV-Export, Projektdatei-Export/-Import, Teilen |
| **Bühne** | Orchester mit Dirigierfläche (Tempo tippen, Lautstärke über Höhe), Duettmodus für zwei Kinder an einem iPad, 5 Klanggeschichten, die ohne Lesen funktionieren |
| **Instrumentenpass** | Stempel, 14 Abzeichen, Liederbuch, Lieblingsinstrumente – sanfte Motivation ohne Bestenlisten, Tagesaufgaben oder gesperrte Inhalte |
| **Elternbereich** | Profile verwalten, Fortschritt, Lautstärke und Stimme, ehrliche Offline-Bereitschaft, Sicherung/Wiederherstellung, Eltern-PIN, Lizenzen und Datenschutz |
| **Tag/Nacht** | Automatisch nach Systemeinstellung oder manuell |

## Auf dem iPad nutzen

1. Die veröffentlichte Adresse in **Safari** öffnen.
2. Teilen-Symbol → **„Zum Home-Bildschirm“**. Klangwerk startet dann im Vollbild wie eine App.
3. Einmal im **Elternbereich → Offline → „Alles für offline laden“** tippen (ca. 13 MB). Danach funktioniert alles ohne Internet.
4. Für das Vorlesen eine deutsche Stimme installieren: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch (z. B. „Anna (Erweitert)“).

Der Elternbereich ist mit einer Rechenaufgabe oder optional einer PIN geschützt.

## Entwicklung

Voraussetzungen: Node.js ≥ 20 (CI nutzt 22).

```bash
npm ci
npm run dev          # Entwicklungsserver
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm test             # Unit-Tests (Vitest)
npm run build        # Produktionsbuild nach dist/
npm run test:e2e     # Playwright-Tests (iPad quer/hoch), baut nicht selbst: vorher npm run build
```

Die Klangpakete liegen fertig in `public/samples/`. Neu bauen (nur nötig bei geänderten Quellen; benötigt Python 3, ffmpeg, LAME und Internet):

```bash
npm run samples:fetch && npm run samples:build
```

## Veröffentlichung

Der Workflow `.github/workflows/ci.yml` prüft jeden Push und Pull Request (Typprüfung, Lint, Unit- und E2E-Tests, Build). Pushes auf `main` werden auf **GitHub Pages** veröffentlicht, sobald Pages im Repository unter *Settings → Pages → Source: GitHub Actions* aktiviert ist. Es entstehen keine Kosten; Schlüssel oder Zugangsdaten werden nicht benötigt.

## Dokumentation

- [STATUS.md](STATUS.md) – Umsetzungsstand jeder Anforderung (vollständig / teilweise / offen / blockiert)
- [ARCHITECTURE.md](ARCHITECTURE.md) – Aufbau, Audio-Engine, Datenhaltung, Offline-Strategie
- [TESTING.md](TESTING.md) – automatisierte Tests und Prüfliste für echte iPads
- [ROADMAP.md](ROADMAP.md) – nächste Schritte
- [CHANGELOG.md](CHANGELOG.md) – Versionen
- [ASSET_LICENSES.md](ASSET_LICENSES.md) – Herkunft und Lizenzen aller Klänge und Schriften
- `design/phase1/` – die drei Designprototypen aus Phase 1 (gewählt: A „Klanginseln“ mit Elementen aus B und C)

## Datenschutz

Alle Daten (Profile, Fortschritt, Projekte) bleiben ausschließlich lokal auf dem Gerät (IndexedDB). Es gibt keine Konten, keine Analyse, keine Werbung, keine Verbindungen zu Drittanbietern. Sicherungen erstellt und speichert nur die bedienende Person selbst.

## Lizenzen

Klänge: Salamander Grand Piano (CC BY 3.0, Alexander Holm), tonejs-instruments (CC BY 3.0, Nicholas Brosowsky; University of Iowa EMS u. a.), VSCO-2 CE (CC0, Versilian Studios), Hydrogen GMRockKit (GPL-3.0-or-later). Schriften: Fredoka, Nunito, Noto Music (SIL OFL 1.1). Einzelheiten in [ASSET_LICENSES.md](ASSET_LICENSES.md).
