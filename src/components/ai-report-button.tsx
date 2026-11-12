'use client';

import { useState, useTransition } from 'react';
import { draftReportAi } from '@/lib/ai-report';
import { buttonVariants } from '@/components/ui/button';

/** Replaces the report box's text with an AI draft for admin to read and edit before sending. */
export function AiReportButton({ studentId, month, boxId }: { studentId: string; month: string; boxId: string }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(undefined);
            const r = await draftReportAi(studentId, month);
            if (r.error) return setError(r.error);
            const box = document.getElementById(boxId) as HTMLTextAreaElement | null;
            if (box) box.value = r.text!;
          })
        }
        className={buttonVariants({ size: 'sm', variant: 'ghost' })}
      >
        {pending ? 'Drafting…' : 'Draft with AI'}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </>
  );
}
