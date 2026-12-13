#!/usr/bin/env python3
"""Baut die Klangpakete aus .sample-cache/ nach public/samples/.

Arbeitsschritte je Datei (dokumentiert in ASSET_LICENSES.md):
  1. Dekodieren (ffmpeg) auf 44,1 kHz, Mono (Klavier: Stereo)
  2. Stille am Anfang entfernen (Schwelle −50 dB relativ zum Spitzenpegel, 4 ms Vorlauf)
  3. Kürzen auf Paket-Maximallänge mit weichem Ausklang (Fade-out)
  4. Tonhöhe messen (YIN-Verfahren), Oktave/Feinstimmung im Manifest vermerken
  5. Lautheit angleichen (RMS der ersten 400 ms; Dynamikstufen behalten ihr Verhältnis)
  6. MP3 kodieren (LAME, Mono 112 kbit/s, Stereo 160 kbit/s)
"""
import hashlib
import json
import math
import pathlib
import re
import subprocess
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from sample_sources import PACKS, SOURCES  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".sample-cache"
OUT = ROOT / "public" / "samples"
SR = 44100
PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def note_to_midi(n):
    m = re.fullmatch(r"([A-G])(#|s|b)?(-?\d)", n)
    if not m:
        return None
    pc = PC[m.group(1)] + (1 if m.group(2) in ("#", "s") else -1 if m.group(2) == "b" else 0)
    return (int(m.group(3)) + 1) * 12 + pc


def decode(path, channels):
    r = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", str(channels), "-ar", str(SR), "-"],
        capture_output=True, check=True,
    )
    a = np.frombuffer(r.stdout, dtype=np.float32).copy()
    return a.reshape(-1, channels)


def trim(a, maxlen):
    mono = np.abs(a).max(axis=1)
    peak = mono.max() or 1.0
    thr = peak * 10 ** (-50 / 20)
    idx = int(np.argmax(mono > thr))
    start = max(0, idx - int(0.004 * SR))
    a = a[start:]
    n = int(maxlen * SR)
    if len(a) > n:
        a = a[:n]
        fl = int(min(0.6, maxlen * 0.2) * SR)
        a[-fl:] *= np.linspace(1, 0, fl)[:, None] ** 2
    # Ende: echte Stille abschneiden (unter −70 dB)
    env = np.abs(a).max(axis=1)
    above = np.nonzero(env > peak * 10 ** (-70 / 20))[0]
    if len(above):
        a = a[: min(len(a), above[-1] + int(0.05 * SR))]
    fi = int(0.002 * SR)
    a[:fi] *= np.linspace(0, 1, fi)[:, None]
    fo = int(0.01 * SR)
    a[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return a


def yin_f0(x, fmin=35.0, fmax=2200.0):
    """Einfaches YIN; misst über ein 120-ms-Fenster nach dem Anschlag."""
    s = int(0.06 * SR)
    w = int(0.12 * SR)
    seg = x[s : s + 2 * w]
    if len(seg) < 2 * w:
        seg = x[: 2 * w]
        if len(seg) < 2 * w:
            return None
    tmin, tmax = int(SR / fmax), int(SR / fmin)
    d = np.array([np.sum((seg[:w] - seg[t : t + w]) ** 2) for t in range(tmax + 1)])
    cmnd = np.ones_like(d)
    cs = np.cumsum(d[1:])
    cmnd[1:] = d[1:] * np.arange(1, len(d)) / np.maximum(cs, 1e-12)
    cand = np.nonzero(cmnd[tmin:] < 0.15)[0]
    if len(cand):
        t = cand[0] + tmin
        while t + 1 < len(cmnd) and cmnd[t + 1] < cmnd[t]:
            t += 1
    else:
        t = int(np.argmin(cmnd[tmin:]) + tmin)
    if 1 <= t < len(cmnd) - 1:  # parabolische Interpolation
        a, b, c = cmnd[t - 1], cmnd[t], cmnd[t + 1]
        den = a - 2 * b + c
        t = t + (0.5 * (a - c) / den if den else 0)
    return SR / t


def rms(a, secs=0.4):
    seg = a[: int(secs * SR)]
    return float(np.sqrt(np.mean(seg**2)) + 1e-9)


def encode(a, out, stereo):
    br = "160k" if stereo else "112k"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", str(a.shape[1]), "-ar", str(SR), "-i", "-",
         "-c:a", "libmp3lame", "-b:a", br, str(out)],
        input=a.astype(np.float32).tobytes(), check=True,
    )


