'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { addClass } from '../actions';
import { Input, SubmitButton, ErrorText } from '@/components/form';

export function AddClassForm({ batchId, meetLink }: { batchId: string; meetLink: string }) {
  const [state, formAction] = useFormState(addClass, undefined);
  const router = useRouter();

  // revalidatePath() in the action invalidates the server cache, but a
  // useFormState-driven submission doesn't automatically re-render this
  // page's server-rendered class list — router.refresh() forces that.
  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="batchId" value={batchId} />
      <Input name="scheduledAt" type="datetime-local" aria-label="Class date and time" required />
      <Input name="topic" placeholder="Topic (optional)" aria-label="Topic" className="w-56" maxLength={200} />
      <Input
        name="meetLink"
        type="url"
        defaultValue={meetLink}
        placeholder="https://meet.google.com/..."
        aria-label="Class link (Google Meet or Zoom)"
        className="w-80"
        required
      />
      <SubmitButton>Schedule class</SubmitButton>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}
