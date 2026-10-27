// Free trial accounts: anyone can sign up at /register for 7 days of the AI classes. A trial account
// is a student whose trialEndsAt is set; it sees only the AI classes, and once the trial ends, a
// "talk to us" card instead. Edge-safe (the middleware uses it): no database here.

export const TRIAL_DAYS = 7;
export const TRIAL_HOME = '/student/ai-class';
export const CONTACT_WHATSAPP = 'https://wa.me/917363088804?text=' + encodeURIComponent('Hi! I tried the AlmaEd AI classes and would like to continue.');

/** When a trial that starts now ends. */
export const trialEnd = (now = new Date()) => new Date(now.getTime() + TRIAL_DAYS * 86_400_000);

/** The trial is over (a trial account only; others never are). */
export const trialOver = (endsAt: string | Date | null | undefined, now = new Date()) => !!endsAt && new Date(endsAt).getTime() <= now.getTime();

/** Whole days left, rounded up (the last day counts as 1); 0 when over. */
export const trialDaysLeft = (endsAt: string | Date, now = new Date()) => Math.max(0, Math.ceil((new Date(endsAt).getTime() - now.getTime()) / 86_400_000));

/** A trial account may only open the AI classes. */
export const trialAllows = (path: string) => path === TRIAL_HOME || path.startsWith(`${TRIAL_HOME}/`);
