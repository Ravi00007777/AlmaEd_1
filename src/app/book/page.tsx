import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { openDemoSlots } from '@/lib/demo-request-actions';
import { BookForm } from './book-form';

export const metadata: Metadata = { title: 'Book a free demo · AlmaEd' };
export const dynamic = 'force-dynamic';

// Public: a parent picks a free demo time (from the teachers' free hours) or asks for a call.
export default async function BookPage() {
  const slots = await openDemoSlots();
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-xl items-center px-4 sm:px-6">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-xl" />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Book a free demo class</h1>
        <p className="mt-2 text-sm text-ink-muted">Pick a time that suits you. We’ll confirm it and send the class link. Times are in IST.</p>
        <div className="mt-8 rounded-lg border border-line bg-surface p-5">
          <BookForm slots={slots.map((s) => s.toISOString())} />
        </div>
      </main>
    </div>
  );
}
