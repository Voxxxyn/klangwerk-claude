import { useEffect, useState } from 'react';
import { useApp, useAward, useProfile } from '../app/state';
import { KNOWLEDGE, KNOWLEDGE_BY_ID } from './knowledge';
import { InstrumentArt } from '../ui/Art';
import { Back, SayButton, Seg } from '../ui/common';
import { say } from '../app/speech';
import { playNote } from './sound';
import { FAMILY_OF, FAMILIES } from '../app/catalog';
import { Icon } from '../ui/Icon';

/** Instrumentenkunde („Logbuch“): Überblick oder ein Instrument im Detail. */
export default function KnowledgeScreen({ id }: { id?: string }) {
  const k = id ? KNOWLEDGE_BY_ID[id] : undefined;
  return k ? <Detail id={k.id} /> : <Overview />;
}

function Overview() {
  const p = useProfile();
  return (
    <section className="screen learn logbook">
      <div className="bar">
        <Back to="/schule" label="Musikschule" />
        <h1 className="title">Logbuch der Instrumente</h1>
        <SayButton text="Tippe auf ein Instrument und finde heraus, wie es funktioniert." />
      </div>
      <div className="shelf">
        {(Object.keys(FAMILIES) as (keyof typeof FAMILIES)[]).map((f) => (
          <div key={f} className="shelfrow" style={{ ['--fc' as string]: FAMILIES[f].color }}>
            <h2>{FAMILIES[f].name}</h2>
            <div className="shelfitems">
              {KNOWLEDGE.filter((k) => FAMILY_OF[k.id] === f).map((k) => (
                <a key={k.id} className={`logitem ${p.progress.knowledge[k.id] ? 'seen' : ''}`} href={`#/wissen/${k.id}`}>
                  <InstrumentArt id={k.id} />
                  <span>{INSTRUMENT_TITLE[k.id]}</span>
                  {p.progress.knowledge[k.id] ? <i className="tick" aria-label="schon erkundet"><Icon name="check" /></i> : null}
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

const INSTRUMENT_TITLE: Record<string, string> = {
  klavier: 'Klavier', synthesizer: 'Synthesizer', gitarre: 'Gitarre', geige: 'Geige', harfe: 'Harfe', ebass: 'E-Bass', ukulele: 'Ukulele',
  trompete: 'Trompete', floete: 'Querflöte', saxophon: 'Saxophon', schlagzeug: 'Schlagzeug', xylophon: 'Xylophon',
};

function Detail({ id }: { id: string }) {
  const k = KNOWLEDGE_BY_ID[id];
  const p = useProfile();
  const { update } = useApp();
  const award = useAward();
  const [depth, setDepth] = useState<'kurz' | 'mehr'>(p.level === 'entdecker' ? 'kurz' : 'mehr');
  const [part, setPart] = useState<number | null>(null);
  const [answer, setAnswer] = useState(false);
  const fam = FAMILY_OF[id];

  // Besuch zählen; ab fünf erkundeten Instrumenten: Abzeichen
  useEffect(() => {
    update((pr) => ({ ...pr, progress: { ...pr.progress, knowledge: { ...pr.progress.knowledge, [id]: (pr.progress.knowledge[id] ?? 0) + 1 } } }));
    setPart(null);
    setAnswer(false);
  }, [id, update]);
  useEffect(() => {
    if (Object.keys(p.progress.knowledge).length >= 5) award('forscher');
  }, [p.progress.knowledge, award]);

  const tapPart = (i: number) => {
    setPart(i);
    const pt = k.parts[i];
    say(`${pt.name}. ${pt.text}`);
    if (pt.demo) void playNote(k.id, pt.demo.midi, { art: pt.demo.art, dur: 1.2 });
  };

  const fullText = depth === 'kurz' ? k.short : [k.short, ...k.more].join(' ');
  const idx = KNOWLEDGE.findIndex((x) => x.id === id);
  const next = KNOWLEDGE[(idx + 1) % KNOWLEDGE.length];

  return (
    <section className="screen learn logdetail" style={{ ['--fc' as string]: FAMILIES[fam].color }}>
      <div className="bar">
        <Back to="/wissen" label="Logbuch" />
        <h1 className="title">{INSTRUMENT_TITLE[id]}</h1>
        <span className="chip ghost small">{k.family}</span>
        <div className="grow" />
        <Seg<'kurz' | 'mehr'> label="Erklärtiefe" value={depth} onChange={setDepth} options={[['kurz', 'Kurz'], ['mehr', 'Mehr wissen']]} />
      </div>
      <div className="logbody">
        <figure className="logart">
          <InstrumentArt id={id} title={INSTRUMENT_TITLE[id]} />
          <figcaption className="row">
            <a className="chip primary" href={`#/spielen/${id}`}><Icon name="play" />Spielen</a>
            <SayButton text={fullText} label="Alles vorlesen" />
          </figcaption>
        </figure>
        <div className="logtext">
          <p className="lead">{k.short}</p>
          {depth === 'mehr' && k.more.map((t, i) => <p key={i}>{t}</p>)}
          <h2>Tippe auf die Teile</h2>
          <div className="parts" role="list">
            {k.parts.map((pt, i) => (
              <button key={pt.name} role="listitem" className={`partbtn ${part === i ? 'on' : ''}`} onClick={() => tapPart(i)} aria-pressed={part === i}>
                {pt.demo && <Icon name="speaker" />}{pt.name}
              </button>
            ))}
          </div>
          {part !== null && (
            <div className="partinfo" aria-live="polite">
              <b>{k.parts[part].name}</b> {k.parts[part].text}
            </div>
          )}
          {depth === 'mehr' && (
            <dl className="facts">
              {k.facts.map((f) => (
                <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>
              ))}
            </dl>
          )}
          <div className="quiz">
            <b>Rätselfrage:</b> {k.quiz.q}{' '}
            {answer ? <span className="ans">{k.quiz.a}</span> : <button className="chip sm" onClick={() => { setAnswer(true); say(k.quiz.a); }}>Antwort zeigen</button>}
          </div>
          <a className="chip" href={`#/wissen/${next.id}`}>Weiter: {INSTRUMENT_TITLE[next.id]} →</a>
        </div>
      </div>
    </section>
  );
}
