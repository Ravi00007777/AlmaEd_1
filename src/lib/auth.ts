import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import { loginFailed, loginLocked, loginSucceeded } from '@/lib/login-limit';
import { prisma } from '@/lib/prisma';
import { authConfig } from '@/lib/auth.config';
import { isUserActive } from '@/lib/user-status';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (credentials) => {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== 'string' || typeof password !== 'string') return null;

        if (await loginLocked(email)) return null;
        const user = await prisma.user.findUnique({ where: { email } });
        // No passwordHash means this account was created via Google sign-in
        // and never set a password — credentials login must reject it, not
        // crash trying to bcrypt.compare against null.
        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
          await loginFailed(email);
          return null;
        }
        await loginSucceeded(email);

        // Removed accounts (admin's "Remove" action) can't log back in.
        if (!(await isUserActive(user.id))) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role, trialEndsAt: user.trialEndsAt?.toISOString() ?? null };
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    // All accounts (teacher and student alike) are created by admin — there
    // is no public signup. Google sign-in is just an alternative login for
    // an existing student or admin account matching that email; an
    // unrecognized email or a teacher email must be rejected, never
    // auto-created.
    signIn: async ({ user, account }) => {
      if (account?.provider !== 'google') return true;
      if (!user.email) return false;

      const existing = await prisma.user.findUnique({ where: { email: user.email } });
      if (existing?.role !== 'STUDENT' && existing?.role !== 'ADMIN') return false;
      return isUserActive(existing.id);
    },
    jwt: async ({ token, user, account }) => {
      if (user && account?.provider === 'google') {
        const dbUser = await prisma.user.findUnique({ where: { email: user.email! } });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role;
          token.trialEndsAt = dbUser.trialEndsAt?.toISOString() ?? null;
        }
      } else if (user) {
        token.role = (user as { role: string }).role as typeof token.role;
        token.id = user.id!;
        token.trialEndsAt = (user as { trialEndsAt?: string | null }).trialEndsAt ?? null;
      }
      return token;
    },
  },
});
