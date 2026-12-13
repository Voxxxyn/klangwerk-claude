import { useState } from 'react';
import { useApp } from './state';
import { Avatar, InstrumentArt } from '../ui/Art';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/common';
import { FAMILIES, type FamilyId } from './catalog';
import { INSTRUMENTS } from '../audio/instruments';
import { LEVELS } from '../world/ProfileScreen';
import { navigate } from './router';

const LEVEL_ICON: Record<string, string> = {
  entdecker: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
  musiker: 'M9 18a3 3 0 1 1-2-2.8V4l10 2v3l-8-1.6V18z',
  komponist: 'M8 17a3 3 0 1 1-2-2.8V5l12-2v11a3 3 0 1 1-2-2.8V6.3l-8 1.4z',
};

export function Hud() {
  const { profile, setLevel, mode, setApp } = useApp();
  if (!profile) return null;
  return (
    <header className="hud">
      <a className="who" href="#/profil" aria-label={`Profil ${profile.name} – wechseln`}>
        <Avatar id={profile.avatar} />
        <b>{profile.name}</b>
      </a>
      <a className="mark" href="#/">Klangwerk</a>
      <div className="lvl" role="group" aria-label="Lernstufe">
        {LEVELS.map((l) => (
          <button key={l.id} aria-pressed={profile.level === l.id} onClick={() => setLevel(l.id)} aria-label={`${l.name} (${l.age})`} title={`${l.name} (${l.age})`}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={LEVEL_ICON[l.id]} fill="currentColor" /></svg>
            <span className="lname">{l.name}</span>
          </button>
        ))}
      </div>
      <button className="round" onClick={() => setApp({ theme: mode === 'night' ? 'day' : 'night' })} aria-label={mode === 'night' ? 'Tag einschalten' : 'Nacht einschalten'}>
        <Icon name={mode === 'night' ? 'moon' : 'sun'} />
      </button>
    </header>
  );
}

export function Dock({ path }: { path: string[] }) {
  const [quick, setQuick] = useState(false);
  const { profile } = useApp();
  if (!profile) return null;
  const top = path[0] ?? '';
  const cur = (k: string) => (k === top ? 'page' : undefined);
  return (
    <>
      <nav className="dock" aria-label="Hauptnavigation">
        <a href="#/" aria-current={top === '' ? 'page' : undefined}><Icon name="map" />Karte</a>
        <button onClick={() => setQuick(true)} aria-haspopup="dialog"><Icon name="scope" />Fernrohr</button>
        <a href="#/schule" aria-current={cur('schule')}><Icon name="star" />Schule</a>
        <a href="#/lieder" aria-current={cur('lieder')}><Icon name="note" />Lieder</a>
        <a href="#/studio" aria-current={cur('studio')}><Icon name="wheel" />Studio</a>
        <a href="#/pass" aria-current={cur('pass')}><Icon name="pass" />Pass</a>
      </nav>
      {quick && (
        <Sheet title="Fernrohr – alles auf einen Blick" onClose={() => setQuick(false)}>
          {(Object.keys(FAMILIES) as FamilyId[]).map((f) => (
            <div key={f}>
              <div className="qhead">{FAMILIES[f].world}</div>
              <div className="qgrid">
                {FAMILIES[f].instruments.map((i) => (
                  <a key={i} href={`#/spielen/${i}`} onClick={() => setQuick(false)}>
                    <InstrumentArt id={i} />
                    {INSTRUMENTS[i].name}
                  </a>
                ))}
              </div>
            </div>
          ))}
          <div className="qhead">Weitere Orte</div>
          <div className="qgrid">
            {[
              ['/schule', 'star', 'Musikschule'], ['/theorie', 'info', 'Musiktheorie'], ['/lieder', 'note', 'Liederbibliothek'], ['/studio', 'wheel', 'Musikstudio'],
              ['/orchester', 'baton', 'Orchester'], ['/duett', 'people', 'Duett'], ['/geschichten', 'cave', 'Klanggeschichten'], ['/pass', 'pass', 'Pass & Liederbuch'],
              ['/wissen', 'book', 'Logbuch'], ['/eltern', 'lock', 'Elternbereich'],
            ].map(([to, ic, label]) => (
              <a key={to} href={`#${to}`} onClick={() => setQuick(false)}><Icon name={ic} />{label}</a>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

export function Caption({ text }: { text: string | null }) {
  if (!text) return null;
  return <div className="caption" role="status" aria-live="polite">{text}</div>;
}

export function goHomeIfNoProfile(hasProfile: boolean, path: string[]) {
  if (!hasProfile && path[0] !== 'profil' && path[0] !== 'eltern') navigate('/profil', true);
}
