'use client';

import { useRef, type ReactNode } from 'react';
import { XIcon } from '@/components/ui/icons';

// A calendar entry that opens its details in a dialog, like Google Calendar's event card. The
// native <dialog> brings Escape, focus and the backdrop; a click on the backdrop closes it, and so
// does submitting a form inside (move, cancel), as the page refreshes with the change.
export function EventDialog({ label, className, chip, children }: { label: string; className: string; chip: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={className}>
        {chip}
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        onClick={(e) => e.target === ref.current && close()}
        onSubmit={close}
        className="w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-lg backdrop:bg-ink/30"
      >
        <div className="relative p-5">
          <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 rounded-md p-1.5 text-ink-subtle hover:bg-surface-muted hover:text-ink">
            <XIcon className="h-4 w-4" />
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
