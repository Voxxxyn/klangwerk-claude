import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, useProfile } from '../app/state';
import { navigate } from '../app/router';
import { deleteProject, listProjects, saveProject } from '../data/profiles';
import { migrateProject, newProject, totalBeats, uid, type Project } from './model';
import { Back, Loader, SayButton, Sheet } from '../ui/common';
import { Icon } from '../ui/Icon';
import { InstrumentArt } from '../ui/Art';
import { safeFilename, shareOrDownload } from '../audio/render';
import { Editor } from './Editor';

export default function StudioScreen({ projectId }: { projectId?: string }) {
  return projectId ? <EditorLoader key={projectId} id={projectId} /> : <ProjectList />;
}

function EditorLoader({ id }: { id: string }) {
  const p = useProfile();
  const [proj, setProj] = useState<Project | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void listProjects(p.id).then((all) => alive && setProj(all.find((x) => x.id === id) ?? null));
    return () => { alive = false; };
  }, [id, p.id]);
  useEffect(() => {
    if (proj === null) navigate('/studio', true);
  }, [proj]);
  if (!proj) return <section className="screen studio"><Loader done={0} total={1} label="Projekt wird geöffnet" /></section>;
  return <Editor initial={proj} />;
}

export function exportProjectFile(p: Project) {
  const blob = new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' });
  return shareOrDownload(blob, `${safeFilename(p.name)}.klangwerk.json`);
}

function ProjectList() {
  const p = useProfile();
  const { toast } = useApp();
  const [list, setList] = useState<Project[] | null>(null);
  const [confirmDel, setConfirmDel] = useState<Project | null>(null);
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => setList(await listProjects(p.id)), [p.id]);
  useEffect(() => { void reload(); }, [reload]);

  const create = async () => {
    const n = newProject(p.id, `Mein Lied ${(list?.length ?? 0) + 1}`);
    await saveProject(n);
    navigate(`/studio/${n.id}`);
  };
  const duplicate = async (x: Project) => {
    const now = Date.now();
    await saveProject({ ...structuredClone(x), id: uid(), name: `${x.name} (Kopie)`.slice(0, 40), created: now, updated: now });
    toast('Kopie angelegt');
    void reload();
  };
  const doDelete = async () => {
    if (!confirmDel) return;
    await deleteProject(confirmDel.id);
    setConfirmDel(null);
    toast('Projekt gelöscht');
    void reload();
  };
  const doRename = async () => {
    if (!renaming) return;
    await saveProject({ ...renaming, name: name.trim().slice(0, 40) || renaming.name });
    setRenaming(null);
    void reload();
  };
  const importFile = async (f: File) => {
    try {
      if (f.size > 5_000_000) throw new Error('Datei ist zu groß');
      const raw = JSON.parse(await f.text());
      const pr = migrateProject(raw);
      const now = Date.now();
      await saveProject({ ...pr, id: uid(), profileId: p.id, created: now, updated: now });
      toast(`„${pr.name}“ importiert`);
      void reload();
    } catch (e) {
      toast(`Import nicht möglich: ${(e as Error).message}`);
    }
  };

  return (
    <section className="screen studio studiolist">
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">Musikstudio</h1>
        <SayButton text="Im Musikstudio baust du eigene Musik: mit Schlagzeug, Bass, Klavier und vielen anderen Instrumenten. Tippe auf Neues Lied." />
        <div className="grow" />
        <button className="chip" onClick={() => fileRef.current?.click()}><Icon name="upload" />Projekt öffnen …</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
      </div>
      {list === null ? <Loader done={0} total={1} label="Projekte werden geladen" /> : (
        <div className="projgrid">
          <button className="projcard new" onClick={() => void create()}>
            <span className="plus"><Icon name="plus" size={48} /></span>
            <b>Neues Lied</b>
          </button>
          {list.map((x) => {
            const notes = x.tracks.reduce((a, t) => a + Object.values(t.clips).reduce((b, c) => b + c.length, 0), 0);
            const secs = Math.round(totalBeats(x) * 60 / x.bpm);
            return (
              <div key={x.id} className="projcard">
                <a href={`#/studio/${x.id}`} className="projopen">
                  <span className="projinst">{x.tracks.slice(0, 4).map((t) => <InstrumentArt key={t.id} id={t.instrument} />)}</span>
                  <b>{x.name}</b>
                  <small>{x.tracks.length} Spuren · {notes} Noten · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} min</small>
                  <small className="muted">geändert {new Date(x.updated).toLocaleDateString('de-DE')}</small>
                </a>
                <div className="projactions">
                  <button className="chip sm icon" onClick={() => { setRenaming(x); setName(x.name); }} aria-label="Umbenennen"><Icon name="edit" /></button>
                  <button className="chip sm icon" onClick={() => void duplicate(x)} aria-label="Duplizieren"><Icon name="copy" /></button>
                  <button className="chip sm icon" onClick={() => void exportProjectFile(x)} aria-label="Projektdatei teilen"><Icon name="share" /></button>
                  <button className="chip sm icon" onClick={() => setConfirmDel(x)} aria-label="Löschen"><Icon name="trash" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {confirmDel && (
        <Sheet title="Projekt löschen?" center onClose={() => setConfirmDel(null)}>
          <p>„{confirmDel.name}“ wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.</p>
          <div className="row"><button className="chip warn" onClick={() => void doDelete()}><Icon name="trash" />Ja, löschen</button><button className="chip" onClick={() => setConfirmDel(null)}>Behalten</button></div>
        </Sheet>
      )}
      {renaming && (
        <Sheet title="Umbenennen" center onClose={() => setRenaming(null)}>
          <label className="field">Name<input type="text" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus /></label>
          <div className="row" style={{ marginTop: 12 }}><button className="chip primary" onClick={() => void doRename()}><Icon name="check" />Speichern</button></div>
        </Sheet>
      )}
    </section>
  );
}
