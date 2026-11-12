import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RescheduleApprovals, RescheduleNotice } from '@/components/reschedule';
import { ExtraClassApprovals } from '@/components/extra-class';

// Every pending request to move a class. Teachers also approve their students' requests from their
// Classes page; a teacher's own request needs admin.
export default function AdminReschedulesPage({ searchParams }: { searchParams: { reschedule?: string } }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Reschedule requests" description="Students and teachers ask to move a class; approving moves it and emails the batch. Times in IST." />
      <RescheduleNotice message={searchParams.reschedule} />
      <Card>
        <CardHeader>
          <CardTitle>Waiting for approval</CardTitle>
          <CardDescription>The new time is checked again on approval, against the teacher’s other classes.</CardDescription>
        </CardHeader>
        <CardContent>
          <RescheduleApprovals where={{}} empty="No requests waiting." />
        </CardContent>
      </Card>
      <ExtraClassApprovals />
    </div>
  );
}
