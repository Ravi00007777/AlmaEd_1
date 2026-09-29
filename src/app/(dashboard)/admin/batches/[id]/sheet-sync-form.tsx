'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { syncScheduleSheet } from '../actions';
import { Input, SubmitButton, ErrorText } from '@/components/form';

export function SheetSyncForm({ batchId, sheetLink }: { batchId: string; sheetLink: string | null }) {
  const [state, formAction] = useFormState(syncScheduleSheet, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <div className="flex flex-col gap-3">
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="batchId" value={batchId} />
        <Input
          name="sheetLink"
          type="url"
          required
          defaultValue={sheetLink ?? ''}
          placeholder="https://docs.google.com/spreadsheets/d/…"
          aria-label="Google Sheet link"
          className="w-96 max-w-full"
        />
        <SubmitButton>Sync from sheet</SubmitButton>
        <ErrorText>{state?.error}</ErrorText>
      </form>
      {state && !state.error && (
        <div className="rounded-md bg-canvas p-3 text-sm text-ink-muted">
          <p>
            <strong>{state.added}</strong> classes added, <strong>{state.updated}</strong> classes updated
            {state.removed ? `, ${state.removed} classes not in the sheet removed` : ''}
            {state.skippedPast ? `, ${state.skippedPast} past rows skipped` : ''}.
            {state.keptBecauseOfErrors && ' Nothing was removed, because some rows could not be read (below).'}
          </p>
          {state.rowErrors && state.rowErrors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-danger">
              {state.rowErrors.map((e) => (
                <li key={e.row}>
                  Row {e.row}: {e.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
