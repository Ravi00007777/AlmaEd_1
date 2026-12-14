import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageTabs, pickTab } from '@/components/ui/fold';
import { EmptyState } from '@/components/ui/empty-state';
import { CalendarIcon, VideoIcon } from '@/components/ui/icons';
import { ClassPlayer, RecordingChip } from '@/components/class-player';
import { formatIstDayLabel, formatIstTime, startOfTodayIst } from '@/lib/ist';
import { StartClass } from './start-class';
import { ObsSetup } from './obs-setup';
import { AttendanceForm } from '@/components/attendance-form';
import { ClassNoteForm } from '@/components/class-note-form';
import { MissingNotesCard } from '@/components/missing-notes-card';
import { ExtraClassApprovals } from '@/components/extra-class';
import { RescheduleNotice } from '@/components/reschedule';
import { meetNotesToken, type Analysis } from '@/lib/meet-notes';
import { PasteMeetNotes } from '@/components/paste-meet-notes';
import Link from 'next/link';
import { CLASS_MINUTES } from '@/lib/class-status';
import { tableView, type TableParams } from '@/lib/table-view';
import { SortHead, TablePager, TableSearch } from '@/components/table-controls';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { OBS_RECORDING } from '@/lib/recording-switch';

const WEEK_MS = 7 * 24 * 3600e3;

// The teacher's classes for the coming week, each started from here: Meet opens and the class is
// streamed from OBS to the AlmaEd YouTube channel, so every class is recorded. Below, the
// recordings of earlier classes.
// One part at a time: this week's classes to start first, setup last.
const TABS = [
  { id: 'week', label: 'This week' },
  { id: 'attendance', label: 'Attendance and notes' },
  { id: 'past', label: 'Past classes' },
  { id: 'recordings', label: 'Recordings' },
  { id: 'setup', label: OBS_RECORDING ? 'OBS and Meet notes setup' : 'Meet notes setup' },
] as const;

