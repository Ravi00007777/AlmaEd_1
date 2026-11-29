'use client';

import { signOut } from 'next-auth/react';

export function SignOutButton({ className = 'text-sm text-ink-muted hover:text-ink' }: { className?: string }) {
  return (
    <button type="button" onClick={() => signOut({ callbackUrl: '/login' })} className={className}>
      Sign out
    </button>
  );
}
