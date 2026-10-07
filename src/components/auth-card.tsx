import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Logo } from '@/components/ui/logo';

// The frame shared by log in, forgot/reset password and register: logo, then one centred card.
export function AuthCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-primary-50 via-canvas to-canvas p-4 sm:p-6">
      <Link href="/" className="mb-6 rounded-md" aria-label="AlmaEd home">
        <Logo tagline className="text-2xl" />
      </Link>
      <Card className="w-full max-w-sm shadow-md">
        <CardContent className="flex flex-col gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{title}</h1>
            {description && <p className="mt-1 text-sm text-ink-subtle">{description}</p>}
          </div>
          {children}
        </CardContent>
      </Card>
    </main>
  );
}
