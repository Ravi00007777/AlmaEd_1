import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// Teachers' and students' Google refresh tokens are stored encrypted (AES-256-GCM), so a leaked
// database or backup can't reach their calendars. GOOGLE_TOKEN_KEY: 32 random bytes in base64
// (`openssl rand -base64 32`).
// ponytail: one key, no rotation; changing it means everyone connects again. Add a key id prefix
// if it ever has to rotate without that.
const envKey = () => Buffer.from(process.env.GOOGLE_TOKEN_KEY ?? '', 'base64');
export const sealKeySet = () => envKey().length === 32;

export function seal(plain: string, key = envKey()) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function unseal(sealed: string, key = envKey()) {
  const buf = Buffer.from(sealed, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
}
