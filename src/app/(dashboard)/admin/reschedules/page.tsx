import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { adminOnlyStudents, scheduleRules } from '@/lib/reschedule-rules';
import { saveScheduleRules, setAdminOnly } from '@/lib/reschedule-actions';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RescheduleApprovals, RescheduleNotice } from '@/components/reschedule';
import { ExtraClassApprovals } from '@/components/extra-class';

// Every pending request to move a class. When the teacher and student agree (the other side
// accepts), the class moves without admin; a group batch, or a student admin marked below, needs admin.
export default async function AdminReschedulesPage({ searchParams }: { searchParams: { reschedule?: string } }) {
  const [session, adminOnly, students, rules] = await Promise.all([
    auth(),
    adminOnlyStudents(),
    prisma.user.findMany({ where: { role: 'STUDENT', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    scheduleRules(),
  ]);
  const marked = students.filter((s) => adminOnly.has(s.id));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reschedule requests"
        description="Students and teachers ask to move a class. In a one-to-one batch, once the other side accepts, the class moves by itself; group batches and the students below need you. Times in IST."
      />
      <RescheduleNotice message={searchParams.reschedule} />
      <Card>
        <CardHeader>
          <CardTitle>Waiting for approval</CardTitle>
          <CardDescription>The new time is checked again on approval, against the teacher’s other classes.</CardDescription>
        </CardHeader>
        <CardContent>
          <RescheduleApprovals where={{}} viewer={{ role: 'ADMIN', id: session!.user.id }} empty="No requests waiting." />
        </CardContent>
      </Card>
      <ExtraClassApprovals />
      <Card>
        <CardHeader>
          <CardTitle>Rules for moving and cancelling</CardTitle>
          <CardDescription>For requests from students and teachers. You can always move or cancel any class yourself.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveScheduleRules} className="flex flex-col gap-4 text-sm">
            <div className="flex flex-wrap gap-4">
              <label className="flex flex-col gap-1">
                Notice to move or cancel (hours)
                <Input name="noticeHours" type="number" min={0} max={72} required defaultValue={rules.noticeHours} className="w-28" />
              </label>
              <label className="flex flex-col gap-1">
                Move up to (days ahead)
                <Input name="daysAhead" type="number" min={7} max={365} required defaultValue={rules.daysAhead} className="w-28" />
              </label>
              <label className="flex flex-col gap-1">
                Tell me a class hasn&rsquo;t started after (minutes, 0 = off)
                <Input name="lateAlertMinutes" type="number" min={0} max={25} required defaultValue={rules.lateAlertMinutes} className="w-28" />
              </label>
            </div>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="studentCancel" defaultChecked={rules.studentCancel} className="mt-1" />
              <span>
                Students can cancel their own one-to-one classes
                <span className="block text-xs text-ink-subtle">Off: only you cancel classes.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="lateCancelCharge" defaultChecked={rules.lateCancelCharge} className="mt-1" />
              <span>
                Allow late cancellation, using one class credit
                <span className="block text-xs text-ink-subtle">Inside the notice, a student can still cancel; one credit comes off their prepaid pack.</span>
              </span>
            </label>
            <div>
              <SubmitButton>Save rules</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Students whose moves you approve</CardTitle>
          <CardDescription>For these students, the teacher and student can&rsquo;t move a class between themselves: every request comes to you.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {marked.length > 0 && (
            <ul className="flex flex-col divide-y divide-line">
              {marked.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <span className="text-ink">{s.name}</span>
                  <form action={setAdminOnly}>
                    <input type="hidden" name="studentId" value={s.id} />
                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form action={setAdminOnly} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="on" value="1" />
            <Select name="studentId" required defaultValue="">
              <option value="" disabled>
                Pick a student
              </option>
              {students
                .filter((s) => !adminOnly.has(s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </Select>
            <SubmitButton>Add</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
