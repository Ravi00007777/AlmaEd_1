import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from '@/lib/auth.config';
import { TRIAL_HOME, trialAllows } from '@/lib/trial';

const { auth } = NextAuth(authConfig);

const roleHome: Record<string, string> = {
  ADMIN: '/admin',
  TEACHER: '/teacher',
  STUDENT: '/student',
};

// The google…html file proves to Google (Search Console) that AlmaEd owns this site, for app verification.
const publicRoutes = ['/', '/login', '/register', '/forgot-password', '/reset-password', '/privacy', '/terms', '/googleb9934d9463b0d702.html'];
// Public marketing pages under these paths (docs/ROADMAP.md, Phase 1).
// /parent is the parent portal: it checks its own session (src/lib/parent-session.ts), not NextAuth.
const publicPrefixes = ['/programs/', '/book', '/diagnostic', '/pricing', '/teach', '/parent'];

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const role = req.auth?.user?.role;

  const isPublicRoute = publicRoutes.includes(nextUrl.pathname) || publicPrefixes.some((p) => nextUrl.pathname.startsWith(p));
  // /dashboard is where login lands: it forwards to the user's own dashboard. The home page
  // is open to visitors and admin only for now; teachers and students go to their dashboard.
  const isRouteToLeaveOnLogin =
    nextUrl.pathname === '/dashboard' ||
    nextUrl.pathname === '/login' ||
    nextUrl.pathname === '/register' ||
    (nextUrl.pathname === '/' && role !== 'ADMIN');

  if (!isLoggedIn && !isPublicRoute) {
    return NextResponse.redirect(new URL('/login', nextUrl));
  }

  // A free-trial account sees only the AI classes (its dashboard); everything else leads there.
  const trial = role === 'STUDENT' && !!req.auth?.user?.trialEndsAt;
  if (trial && (isRouteToLeaveOnLogin || (nextUrl.pathname.startsWith('/student') && !trialAllows(nextUrl.pathname)))) {
    return NextResponse.redirect(new URL(TRIAL_HOME, nextUrl));
  }

  if (isLoggedIn && isRouteToLeaveOnLogin && role) {
    return NextResponse.redirect(new URL(roleHome[role], nextUrl));
  }

  if (isLoggedIn && role) {
    const ownSection = `/${role.toLowerCase()}`;
    const isAdminRoute = nextUrl.pathname.startsWith('/admin');
    const isTeacherRoute = nextUrl.pathname.startsWith('/teacher');
    const isStudentRoute = nextUrl.pathname.startsWith('/student');

    if (
      (isAdminRoute || isTeacherRoute || isStudentRoute) &&
      !nextUrl.pathname.startsWith(ownSection)
    ) {
      return NextResponse.redirect(new URL(roleHome[role], nextUrl));
    }
  }

  return NextResponse.next();
});

// Files in public/ (a path with an extension: /voice/maths-0.m4a, the Google verification .html)
// skip the middleware, or logged-out visitors are sent to /login instead of getting the file.
// No page route has a dot in its path.
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
};
