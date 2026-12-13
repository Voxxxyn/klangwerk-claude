# Asset-Lizenzen

Klangwerk verwendet ausschließlich frei lizenzierte Aufnahmen und Schriften. Alle Grafiken (Inseln, Instrumente, Piktogramme, Hintergründe der Klanggeschichten, Icons) sind für dieses Projekt selbst als SVG gezeichnet und stehen unter derselben Lizenz wie der Quellcode.

## Klangquellen

| Quelle | Autor/Rechteinhaber | Lizenz | Verwendet für |
|---|---|---|---|
| [Salamander Grand Piano V3](https://github.com/Tonejs/audio/tree/master/salamander) (Yamaha C5) | Alexander Holm | CC BY 3.0 | Klavier |
| [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) | Nicholas Brosowsky (Bearbeitung); Originale: University of Iowa Electronic Music Studios, Karoryfer Samples, Freesound-Nutzer „quartertone“ | CC BY 3.0 | Akustikgitarre, E-Bass, Ukulele (siehe unten), Altsaxophon |
| [VSCO-2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios / Samuel Gossner und Mitwirkende | CC0 1.0 | Geige (arco, pizzicato), Konzertharfe, Trompete (gehalten, staccato), Querflöte, Xylophon, Orchesterpaket (Cello, Klarinette, Horn, Fagott, Pauke) |
| [Hydrogen GMRockKit](https://github.com/hydrogen-music/hydrogen/tree/master/data/drumkits/GMRockKit) (Pearl DX) | Glen MacArthur / Sebastian Moors | GPL-3.0-or-later | Schlagzeug, Klatschen |

**Synthesizer:** Der Synthesizer ist bewusst als Klangsynthese (Web Audio: Oszillatoren, Filter, Hüllkurven) umgesetzt – er ist ein elektronisches Instrument. Auch der Metronom-Klick und einige Effektklänge der Klanggeschichten (Wind, Donnergrollen) sind synthetisch. Alle anderen Instrumente erklingen aus echten Aufnahmen.

### Hinweise zu einzelnen Lizenzen

- **CC BY 3.0** verlangt Namensnennung. Sie erfolgt in dieser Datei, im README und in der App selbst (Elternbereich → „Info & Lizenzen“, ausgelesen aus `public/samples/manifest.json`).
- **GPL-3.0-or-later (Schlagzeug):** Die bearbeiteten Schlagzeug-Samples bleiben unter der GPL. Klangwerk ist als Open-Source-Projekt veröffentlicht; die Quell-Aufnahmen und das Bearbeitungsskript (`scripts/build_samples.py`) liegen offen. Wer Klangwerk weitergibt, gibt die Samples unter GPL-Bedingungen weiter. Ob die GPL den restlichen Quellcode berührt, ist für reine Audiodaten juristisch umstritten. Die Samples werden als getrennte Datendateien geladen und nicht in den Programmcode eingebunden. Sollte das Projekt später unter einer restriktiveren Lizenz verbreitet werden, ist das Schlagzeugpaket gegen eine CC0-Quelle auszutauschen. Das ist ohne Codeänderung möglich: Es genügt, `sample_sources.py` anzupassen und die Pakete neu zu bauen.
- **CC0:** keine Pflichten, Nennung erfolgt dennoch aus Fairness.

### Kompromiss Ukulele

Es wurde keine frei lizenzierte, mehrfach gesampelte Ukulele in ausreichender Qualität gefunden. Das Ukulelenpaket verwendet deshalb **echte Nylonsaiten-Gitarrenaufnahmen im Register der Ukulele** (Fis₃ bis A₅), kurz ausklingend geschnitten. Die Ukulele ist damit im Klang verwandt, aber nicht identisch mit einer echten Ukulele. Sie spielt mit den echten Ukulele-Griffen (Stimmung g′ c′ e′ a′, re-entrant). Das Paket ist in der App ehrlich als „Ukulele (Nylonsaiten)“ bezeichnet. Ein Austausch gegen echte Ukulele-Aufnahmen ist eine reine Datenänderung.

## Bearbeitung der Aufnahmen

Die Originale werden mit `npm run samples:fetch` geladen (Zwischenspeicher `.sample-cache/`, nicht im Repository) und mit `npm run samples:build` zu Klangpaketen verarbeitet:

1. Dekodieren (ffmpeg) auf 44,1 kHz, Mono (Klavier: Stereo)
2. Stille am Anfang entfernen (Schwelle −50 dB relativ zum Spitzenpegel, 4 ms Vorlauf)
3. Kürzen auf die Paket-Maximallänge mit weichem Ausklang
4. Tonhöhe messen (YIN-Verfahren) und Oktave/Feinstimmung im Manifest vermerken; bei Trompete, Querflöte, Xylophon und Orchester wurde die Oktavlage der Dateinamen korrigiert („Oktavlage +1“)
5. Lautheit angleichen (RMS der ersten 400 ms; Dynamikstufen behalten ihr Verhältnis)
6. MP3 kodieren (LAME, Mono 112 kbit/s, Stereo 160 kbit/s)

Ergebnis: 12 Pakete, zusammen rund 12,7 MB, in `public/samples/`. Jede Datei trägt einen Inhalts-Hash im Manifest, sodass Offline-Pakete bei Änderungen gezielt erneuert werden.

## Schriften

| Schrift | Lizenz | Einbindung |
|---|---|---|
| Fredoka | SIL Open Font License 1.1 | `@fontsource/fredoka`, nur lateinische Teilmenge, lokal ausgeliefert |
| Nunito | SIL Open Font License 1.1 | `@fontsource/nunito`, nur lateinische Teilmenge, lokal ausgeliefert |
| Noto Music | SIL Open Font License 1.1 | `@fontsource/noto-music` (Notensymbole) |

Es werden keine Schriften oder sonstigen Ressourcen von fremden Servern (z. B. Google Fonts, CDNs) nachgeladen.

## Sprachausgabe (Vorlesen)

Das Vorlesen nutzt die **Sprachsynthese des Geräts** (Web Speech API, auf dem iPad die Siri-/System-Stimmen). Es werden keine Sprachaufnahmen mitgeliefert und keine Texte an Server übertragen. Die Qualität hängt von den auf dem Gerät installierten deutschen Stimmen ab (Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen).

## Lieder

Alle Lieder sind gemeinfreie Volkslieder bzw. Werke, deren Komponisten seit mehr als 70 Jahren verstorben sind (Beethoven, Brahms, Pachelbel, Pierpont u. a.). Die Bearbeitungen (Vereinfachung, Akkordbegleitung, Tonart) sind für Klangwerk erstellt. Liedtexte werden nur bei gemeinfreien Texten angezeigt.
