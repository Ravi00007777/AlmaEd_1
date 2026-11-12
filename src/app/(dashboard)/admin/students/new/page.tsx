'use client';

import { useFormState } from 'react-dom';
import { createStudent } from '../actions';
import { Field, Input, SubmitButton, ErrorText } from '@/components/form';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ChevronLeftIcon } from '@/components/ui/icons';
import { ImportStudentsForm } from './import-form';

export default function NewStudentPage() {
  const [state, formAction] = useFormState(createStudent, undefined);

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/admin/students" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        Students
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Add a student</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-3">
            <Field label="Name">
              <Input name="name" required />
            </Field>
            <Field label="Email">
              <Input name="email" type="email" required />
            </Field>
            <Field label="WhatsApp number (optional)">
              <Input name="phone" type="tel" placeholder="+91 98765 43210" />
            </Field>
            <Field label="Parent's WhatsApp number (optional)">
              <Input name="parentPhone" type="tel" placeholder="+91 98765 43210" />
            </Field>
            <Field label="WhatsApp tag (optional)">
              <Input name="waTag" placeholder="auto: first name" />
            </Field>
            <p className="-mt-1 text-xs text-ink-subtle">
              How a teacher picks this student on WhatsApp, e.g. &ldquo;#rahul homework done?&rdquo;. Must be
              unique across the whole school.
            </p>
            <Field label="Password (optional)">
              <Input name="password" type="password" minLength={8} />
            </Field>
            <p className="-mt-1 text-xs text-ink-subtle">
              Leave blank if this student will only sign in with &ldquo;Continue with Google&rdquo; using the
              same email.
            </p>
            <ErrorText>{state?.error}</ErrorText>
            <SubmitButton>Create student account</SubmitButton>
          </form>
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Or add many from a CSV</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-xs text-ink-subtle">
            Columns: name, email, phone, parent phone, tag (a header row is fine; only name and email are needed). Same rules as above; accounts have no password, so students sign in with Google or admin sends a reset link. No batch is assigned.
          </p>
          <ImportStudentsForm />
        </CardContent>
      </Card>
    </div>
  );
}
