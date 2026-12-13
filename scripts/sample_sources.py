"""Klangwerk – Auswahl der Original-Samples.

Jede Quelle ist auf einen festen Commit gepinnt, damit der Build reproduzierbar
ist. Lizenzangaben werden 1:1 in ASSET_LICENSES.md und in das Manifest
übernommen.
"""

SOURCES = {
    "vsco": {
        "base": "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/",
        "title": "Versilian Studios Chamber Orchestra 2 – Community Edition",
        "author": "Versilian Studios / Samuel Gossner und Mitwirkende",
        "license": "CC0 1.0 (Public Domain Dedication)",
        "url": "https://github.com/sgossner/VSCO-2-CE",
    },
    "tonejs": {
        "base": "https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/622c2f1c32c8cfce4158ddc3eb26e518ddef37e5/samples/",
        "title": "tonejs-instruments (bearbeitete Samples)",
        "author": "Nicholas Brosowsky (Bearbeitung); Originale: University of Iowa EMS, Karoryfer Samples, Freesound-Nutzer quartertone",
        "license": "CC BY 3.0",
        "url": "https://github.com/nbrosowsky/tonejs-instruments",
    },
    "salamander": {
        "base": "https://raw.githubusercontent.com/Tonejs/audio/efd8296360f9526e379bfbe5c1698ff54d6a1d34/salamander/",
        "title": "Salamander Grand Piano V3 (Yamaha C5)",
        "author": "Alexander Holm",
        "license": "CC BY 3.0",
        "url": "https://github.com/Tonejs/audio/tree/master/salamander",
    },
    "hydrogen": {
        "base": "https://raw.githubusercontent.com/hydrogen-music/hydrogen/3c7f44560c6157280afddf630fe74757c9616890/data/drumkits/GMRockKit/",
        "title": "GMRockKit (Pearl DX, Hydrogen-Drumkit)",
        "author": "Glen MacArthur / Sebastian Moors",
        "license": "GPL-3.0-or-later",
        "url": "https://github.com/hydrogen-music/hydrogen/tree/master/data/drumkits/GMRockKit",
    },
}


def tj(inst, notes):
    return [dict(src="tonejs", path=f"{inst}/{n}.mp3", note=n) for n in notes.split()]


def vs(folder, pattern, notes, **extra):
    """pattern enthält {n} als Notenplatzhalter (VSCO-Schreibweise, z. B. A#3)."""
    return [dict(src="vsco", path=f"{folder}/{pattern.format(n=n)}", note=n, **extra) for n in notes.split()]


# --- Pakete --------------------------------------------------------------
# kind: "pitched" (Tonhöhe wird geprüft) oder "drum" (keine Tonhöhe)
# stereo: Stereo-Encoding (nur Klavier), sonst Mono
# maxlen: maximale Länge in Sekunden (danach Fade-out)

PIANO_NOTES = "A1 C2 Ds2 Fs2 A2 C3 Ds3 Fs3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 C6 Ds6 Fs6 A6 C7"

