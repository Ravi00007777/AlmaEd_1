import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { BookingFlow } from './booking-flow';

export const metadata: Metadata = {
  title: 'Book a free demo class',
  description: 'Book a free 1-on-1 demo class with an AlmaED mentor from IIT, NIT or AIIMS. Classes 3–12, college, JEE and NEET.',
  alternates: { canonical: '/book' },
};

// The booking flow, pre-filled from a program page's link (?grade=9-10&goal=JEE&board=…).
export default function BookPage({ searchParams }: { searchParams: { grade?: string; goal?: string; board?: string; ref?: string } }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-xl items-center px-4">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-lg" />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
        <BookingFlow prefill={{ grade: searchParams.grade, goal: searchParams.goal, board: searchParams.board, ref: searchParams.ref }} />
      </main>
    </div>
  );
}
