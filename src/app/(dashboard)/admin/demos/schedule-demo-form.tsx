'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { scheduleDemo } from './actions';
import { Field, Input, Select, SubmitButton, ErrorText } from '@/components/form';
import { cn } from '@/components/ui/cn';

type Option = { id: string; name: string };

export function ScheduleDemoForm({ teachers, students }: { teachers: Option[]; students: Option[] }) {
  const [state, formAction] = useFormState(scheduleDemo, undefined);
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      form.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  if (teachers.length === 0) {
    return <p className="text-sm text-ink-subtle">Add a demo teacher first (below), then schedule a demo with them.</p>;
  }

  return (
    <form ref={form} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Date and time (IST)">
          <Input name="when" type="datetime-local" required className="w-56" />
        </Field>
        <Field label="Demo teacher">
          <Select name="teacherId" required defaultValue="" className="w-52">
            <option value="" disabled>
              Pick a teacher
            </option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Topic (optional)">
          <Input name="topic" maxLength={120} placeholder="e.g. Quadratic equations" className="w-56" />
        </Field>
        <Field label="Google Meet link">
          <Input name="meetLink" type="url" required placeholder="https://meet.google.com/…" className="w-72" />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-md border border-line p-3">
        <legend className="px-1 text-sm font-medium text-ink">Student</legend>
        <input type="hidden" name="studentMode" value={mode} />
        <div role="radiogroup" aria-label="Student" className="flex gap-1">
          {(['new', 'existing'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn('rounded-md px-3 py-1.5 text-sm font-medium', mode === m ? 'bg-primary-600 text-white' : 'text-ink-muted hover:bg-surface-muted')}
            >
              {m === 'new' ? 'New student' : 'Existing student'}
            </button>
          ))}
        </div>
        {mode === 'existing' ? (
          <Field label="Student">
            <Select name="studentId" required defaultValue="" className="w-64">
              <option value="" disabled>
                Pick a student
              </option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Name">
              <Input name="studentName" required className="w-48" />
            </Field>
            <Field label="Email">
              <Input name="studentEmail" type="email" className="w-56" />
            </Field>
            <Field label="WhatsApp number">
              <Input name="studentPhone" type="tel" placeholder="+91 98765 43210" className="w-44" />
            </Field>
            <Field label="Parent’s WhatsApp">
              <Input name="parentPhone" type="tel" placeholder="+91 98765 43210" className="w-44" />
            </Field>
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Schedule demo</SubmitButton>
        <p className="text-xs text-ink-subtle">Teacher and student get a confirmation now and a reminder 30 minutes before, by email and WhatsApp.</p>
      </div>
      <ErrorText>{state?.error}</ErrorText>
      {state?.ok && <p className="text-sm text-success">{state.ok}</p>}
    </form>
  );
}
