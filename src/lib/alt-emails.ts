import { z } from 'zod';

export const MAX_ALT_EMAILS = 3;

// Cleans a person's list of extra notification emails: trimmed, lowercased,
// no repeats, never the main email, at most MAX_ALT_EMAILS.
export function normaliseAltEmails(
  input: string[],
  mainEmail: string,
): { emails: string[]; error?: undefined } | { emails?: undefined; error: string } {
  const main = mainEmail.trim().toLowerCase();
  const emails = [...new Set(input.map((e) => e.trim().toLowerCase()).filter(Boolean))].filter((e) => e !== main);
  const bad = emails.find((e) => !z.string().email().safeParse(e).success);
  if (bad) return { error: `"${bad}" is not a valid email address.` };
  if (emails.length > MAX_ALT_EMAILS) return { error: `You can add up to ${MAX_ALT_EMAILS} extra emails.` };
  return { emails };
}
