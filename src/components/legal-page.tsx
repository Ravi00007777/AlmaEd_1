import Link from 'next/link';
import { Logo } from '@/components/ui/logo';

// Shared frame for the public Privacy Policy and Terms pages.
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-xl" />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-ink-subtle">Last updated {updated}</p>
        <div className="mt-8 flex flex-col gap-6 leading-relaxed text-ink-muted [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
        <p className="mt-12 text-sm text-ink-subtle">
          Questions? Email <a className="text-primary-600 underline" href="mailto:almaed021@gmail.com">almaed021@gmail.com</a> or call{' '}
          <a className="text-primary-600 underline" href="tel:+917363088804">+91 73630 88804</a>.
        </p>
      </main>
    </div>
  );
}
