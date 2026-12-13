import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { SortHead } from '@/components/table-controls';
import type { TableParams, TableView } from '@/lib/table-view';
import { liveBatch } from '@/lib/workspace';

// Active batches with what admin scans for: teacher, size and the next scheduled class.
export const findBatchesWithNextClass = () =>
  prisma.batch.findMany({
    where: liveBatch(),
    orderBy: { createdAt: 'desc' },
    include: {
      teacher: { select: { name: true } },
      _count: { select: { students: true } },
      classes: { where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } }, orderBy: { scheduledAt: 'asc' }, take: 1, select: { scheduledAt: true } },
    },
  });

export type BatchRow = Awaited<ReturnType<typeof findBatchesWithNextClass>>[number];

// `sorting`: the Batches page's sortable heads (lib/table-view.ts); the admin home shows plain ones.
export function BatchesTable({ batches, sorting }: { batches: BatchRow[]; sorting?: { path: string; params: TableParams; view: TableView } }) {
  const head = (label: string, col: string, className?: string) =>
    sorting ? <SortHead label={label} col={col} {...sorting} className={className} /> : <TableHead className={className}>{label}</TableHead>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {head('Batch', 'name')}
          {head('Teacher', 'teacher')}
          {head('Students', 'students', 'text-right')}
          {head('Next class (IST)', 'next')}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorting && sorting.view.total === 0 && (
          <TableRow>
            <TableCell colSpan={4} className="py-8 text-center text-ink-subtle">
              No batches match.
            </TableCell>
          </TableRow>
        )}
        {batches.map((batch) => {
          const next = batch.classes[0]?.scheduledAt;
          return (
            <TableRow key={batch.id}>
              <TableCell>
                <Link href={`/admin/batches/${batch.id}`} className="font-medium text-ink hover:text-primary-600 hover:underline">
                  {batch.name}
                </Link>
              </TableCell>
              <TableCell>{batch.teacher.name}</TableCell>
              <TableCell className="text-right tabular-nums">{batch._count.students}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {next ? `${formatIstDayLabel(next)}, ${formatIstTime(next)}` : <span className="text-ink-subtle">None scheduled</span>}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
