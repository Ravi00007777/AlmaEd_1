'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/components/ui/cn';
import { Avatar } from '@/components/ui/avatar';
import { Logo } from '@/components/ui/logo';
import { SignOutButton } from '@/components/sign-out-button';
import { CONTACT_WHATSAPP, TRIAL_HOME, trialDaysLeft } from '@/lib/trial';
import {
  HomeIcon,
  UsersIcon,
  GraduationCapIcon,
  BookOpenIcon,
  CreditCardIcon,
  CalendarIcon,
  VideoIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  ChartIcon,
  MailIcon,
  SearchIcon,
  XIcon,
  type IconComponent,
} from '@/components/ui/icons';

type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';

type NavItem = { href: string; label: string; icon: IconComponent };

const roleLabel: Record<Role, string> = { ADMIN: 'Admin', TEACHER: 'Teacher', STUDENT: 'Student' };

// AI general classes (behind AI_CLASSES_ENABLED): the student section and admin's read-only view.
const aiGeneralNav: Record<Role, NavItem | null> = {
  ADMIN: { href: '/admin/ai-classes', label: 'AI general classes', icon: VideoIcon },
  TEACHER: null,
  STUDENT: { href: '/student/ai-general', label: 'AI general classes', icon: VideoIcon },
};

const navByRole: Record<Role, NavItem[]> = {
  ADMIN: [
    { href: '/admin', label: 'Overview', icon: HomeIcon },
    { href: '/admin/search', label: 'Search (⌘K)', icon: SearchIcon },
    { href: '/admin/calendar', label: 'Calendar', icon: CalendarIcon },
    { href: '/admin/reschedules', label: 'Reschedules', icon: CalendarIcon },
    { href: '/admin/metrics', label: 'Metrics', icon: ChartIcon },
    { href: '/admin/analytics', label: 'Analytics', icon: ChartIcon },
    { href: '/admin/reports', label: 'Reports', icon: MailIcon },
    { href: '/admin/email', label: 'Email', icon: MailIcon },
    { href: '/admin/teachers', label: 'Teachers', icon: UsersIcon },
    { href: '/admin/availability', label: 'Availability', icon: CalendarIcon },
    { href: '/admin/students', label: 'Students', icon: GraduationCapIcon },
    { href: '/admin/onboarding', label: 'Welcome steps', icon: CalendarIcon },
    { href: '/admin/agreement', label: 'Agreements', icon: MailIcon },
    { href: '/admin/batches', label: 'Batches', icon: BookOpenIcon },
    { href: '/admin/demos', label: 'Demo classes', icon: CalendarIcon },
    { href: '/admin/leads', label: 'Leads', icon: UsersIcon },
    { href: '/admin/payments', label: 'Payments', icon: CreditCardIcon },
    { href: '/admin/finance', label: 'Finance', icon: CreditCardIcon },
    { href: '/admin/credits', label: 'Class credits', icon: CreditCardIcon },
    { href: '/admin/payouts', label: 'Teacher payouts', icon: CreditCardIcon },
    { href: '/admin/recordings', label: 'Recordings', icon: VideoIcon },
    { href: '/admin/class-reports', label: 'Class reports', icon: VideoIcon },
    { href: '/admin/courses', label: 'Courses', icon: VideoIcon },
    { href: '/admin/activity', label: 'Activity', icon: ChartIcon },
  ],
  TEACHER: [
    { href: '/teacher', label: 'My batches', icon: BookOpenIcon },
    { href: '/teacher/classes', label: 'Classes', icon: VideoIcon },
    { href: '/teacher/quizzes', label: 'Quizzes', icon: BookOpenIcon },
    { href: '/teacher/calendar', label: 'Calendar', icon: CalendarIcon },
    { href: '/teacher/profile', label: 'Profile', icon: UsersIcon },
    { href: '/teacher/earnings', label: 'Earnings', icon: CreditCardIcon },
    { href: '/teacher/availability', label: 'Availability', icon: CalendarIcon },
  ],
  STUDENT: [
    { href: '/student', label: 'My classes', icon: BookOpenIcon },
    { href: '/student/ai-class', label: 'AI classes', icon: VideoIcon },
    { href: '/student/quizzes', label: 'Quizzes', icon: BookOpenIcon },
    { href: '/student/courses', label: 'Courses', icon: VideoIcon },
    { href: '/student/payments', label: 'Fees', icon: CreditCardIcon },
    { href: '/student/profile', label: 'Profile', icon: UsersIcon },
  ],
};

