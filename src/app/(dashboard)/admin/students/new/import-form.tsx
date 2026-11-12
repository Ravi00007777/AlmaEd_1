'use client';

import { useFormState } from 'react-dom';
import { importStudents } from '../import-actions';
import { SubmitButton, ErrorText } from '@/components/form';

export function ImportStudentsForm() {
  const [state, action] = useFormState(importStudents, undefined);
  return (
    <form action={action} className="flex flex-col gap-3 text-sm">
      <input type="file" name="file" accept=".csv,text/csv" required className="text-sm" />
      <ErrorText>{state?.error}</ErrorText>
      {state?.added !== undefined && (
        <div className="flex flex-col gap-1">
          <p className="text-success">
            {state.added} student{state.added === 1 ? '' : 's'} added.
          </p>
          {state.skipped && state.skipped.length > 0 && (
            <ul className="list-disc pl-5 text-ink-muted">
              {state.skipped.map((s) => (
                <li key={s.row}>
                  Row {s.row}: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div>
        <SubmitButton>Import</SubmitButton>
      </div>
    </form>
  );
}
