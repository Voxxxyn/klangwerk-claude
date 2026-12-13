#!/usr/bin/env python3
"""Lädt die in sample_sources.py ausgewählten Original-Samples in .sample-cache/.

Nur für Entwickler nötig, um die Klangpakete neu zu bauen; die fertigen Pakete
liegen versioniert unter public/samples/.
"""
import concurrent.futures as cf
import pathlib
import subprocess
import sys
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from sample_sources import PACKS, SOURCES  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".sample-cache"


def target(f):
    return CACHE / f["src"] / f["path"]


def fetch(f):
    out = target(f)
    if out.exists() and out.stat().st_size > 0:
        return f, "cached"
    out.parent.mkdir(parents=True, exist_ok=True)
    url = SOURCES[f["src"]]["base"] + urllib.parse.quote(f["path"])
    tmp = out.with_suffix(out.suffix + ".part")
    r = subprocess.run(["curl", "-sfL", "--retry", "3", "-o", str(tmp), url])
    if r.returncode != 0:
        tmp.unlink(missing_ok=True)
        return f, f"FEHLER {url}"
    tmp.rename(out)
    return f, "ok"


def main():
    files = [f for p in PACKS.values() for f in p["files"]]
    bad = 0
    with cf.ThreadPoolExecutor(8) as ex:
        for f, status in ex.map(fetch, files):
            if status.startswith("FEHLER"):
                bad += 1
                print(status)
    print(f"{len(files) - bad}/{len(files)} Dateien vorhanden")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
