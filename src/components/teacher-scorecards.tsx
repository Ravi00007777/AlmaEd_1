import Link from 'next/link';
import { BANDS, type teacherScorecards } from '@/lib/class-reports';
import { MEASURES } from '@/lib/meet-notes';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

// Admin → Class reports and Admin → Teachers → a teacher: each teacher's class quality from the AI
// class reports (teacherScorecards in lib/class-reports.ts).
export function TeacherScorecards({ cards, links = true }: { cards: ReturnType<typeof teacherScorecards>; links?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {['Teacher', 'Reports', 'Health', 'This week', 'Critical / Review / Monitor / Healthy', 'On time', 'Strongest', 'Weakest', 'Most common flag'].map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {cards.map((c) => (
            <TableRow key={c.teacherId}>
              <TableCell className="font-medium">{links ? <Link href={`/admin/teachers/${c.teacherId}`} className="hover:underline">{c.teacher}</Link> : c.teacher}</TableCell>
              <TableCell className="tabular-nums">{c.classes}</TableCell>
              <TableCell className="tabular-nums">{c.avg ?? '—'}</TableCell>
              <TableCell className="tabular-nums">
                {c.thisWeek ?? '—'}
                {c.trend && (
                  <span className={c.trend === 'Improving' ? 'text-success' : 'text-danger'}>
                    {' '}
                    {c.trend === 'Improving' ? '↑' : '↓'} {c.trend.toLowerCase()} (was {c.lastWeek})
                  </span>
                )}
              </TableCell>
              <TableCell className="tabular-nums">{BANDS.map((b) => c.bands[b]).join(' / ')}</TableCell>
              <TableCell className="tabular-nums">{c.onTime == null ? '—' : `${c.onTime}%`}</TableCell>
              <TableCell>{c.strongest ? MEASURES[c.strongest] : '—'}</TableCell>
              <TableCell>{c.weakest ? MEASURES[c.weakest] : '—'}</TableCell>
              <TableCell>{c.topFlag ? `${c.topFlag.what} (${c.topFlag.times}×)` : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
