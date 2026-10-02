import { prisma } from '@/lib/prisma';
import { calendarConfigured } from '@/lib/google-calendar';
import { Card } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { CalendarIcon } from '@/components/ui/icons';

const notes: Record<string, string> = {
  connected: 'Connected. Your classes are being added to your Google Calendar now.',
  failed: 'Could not connect your Google Calendar. Please try again.',
  disconnected: 'Disconnected. AlmaED will no longer update your Google Calendar.',
};

// Teacher and student dashboards: connect your own Google Calendar once, and every class of the
// next 30 days is written into it and kept up to date (lib/google-calendar.ts).
export async function MyCalendarCard({ userId, result }: { userId: string; result?: string }) {
  if (!calendarConfigured()) return null;
  const connection = await prisma.googleConnection.findUnique({ where: { userId }, select: { email: true } });
  return (
    <Card className="mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-primary-50 text-primary-600">
          <CalendarIcon className="h-5 w-5" />
        </span>
        <div>
          <p className="font-semibold text-ink">Google Calendar</p>
          <p className="text-sm text-ink-muted">
            {connection
              ? `Connected as ${connection.email}. Your classes for the next 30 days are in your Google Calendar and stay up to date.`
              : 'Connect your Google Calendar once, and every class is added to it automatically, with changes kept up to date.'}
          </p>
          {result && notes[result] && <p className="mt-1 text-sm font-medium text-ink">{notes[result]}</p>}
        </div>
      </div>
      {connection ? (
        <form action="/api/google-calendar/disconnect" method="post">
          <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            Disconnect
          </button>
        </form>
      ) : (
        <a href="/api/google-calendar/connect?for=me" className={buttonVariants({ size: 'sm' })}>
          Connect my Google Calendar
        </a>
      )}
    </Card>
  );
}
