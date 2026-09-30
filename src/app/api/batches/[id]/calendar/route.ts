import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { batchCalendar } from '@/lib/ics';

// The next 30 days of a batch's classes and tests as a .ics file to import into a calendar.
// /api routes skip the middleware, so access is checked here: admin, the batch's teacher, or
// one of its students.
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session) return NextResponse.redirect(new URL('/login', request.url));

  const batch = await prisma.batch.findUnique({
    where: { id: params.id },
    select: {
      name: true,
      meetLink: true,
      teacherId: true,
      archivedAt: true,
      students: { select: { studentId: true } },
    },
  });
  const allowed =
    batch &&
    !batch.archivedAt &&
    (session.user.role === 'ADMIN' ||
      batch.teacherId === session.user.id ||
      batch.students.some((s) => s.studentId === session.user.id));
  if (!allowed) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const now = new Date();
  const classes = await prisma.class.findMany({
    where: {
      batchId: params.id,
      status: 'SCHEDULED',
      scheduledAt: { gt: now, lte: new Date(now.getTime() + 30 * 24 * 3600e3) },
    },
    orderBy: { scheduledAt: 'asc' },
    select: { id: true, scheduledAt: true, topic: true, meetLink: true },
  });

  const ics = batchCalendar(batch.name, classes.map((c) => ({ ...c, meetLink: c.meetLink ?? batch.meetLink })));
  const file = `almaed-${batch.name.replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'classes'}.ics`;
  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${file}"`,
      'Cache-Control': 'no-store',
    },
  });
}
