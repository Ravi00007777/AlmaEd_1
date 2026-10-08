'use client';

import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';

// Copies a short value (a UPI ID) to the clipboard, for pasting into a UPI app.
export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true), () => setCopied(false))}
      className={buttonVariants({ variant: 'secondary', size: 'sm' })}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
