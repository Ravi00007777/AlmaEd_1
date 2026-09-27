import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from '@/lib/auth.config';

const { auth } = NextAuth(authConfig);

const roleHome: Record<string, string> = {
  ADMIN: '/admin',
  TEACHER: '/teacher',
  STUDENT: '/student',
};

const publicRoutes = ['/', '/login', '/register', '/forgot-password', '/reset-password'];

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const role = req.auth?.user?.role;

  const isPublicRoute = publicRoutes.includes(nextUrl.pathname);
  // The home page stays open to logged-in users too (the dashboard logo links to it).
  // /dashboard is where login lands: it forwards to the user's own dashboard.
  const isRouteToLeaveOnLogin =
    nextUrl.pathname === '/dashboard' || nextUrl.pathname === '/login' || nextUrl.pathname === '/register';

  if (!isLoggedIn && !isPublicRoute) {
    return NextResponse.redirect(new URL('/login', nextUrl));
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

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
