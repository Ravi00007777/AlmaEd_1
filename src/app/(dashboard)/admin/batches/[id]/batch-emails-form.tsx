'use client';

import { useFormState } from 'react-dom';
import { saveBatchEmails } from '../actions';
import { buttonVariants } from '@/components/ui/button';

const box =
  'min-h-[72px] w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30';

// Who gets this batch's Google Calendar and its 30-minute reminder emails. Pre-filled with what is in
// use now; clearing a box goes back to the accounts' own emails.
export function BatchEmailsForm({ batchId, teacher, family }: { batchId: string; teacher: string[]; family: string[] }) {
  const [state, action] = useFormState(saveBatchEmails, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="batchId" value={batchId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Teacher emails
          <textarea name="teacherEmails" defaultValue={teacher.join('\n')} className={box} placeholder="One per line" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Student / parent emails
          <textarea name="familyEmails" defaultValue={family.join('\n')} className={box} placeholder="One per line" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Save emails
        </button>
        {state?.error && <span className="text-xs font-medium text-danger">{state.error}</span>}
        {state?.saved && <span className="text-xs text-success">Saved. Their Google Calendars update within the hour, or press &ldquo;Add to Google Calendars&rdquo; now.</span>}
      </div>
    </form>
  );
}
