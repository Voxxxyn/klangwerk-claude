import { useEffect, useMemo, useRef, useState } from 'react';
import { navigate } from '../app/router';
import { previewNote, type InstrumentId } from '../audio/instruments';
import { say } from '../app/speech';
import { useApp, withBadge } from '../app/state';

type Isle = {
  id: string; name: string; sub: string; to: string; land: [number, number, number]; port: [number, number, number];
  ship?: boolean; small?: boolean; sound?: InstrumentId; art: string;
};

const keys = (() => {
  let s = '';
  for (let i = 0; i < 11; i++) s += `<rect x="${-110 + i * 20}" y="-14" width="19" height="44" rx="3" fill="#fffaf0" stroke="#3a2a40" stroke-width="2"/>`;
  [0, 1, 3, 4, 5, 7, 8].forEach((i) => (s += `<rect x="${-96 + i * 20}" y="-14" width="11" height="26" rx="2" fill="#2b2433"/>`));
  return s;
})();
const harpStr = (() => {
  let s = '';
  for (let x = -50; x <= 62; x += 14) {
    const t = -160 + (x + 70) * 0.27;
    const b = 20 - (x + 60);
    s += `<line x1="${x}" x2="${x}" y1="${t + 8}" y2="${b - 4}" stroke="#fff3d6" stroke-width="2.4"/>`;
  }
  return s;
})();

