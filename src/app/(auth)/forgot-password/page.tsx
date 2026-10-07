'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { requestPasswordReset } from '@/lib/password-reset-actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import { AuthCard } from '@/components/auth-card';

export default function ForgotPasswordPage() {
  const [state, formAction] = useFormState(requestPasswordReset, undefined);

  return (
    <AuthCard title="Forgot your password?" description={<>Enter your account email and we&rsquo;ll send you a link to set a new password.</>}>
      {state && 'message' in state ? (
        <p className="rounded-md bg-success-soft px-3 py-2 text-sm text-success">{state.message}</p>
      ) : (
        <form action={formAction} className="flex flex-col gap-3">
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
    </AuthCard>
  );
}
