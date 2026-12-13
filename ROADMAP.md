# Roadmap

## Als Nächstes (vor dem Alltagseinsatz)

1. **Freigabe und Veröffentlichung:** Merge nach `main`, GitHub Pages aktivieren (Settings → Pages → Source: GitHub Actions). Danach baut und veröffentlicht die CI automatisch.
2. **Test auf echten iPads** nach der Prüfliste in [TESTING.md](TESTING.md), insbesondere Audio-Entsperrung, Stummschalter, Latenz, Unterbrechungen, Speicher auf älteren Geräten.
3. **Hörtest** aller Instrumente auf iPad-Lautsprechern und Kopfhörern. Lautstärkeverhältnisse und Hallanteile gegebenenfalls in `src/audio/instruments.ts` nachjustieren.
4. **„Summ, summ, summ“**: Mittelteil mit einer gedruckten Liedvorlage abgleichen.
5. **Beobachtung mit den Kindern:** Wo bleiben sie hängen? Was wollen sie wiederholen? Daraus Prioritäten ableiten.

## Danach (Ideen, nach Rückmeldung zu priorisieren)

- Echte Ukulele-Aufnahmen, sobald eine frei lizenzierte Quelle verfügbar ist (reiner Datenaustausch über `scripts/sample_sources.py`)
- Eingesprochene Kinder-Erzählstimme für die Klanggeschichten als Alternative zur Systemstimme (rechtlich sauber nur mit eigener Aufnahme)
- Weitere Lieder (Wunschlieder der Kinder, sofern gemeinfrei)
- Weitere Klanggeschichten und eine Möglichkeit, eigene Geschichten aus Studio-Projekten zu bauen
- Mikrofon-Spiele (Singen und Tonhöhe erkennen), lokal ohne Übertragung
- MIDI-Tastatur über Web MIDI (auf iPadOS derzeit nicht verfügbar; erst bei Browser-Unterstützung)
- Notenausgabe eigener Studio-Stücke als Druckblatt
- Schlagzeugpaket aus CC0-Quelle, falls das Projekt einmal unter einer anderen Lizenz verbreitet werden soll

## Bewusst nicht geplant

Konten, Cloud-Synchronisation, Werbung, In-App-Käufe, Bestenlisten, Tagesaufgaben, Tracking. Diese Grundsätze sind Teil der Produktidee.
