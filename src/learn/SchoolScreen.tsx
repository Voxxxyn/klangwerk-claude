import { useProfile } from '../app/state';
import { GAMES, type GameSkill } from './games/games';
import { LESSONS } from './lessons';
import { Back, SayButton, Stars } from '../ui/common';
import { Icon } from '../ui/Icon';
import { Pic } from '../ui/Pics';

const SKILLS: { id: GameSkill; title: string; pic: string; desc: string }[] = [
  { id: 'ohr', title: 'Gehörbildung', pic: 'vogel', desc: 'Hören, vergleichen, erkennen' },
  { id: 'rhythmus', title: 'Rhythmustraining', pic: 'trommel', desc: 'Klopfen, klatschen, im Takt bleiben' },
  { id: 'noten', title: 'Notenlesen', pic: 'hoch', desc: 'Noten finden und spielen' },
  { id: 'kreativ', title: 'Erfinden', pic: 'viele', desc: 'Eigene Musik bauen – ohne Richtig und Falsch' },
];

const GAME_PIC: Record<string, string> = {
  instrumente: 'ohr', hochtief: 'vogel', familien: 'drei', melodie: 'viele', rhythmus: 'trommel', notentasten: 'hoch',
  tempo: 'hase', kurzlang: 'lang', akkorde: 'drei', durmoll: 'sonne', ergaenzen: 'zwei', rhythmusbauen: 'trommel',
};

export default function SchoolScreen() {
  const p = useProfile();
  const done = LESSONS.filter((l) => p.progress.lessons[l.id]?.done).length;
  const nextLesson = LESSONS.find((l) => !p.progress.lessons[l.id]?.done) ?? LESSONS[0];
  const resume = p.progress.lessons[nextLesson.id];

  return (
    <section className="screen learn school">
      <div className="bar">
        <Back to="/" label="Karte" />
        <h1 className="title">Musikschule</h1>
        <SayButton text="Willkommen in der Musikschule! Hier gibt es Spiele, Musikstunden, Lieder und alles über Instrumente. Tippe einfach etwas an." />
      </div>

      <div className="schoolhero">
        <a className="lessoncard" href={`#/stunde/${nextLesson.id}`} style={{ ['--gc' as string]: nextLesson.color }}>
          <span className="kicker">{resume && !resume.done && resume.step > 0 ? 'Weitermachen' : 'Nächste Musikstunde'}</span>
          <b>{LESSONS.indexOf(nextLesson) + 1}. {nextLesson.title}</b>
          <span>{nextLesson.goal}</span>
          <span className="lessonmeter"><i style={{ width: `${(done / LESSONS.length) * 100}%` }} /></span>
          <small>{done} von {LESSONS.length} Stunden geschafft</small>
        </a>
        <nav className="schooldoors" aria-label="Bereiche">
          <a className="door d-lieder" href="#/lieder"><Icon name="note" size={34} /><b>Lieder</b><span>{p.songbook.length ? `${p.songbook.length} im Liederbuch` : 'Mitspielen & üben'}</span></a>
          <a className="door d-theorie" href="#/theorie"><Icon name="book" size={34} /><b>Theorie</b><span>Noten, Takt, Akkorde</span></a>
          <a className="door d-wissen" href="#/wissen"><Icon name="scope" size={34} /><b>Instrumente</b><span>Logbuch</span></a>
        </nav>
      </div>

      <h2 className="sectiontitle">Musikstunden</h2>
      <ol className="lessonstrip">
        {LESSONS.map((l, i) => {
          const pr = p.progress.lessons[l.id];
          return (
            <li key={l.id}>
              <a href={`#/stunde/${l.id}`} className={`lessonchip ${pr?.done ? 'done' : ''}`} style={{ ['--gc' as string]: l.color }}>
                <span className="num">{pr?.done ? <Icon name="check" /> : i + 1}</span>
                <span>{l.title}</span>
              </a>
            </li>
          );
        })}
      </ol>

      <h2 className="sectiontitle">Lernspiele</h2>
      <div className="skillrows">
        {SKILLS.map((s) => {
          const games = GAMES.filter((g) => g.skill === s.id);
          return (
            <div key={s.id} className="skillrow">
              <div className="skillhead"><Pic id={s.pic} /><div><b>{s.title}</b><span>{s.desc}</span></div></div>
              <div className="gametiles">
                {games.map((g) => {
                  const pr = p.progress.games[g.id];
                  return (
                    <a key={g.id} className="gametile" href={`#/spiel/${g.id}`} style={{ ['--gc' as string]: g.color }}>
                      <Pic id={GAME_PIC[g.id] ?? 'viele'} />
                      <b>{g.title}</b>
                      {pr ? <Stars n={pr.stars} /> : <span className="new">neu</span>}
                    </a>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small schoolnote">Alle Spiele und Stunden sind ohne Zeitdruck und auf jeder Stufe offen. Die Stufe oben rechts ändert nur, wie schwer die Aufgaben sind.</p>
    </section>
  );
}
