// Where a batch's classes happen (Batch.platform). meetLink holds that platform's join link, so the
// rest of the data is the same shape for both; only the words and the AI notes source differ.
export const PLATFORMS = {
  google_meet: { name: 'Google Meet', short: 'Meet' },
  zoom: { name: 'Zoom', short: 'Zoom' },
} as const;
export type Platform = keyof typeof PLATFORMS;

/** A batch's platform, from its field; a link on zoom.us is Zoom whatever the field says. */
export function platformOf(b: { platform?: string | null; meetLink?: string | null }): Platform {
  if (b.meetLink && /^https:\/\/([\w-]+\.)*zoom\.us\//i.test(b.meetLink)) return 'zoom';
  return b.platform === 'zoom' ? 'zoom' : 'google_meet';
}

/** "Join on Google Meet" / "Join on Zoom". */
export const joinLabel = (p: Platform) => `Join on ${PLATFORMS[p].name}`;
/** "Open Meet" / "Open Zoom". */
export const openLabel = (p: Platform) => `Open ${PLATFORMS[p].short}`;
