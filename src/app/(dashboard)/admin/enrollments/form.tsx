'use client';

import { useState } from 'react';
import { useFormState } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { createEnrollment } from './actions';

const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';

export function EnrollmentForm({
  students,
  plans,
  payments,
  today,
}: {
  students: { id: string; name: string }[];
  plans: { id: string; label: string; classes: number | null }[];
  payments: { id: string; studentId: string; label: string }[];
  today: string;
}) {
  const [state, action] = useFormState(createEnrollment, {});
  const [studentId, setStudentId] = useState('');
  const [classes, setClasses] = useState('');
  return (
    <form action={action} key={state.ok ? Date.now() : 'form'} className="grid gap-2 sm:grid-cols-3">
      <select name="studentId" required value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="Student" className={control}>
        <option value="">Student…</option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <select
        name="planId"
        required
        defaultValue=""
        aria-label="Plan"
        className={control}
        // Fills in the plan's class count when the price config knows it.
        onChange={(e) => {
          const n = plans.find((p) => p.id === e.target.value)?.classes;
          if (n) setClasses(String(n));
        }}
      >
        <option value="">Plan…</option>
        {plans.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
      <input name="classes" type="number" min={1} required value={classes} onChange={(e) => setClasses(e.target.value)} placeholder="Classes bought" aria-label="Classes bought" className={control} />
      <select name="paymentId" defaultValue="" aria-label="UPI payment" className={control}>
        <option value="">UPI payment (optional)…</option>
        {payments
          .filter((p) => p.studentId === studentId)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
      </select>
      <input name="startsAt" type="date" required defaultValue={today} aria-label="Start date" className={control} />
      <input name="note" maxLength={500} placeholder="Note (optional)" aria-label="Note" className={control} />
      <div className="flex items-center gap-3 sm:col-span-3">
        <button type="submit" className={buttonVariants({ size: 'sm' })}>
          Create enrollment
        </button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
        {state.ok && <span className="text-sm text-success">Enrollment created ✓</span>}
      </div>
    </form>
  );
}
