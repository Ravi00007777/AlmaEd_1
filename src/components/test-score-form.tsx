'use client';

import { useFormState } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { addTestScore } from '@/lib/mentor-actions';

const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';

/** A weekly test score: student, date (last Sunday by default), subject, topic, score out of max. */
export function TestScoreForm({ students, lastSunday }: { students: { id: string; name: string }[]; lastSunday: string }) {
  const [state, action] = useFormState(addTestScore, {});
  return (
    <form action={action} key={state.ok ? Date.now() : 'form'} className="grid gap-2 sm:grid-cols-3">
      <select name="studentId" required defaultValue="" aria-label="Student" className={control}>
        <option value="" disabled>
          Student…
        </option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <input name="takenOn" type="date" required defaultValue={lastSunday} aria-label="Test date" className={control} />
      <input name="subject" required maxLength={40} placeholder="Subject" aria-label="Subject" className={control} />
      <input name="topic" maxLength={120} placeholder="Topic (optional)" aria-label="Topic" className={control} />
      <div className="flex items-center gap-2">
        <input name="score" type="number" step="0.5" min={0} required placeholder="Score" aria-label="Score" className={`${control} w-24`} />
        <span className="text-sm text-ink-subtle">out of</span>
        <input name="maxScore" type="number" step="0.5" min={1} required placeholder="Max" aria-label="Maximum score" className={`${control} w-24`} />
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className={buttonVariants({ size: 'sm' })}>
          Add score
        </button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
        {state.ok && <span className="text-sm text-success">Saved ✓</span>}
      </div>
    </form>
  );
}
