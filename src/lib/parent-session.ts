import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SESSION_DAYS, makeSession, readSession } from '@/lib/parent-token';

const COOKIE = 'almaed_parent';
const secret = () => {
  const s = process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error('NEXTAUTH_SECRET is not set.');
  return s;
};

export function startParentSession(parentId: string) {
  cookies().set(COOKIE, makeSession(parentId, secret()), { httpOnly: true, secure: true, sameSite: 'lax', path: '/parent', maxAge: SESSION_DAYS * 86400 });
}

export function endParentSession() {
  cookies().delete({ name: COOKIE, path: '/parent' });
}

/** The signed-in parent with their children's ids, or a redirect to the sign-in page. */
export async function requireParent() {
  const id = readSession(cookies().get(COOKIE)?.value, secret());
  const parent = id ? await prisma.parent.findUnique({ where: { id }, include: { children: { select: { studentId: true } } } }) : null;
  if (!parent) redirect('/parent/login');
  return { ...parent, childIds: parent.children.map((c) => c.studentId) };
}
