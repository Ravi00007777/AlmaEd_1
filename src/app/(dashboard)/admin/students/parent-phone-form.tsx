'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { saveParentPhone } from './actions';

// The parent's WhatsApp number: they join the student's group to follow along, but their
// messages never reach the teacher. Empty + Save removes it.
export function ParentPhoneForm({ studentId, parentPhone }: { studentId: string; parentPhone: string | null }) {
  const [state, formAction] = useFormState(saveParentPhone, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state?.saved) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-col items-start gap-1">
      <input type="hidden" name="studentId" value={studentId} />
      <div className="flex items-center gap-1.5">
        <input
          name="parentPhone"
          type="tel"
          defaultValue={parentPhone ?? ''}
          placeholder="+91 98765 43210"
          aria-label="Parent's WhatsApp number"
          className="h-9 w-40 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink shadow-xs transition-[border-color,box-shadow] duration-150 placeholder:text-ink-subtle hover:border-ink-subtle/60 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
        />
        <button
          type="submit"
          className="inline-flex h-9 items-center rounded-md border border-line bg-surface px-3 text-xs font-semibold text-ink shadow-xs transition-colors duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
        >
          Save
        </button>
      </div>
      {state?.error && <span className="text-xs font-medium text-danger">{state.error}</span>}
      {state?.saved && <span className="text-xs text-success">Saved. Added to their WhatsApp group within a minute.</span>}
    </form>
  );
}
