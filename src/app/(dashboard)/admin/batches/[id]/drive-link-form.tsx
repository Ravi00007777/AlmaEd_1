'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { updateDriveLink } from '../actions';
import { Input, SubmitButton, ErrorText } from '@/components/form';

export function DriveLinkForm({ batchId, driveLink }: { batchId: string; driveLink: string | null }) {
  const [state, formAction] = useFormState(updateDriveLink, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="batchId" value={batchId} />
      <Input
        name="driveLink"
        type="url"
        defaultValue={driveLink ?? ''}
        placeholder="https://drive.google.com/drive/folders/…"
        aria-label="Assignments Google Drive folder"
        className="w-80"
      />
      <SubmitButton>Save folder link</SubmitButton>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}
