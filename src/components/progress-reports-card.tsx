import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { monthLabel } from '@/lib/monthly-report';
import { Card, CardContent } from '@/components/ui/card';

/** The student's sent monthly progress reports, each opening as a page to read or save as PDF. */
export async function ProgressReportsCard({ studentId }: { studentId: string }) {
  const reports = await prisma.progressReport.findMany({ where: { studentId }, select: { month: true }, orderBy: { month: 'desc' }, take: 6 });
  if (reports.length === 0) return null;
  return (
    <Card className="mt-4">
      <CardContent className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-ink">Progress reports</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {reports.map((r) => (
            <li key={r.month}>
              <Link href={`/report/${studentId}/${r.month}`} className="font-medium text-primary-600 hover:underline">
                {monthLabel(r.month)}
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
