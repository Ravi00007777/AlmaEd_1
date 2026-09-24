'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { updateMeetLink } from '../actions';
import { Input, SubmitButton, ErrorText } from '@/components/form';

export function MeetLinkForm({ batchId, meetLink }: { batchId: string; meetLink: string }) {
  const [state, formAction] = useFormState(updateMeetLink, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="batchId" value={batchId} />
      <Input
        name="meetLink"
        type="url"
        defaultValue={meetLink}
        placeholder="https://meet.google.com/..."
        aria-label="Google Meet link"
        className="w-80"
        required
      />
      <SubmitButton>Save link</SubmitButton>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}
