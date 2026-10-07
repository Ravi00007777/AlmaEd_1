import { cn } from '@/components/ui/cn';
import { ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { VideoIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';

type ClassLike = { scheduledAt: Date; topic: string | null; status: string; meetLink: string | null };

// One class in a list, for teacher and student pages: day, time, topic, status, and Join.
export function ClassRow({ cls, batchMeetLink, showStatus = false }: { cls: ClassLike; batchMeetLink: string; showStatus?: boolean }) {
  const day = formatIstDayLabel(cls.scheduledAt);
  const today = day === 'Today';
  // Joinable while scheduled, from upcoming until 2 hours after the start.
  const joinable = cls.status === 'SCHEDULED' && new Date(cls.scheduledAt).getTime() > Date.now() - 2 * 60 * 60 * 1000;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
      <span className="flex min-w-[9.5rem] items-baseline gap-2">
        <span className={cn('font-semibold', today ? 'text-primary-700' : 'text-ink')}>{day}</span>
        <span className="tabular-nums text-ink-subtle">{formatIstTime(cls.scheduledAt)} IST</span>
      </span>
      {cls.topic && (
        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent ring-1 ring-inset ring-accent/20">
          {cls.topic}
        </span>
      )}
      {showStatus && <ClassStatusBadge status={cls.status} scheduledAt={cls.scheduledAt} />}
      {joinable && (
        <a
          href={cls.meetLink ?? batchMeetLink}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: today ? 'primary' : 'secondary', size: 'sm', className: 'ml-auto' })}
        >
          <VideoIcon className="h-4 w-4" />
          Join
        </a>
      )}
    </li>
  );
}
