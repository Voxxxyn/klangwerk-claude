import { useEffect, type ReactNode } from 'react';
import { colorOf, isBlack, shapeOf } from '../music/theory';
import { Icon } from './Icon';
import { say } from '../app/speech';

export function NoteDot({ midi, size = 22, className = '' }: { midi: number; size?: number; className?: string }) {
  return (
    <span
      className={`nd ${isBlack(midi) ? 'sharp' : ''} ${className}`}
      data-shape={shapeOf(midi)}
      style={{ ['--c' as any]: colorOf(midi), ['--s' as any]: `${size}px` }}
      aria-hidden="true"
    />
  );
}

export function Back({ to, label }: { to: string; label: string }) {
  return (
    <a className="back" href={`#${to}`}>
      <Icon name="back" />
      {label}
    </a>
  );
}

export function SayButton({ text, label = 'Vorlesen' }: { text: string; label?: string }) {
  return (
    <button className="say" onClick={() => say(text, { force: true })} aria-label={label} title={label}>
      <Icon name="speaker" />
    </button>
  );
}

export function Sheet({ title, onClose, children, center = false }: { title: string; onClose(): void; children: ReactNode; center?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="sheetov" onPointerDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`sheetbox ${center ? 'center' : ''}`}>
        <div className="sheethead">
          <h2>{title}</h2>
          <button className="round" onClick={onClose} aria-label="Schließen">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="stars" aria-label={`${n} von ${of} Sternen`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < n ? 'on' : ''} />
      ))}
    </span>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange(v: T): void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Loader({ done, total, label = 'Klänge werden geladen' }: { done: number; total: number; label?: string }) {
  return (
    <div className="loader" role="status">
      <span>{label} …</span>
      <span className="barbox">
        <i style={{ width: `${total ? (done / total) * 100 : 10}%` }} />
      </span>
    </div>
  );
}

export function fmtBytes(b: number) {
  if (b < 1024 * 1024) return `${(b / 1024).toLocaleString('de-DE', { maximumFractionDigits: 0 })} KB`;
  return `${(b / 1024 / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;
}
