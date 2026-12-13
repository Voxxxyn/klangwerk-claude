import { useApp, useProfile, BADGES } from '../app/state';
import { ALL_PLAYABLE, INSTRUMENT_NAMES } from '../app/catalog';
import { SONG_BY_ID } from '../music/songs';
import { LESSONS } from '../learn/lessons';
import { GAMES } from '../learn/games/games';
import { Avatar, InstrumentArt } from '../ui/Art';
import { Back, SayButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { LEVELS } from './ProfileScreen';

/** Instrumentenpass: Stempel, Abzeichen, Liederbuch, Lieblingsinstrumente, Fortschritt. */
export default function PassScreen() {
  const p = useProfile();
  const { update } = useApp();
  const lessonsDone = LESSONS.filter((l) => p.progress.lessons[l.id]?.done).length;
  const gamesPlayed = GAMES.filter((g) => p.progress.games[g.id]?.plays).length;
  const stars = GAMES.reduce((s, g) => s + (p.progress.games[g.id]?.stars ?? 0), 0);
  const songsPlayed = Object.keys(p.progress.songs).length;
  const toggleFav = (id: string) =>
    update((pr) => ({ ...pr, favorites: pr.favorites.includes(id) ? pr.favorites.filter((x) => x !== id) : [...pr.favorites, id] }));
  const level = LEVELS.find((l) => l.id === p.level)!;

  return (
    <section className="screen pass">
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">Instrumentenpass</h1>
        <SayButton text={`Das ist dein Instrumentenpass, ${p.name}. Für jedes Instrument, das du spielst, bekommst du einen Stempel. Du hast schon ${p.stamps.length} von zwölf Stempeln.`} />
      </div>
      <div className="passbook">
        <div className="passpage idpage">
          <div className="passid">
            <span className="passava"><Avatar id={p.avatar} /></span>
            <div>
              <small>Name</small><b>{p.name}</b>
              <small>Stufe</small><b>{level.name}</b>
              <small>An Bord seit</small><b>{new Date(p.created).toLocaleDateString('de-DE')}</b>
            </div>
          </div>
          <dl className="passstats">
            <div><dt>Stempel</dt><dd>{p.stamps.length}/12</dd></div>
            <div><dt>Musikstunden</dt><dd>{lessonsDone}/{LESSONS.length}</dd></div>
            <div><dt>Spiele</dt><dd>{gamesPlayed}/{GAMES.length}</dd></div>
            <div><dt>Sterne</dt><dd>{stars}</dd></div>
            <div><dt>Lieder</dt><dd>{songsPlayed}</dd></div>
            <div><dt>Abzeichen</dt><dd>{p.badges.length}/{Object.keys(BADGES).length}</dd></div>
          </dl>
          <h2>Abzeichen</h2>
          <ul className="badges">
            {Object.entries(BADGES).map(([id, b]) => {
              const has = p.badges.includes(id);
              return (
                <li key={id} className={`badge ${has ? 'has' : ''}`} title={b.desc}>
                  <span className="medal">{has ? <Icon name="star" fill /> : <Icon name="lock" />}</span>
                  <b>{b.name}</b>
                  <small>{b.desc}</small>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="passpage stamppage">
          <h2>Stempel</h2>
          <div className="stamps">
            {ALL_PLAYABLE.map((id, i) => {
              const has = p.stamps.includes(id);
              const fav = p.favorites.includes(id);
              return (
                <div key={id} className={`stamp ${has ? 'has' : ''}`} style={{ ['--rot' as string]: `${((i * 37) % 13) - 6}deg` }}>
                  <a href={`#/spielen/${id}`} className="stampin" aria-label={`${INSTRUMENT_NAMES[id]}${has ? ' – gestempelt' : ''}`}>
                    <InstrumentArt id={id} real={has} />
                    <span>{INSTRUMENT_NAMES[id]}</span>
                    {has && <i className="ink">{(p.progress.played[id] ?? 0) > 50 ? '★' : '✓'}</i>}
                  </a>
                  <button className={`favbtn ${fav ? 'on' : ''}`} aria-pressed={fav} onClick={() => toggleFav(id)} aria-label={fav ? 'Kein Lieblingsinstrument mehr' : 'Als Lieblingsinstrument merken'}>
                    <Icon name="heart" fill={fav} />
                  </button>
                </div>
              );
            })}
          </div>
          <h2>Mein Liederbuch</h2>
          {p.songbook.length === 0 ? <p className="muted">Noch leer – in der Liederbibliothek kannst du Lieder mit dem Herz sammeln.</p> : (
            <ul className="bookl">
              {p.songbook.filter((id) => SONG_BY_ID[id]).map((id) => (
                <li key={id}><a className="chip" href={`#/lieder/${id}`}><Icon name="note" />{SONG_BY_ID[id].title}{p.progress.songs[id] ? ` · ${p.progress.songs[id].best} %` : ''}</a></li>
              ))}
            </ul>
          )}
          {p.favorites.length > 0 && (
            <>
              <h2>Lieblingsinstrumente</h2>
              <div className="favrow">{p.favorites.map((id) => <a key={id} href={`#/spielen/${id}`} className="favinst"><InstrumentArt id={id} /><span>{INSTRUMENT_NAMES[id]}</span></a>)}</div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
