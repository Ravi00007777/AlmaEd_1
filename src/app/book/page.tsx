import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { openDemoSlots } from '@/lib/demo-request-actions';
import { prisma } from '@/lib/prisma';
import { BookForm } from './book-form';

export const metadata: Metadata = { title: 'Book a free demo · AlmaEd' };
export const dynamic = 'force-dynamic';

// Public: a parent picks a free demo time (from the teachers' free hours) or asks for a call. With
// ?link=<slug> it is that booking link's page (Admin → Demo classes): its title, and only its hosts' times.
export default async function BookPage({ searchParams }: { searchParams: { link?: string } }) {
  const link = searchParams.link ? await prisma.bookingLink.findFirst({ where: { slug: searchParams.link, active: true } }).catch(() => null) : null;
  const slots = await openDemoSlots(link?.teacherIds);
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
        <h1 className="text-3xl font-semibold tracking-tight">{link?.title ?? 'Book a free demo class'}</h1>
        {link?.description && <p className="mt-2 whitespace-pre-line text-sm text-ink">{link.description}</p>}
        <p className="mt-2 text-sm text-ink-muted">
          {link ? `${link.minutes} minutes. ` : ''}Pick a time that suits you. We’ll confirm it and send the class link. Times are in IST.
        </p>
        <div className="mt-8 rounded-lg border border-line bg-surface p-5">
          <BookForm slots={slots.map((s) => s.toISOString())} link={link?.slug} />
        </div>
      </main>
    </div>
  );
}
