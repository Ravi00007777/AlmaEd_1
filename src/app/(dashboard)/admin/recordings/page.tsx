import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { yt, youtubeChannel, youtubeConfigured } from '@/lib/recordings';
import { checkRecording, retryRecording, rotateTeacherStream } from './actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Input, Select } from '@/components/form';
import { ConfirmAction } from '@/components/confirm-action';
import { ClassPlayer, RecordingChip } from '@/components/class-player';
import { ObsSetup } from '../../teacher/classes/obs-setup';
import { ExternalLinkIcon, VideoIcon } from '@/components/ui/icons';
import { formatIst } from '@/lib/ist';
import { classEnded } from '@/lib/class-status';
import { tableView, type TableParams } from '@/lib/table-view';
import { SortHead, TablePager } from '@/components/table-controls';

const STATUSES = ['CREATED', 'LIVE', 'RECORDED', 'MISSING', 'PRIVACY_WARNING'] as const;
// status, from, to, teacher, youtube, msg; and q, sort, dir, page for the list (lib/table-view.ts).
type Search = TableParams;

const dateParam = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

export default async function AdminRecordingsPage({ searchParams }: { searchParams: Search }) {
  const status = STATUSES.find((s) => s === searchParams.status);
  const from = dateParam(searchParams.from);
  const to = dateParam(searchParams.to);
  const where: Prisma.ClassRecordingWhereInput = {
    ...(status && { status }),
    ...(searchParams.teacher && { teacherId: searchParams.teacher.slice(0, 40) }),
    ...((from || to) && {
      scheduledAt: { ...(from && { gte: new Date(`${from}T00:00:00+05:30`) }), ...(to && { lt: new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 864e5) }) },
    }),
  };

  const channel = await youtubeChannel();
  // The cheapest call (1 quota unit) tells whether the saved connection still works.
  const tokenWorks = channel ? await yt().channelTitle().then(() => true, () => false) : false;

  const [recordings, teachers, streams, unrecordedRaw] = await Promise.all([
    prisma.classRecording.findMany({
      where,
      include: {
        teacher: { select: { name: true } },
        class: { select: { id: true, topic: true, batch: { select: { name: true, students: { select: { student: { select: { name: true } } } } } } } },
      },
      orderBy: { scheduledAt: 'desc' },
      take: 1000,
    }),
    prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.teacherStream.findMany({ select: { teacherId: true } }),
    // Online classes of the last 7 days never started with "Start class and recording".
    prisma.class.findMany({
      where: {
        scheduledAt: { gte: new Date(Date.now() - 7 * 864e5), lte: new Date() },
        status: { in: ['SCHEDULED', 'COMPLETED'] },
        recording: null,
        location: null,
        batch: { archivedAt: null },
      },
      select: { id: true, status: true, scheduledAt: true, batch: { select: { name: true, teacher: { select: { name: true } } } }, takenBy: { select: { name: true } } },
      orderBy: { scheduledAt: 'desc' },
    }),
  ]);
  const unrecorded = unrecordedRaw.filter((c) => classEnded(c));
  const streamIds = new Set(streams.map((s) => s.teacherId));
  const path = '/admin/recordings';
  const students = (r: (typeof recordings)[number]) => r.class?.batch.students.map((s) => s.student.name).join(', ') ?? '';
  const view = tableView(recordings, searchParams, {
    search: (r) => [r.class?.batch.name, r.class?.topic, r.teacher.name, students(r), r.isTest && 'test stream'].filter(Boolean).join(' '),
    sorts: { class: (r) => (r.class?.batch.name ?? '').trim().toLowerCase(), teacher: (r) => r.teacher.name.trim().toLowerCase(), date: (r) => r.scheduledAt.getTime(), status: (r) => r.status },
    sort: 'date',
    dir: 'desc',
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Recordings" description="Every class is streamed from the teacher’s OBS to the AlmaEd YouTube channel as an unlisted video." />

      {searchParams.msg && <p className="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm text-ink">{searchParams.msg.slice(0, 300)}</p>}

      <Card>
        <CardHeader className="sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle>YouTube connection</CardTitle>
            <CardDescription>
              {channel ? (
                <>
                  Connected to <span className="font-medium text-ink">{channel}</span>
                </>
              ) : (
                'Not connected. Connect the AlmaEd channel (not a personal one) once.'
              )}
            </CardDescription>
          </div>
          {youtubeConfigured() ? (
            <a href="/api/admin/youtube/connect" className={buttonVariants({ size: 'sm', variant: channel ? 'secondary' : 'primary', className: 'mt-2 flex-none self-start sm:mt-0' })}>
              {channel ? 'Reconnect' : 'Connect'}
            </a>
          ) : (
            <p className="text-sm text-ink-subtle">Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_TOKEN_KEY first.</p>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {channel && !tokenWorks && (
            <p className="rounded-md border border-danger-line bg-danger-soft px-3 py-2 font-medium text-danger">
              The YouTube connection no longer works, so classes can’t be recorded. Click Reconnect.
            </p>
          )}
          {searchParams.youtube === 'failed' && <p className="text-danger">Connecting failed. Try again, and allow YouTube access.</p>}
          <p className="text-ink-subtle">
            Recordings are always Unlisted: only people with the link can watch, and the site only shows it to the class’s teacher, its students
            and admin. “Made for kids” is set by the YT_MADE_FOR_KIDS setting in Vercel (now: {process.env.YT_MADE_FOR_KIDS ?? 'not set, so recording is off'}).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Class recordings</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form className="flex flex-wrap items-end gap-3 text-sm">
            {searchParams.sort && <input type="hidden" name="sort" value={searchParams.sort} />}
            {searchParams.dir && <input type="hidden" name="dir" value={searchParams.dir} />}
            <label className="flex flex-col gap-1">
              Search
              <Input type="search" name="q" defaultValue={searchParams.q ?? ''} placeholder="Batch, topic, teacher or student" className="w-56" />
            </label>
            <label className="flex flex-col gap-1">
              Status
              <Select name="status" defaultValue={status ?? ''}>
                <option value="">All</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.toLowerCase().replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              From
              <Input type="date" name="from" defaultValue={from} />
            </label>
            <label className="flex flex-col gap-1">
              To
              <Input type="date" name="to" defaultValue={to} />
            </label>
            <label className="flex flex-col gap-1">
              Teacher
              <Select name="teacher" defaultValue={searchParams.teacher ?? ''}>
                <option value="">All</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </label>
            <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Filter
            </button>
          </form>

          {recordings.length === 0 ? (
            <EmptyState icon={<VideoIcon className="h-8 w-8" />} title="No recordings" description="They appear here once teachers start classes from their Classes page." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead label="Class" col="class" path={path} params={searchParams} view={view} />
                  <SortHead label="Teacher" col="teacher" path={path} params={searchParams} view={view} />
                  <TableHead>Students</TableHead>
                  <SortHead label="Date" col="date" path={path} params={searchParams} view={view} />
                  <SortHead label="Status" col="status" path={path} params={searchParams} view={view} />
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {view.total === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-ink-subtle">
                      No recordings match.
                    </TableCell>
                  </TableRow>
                )}
                {view.rows.map((r) => (
                  <TableRow
                    key={r.id}
                    className={r.status === 'PRIVACY_WARNING' ? 'bg-danger-soft/60' : r.status === 'MISSING' && !r.isTest ? 'bg-warning-soft/60' : undefined}
                  >
                    <TableCell>
                      {r.isTest ? (
                        <Badge variant="neutral">Test stream</Badge>
                      ) : (
                        <span className="block max-w-[18rem] truncate" title={r.class?.topic ?? undefined}>
                          <span className="font-medium text-ink">{r.class?.batch.name ?? 'Class removed'}</span>
                          {r.class?.topic && <span className="text-ink-subtle"> · {r.class.topic}</span>}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{r.teacher.name}</TableCell>
                    <TableCell className="max-w-[14rem] truncate" title={students(r)}>
                      {students(r) || '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatIst(r.scheduledAt)}</TableCell>
                    <TableCell>
                      <RecordingChip status={r.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-start justify-end gap-2">
                        <div className="flex gap-2">
                          {r.videoId && (
                            <a
                              href={`https://studio.youtube.com/video/${r.videoId}/edit`}
                              target="_blank"
                              rel="noreferrer"
                              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                            >
                              YouTube Studio
                              <ExternalLinkIcon className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <form action={checkRecording}>
                            <input type="hidden" name="id" value={r.id} />
                            <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                              Check now
                            </button>
                          </form>
                          {r.status === 'MISSING' && r.classId && (
                            <form action={retryRecording}>
                              <input type="hidden" name="classId" value={r.classId} />
                              <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                                Retry recording
                              </button>
                            </form>
                          )}
                        </div>
                        {r.classId && (r.status === 'RECORDED' || r.status === 'LIVE' || r.status === 'PRIVACY_WARNING') && (
                          <ClassPlayer classId={r.classId} label="Play" />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <TablePager path={path} params={searchParams} view={view} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Teacher streams</CardTitle>
          <CardDescription>
            Each teacher’s OBS server and stream key, to set up OBS on their computer for them (made the first time it’s shown). Rotate one if it
            may have leaked.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {teachers.length === 0 ? (
            <p className="text-sm text-ink-subtle">No active teachers.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {teachers.map((t) => (
                <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <span className="font-medium text-ink">{t.name}</span>
                  <div className="flex flex-wrap items-start gap-2">
                    <ObsSetup teacherId={t.id} />
                    {streamIds.has(t.id) && (
                      <ConfirmAction
                        action={rotateTeacherStream}
                        fields={{ teacherId: t.id }}
                        label="Rotate key"
                        question="Their old key stops working. Rotate?"
                        confirmLabel="Rotate"
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Not recorded <span className="font-normal text-ink-subtle">(last 7 days: {unrecorded.length})</span>
          </CardTitle>
          <CardDescription>Online classes that ended without the teacher pressing “Start class and recording”.</CardDescription>
        </CardHeader>
        <CardContent>
          {unrecorded.length === 0 ? (
            <p className="text-sm text-ink-subtle">Every online class of the last 7 days was started with recording.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {unrecorded.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                  <span className="font-medium text-ink">{c.batch.name}</span>
                  <span className="text-ink-subtle">
                    {(c.takenBy ?? c.batch.teacher).name} · {formatIst(c.scheduledAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
