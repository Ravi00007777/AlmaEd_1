'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { sendPaymentLink } from './actions';
import { buttonVariants } from '@/components/ui/button';

// On a pending payment's row: the family's emails, editable, and a button that emails them the
// payment details (amount, UPI ID, link to their Fees page). Edits here are not saved anywhere.
export function SendLinkForm({ paymentId, emails }: { paymentId: string; emails: string[] }) {
  const [state, formAction] = useFormState(sendPaymentLink, undefined);
  return (
    <form action={formAction} className="flex min-w-[16rem] flex-col gap-1.5">
      <input type="hidden" name="paymentId" value={paymentId} />
      <input
        name="to"
        defaultValue={emails.join(', ')}
        aria-label="Send payment link to"
        placeholder="parent@example.com"
        className="h-8 w-full rounded-md border border-line-strong bg-surface px-2 text-xs text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
      />
      <SendButton />
      {state?.sentTo && state.sentTo.length > 0 && <p className="text-xs text-success">Sent to {state.sentTo.join(', ')}</p>}
      {state?.error && <p className="text-xs font-medium text-danger">{state.error}</p>}
    </form>
  );
}

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}>
      {pending ? 'Sending…' : 'Send payment link'}
    </button>
  );
}
