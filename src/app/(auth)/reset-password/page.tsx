'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { resetPassword } from '@/lib/password-reset-actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import { Card, CardContent } from '@/components/ui/card';
import { Logo } from '@/components/ui/logo';

export default function ResetPasswordPage() {
  const [state, formAction] = useFormState(resetPassword, undefined);
  const [token, setToken] = useState('');

  // Read from window like the login page does, so this page stays static.
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '');
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
      <Link href="/" className="mb-6">
        <Logo tagline className="text-2xl" />
      </Link>
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-4">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">Choose a new password</h1>
          <form action={formAction} className="flex flex-col gap-3">
            <input type="hidden" name="token" value={token} />
            <Field label="New password">
              <Input name="password" type="password" required minLength={8} autoComplete="new-password" />
            </Field>
            <Field label="Repeat it">
              <Input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
            </Field>
            <ErrorText>{state?.error}</ErrorText>
            <SubmitButton>Save new password</SubmitButton>
          </form>
          <Link href="/forgot-password" className="text-center text-sm font-medium text-primary-600 hover:text-primary-700">
            Link not working? Get a new one
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
