import { prisma } from '@/lib/prisma';
import { band, BANDS, classReports, FAMILY_SUMMARY_KEY, lateMinutes, ON_TIME_MINUTES, teacherScorecards, type Band } from '@/lib/class-reports';
import { MEASURES, type Measure } from '@/lib/meet-notes';
import { TeacherScorecards } from '@/components/teacher-scorecards';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Fold } from '@/components/ui/fold';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { SubmitButton } from '@/components/form';
import { reviewClassReport, saveAiSettings, setFamilySummary } from './actions';
import { aiSettings } from '@/lib/ai-settings';
import { PROBLEM_KEY } from '@/lib/gemini-notes';
import { ZOOM_PROBLEM_KEY, zoomConfigured } from '@/lib/zoom-notes';
import { EmptyState } from '@/components/ui/empty-state';
import { VideoIcon } from '@/components/ui/icons';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

// Admin → Class reports: the AI report of each class of the last 30 days that has one (from the
// teacher's voice the Meet notes extension recorded, or Gemini notes the teacher pasted), with the teacher's tips.
// Worst class health first (Critical, Review, Monitor, Healthy, then older reports without a score).
const BADGE: Record<Band, BadgeVariant> = { Critical: 'danger', Review: 'warning', Monitor: 'info', Healthy: 'success' };
const rank = (b: Band | null) => (b ? BANDS.indexOf(b) : BANDS.length);

