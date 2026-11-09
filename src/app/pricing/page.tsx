import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';
import { CheckIcon } from '@/components/ui/icons';
import { CLASS_BANDS, DURATIONS, INCLUDED, PRICES, REFUND_POLICY, rupees } from '@/config/pricing';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'AlmaED plans for live 1-on-1 online tutoring: by class, for 3, 6 or 12 months. Book a free demo first.',
  alternates: { canonical: '/pricing' },
};

// Every number comes from src/config/pricing.ts; until the owner sets them they show as ₹XXX / X.
export default function PricingPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-xl" />
          </Link>
          <Link href="/book" className={buttonVariants({ size: 'md' })}>
            Book a FREE Demo
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Plans and pricing</h1>
          <p className="mt-2 max-w-2xl text-ink-muted">Every plan is live 1-on-1 with your child&rsquo;s own mentor. Longer plans cost less a class. Start with a free demo.</p>
        </div>
        {CLASS_BANDS.map((band) => (
          <section key={band.id} aria-labelledby={`band-${band.id}`} className="flex flex-col gap-3">
            <h2 id={`band-${band.id}`} className="text-xl font-semibold">
              {band.name}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-3">
              {DURATIONS.map((m) => {
                const p = PRICES[band.id][m];
                return (
                  <li key={m} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-5">
                    <p className="text-sm font-medium text-ink-muted">{m} months</p>
                    <p className="text-3xl font-bold text-ink">
                      {rupees(p.perClass)}
                      <span className="text-sm font-normal text-ink-muted"> / class</span>
                    </p>
                    <p className="text-sm text-ink-muted">{p.classesPerWeek ?? 'X'} classes a week</p>
                    <Link href={`/book?grade=${band.id}`} className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'mt-2' })}>
                      Book a free demo
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="text-xl font-semibold">Every plan includes</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {INCLUDED.map((x) => (
              <li key={x} className="flex items-start gap-3 text-sm">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-success" />
                {x}
              </li>
            ))}
          </ul>
        </section>
        <section id="refunds" className="scroll-mt-20">
          <h2 className="text-xl font-semibold">Refund policy</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-muted">{REFUND_POLICY ?? 'Our refund policy will be published here soon. Until then, please ask us before paying.'}</p>
        </section>
      </main>
    </div>
  );
}
