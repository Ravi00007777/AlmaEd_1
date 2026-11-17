import { prisma } from '@/lib/prisma';

// Password guessing: after MAX wrong passwords for an email in WINDOW, that email can't log in
// until the window passes. Any trouble with the table (e.g. the SQL not run yet) never blocks a login.
const MAX = 10;
const WINDOW_MS = 15 * 60e3;

export async function loginLocked(email: string) {
  try {
    return (await prisma.loginAttempt.count({ where: { email, at: { gte: new Date(Date.now() - WINDOW_MS) } } })) >= MAX;
  } catch {
    return false;
  }
}

export async function loginFailed(email: string) {
  await prisma.loginAttempt.create({ data: { email } }).catch(() => {});
}

export async function loginSucceeded(email: string) {
  await prisma.loginAttempt.deleteMany({ where: { email } }).catch(() => {});
}
