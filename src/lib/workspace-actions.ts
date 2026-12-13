'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { WORKSPACE_COOKIE, adminWorkspace } from '@/lib/workspace';

/** Admin: Switch Dashboard, between the main dashboard and the Zoom one (lib/workspace.ts). */
export async function switchWorkspace() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const next = adminWorkspace() === 'zoom' ? 'main' : 'zoom';
  cookies().set(WORKSPACE_COOKIE, next, { path: '/', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 365 * 864e2 });
  redirect('/admin');
}
