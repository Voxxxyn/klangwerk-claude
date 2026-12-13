# Klangwerk – Phase 1: Designvarianten

Drei interaktive Designprototypen und eine gemeinsame Auswahlseite. Dies ist **nicht** die App, sondern die Entscheidungsgrundlage für die Designfreigabe.

| Datei | Inhalt |
|---|---|
| `index.html` | Auswahlseite: Vorschaubilder (Tag/Nacht), Vergleich, Empfehlung |
| `a-klanginseln.html` | Variante A: illustriertes Archipel, Navigation über Inseln |
| `b-klanghaus.html` | Variante B: geometrisches Haus im Querschnitt, Aufzug als Navigation |
| `c-klangmuseum.html` | Variante C: Museum der Klänge, Säle mit Spotlicht, Audioguide |
| `common/kw.js` | Gemeinsamer Kern: Audio-Skizze, Multi-Touch, Taktgeber, Routing, Lernstufen |
| `common/kw-icons.js` | Selbst gezeichnete Instrumenten- und Avatarformen |
| `common/kw.css` | Technische Basis (kein Look) |
| `previews/` | Vorschaubilder für die Auswahlseite |

## Alle Prototypen zeigen

1. Weltkarte bzw. Startseite
2. Auswahl einer Instrumentenfamilie
3. Klavier: Multi-Touch, Glissando, Oktavwechsel, Pedal, Notensystem, geführtes Lied „Alle meine Entchen“
4. Schlagzeug: 8 Elemente, gleichzeitiges Spielen, Randschlag (Snare) bzw. Glocke (Ride), offene Hi-Hat, Begleitbeat
5. Instrumentenkunde: A Gitarre, B Trompete (spielbare Ventile + Naturtöne), C Geige (Bogen streichen per Wischen)
6. Musikschule: Lernpfad mit 10 Stationen + je ein anderes Lernspiel (Hoch/Tief, Rhythmus-Echo, Instrument erkennen)
7. Studio: 3 Spuren, Sequencer, Mute/Solo/Lautstärke, Tempo, Live-Aufnahme ins Raster
8. Kinderprofile inkl. Anlegen eines neuen Profils
9. Tag- und Nachtmodus (folgt anfangs der Systemeinstellung, wird gespeichert)

Die Lernstufe (Entdecker / Musiker / Komponist) wirkt in allen Varianten auf Tastaturumfang, Beschriftung und Lernspiel.

## Lokal öffnen

Die Dateien müssen über einen Webserver geladen werden (nicht per `file://`), weil die Varianten gemeinsame Skripte nachladen:

```bash
cd design/phase1 && python3 -m http.server 8000
```

Dann `http://localhost:8000/` öffnen. Für das iPad im selben WLAN: `http://<IP-des-Rechners>:8000/`.

## Veröffentlichung über GitHub Pages (für die Vorschau)

1. Den Ordner `design/phase1` auf `main` pushen.
2. Im Repository: **Settings → Pages → Build and deployment → Source: „Deploy from a branch“**, Branch `main`, Ordner `/ (root)`.
3. Nach ca. 1 Minute ist die Auswahlseite erreichbar unter
   `https://<github-benutzer>.github.io/klangwerk-claude/design/phase1/`

In Phase 2 wird Pages auf ein GitHub-Actions-Deployment des Produktionsbuilds umgestellt; die Prototypen bleiben dann unter einem Unterpfad erhalten.

## Bewusste Grenzen der Prototypen

- **Klänge sind Synthese-Skizzen** (additives Klavier, Karplus-Strong-Saiten, einfache Bläser-/Schlagzeugsynthese). Sie dienen nur der Beurteilung von Bedienung und Timing. Die produktive Audio-Engine nutzt Multisamples (siehe unten).
- **Schriften** werden in den Prototypen von Google Fonts geladen (alle SIL Open Font License). In der App werden sie lokal eingebunden.
- **Vorlesen** nutzt die Sprachausgabe des Systems; der Untertitel erscheint immer als Fallback. Offline-Verhalten wird in Phase 2 geprüft.
- Nur Klavier, Schlagzeug, je eine Wissensseite, ein Lernspiel und das Studio sind ausgebaut. Die übrigen Instrumente spielen eine Klangprobe. Orchester und Klanggeschichten sind sichtbar als „Phase 2“ markiert.
- Getestet mit Chromium (Playwright) auf Desktop- und iPad-Viewport mit simulierten Touch-Ereignissen. **Kein Test auf einem echten iPad und kein WebKit-Test** – das steht noch aus.

## Klangqualität in Phase 2 – Kandidaten (Lizenzen werden vor Verwendung einzeln geprüft)

| Quelle | Instrumente | Lizenz laut Anbieter |
|---|---|---|
| Salamander Grand Piano (Alexander Holm) | Klavier | CC BY 3.0 |
| VSCO 2 Community Edition (Versilian Studios) | Streicher, Bläser, Schlagwerk, Harfe u. a. | CC0 |
| University of Iowa Musical Instrument Samples | Orchesterinstrumente einzeln | frei nutzbar |
| Freesound.org, nur CC0-Einträge | Lücken (z. B. Ukulele, E-Bass) | CC0 |

Fehlen für ein Instrument geeignete Aufnahmen, lege ich vor der Umsetzung einen konkreten Lösungsvorschlag vor, statt auf Synthese auszuweichen.

## Lizenzen der Phase-1-Assets

Alle Grafiken (Inseln, Haus, Museum, Instrumente, Avatare) sind in diesem Projekt selbst als SVG/CSS erstellt. Es werden keine fremden Bild- oder Audiodateien verwendet.
