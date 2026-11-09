// The parent portal's session cookie, signed with HMAC-SHA256 (pure, tested in test/parent-token.test.ts):
// "<parentId>.<expires ms>.<signature>". Not NextAuth: parents are not Users.
import { createHmac, timingSafeEqual } from 'crypto';

export const SESSION_DAYS = 30;

const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(`parent-session|${payload}`).digest('base64url');

export function makeSession(parentId: string, secret: string, now = Date.now()): string {
  const payload = `${parentId}.${now + SESSION_DAYS * 864e5}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** The parent id from a cookie value, or null if it is forged, malformed or expired. */
export function readSession(value: string | undefined, secret: string, now = Date.now()): string | null {
  const [id, exp, sig] = value?.split('.') ?? [];
  if (!id || !exp || !sig) return null;
  const want = Buffer.from(sign(`${id}.${exp}`, secret));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return Number(exp) > now ? id : null;
}
