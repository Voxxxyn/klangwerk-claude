import { ART, AVATAR_ART } from './artData';

const EXTRA_ART: Record<string, string> = {
  cello: `<path class="ib" d="M50 30C60 30 66 35 66 43C66 50 59 52 59 58C59 63 70 66 70 78C70 90 60 97 50 97C40 97 30 90 30 78C30 66 41 63 41 58C41 52 34 50 34 43C34 35 40 30 50 30Z"/><path class="id" d="M48 6h4l1.5 74h-7z"/><circle class="in" cx="50" cy="4" r="3.6"/><path class="fh" d="M42 62q-3 7 1 14M58 62q3 7-1 14"/><rect class="id" x="44" y="82" width="12" height="3" rx="1"/><line class="is" x1="49" x2="49" y1="8" y2="84"/><line class="is" x1="51" x2="51" y1="8" y2="84"/><path class="id" d="M49 97l1 3 1-3z"/>`,
  klarinette: `<path class="id" d="M46 6h8v76h-8z"/><path class="id" d="M44 82h12l6 14h-24z"/><path class="ia" d="M47 2h6v6h-6z"/>${[20, 28, 36, 46, 54, 62, 70].map((y) => `<circle class="im" cx="50" cy="${y}" r="2.2"/>`).join('')}<rect class="im" x="45" y="16" width="10" height="1.6"/><rect class="im" x="45" y="42" width="10" height="1.6"/>`,
  horn: `<circle class="im" cx="46" cy="52" r="26" fill="none"/><circle class="tube" cx="46" cy="52" r="26"/><circle class="tube" cx="46" cy="52" r="18"/><path class="im" d="M62 70C70 76 80 84 92 86L92 98C76 96 64 88 56 76Z"/><path class="tube" d="M20 52C10 50 6 44 8 38"/><rect class="im" x="40" y="44" width="5" height="16" rx="1"/><rect class="im" x="47" y="44" width="5" height="16" rx="1"/><rect class="im" x="54" y="44" width="5" height="16" rx="1"/>`,
  orchester: `<path class="in" d="M10 80L50 20L90 80Z" opacity=".25"/><circle class="ia" cx="50" cy="40" r="6"/><path class="id" d="M50 46v24M38 56l12-6 12 6"/>`,
};

const EXTRA_AVATAR: Record<string, string> = {
  wal: `<path class="a1" d="M14 58C14 38 32 28 54 30C72 32 84 42 86 54L96 44C98 56 94 64 88 66C90 72 88 80 82 82C72 90 56 92 40 88C24 84 14 72 14 58Z"/><path class="a2" d="M22 66C32 78 56 82 76 72C70 82 56 86 42 84C32 82 24 76 22 66Z"/><circle class="a3" cx="34" cy="52" r="4"/><path class="a4" d="M46 28C44 20 48 12 54 10M50 28C52 20 58 16 64 16" fill="none" stroke-width="3" stroke-linecap="round"/>`,
  igel: `<path class="a1" d="M18 70L10 56L20 52L12 40L24 38L20 26L32 28L32 16L42 22L46 10L54 20L62 12L64 24L76 20L74 32L86 32L80 44L90 50L80 56L86 68Z"/><ellipse class="a2" cx="52" cy="68" rx="30" ry="22"/><circle class="a3" cx="42" cy="62" r="3.6"/><circle class="a3" cx="62" cy="62" r="3.6"/><circle class="a3" cx="52" cy="74" r="4.6"/><circle class="a4" cx="34" cy="72" r="4"/><circle class="a4" cx="70" cy="72" r="4"/>`,
};

/** Gemeinsame Verläufe für die realistische Darstellung (einmal pro Seite eingebunden). */
export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gWood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e09a4d" /><stop offset=".5" stopColor="#a5541f" /><stop offset="1" stopColor="#6a2f12" /></linearGradient>
        <linearGradient id="gWoodD" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5a3018" /><stop offset="1" stopColor="#2e170b" /></linearGradient>
        <linearGradient id="gSpruce" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3d9a4" /><stop offset="1" stopColor="#c99a5b" /></linearGradient>
        <linearGradient id="gBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fbe6a2" /><stop offset=".45" stopColor="#d1a23f" /><stop offset="1" stopColor="#7d5916" /></linearGradient>
        <linearGradient id="gSilver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#c4c9cf" /><stop offset="1" stopColor="#7d858e" /></linearGradient>
        <linearGradient id="gEbony" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b302a" /><stop offset="1" stopColor="#0f0b09" /></linearGradient>
        <radialGradient id="gHead" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#fbf8f1" /><stop offset="1" stopColor="#ddd4c2" /></radialGradient>
        <radialGradient id="gCym" cx=".45" cy=".4" r=".6"><stop offset="0" stopColor="#f7dc8f" /><stop offset=".55" stopColor="#c9952e" /><stop offset="1" stopColor="#8a6116" /></radialGradient>
        <radialGradient id="gShell" cx=".5" cy=".3" r=".8"><stop offset="0" stopColor="#ef8a68" /><stop offset="1" stopColor="#a8402a" /></radialGradient>
        <linearGradient id="gRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e2583c" /><stop offset="1" stopColor="#8e2618" /></linearGradient>
      </defs>
    </svg>
  );
}

export function InstrumentArt({ id, className = '', title, real = true }: { id: string; className?: string; title?: string; real?: boolean }) {
  const body = ART[id] ?? EXTRA_ART[id] ?? '';
  return (
    <svg
      viewBox="0 0 100 100"
      className={`ins ins-${id} ${real ? 'real' : 'flat'} ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
}

export const AVATARS = ['fuchs', 'eule', 'hase', 'baer', 'wal', 'igel'] as const;
export const AVATAR_NAMES: Record<string, string> = { fuchs: 'Fuchs', eule: 'Eule', hase: 'Hase', baer: 'Bär', wal: 'Wal', igel: 'Igel' };

export function Avatar({ id, className = '' }: { id: string; className?: string }) {
  return <svg viewBox="0 0 100 100" className={`ava ava-${id} ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: AVATAR_ART[id] ?? EXTRA_AVATAR[id] ?? '' }} />;
}
