import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { AddClassForm } from './add-class-form';
import { MeetLinkForm } from './meet-link-form';
import { CancelClassButton } from './cancel-class-button';
import { ResourcesTable } from '@/components/resources-table';
import { attachResourceDueDates } from '@/lib/resource-due-dates';
import { getDoubtThread, getDoubtCounts } from '@/lib/doubts';
import { DoubtChat } from '@/components/doubt-chat';
import { DoubtStudentPicker } from '@/components/doubt-student-picker';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { UsersIcon, CalendarIcon, VideoIcon, ExternalLinkIcon } from '@/components/ui/icons';
import { BatchTagForm, StudentTagForm } from '@/components/whatsapp-tag';

export default async function BatchDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { student?: string };
}) {
  const batch = await prisma.batch.findUnique({
    where: { id: params.id },
    include: {
      teacher: true,
      students: { include: { student: true } },
      classes: { orderBy: { scheduledAt: 'desc' }, take: 20 },
      resources: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });

  if (!batch) notFound();

  const resources = await attachResourceDueDates(batch.resources);

  const selectedStudentId = searchParams.student ?? batch.students[0]?.student.id;
  const doubtCounts = await getDoubtCounts(batch.id);
  const doubtMessages = selectedStudentId ? await getDoubtThread(batch.id, selectedStudentId) : [];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{batch.name}</h1>
            <p className="mt-1 text-sm text-slate-500">
              Teacher: {batch.teacher.name} · {batch.scheduleNote ?? 'No schedule note'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-500">WhatsApp tag for the whole batch:</span>
              <BatchTagForm batchId={batch.id} tag={batch.tag} />
            </div>
          </div>
          <a
            href={batch.meetLink}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'secondary' })}
          >
            <VideoIcon className="h-4 w-4" />
            Open Meet link
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Students</CardTitle>
          <CardDescription>
            A tag is what the teacher types in WhatsApp to reach one student, e.g. #diya. It must be
            unique for this teacher and for the student&apos;s parent.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {batch.students.length === 0 ? (
            <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No students yet" />
          ) : (
            <ul className="flex flex-col gap-3">
              {batch.students.map((membership) => (
                <li key={membership.id} className="flex flex-wrap items-center gap-3 text-sm">
                  <Avatar name={membership.student.name} />
                  <div className="min-w-48">
                    <p className="font-medium text-slate-900">{membership.student.name}</p>
                    <p className="text-slate-500">
                      {membership.student.email}
                      {membership.student.waJid ? '' : ' · no WhatsApp number'}
                    </p>
                  </div>
                  <StudentTagForm membershipId={membership.id} tag={membership.tag} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Google Meet link</CardTitle>
          <CardDescription>Teacher and students are emailed when it changes.</CardDescription>
        </CardHeader>
        <CardContent>
          <MeetLinkForm batchId={batch.id} meetLink={batch.meetLink} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Schedule a class</CardTitle>
        </CardHeader>
        <CardContent>
          <AddClassForm batchId={batch.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Classes</CardTitle>
        </CardHeader>
        <CardContent>
          {batch.classes.length === 0 ? (
            <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes scheduled yet" />
          ) : (
            <ul className="flex flex-col divide-y divide-slate-100">
              {batch.classes.map((cls) => (
                <li key={cls.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="text-slate-700">{new Date(cls.scheduledAt).toLocaleString()}</span>
                    <ClassStatusBadge status={cls.status} />
                  </div>
                  {cls.status === 'SCHEDULED' && <CancelClassButton classId={cls.id} batchId={batch.id} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resources shared</CardTitle>
        </CardHeader>
        <CardContent>
          <ResourcesTable resources={resources} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Doubts</CardTitle>
          <CardDescription>Read-only</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {batch.students.length === 0 ? (
            <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No students yet" />
          ) : (
            <>
              <DoubtStudentPicker
                basePath={`/admin/batches/${batch.id}`}
                students={batch.students.map((m) => ({ id: m.student.id, name: m.student.name }))}
                selectedStudentId={selectedStudentId!}
                counts={doubtCounts}
              />
              <DoubtChat
                batchId={batch.id}
                studentId={selectedStudentId!}
                currentUserId=""
                messages={doubtMessages}
                readOnly={true}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
