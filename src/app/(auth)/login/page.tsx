'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import { Card, CardContent } from '@/components/ui/card';
import { GoogleLogoIcon } from '@/components/ui/icons';
import { Logo } from '@/components/ui/logo';

export default function LoginPage() {
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [loading, setLoading] = useState(false);

  // Read directly from window instead of next/navigation's useSearchParams,
  // which would force this page out of static rendering (needs a Suspense
  // boundary otherwise) just to show one optional error message.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('reset') === '1') {
      setNotice('Password changed. Log in with your new password.');
    }
    if (new URLSearchParams(window.location.search).get('error') === 'AccessDenied') {
      setError('That Google account isn’t a student or admin account on this platform.');
    }
  }, []);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(undefined);

    const result = await signIn('credentials', {
      email: formData.get('email'),
      password: formData.get('password'),
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError('Incorrect email or password.');
      return;
    }

    window.location.href = '/dashboard';
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
      <Link href="/" className="mb-6">
        <Logo tagline className="text-2xl" />
      </Link>
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-4">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">Log in</h1>
          {notice && <p className="rounded-md bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>}
          <form action={handleSubmit} className="flex flex-col gap-3">
            <Field label="Email">
              <Input name="email" type="email" required autoComplete="email" />
            </Field>
            <Field label="Password">
              <Input name="password" type="password" required autoComplete="current-password" />
            </Field>
            <ErrorText>{error}</ErrorText>
            <SubmitButton>{loading ? 'Logging in...' : 'Log in'}</SubmitButton>
            <Link href="/forgot-password" className="text-center text-sm font-medium text-primary-600 hover:text-primary-700">
              Forgot password?
            </Link>
          </form>

          <div className="flex items-center gap-3 text-xs text-ink-subtle">
            <div className="h-px flex-1 bg-line" />
            or, students and admin
            <div className="h-px flex-1 bg-line" />
          </div>

          <button
            onClick={() => signIn('google', { callbackUrl: '/dashboard' })}
            className="flex items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-muted shadow-sm transition-colors hover:bg-canvas"
          >
            <GoogleLogoIcon className="h-4 w-4" />
            Continue with Google
          </button>
        </CardContent>
      </Card>
    </main>
  );
}
