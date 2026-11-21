import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { saveStudentDetails } from '@/lib/student-details-actions';
import { timeZonesOf, ZONES } from '@/lib/time-zone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

/** Profile: the student's school, class, board, parent's name and time zone. */
export async function StudentDetailsCard({ studentId }: { studentId: string }) {
  const d = await prisma.studentDetails.findUnique({ where: { studentId } });
  const tz = (await timeZonesOf([studentId])).get(studentId) ?? 'Asia/Kolkata';
  return (
    <Card>
      <CardHeader>
        <CardTitle>Student details</CardTitle>
        <CardDescription>Helps your teachers plan the right lessons.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={saveStudentDetails} className="grid gap-3 sm:grid-cols-2">
          <Field label="School">
            <Input name="school" maxLength={100} defaultValue={d?.school ?? ''} />
          </Field>
          <Field label="Class / grade">
            <Input name="grade" maxLength={100} defaultValue={d?.grade ?? ''} />
          </Field>
          <Field label="Board (CBSE, ICSE, state…)">
            <Input name="board" maxLength={100} defaultValue={d?.board ?? ''} />
          </Field>
          <Field label="Parent’s name">
            <Input name="parentName" maxLength={100} defaultValue={d?.parentName ?? ''} />
          </Field>
          <Field label="Time zone (if you live outside India, class times also show in yours)">
            <select name="timeZone" defaultValue={tz} className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink">
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {z === 'Asia/Kolkata' ? 'India (IST)' : z.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <SubmitButton>Save</SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/** Dashboard: a nudge until the details are filled in. */
export async function StudentDetailsNudge({ studentId }: { studentId: string }) {
  if (await prisma.studentDetails.findUnique({ where: { studentId }, select: { studentId: true } })) return null;
  return (
    <Card className="mb-4">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5 text-sm">
        <span className="text-ink">Tell us the student’s school, class and board, so teachers can plan the right lessons.</span>
        <Link href="/student/profile" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Add details
        </Link>
      </CardContent>
    </Card>
  );
}
