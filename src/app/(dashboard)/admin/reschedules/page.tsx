import { auth } from '@/lib/auth';
import { scheduleRules } from '@/lib/reschedule-rules';
import { saveScheduleRules } from '@/lib/reschedule-actions';
import { Input, SubmitButton } from '@/components/form';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RescheduleApprovals, RescheduleNotice } from '@/components/reschedule';
import { ExtraClassApprovals } from '@/components/extra-class';

// Every pending request to move a class: admin approves them all, whoever asked (the bell in the top bar counts them).
export default async function AdminReschedulesPage({ searchParams }: { searchParams: { reschedule?: string } }) {
  const [session, rules] = await Promise.all([auth(), scheduleRules()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reschedule requests"
        description="Students and teachers ask to move a class, and you approve or decline each one. Times in IST."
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
    </div>
  );
}
