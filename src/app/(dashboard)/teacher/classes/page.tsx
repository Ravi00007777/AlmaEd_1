import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { CalendarIcon, VideoIcon } from '@/components/ui/icons';
import { ClassPlayer, RecordingChip } from '@/components/class-player';
import { formatIstDayLabel, formatIstTime, startOfTodayIst } from '@/lib/ist';
import { StartClass } from './start-class';
import { ObsSetup } from './obs-setup';
import { AttendanceForm } from '@/components/attendance-form';
import { SessionLogForm } from '@/components/session-log-form';
import { TestScoreForm } from '@/components/test-score-form';

const WEEK_MS = 7 * 24 * 3600e3;

// The teacher's classes for the coming week, each started from here: Meet opens and the class is
// streamed from OBS to the AlmaEd YouTube channel, so every class is recorded. Below, the
// recordings of earlier classes.
export default async function TeacherClassesPage() {
  const session = await auth();
  const teacherId = session!.user.id;
  const today = startOfTodayIst();

  const now = new Date();
  const [classes, past, toMark, myStudents, recentScores] = await Promise.all([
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
        OR: [{ batch: { teacherId } }, { takenById: teacherId }],
        batch: { archivedAt: null },
        status: { in: ['SCHEDULED', 'COMPLETED'] },
        scheduledAt: { gte: new Date(now.getTime() - WEEK_MS), lte: now },
      },
      include: {
        batch: { select: { name: true, students: { select: { student: { select: { id: true, name: true } } } } } },
        attendance: { select: { studentId: true, present: true } },
      },
      orderBy: { scheduledAt: 'desc' },
    }),
    prisma.user.findMany({
      where: { role: 'STUDENT', isActive: true, batchMemberships: { some: { batch: { teacherId, archivedAt: null } } } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.testScore.findMany({ where: { teacherId }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  const logs = new Map((await prisma.sessionLog.findMany({ where: { classId: { in: toMark.map((c) => c.id) } } })).map((l) => [l.classId, l]));
  const studentName = new Map(myStudents.map((s) => [s.id, s.name]));
  // The most recent Sunday (IST), the usual weekly test day.
  const istToday = new Date(now.getTime() + 330 * 60000);
  const lastSunday = new Date(istToday.getTime() - istToday.getUTCDay() * 864e5).toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Classes" description="Start each class here: Meet opens and the class is recorded from OBS. Times are in IST." />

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

      <Card>
        <CardHeader>
          <CardTitle>Attendance</CardTitle>
          <CardDescription>
            For each class of the last 7 days: tick who came, and note the topics covered with a line for the family. Admin and parents see both.
          </CardDescription>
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
                  <SessionLogForm classId={cls.id} log={logs.get(cls.id)} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly test scores</CardTitle>
          <CardDescription>Add each student&rsquo;s weekly test score. Parents see the trend in their portal.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <TestScoreForm students={myStudents} lastSunday={lastSunday} />
          {recentScores.length > 0 && (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {recentScores.map((t) => (
                <li key={t.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>
                    {studentName.get(t.studentId) ?? 'Student'} · {t.subject}
                    {t.topic && ` · ${t.topic}`}
                  </span>
                  <span className="tabular-nums text-ink-muted">
                    {t.score}/{t.maxScore} · {formatIstDayLabel(t.takenOn)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="self-start">
          <CardHeader>
            <CardTitle>My OBS setup</CardTitle>
            <CardDescription>Do this once. OBS keeps your settings for every class.</CardDescription>
          </CardHeader>
          <CardContent>
            <ObsSetup />
          </CardContent>
        </Card>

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
      </div>
    </div>
  );
}
