'use client';

import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';

/** The parent's referral link, to share from the phone (share sheet, WhatsApp, or copy). */
export function ReferralShare({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const text = `My child learns 1-on-1 with AlmaED. Book a free demo class with my link: ${link}`;
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm' })}>
        Share on WhatsApp
      </a>
      <button
        type="button"
        className={buttonVariants({ size: 'sm', variant: 'secondary' })}
        onClick={async () => {
          if (navigator.share) await navigator.share({ text, url: link }).catch(() => {});
          else {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }
        }}
      >
        {copied ? 'Link copied' : 'Share link'}
      </button>
    </div>
  );
}
