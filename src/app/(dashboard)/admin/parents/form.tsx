'use client';

import { useFormState } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { createParent } from './actions';

const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';

export function NewParentForm({ students }: { students: { id: string; name: string }[] }) {
  const [state, action] = useFormState(createParent, {});
  return (
    <form action={action} key={state.ok ? Date.now() : 'form'} className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <input name="name" required placeholder="Parent's name" aria-label="Parent's name" className={control} />
        <input name="email" type="email" required placeholder="Email (they sign in with it)" aria-label="Email" className={control} />
        <input name="phone" placeholder="Phone (optional)" aria-label="Phone" className={control} />
      </div>
      <select name="studentIds" multiple size={Math.min(6, Math.max(3, students.length))} aria-label="Children" className="rounded border border-line bg-surface p-1 text-sm">
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <p className="text-xs text-ink-subtle">Children: hold Ctrl (Cmd on Mac) to pick more than one.</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="invite" defaultChecked /> Email them a sign-in link now
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" className={buttonVariants({ size: 'sm' })}>
          Add parent
        </button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
        {state.ok && <span className="text-sm text-success">Parent added ✓</span>}
      </div>
    </form>
  );
}
