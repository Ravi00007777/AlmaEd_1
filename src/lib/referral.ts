// Referral codes (docs/ROADMAP.md, Phase 2 item 12): pure, tested in test/referral.test.ts.
import { randomInt } from 'crypto';

// No 0/O or 1/I, so a code read aloud or typed from a screenshot comes out right.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** e.g. "PRIYA7K3Q": up to 5 letters of the first name, then 4 random characters. */
export function makeReferralCode(name: string, rand: (n: number) => number = randomInt): string {
  const head = (name.trim().split(/\s+/)[0] ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || 'ALMA';
  return head + Array.from({ length: 4 }, () => ALPHABET[rand(ALPHABET.length)]).join('');
}

export const isReferralCode = (s: string) => /^[A-Z0-9]{4,12}$/.test(s);

// TODO(owner): the reward for a family that enrols with your code. null shows "to be announced".
export const REFERRAL_REWARD: string | null = null;
