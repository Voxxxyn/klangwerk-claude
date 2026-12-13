import { useMemo, useRef } from 'react';
import { colorOf, helmholtz, isBlack, noteName, shapeOf, SOLFEGE, pc } from '../music/theory';
import { useSurface } from '../ui/touch';

export interface KeyboardProps {
  from: number;
  to: number;
  colors?: boolean;
  names?: boolean;
  naming?: 'de' | 'solmisation';
  octaveMarks?: boolean;
  /** Tasten, die hervorgehoben werden sollen (Lernhilfe: „nächste Taste“) */
  next?: number[];
  /** gerade gespielte Tasten (von außen, z. B. Vorspielen) */
  lit?: number[];
  /** Akkordmarkierungen */
  marks?: number[];
  onDown(midi: number, vel: number): void;
  onUp(midi: number): void;
  glide?: boolean;
  className?: string;
  label?: string;
}

/**
 * Klaviatur mit Mehrfinger-Bedienung. Anschlagstärke: je weiter unten auf der
 * Taste angetippt wird, desto lauter (wie beim echten Klavier vorn kräftiger).
 */
export function Keyboard(p: KeyboardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const keys = useMemo(() => {
    const out: number[] = [];
    for (let m = p.from; m <= p.to; m++) out.push(m);
    return out;
  }, [p.from, p.to]);
  const whites = keys.filter((m) => !isBlack(m));
  const ww = 100 / whites.length;
  const cb = useRef(p);
  cb.current = p;
  useSurface(ref, {
    glide: p.glide ?? true,
    down(el, e) {
      const m = Number((el as HTMLElement).dataset.m);
      const r = el.getBoundingClientRect();
      const y = (e.clientY - r.top) / r.height;
      const vel = Math.min(1, Math.max(0.3, 0.45 + y * 0.6));
      cb.current.onDown(m, vel);
      return m;
    },
    up(m) {
      cb.current.onUp(m);
    },
  });
  const label = (m: number) => {
    if (!p.names) return null;
    if (p.naming === 'solmisation') return SOLFEGE[pc(m)];
    return p.octaveMarks ? helmholtz(m) : noteName(m);
  };
  const next = new Set(p.next ?? []);
  const lit = new Set(p.lit ?? []);
  const marks = new Set(p.marks ?? []);
  return (
    <div ref={ref} className={`kbd play-surface ${p.className ?? ''}`} role="group" aria-label={p.label ?? 'Klaviatur'}>
      {keys.map((m) => {
        const black = isBlack(m);
        let left = 0;
        if (black) {
          const wi = whites.filter((w) => w < m).length;
          left = wi * ww - ww * 0.31;
        }
        const cls = `k ${black ? 'b' : 'w'} ${next.has(m) ? 'next' : ''} ${lit.has(m) ? 'on lit' : ''} ${marks.has(m) ? 'mark' : ''}`;
        return (
          <div
            key={m}
            data-hit
            data-m={m}
            className={cls}
            style={black ? { left: `${left}%`, width: `${ww * 0.62}%` } : { width: `${ww}%` }}
            role="button"
            aria-label={helmholtz(m)}
          >
            {p.colors && <span className={`nd ${black ? 'sharp' : ''}`} data-shape={shapeOf(m)} style={{ ['--c' as any]: colorOf(m) }} />}
            {label(m) && <span className="nm">{label(m)}</span>}
          </div>
        );
      })}
    </div>
  );
}
