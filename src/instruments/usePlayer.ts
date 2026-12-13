import { useCallback, useEffect, useRef, useState } from 'react';
import { startNote, type InstrumentId, type NoteOpts } from '../audio/instruments';
import type { Voice } from '../audio/engine';
import { audio } from '../audio/engine';
import { SONG_BY_ID, type Song } from '../music/songs';
import { useApp, withBadge } from '../app/state';
import { say } from '../app/speech';

/**
 * Spielt Noten eines Instruments mit Sustain-Pedal und sicherer Freigabe.
 * Jede Taste/Saite hat einen Schlüssel; derselbe Schlüssel ersetzt seine alte Stimme.
 */
export function usePlayer(inst: InstrumentId, owner: string, onPlay?: (m: number) => void) {
  const voices = useRef(new Map<string, Voice>());
  const sustained = useRef(new Set<Voice>());
  const [sustain, setSustainState] = useState(false);
  const sus = useRef(false);
  const [lit, setLit] = useState<number[]>([]);

  const down = useCallback((key: string | number, midi: number, opts: NoteOpts = {}) => {
    const k = String(key);
    const old = voices.current.get(k);
    if (old) {
      if (sus.current) sustained.current.add(old);
      else old.release();
    }
    const v = startNote(inst, midi, { owner, ...opts });
    if (v) voices.current.set(k, v);
    setLit((l) => (l.includes(midi) ? l : [...l, midi]));
    onPlay?.(midi);
    return v;
  }, [inst, owner, onPlay]);

  const up = useCallback((key: string | number, midi?: number) => {
    const k = String(key);
    const v = voices.current.get(k);
    voices.current.delete(k);
    if (v) {
      if (sus.current) sustained.current.add(v);
      else v.release();
    }
    if (midi !== undefined) setLit((l) => l.filter((x) => x !== midi));
  }, []);

  const setSustain = useCallback((on: boolean) => {
    sus.current = on;
    setSustainState(on);
    if (!on) {
      for (const v of sustained.current) v.release();
      sustained.current.clear();
    }
  }, []);

  const releaseAll = useCallback(() => {
    for (const v of voices.current.values()) v.release();
    voices.current.clear();
    for (const v of sustained.current) v.release();
    sustained.current.clear();
    setLit([]);
  }, []);

  useEffect(() => () => {
    for (const v of voices.current.values()) v.release();
    for (const v of sustained.current) v.release();
  }, []);

  return { down, up, sustain, setSustain, releaseAll, lit, voices };
}

/**
 * Geführtes Lied: zeigt die nächste Note an, wartet auf den richtigen Ton,
 * kann vorspielen. Kein Zeitdruck, Fehler werden freundlich übergangen.
 */
export function useSongGuide(onDone?: (song: Song) => void) {
  const [songId, setSongId] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [demo, setDemo] = useState<number | null>(null);
  const [wrong, setWrong] = useState(0);
  const { update, toast } = useApp();
  const song = songId ? SONG_BY_ID[songId] : null;
  const playable = song ? song.notes.filter((n) => n.midi !== null) : [];
  const target = playable[idx]?.midi ?? null;
  const timers = useRef<number[]>([]);

  const finish = useCallback((s: Song) => {
    update((p) => {
      const prev = p.progress.songs[s.id] ?? { plays: 0, best: 0 };
      const songs = { ...p.progress.songs, [s.id]: { ...prev, plays: prev.plays + 1, best: 100 } };
      let n = { ...p, progress: { ...p.progress, songs } };
      n = withBadge(n, 'lied-1');
      if (Object.keys(songs).length >= 5) n = withBadge(n, 'lieder-5');
      return n;
    });
    toast(`Geschafft: „${s.title}“!`);
    say(`Super! Du hast ${s.title} gespielt.`);
    onDone?.(s);
  }, [update, toast, onDone]);

  /** Prüft einen gespielten Ton (Tonhöhenklasse genügt im Entdecker-Modus über `loose`). */
  const hit = useCallback((midi: number, loose = false) => {
    if (!song || target === null) return;
    const ok = loose ? midi % 12 === target % 12 : midi === target;
    if (ok) {
      setWrong(0);
      if (idx + 1 >= playable.length) {
        finish(song);
        setIdx(0);
        setSongId(null);
      } else setIdx(idx + 1);
    } else setWrong((w) => w + 1);
  }, [song, target, idx, playable.length, finish]);

  const stopDemo = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    audio.stopOwner('demo');
    setDemo(null);
  }, []);

  /** Vorspielen über ein Instrument; ruft `light` für die Anzeige auf. */
  const playDemo = useCallback((inst: InstrumentId, transpose = 0, tempo = 1) => {
    if (!song) return;
    stopDemo();
    const spb = 60 / song.bpm / tempo;
    const t0 = audio.now + 0.1;
    for (const n of song.notes) {
      if (n.midi === null) continue;
      const m = n.midi + transpose;
      startNote(inst, m, { when: t0 + n.start * spb, dur: n.beats * spb * 0.92, vel: 0.7, owner: 'demo' });
      timers.current.push(window.setTimeout(() => setDemo(m), (n.start * spb + 0.1) * 1000));
    }
    timers.current.push(window.setTimeout(() => setDemo(null), (song.totalBeats * spb + 0.3) * 1000));
  }, [song, stopDemo]);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    audio.releaseOwner('demo');
  }, []);

  const start = (id: string | null) => {
    stopDemo();
    setSongId(id);
    setIdx(0);
    setWrong(0);
    if (id) say(`${SONG_BY_ID[id].title}. Spiele immer den Ton, der hüpft.`);
  };

  return { song, songId, start, idx, target, hit, playable, playDemo, stopDemo, demo, wrong };
}