export default async function TeacherClassesPage({ searchParams }: { searchParams: TableParams }) {
  const session = await auth();
  const teacherId = session!.user.id;
  const today = startOfTodayIst();

  const now = new Date();
  const [classes, past, toMark, history] = await Promise.all([
    prisma.class.findMany({
      where: { batch: { teacherId, archivedAt: null }, status: 'SCHEDULED', scheduledAt: { gte: today, lt: new Date(today.getTime() + WEEK_MS) } },
      include: { batch: { select: { name: true, meetLink: true, autoRecordAt: true } }, recording: { select: { status: true, consentConfirmedAt: true } } },
      orderBy: { scheduledAt: 'asc' },
    }),
    prisma.classRecording.findMany({
      where: { teacherId, isTest: false, scheduledAt: { lt: today } },
      include: { class: { select: { id: true, topic: true, batch: { select: { name: true } } } } },
      orderBy: { scheduledAt: 'desc' },
      take: 20,
    }),
    // Classes of the last 7 days that have started, theirs or taken by them, to mark attendance.
    prisma.class.findMany({
      where: {
        OR: [{ batch: { teacherId } }, { takenById: teacherId }, { batch: { coTeachers: { some: { teacherId } } } }],
        batch: { archivedAt: null },
        status: { in: ['SCHEDULED', 'COMPLETED'] },
        scheduledAt: { gte: new Date(now.getTime() - WEEK_MS), lte: now },
      },
      include: {
        batch: { select: { name: true, students: { select: { student: { select: { id: true, name: true } } } } } },
        attendance: { select: { studentId: true, present: true } },
        note: { select: { covered: true, homework: true, familyNote: true } },
      },
      orderBy: { scheduledAt: 'desc' },
    }),
    // Every class of theirs that has ended, last 12 months: the searchable list at the bottom.
    prisma.class.findMany({
      where: {
        OR: [{ batch: { teacherId } }, { takenById: teacherId }, { batch: { coTeachers: { some: { teacherId } } } }],
        scheduledAt: { gte: new Date(now.getTime() - 365 * 864e5), lt: new Date(now.getTime() - CLASS_MINUTES * 60e3) },
      },
      select: {
        id: true,
        scheduledAt: true,
        topic: true,
        status: true,
        batch: { select: { id: true, name: true, students: { select: { student: { select: { name: true } } } } } },
        attendance: { select: { present: true } },
        note: { select: { classId: true } },
        recording: { select: { status: true } },
      },
    }),
  ]);
  // Past classes: search, a notes filter, sortable columns and pages (lib/table-view.ts), newest first.
  const path = '/teacher/classes';
  const view = tableView(
    history.filter((c) => !searchParams.notes || (searchParams.notes === 'written') === !!c.note),
    searchParams,
    {
      search: (c) => [c.batch.name, c.topic, ...c.batch.students.map((s) => s.student.name)].filter(Boolean).join(' '),
      sorts: { date: (c) => c.scheduledAt.getTime(), batch: (c) => c.batch.name.trim().toLowerCase() },
      sort: 'date',
      dir: 'desc',
    },
  );
  // AI summaries of these classes, from the Meet notes extension or pasted Gemini notes.
  const [transcripts, me] = await Promise.all([
    prisma.classTranscript.findMany({ where: { classId: { in: toMark.map((c) => c.id) } }, select: { classId: true, analysis: true, analysedAt: true } }),
    prisma.user.findUnique({ where: { id: teacherId }, select: { passwordHash: true } }),
  ]);
  const summaryOf = new Map(transcripts.map((t) => [t.classId, t]));

  // A search, sort or page of the past classes table stays on its tab.
  const tab = pickTab(TABS, searchParams.tab, searchParams.q || searchParams.sort || searchParams.page || searchParams.notes ? 'past' : 'week');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Classes" description={OBS_RECORDING ? 'Start each class here: Meet opens and the class is recorded from OBS. Times are in IST.' : 'Join each class here. Times are in IST.'} />
      <RescheduleNotice message={searchParams.reschedule} />
      <PageTabs tabs={TABS} current={tab} href={(id) => `${path}?tab=${id}`} />
      {tab === 'week' && (
        <>
          <MissingNotesCard teacherId={teacherId} />
          <ExtraClassApprovals teacherId={teacherId} />
          <Card>
            <CardHeader>
              <CardTitle>Today and this week</CardTitle>
            </CardHeader>
            <CardContent>
              {classes.length === 0 ? (
                <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes this week" description="Classes appear here once admin schedules them." />
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {classes.map((cls) => (
                    <li key={cls.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex flex-col gap-0.5 text-sm">
                        <span className="flex items-baseline gap-2">
                          <span className="font-semibold text-ink">{formatIstDayLabel(cls.scheduledAt)}</span>
                          <span className="tabular-nums text-ink-subtle">{formatIstTime(cls.scheduledAt)} IST</span>
                        </span>
                        <span className="text-ink-muted">
                          {cls.batch.name}
                          {cls.topic && ` · ${cls.topic}`}
                        </span>
                      </div>
                      <div className="sm:max-w-sm">
                        <StartClass
                          classId={cls.id}
                          meetLink={cls.meetLink ?? cls.batch.meetLink}
                          status={cls.recording?.status ?? null}
                          consentGiven={Boolean(cls.recording?.consentConfirmedAt)}
                          auto={Boolean(cls.batch.autoRecordAt)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
      {tab === 'attendance' && (
        <Card>
          <CardHeader>
            <CardTitle>Attendance</CardTitle>
            <CardDescription>Tick who came to each class of the last 7 days and save. Admin and parents see it.</CardDescription>
          </CardHeader>
          <CardContent>
            {toMark.length === 0 ? (
              <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes in the last 7 days" />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {toMark.map((cls) => (
                  <li key={cls.id} className="flex flex-col gap-2 py-3 text-sm">
                    <span className="flex flex-wrap items-baseline gap-2">
                      <span className="font-semibold text-ink">{formatIstDayLabel(cls.scheduledAt)}</span>
                      <span className="tabular-nums text-ink-subtle">{formatIstTime(cls.scheduledAt)} IST</span>
                      <span className="text-ink-muted">
                        {cls.batch.name}
                        {cls.topic && ` · ${cls.topic}`}
                      </span>
                    </span>
                    <AttendanceForm classId={cls.id} students={cls.batch.students.map((m) => m.student)} marks={cls.attendance} />
                    <ClassNoteForm classId={cls.id} note={cls.note} />
                    {summaryOf.has(cls.id) ? <ClassSummary t={summaryOf.get(cls.id)!} /> : <PasteMeetNotes classId={cls.id} />}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
      {tab === 'past' && (
        <Card>
          <CardHeader>
            <CardTitle>All my past classes</CardTitle>
            <CardDescription>The last 12 months. Search by batch, topic or student; click a column to sort.</CardDescription>
          </CardHeader>
          <CardContent>
            <TableSearch
              path={path}
              params={searchParams}
              placeholder="Search batch, topic or student"
              keep={['tab']}
            filters={[{ name: 'notes', label: 'Notes', options: [['written', 'Written'], ['missing', 'Missing']] }]}
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead label="Date" col="date" path={path} params={searchParams} view={view} />
                  <SortHead label="Batch" col="batch" path={path} params={searchParams} view={view} />
                  <TableHead>Topic</TableHead>
                  <TableHead>Attendance</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Recording</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {view.total === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-ink-subtle">
                      No classes match.
                    </TableCell>
                  </TableRow>
                )}
                {view.rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="tabular-nums">
                      {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)}
                    </TableCell>
                    <TableCell>
                      <Link href={`/teacher/batches/${c.batch.id}`} className="font-medium text-ink hover:text-primary-600">
                        {c.batch.name}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[14rem] truncate">{c.status === 'CANCELLED' ? 'Cancelled' : (c.topic ?? '—')}</TableCell>
                    <TableCell className="tabular-nums">{c.attendance.length ? `${c.attendance.filter((a) => a.present).length}/${c.attendance.length} present` : 'Not marked'}</TableCell>
                    <TableCell>{c.note ? 'Written' : <span className="text-warning">Missing</span>}</TableCell>
                    <TableCell>{c.recording ? <RecordingChip status={c.recording.status} /> : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePager path={path} params={searchParams} view={view} />
          </CardContent>
        </Card>
      )}
      {tab === 'recordings' && (
          <Card className="self-start">
            <CardHeader>
              <CardTitle>Recordings</CardTitle>
              <CardDescription>Your earlier classes. Only you, the student and admin can watch them.</CardDescription>
            </CardHeader>
            <CardContent>
              {past.length === 0 ? (
                <EmptyState icon={<VideoIcon className="h-8 w-8" />} title="No recordings yet" />
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {past.map((r) => (
                    <li key={r.id} className="flex flex-col gap-2 py-3 text-sm">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">{formatIstDayLabel(r.scheduledAt)}</span>
                        <span className="text-ink-subtle">{formatIstTime(r.scheduledAt)} IST</span>
                        <span className="text-ink-muted">
                          {r.class?.batch.name}
                          {r.class?.topic && ` · ${r.class.topic}`}
                        </span>
                        <RecordingChip status={r.status} />
                      </span>
                      {r.class && (r.status === 'RECORDED' || r.status === 'LIVE') && <ClassPlayer classId={r.class.id} />}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
      )}
      {tab === 'setup' && (
        <div className="grid gap-6 lg:grid-cols-2">
            {OBS_RECORDING && (
            <Card className="self-start">
              <CardHeader>
                <CardTitle>My OBS setup</CardTitle>
                <CardDescription>Do this once. OBS keeps your settings for every class.</CardDescription>
              </CardHeader>
              <CardContent>
                <ObsSetup />
              </CardContent>
            </Card>
            )}
            <Card className="self-start">
              <CardHeader>
                <CardTitle>Meet notes (AI class summary)</CardTitle>
                <CardDescription>A Chrome extension records your voice during the class; after class, AI writes a short report here, under the class.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <p className="text-ink">
                  Easiest: in Meet, click <strong>Take notes</strong> (Gemini) when the class starts. Google emails you AI notes of the class
                  afterwards. Or use the extension:
                </p>
                <ol className="list-decimal space-y-1 pl-5 text-ink-muted">
                  <li>
                    <a href="/almaed-meet-notes.zip" download className="font-medium text-primary-600">Download the extension</a> and unzip it.
                  </li>
                  <li>In Chrome open <span className="font-mono">chrome://extensions</span>, turn on Developer mode, press Load unpacked and pick the unzipped folder.</li>
                  <li>Click the extension’s icon, paste your token below and press Save.</li>
                  <li>Start each class from this page as usual. When you join, allow the microphone if asked; leave with Meet’s Leave call button so the last minutes are sent.</li>
                </ol>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-ink-subtle">Your token (keep it private; changing your password turns it off)</span>
                  <input readOnly value={meetNotesToken(teacherId, me?.passwordHash ?? null)} className="h-9 rounded border border-line bg-canvas px-2 font-mono text-xs text-ink" />
                </label>
                <p className="text-xs text-ink-subtle">Families must agree to classes being analysed by AI. Only your microphone is recorded, paused while you are muted, and the audio is deleted once the report is written.</p>
              </CardContent>
            </Card>
        </div>
      )}

    </div>
  );
}

function ClassSummary({ t }: { t: { analysis: unknown; analysedAt: Date | null } }) {
  const a = t.analysis as Analysis | null;
  if (!a) return <p className="text-xs text-ink-subtle">{t.analysedAt ? 'Not enough was said to summarise this class.' : 'Saved. The AI report appears here within the hour.'}</p>;
  return (
    <details className="rounded-md border border-line bg-canvas px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium text-primary-600">AI class report</summary>
      <div className="mt-2 flex flex-col gap-2 text-sm text-ink">
        <p>{a.summary}</p>
        {a.topics.length > 0 && <p><span className="text-ink-subtle">Topics: </span>{a.topics.join(', ')}</p>}
        {a.studentQuestions.length > 0 && (
          <div>
            <span className="text-ink-subtle">Student asked:</span>
            <ul className="list-disc pl-5">{a.studentQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul>
          </div>
        )}
        <p><span className="text-ink-subtle">Homework: </span>{a.homework}</p>
        <p><span className="text-ink-subtle">Student: </span>{a.engagement}</p>
        {a.strengths?.length > 0 && (
          <div>
            <span className="text-ink-subtle">What went well:</span>
            <ul className="list-disc pl-5">{a.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        )}
        {a.improve?.length > 0 && (
          <div>
            <span className="text-ink-subtle">To try next class:</span>
            <ul className="list-disc pl-5">{a.improve.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        )}
        <p className="text-xs text-ink-subtle">
          {a.teacherShare != null && `You spoke ${a.teacherShare}% of the words. `}Made by AI from your voice in class or Gemini notes; check before using it in notes.
        </p>
      </div>
    </details>
  );
}
