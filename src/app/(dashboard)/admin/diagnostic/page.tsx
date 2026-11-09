import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { SUBJECTS } from '@/config/site';
import { SKILLS, SKILL_LABEL } from '@/lib/diagnostic';
import { saveQuestion } from './actions';

// Admin → Diagnostic: the free test's question bank, by class and subject. Each question is tagged
// with one of four skills; a test takes up to 12, spread across them. Sample questions are seeded
// examples to replace.
const GRADES = [...Array.from({ length: 10 }, (_, i) => String(i + 3)), 'college'];
const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';

type Q = { id?: string; grade: string; subject: string; skill: string; prompt: string; options: string[]; answerIndex: number; active: boolean };

function QuestionForm({ q, submit }: { q: Q; submit: string }) {
  return (
    <form action={saveQuestion} className="grid gap-2 sm:grid-cols-[1fr_1fr]">
      {q.id && <input type="hidden" name="id" value={q.id} />}
      <input type="hidden" name="grade" value={q.grade} />
      <input type="hidden" name="subject" value={q.subject} />
      <textarea name="prompt" required defaultValue={q.prompt} rows={2} placeholder="Question" aria-label="Question" className="rounded border border-line p-2 text-sm sm:col-span-2" />
      <textarea name="options" required defaultValue={q.options.join('\n')} rows={4} placeholder={'One option a line\n(2 to 6)'} aria-label="Options, one a line" className="rounded border border-line p-2 text-sm" />
      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          Correct option
          <input name="answer" type="number" min={1} max={6} required defaultValue={q.answerIndex + 1} className={`${control} w-16`} />
        </label>
        <select name="skill" defaultValue={q.skill} aria-label="Skill" className={control}>
          {SKILLS.map((s) => (
            <option key={s} value={s}>
              {SKILL_LABEL[s]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={q.active} /> In use
        </label>
        <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary', className: 'self-start' })}>
          {submit}
        </button>
      </div>
    </form>
  );
}

export default async function DiagnosticBankPage({ searchParams }: { searchParams: { grade?: string; subject?: string } }) {
  const grade = GRADES.includes(searchParams.grade ?? '') ? searchParams.grade! : '5';
  const subject = SUBJECTS.includes(searchParams.subject ?? '') ? searchParams.subject! : 'Maths';
  const [questions, attempts] = await Promise.all([
    prisma.diagnosticQuestion.findMany({ where: { grade, subject }, orderBy: [{ skill: 'asc' }, { createdAt: 'asc' }] }),
    prisma.diagnosticAttempt.count({ where: { grade, subject, submittedAt: { not: null } } }),
  ]);
  const inUse = questions.filter((q) => q.active);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Diagnostic test" description="The free test's questions for each class and subject. A test takes up to 12, spread across the four skills." />
      <form className="flex flex-wrap items-center gap-2">
        <select name="grade" defaultValue={grade} aria-label="Class" className={control}>
          {GRADES.map((g) => (
            <option key={g} value={g}>
              {g === 'college' ? 'College' : `Class ${g}`}
            </option>
          ))}
        </select>
        <select name="subject" defaultValue={subject} aria-label="Subject" className={control}>
          {SUBJECTS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
          Show
        </button>
      </form>
      <p className="text-sm text-ink-muted">
        {inUse.length} in use ({SKILLS.map((s) => `${SKILL_LABEL[s]} ${inUse.filter((q) => q.skill === s).length}`).join(', ')}) · {attempts} tests taken.
        {inUse.length === 0 && ' Families picking this class and subject are offered a free demo instead.'}
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Add a question</CardTitle>
        </CardHeader>
        <CardContent>
          <QuestionForm q={{ grade, subject, skill: 'RECALL', prompt: '', options: [], answerIndex: 0, active: true }} submit="Add question" />
        </CardContent>
      </Card>
      {questions.map((q) => (
        <Card key={q.id}>
          <CardContent className="flex flex-col gap-2">
            <p className="text-xs text-ink-subtle">
              {SKILL_LABEL[q.skill as keyof typeof SKILL_LABEL] ?? q.skill}
              {q.isSample && <span className="ml-2 rounded bg-warning-soft px-1.5 py-0.5 font-medium text-ink">Sample: replace before launch</span>}
              {!q.active && <span className="ml-2 text-ink-muted">Not in use</span>}
            </p>
            <QuestionForm key={`${q.prompt}|${q.active}|${q.answerIndex}`} q={q} submit="Save" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
