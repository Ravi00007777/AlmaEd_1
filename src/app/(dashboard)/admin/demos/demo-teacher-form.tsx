'use client';

import { useEffect, useRef } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { addDemoTeacher } from './actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';

export function DemoTeacherForm() {
  const [state, formAction] = useFormState(addDemoTeacher, undefined);
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      form.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={form} action={formAction} className="flex flex-wrap items-end gap-3">
      <Field label="Name">
        <Input name="name" required className="w-48" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" className="w-56" />
      </Field>
      <Field label="WhatsApp number">
        <Input name="phone" type="tel" placeholder="+91 98765 43210" className="w-44" />
      </Field>
      <SubmitButton>Add demo teacher</SubmitButton>
      <div className="w-full">
        <ErrorText>{state?.error}</ErrorText>
        {state?.ok && <p className="text-sm text-success">{state.ok}</p>}
      </div>
    </form>
  );
}
