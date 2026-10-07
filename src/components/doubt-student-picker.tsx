import Link from 'next/link';
import { cn } from '@/components/ui/cn';
import { Badge } from '@/components/ui/badge';

export function DoubtStudentPicker({
  basePath,
  students,
  selectedStudentId,
  counts,
}: {
  basePath: string;
  students: { id: string; name: string }[];
  selectedStudentId: string;
  counts: Record<string, number>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {students.map((student) => {
        const active = student.id === selectedStudentId;
        return (
          <Link
            key={student.id}
            href={`${basePath}?student=${student.id}`}
            // The doubts sit low on the page: switching student must not jump back to the top.
            scroll={false}
            aria-current={active ? 'true' : undefined}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              active ? 'bg-primary-50 text-primary-700 ring-1 ring-inset ring-primary-200' : 'text-ink-muted hover:bg-surface-muted',
            )}
          >
            {student.name}
            {counts[student.id] ? <Badge variant="neutral">{counts[student.id]}</Badge> : null}
          </Link>
        );
      })}
    </div>
  );
}
