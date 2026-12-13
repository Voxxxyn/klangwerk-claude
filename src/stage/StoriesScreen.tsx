import { useEffect, useState } from 'react';
import { useApp, useProfile, withBadge } from '../app/state';
import { navigate } from '../app/router';
import { STORIES, storyInstruments, type Backdrop as BG, type Layer, type Sprite, type Story } from './stories';
import { Back, Loader, SayButton } from '../ui/common';
import { useInstruments } from '../ui/touch';
import { Icon } from '../ui/Icon';
import { Pic } from '../ui/Pics';
import { InstrumentArt } from '../ui/Art';
import { audio } from '../audio/engine';
import { startNote } from '../audio/instruments';
import { PRESETS } from '../audio/synth';
import { say, stopSpeaking } from '../app/speech';

export function playLayers(layers: Layer[], owner = 'story') {
  audio.unlock();
  const t0 = audio.now + 0.05;
  for (const l of layers) {
    const spb = 60 / l.bpm;
    const patch = l.patch ? PRESETS.find((p) => p.name === l.patch) : undefined;
    let t = 0;
    for (const [m, beats, vel] of l.seq) {
      if (m !== null) for (const x of Array.isArray(m) ? m : [m]) {
        startNote(l.inst, x, { when: t0 + t * spb, dur: Math.max(0.08, beats * spb * 0.95), vel: vel ?? 0.75, art: l.art, patch, owner });
      }
      t += beats;
    }
  }
}

export default function StoriesScreen({ id }: { id?: string }) {
  const s = id ? STORIES.find((x) => x.id === id) : undefined;
  return s ? <StoryRun key={s.id} story={s} /> : <StoryList />;
}

function StoryList() {
  const p = useProfile();
  return (
    <section className="screen buehne stories">
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">Klanggeschichten</h1>
        <SayButton text="Such dir eine Geschichte aus. Ich lese sie dir vor, und du machst die Geräusche!" />
      </div>
      <div className="storycovers">
        {STORIES.map((s) => (
          <a key={s.id} className="storycover" href={`#/geschichten/${s.id}`} style={{ ['--sc' as string]: s.color }}
            onPointerDown={() => say(s.title)}>
            <div className="coverart"><Backdrop bg={s.scenes[0].bg} /><Pic id={s.pic} className="coverpic" /></div>
            <b>{s.title}</b>
            {p.progress.stories[s.id] && <span className="tick"><Icon name="check" /></span>}
          </a>
        ))}
      </div>
    </section>
  );
}

function StoryRun({ story }: { story: Story }) {
  const { update, toast } = useApp();
  const load = useInstruments(storyInstruments(story));
  const [i, setI] = useState(0);
  const [solved, setSolved] = useState(false);
  const [bounce, setBounce] = useState<string | null>(null);
  const scene = story.scenes[i];
  const last = i === story.scenes.length - 1;

  useEffect(() => {
    if (!load.ready) return;
    setSolved(!scene.task);
    const t = setTimeout(() => say(scene.text, { force: true }), 300);
    return () => clearTimeout(t);
  }, [i, scene, load.ready]);
  useEffect(() => () => { stopSpeaking(); audio.stopOwner('story'); }, []);

  const tap = (sp: Sprite) => {
    audio.stopOwner('story');
    playLayers(sp.sound);
    setBounce(sp.id);
    window.setTimeout(() => setBounce((b) => (b === sp.id ? null : b)), 600);
    if (sp.id === scene.task && !solved) {
      setSolved(true);
      window.setTimeout(() => say(last ? 'Wunderbar! Das ist das Ende der Geschichte.' : 'Toll! Tippe auf den Pfeil, dann geht es weiter.'), 1800);
    }
  };

  const next = () => {
    audio.stopOwner('story');
    stopSpeaking();
    if (!last) return setI(i + 1);
    update((pr) => withBadge({ ...pr, progress: { ...pr.progress, stories: { ...pr.progress.stories, [story.id]: true } } }, 'erzaehler'));
    toast(`Geschichte „${story.title}“ vertont!`);
    navigate('/geschichten');
  };

  return (
    <section className="screen buehne storyrun full" style={{ ['--sc' as string]: story.color }}>
      <div className="bar">
        <Back to="/geschichten" label="Geschichten" />
        <h1 className="title">{story.title}</h1>
        <SayButton text={scene.text} label="Noch einmal vorlesen" />
        <div className="grow" />
        <div className="storydots" aria-label={`Bild ${i + 1} von ${story.scenes.length}`}>{story.scenes.map((_, n) => <i key={n} className={n < i ? 'done' : n === i ? 'cur' : ''} />)}</div>
      </div>
      {!load.ready ? (load.error ? <div className="panel">Klänge fehlen ({load.error}).</div> : <Loader done={load.done} total={load.total} />) : (
        <div className="scene">
          <Backdrop bg={scene.bg} />
          {scene.sprites.map((sp) => (
            <button key={`${i}-${sp.id}`} className={`sprite ${sp.id === scene.task && !solved ? 'task' : ''} ${bounce === sp.id ? 'bounce' : ''}`}
              style={{ left: `${sp.x}%`, top: `${sp.y}%`, width: `${sp.size}%` }} onPointerDown={() => tap(sp)} aria-label={sp.label}>
              {sp.kind === 'inst' ? <InstrumentArt id={sp.pic} /> : <Pic id={sp.pic} />}
            </button>
          ))}
          {i > 0 && <button className="scenenav prev" onClick={() => { audio.stopOwner('story'); setI(i - 1); }} aria-label="Zurück"><Icon name="back" size={40} /></button>}
          <button className={`scenenav next ${solved ? 'ready' : ''}`} onClick={next} aria-label={last ? 'Geschichte beenden' : 'Weiter'}>
            <Icon name={last ? 'check' : 'next'} size={48} />
          </button>
        </div>
      )}
    </section>
  );
}

