'use client';

import { useFormState } from 'react-dom';
import { requestDemo } from '@/lib/demo-request-actions';
import { Field, Input, Select, SubmitButton, ErrorText } from '@/components/form';

const label = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function BookForm({ slots, link }: { slots: string[]; link?: string }) {
  const [state, action] = useFormState(requestDemo, undefined);
  if (state?.ok) return <p className="rounded-md bg-success-soft px-3 py-2 text-sm text-success">{state.ok}</p>;
  return (
    <form action={action} className="flex flex-col gap-3">
      {link && <input type="hidden" name="link" value={link} />}
      <Field label="Student’s name">
        <Input name="studentName" required maxLength={80} />
      </Field>
      <Field label="Phone (WhatsApp)">
        <Input name="phone" type="tel" required autoComplete="tel" />
      </Field>
      <Field label="Email (optional)">
        <Input name="email" type="email" autoComplete="email" />
      </Field>
      <Field label="Class / grade (optional)">
        <Input name="grade" maxLength={40} />
      </Field>
      <Field label="Time">
        <Select name="slot" defaultValue={slots[0] ?? 'call'}>
          {slots.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
          <option value="call">None of these, please call me</option>
        </Select>
      </Field>
      <Field label="Anything we should know? (optional)">
        <Input name="note" maxLength={500} />
      </Field>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <ErrorText>{state?.error}</ErrorText>
      <SubmitButton>Request demo</SubmitButton>
    </form>
  );
}