const ISLES: Isle[] = [
  { id: 'tasten', name: 'Tasten-Berg', sub: 'Klavier · Synthesizer', to: '/insel/tasten', land: [330, 330, 1.05], port: [270, 330, 1], sound: 'klavier', art: `<path d="M-120 10L-40-170 0-120 40-190 130 10Z" fill="var(--lilac)"/><path d="M-40-170L0-120 40-190 130 10H40Z" fill="#000" opacity=".12"/><path d="M-62-122L-40-170-22-140-34-132ZM22-152L40-190 62-142 48-150 38-138Z" fill="#fff"/><g>${keys}</g><circle class="win" cx="-70" cy="-40" r="7"/>` },
  { id: 'saiten', name: 'Saiten-Hain', sub: 'Gitarre · Geige · Harfe …', to: '/insel/saiten', land: [800, 280, 1.1], port: [730, 300, 1], sound: 'harfe', art: `<path d="M-82 22h22v-186h-22z" fill="#8a552c"/><path d="M-82-164C-30-200 30-130 92-158L96-140C40-112-20-176-60-146Z" fill="#8a552c"/><path d="M-60 22L-36 22L96-140 82-150Z" fill="#a8693a"/>${harpStr}<circle cx="-70" cy="-182" r="34" fill="var(--coral)"/><circle cx="-24" cy="-196" r="30" fill="#f39a6f"/><circle cx="26" cy="-176" r="32" fill="var(--coral)"/><circle cx="74" cy="-186" r="28" fill="#f39a6f"/><circle cx="120" cy="-10" r="16" fill="var(--grass2)"/><circle cx="-130" cy="-6" r="13" fill="var(--grass2)"/>` },
  { id: 'blaeser', name: 'Bläser-Bucht', sub: 'Trompete · Flöte · Saxophon', to: '/insel/blaeser', land: [1290, 330, 1], port: [270, 690, 1], sound: 'trompete', art: `<g class="nt"><path class="beam" transform="translate(0 -168)" d="M0 0L520-90 520 90Z"/></g><path d="M-30 10L-18-150H18L30 10Z" fill="#fffaf0"/><path d="M-27.5-25L27.5-25 25.3-60H-25.3ZM-23-95L23-95 21-125H-21Z" fill="var(--coral)"/><rect x="-24" y="-186" width="48" height="36" rx="6" class="win"/><path d="M-30-186L0-222 30-186Z" fill="var(--sun)"/><path d="M22-178L74-204V-146L22-160Z" fill="var(--sun)"/><ellipse cx="74" cy="-175" rx="8" ry="29" fill="#c99631"/><rect x="60" y="-40" width="60" height="40" fill="#fffaf0"/><path d="M54-40L90-66 126-40Z" fill="var(--terra)"/><rect class="win" x="80" y="-28" width="16" height="16"/>` },
  { id: 'rhythmus', name: 'Trommel-Vulkan', sub: 'Schlagzeug · Xylophon', to: '/insel/rhythmus', land: [380, 750, 1], port: [730, 680, 1], sound: 'schlagzeug', art: `<path d="M-140 20L-56-118H56L140 20Z" fill="var(--terra)"/><path d="M0-118H56L140 20H30Z" fill="#000" opacity=".12"/><path d="M-60-116H60L64-100H-64Z" fill="#e2453c"/><path d="M-58-108l12 8 12-8 12 8 12-8 12 8 12-8 12 8 12-8" fill="none" stroke="#fff" stroke-width="3"/><ellipse cx="0" cy="-118" rx="58" ry="15" fill="#fbf3df"/><circle class="puff" cx="0" cy="-160" r="22"/><circle class="puff" style="animation-delay:.3s" cx="26" cy="-200" r="17"/><circle class="puff" style="animation-delay:.6s" cx="-8" cy="-236" r="13"/>` },
  { id: 'schule', name: 'Sternwarte', sub: 'Musikschule', to: '/schule', land: [820, 720, 0.92], port: [270, 1040, 0.95], sound: 'xylophon', art: `<rect x="-58" y="-60" width="116" height="70" fill="#fffaf0"/><path d="M-62-60A62 62 0 0 1 62-60Z" fill="#dfe7ee"/><path d="M-8-118L8-118 6-60H-6Z" fill="#2f4a62"/><rect x="2" y="-124" width="80" height="18" rx="6" transform="rotate(-28 2 -124)" fill="#2f4a62"/><rect class="win" x="-40" y="-40" width="18" height="24" rx="9"/><rect class="win" x="22" y="-40" width="18" height="24" rx="9"/><path d="M-10 10V-16a10 10 0 0 1 20 0V10Z" fill="#7d4d28"/><g class="nt"><path d="M110-150l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fff4cf"/><path d="M-120-110l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff4cf"/></g>` },
  { id: 'studio', name: 'Klangschiff', sub: 'Musikstudio', to: '/studio', land: [1270, 760, 0.95], port: [730, 1040, 0.95], ship: true, sound: 'synthesizer', art: `<path d="M-160-10H160L118 52H-118Z" fill="#9c5f30"/><path d="M-160-10H160L150 6H-150Z" fill="#7d4d28"/><circle class="win" cx="-80" cy="20" r="9"/><circle class="win" cx="-30" cy="20" r="9"/><circle class="win" cx="20" cy="20" r="9"/><circle class="win" cx="70" cy="20" r="9"/><path d="M-4-226V-10" stroke="#5a361b" stroke-width="8"/><path d="M4-212V-30H128Z" fill="#fff6e6"/><path d="M-10-200V-30H-118Z" fill="#fbe4c6"/><path d="M62-120a12 9 0 1 1-6-8V-170l26 8v12l-20-6Z" fill="var(--coral)"/><path d="M-4-226L40-214-4-202Z" fill="var(--coral)"/>` },
  { id: 'orchester', name: 'Muschelbühne', sub: 'Orchester & Duett', to: '/orchester', land: [1490, 560, 0.62], port: [180, 1310, 0.6], small: true, sound: 'geige', art: `<path d="M-100 10A100 100 0 0 1 100 10Z" fill="#f6c6b6"/><path d="M0 10L-88-36M0 10L-56-74M0 10L0-90M0 10L56-74M0 10L88-36" stroke="#e2967e" stroke-width="6"/><rect x="-110" y="6" width="220" height="16" rx="6" fill="#d39a7c"/>` },
  { id: 'geschichten', name: 'Erzählhöhle', sub: 'Klanggeschichten', to: '/geschichten', land: [110, 560, 0.62], port: [500, 1310, 0.6], small: true, sound: 'floete', art: `<path d="M-100 10C-100-80-40-120 10-120C70-120 110-70 100 10Z" fill="#8f8a80"/><path d="M-30 10C-30-40 30-40 30 10Z" fill="#2b2a2a"/><circle class="win" cx="0" cy="-12" r="6"/><path d="M40-60l10-4 4-10 4 10 10 4-10 4-4 10-4-10z" fill="#fff4cf" opacity=".9"/>` },
  { id: 'pass', name: 'Leuchtboje', sub: 'Pass & Liederbuch', to: '/pass', land: [1510, 880, 0.5], port: [820, 1310, 0.6], small: true, art: `<path d="M-40 10L-24-110H24L40 10Z" fill="#fffaf0"/><path d="M-34-40H34L30-70H-30Z" fill="var(--coral)"/><circle class="win" cx="0" cy="-124" r="18"/><path d="M-60 10H60" stroke="#7d4d28" stroke-width="10" stroke-linecap="round"/>` },
];

