import { Resend } from 'resend';

// Lazy on purpose: instantiating Resend with a missing/empty key throws
// immediately, which would crash `next build`'s static analysis of any
// route that imports this at module scope (e.g. the cron route).
let client: Resend | undefined;

export function getResend(): Resend {
  if (!client) {
    client = new Resend(process.env.RESEND_API_KEY);
  }
  return client;
}

export const EMAIL_FROM = process.env.EMAIL_FROM || 'noreply@example.com';

// A missing key, or the placeholder from .env.example, means every send is rejected by
// Resend for a reason that reads like a bug. Checked up front so the log says what to do.
export function emailConfigProblem(): string | null {
  const key = process.env.RESEND_API_KEY;
  if (!key || key === 're_xxx') return 'RESEND_API_KEY is not set (see .env.example)';
  if (!process.env.EMAIL_FROM || EMAIL_FROM.endsWith('@example.com')) {
    return 'EMAIL_FROM is not set to a domain verified with Resend';
  }
  return null;
}
