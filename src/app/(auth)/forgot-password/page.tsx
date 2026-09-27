'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { requestPasswordReset } from '@/lib/password-reset-actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import { Card, CardContent } from '@/components/ui/card';
import { Logo } from '@/components/ui/logo';

export default function ForgotPasswordPage() {
  const [state, formAction] = useFormState(requestPasswordReset, undefined);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
      <Link href="/" className="mb-6">
        <Logo tagline className="text-2xl" />
      </Link>
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-4">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">Forgot your password?</h1>
          {state && 'message' in state ? (
            <p className="text-sm text-ink-muted">{state.message}</p>
          ) : (
            <form action={formAction} className="flex flex-col gap-3">
              <p className="text-sm text-ink-subtle">Enter your account email and we&rsquo;ll send you a link to set a new password.</p>
              <Field label="Email">
                <Input name="email" type="email" required autoComplete="email" />
              </Field>
              <ErrorText>{state && 'error' in state ? state.error : undefined}</ErrorText>
              <SubmitButton>Send reset link</SubmitButton>
            </form>
          )}
          <Link href="/login" className="text-center text-sm font-medium text-primary-600 hover:text-primary-700">
            Back to log in
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