function background(W: number, H: number) {
  let waves = '';
  let stars = '';
  for (let i = 0; i < 26; i++) {
    const x = ((i * 263) % (W - 100)) + 40;
    const y = ((i * 389) % (H - 100)) + 60;
    waves += `<path class="wave" style="animation-delay:-${i % 7}s" d="M${x} ${y}q14-10 28 0t28 0"/>`;
  }
  for (let i = 0; i < 60; i++) stars += `<circle class="star" cx="${(i * 197) % W}" cy="${(i * 131) % (H * 0.42)}" r="${1.4 + (i % 3)}" style="animation-delay:-${i % 5}s"/>`;
  return (
    waves +
    `<g class="dy"><path class="cloud" d="M100 120a40 40 0 0 1 70-20 34 34 0 0 1 60 18 26 26 0 0 1 0 42h-130a30 30 0 0 1 0-40z"/><path class="cloud" style="animation-delay:-18s" d="M100 70a30 30 0 0 1 52-16 26 26 0 0 1 46 14 20 20 0 0 1 0 32h-98a22 22 0 0 1 0-30z"/>
     <path d="M${W - 220} 120q10-10 20 0q10-10 20 0" stroke="#24525e" stroke-width="4" fill="none"/><path d="M${W - 170} 90q8-8 16 0q8-8 16 0" stroke="#24525e" stroke-width="4" fill="none"/></g>
     <g class="nt">${stars}<circle cx="${W - 140}" cy="110" r="46" fill="#fff4cf"/><circle cx="${W - 120}" cy="96" r="40" fill="var(--sea)"/></g>`
  );
}

export function MapScreen() {
  const { profile, update } = useApp();
  const [portrait, setPortrait] = useState(() => innerHeight > innerWidth * 1.05);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const h = () => setPortrait(innerHeight > innerWidth * 1.05);
    addEventListener('resize', h);
    return () => removeEventListener('resize', h);
  }, []);
  const [W, H] = portrait ? [1000, 1500] : [1600, 1000];
  const bg = useMemo(() => background(W, H), [W, H]);

  const open = (isle: Isle, el: Element) => {
    if (isle.sound) void previewNote(isle.sound, undefined, 0.6);
    say(isle.name);
    if (['tasten', 'saiten', 'blaeser', 'rhythmus'].includes(isle.id) && profile && !profile.progress.isles.includes(isle.id)) {
      update((p) => {
        const isles = [...p.progress.isles, isle.id];
        const n = { ...p, progress: { ...p.progress, isles } };
        return isles.length >= 4 ? withBadge(n, 'weltreise') : n;
      });
    }
    const r = el.getBoundingClientRect();
    setZoom({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setTimeout(() => navigate(isle.to), 430);
  };

  return (
    <section className="screen full mapscreen" aria-label="Weltkarte">
      <svg
        ref={svgRef}
        className={`map ${zoom ? 'zoom' : ''}`}
        style={zoom ? { transformOrigin: `${zoom.x}px ${zoom.y}px` } : undefined}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Inselkarte"
      >
        <defs>
          <radialGradient id="beam" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(520)">
            <stop offset="0" stopColor="#fff2b0" stopOpacity=".75" />
            <stop offset="1" stopColor="#fff2b0" stopOpacity="0" />
          </radialGradient>
          <path id="blob" d="M-185 15C-190-45-100-85 0-82C110-86 190-45 186 12C183 62 100 88 0 86C-105 88-182 64-185 15Z" />
          <path id="blob2" d="M-160 0C-162-48-88-76 0-74C96-77 165-44 162-2C158 36 92 52 0 50C-92 52-158 38-160 0Z" />
        </defs>
        <g dangerouslySetInnerHTML={{ __html: bg }} />
        {ISLES.map((i) => {
          const [x, y, s] = portrait ? i.port : i.land;
          return (
            <g
              key={i.id}
              className="isle"
              tabIndex={0}
              role="link"
              aria-label={`${i.name}: ${i.sub}`}
              transform={`translate(${x} ${y}) scale(${s})`}
              onClick={(e) => open(i, e.currentTarget)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open(i, e.currentTarget))}
            >
              <g className={i.ship ? 'ship' : ''}>
                <g className="lift">
                  {i.ship ? (
                    <ellipse rx="200" ry="40" cy="50" className="shoal" />
                  ) : (
                    <>
                      <ellipse rx="215" ry="105" cy="10" className="shoal" />
                      <use href="#blob" className="sand2" y="10" />
                      <use href="#blob" className="sand" />
                      <use href="#blob2" className="grass" />
                    </>
                  )}
                  <g dangerouslySetInnerHTML={{ __html: i.art }} />
                  <g transform={`translate(0 ${i.ship ? 112 : 98})`}>
                    <rect x={i.small ? -150 : -110} y="-28" width={i.small ? 300 : 220} height={i.small ? 84 : 60} rx="12" className="plank" />
                    <text className="signtx" y={i.small ? -4 : 2} style={i.small ? { fontSize: 36 } : undefined}>{i.name}</text>
                    {i.small && <text className="signsub" y="34" style={{ fontSize: 24 }}>{i.sub}</text>}
                  </g>
                </g>
              </g>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
