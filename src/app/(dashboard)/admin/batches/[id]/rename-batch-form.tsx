'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { renameBatch } from '../actions';

// The batch name, editable in place. The relay renames the WhatsApp groups to match.
export function RenameBatchForm({ batchId, name }: { batchId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useFormState(renameBatch, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state?.saved) {
      setOpen(false);
      router.refresh();
    }
  }, [state, router]);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">{name}</h1>
        <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-primary-600 hover:underline">
          Edit name
        </button>
        {state?.saved && <span className="text-xs text-success">Saved. WhatsApp groups are renamed one a minute; each student&rsquo;s status below shows progress.</span>}
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2 text-xs">
      <input type="hidden" name="batchId" value={batchId} />
      <input
        name="name"
        defaultValue={name}
        required
        maxLength={100}
        autoFocus
        aria-label="Batch name"
        className="h-9 w-72 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
      />
      <button type="submit" className="font-medium text-primary-600 hover:underline">
        Save
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-ink-subtle hover:underline">
        Cancel
      </button>
      {state?.error && <span className="w-full font-medium text-danger">{state.error}</span>}
    </form>
  );
}
