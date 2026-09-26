import { getResend, EMAIL_FROM, emailConfigProblem } from '@/lib/resend';

// Centralizes the try/catch so a Resend outage or bad API key never breaks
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
export async function sendEmails(
  people: { email: string; altEmails?: string[] }[],
  subject: string,
  html: string,
) {
  const recipients = [...new Set(people.flatMap((p) => [p.email, ...(p.altEmails ?? [])]))].map((email) => ({ email }));
  if (recipients.length === 0) return;

  const problem = emailConfigProblem();
  if (problem) {
    // Not an error: the caller (batch creation, resource upload) must still succeed. Named
    // recipients are logged so you can see who was meant to hear about it and tell them.
    console.warn(`[email] not sent - ${problem}. Would have sent "${subject}" to ` +
      recipients.map((r) => r.email).join(', '));
    return;
  }

  try {
    const resend = getResend();
    const results = await Promise.all(
      recipients.map((recipient) =>
        resend.emails.send({ from: EMAIL_FROM, to: recipient.email, subject, html }),
      ),
    );

    results.forEach((result, i) => {
      if (result.error) {
        console.error(`Email to ${recipients[i]!.email} rejected by Resend:`, result.error);
      }
    });
  } catch (err) {
    console.error('Failed to send email notification:', err);
  }
}
