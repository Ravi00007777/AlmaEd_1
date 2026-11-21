import { cn } from '@/components/ui/cn';
import { ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { VideoIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime, zoneTime } from '@/lib/ist';

type ClassLike = { scheduledAt: Date; topic: string | null; status: string; meetLink: string | null };

// One class in a list, for teacher and student pages: day, time, topic, status, and Join.
// `place`: an in-person class's address, shown instead of Join. `tz`: a student abroad's own time zone.
export function ClassRow({ cls, batchMeetLink, place, showStatus = false, tz }: { cls: ClassLike; batchMeetLink: string; place?: string | null; showStatus?: boolean; tz?: string | null }) {
  const day = formatIstDayLabel(cls.scheduledAt);
  const today = day === 'Today';
  // Joinable while scheduled, from upcoming until 2 hours after the start.
  const joinable = cls.status === 'SCHEDULED' && new Date(cls.scheduledAt).getTime() > Date.now() - 2 * 60 * 60 * 1000;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
      <span className="flex min-w-[9.5rem] items-baseline gap-2">
        <span className={cn('font-semibold', today ? 'text-primary-700' : 'text-ink')}>{day}</span>
        <span className="tabular-nums text-ink-subtle">{formatIstTime(cls.scheduledAt)} IST</span>
        {zoneTime(cls.scheduledAt, tz) && <span className="tabular-nums text-ink-muted">({zoneTime(cls.scheduledAt, tz)})</span>}
      </span>
      {cls.topic && (
        <span className="rounded-sm bg-surface-muted px-1.5 py-0.5 text-xs text-ink-muted">
          {cls.topic}
        </span>
      )}
      {showStatus && <ClassStatusBadge status={cls.status} scheduledAt={cls.scheduledAt} />}
      {place && <span className="ml-auto text-xs font-medium text-ink">In person: {place}</span>}
      {joinable && !place && (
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
