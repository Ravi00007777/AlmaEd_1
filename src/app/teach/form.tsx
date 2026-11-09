'use client';

import { useFormState } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { SUBJECTS } from '@/config/site';
import { applyToTeach } from './actions';

const BANDS = ['Classes 3–5', 'Classes 6–8', 'Classes 9–10', 'Classes 11–12', 'JEE', 'NEET', 'IGCSE / IBDP', 'College'];
const control = 'h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-primary-500 focus:outline-none';

export function ApplyForm() {
  const [state, action] = useFormState(applyToTeach, {});
  if (state.ok) return <p className="rounded-lg border border-line bg-surface p-4">Thank you for applying! We&rsquo;ll review your application and get back to you by email.</p>;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="name" required autoComplete="name" placeholder="Full name" aria-label="Full name" className={control} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="email" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" className={control} />
        <input name="phone" type="tel" required autoComplete="tel" placeholder="Phone (WhatsApp)" aria-label="Phone" className={control} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="college" required placeholder="College (e.g. IIT …, NIT …, AIIMS …)" aria-label="College" className={control} />
        <input name="degree" required placeholder="Degree and year" aria-label="Degree and year" className={control} />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Subjects you can teach</legend>
        <div className="flex flex-wrap gap-3">
          {SUBJECTS.map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="subjects" value={s} /> {s}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Classes and programs</legend>
        <div className="flex flex-wrap gap-3">
          {BANDS.map((b) => (
            <label key={b} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="classes" value={b} /> {b}
            </label>
          ))}
        </div>
      </fieldset>
      <textarea name="experience" rows={3} maxLength={2000} placeholder="Teaching experience (optional)" aria-label="Teaching experience" className="rounded-lg border border-line bg-surface p-3 text-base" />
      <input name="availability" maxLength={300} placeholder="When can you teach? e.g. weekday evenings" aria-label="Availability" className={control} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button type="submit" className={buttonVariants({ size: 'lg' })}>
        Apply to teach
      </button>
    </form>
  );
}
