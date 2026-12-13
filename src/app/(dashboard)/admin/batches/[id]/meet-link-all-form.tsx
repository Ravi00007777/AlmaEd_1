'use client';

import { useFormState } from 'react-dom';
import { setMeetLinkForAllClasses } from '../actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';

// One new Meet link for every class of the batch: classes with their own (old) link switch to it.
export function MeetLinkAllForm({ batchId }: { batchId: string }) {
  const [state, formAction] = useFormState(setMeetLinkForAllClasses, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="batchId" value={batchId} />
      <Field label="New class link (Google Meet or Zoom)">
        <Input name="meetLink" type="url" required placeholder="https://meet.google.com/…" />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Save for all classes</SubmitButton>
        {state && !state.error && (
          <span className="text-sm text-success">
            Saved. Every class now uses the new link{state.changed ? ` (${state.changed} had an old link of their own)` : ''}. Teacher and students are emailed.
          </span>
        )}
        <ErrorText>{state?.error}</ErrorText>
      </div>
    </form>
  );
}
