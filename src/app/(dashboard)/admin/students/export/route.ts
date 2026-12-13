import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { toCsv } from '@/lib/reports';
import { istYmd } from '@/lib/ist';
import { liveBatch } from '@/lib/workspace';

// Admin → Students → Download CSV: every active student, their contacts, batches and details.
export async function GET() {
  if ((await auth())?.user.role !== 'ADMIN') return new Response('Not authorized', { status: 403 });
  const all = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      altEmails: true,
      phone: true,
      parentPhone: true,
      createdAt: true,
      details: true,
      batchMemberships: { where: { batch: liveBatch() }, select: { batch: { select: { name: true } } } },
    },
  });
  const inactive = await getInactiveUserIds(all.map((s) => s.id));
  const rows = [
    ['Name', 'Email', 'Other emails', 'Phone', 'Parent phone', 'Parent name', 'School', 'Grade', 'Board', 'Batches', 'Joined'],
    ...all
      .filter((s) => !inactive.has(s.id))
      .map((s) => [
        s.name,
        s.email,
        s.altEmails.join('; '),
        s.phone,
        s.parentPhone,
        s.details?.parentName ?? '',
        s.details?.school ?? '',
        s.details?.grade ?? '',
        s.details?.board ?? '',
        s.batchMemberships.map((m) => m.batch.name).join('; '),
        istYmd(s.createdAt),
      ]),
  ];
  return new Response(toCsv(rows), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="students_${istYmd(new Date())}.csv"` },
  });
}
