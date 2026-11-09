'use client';

import { useFormState } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { requestSignInLink } from '../actions';

export function SignInForm() {
  const [state, action] = useFormState(requestSignInLink, {});
  if (state.sent) {
    return <p className="rounded-lg border border-line bg-surface p-4 text-sm">If that email is registered with us, a sign-in link is on its way. It works once, for 30 minutes.</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" aria-label="Email" className="h-12 rounded-lg border border-line bg-surface px-4 text-base focus:border-primary-500 focus:outline-none" />
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button type="submit" className={buttonVariants({ size: 'lg' })}>
        Email me a sign-in link
      </button>
    </form>
  );
}