def main(only=None):
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {"version": 1, "sampleRate": SR, "packs": {}}
    warnings = []
    for pid, pack in PACKS.items():
        if only and pid not in only:
            continue
        ch = 2 if pack.get("stereo") else 1
        pdir = OUT / pid
        pdir.mkdir(exist_ok=True)
        for old in pdir.glob("*.mp3"):
            old.unlink()
        items = []
        for f in pack["files"]:
            a = trim(decode(CACHE / f["src"] / f["path"], ch), pack["maxlen"])
            item = dict(f)
            item["rms"] = rms(a)
            item["audio"] = a
            if pack["kind"] == "pitched":
                item["label"] = note_to_midi(f["note"])
                f0 = yin_f0(a.mean(axis=1))
                item["measured"] = 69 + 12 * math.log2(f0 / 440) if f0 else None
            items.append(item)

        # Oktavlage je Instrument per Mehrheitsentscheid (Quellen benennen Oktaven
        # unterschiedlich, z. B. C3 = eingestrichenes c); Feinstimmung je Datei.
        if pack["kind"] == "pitched":
            by_inst = {}
            for it in items:
                if it["measured"] is not None:
                    by_inst.setdefault(it.get("inst"), []).append(round((it["measured"] - it["label"]) / 12))
            for it in items:
                offs = by_inst.get(it.get("inst"), [0])
                octs = max(set(offs), key=offs.count)
                it["midi"] = it["label"] + 12 * octs
                dev = (it["measured"] - it["midi"]) * 100 if it["measured"] is not None else None
                if dev is None or abs(dev) > 35:
                    it["cents"] = 0.0
                    warnings.append(f"{pid}/{it['path']}: Messung unsicher ({dev if dev is None else round(dev)} Cent), Beschriftung verwendet")
                else:
                    it["cents"] = round(dev, 1)
                if octs:
                    note_off = f"Oktavlage {octs:+d}"
                    if note_off not in pack.setdefault("_notes", []):
                        pack["_notes"].append(note_off)

        # Lautheit angleichen: Gruppen = gleiche Note (Dynamikstufen behalten Verhältnis)
        groups = {}
        for it in items:
            key = (it.get("inst"), it.get("art"), it.get("midi", it["note"]))
            groups.setdefault(key, []).append(it)
        target = 0.12
        for g in groups.values():
            ref = max(it["rms"] for it in g)
            gain = target / ref
            for it in g:
                it["audio"] = it["audio"] * gain
        # gemeinsame Spitzenbegrenzung pro Paket (kein Clipping)
        peak = max(float(np.abs(it["audio"]).max()) for it in items)
        if peak > 0.89:
            for it in items:
                it["audio"] = it["audio"] * (0.89 / peak)

        files = []
        total = 0
        for it in items:
            stem = re.sub(r"[^A-Za-z0-9]+", "-", f"{it.get('inst', '')}-{it['note']}-{it.get('art', '')}-{it.get('vel', '')}").strip("-")
            out = pdir / f"{stem}.mp3"
            encode(it["audio"], out, ch == 2)
            size = out.stat().st_size
            total += size
            entry = {"file": f"{pid}/{out.name}", "bytes": size, "dur": round(len(it["audio"]) / SR, 3)}
            for k in ("midi", "cents", "vel", "art", "inst"):
                if k in it:
                    entry[k] = it[k]
            if pack["kind"] == "drum":
                entry["piece"] = it["note"]
            entry["src"] = it["src"]
            entry["orig"] = it["path"]
            files.append(entry)
        h = hashlib.sha256("".join(sorted(f["file"] + str(f["bytes"]) for f in files)).encode()).hexdigest()[:12]
        manifest["packs"][pid] = {
            "name": pack["name"], "kind": pack["kind"], "loop": bool(pack.get("loop")),
            "bytes": total, "hash": h,
            "sources": sorted({f["src"] for f in files}),
            "notes": pack.get("_notes", []),
            "files": files,
        }
        print(f"{pid:12s} {len(files):3d} Dateien {total/1e6:6.2f} MB")

    if only:
        old = json.loads((OUT / "manifest.json").read_text()) if (OUT / "manifest.json").exists() else {"packs": {}}
        old["packs"].update(manifest["packs"])
        manifest["packs"] = old["packs"]
    manifest["sources"] = {k: {kk: v[kk] for kk in ("title", "author", "license", "url")} for k, v in SOURCES.items()}
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    tot = sum(p["bytes"] for p in manifest["packs"].values())
    print(f"gesamt {tot/1e6:.2f} MB")
    for w in warnings:
        print("HINWEIS", w)


if __name__ == "__main__":
    main(set(sys.argv[1:]) or None)
