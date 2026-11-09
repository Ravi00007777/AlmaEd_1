import { saveSessionLog } from '@/lib/mentor-actions';
import { buttonVariants } from '@/components/ui/button';

/** Topics a class covered and a note the family sees in the parent portal. */
export function SessionLogForm({ classId, log }: { classId: string; log: { topics: string; notes: string | null } | undefined }) {
  const control = 'rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink focus:border-primary-500 focus:outline-none';
  return (
    <form key={`${log?.topics}|${log?.notes}`} action={saveSessionLog} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
      <input type="hidden" name="classId" value={classId} />
      <input name="topics" required maxLength={500} defaultValue={log?.topics ?? ''} placeholder="Topics covered" aria-label="Topics covered" className={control} />
      <textarea name="notes" rows={1} maxLength={2000} defaultValue={log?.notes ?? ''} placeholder="Note for the family (optional)" aria-label="Note for the family" className={control} />
      <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
        {log ? 'Update' : 'Save'}
      </button>
    </form>
  );
}
