'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { linkStudentGroup } from '../actions';

// Switch one student to a WhatsApp group they already have, by its invite link.
export function ExistingGroupForm({ batchId, studentId }: { batchId: string; studentId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useFormState(linkStudentGroup, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state && 'saved' in state && state.saved) {
      setOpen(false);
      router.refresh();
    }
  }, [state, router]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-primary-600 hover:underline">
        Use an existing WhatsApp group
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2 text-xs">
      <input type="hidden" name="batchId" value={batchId} />
      <input type="hidden" name="studentId" value={studentId} />
      <input
        name="link"
        type="url"
        required
        placeholder="https://chat.whatsapp.com/… (Group info → Invite via link)"
        className="h-8 w-72 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
      />
      <button type="submit" className="font-medium text-primary-600 hover:underline">
        Link group
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-ink-subtle hover:underline">
        Cancel
      </button>
      {state?.error && <span className="w-full font-medium text-danger">{state.error}</span>}
    </form>
  );
}
