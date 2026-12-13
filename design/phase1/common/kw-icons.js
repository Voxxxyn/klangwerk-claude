/*
 * Klangwerk – gemeinsame Instrumentenformen (selbst gezeichnet, frei verwendbar).
 * Die Varianten färben die Teile über CSS-Klassen unterschiedlich ein:
 *   .ib Korpus  .in Hals/Holz  .id dunkle Teile  .im Metall  .ia Akzent  .is Saiten (Linien)
 */
(() => {
  'use strict';
  const strings = (xs, y1, y2) => xs.map(x => `<line class="is" x1="${x}" x2="${x}" y1="${y1}" y2="${y2}"/>`).join('');
  const harpStrings = () => { let s = ''; for (let i = 0; i < 7; i++) { const x = 37 + i * 5.6; s += `<line class="is" x1="${x}" x2="${x}" y1="${19 + i * 0.6}" y2="${91 - (x - 36) * 1.62}"/>`; } return s; };
  const KEYS = (x0, y0, w, h, n) => { let s = ''; const kw = w / n; for (let i = 0; i < n; i++) s += `<rect class="kw" x="${x0 + i * kw}" y="${y0}" width="${kw - 0.6}" height="${h}" rx="0.6"/>`; for (let i = 0; i < n - 1; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) s += `<rect class="id" x="${x0 + (i + 1) * kw - kw * 0.3}" y="${y0}" width="${kw * 0.6}" height="${h * 0.6}"/>`; return s; };

  const I = {
    gitarre: `<path class="ib" d="M50 34C40 34 35 40 36 47C37 53 40 55 38 58C30 60 28 66 28 72C28 84 38 92 50 92C62 92 72 84 72 72C72 66 70 60 62 58C60 55 63 53 64 47C65 40 60 34 50 34Z"/><rect class="in" x="47" y="8" width="6" height="32"/><path class="id" d="M45 2h10l-1 9h-8z"/><circle class="id" cx="50" cy="61" r="6"/><rect class="id" x="43" y="78" width="14" height="3" rx="1"/>${strings([48, 49.2, 50.4, 51.6], 8, 79)}`,
    geige: `<path class="ib" d="M50 36C58 36 63 40 63 47C63 53 57 55 57 60C57 64 66 66 66 76C66 86 58 92 50 92C42 92 34 86 34 76C34 66 43 64 43 60C43 55 37 53 37 47C37 40 42 36 50 36Z"/><path class="id" d="M48 14h4l1.5 62h-7z"/><circle class="in" cx="50" cy="9" r="4.2"/><rect class="in" x="48.4" y="11" width="3.2" height="7"/><path class="fh" d="M43.5 62q-2.5 6 1 12M56.5 62q2.5 6-1 12"/><rect class="in" x="44.5" y="72" width="11" height="2.2"/><path class="id" d="M48 78h4l1.2 11h-6.4z"/>${strings([49, 49.7, 50.3, 51], 16, 79)}`,
    harfe: `<path class="in" d="M23 16h7v76h-7z"/><path class="in" d="M23 16C38 6 52 26 68 19C76 15 84 18 82 26L77 28C66 32 50 20 30 26Z"/><path class="ib" d="M31 93L44 93L83 27L76 23Z"/><path class="id" d="M19 91h30v6h-30z"/>${harpStrings()}`,
    ebass: `<path class="ib" d="M50 54C41 51 31 55 33 65C34 71 39 72 38 78C36 86 41 95 52 95C64 95 70 87 67 79C65 73 71 70 70 62C70 55 63 54 61 59C58 61 56 54 50 54Z"/><path class="ia" d="M44 60C40 64 42 70 46 72L58 72C62 66 58 60 54 60Z"/><rect class="in" x="47" y="6" width="6" height="56"/><path class="id" d="M45 0h10v9h-10z"/><rect class="id" x="43" y="76" width="14" height="4" rx="1"/>${strings([48.3, 49.5, 50.6, 51.8], 6, 82)}`,
    ukulele: `<path class="ib" d="M50 48C43 48 39 52 40 58C40 62 42 63 41 65C36 67 35 71 35 76C35 85 42 91 50 91C58 91 65 85 65 76C65 71 64 67 59 65C58 63 60 62 60 58C61 52 57 48 50 48Z"/><rect class="in" x="47.5" y="22" width="5" height="30"/><path class="id" d="M46 14h8l-1 9h-6z"/><circle class="id" cx="50" cy="68" r="4.5"/><rect class="id" x="45" y="80" width="10" height="2.5" rx="1"/>${strings([48.6, 49.5, 50.5, 51.4], 22, 81)}`,
    trompete: `<path class="im" d="M58 45C70 43 79 36 93 29L93 71C79 64 70 57 58 55Z"/><path class="im" d="M7 46h52v5h-52z"/><path class="id" d="M2 44h6v9h-6z"/><path class="tube" d="M26 54h30a8 8 0 0 1 0 16h-30a8 8 0 0 1 0-16"/><rect class="im" x="30" y="36" width="6" height="28" rx="1.5"/><rect class="im" x="39" y="36" width="6" height="28" rx="1.5"/><rect class="im" x="48" y="36" width="6" height="28" rx="1.5"/><rect class="ia" x="29.5" y="30" width="7" height="5" rx="2"/><rect class="ia" x="38.5" y="30" width="7" height="5" rx="2"/><rect class="ia" x="47.5" y="30" width="7" height="5" rx="2"/>`,
    floete: `<path class="im" d="M5 55L95 43L96 49L6 61Z"/><ellipse class="id" cx="16" cy="56" rx="3" ry="1.6" transform="rotate(-7 16 56)"/>${[42, 50, 58, 66, 74, 82].map(x => `<circle class="ia" cx="${x}" cy="${57.5 - (x - 5) * 0.133}" r="2.6"/>`).join('')}<rect class="id" x="86" y="44" width="2" height="8" transform="rotate(-7 87 48)"/>`,
    saxophon: `<path class="tube" d="M20 12C26 5 35 6 38 15"/><path class="id" d="M14 10l7-3 2 5-7 3z"/><path class="im" d="M35 14L46 14L50 72C51 80 56 84 62 82C67 80 68 76 67 70L64 50L79 46L81 74C83 88 73 96 60 96C46 96 38 86 37 72Z"/><ellipse class="id" cx="71.5" cy="48" rx="7.6" ry="2.6" transform="rotate(-14 71.5 48)"/>${[24, 32, 40, 48, 56, 64].map((y, i) => `<circle class="ia" cx="${43 + i * 0.4}" cy="${y}" r="2.6"/>`).join('')}`,
    schlagzeug: `<line class="stand" x1="14" y1="34" x2="18" y2="92"/><line class="stand" x1="86" y1="30" x2="82" y2="92"/><ellipse class="im" cx="14" cy="32" rx="13" ry="3"/><ellipse class="im" cx="86" cy="28" rx="13" ry="3"/><circle class="ib" cx="50" cy="70" r="22"/><circle class="head" cx="50" cy="70" r="15"/><path class="ib" d="M26 56h16v14h-16z"/><ellipse class="head" cx="34" cy="56" rx="8" ry="3"/><path class="ib" d="M58 54h18v12h-18z"/><ellipse class="head" cx="67" cy="54" rx="9" ry="3.2"/><path class="ib" d="M33 40h14v11h-14z"/><ellipse class="head" cx="40" cy="40" rx="7" ry="2.6"/><path class="ib" d="M53 40h14v11h-14z"/><ellipse class="head" cx="60" cy="40" rx="7" ry="2.6"/>`,
    xylophon: `<path class="in" d="M8 40L92 52L92 58L8 46Z"/><path class="in" d="M8 74L92 66L92 72L8 80Z"/>${['#e2453c', '#f08c2a', '#f2c718', '#58b04c', '#27b0bf', '#6f5bc8', '#e2559e', '#e2453c'].map((c, i) => { const x = 12 + i * 10, h = 40 - i * 2.6; return `<rect class="bar" style="fill:${c}" x="${x}" y="${60 - h / 2}" width="8" height="${h}" rx="1.5"/>`; }).join('')}<line class="stand" x1="60" y1="18" x2="72" y2="34"/><circle class="id" cx="58" cy="16" r="3.5"/><line class="stand" x1="78" y1="16" x2="80" y2="34"/><circle class="id" cx="77.5" cy="14" r="3.5"/>`,
    klavier: `<path class="ib" d="M12 18h76v40h-76z"/><path class="id" d="M10 14h80v6h-80z"/><path class="ib" d="M12 66h76v14h-76z"/><rect class="in" x="36" y="26" width="28" height="12" rx="1"/>${KEYS(12, 56, 76, 10, 14)}<rect class="id" x="16" y="80" width="5" height="12"/><rect class="id" x="79" y="80" width="5" height="12"/>`,
    synthesizer: `<path class="id" d="M4 38h92v38h-92z"/>${[14, 26, 38, 50].map(x => `<circle class="ia" cx="${x}" cy="47" r="3.6"/>`).join('')}<rect class="im" x="60" y="42" width="30" height="9" rx="1.5"/><path class="wave" d="M62 47c3-5 4 5 7 0s4 5 7 0 4 5 7 0"/>${KEYS(6, 56, 88, 18, 15)}`
  };

  const INSTRUMENTS = [
    { id: 'gitarre', name: 'Gitarre', fam: 'saiten' }, { id: 'geige', name: 'Geige', fam: 'saiten' }, { id: 'harfe', name: 'Harfe', fam: 'saiten' },
    { id: 'ebass', name: 'E-Bass', fam: 'saiten' }, { id: 'ukulele', name: 'Ukulele', fam: 'saiten' },
    { id: 'trompete', name: 'Trompete', fam: 'blaeser' }, { id: 'floete', name: 'Querflöte', fam: 'blaeser' }, { id: 'saxophon', name: 'Saxophon', fam: 'blaeser' },
    { id: 'schlagzeug', name: 'Schlagzeug', fam: 'rhythmus' }, { id: 'xylophon', name: 'Xylophon', fam: 'rhythmus' },
    { id: 'klavier', name: 'Klavier', fam: 'tasten' }, { id: 'synthesizer', name: 'Synthesizer', fam: 'tasten' }
  ];
  const FAMILIES = [
    { id: 'saiten', name: 'Saiten' }, { id: 'blaeser', name: 'Bläser' }, { id: 'rhythmus', name: 'Rhythmus' }, { id: 'tasten', name: 'Tasten' }
  ];

  const A = {
    fuchs: `<path class="a1" d="M18 30L34 62L50 84L66 62L82 30L62 42L50 40L38 42Z"/><path class="a1" d="M18 30L24 8L42 38Z"/><path class="a1" d="M82 30L76 8L58 38Z"/><path class="a3" d="M23 14L26 26L34 32Z"/><path class="a3" d="M77 14L74 26L66 32Z"/><path class="a2" d="M27 46L50 84L43 58Z"/><path class="a2" d="M73 46L50 84L57 58Z"/><circle class="a3" cx="40" cy="51" r="3.4"/><circle class="a3" cx="60" cy="51" r="3.4"/><circle class="a3" cx="50" cy="80" r="3.6"/>`,
    eule: `<path class="a1" d="M22 30L30 14L40 26L60 26L70 14L78 30C86 44 86 74 72 86C62 94 38 94 28 86C14 74 14 44 22 30Z"/><path class="a2" d="M30 70C34 80 42 86 50 86C58 86 66 80 70 70C62 74 38 74 30 70Z"/><circle class="a2" cx="38" cy="46" r="12"/><circle class="a2" cx="62" cy="46" r="12"/><circle class="a3" cx="39" cy="47" r="5"/><circle class="a3" cx="61" cy="47" r="5"/><path class="a4" d="M45 56L55 56L50 66Z"/>`,
    hase: `<ellipse class="a1" cx="38" cy="26" rx="7" ry="22" transform="rotate(-8 38 26)"/><ellipse class="a1" cx="62" cy="26" rx="7" ry="22" transform="rotate(8 62 26)"/><ellipse class="a4" cx="38" cy="28" rx="3" ry="15" transform="rotate(-8 38 28)"/><ellipse class="a4" cx="62" cy="28" rx="3" ry="15" transform="rotate(8 62 28)"/><circle class="a1" cx="50" cy="62" r="26"/><ellipse class="a2" cx="50" cy="72" rx="13" ry="10"/><circle class="a3" cx="41" cy="58" r="3.4"/><circle class="a3" cx="59" cy="58" r="3.4"/><path class="a4" d="M46 67h8l-4 5z"/>`,
    baer: `<circle class="a1" cx="26" cy="30" r="11"/><circle class="a1" cx="74" cy="30" r="11"/><circle class="a2" cx="26" cy="30" r="5"/><circle class="a2" cx="74" cy="30" r="5"/><circle class="a1" cx="50" cy="56" r="30"/><ellipse class="a2" cx="50" cy="68" rx="14" ry="11"/><circle class="a3" cx="39" cy="50" r="3.6"/><circle class="a3" cx="61" cy="50" r="3.6"/><ellipse class="a3" cx="50" cy="63" rx="5" ry="3.6"/>`
  };

  KW.icon = id => `<svg viewBox="0 0 100 100" class="ins ins-${id}" aria-hidden="true">${I[id] || ''}</svg>`;
  KW.avatar = id => `<svg viewBox="0 0 100 100" class="ava ava-${id}" aria-hidden="true">${A[id] || ''}</svg>`;
  KW.INSTRUMENTS = INSTRUMENTS;
  KW.FAMILIES = FAMILIES;
  KW.AVATARS = Object.keys(A);
})();
