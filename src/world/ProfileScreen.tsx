import { useState } from 'react';
import { useApp } from '../app/state';
import { newProfile, saveProfile, type AvatarId, type Level } from '../data/profiles';
import { Avatar, AVATARS, AVATAR_NAMES } from '../ui/Art';
import { navigate } from '../app/router';
import { say } from '../app/speech';

export const LEVELS: { id: Level; name: string; age: string; desc: string }[] = [
  { id: 'entdecker', name: 'Entdecker', age: 'ab 3', desc: 'Große Tasten, Farben und Formen, viel Hilfe' },
  { id: 'musiker', name: 'Musiker', age: 'ab 6', desc: 'Notennamen, Akkorde, mehr Tasten' },
  { id: 'komponist', name: 'Komponist', age: 'ab 8', desc: 'Noten, voller Tonumfang, eigene Stücke' },
];

export function ProfileScreen() {
  const { profiles, selectProfile, reloadProfiles } = useApp();
  const [adding, setAdding] = useState(profiles.length === 0);
  const [name, setName] = useState('');
  const [ava, setAva] = useState<AvatarId>('fuchs');
  const [level, setLevel] = useState<Level>('entdecker');

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const p = newProfile(name, ava, level);
    await saveProfile(p);
    await reloadProfiles();
    selectProfile(p.id);
    say(`Hallo ${p.name}! Willkommen bei Klangwerk.`);
    navigate('/');
  };

  return (
    <section className="screen full profiles" aria-label="Profilauswahl">
      <h1>{profiles.length ? 'Wer segelt heute mit?' : 'Willkommen bei Klangwerk!'}</h1>
      {!adding && (
        <div className="kids">
          {profiles.map((p) => (
            <button key={p.id} className="kid" onClick={() => { selectProfile(p.id); say(`Hallo ${p.name}!`); navigate('/'); }}>
              <span className="isl"><Avatar id={p.avatar} /></span>
              {p.name}
              <small>{LEVELS.find((l) => l.id === p.level)?.name}</small>
            </button>
          ))}
          {profiles.length < 8 && (
            <button className="kid add" onClick={() => setAdding(true)}>
              <span className="isl"><span className="plus">+</span></span>
              Neue Insel
              <small>Profil anlegen</small>
            </button>
          )}
        </div>
      )}
      {adding && (
        <form className="newform" onSubmit={create}>
          <label className="field">
            Wie heißt du?
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" placeholder="Name" aria-label="Name" />
          </label>
          <div className="avapick" role="group" aria-label="Tier auswählen">
            {AVATARS.map((a) => (
              <button type="button" key={a} aria-pressed={a === ava} onClick={() => setAva(a)} aria-label={AVATAR_NAMES[a]}>
                <Avatar id={a} />
              </button>
            ))}
          </div>
          <div className="lvlpick" role="group" aria-label="Lernstufe">
            {LEVELS.map((l) => (
              <button type="button" key={l.id} aria-pressed={l.id === level} onClick={() => setLevel(l.id)}>
                <b>{l.name} <small>({l.age})</small></b>
                <span>{l.desc}</span>
              </button>
            ))}
          </div>
          <p className="small muted">Die Stufe lässt sich jederzeit oben rechts wechseln – sie ist keine Altersgrenze.</p>
          <div className="row">
            {profiles.length > 0 && <button type="button" className="chip" onClick={() => setAdding(false)}>Abbrechen</button>}
            <button type="submit" className="chip primary" disabled={!name.trim()}>Insel anlegen</button>
          </div>
        </form>
      )}
      <p className="small muted">Alles bleibt nur auf diesem Gerät. Keine Anmeldung, kein Internet nötig.</p>
    </section>
  );
}
