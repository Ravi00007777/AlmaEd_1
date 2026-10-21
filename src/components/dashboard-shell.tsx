'use client';

import { useState, type ComponentType } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/components/ui/cn';
import { Avatar } from '@/components/ui/avatar';
import { Logo } from '@/components/ui/logo';
import { SignOutButton } from '@/components/sign-out-button';
import {
  HomeIcon,
  UsersIcon,
  GraduationCapIcon,
  BookOpenIcon,
  CreditCardIcon,
  CalendarIcon,
  VideoIcon,
  MenuIcon,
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
    { href: '/admin/teachers', label: 'Teachers', icon: UsersIcon },
    { href: '/admin/students', label: 'Students', icon: GraduationCapIcon },
    { href: '/admin/batches', label: 'Batches', icon: BookOpenIcon },
    { href: '/admin/demos', label: 'Demo classes', icon: CalendarIcon },
    { href: '/admin/payments', label: 'Payments', icon: CreditCardIcon },
    { href: '/admin/recordings', label: 'Recordings', icon: VideoIcon },
  ],
  TEACHER: [
    { href: '/teacher', label: 'My batches', icon: BookOpenIcon },
    { href: '/teacher/classes', label: 'Classes', icon: VideoIcon },
    { href: '/teacher/profile', label: 'Profile', icon: UsersIcon },
  ],
  STUDENT: [
    { href: '/student', label: 'My classes', icon: BookOpenIcon },
    { href: '/student/ai-class', label: 'AI classes', icon: VideoIcon },
    { href: '/student/payments', label: 'Fees', icon: CreditCardIcon },
    { href: '/student/profile', label: 'Profile', icon: UsersIcon },
  ],
};

function NavLinks({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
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
            className={cn(
              'flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150',
              active
                ? 'bg-surface-muted font-medium text-ink shadow-[inset_2px_0_0_rgb(var(--primary-600))]'
                : 'text-ink-muted hover:bg-surface-muted/70 hover:text-ink',
            )}
          >
            <Icon className={cn('h-[18px] w-[18px] flex-none', active ? 'text-primary-600' : 'text-ink-subtle')} />
            {item.label}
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
  children,
}: {
  name: string;
  image?: string | null;
  role: Role;
  aiGeneral?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const extra = aiGeneral ? aiGeneralNav[role] : null;
  // A student's goes next to AI classes; admin's at the end.
  const at = role === 'STUDENT' ? 2 : navByRole[role].length;
  const items = extra ? [...navByRole[role].slice(0, at), extra, ...navByRole[role].slice(at)] : navByRole[role];

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-line bg-surface px-3 py-5 md:flex">
        <Link href="/" className="mb-6 px-3">
          <Logo className="text-base" />
        </Link>
        <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{roleLabel[role]}</p>
        <NavLinks items={items} pathname={pathname} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface px-3 py-5 shadow-lg">
            <div className="mb-6 flex items-center justify-between px-3">
              <Logo className="text-base" />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-1 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            <NavLinks items={items} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col md:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink md:hidden"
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
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
