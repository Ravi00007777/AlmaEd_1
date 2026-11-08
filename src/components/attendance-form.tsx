import { saveAttendance } from '@/lib/attendance-actions';
import { buttonVariants } from '@/components/ui/button';

/** Tick who was at a class and save. Unmarked students start ticked, as most come. */
export function AttendanceForm({
  classId,
  students,
  marks,
}: {
  classId: string;
  students: { id: string; name: string }[];
  marks: { studentId: string; present: boolean }[];
}) {
  const mark = new Map(marks.map((m) => [m.studentId, m.present]));
  const absent = students.filter((s) => mark.get(s.id) === false).map((s) => s.name);
  return (
    // Keyed by the saved marks, so the boxes show them after saving.
    <form key={marks.map((m) => `${m.studentId}${m.present}`).join()} action={saveAttendance} className="flex flex-col gap-2">
      <input type="hidden" name="classId" value={classId} />
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {students.map((s) => (
          <label key={s.id} className="flex items-center gap-1.5 text-sm text-ink">
            <input type="checkbox" name="present" value={s.id} defaultChecked={mark.get(s.id) ?? true} />
            {s.name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          {marks.length ? 'Update attendance' : 'Save attendance'}
        </button>
        <span className={`text-xs ${marks.length ? 'text-success' : 'text-warning'}`}>
          {marks.length
            ? `${students.length - absent.length} of ${students.length} present${absent.length ? ` · absent: ${absent.join(', ')}` : ''}`
            : 'Attendance not marked'}
        </span>
      </div>
    </form>
  );
}