export default async function ClassReportsPage() {
  const [all, familyOn, ai] = await Promise.all([
    classReports({ from: new Date(Date.now() - 30 * 864e5), workspace: adminWorkspace() }),
    prisma.appSetting.findUnique({ where: { key: FAMILY_SUMMARY_KEY } }).then((r) => r?.value === 'on'),
    aiSettings(),
  ]);
  // Stable sort: newest first within each band.
  const reports = all.map((r) => ({ ...r, band: band(r.a) })).sort((x, y) => rank(x.band) - rank(y.band));
  const count = (b: Band) => reports.filter((r) => r.band === b).length;
  // Like Wise: Critical and Review classes are admin's to-do list until reviewed.
  const toReview = reports.filter((r) => (r.band === 'Critical' || r.band === 'Review') && !r.a.review).length;
  const late = (m: number | null) => (m == null ? null : m <= ON_TIME_MINUTES ? 'Teacher joined on time' : `Teacher joined ${m} min late`);
  const list = (items: string[]) => <ul className="list-disc pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
  const zoomSide = adminWorkspace() === 'zoom';
  // Each dashboard's source: Gemini notes for Meet classes, Zoom's transcripts for the Zoom dashboard.
  const geminiProblem = zoomSide
    ? zoomConfigured()
      ? (await prisma.appSetting.findUnique({ where: { key: ZOOM_PROBLEM_KEY } }))?.value
      : 'Zoom is not connected yet: set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET in Vercel (a Zoom Server-to-Server OAuth app).'
    : (await prisma.appSetting.findUnique({ where: { key: PROBLEM_KEY } }))?.value;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Class reports"
        description={`AI reports of the last 30 days' classes, worst class health first. Each class's report is written by itself ${zoomSide ? "from the class's Zoom cloud-recording transcript (or Zoom's meeting summary)" : 'from the Notes by Gemini that Google Meet attaches to its event in your Google Calendar'}, within about an hour of the class. Admins get yesterday's by email each morning, and Critical ones straight away.`}
      />
      {geminiProblem && <p className="rounded-md border border-warning-line bg-warning-soft px-3 py-2 text-sm text-ink">{zoomSide ? 'Zoom class summaries are off' : 'Gemini notes can’t be read'}: {geminiProblem}</p>}
      {reports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Teachers</CardTitle>
            <CardDescription>
              From these reports: average class health, this week against last (shown when it moved 5 or more), bands, how often the teacher joined the Meet on time (within {ON_TIME_MINUTES} minutes, Meet notes extension), and their strongest and weakest part of teaching.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TeacherScorecards cards={teacherScorecards(all)} />
          </CardContent>
        </Card>
      )}
      {reports.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          {toReview > 0 && <Badge variant="danger">To review: {toReview}</Badge>}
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
                {a.review && <Badge variant="neutral">Reviewed {formatIstDayLabel(new Date(a.review.at))}</Badge>}
              </p>
              {a.flags && a.flags.length > 0 && (
                <ul className="flex flex-col gap-1 rounded-md bg-surface-muted px-3 py-2">
                  {a.flags.map((f, i) => (
                    <li key={i} className={a.review?.notTrue?.includes(i) ? 'text-ink-subtle' : undefined}>
                      <span className={a.review?.notTrue?.includes(i) ? 'line-through' : undefined}>
                        <span className="font-medium capitalize">{f.level}:</span> {f.what}
                        {f.quote && <span className="text-ink-muted"> “{f.quote}”</span>}
                      </span>
                      {a.review?.notTrue?.includes(i) && ' (not true)'}
                    </li>
                  ))}
                </ul>
              )}
              {a.review?.note && (
                <p>
                  <span className="text-ink-subtle">Admin note: </span>
                  {a.review.note}
                </p>
              )}
              {(a.measures || late(lateMinutes(a, at))) && (
                <p className="text-ink-muted">
                  {[late(lateMinutes(a, at)), a.measures && (Object.keys(MEASURES) as Measure[]).map((m) => `${MEASURES[m]} ${a.measures![m]}/10`).join(' · ')].filter(Boolean).join(' · ')}
                </p>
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
              <details className="rounded-md border border-line px-3 py-2">
                <summary className="cursor-pointer font-medium text-primary-700">{a.review ? 'Change review' : 'Review'}</summary>
                <form action={reviewClassReport} className="mt-2 flex flex-col gap-2">
                  <input type="hidden" name="classId" value={classId} />
                  {(a.flags ?? []).map((f, i) => (
                    <label key={i} className="flex items-start gap-2">
                      <input type="checkbox" name="notTrue" value={i} defaultChecked={a.review?.notTrue?.includes(i)} className="mt-1" />
                      <span>
                        Not true: {f.what}
                        <span className="block text-xs text-ink-subtle">It stops counting towards this class&rsquo;s band and the teacher&rsquo;s scorecard.</span>
                      </span>
                    </label>
                  ))}
                  <textarea
                    name="note"
                    maxLength={1000}
                    defaultValue={a.review?.note}
                    placeholder="Note (optional): what you checked or did, e.g. spoke to the teacher"
                    className="min-h-16 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
                  />
                  <div>
                    <SubmitButton>Mark reviewed</SubmitButton>
                  </div>
                </form>
              </details>
            </CardContent>
          </Card>
        ))
      )}

      <Fold title="AI settings" description={<>How the AI class report is written and what it fills in. Applies to reports made from now on.</>}>
        <form action={saveAiSettings} className="flex flex-col gap-3 text-sm">
          <label className="flex flex-col gap-1">
            Your instructions for the class report (optional)
            <textarea
              name="reportPrompt"
              maxLength={1000}
              defaultValue={ai.reportPrompt}
              placeholder="e.g. Note whether the teacher gave a real-life example. Check that homework was set for board exam students."
              className="min-h-20 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
            />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="autoTitles" defaultChecked={ai.autoTitles} className="mt-1" />
            <span>
              Name each class from its report
              <span className="block text-xs text-ink-subtle">A class without a topic gets one, e.g. &ldquo;Fractions, Decimals&rdquo;. Topics you typed are never changed.</span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="shareNotes" defaultChecked={ai.shareNotes} className="mt-1" />
            <span>
              Share the report with the student as class notes
              <span className="block text-xs text-ink-subtle">
                When the teacher wrote no notes, the summary and homework appear under &ldquo;From your teachers&rdquo;, and revision questions are made from them. Never the tips or flags. Turn on only once families have agreed to AI notes.
              </span>
            </span>
          </label>
          <div>
            <SubmitButton>Save</SubmitButton>
          </div>
        </form>
      </Fold>

      <Fold title="Class summary to families" description={<>After each class report, email the family a short summary: what was taught, homework and how the child took part. Never the teacher&rsquo;s tips or flags. Turn on only once families have agreed to AI notes of their classes.</>}>
        <form action={setFamilySummary} className="flex items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="on" defaultChecked={familyOn} />
            Email families a class summary
          </label>
          <SubmitButton>Save</SubmitButton>
        </form>
      </Fold>
    </div>
  );
}
