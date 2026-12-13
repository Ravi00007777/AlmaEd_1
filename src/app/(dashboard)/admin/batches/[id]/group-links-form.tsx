'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { updateGroupLinks } from '../actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import { groupDescription } from '@/lib/group-description';

type Links = { meetLink: string; scheduleSheetLink: string; driveLink: string };

// The batch's three links, which also make up the student WhatsApp group's description.
export function GroupLinksForm({ batchId, initial }: { batchId: string; initial: Links }) {
  const [state, formAction] = useFormState(updateGroupLinks, undefined);
  const [links, setLinks] = useState(initial);
  const router = useRouter();

  useEffect(() => {
    if (state?.saved) router.refresh();
  }, [state, router]);

  const set = (key: keyof Links) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setLinks((l) => ({ ...l, [key]: e.target.value }));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="batchId" value={batchId} />
      <Field label="Join classes using this link (Google Meet or Zoom)">
        <Input name="meetLink" type="url" required value={links.meetLink} onChange={set('meetLink')} placeholder="https://meet.google.com/…" />
      </Field>
      <Field label="Class & Assignment Schedule (Google Sheet)">
        <Input
          name="scheduleSheetLink"
          type="url"
          value={links.scheduleSheetLink}
          onChange={set('scheduleSheetLink')}
          placeholder="https://docs.google.com/spreadsheets/d/…"
        />
      </Field>
      <Field label="Assignment and notes docs">
        <Input name="driveLink" type="url" value={links.driveLink} onChange={set('driveLink')} placeholder="https://docs.google.com/… or https://drive.google.com/…" />
      </Field>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-subtle">WhatsApp group description will read:</span>
        <pre className="whitespace-pre-wrap rounded-md bg-canvas p-3 font-sans text-xs text-ink-muted">
          {groupDescription(links) || '—'}
        </pre>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Save</SubmitButton>
        {state?.saved && (
          <span className="text-sm text-success">Saved. The WhatsApp group descriptions update within a minute.</span>
        )}
        <ErrorText>{state?.error}</ErrorText>
      </div>
    </form>
  );
}
