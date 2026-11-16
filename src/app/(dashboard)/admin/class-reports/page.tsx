import { prisma } from '@/lib/prisma';
import { band, BANDS, classReports, FAMILY_SUMMARY_KEY, type Band } from '@/lib/class-reports';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { SubmitButton } from '@/components/form';
import { setFamilySummary } from './actions';
import { EmptyState } from '@/components/ui/empty-state';
import { VideoIcon } from '@/components/ui/icons';

// Admin → Class reports: the AI report of each class of the last 30 days that has one (from the
// Meet notes extension's captions or Gemini notes the teacher pasted), with the teacher's tips.
// Worst class health first (Critical, Review, Monitor, Healthy, then older reports without a score).
const BADGE: Record<Band, BadgeVariant> = { Critical: 'danger', Review: 'warning', Monitor: 'info', Healthy: 'success' };
const rank = (b: Band | null) => (b ? BANDS.indexOf(b) : BANDS.length);

export default async function ClassReportsPage() {
  const [all, familyOn] = await Promise.all([
    classReports({ from: new Date(Date.now() - 30 * 864e5) }),
    prisma.appSetting.findUnique({ where: { key: FAMILY_SUMMARY_KEY } }).then((r) => r?.value === 'on'),
  ]);
  // Stable sort: newest first within each band.
  const reports = all.map((r) => ({ ...r, band: band(r.a) })).sort((x, y) => rank(x.band) - rank(y.band));
  const count = (b: Band) => reports.filter((r) => r.band === b).length;
  const list = (items: string[]) => <ul className="list-disc pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Class reports"
        description="AI reports of the last 30 days' classes, from the Meet notes extension or Gemini notes the teacher pasted, worst class health first. Admins get yesterday's by email each morning, and Critical ones straight away."
      />
      {reports.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          {BANDS.map((b) => (
            <Badge key={b} variant={BADGE[b]}>
              {b}: {count(b)}
            </Badge>
          ))}
        </div>
      )}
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
        reports.map(({ classId, at, batch, teacher, a, band: b }) => (
          <Card key={classId}>
            <CardContent className="flex flex-col gap-2 pt-5 text-sm text-ink">
              <p className="flex flex-wrap items-baseline gap-2">
                {b && (
                  <Badge variant={BADGE[b]}>
                    {b} · {a.score}
                  </Badge>
                )}
                <span className="font-semibold">{batch}</span>
                <span className="text-ink-muted">{teacher}</span>
                <span className="text-ink-subtle">
                  {formatIstDayLabel(at)}, {formatIstTime(at)} IST
                </span>
              </p>
              {a.flags && a.flags.length > 0 && (
                <ul className="flex flex-col gap-1 rounded-md bg-surface-muted px-3 py-2">
                  {a.flags.map((f, i) => (
                    <li key={i}>
                      <span className="font-medium capitalize">{f.level}:</span> {f.what}
                      {f.quote && <span className="text-ink-muted"> “{f.quote}”</span>}
                    </li>
                  ))}
                </ul>
              )}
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
      <Card>
        <CardHeader>
          <CardTitle>Class summary to families</CardTitle>
          <CardDescription>
            After each class report, email the family a short summary: what was taught, homework and how the child took part. Never the teacher&rsquo;s tips or flags. Turn on only once families have agreed to AI notes of their classes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={setFamilySummary} className="flex items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="on" defaultChecked={familyOn} />
              Email families a class summary
            </label>
            <SubmitButton>Save</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
