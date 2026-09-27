'use client';

import { useState, type ComponentType } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/components/ui/cn';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Logo } from '@/components/ui/logo';
import { SignOutButton } from '@/components/sign-out-button';
import {
  HomeIcon,
  UsersIcon,
  GraduationCapIcon,
  BookOpenIcon,
  CreditCardIcon,
  MenuIcon,
  XIcon,
  type IconComponent,
} from '@/components/ui/icons';

type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';

type NavItem = { href: string; label: string; icon: IconComponent };

const navByRole: Record<Role, NavItem[]> = {
  ADMIN: [
    { href: '/admin', label: 'Overview', icon: HomeIcon },
    { href: '/admin/teachers', label: 'Teachers', icon: UsersIcon },
    { href: '/admin/students', label: 'Students', icon: GraduationCapIcon },
    { href: '/admin/batches', label: 'Batches', icon: BookOpenIcon },
    { href: '/admin/payments', label: 'Payments', icon: CreditCardIcon },
  ],
  TEACHER: [
    { href: '/teacher', label: 'My batches', icon: BookOpenIcon },
    { href: '/teacher/profile', label: 'Profile', icon: UsersIcon },
  ],
  STUDENT: [
    { href: '/student', label: 'My classes', icon: BookOpenIcon },
    { href: '/student/profile', label: 'Profile', icon: UsersIcon },
  ],
};

function NavLinks({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150',
              active
                ? 'bg-role-soft text-role shadow-[inset_3px_0_0_rgb(var(--role))]'
                : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
            )}
          >
            <Icon className="h-5 w-5 flex-none" />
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
  children,
}: {
  name: string;
  image?: string | null;
  role: Role;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const items = navByRole[role];

  return (
    <div className={cn('min-h-screen bg-canvas', `role-${role.toLowerCase()}`)}>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-surface px-4 py-6 md:flex">
        <Link href="/" className="mb-8 px-2">
          <Logo tagline className="text-lg" />
        </Link>
        <NavLinks items={items} pathname={pathname} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface px-4 py-6 shadow-lg">
            <div className="mb-8 flex items-center justify-between px-2">
              <Logo tagline className="text-lg" />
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

      <div className="flex min-h-screen flex-col md:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink md:hidden"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <Logo className="text-base md:hidden" />
          <div className="flex items-center gap-3">
            <Avatar name={name} image={image} />
            <div className="hidden text-sm sm:block">
              <p className="font-semibold text-ink">{name}</p>
            </div>
            <Badge variant="info" className="!bg-role-soft !text-role !ring-role/25">{role}</Badge>
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
