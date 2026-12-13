import { colorOf, staffStep, helmholtz } from '../music/theory';

export interface StaffNote {
  midi: number | null; // null = Pause
  beats?: number;
  active?: boolean;
  done?: boolean;
  lyric?: string;
}

const LINE = 12; // Linienabstand
const TOP = 46;

function noteY(step: number) {
  // step 0 = unterste Linie (e'), unterste Linie bei y = TOP + 4*LINE
  return TOP + 4 * LINE - step * (LINE / 2);
}

function glyphFor(beats: number) {
  if (beats >= 4) return 'whole';
  if (beats >= 2) return 'half';
  if (beats >= 1) return 'quarter';
  if (beats >= 0.5) return 'eighth';
  return 'sixteenth';
}

const REST: Record<string, string> = { whole: '𝄻', half: '𝄼', quarter: '𝄽', eighth: '𝄾', sixteenth: '𝄿' };

/**
 * Notenzeile im Violinschlüssel (SVG). Farbige Notenköpfe optional (Lernhilfe),
 * Hilfslinien, Kreuze, Notenwerte (ganze bis Sechzehntel), Pausen, Liedtext.
 */
export function Staff({
  notes, colors = true, names = false, width, height = 150, timeSig, compact = false, className = '', transpose = 0,
}: {
  notes: StaffNote[]; colors?: boolean; names?: boolean; width?: number; height?: number; timeSig?: [number, number]; compact?: boolean; className?: string; transpose?: number;
}) {
  const start = timeSig ? 96 : 70;
  const gap = compact ? 34 : 46;
  const w = width ?? start + Math.max(4, notes.length) * gap + 20;
  const lines = [0, 1, 2, 3, 4].map((i) => TOP + i * LINE);
  return (
    <svg className={`staff ${className}`} viewBox={`0 0 ${w} ${height}`} role="img" aria-label="Notenzeile" preserveAspectRatio="xMinYMid meet">
      {lines.map((y) => (
        <line key={y} x1="6" x2={w - 6} y1={y} y2={y} className="sl" />
      ))}
      <text x="10" y={TOP + 4 * LINE + 10} className="clef">𝄞</text>
      {timeSig && (
        <g className="tsig">
          <text x="66" y={TOP + LINE * 1.8}>{timeSig[0]}</text>
          <text x="66" y={TOP + LINE * 3.8}>{timeSig[1]}</text>
        </g>
      )}
      {notes.map((n, i) => {
        const x = start + i * gap + gap / 2;
        const beats = n.beats ?? 1;
        const g = glyphFor(beats);
        const cls = `${n.active ? 'act' : ''} ${n.done ? 'done' : ''}`;
        if (n.midi === null) {
          return (
            <text key={i} x={x - 6} y={TOP + 2.6 * LINE} className={`rest ${cls}`}>{REST[g]}</text>
          );
        }
        const m = n.midi + transpose;
        const { step, sharp } = staffStep(m);
        const y = noteY(step);
        const ledgers: number[] = [];
        for (let s = -2; s >= step; s -= 2) ledgers.push(noteY(s));
        for (let s = 10; s <= step; s += 2) ledgers.push(noteY(s));
        const up = step < 4;
        const fill = g === 'whole' || g === 'half' ? 'none' : colors ? colorOf(m) : 'currentColor';
        const stroke = colors ? colorOf(m) : 'currentColor';
        return (
          <g key={i} className={`nh ${cls}`}>
            {n.active && <rect x={x - 16} y={TOP - 30} width="32" height={4 * LINE + 60} rx="10" className="hl" />}
            {ledgers.map((ly) => (
              <line key={ly} x1={x - 13} x2={x + 13} y1={ly} y2={ly} className="sl" />
            ))}
            {sharp && <text x={x - 24} y={y + 6} className="acc">♯</text>}
            <ellipse cx={x} cy={y} rx="7.6" ry="5.6" transform={`rotate(-20 ${x} ${y})`} fill={fill} stroke={stroke} strokeWidth="2.2" />
            {g !== 'whole' && (
              <line x1={up ? x + 6.6 : x - 6.6} x2={up ? x + 6.6 : x - 6.6} y1={y} y2={up ? y - 36 : y + 36} stroke={stroke} strokeWidth="2" />
            )}
            {(g === 'eighth' || g === 'sixteenth') && (
              <path d={up ? `M${x + 6.6} ${y - 36} q10 8 8 22` : `M${x - 6.6} ${y + 36} q10 -8 8 -22`} fill="none" stroke={stroke} strokeWidth="2.4" />
            )}
            {g === 'sixteenth' && (
              <path d={up ? `M${x + 6.6} ${y - 28} q10 8 8 22` : `M${x - 6.6} ${y + 28} q10 -8 8 -22`} fill="none" stroke={stroke} strokeWidth="2.4" />
            )}
            {[0.75, 1.5, 3].includes(beats) && <circle cx={x + 12} cy={y} r="2.2" fill={stroke} />}
            {names && <text x={x} y={height - (n.lyric ? 22 : 6)} className="nn">{helmholtz(m)}</text>}
            {n.lyric && <text x={x} y={height - 4} className="ly">{n.lyric}</text>}
          </g>
        );
      })}
    </svg>
  );
}
