import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';

export const metadata: Metadata = { title: 'Parent portal', robots: { index: false } };

// The parent portal's frame. Each page checks the parent's own session (src/lib/parent-session.ts).
export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <Link href="/parent" aria-label="Parent portal home">
            <Logo className="text-lg" />
          </Link>
          <span className="text-sm text-ink-subtle">Parent portal</span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
    </div>
  );
}
