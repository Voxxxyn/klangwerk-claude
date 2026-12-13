import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, BADGES } from '../app/state';
import {
  deleteProfile, makeBackup, resetProgress, restoreBackup, saveProfile, DEFAULT_AIDS,
  type Aids, type AvatarId, type Level, type Profile,
} from '../data/profiles';
import { storageEstimate, requestPersistence } from '../data/db';
import { offlineStatus, downloadPacks, clearSampleCache, type OfflineStatus } from '../pwa/offline';
import { loadManifest, type Manifest } from '../audio/samples';
import { germanVoices, say, setPreferredVoice, speechStatus } from '../app/speech';
import { previewNote } from '../audio/instruments';
import { shareOrDownload } from '../audio/render';
import { Back, Seg, Sheet, Toggle, fmtBytes } from '../ui/common';
import { Avatar, AVATARS, AVATAR_NAMES } from '../ui/Art';
import { Icon } from '../ui/Icon';
import { LEVELS } from '../world/ProfileScreen';
import { LESSONS } from '../learn/lessons';
import { GAMES } from '../learn/games/games';
import { SONG_BY_ID } from '../music/songs';
import { INSTRUMENT_NAMES } from '../app/catalog';

type Tab = 'profile' | 'fortschritt' | 'klang' | 'offline' | 'daten' | 'info';
const TABS: [Tab, string][] = [['profile', 'Profile'], ['fortschritt', 'Fortschritt'], ['klang', 'Klang & Hilfen'], ['offline', 'Offline'], ['daten', 'Daten'], ['info', 'Info & Lizenzen']];

const AID_LABELS: [keyof Aids, string][] = [
  ['colors', 'Farben & Formen'], ['names', 'Notennamen'], ['chords', 'Akkordnamen'], ['hints', 'Hinweise'],
  ['pitch', 'Tonhöhen-Anzeige'], ['metronome', 'Metronom'], ['accompaniment', 'Begleitung'],
];

/** Elternbereich – geschützt durch eine Rechenaufgabe oder eine eigene PIN. */
export default function ParentsScreen() {
  const [open, setOpen] = useState(false);
  return open ? <Parents /> : <Gate onOpen={() => setOpen(true)} />;
}

function Gate({ onOpen }: { onOpen(): void }) {
  const { app } = useApp();
  const [q] = useState(() => {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 4 + Math.floor(Math.random() * 6);
    return { a, b };
  });
  const [val, setVal] = useState('');
  const [err, setErr] = useState(false);
  const usePin = !!app.parentPin;
  const check = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = usePin ? val === app.parentPin : Number(val) === q.a * q.b;
    if (ok) onOpen();
    else { setErr(true); setVal(''); }
  };
  return (
    <section className="screen parents gate">
      <div className="bar"><Back to="/" label="Zurück" /></div>
      <form className="panel gatebox" onSubmit={check}>
        <Icon name="lock" size={40} />
        <h1>Elternbereich</h1>
        <p>{usePin ? 'Bitte die Eltern-PIN eingeben.' : <>Für Erwachsene: Wie viel ist <b>{q.a} × {q.b}</b>?</>}</p>
        <input type={usePin ? 'password' : 'number'} inputMode="numeric" value={val} onChange={(e) => { setVal(e.target.value); setErr(false); }} autoFocus aria-label="Antwort" />
        {err && <p className="err">Das stimmt leider nicht.</p>}
        <button className="chip primary" type="submit">Öffnen</button>
      </form>
    </section>
  );
}

