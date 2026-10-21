'use client';
// The AI general classes' whiteboard: draws the scene commands (src/lib/ai-classes/scene.ts) as
// animated SVG. `highlight` makes the parts tagged with that term (className term-<id>) pulse.
import type { Board, SceneCommand } from '@/lib/ai-classes/scene';

const INK = '#1d2a55';
const FILL = '#ffb347';
const EMPTY = '#fff';

const pop = (i: number) => ({ animation: `wb-pop 0.45s ease-out ${i * 0.08}s both` });

function FractionBar({ n, d, highlight }: { n: number; d: number; highlight?: number[] }) {
  const wholes = Math.max(1, Math.ceil(n / d));
  const w = 280 / d;
  return (
    <svg viewBox={`0 0 300 ${wholes * 56 + 10}`} className="w-full max-w-md">
      {Array.from({ length: wholes }, (_, row) => (
        <g key={row} transform={`translate(10 ${10 + row * 56})`} className="term-whole">
          {Array.from({ length: d }, (_, i) => {
            const idx = row * d + i;
            const shaded = idx < n;
            return (
              <rect
                key={i}
                x={i * w}
                y={0}
                width={w}
                height={44}
                rx={4}
                fill={shaded ? FILL : EMPTY}
                stroke={highlight?.includes(idx) ? '#e5484d' : INK}
                strokeWidth={highlight?.includes(idx) ? 5 : 2.5}
                className={`term-parts ${shaded ? 'term-shaded' : ''}`}
                style={pop(idx)}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
}

function CircleFraction({ n, d }: { n: number; d: number }) {
  const wholes = Math.max(1, Math.ceil(n / d));
  const r = 52;
  const slice = (i: number) => {
    if (d === 1) return null;
    const a0 = (i / d) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / d) * 2 * Math.PI - Math.PI / 2;
    return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
  };
  return (
    <svg viewBox={`0 0 ${wholes * 124} 124`} className="w-full max-w-md" style={{ maxHeight: 220 }}>
      {Array.from({ length: wholes }, (_, k) => (
        <g key={k} transform={`translate(${62 + k * 124} 62)`} className="term-whole">
          {d === 1 ? (
            <circle r={r} fill={n > k ? FILL : '#f3e3c3'} stroke={INK} strokeWidth={2.5} className={n > k ? 'term-shaded' : ''} style={pop(k)} />
          ) : (
            Array.from({ length: d }, (_, i) => {
              const shaded = k * d + i < n;
              return <path key={i} d={slice(i)!} fill={shaded ? FILL : '#f3e3c3'} stroke={INK} strokeWidth={2.5} className={`term-parts ${shaded ? 'term-shaded' : ''}`} style={pop(k * d + i)} />;
            })
          )}
        </g>
      ))}
    </svg>
  );
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

function NumberLine({ min, max, marks }: { min: number; max: number; marks: string[] }) {
  const fr = marks.map((m) => m.split('/').map(Number) as [number, number]).filter(([, d]) => d > 0);
  const den = Math.min(12, fr.reduce((l, [, d]) => (l * d) / gcd(l, d), 1));
  const span = max - min;
  const x = (v: number) => 20 + ((v - min) / span) * 360;
  return (
    <svg viewBox="0 0 400 90" className="w-full max-w-lg">
      <line x1={10} y1={45} x2={390} y2={45} stroke={INK} strokeWidth={3} className="term-line" style={pop(0)} />
      {Array.from({ length: span * den + 1 }, (_, i) => {
        const whole = i % den === 0;
        return (
          <g key={i}>
            <line x1={x(min + i / den)} x2={x(min + i / den)} y1={whole ? 33 : 38} y2={whole ? 57 : 52} stroke={INK} strokeWidth={whole ? 3 : 1.5} />
            {whole && (
              <text x={x(min + i / den)} y={78} textAnchor="middle" fontSize={16} fill={INK}>
                {min + i / den}
              </text>
            )}
          </g>
        );
      })}
      {fr.map(([n, d], i) =>
        n / d >= min && n / d <= max ? (
          <g key={i} style={pop(i + 1)} className="term-shaded">
            <circle cx={x(n / d)} cy={45} r={7} fill="#e5484d" />
            <text x={x(n / d)} y={22} textAnchor="middle" fontSize={16} fontWeight={700} fill="#e5484d">
              {n}/{d}
            </text>
          </g>
        ) : null,
      )}
    </svg>
  );
}

function EquivalentLadder({ n, d, k }: { n: number; d: number; k: number }) {
  return (
    <div className="flex w-full max-w-md flex-col gap-1">
      {Array.from({ length: k }, (_, i) => (
        <div key={i} className="flex items-center gap-3" style={pop(i * 3)}>
          <span className="w-14 text-right text-lg font-bold" style={{ color: INK }}>
            {n * (i + 1)}/{d * (i + 1)}
          </span>
          <div className="flex-1">
            <FractionBar n={n * (i + 1)} d={d * (i + 1)} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Drawing({ c }: { c: Exclude<SceneCommand, { cmd: 'write_step' | 'highlight' | 'clear' }> }) {
  switch (c.cmd) {
    case 'show_fraction_bar':
      return <FractionBar n={c.n} d={c.d} highlight={c.highlight} />;
    case 'show_circle_fraction':
      return <CircleFraction n={c.n} d={c.d} />;
    case 'show_number_line':
      return <NumberLine min={c.min} max={c.max} marks={c.marks} />;
    case 'show_equivalent_ladder':
      return <EquivalentLadder n={c.n} d={c.d} k={c.k} />;
  }
}

export function Whiteboard({ board }: { board: Board }) {
  return (
    <div data-hl={board.highlight ?? undefined} className="wb relative flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-2xl border-4 border-slate-300 bg-white p-4 shadow-inner">
      {board.drawings.map((c) => (
        <div key={c.key} className="flex w-full justify-center">
          <Drawing c={c} />
        </div>
      ))}
      {board.steps.length > 0 && (
        <div className="term-step w-full max-w-md space-y-1 text-center">
          {board.steps.map((s) => (
            <p key={s.key} className="font-mono text-2xl font-semibold" style={{ color: INK, ...pop(0) }}>
              {s.text}
            </p>
          ))}
        </div>
      )}
      <style>{`
        @keyframes wb-pop { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: none; } }
        @keyframes wb-pulse { 0%,100% { filter: none; } 50% { filter: drop-shadow(0 0 6px #e5484d); } }
        .wb svg * { transform-box: fill-box; transform-origin: center; }
        .wb[data-hl="shaded"] .term-shaded, .wb[data-hl="parts"] .term-parts, .wb[data-hl="whole"] .term-whole,
        .wb[data-hl="line"] .term-line, .wb[data-hl="step"] .term-step { animation: wb-pulse 1s ease-in-out 3; }
        .wb[data-hl="numerator"] .term-step p, .wb[data-hl="denominator"] .term-step p { text-decoration: underline 3px #e5484d; }
        @media (prefers-reduced-motion: reduce) { .wb * { animation: none !important; } }
      `}</style>
    </div>
  );
}
