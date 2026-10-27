'use client';

import { useFormState } from 'react-dom';
import Link from 'next/link';
import { Field, Input, PasswordInput, SubmitButton, ErrorText } from '@/components/form';
import { registerTrial } from './actions';

export function TrialForm() {
  const [state, action] = useFormState(registerTrial, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Student's name">
        <Input name="name" required minLength={2} maxLength={80} autoComplete="name" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" />
      </Field>
      <Field label="Password (8 or more characters)">
        <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <Field label="Parent's mobile (optional, so we can help)">
        <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" />
      </Field>
      {/* Hidden from people; bots fill it in. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex items-start gap-2 text-sm text-ink-muted">
        <input type="checkbox" name="agree" required className="mt-1 h-4 w-4" />
        <span>
          I am the parent or guardian, and I agree to the{' '}
          <Link href="/terms" className="font-medium text-primary-600 hover:underline">
            terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="font-medium text-primary-600 hover:underline">
            privacy policy
          </Link>
          .
        </span>
      </label>
      <ErrorText>{state?.error}</ErrorText>
      <SubmitButton>Start my free trial</SubmitButton>
    </form>
  );
}
