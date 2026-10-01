'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { sendBatchInvites, type InvitesResult } from '../actions';
import { buttonVariants } from '@/components/ui/button';
import { BellIcon } from '@/components/ui/icons';

// One click puts every class of the next 30 days in each person's Google Calendar, without
// emailing anyone; the reminder 3 hours before each class is the only email.
export function SendInvitesForm({ batchId }: { batchId: string }) {
  const [state, action] = useFormState<InvitesResult | undefined, FormData>(sendBatchInvites, undefined);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="batchId" value={batchId} />
      <Submit />
      {state?.error && <p className="text-xs font-medium text-danger">{state.error}</p>}
      {state && !state.error && (
        <p className="text-xs text-success">
          Batch calendar updated: {state.added} classes added, {state.updated} changed, {state.removed} removed{state.shared ? `, shared with ${state.shared} more people` : ''}
          {state.pending ? `; ${state.pending} more go out within a few minutes` : ''}.
        </p>
      )}
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonVariants({ variant: 'secondary' })}>
      <BellIcon className="h-4 w-4" />
      {pending ? 'Adding to calendars…' : 'Add to Google Calendars (next 30 days)'}
    </button>
  );
}