// `group`: the sidebar and the mobile menu each slide their own highlight to the active page.
function NavLinks({ items, pathname, onNavigate, group }: { items: NavItem[]; pathname: string; onNavigate?: () => void; group: string }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((item) => {
        // The longest matching link wins, so /student/payments lights up Fees, not also My classes.
        const matches = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
        const active = matches(item.href) && !items.some((o) => o.href.length > item.href.length && matches(o.href));
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group relative flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150',
              active ? 'font-medium text-ink' : 'text-ink-muted hover:bg-surface-muted/70 hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`nav-active-${group}`}
                className="absolute inset-0 rounded-md bg-surface-muted shadow-[inset_2px_0_0_rgb(var(--primary-600))]"
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
            <Icon
              className={cn(
                'relative h-[18px] w-[18px] flex-none transition-transform duration-150 group-hover:translate-x-0.5',
                active ? 'text-primary-600' : 'text-ink-subtle',
              )}
            />
            <span className="relative">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardShell({
  name,
  image,
  role,
  aiGeneral = false,
  trialEndsAt = null,
  dark = false,
  children,
}: {
  name: string;
  image?: string | null;
  role: Role;
  aiGeneral?: boolean;
  /** A free-trial account: only the AI classes, and the days left on top. */
  trialEndsAt?: string | null;
  dark?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  // ⌘K / Ctrl+K opens admin search.
  useEffect(() => {
    if (role !== 'ADMIN') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        router.push('/admin/search');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [role, router]);
  const extra = aiGeneral ? aiGeneralNav[role] : null;
  // A student's goes next to AI classes; admin's at the end.
  const at = role === 'STUDENT' ? 2 : navByRole[role].length;
  // The mobile menu closes on Escape, and the page behind it doesn't scroll while it is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);
  // Dark mode (a cookie, so the server renders it with no flash). The AI class pages keep their
  // own bright colours, so they stay light.
  const [isDark, setDark] = useState(dark);
  const darkHere = isDark && !pathname.startsWith('/student/ai-');
  const toggleDark = () => {
    document.cookie = `theme=${isDark ? 'light' : 'dark'}; path=/; max-age=31536000; samesite=lax`;
    setDark(!isDark);
  };
  const trial = role === 'STUDENT' && !!trialEndsAt;
  const left = trial ? trialDaysLeft(trialEndsAt!) : 0;
  const items = trial ? [{ href: TRIAL_HOME, label: 'AI classes', icon: VideoIcon }] : extra ? [...navByRole[role].slice(0, at), extra, ...navByRole[role].slice(at)] : navByRole[role];

  return (
    <div className="min-h-screen bg-canvas" data-theme={darkHere ? 'dark' : undefined}>
      <aside className="fixed inset-y-0 left-0 hidden w-60 print:!hidden flex-col border-r border-line bg-surface px-3 py-5 md:flex">
        <Link href="/" className="mb-6 px-3">
          <Logo className="text-base" />
        </Link>
        <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{trial ? 'Free trial' : roleLabel[role]}</p>
        <NavLinks items={items} pathname={pathname} group="side" />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.div
              className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            />
            <motion.aside
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface px-3 py-5 shadow-lg"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            >
              <div className="mb-6 flex items-center justify-between px-3">
                <Logo className="text-base" />
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-md p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  <XIcon className="h-5 w-5" />
                </button>
              </div>
              <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{roleLabel[role]}</p>
              <NavLinks items={items} pathname={pathname} onNavigate={() => setMobileOpen(false)} group="drawer" />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-h-screen flex-col md:pl-60 print:pl-0">
        <header className="sticky top-0 z-30 flex h-14 print:hidden items-center justify-between border-b border-line bg-surface px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-md p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink md:hidden"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <Logo className="text-base md:hidden" />
          <div className="ml-auto flex items-center gap-3">
            <Avatar name={name} image={image} />
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-medium text-ink">{name}</p>
              <p className="text-xs text-ink-subtle">{roleLabel[role]}</p>
            </div>
            <button
              type="button"
              onClick={toggleDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="rounded-md p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            >
              {isDark ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
            </button>
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
            <SignOutButton />
          </div>
        </header>
        {trial && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-primary-900 px-4 py-2 text-center text-sm text-white">
            <span>{left > 0 ? `Free trial: ${left} ${left === 1 ? 'day' : 'days'} left` : 'Your free trial has ended'}</span>
            <a href={CONTACT_WHATSAPP} target="_blank" rel="noreferrer" className="rounded-full bg-accent-bright px-3 py-0.5 font-semibold text-ink hover:bg-white">
              Talk to us to continue
            </a>
          </div>
        )}
        {/* Keyed by page, so each page fades in as you move around the dashboard. */}
        <main key={pathname} className="anim-page mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
