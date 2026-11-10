import { saveClassNote } from '@/lib/class-note-actions';
import { buttonVariants } from '@/components/ui/button';

const box = 'min-h-16 w-full rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle';

/** After a class: what was covered, the homework and a note for the family. Students see it. */
export function ClassNoteForm({ classId, note }: { classId: string; note: { covered: string | null; homework: string | null; familyNote: string | null } | null }) {
  return (
    <details className="group" open={!!note}>
      <summary className="cursor-pointer text-sm font-medium text-primary-600">{note ? 'Class notes (shared with the student)' : 'Add class notes for the student'}</summary>
      <form key={note ? `${note.covered}${note.homework}${note.familyNote}` : 'new'} action={saveClassNote} className="mt-2 grid gap-2 sm:grid-cols-3">
        <input type="hidden" name="classId" value={classId} />
        <textarea name="covered" maxLength={1000} defaultValue={note?.covered ?? ''} placeholder="Topic covered" aria-label="Topic covered" className={box} />
        <textarea name="homework" maxLength={1000} defaultValue={note?.homework ?? ''} placeholder="Homework" aria-label="Homework" className={box} />
        <textarea name="familyNote" maxLength={1000} defaultValue={note?.familyNote ?? ''} placeholder="Note for the family" aria-label="Note for the family" className={box} />
        <div className="sm:col-span-3">
          <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Save notes
          </button>
        </div>
      </form>
    </details>
  );
}
