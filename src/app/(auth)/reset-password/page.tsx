'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { resetPassword } from '@/lib/password-reset-actions';
import { AuthCard } from '@/components/auth-card';
import { Field, PasswordInput, SubmitButton, ErrorText } from '@/components/form';

export default function ResetPasswordPage() {
  const [state, formAction] = useFormState(resetPassword, undefined);
  const [token, setToken] = useState('');

  // Read from window like the login page does, so this page stays static.
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '');
  }, []);

  return (
    <AuthCard title="Choose a new password" description="At least 8 characters.">
      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        <Field label="New password">
          <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
        </Field>
        <Field label="Repeat it">
          <PasswordInput name="confirm" required minLength={8} autoComplete="new-password" />
        </Field>
        <ErrorText>{state?.error}</ErrorText>
        <SubmitButton>Save new password</SubmitButton>
      </form>
      <Link href="/forgot-password" className="text-center text-sm font-medium text-primary-600 hover:text-primary-700">
        Link not working? Get a new one
      </Link>
    </AuthCard>
  );
}
