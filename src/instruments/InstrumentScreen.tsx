import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useApp, withBadge } from '../app/state';
import { FAMILIES, FAMILY_OF, ALL_PLAYABLE } from '../app/catalog';
import { INSTRUMENTS, type InstrumentId } from '../audio/instruments';
import { Back, Loader, Sheet, Toggle, SayButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { useInstruments, useOwnerCleanup } from '../ui/touch';
import type { Aids, Level } from '../data/profiles';
import { startBacking, stopBacking, metronome } from '../audio/backing';
import { HELP } from './help';

export interface PlayCtx {
  level: Level;
  aids: Aids;
  naming: 'de' | 'solmisation';
  owner: string;
  leftHanded: boolean;
  /** jede gespielte Note melden (Pass, Abzeichen, Spiele) */
  onPlay(midi: number): void;
}

const VIEWS: Partial<Record<InstrumentId, React.LazyExoticComponent<(p: { ctx: PlayCtx }) => React.ReactElement>>> = {
  klavier: lazy(() => import('./PianoView')),
  synthesizer: lazy(() => import('./SynthView')),
  gitarre: lazy(() => import('./FrettedView').then((m) => ({ default: m.GuitarView }))),
  ukulele: lazy(() => import('./FrettedView').then((m) => ({ default: m.UkuleleView }))),
  ebass: lazy(() => import('./FrettedView').then((m) => ({ default: m.BassView }))),
  geige: lazy(() => import('./ViolinView')),
  harfe: lazy(() => import('./HarpView')),
  trompete: lazy(() => import('./TrumpetView')),
  floete: lazy(() => import('./WindView').then((m) => ({ default: m.FluteView }))),
  saxophon: lazy(() => import('./WindView').then((m) => ({ default: m.SaxView }))),
  schlagzeug: lazy(() => import('./DrumView')),
  xylophon: lazy(() => import('./XylophoneView')),
};

const AID_LABELS: [keyof Aids, string][] = [
  ['colors', 'Farben & Formen'], ['names', 'Notennamen'], ['chords', 'Akkordzeichen'], ['hints', 'Hinweise'],
  ['pitch', 'Tonhöhe sichtbar'], ['metronome', 'Metronom'], ['accompaniment', 'Begleitung'],
];

export default function InstrumentScreen({ id }: { id: string }) {
  const inst = (ALL_PLAYABLE.includes(id as InstrumentId) ? id : 'klavier') as InstrumentId;
  const def = INSTRUMENTS[inst];
  const fam = FAMILY_OF[inst];
  const { profile, update, toast } = useApp();
  const load = useInstruments([inst]);
  const [aidsOpen, setAidsOpen] = useState(false);
  const owner = `inst-${inst}`;
  useOwnerCleanup(owner);
  const aids = profile!.settings.aids;
  const stamped = useRef(profile!.stamps.includes(inst));
  const played = useRef(0);

  const onPlay = useCallback(() => {
    played.current++;
    if (!stamped.current) {
      stamped.current = true;
      update((p) => {
        let n = { ...p, stamps: p.stamps.includes(inst) ? p.stamps : [...p.stamps, inst] };
        n = withBadge(n, 'erster-ton');
        if (n.stamps.length >= 12) n = withBadge(n, 'pass-voll');
        return n;
      });
      toast(`Stempel für ${def.name} im Instrumentenpass!`);
    }
  }, [inst, update, toast, def.name]);

  // Spielzeit-Zähler beim Verlassen speichern
  useEffect(() => () => {
    const n = played.current;
    if (n) update((p) => ({ ...p, progress: { ...p.progress, played: { ...p.progress.played, [inst]: (p.progress.played[inst] ?? 0) + n } } }));
  }, [inst, update]);

  // Metronom / Begleitung als Lernhilfen
  useEffect(() => {
    if (aids.accompaniment && inst !== 'schlagzeug') void startBacking({ bpm: 90, piano: inst !== 'klavier' && inst !== 'gitarre' && inst !== 'ukulele' });
    else stopBacking();
    return () => stopBacking();
  }, [aids.accompaniment, inst]);
  useEffect(() => {
    if (aids.metronome) {
      metronome.bpm = 90;
      metronome.play();
    } else metronome.stop();
    return () => metronome.stop();
  }, [aids.metronome]);

  const setAid = (k: keyof Aids, v: boolean) => update((p) => ({ ...p, settings: { ...p.settings, aids: { ...p.settings.aids, [k]: v } } }));
  const View = VIEWS[inst]!;
  const ctx: PlayCtx = { level: profile!.level, aids, naming: profile!.settings.naming, owner, onPlay, leftHanded: profile!.settings.leftHanded };
  const help = HELP[inst]?.[profile!.level] ?? '';

  return (
    <section className={`screen instscreen inst-${inst}`} aria-label={def.name}>
      <div className="bar">
        <Back to={`/insel/${fam}`} label={FAMILIES[fam].name} />
        <h1 className="title">{def.name}</h1>
        {help && <SayButton text={help} label="Erklärung vorlesen" />}
        <div className="grow" />
        <a className="chip" href={`#/wissen/${inst}`}><Icon name="book" />Logbuch</a>
        <button className="chip" onClick={() => setAidsOpen(true)} aria-haspopup="dialog"><Icon name="gear" />Hilfen</button>
      </div>
      {aids.hints && help && <p className="hint">{help}</p>}
      {load.error ? (
        <div className="panel">Die Klänge konnten nicht geladen werden ({load.error}). Bist du offline? Im Elternbereich lassen sich alle Klänge vorab herunterladen.</div>
      ) : !load.ready ? (
        <Loader done={load.done} total={load.total} />
      ) : (
        <Suspense fallback={<Loader done={0} total={1} label="Instrument wird aufgebaut" />}>
          <View ctx={ctx} />
        </Suspense>
      )}
      {aidsOpen && (
        <Sheet title="Lernhilfen" onClose={() => setAidsOpen(false)}>
          <p className="muted">Alle Hilfen lassen sich frei an- und ausschalten. Beim Wechsel der Stufe werden passende Voreinstellungen gesetzt.</p>
          <div className="aidgrid">
            {AID_LABELS.map(([k, l]) => (
              <Toggle key={k} label={l} checked={aids[k]} onChange={(v) => setAid(k, v)} />
            ))}
          </div>
        </Sheet>
      )}
    </section>
  );
}
