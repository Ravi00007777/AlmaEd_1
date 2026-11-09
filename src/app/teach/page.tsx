import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { CheckIcon } from '@/components/ui/icons';
import { ApplyForm } from './form';

export const metadata: Metadata = {
  title: 'Teach with AlmaED',
  description: 'Students and graduates of IIT, NIT and AIIMS: teach Maths, Physics, Chemistry or Biology 1-on-1, online, with AlmaED.',
  alternates: { canonical: '/teach' },
};

// TODO(owner): pay, hours expected and the selection steps, once decided. Only what AlmaED does today is said here.
const WHY = [
  'Teach 1-on-1, online, from wherever you are',
  'Pick the subjects and classes you know best',
  'Classes, reminders and calendars are organised for you',
  'AlmaED handles families and payments',
];

export default function TeachPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-xl" />
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Teach with AlmaED</h1>
          <p className="mt-3 text-lg text-ink-muted">
            Are you studying at, or a graduate of, IIT, NIT or AIIMS? Teach Maths, Physics, Chemistry or Biology to students from class 3 to college, 1-on-1.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {WHY.map((w) => (
            <li key={w} className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
              <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-success" />
              {w}
            </li>
          ))}
        </ul>
        <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="mb-4 text-xl font-semibold">Apply</h2>
          <ApplyForm />
        </section>
      </main>
    </div>
  );
}
