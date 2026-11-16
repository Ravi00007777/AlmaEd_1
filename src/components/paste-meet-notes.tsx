'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { pasteMeetNotes } from '@/lib/meet-notes-actions';
import { buttonVariants } from '@/components/ui/button';

function Send() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
      {pending ? 'Making the report…' : 'Make class report'}
    </button>
  );
}

/** Under a class: paste the notes Gemini's Take notes wrote in Meet, and get the AI class report. */
export function PasteMeetNotes({ classId }: { classId: string }) {
  const [state, action] = useFormState(pasteMeetNotes, undefined);
  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium text-primary-600">Paste Gemini notes for an AI class report</summary>
      <form action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="classId" value={classId} />
        <textarea
          name="notes"
          required
          maxLength={20000}
          rows={6}
          placeholder="Open the Gemini notes Google Doc from your email, copy everything and paste it here."
          className="w-full rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
        />
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
        {state?.ok && <p className="text-sm text-success">{state.ok}</p>}
        <div>
          <Send />
        </div>
      </form>
    </details>
  );
}
