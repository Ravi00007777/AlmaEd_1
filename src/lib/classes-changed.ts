import { revalidatePath } from 'next/cache';
import { syncCalendar } from '@/lib/google-calendar';

/**
 * After a batch's classes change (added, moved, cancelled, ended, removed): refreshes the admin
 * calendar and sends that batch to Google now, rather than at the next cron run, so a reschedule
 * shows in Google Calendar within seconds. Google trouble never fails the change; the cron picks up
 * whatever is left.
 */
export async function classesChanged(batchId: string) {
  revalidatePath('/admin/calendar');
  await syncCalendar({ batchId, budget: 20 }).catch((err) => console.error('[google-calendar] push:', err));
}
