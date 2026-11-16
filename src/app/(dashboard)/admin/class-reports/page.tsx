import { classReports } from '@/lib/class-reports';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { VideoIcon } from '@/components/ui/icons';

// Admin → Class reports: the AI report of each class of the last 30 days that has one (from the
// Meet notes extension's captions or Gemini notes the teacher pasted), with the teacher's tips.
export default async function ClassReportsPage() {
  const reports = await classReports({ from: new Date(Date.now() - 30 * 864e5) });
  const list = (items: string[]) => <ul className="list-disc pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Class reports"
        description="AI reports of the last 30 days' classes, from the Meet notes extension or Gemini notes the teacher pasted. Admins get yesterday's by email each morning."
      />
      {reports.length === 0 ? (
        <Card>
          <CardContent className="pt-5">
            <EmptyState
              icon={<VideoIcon className="h-8 w-8" />}
              title="No class reports yet"
              description="Teachers get one by using the Meet notes extension, or by pasting Gemini's notes under the class on their Classes page."
            />
          </CardContent>
        </Card>
      ) : (
        reports.map(({ classId, at, batch, teacher, a }) => (
          <Card key={classId}>
            <CardContent className="flex flex-col gap-2 pt-5 text-sm text-ink">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-semibold">{batch}</span>
                <span className="text-ink-muted">{teacher}</span>
                <span className="text-ink-subtle">
                  {formatIstDayLabel(at)}, {formatIstTime(at)} IST
                </span>
              </p>
              <p>{a.summary}</p>
              {a.topics.length > 0 && (
                <p>
                  <span className="text-ink-subtle">Topics: </span>
                  {a.topics.join(', ')}
                </p>
              )}
              <p>
                <span className="text-ink-subtle">Homework: </span>
                {a.homework}
              </p>
              <p>
                <span className="text-ink-subtle">Student: </span>
                {a.engagement}
                {a.teacherShare != null && <span className="text-ink-subtle"> · teacher spoke {a.teacherShare}%</span>}
              </p>
              {a.studentQuestions.length > 0 && (
                <div>
                  <span className="text-ink-subtle">Student asked:</span>
                  {list(a.studentQuestions)}
                </div>
              )}
              {a.strengths?.length > 0 && (
                <div>
                  <span className="text-ink-subtle">Went well:</span>
                  {list(a.strengths)}
                </div>
              )}
              {a.improve?.length > 0 && (
                <div>
                  <span className="text-ink-subtle">Teacher to improve:</span>
                  {list(a.improve)}
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
