import { randomInt } from 'node:crypto';

// No 0/O, 1/l/I: an admin reads this out or pastes it into a chat, so every
// character must be unambiguous.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function tempPassword(length = 12): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
