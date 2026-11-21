import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { VideoIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime, zoneTime } from '@/lib/ist';

// Top of the teacher and student home pages: the soonest class across all batches, one tap to join.
export function NextClassCard({ scheduledAt, meetLink, detail, tz }: { scheduledAt: Date; meetLink: string; detail: string; tz?: string | null }) {
  return (
    <Card className="border-l-2 border-l-primary-600">
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">Next class</p>
          <p className="mt-1 text-base font-semibold tabular-nums text-ink">
            {formatIstDayLabel(scheduledAt)}, {formatIstTime(scheduledAt)} IST
          </p>
          {zoneTime(scheduledAt, tz) && <p className="text-sm tabular-nums text-ink-muted">{zoneTime(scheduledAt, tz)}</p>}
          <p className="mt-0.5 text-sm text-ink-muted">{detail}</p>
        </div>
        <a href={meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ className: 'w-full sm:w-auto' })}>
          <VideoIcon className="h-4 w-4" />
          Join class
        </a>
      </CardContent>
    </Card>
  );
}
