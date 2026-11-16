'use client';

import { useFormState } from 'react-dom';
import { sendAnnouncement } from './actions';
import { Field, Input, Select, SubmitButton, ErrorText } from '@/components/form';

export function EmailForm({ batches }: { batches: { id: string; name: string; students: number }[] }) {
  const [state, action] = useFormState(sendAnnouncement, undefined);
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-4">
      <Field label="To">
        <Select name="to" required defaultValue="">
          <option value="" disabled>
            Pick who gets it
          </option>
          <option value="students">Every family (all active students)</option>
          <option value="teachers">Every teacher</option>
          <optgroup label="One batch's families">
            {batches.map((b) => (
              <option key={b.id} value={`batch:${b.id}`}>
                {b.name} ({b.students})
              </option>
            ))}
          </optgroup>
        </Select>
      </Field>
      <Field label="Subject">
        <Input name="subject" required maxLength={150} />
      </Field>
      <Field label="Message">
        <textarea
          name="message"
          required
          maxLength={5000}
          rows={10}
          className="rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-normal text-ink focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
        />
      </Field>
      <ErrorText>{state?.error}</ErrorText>
      {state?.ok && <p className="text-sm font-medium text-success">{state.ok}</p>}
      <div>
        <SubmitButton>Send email</SubmitButton>
      </div>
    </form>
  );
}
