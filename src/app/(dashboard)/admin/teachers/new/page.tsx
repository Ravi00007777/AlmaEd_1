'use client';

import { useFormState } from 'react-dom';
import { createTeacher } from '../actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ChevronLeftIcon } from '@/components/ui/icons';

export default function NewTeacherPage() {
  const [state, formAction] = useFormState(createTeacher, undefined);

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/admin/teachers" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        Teachers
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Add a teacher</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-3">
            <Field label="Name">
              <Input name="name" required />
            </Field>
            <Field label="Email">
              <Input name="email" type="email" required />
            </Field>
            <Field label="WhatsApp number">
              <Input name="phone" type="tel" placeholder="+91 98765 43210" />
            </Field>
            <p className="-mt-1 text-xs text-ink-subtle">
              The number this teacher messages from. Without it the WhatsApp relay cannot recognise
              them and their messages are ignored.
            </p>
            <Field label="Temporary password">
              <Input name="password" type="password" required minLength={8} />
            </Field>
            <ErrorText>{state?.error}</ErrorText>
            <SubmitButton>Create teacher account</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
