'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { removeBatch } from '../actions';
import { buttonVariants } from '@/components/ui/button';

// Two clicks, inline: removing a batch also empties its WhatsApp groups, so it is never one tap.
export function RemoveBatchButton({ batchId }: { batchId: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={buttonVariants({ variant: 'danger', size: 'sm' })}>
        Remove batch
      </button>
    );
  }

  return (
    <form action={removeBatch} className="flex flex-col gap-2 rounded-md border border-danger-line bg-danger-soft p-3 text-sm">
      <input type="hidden" name="batchId" value={batchId} />
      <p className="text-ink">
        <strong>Are you sure you want to remove this batch?</strong> It disappears for the teacher and students, and the relay removes the student and
        parent from each WhatsApp group and leaves it. Linked family groups are only left.
      </p>
      <div className="flex gap-2">
        <ConfirmButton />
        <button type="button" onClick={() => setConfirming(false)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          No, keep it
        </button>
      </div>
    </form>
  );
}

// Disabled while the removal is in flight, so a slow response can't be clicked twice.
function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonVariants({ variant: 'danger', size: 'sm', className: 'bg-danger text-white hover:bg-danger/90 hover:text-white' })}
    >
      {pending ? 'Removing…' : 'Yes, remove'}
    </button>
  );
}