PACKS = {
    "klavier": dict(
        name="Klavier (Konzertflügel)", kind="pitched", stereo=True, maxlen=7.0,
        files=[dict(src="salamander", path=f"{n}.mp3", note=n) for n in PIANO_NOTES.split()],
    ),
    "gitarre": dict(
        name="Akustikgitarre", kind="pitched", maxlen=5.0,
        files=tj("guitar-acoustic", "E2 G2 As2 Cs3 E3 G3 As3 Cs4 E4 G4 As4 Cs5 D5"),
    ),
    "ebass": dict(
        name="E-Bass", kind="pitched", maxlen=4.0,
        files=tj("bass-electric", "E1 G1 As1 Cs2 E2 G2 As2 Cs3 E3 G3 As3 Cs4"),
    ),
    "ukulele": dict(
        # Kompromiss: echte Nylonsaiten-Aufnahmen im Ukulelen-Register (siehe ASSET_LICENSES.md)
        name="Ukulele (Nylonsaiten)", kind="pitched", maxlen=3.5,
        files=tj("guitar-nylon", "Fs3 A3 Cs4 Ds4 Fs4 Gs4 A4 Cs5 E5 Fs5 A5"),
    ),
    "saxophon": dict(
        name="Altsaxophon", kind="pitched", maxlen=4.0, loop=True,
        files=tj("saxophone", "Cs3 E3 G3 As3 Cs4 E4 G4 As4 Cs5 E5 G5"),
    ),
    "geige": dict(
        name="Geige", kind="pitched", maxlen=4.0, loop=True,
        files=(
            vs("Strings/Solo Violin/Arco Vib", "LLVln_ArcoVib_{n}_p.wav", "G3 C4 E4 G4 C5 E5 G5 C6 E6 G6 C7", art="arco", vel="p")
            + vs("Strings/Solo Violin/Arco Vib", "LLVln_ArcoVib_{n}_f.wav", "G3 C4 E4 G4 C5 E5 G5 C6 E6 G6 C7", art="arco", vel="f")
            + vs("Strings/Solo Violin/Pizz", "LLVln_Pizz_{n}_f_RR1.wav", "G3 C4 E4 A4 C5 E5 A5 E6", art="pizz", vel="f")
        ),
    ),
    "harfe": dict(
        name="Konzertharfe", kind="pitched", maxlen=5.0,
        files=vs("Strings/Harp", "KSHarp_{n}_mf.wav", "B1 D2 F2 A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 F6 A6"),
    ),
    "trompete": dict(
        name="Trompete", kind="pitched", maxlen=4.0, loop=True,
        files=(
            vs("Brass/Trumpet/sus", "Sum_SHTrumpet_sus_{n}_v1_rr1.wav", "F2 A2 C3 D#3 G3 A#3 D4 F4 A4 C5", art="sus", vel="p")
            + vs("Brass/Trumpet/sus", "Sum_SHTrumpet_sus_{n}_v3_rr1.wav", "F2 A2 C3 D#3 G3 A#3 D4 F4 A4 C5", art="sus", vel="f")
            + vs("Brass/Trumpet/stac", "Sum_SHTrumpet_stac_{n}_v2_rr1.wav", "F2 A2 C3 D#3 G3 A#3 D4 F4 A4 C5", art="stac", vel="mf")
        ),
    ),
    "floete": dict(
        name="Querflöte", kind="pitched", maxlen=4.0, loop=True,
        files=vs("Woodwinds/Flute/susvib", "LDFlute_susvib_{n}_v1_1.wav", "C3 E3 A3 C4 E4 A4 C5 E5 A5 C6"),
    ),
    "xylophon": dict(
        name="Xylophon", kind="pitched", maxlen=2.5,
        files=vs("Percussion/Xylo", "Xylo_Medium_{n}_ff_01_far.wav", "G3 C4 G4 C5 G5 C6 G6 C7"),
    ),
    "schlagzeug": dict(
        name="Schlagzeug (Pearl DX)", kind="drum", maxlen=4.0,
        files=[
            dict(src="hydrogen", path=f"{p}-{v}.wav", note=p, vel=v.lower())
            for p in "Kick Snare SnareRimshot SideStick HatClosed HatPedal HatOpen Tom1 Tom2 TomFloor Crash Ride Bell Splash Cowbell".split()
            for v in ("Soft", "Med", "Hardest")
        ] + [dict(src="hydrogen", path="HandClap.wav", note="HandClap", vel="med")],
    ),
    "orchester": dict(
        name="Orchester (Cello, Klarinette, Horn, Fagott, Pauke)", kind="pitched", maxlen=4.0, loop=True,
        files=(
            vs("Strings/Cello Section/susvib", "susvib_{n}_v3_1.wav", "C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3 D4 F4", inst="cello")
            + vs("Woodwinds/Clarinet/susLong", "DCClar_susLong_{n}_v2_rr1_sum.wav", "D2 F2 A#2 D3 A#3 D4 A#4 D5 F#5", inst="klarinette")
            + vs("Brass/F Horn/sus", "MOHorn_sus_{n}_v2_1.wav", "C1 D#1 G1 A#1 D2 F2 A2 C3", inst="horn")
        ),
    ),
}
