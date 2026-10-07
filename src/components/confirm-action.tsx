'use client';

import { useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';

// Two clicks, inline, for admin actions that email people or can't be undone from the UI:
// the list re-renders after an action, so a stray second click must never land on another row.
export function ConfirmAction({
  action,
  fields,
  label,
  question,
  confirmLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  label: ReactNode;
  question: string;
  confirmLabel: string;
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={buttonVariants({ variant: 'danger', size: 'sm' })}>
        {label}
      </button>
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2 rounded-md border border-danger-line bg-danger-soft px-2 py-1.5 text-xs">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <span className="font-medium text-ink">{question}</span>
      <ConfirmButton label={confirmLabel} />
      <button type="button" onClick={() => setConfirming(false)} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        No
      </button>
    </form>
  );
}

// Disabled while the action is in flight, so a slow response can't be clicked twice.
function ConfirmButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonVariants({ variant: 'danger', size: 'sm', className: 'bg-danger text-white hover:bg-danger/90 hover:text-white' })}
    >
      {pending ? 'Working…' : label}
    </button>
  );
}
