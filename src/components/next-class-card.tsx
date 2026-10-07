import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { VideoIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';

// Top of the teacher and student home pages: the soonest class across all batches, one tap to join.
export function NextClassCard({ scheduledAt, meetLink, detail }: { scheduledAt: Date; meetLink: string; detail: string }) {
  return (
    <Card className="border-primary-200 bg-primary-50/60">
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Next class</p>
          <p className="mt-1 text-lg font-bold tracking-tight text-ink">
            {formatIstDayLabel(scheduledAt)}, {formatIstTime(scheduledAt)} IST
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">{detail}</p>
        </div>
        <a href={meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'lg', className: 'w-full sm:w-auto' })}>
          <VideoIcon className="h-5 w-5" />
          Join class
        </a>
      </CardContent>
    </Card>
  );
}
