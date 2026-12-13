import { useState } from 'react';
import { useApp, useProfile } from '../app/state';
import { SONGS, type Song } from '../music/songs';
import { Back, SayButton, Seg } from '../ui/common';
import { Icon } from '../ui/Icon';
import { playSeq } from './sound';
import { audio } from '../audio/engine';
import { colorOf } from '../music/theory';

/** Liederbibliothek mit persönlichem Liederbuch. */
export default function SongsScreen() {
  const p = useProfile();
  const { update } = useApp();
  const [filter, setFilter] = useState<'alle' | 'buch'>('alle');
  const [playing, setPlaying] = useState<string | null>(null);
  const list = filter === 'buch' ? SONGS.filter((s) => p.songbook.includes(s.id)) : SONGS;

  const toggleBook = (id: string) =>
    update((pr) => ({ ...pr, songbook: pr.songbook.includes(id) ? pr.songbook.filter((x) => x !== id) : [...pr.songbook, id] }));

  const preview = async (s: Song) => {
    audio.stopOwner('preview');
    if (playing === s.id) return setPlaying(null);
    setPlaying(s.id);
    const first = s.notes.filter((_, i) => i < 14);
    const h = await playSeq('klavier', first.map((n) => ({ midi: n.midi, beats: n.beats })), s.bpm, undefined, 'preview');
    await h.done;
    setPlaying((x) => (x === s.id ? null : x));
  };

  return (
    <section className="screen learn songs">
      <div className="bar">
        <Back to="/schule" label="Musikschule" />
        <h1 className="title">Lieder</h1>
        <SayButton text="Hier sind alle Lieder. Mit dem Herz kommt ein Lied in dein Liederbuch. Tippe auf ein Lied zum Spielen." />
        <div className="grow" />
        <Seg<'alle' | 'buch'> label="Auswahl" value={filter} onChange={setFilter} options={[['alle', 'Alle Lieder'], ['buch', `Mein Liederbuch (${p.songbook.length})`]]} />
      </div>
      {list.length === 0 && <div className="panel">Dein Liederbuch ist noch leer. Tippe bei einem Lied auf das Herz, dann landet es hier.</div>}
      <ul className="songlist">
        {list.map((s) => {
          const pr = p.progress.songs[s.id];
          const fav = p.songbook.includes(s.id);
          return (
            <li key={s.id} className="songrow">
              <a className="songmain" href={`#/lieder/${s.id}`}>
                <span className="songdots" aria-hidden="true">
                  {s.notes.filter((n) => n.midi !== null).slice(0, 5).map((n, i) => <i key={i} style={{ background: colorOf(n.midi!) }} />)}
                </span>
                <span className="songtitle">
                  <b>{s.title}</b>
                  <small>{s.origin}</small>
                </span>
                <span className="songmeta">
                  <span className="diff" aria-label={`Schwierigkeit ${s.level} von 3`}>{[1, 2, 3].map((n) => <i key={n} className={n <= s.level ? 'on' : ''} />)}</span>
                  {pr ? <small>{pr.plays}× gespielt · {pr.best} %</small> : <small>neu</small>}
                </span>
              </a>
              <button className={`chip icon ${playing === s.id ? 'on' : ''}`} onClick={() => void preview(s)} aria-label={`${s.title} vorhören`}>
                <Icon name={playing === s.id ? 'stop' : 'speaker'} />
              </button>
              <button className={`chip icon fav ${fav ? 'on' : ''}`} onClick={() => toggleBook(s.id)} aria-pressed={fav} aria-label={fav ? 'Aus dem Liederbuch nehmen' : 'Ins Liederbuch'}>
                <Icon name="heart" fill={fav} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
