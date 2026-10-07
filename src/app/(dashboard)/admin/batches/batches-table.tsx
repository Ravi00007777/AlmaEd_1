import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';

// Active batches with what admin scans for: teacher, size and the next scheduled class.
export const findBatchesWithNextClass = () =>
  prisma.batch.findMany({
    where: { archivedAt: null },
    orderBy: { createdAt: 'desc' },
    include: {
      teacher: { select: { name: true } },
      _count: { select: { students: true } },
      classes: { where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } }, orderBy: { scheduledAt: 'asc' }, take: 1, select: { scheduledAt: true } },
    },
  });

type BatchRow = Awaited<ReturnType<typeof findBatchesWithNextClass>>[number];

export function BatchesTable({ batches }: { batches: BatchRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Batch</TableHead>
          <TableHead>Teacher</TableHead>
          <TableHead className="text-right">Students</TableHead>
          <TableHead>Next class (IST)</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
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
