import { useState } from 'react';
import { FAMILIES, type FamilyId } from '../app/catalog';
import { INSTRUMENTS, signature, prepare } from '../audio/instruments';
import { InstrumentArt } from '../ui/Art';
import { Back, SayButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { say } from '../app/speech';
import { useApp } from '../app/state';

export function FamilyScreen({ fam }: { fam: FamilyId }) {
  const f = FAMILIES[fam] ?? FAMILIES.saiten;
  const [pop, setPop] = useState<string | null>(null);
  const { profile } = useApp();
  const listen = async (id: (typeof f.instruments)[number]) => {
    setPop(id);
    setTimeout(() => setPop(null), 300);
    say(INSTRUMENTS[id].name);
    await prepare(id);
    signature(id);
  };
  return (
    <section className="screen family" aria-label={f.name}>
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">{f.name}</h1>
        <SayButton text={`${f.name}. ${f.intro} Hier wohnen: ${f.instruments.map((i) => INSTRUMENTS[i].name).join(', ')}.`} />
        <div className="grow" />
        <nav className="famtabs" aria-label="Inseln">
          {(Object.keys(FAMILIES) as FamilyId[]).map((k) => (
            <a key={k} href={`#/insel/${k}`} aria-current={k === fam ? 'page' : undefined} style={{ ['--c' as any]: FAMILIES[k].color }}>
              <i />
              {FAMILIES[k].world}
            </a>
          ))}
        </nav>
      </div>
      <div className="stage">
        {f.instruments.map((id) => (
          <div className="stand" key={id}>
            <button className={`ins-b ${pop === id ? 'pop' : ''}`} onClick={() => void listen(id)} aria-label={`${INSTRUMENTS[id].name} anhören`}>
              <InstrumentArt id={id} />
            </button>
            <span className="sign">
              {INSTRUMENTS[id].name}
              {profile?.stamps.includes(id) ? ' ✓' : ''}
            </span>
            <div className="acts">
              <a className="go" href={`#/spielen/${id}`} onPointerDown={() => void prepare(id).catch(() => undefined)}>
                <Icon name="play" fill /> Spielen
              </a>
              <a className="info" href={`#/wissen/${id}`} aria-label={`${INSTRUMENTS[id].name} im Logbuch`}>
                <Icon name="book" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