/* ---------------- Hintergründe (selbst gezeichnet) ---------------- */
const tree = (x: number, y: number, s: number, c = '#3f8a4a') =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-8" y="0" width="16" height="60" fill="#7d4d28"/><path d="M0-120L-60 10H60z" fill="${c}"/><path d="M0-160L-46-50H46z" fill="${c}" opacity=".9"/></g>`;
const house = (x: number, y: number, c: string) =>
  `<g transform="translate(${x} ${y})"><rect x="-40" y="-60" width="80" height="60" fill="${c}"/><path d="M-50-60L0-100 50-60z" fill="#b8473a"/><rect x="-12" y="-30" width="24" height="30" fill="#5a3b22"/><rect x="-32" y="-48" width="14" height="14" fill="#ffe08a"/><rect x="18" y="-48" width="14" height="14" fill="#ffe08a"/></g>`;

const BACKDROPS: Record<BG, string> = {
  wald: `<defs><linearGradient id="bgw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ea"/><stop offset="1" stop-color="#e9f5d8"/></linearGradient></defs><rect width="1000" height="600" fill="url(#bgw)"/><circle cx="820" cy="110" r="60" fill="#ffe08a"/><path d="M0 430q250-60 500 0t500 0v170H0z" fill="#8cc56a"/>${tree(90, 400, 1.3)}${tree(230, 420, 1)}${tree(900, 410, 1.2, '#2f7a3e')}${tree(760, 440, 0.9)}<path d="M560 520q80-20 160 0t160 10" stroke="#5bbac0" stroke-width="26" fill="none" stroke-linecap="round"/>`,
  'wald-abend': `<defs><linearGradient id="bgwa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6a77d"/><stop offset="1" stop-color="#ffd7a8"/></linearGradient></defs><rect width="1000" height="600" fill="url(#bgwa)"/><circle cx="500" cy="420" r="90" fill="#ffb347" opacity=".8"/><path d="M0 430q250-60 500 0t500 0v170H0z" fill="#5f9a4a"/>${tree(90, 400, 1.3, '#2f6a3a')}${tree(240, 420, 1, '#2f6a3a')}${tree(900, 410, 1.2, '#24582f')}`,
  sonnig: `<rect width="1000" height="600" fill="#bfe6ea"/><path d="M0 440q300-50 600 0t400 0v160H0z" fill="#8cc56a"/>${house(220, 450, '#f2d7a0')}<circle cx="160" cy="120" r="34" fill="#fff"/><circle cx="200" cy="110" r="44" fill="#fff"/><circle cx="245" cy="122" r="32" fill="#fff"/>`,
  sturm: `<defs><linearGradient id="bgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55627a"/><stop offset="1" stop-color="#8e9db0"/></linearGradient></defs><rect width="1000" height="600" fill="url(#bgs)"/><path d="M0 440q300-50 600 0t400 0v160H0z" fill="#5d7e4a"/>${house(220, 450, '#c9b48a')}${tree(820, 430, 1, '#2f5a3a')}`,
  regenbogen: `<rect width="1000" height="600" fill="#cfeef2"/><path d="M0 440q300-50 600 0t400 0v160H0z" fill="#8cc56a"/>${house(200, 450, '#f2d7a0')}<g fill="none" stroke-width="22" opacity=".55"><path d="M260 440a240 240 0 0 1 480 0" stroke="#e2453c"/><path d="M282 440a218 218 0 0 1 436 0" stroke="#f08c2a"/><path d="M304 440a196 196 0 0 1 392 0" stroke="#f2c718"/><path d="M326 440a174 174 0 0 1 348 0" stroke="#58b04c"/><path d="M348 440a152 152 0 0 1 304 0" stroke="#27b0bf"/><path d="M370 440a130 130 0 0 1 260 0" stroke="#6f5bc8"/></g>`,
  land: `<rect width="1000" height="600" fill="#bfe6ea"/><path d="M0 380q200-80 420-10t580-20v250H0z" fill="#a9d483"/><path d="M0 470h1000v130H0z" fill="#8cc56a"/><rect y="520" width="1000" height="14" fill="#6b4a2a"/><g fill="#7d4d28">${Array.from({ length: 20 }, (_, k) => `<rect x="${k * 52}" y="516" width="12" height="22"/>`).join('')}</g>${tree(820, 400, 0.7)}${tree(140, 380, 0.8)}`,
  meer: `<rect width="1000" height="600" fill="#bfe6ea"/><rect y="380" width="1000" height="220" fill="#3f9fb0"/><path d="M0 380q60 14 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0" fill="#5bbac0"/><path d="M0 330h210v70H0z" fill="#d9b47a"/><circle cx="820" cy="110" r="55" fill="#ffe08a"/>`,
  berge: `<rect width="1000" height="600" fill="#cfe4f0"/><path d="M0 470L220 160l160 220 140-260 220 330 120-140 140 160v130H0z" fill="#8a9bb0"/><path d="M220 160l40 60-30-14-20 22-20-16zM520 120l50 76-36-16-22 24-22-20z" fill="#fff"/><path d="M0 480q500-40 1000 0v120H0z" fill="#8cc56a"/>`,
  stadt: `<rect width="1000" height="600" fill="#ffe7b8"/>${house(160, 470, '#f2a07b')}${house(320, 470, '#9ad0c2')}${house(680, 470, '#c7b8e8')}${house(840, 470, '#f2d7a0')}<rect y="470" width="1000" height="130" fill="#d9c7a8"/><g stroke="#e2453c" stroke-width="3">${Array.from({ length: 9 }, (_, k) => `<path d="M${100 + k * 100} 120l50 40" />`).join('')}</g><g>${Array.from({ length: 10 }, (_, k) => `<path d="M${90 + k * 92} 130l16 26 16-26z" fill="${['#e2453c', '#f2c718', '#27b0bf', '#58b04c', '#e2559e'][k % 5]}"/>`).join('')}</g>`,
  nacht: `<defs><linearGradient id="bgn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1b33"/><stop offset="1" stop-color="#2b3c6a"/></linearGradient></defs><rect width="1000" height="600" fill="url(#bgn)"/><g fill="#fff">${Array.from({ length: 40 }, (_, k) => `<circle cx="${(k * 137) % 1000}" cy="${(k * 71) % 330}" r="${1 + (k % 3)}" opacity="${0.4 + (k % 5) / 10}"/>`).join('')}</g><path d="M0 460q250-50 500 0t500 0v140H0z" fill="#1d3a33"/>${tree(150, 440, 1.2, '#16302a')}${tree(860, 450, 1, '#16302a')}${house(560, 470, '#3a3550')}`,
  buehne: `<rect width="1000" height="600" fill="#3a1f2a"/><path d="M0 0h1000v80q-250 40-500 0T0 80z" fill="#8a1f2e"/><path d="M0 0h120v600H0zM880 0h120v600H880z" fill="#a3283a"/><ellipse cx="500" cy="560" rx="460" ry="80" fill="#7d4d28"/><path d="M40 480h920l-60 120H100z" fill="#9b6b3c"/><g fill="#ffe08a" opacity=".18"><path d="M300 0l-120 520h240zM700 0l-120 520h240z"/></g>`,
};

function Backdrop({ bg }: { bg: BG }) {
  return <svg className="backdrop" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BACKDROPS[bg] }} />;
}