function Parents() {
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <section className="screen parents">
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">Elternbereich</h1>
        <div className="grow" />
      </div>
      <nav className="ptabs" role="tablist">
        {TABS.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}
      </nav>
      <div className="pbody">
        {tab === 'profile' && <ProfilesTab />}
        {tab === 'fortschritt' && <ProgressTab />}
        {tab === 'klang' && <SoundTab />}
        {tab === 'offline' && <OfflineTab />}
        {tab === 'daten' && <DataTab />}
        {tab === 'info' && <InfoTab />}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Profile */
function useEditProfile() {
  const { profile, update, reloadProfiles } = useApp();
  return useCallback(async (p: Profile, fn: (p: Profile) => Profile) => {
    if (profile && p.id === profile.id) update(fn);
    else {
      await saveProfile(fn(p));
      await reloadProfiles();
    }
  }, [profile, update, reloadProfiles]);
}

function ProfilesTab() {
  const { profiles, profile, selectProfile, reloadProfiles, toast } = useApp();
  const edit = useEditProfile();
  const [sel, setSel] = useState<string | undefined>(profile?.id ?? profiles[0]?.id);
  const [confirm, setConfirm] = useState<'delete' | 'reset' | null>(null);
  const p = profiles.find((x) => x.id === sel);

  const doDelete = async () => {
    if (!p) return;
    await deleteProfile(p.id);
    if (profile?.id === p.id) selectProfile(null);
    await reloadProfiles();
    setConfirm(null);
    setSel(profiles.find((x) => x.id !== p.id)?.id);
    toast(`Profil „${p.name}“ gelöscht`);
  };
  const doReset = async () => {
    if (!p) return;
    await edit(p, resetProgress);
    setConfirm(null);
    toast(`Fortschritt von „${p.name}“ zurückgesetzt`);
  };

  return (
    <div className="pgrid">
      <div className="plist">
        {profiles.map((x) => (
          <button key={x.id} className={`pkid ${x.id === sel ? 'on' : ''}`} onClick={() => setSel(x.id)}>
            <Avatar id={x.avatar} /><span>{x.name}</span>{x.id === profile?.id && <small>aktiv</small>}
          </button>
        ))}
        <a className="chip" href="#/profil"><Icon name="plus" />Neues Profil</a>
      </div>
      {p ? (
        <div className="panel pedit">
          <label className="field">Name<input type="text" value={p.name} maxLength={20} onChange={(e) => void edit(p, (x) => ({ ...x, name: e.target.value }))} /></label>
          <div className="field">Figur
            <div className="avapick">{AVATARS.map((a) => <button key={a} className={`ava-btn ${p.avatar === a ? 'on' : ''}`} onClick={() => void edit(p, (x) => ({ ...x, avatar: a as AvatarId }))} aria-label={AVATAR_NAMES[a]}><Avatar id={a} /></button>)}</div>
          </div>
          <div className="field">Stufe (frei wählbar, nicht ans Alter gebunden)
            <Seg<Level> label="Stufe" value={p.level} onChange={(l) => void edit(p, (x) => ({ ...x, level: l, settings: { ...x.settings, aids: { ...DEFAULT_AIDS[l] } } }))}
              options={LEVELS.map((l) => [l.id, `${l.name} (${l.age})`])} />
            <small className="muted">{LEVELS.find((l) => l.id === p.level)!.desc}. Beim Wechsel werden die passenden Lernhilfen voreingestellt.</small>
          </div>
          <div className="field">Lernhilfen
            <div className="aidgrid">{AID_LABELS.map(([k, l]) => <Toggle key={k} label={l} checked={p.settings.aids[k]} onChange={(v) => void edit(p, (x) => ({ ...x, settings: { ...x.settings, aids: { ...x.settings.aids, [k]: v } } }))} />)}</div>
          </div>
          <div className="field">Notennamen
            <Seg<'de' | 'solmisation'> label="Notennamen" value={p.settings.naming} onChange={(v) => void edit(p, (x) => ({ ...x, settings: { ...x.settings, naming: v } }))} options={[['de', 'Deutsch (C D E … H)'], ['solmisation', 'Silben (do re mi)']]} />
          </div>
          <div className="aidgrid">
            <Toggle label="Vorlesen" checked={p.settings.readAloud} onChange={(v) => void edit(p, (x) => ({ ...x, settings: { ...x.settings, readAloud: v } }))} />
            <Toggle label="Linkshänder-Ansicht (Saiteninstrumente)" checked={p.settings.leftHanded} onChange={(v) => void edit(p, (x) => ({ ...x, settings: { ...x.settings, leftHanded: v } }))} />
          </div>
          <div className="row danger">
            {profile?.id !== p.id && <button className="chip" onClick={() => selectProfile(p.id)}>Als aktives Profil wählen</button>}
            <button className="chip" onClick={() => setConfirm('reset')}><Icon name="undo" />Fortschritt zurücksetzen</button>
            <button className="chip warn" onClick={() => setConfirm('delete')}><Icon name="trash" />Profil löschen</button>
          </div>
        </div>
      ) : <div className="panel">Noch kein Profil angelegt.</div>}
      {confirm && p && (
        <Sheet title={confirm === 'delete' ? 'Profil wirklich löschen?' : 'Fortschritt zurücksetzen?'} center onClose={() => setConfirm(null)}>
          {confirm === 'delete'
            ? <p>Das Profil <b>„{p.name}“</b> wird mit allen Stempeln, Abzeichen, Liedern und <b>allen Studio-Projekten</b> endgültig gelöscht. Tipp: Vorher unter „Daten“ eine Sicherung speichern.</p>
            : <p>Stempel, Abzeichen und der Fortschritt in Spielen, Stunden und Liedern von <b>„{p.name}“</b> werden gelöscht. Name, Einstellungen, Liederbuch und Studio-Projekte bleiben erhalten.</p>}
          <div className="row">
            <button className="chip warn" onClick={() => void (confirm === 'delete' ? doDelete() : doReset())}>{confirm === 'delete' ? `„${p.name}“ endgültig löschen` : 'Ja, zurücksetzen'}</button>
            <button className="chip" onClick={() => setConfirm(null)}>Abbrechen</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Fortschritt */
function ProgressTab() {
  const { profiles } = useApp();
  if (!profiles.length) return <div className="panel">Noch kein Profil angelegt.</div>;
  return (
    <div className="progcards">
      {profiles.map((p) => {
        const played = Object.entries(p.progress.played).sort((a, b) => b[1] - a[1]);
        return (
          <div key={p.id} className="panel progcard">
            <div className="row"><Avatar id={p.avatar} className="mini" /><h2>{p.name}</h2><span className="muted">{LEVELS.find((l) => l.id === p.level)?.name}</span></div>
            <table className="ptable">
              <tbody>
                <tr><th>Instrumentenpass</th><td>{p.stamps.length} von 12 Stempeln</td></tr>
                <tr><th>Abzeichen</th><td>{p.badges.map((b) => BADGES[b]?.name ?? b).join(', ') || '–'}</td></tr>
                <tr><th>Musikstunden</th><td>{LESSONS.filter((l) => p.progress.lessons[l.id]?.done).map((l) => l.title).join(', ') || '–'}</td></tr>
                <tr><th>Lernspiele</th><td>{GAMES.filter((g) => p.progress.games[g.id]).map((g) => `${g.title} (${'★'.repeat(p.progress.games[g.id].stars)})`).join(', ') || '–'}</td></tr>
                <tr><th>Lieder</th><td>{Object.entries(p.progress.songs).map(([id, s]) => `${SONG_BY_ID[id]?.title ?? id}: ${s.plays}×, beste ${s.best} %`).join('; ') || '–'}</td></tr>
                <tr><th>Theorie-Themen</th><td>{Object.keys(p.progress.theory).length} von 17 angesehen</td></tr>
                <tr><th>Instrumentenkunde</th><td>{Object.keys(p.progress.knowledge).length} von 12 Instrumenten erkundet</td></tr>
                <tr><th>Gespielte Töne</th><td>{played.length ? played.map(([id, n]) => `${INSTRUMENT_NAMES[id] ?? id} ${n.toLocaleString('de-DE')}`).join(' · ') : '–'}</td></tr>
                <tr><th>Klanggeschichten</th><td>{Object.keys(p.progress.stories).length} von 5</td></tr>
              </tbody>
            </table>
          </div>
        );
      })}
      <p className="muted small">Es gibt bewusst keine Bestenlisten, Tagesaufgaben oder Zeitlimits. Alle Inhalte sind auf jeder Stufe frei zugänglich.</p>
    </div>
  );
}

/* ------------------------------------------------------------ Klang */
function SoundTab() {
  const { app, setApp } = useApp();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => germanVoices());
  const st = speechStatus();
  useEffect(() => {
    const h = () => setVoices(germanVoices());
    speechSynthesis?.addEventListener?.('voiceschanged', h);
    return () => speechSynthesis?.removeEventListener?.('voiceschanged', h);
  }, []);
  return (
    <div className="panel pcol">
      <h2>Lautstärke</h2>
      <div className="row">
        <input type="range" min={0} max={1} step={0.01} value={app.volume} onChange={(e) => setApp({ volume: Number(e.target.value) })} aria-label="Gesamtlautstärke" className="wide" />
        <b>{Math.round(app.volume * 100)} %</b>
        <button className="chip" onClick={() => void previewNote('klavier', 60)}><Icon name="speaker" />Probeton</button>
      </div>
      <p className="muted small">Ein Begrenzer am Ausgang verhindert Übersteuern, auch wenn viele Töne gleichzeitig klingen.</p>
      <h2>Darstellung</h2>
      <Seg<'system' | 'day' | 'night'> label="Tag und Nacht" value={app.theme} onChange={(v) => setApp({ theme: v })} options={[['system', 'Wie das iPad'], ['day', 'Immer Tag'], ['night', 'Immer Nacht']]} />
      <h2>Vorlesestimme</h2>
      {!st.available ? <p>Dieses Gerät bietet keine Sprachausgabe an. Texte werden als Untertitel gezeigt.</p> : (
        <>
          <p className="muted small">Klangwerk nutzt die Sprachausgabe des Geräts (keine eigenen Aufnahmen). {st.local ? 'Lokale deutsche Stimmen sind vorhanden und funktionieren auch offline.' : 'Hinweis: Es wurde keine lokal installierte deutsche Stimme erkannt – offline kann das Vorlesen dann ausfallen. Auf dem iPad unter Einstellungen › Bedienungshilfen › Gesprochene Inhalte › Stimmen eine deutsche Stimme laden.'}</p>
          <div className="row">
            <select value={app.voice ?? ''} onChange={(e) => { setApp({ voice: e.target.value || undefined }); setPreferredVoice(e.target.value || undefined); }} aria-label="Stimme">
              <option value="">Automatisch</option>
              {voices.map((v) => <option key={v.name} value={v.name}>{v.name}{v.localService ? '' : ' (online)'}</option>)}
            </select>
            <button className="chip" onClick={() => say('Hallo! So klinge ich, wenn ich vorlese.', { force: true })}><Icon name="speaker" />Probe hören</button>
          </div>
        </>
      )}
      <p className="muted small">Lernhilfen und Vorlesen werden je Profil unter „Profile“ eingestellt.</p>
    </div>
  );
}

/* ------------------------------------------------------------ Offline */
function OfflineTab() {
  const [st, setSt] = useState<OfflineStatus | null>(null);
  const [prog, setProg] = useState<{ done: number; total: number; label: string } | null>(null);
  const [msg, setMsg] = useState('');
  const abort = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => setSt(await offlineStatus()), []);
  useEffect(() => { void refresh(); }, [refresh]);

  const download = async () => {
    abort.current = new AbortController();
    setMsg('');
    try {
      await requestPersistence();
      const r = await downloadPacks(null, (done, total, label) => setProg({ done, total, label }), abort.current.signal);
      setMsg(r.failed.length ? `${r.failed.length} Dateien konnten nicht geladen werden. Bitte später erneut versuchen.` : 'Alle Klänge wurden geladen.');
    } catch (e) {
      setMsg((e as Error).name === 'AbortError' ? 'Download abgebrochen.' : `Fehler: ${(e as Error).message}`);
    } finally {
      setProg(null);
      void refresh();
    }
  };

  if (!st) return <div className="panel">Prüfe Offline-Status …</div>;
  const total = st.packs.reduce((s, p) => s + p.bytes, 0);
  return (
    <div className="panel pcol">
      <div className={`readybox ${st.ready ? 'ok' : 'no'}`}>
        <Icon name={st.ready ? 'check' : 'info'} size={34} />
        <div>
          <b>{st.ready ? 'Klangwerk ist vollständig offline bereit.' : 'Klangwerk ist noch nicht vollständig offline bereit.'}</b>
          <ul className="checklist">
            <li className={st.swSupported ? 'ok' : 'no'}>Offline-Technik (Service Worker) {st.swSupported ? 'wird unterstützt' : 'wird von diesem Browser nicht unterstützt'}</li>
            <li className={st.swActive ? 'ok' : 'no'}>App-Grundgerüst {st.swActive ? 'ist aktiv' : 'ist noch nicht aktiv – Seite einmal neu laden'}</li>
            <li className={st.shellCached ? 'ok' : 'no'}>Programmdateien {st.shellCached ? `gespeichert (Version ${st.shellVersion})` : 'noch nicht gespeichert'}</li>
            <li className={st.missing === 0 && st.packs.length ? 'ok' : 'no'}>Klänge: {st.missing === 0 && st.packs.length ? 'alle vorhanden' : `${st.missing} Dateien fehlen`}</li>
            <li className={st.persisted ? 'ok' : 'no'}>Dauerhafter Speicher {st.persisted ? 'gewährt' : 'nicht bestätigt – der Browser darf Daten bei Platzmangel löschen. Tipp: Klangwerk zum Home-Bildschirm hinzufügen.'}</li>
          </ul>
        </div>
      </div>
      <table className="ptable packs">
        <thead><tr><th>Klangpaket</th><th>Größe</th><th>Dateien</th><th>Status</th></tr></thead>
        <tbody>
          {st.packs.map((p) => (
            <tr key={p.id}><td>{p.name}</td><td>{fmtBytes(p.bytes)}</td><td>{p.cached}/{p.files}</td><td>{p.cached === p.files ? <span className="okc">bereit</span> : p.cached ? <span className="part">teilweise</span> : <span className="noc">fehlt</span>}</td></tr>
          ))}
          <tr className="sum"><td>Gesamt</td><td>{fmtBytes(total)}</td><td colSpan={2} /></tr>
        </tbody>
      </table>
      {prog ? (
        <div className="dlprog">
          <div className="prog"><i style={{ width: `${(prog.done / Math.max(1, prog.total)) * 100}%` }} /></div>
          <span>{prog.label}: {fmtBytes(prog.done)} von {fmtBytes(prog.total)}</span>
          <button className="chip" onClick={() => abort.current?.abort()}>Abbrechen</button>
        </div>
      ) : (
        <div className="row">
          <button className="chip primary" onClick={() => void download()} disabled={!st.swSupported}><Icon name="download" />Alles für offline laden ({fmtBytes(total)})</button>
          <button className="chip" onClick={() => void refresh()}>Erneut prüfen</button>
          <button className="chip" onClick={() => void clearSampleCache().then(refresh)}><Icon name="trash" />Gespeicherte Klänge löschen</button>
        </div>
      )}
      {msg && <p>{msg}</p>}
      <p className="muted small">Benutzerdaten (Profile, Projekte) liegen getrennt in der Datenbank des Geräts und bleiben bei App-Updates erhalten. Neue Klangpakete werden nach einem Update nur dann neu geladen, wenn sich ihr Inhalt geändert hat.</p>
    </div>
  );
}

/* ------------------------------------------------------------ Daten */
function DataTab() {
  const { app, setApp, reloadProfiles, toast } = useApp();
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null);
  const [pending, setPending] = useState<unknown>(null);
  const [pin, setPin] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { void storageEstimate().then(setEst); }, []);

  const exportBackup = async () => {
    const b = await makeBackup();
    const blob = new Blob([JSON.stringify(b)], { type: 'application/json' });
    const r = await shareOrDownload(blob, `klangwerk-sicherung-${new Date().toISOString().slice(0, 10)}.json`);
    if (r !== 'cancelled') toast('Sicherung erstellt');
  };
  const pickFile = async (f: File) => {
    try {
      if (f.size > 50_000_000) throw new Error('Datei ist zu groß');
      setPending(JSON.parse(await f.text()));
    } catch (e) {
      toast(`Datei nicht lesbar: ${(e as Error).message}`);
    }
  };
  const restore = async (mode: 'merge' | 'replace') => {
    try {
      const r = await restoreBackup(pending, mode);
      await reloadProfiles();
      toast(`Wiederhergestellt: ${r.profiles} Profile, ${r.projects} Projekte`);
    } catch (e) {
      toast((e as Error).message);
    }
    setPending(null);
  };

  return (
    <div className="panel pcol">
      <h2>Speicher</h2>
      <p>{est ? (est.quota ? `Belegt: ${fmtBytes(est.usage)} von ca. ${fmtBytes(est.quota)} verfügbar (Angabe des Browsers, geschätzt).` : 'Der Browser gibt keine Speicherangaben heraus.') : 'Wird ermittelt …'}</p>
      <p className="muted small">Alle Daten bleiben auf diesem Gerät. Es gibt kein Konto, keine Cloud und keine Analyse- oder Werbedienste.</p>
      <h2>Sicherung</h2>
      <div className="row">
        <button className="chip primary" onClick={() => void exportBackup()}><Icon name="download" />Sicherung speichern</button>
        <button className="chip" onClick={() => fileRef.current?.click()}><Icon name="upload" />Sicherung einspielen …</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickFile(f); e.target.value = ''; }} />
      </div>
      <p className="muted small">Die Sicherung enthält alle Profile, Fortschritte und Studio-Projekte (ohne Eltern-PIN). Auf dem iPad über „Teilen“ z. B. in der Dateien-App ablegen.</p>
      <h2>Eltern-PIN</h2>
      <p className="muted small">Ohne PIN schützt eine Rechenaufgabe den Elternbereich.</p>
      <div className="row">
        <input type="password" inputMode="numeric" maxLength={8} placeholder="neue PIN" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} aria-label="Neue PIN" />
        <button className="chip" disabled={pin.length < 4} onClick={() => { setApp({ parentPin: pin }); setPin(''); toast('PIN gespeichert'); }}>PIN setzen</button>
        {app.parentPin && <button className="chip" onClick={() => { setApp({ parentPin: undefined }); toast('PIN entfernt'); }}>PIN entfernen</button>}
      </div>
      {pending != null && (
        <Sheet title="Sicherung einspielen" center onClose={() => setPending(null)}>
          <p><b>Zusammenführen</b>: Profile und Projekte aus der Sicherung kommen hinzu; gleiche Einträge werden durch die Sicherung ersetzt.</p>
          <p><b>Ersetzen</b>: Alle aktuellen Profile und Projekte auf diesem Gerät werden <b>gelöscht</b> und durch die Sicherung ersetzt.</p>
          <div className="row">
            <button className="chip primary" onClick={() => void restore('merge')}>Zusammenführen</button>
            <button className="chip warn" onClick={() => void restore('replace')}>Alles ersetzen</button>
            <button className="chip" onClick={() => setPending(null)}>Abbrechen</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Info */
function InfoTab() {
  const [m, setM] = useState<Manifest | null>(null);
  useEffect(() => { void loadManifest().then(setM).catch(() => setM(null)); }, []);
  return (
    <div className="panel pcol">
      <h2>Klangwerk {__APP_VERSION__}</h2>
      <p>Interaktive Musikwelt für Kinder. Läuft vollständig im Browser, ohne Konto, ohne Tracking, ohne Werbung und ohne In-App-Käufe.</p>
      <h2>Klänge</h2>
      {m ? (
        <ul className="lic">
          {Object.entries(m.sources).map(([k, s]) => <li key={k}><b>{s.title}</b> – {s.author}. Lizenz: {s.license}. Quelle: {s.url}</li>)}
        </ul>
      ) : <p>Lizenzliste wird geladen …</p>}
      <p className="muted small">Die Aufnahmen wurden für Klangwerk geschnitten, in der Lautstärke angeglichen und als MP3 kodiert (Details in ASSET_LICENSES.md im Quellcode). Die Ukulele verwendet mangels freier Ukulele-Aufnahmen gefilterte Nylongitarren-Aufnahmen. Der Synthesizer und das Metronom erzeugen ihre Klänge selbst.</p>
      <h2>Schriften</h2>
      <ul className="lic">
        <li><b>Fredoka</b> – Milena Brandão, Hafontia. SIL Open Font License 1.1</li>
        <li><b>Nunito</b> – Vernon Adams, Cyreal, Jacques Le Bailly. SIL Open Font License 1.1</li>
        <li><b>Noto Music</b> – Google. SIL Open Font License 1.1</li>
      </ul>
      <h2>Grafik, Lieder, Programm</h2>
      <p>Alle Illustrationen sind eigene SVG-Zeichnungen. Die Lieder sind gemeinfrei; Bearbeitungen sind eigene Arbeit. Programmcode: MIT-Lizenz. Vorlesen: Sprachausgabe des Geräts.</p>
      <h2>Datenschutz</h2>
      <p>Klangwerk speichert Profile, Fortschritt und Projekte ausschließlich lokal auf diesem Gerät (IndexedDB). Es werden keine Daten an Server gesendet. Beim Laden lädt die App ihre eigenen Dateien und Klänge von der Adresse, unter der sie veröffentlicht ist.</p>
    </div>
  );
}
