import { createHmac, timingSafeEqual } from 'node:crypto';

// Password-reset links carry "<userId>.<expiresAtMs>.<signature>". The
// signature covers the user's current password hash, so a link stops
// working as soon as it has been used (the hash changes) and nothing has to
// be stored or cleaned up.

export const RESET_TTL_MS = 60 * 60 * 1000;

const sign = (userId: string, expiresAt: number, passwordHash: string, secret: string) =>
  createHmac('sha256', secret).update(`${userId}.${expiresAt}.${passwordHash}`).digest('base64url');

export function createResetToken(userId: string, passwordHash: string | null, secret: string, now = Date.now()) {
  const expiresAt = now + RESET_TTL_MS;
  return `${userId}.${expiresAt}.${sign(userId, expiresAt, passwordHash ?? '', secret)}`;
}

/** The user id the token was issued for, before its signature is checked. */
export function resetTokenUserId(token: string): string | null {
  const [userId, expiresAt, signature] = token.split('.');
  return userId && expiresAt && signature ? userId : null;
}

export function isValidResetToken(token: string, passwordHash: string | null, secret: string, now = Date.now()) {
  const [userId, expiresAtRaw, signature] = token.split('.');
  const expiresAt = Number(expiresAtRaw);
  if (!userId || !signature || !Number.isFinite(expiresAt) || expiresAt < now) return false;
  const expected = Buffer.from(sign(userId, expiresAt, passwordHash ?? '', secret));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
