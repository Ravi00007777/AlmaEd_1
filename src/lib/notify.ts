import { getResend, EMAIL_FROM, emailConfigProblem } from '@/lib/resend';
import { sendGmail } from '@/lib/google-calendar';

// Centralizes the try/catch so a mail outage or bad API key never breaks
// the Server Action it's called from (batch creation, resource upload,
// etc. must still succeed even if the notification email fails to send).
//
// The Resend SDK does NOT throw on an API-level rejection (e.g. a sandbox
// sender restricted to the account's own address) — it resolves with
// { data, error } instead. A try/catch alone silently swallows that, so
// each result's `error` is checked and logged explicitly too.
//
// A person's extra emails (User.altEmails) get every notification too, so
// callers pass them along with the main one. The password-reset email passes
// only the main address on purpose: an extra address must never be a way in.
//
// Returns the addresses that were not sent, for callers that tell admin (e.g. "Send payment link").
export async function sendEmails(
  people: { email: string; altEmails?: string[] }[],
  subject: string,
  html: string,
): Promise<string[]> {
  const recipients = [...new Set(people.flatMap((p) => [p.email, ...(p.altEmails ?? [])]))].map((email) => ({ email }));
  if (recipients.length === 0) return [];

  // Gmail first (the connected AlmaEd account, see lib/google-calendar.ts), Resend otherwise.
  // One email per address, so nobody sees anyone else's.
  const sent = await Promise.all(
    recipients.map(async ({ email }): Promise<boolean> => {
      try {
        if (await sendGmail(email, subject, html)) return true;
      } catch (err) {
        console.error(`Email to ${email} via Gmail failed, trying Resend:`, err);
      }
      const problem = emailConfigProblem();
      if (problem) {
        // Not an error: the caller (batch creation, resource upload) must still succeed. Named
        // recipients are logged so you can see who was meant to hear about it and tell them.
        console.warn(`[email] not sent - ${problem}. Would have sent "${subject}" to ${email}`);
        return false;
      }
      try {
        const result = await getResend().emails.send({ from: EMAIL_FROM, to: email, subject, html });
        if (!result.error) return true;
        console.error(`Email to ${email} rejected by Resend:`, result.error);
      } catch (err) {
        console.error(`Email to ${email} failed:`, err);
      }
      return false;
    }),
  );
  return recipients.filter((_, i) => !sent[i]).map((r) => r.email);
}
