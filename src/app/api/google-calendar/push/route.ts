import { watchOwner } from '@/lib/google-calendar';
import { pullGoogleChanges } from '@/lib/google-pull';

// Google calls this when an admin's "AlmaED classes" calendar changes (watchCalendar); the
// channel's token says whose it is. Always 200: anything else makes Google retry.
export async function POST(request: Request) {
  const h = request.headers;
  const userId = await watchOwner(h.get('x-goog-channel-token'), h.get('x-goog-channel-id'));
  if (userId && h.get('x-goog-resource-state') === 'exists') {
    await pullGoogleChanges(userId).catch((err) => console.error('[google-calendar] push pull:', err));
  }
  return new Response(null, { status: 200 });
}
