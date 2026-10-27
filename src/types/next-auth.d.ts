import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: 'ADMIN' | 'TEACHER' | 'STUDENT';
      /** A free-trial account: when the trial ends (ISO). */
      trialEndsAt?: string | null;
    } & DefaultSession['user'];
  }

  interface User {
    role: 'ADMIN' | 'TEACHER' | 'STUDENT';
    trialEndsAt?: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: 'ADMIN' | 'TEACHER' | 'STUDENT';
    trialEndsAt?: string | null;
  }
}
