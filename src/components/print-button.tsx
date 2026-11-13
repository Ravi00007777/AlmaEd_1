'use client';

import { buttonVariants } from '@/components/ui/button';

/** Opens the browser's print dialog, where "Save as PDF" is one of the printers. */
export function PrintButton({ label = 'Print or save as PDF' }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonVariants({ className: 'print:hidden' })}>
      {label}
    </button>
  );
}
