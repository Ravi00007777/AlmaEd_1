import { creditHistory } from '@/lib/credits';
import { formatIstDay } from '@/lib/ist';

/** A student's credit changes, folded away under "History". */
export async function CreditHistory({ studentId }: { studentId: string }) {
  const rows = await creditHistory(studentId);
  if (rows.length === 0) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs font-medium text-primary-600">History</summary>
      <ul className="mt-2 flex flex-col divide-y divide-line">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-3 py-1.5">
            <span className="w-20 flex-none text-xs text-ink-subtle">{formatIstDay(r.at)}</span>
            <span className="min-w-0 flex-1 truncate text-ink">{r.label}</span>
            <span className={`w-10 text-right font-medium tabular-nums ${r.change > 0 ? 'text-success' : 'text-ink-muted'}`}>{r.change > 0 ? `+${r.change}` : r.change}</span>
            <span className="w-14 text-right text-xs tabular-nums text-ink-subtle">{r.left} left</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
