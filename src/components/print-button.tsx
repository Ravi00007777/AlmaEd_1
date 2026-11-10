'use client';

import { buttonVariants } from '@/components/ui/button';

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
      Print or save as PDF
    </button>
  );
}
