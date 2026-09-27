import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
      <Link href="/" className="mb-6">
        <Logo tagline className="text-2xl" />
      </Link>
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">Accounts are added by admin</h1>
          <p className="text-sm text-ink-subtle">
            AlmaEd doesn&rsquo;t have public sign-up. Ask your school admin to add you as a student, then log in
            below with the email and password (or Google account) they set up for you.
          </p>
          <Link href="/login" className={buttonVariants({ className: 'w-full' })}>
            Go to log in
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
