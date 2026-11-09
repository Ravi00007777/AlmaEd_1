import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';
import { SUBJECTS } from '@/config/site';
import { TEST_MINUTES, TEST_SIZE } from '@/lib/diagnostic';
import { startDiagnostic } from '@/lib/diagnostic-actions';

export const metadata: Metadata = {
  title: 'Free diagnostic test',
  description: `A free ${TEST_MINUTES}-minute test for your child: recall, understanding, application and reasoning, with a report and a suggested plan.`,
  alternates: { canonical: '/diagnostic' },
};

const GRADES = [...Array.from({ length: 10 }, (_, i) => String(i + 3)), 'college'];
const control = 'h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-primary-500 focus:outline-none';

export default function DiagnosticStart({ searchParams }: { searchParams: { none?: string; busy?: string; grade?: string; subject?: string } }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-xl items-center px-4">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-lg" />
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Free diagnostic test</h1>
          <p className="mt-2 text-ink-muted">
            About {TEST_SIZE} questions, {TEST_MINUTES} minutes. Your child gets a report on four skills: recall, understanding, application and
            reasoning, with strengths, gaps and a suggested plan.
          </p>
        </div>
        {searchParams.none && (
          <p className="rounded-lg border border-warning-line bg-warning-soft p-3 text-sm text-ink">
            The test for this class and subject isn&rsquo;t ready yet.{' '}
            <Link href={`/book?grade=${searchParams.grade ?? ''}`} className="font-semibold text-primary-600 underline">
              Book a free demo
            </Link>{' '}
            instead, and a mentor will assess your child live.
          </p>
        )}
        {searchParams.busy && <p className="rounded-lg border border-warning-line bg-warning-soft p-3 text-sm text-ink">Too many tests started from here. Please try again in an hour.</p>}
        <form action={startDiagnostic} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Class
            <select name="grade" required defaultValue={searchParams.grade ?? ''} className={control}>
              <option value="" disabled>
                Choose the class
              </option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g === 'college' ? 'College' : `Class ${g}`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Subject
            <select name="subject" required defaultValue={searchParams.subject ?? ''} className={control}>
              <option value="" disabled>
                Choose the subject
              </option>
              {SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={buttonVariants({ size: 'lg' })}>
            Start the test
          </button>
        </form>
      </main>
    </div>
  );
}
