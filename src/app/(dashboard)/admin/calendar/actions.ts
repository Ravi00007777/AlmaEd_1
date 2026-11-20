'use server';

import { auth } from '@/lib/auth';
import { pullGoogleChanges } from '@/lib/google-pull';

/** Admin → Calendar opened or back in view: brings in what was changed in their Google Calendar. */
export async function pullMyGoogleCalendar() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return 0;
  return pullGoogleChanges(session.user.id);
}
