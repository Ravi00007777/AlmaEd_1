import { formatIstDay } from '@/lib/ist';

type Point = { at: Date; percent: number; label: string };

// A weekly test score line (0-100%) for one subject: 2px line, 8px markers, recessive grid, a native
// tooltip on each point, and the same numbers as a table underneath.
export function ScoreTrend({ title, points }: { title: string; points: Point[] }) {
  const W = 320;
  const H = 120;
  const pad = { l: 28, r: 8, t: 8, b: 18 };
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (points.length - 1));
  const y = (p: number) => pad.t + ((100 - p) * (H - pad.t - pad.b)) / 100;
  const last = points.at(-1);
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-ink">{title}</span>
        {last && <span className="tabular-nums text-ink-muted">Latest {last.percent}%</span>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${title}: weekly test scores`}>
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="stroke-line" strokeWidth={1} />
            <text x={pad.l - 4} y={y(g) + 3} textAnchor="end" className="fill-ink-subtle text-[9px]">
              {g}%
            </text>
          </g>
        ))}
        <polyline points={points.map((p, i) => `${x(i)},${y(p.percent)}`).join(' ')} fill="none" className="stroke-primary-600" strokeWidth={2} strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.percent)} r={4} className="fill-primary-600 stroke-surface" strokeWidth={2} />
            {/* A bigger, invisible target carries the tooltip. */}
            <circle cx={x(i)} cy={y(p.percent)} r={10} fill="transparent">
              <title>{`${formatIstDay(p.at)}: ${p.label} (${p.percent}%)`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <details className="text-xs text-ink-muted">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-1 w-full">
          <tbody>
            {points.map((p, i) => (
              <tr key={i}>
                <td className="py-0.5">{formatIstDay(p.at)}</td>
                <td className="py-0.5 text-right tabular-nums">
                  {p.label} ({p.percent}%)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
