'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/components/ui/cn';
import { Avatar } from '@/components/ui/avatar';
import { Logo } from '@/components/ui/logo';
import { SignOutButton } from '@/components/sign-out-button';
import { CONTACT_WHATSAPP, TRIAL_HOME, trialDaysLeft } from '@/lib/trial';
import { navByRole, type NavItem, type NavSection, type Role } from '@/lib/nav';
import { switchWorkspace } from '@/lib/workspace-actions';
import { BellIcon, ChevronDownIcon, GridIcon, HomeIcon, MenuIcon, MoonIcon, PlusIcon, SearchIcon, SunIcon, VideoIcon, XIcon } from '@/components/ui/icons';

const roleLabel: Record<Role, string> = { ADMIN: 'Admin', TEACHER: 'Teacher', STUDENT: 'Student' };

// AI general classes (behind AI_CLASSES_ENABLED): the student section and admin's read-only view.
const aiGeneralNav: Record<Role, NavItem | null> = {
  ADMIN: { href: '/admin/ai-classes', label: 'AI general classes', icon: VideoIcon },
  TEACHER: null,
  STUDENT: { href: '/student/ai-general', label: 'AI general classes', icon: VideoIcon },
};

// What "+ New" offers (admin only).
const newItems: Partial<Record<Role, { href: string; label: string }[]>> = {
  ADMIN: [
    { href: '/admin/students/new', label: 'Student' },
    { href: '/admin/teachers/new', label: 'Teacher' },
    { href: '/admin/batches/new', label: 'Batch' },
  ],
};

const profileHref: Partial<Record<Role, string>> = { TEACHER: '/teacher/profile', STUDENT: '/student/profile' };

// A trial account sees only the AI classes. AI general classes go next to AI classes for a
// student, at the end of Teaching for admin.
function sectionsFor(role: Role, aiGeneral: boolean, trial: boolean): NavSection[] {
  if (trial) return [{ items: [{ href: TRIAL_HOME, label: 'AI classes', icon: VideoIcon }] }];
  const extra = aiGeneral ? aiGeneralNav[role] : null;
  if (!extra) return navByRole[role];
  return navByRole[role].map((s, i) =>
    role === 'STUDENT' && i === 0 ? { ...s, items: [...s.items.slice(0, 2), extra, ...s.items.slice(2)] } : s.title === 'Teaching' ? { ...s, items: [...s.items, extra] } : s,
  );
}

// The longest matching link wins, so /student/payments lights up Fees, not also My classes.
const activeHref = (sections: NavSection[], pathname: string) =>
  sections
    .flatMap((s) => s.items)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

// `group`: the sidebar and the mobile menu each slide their own highlight to the active page.
function NavLinks({ sections, pathname, onNavigate, group }: { sections: NavSection[]; pathname: string; onNavigate?: () => void; group: string }) {
  const active = activeHref(sections, pathname);
  return (
    <nav className="flex flex-col">
      {sections.map((section, i) => (
        <div key={section.title ?? i} className="flex flex-col gap-0.5">
          {section.title && <p className="px-3 pb-1 pt-4 text-xs uppercase tracking-wide text-ink-subtle">{section.title}</p>}
          {section.items.map((item) => {
            const on = item.href === active;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'relative flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150',
                  on ? 'font-medium text-primary-700' : 'text-ink-muted hover:bg-surface/70 hover:text-ink',
                )}
              >
                {on && (
                  <motion.span layoutId={`nav-active-${group}`} className="absolute inset-0 rounded-md bg-primary-600/[0.07]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
                )}
                <Icon className={cn('relative h-[18px] w-[18px] flex-none', on ? 'text-primary-600' : 'text-ink-subtle')} />
                <span className="relative">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

// A button that opens a small panel below it; closes on a click outside, Escape, or a pick.
function Menu({ label, button, className, panelClassName = 'w-56', children }: { label: string; button: React.ReactNode; className?: string; panelClassName?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={className}>
        {button}
      </button>
      {open && (
        <div role="menu" onClick={() => setOpen(false)} className={cn('absolute right-0 top-full z-40 mt-2 rounded-xl border border-line bg-surface p-1 shadow-lg', panelClassName)}>
          {children}
        </div>
      )}
    </div>
  );
}

const menuItem = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink';

export function DashboardShell({
  name,
  image,
  role,
  aiGeneral = false,
  trialEndsAt = null,
  dark = false,
  requests = 0,
  workspace = 'main',
  children,
}: {
  name: string;
  image?: string | null;
  role: Role;
  aiGeneral?: boolean;
  /** A free-trial account: only the AI classes, and the days left on top. */
  trialEndsAt?: string | null;
  dark?: boolean;
  /** Admin: requests to move a class or add an extra class, waiting (the bell's badge). */
  requests?: number;
  /** Admin: which dashboard is showing (lib/workspace.ts), for the Switch Dashboard button. */
  workspace?: 'main' | 'zoom';
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  // ⌘K / Ctrl+K: admin's search box in the top bar (on a phone, where it's hidden, the search page).
  useEffect(() => {
    if (role !== 'ADMIN') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (searchRef.current?.offsetParent) searchRef.current.focus();
        else router.push('/admin/search');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [role, router]);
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
  const sections = sectionsFor(role, aiGeneral, trial);
  // Admin works in areas (Schedule, People, Teaching, Money, Insights), like the reference app's apps:
  // inside one, the sidebar shows only its pages; on Home, Home and Search and the areas. The top
  // bar's Home and apps buttons switch between them. Teachers and students keep their one short list.
  const areas = sections.filter((s) => s.title && s.icon);
  const area = areas.find((s) => s.items.some((i) => i.href === activeHref(sections, pathname)));
  const side: NavSection[] = !areas.length
    ? sections
    : area
      ? [{ items: area.items }]
      : [sections[0], { title: 'Areas', items: areas.map((a) => ({ href: a.items[0].href, label: a.title!, icon: a.icon! })) }];
  const AreaIcon = area?.icon;
  const adds = trial ? undefined : newItems[role];
  const profile = trial ? undefined : profileHref[role];

  return (
    <div className="min-h-screen bg-surface" data-theme={darkHere ? 'dark' : undefined}>
      {/* Top bar: logo, admin search, "+ New", and the account menu. */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface px-3 sm:px-4 print:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-md p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink md:hidden"
        >
          <MenuIcon className="h-5 w-5" />
        </button>
        <Link href="/" className="flex-none px-2 md:w-[14.25rem]">
          <Logo className="text-base" />
        </Link>
        {/* The page's name (PageHeader puts it here on wide screens). */}
        <div id="page-title" className="hidden min-w-0 max-w-[18rem] flex-none lg:block" />
        {role === 'ADMIN' && (
          <form action="/admin/search" role="search" className="relative hidden w-full min-w-0 max-w-md sm:block">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              ref={searchRef}
              name="q"
              type="search"
              aria-label="Search students, teachers and batches"
              placeholder="Search students, teachers, batches"
              className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-14 text-sm text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:bg-surface focus:outline-none"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[11px] text-ink-subtle lg:block">⌘K</kbd>
          </form>
        )}
        <div className="ml-auto flex items-center gap-2">
          {role === 'ADMIN' && (
            // Switch Dashboard: the same button in the same place on both, so it reads as a toggle.
            <form action={switchWorkspace} className="flex items-center gap-2">
              {workspace === 'zoom' && (
                <span className="hidden whitespace-nowrap rounded-full bg-info-soft px-2.5 py-1 text-xs font-medium text-info xl:inline">Zoom dashboard</span>
              )}
              <button
                type="submit"
                title={workspace === 'zoom' ? 'Back to the main dashboard' : 'Go to the Zoom dashboard'}
                className="inline-flex h-9 flex-none items-center whitespace-nowrap rounded-full border border-line px-3.5 text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
              >
                {workspace === 'zoom' ? 'Switch to main' : 'Switch Dashboard'}
              </button>
            </form>
          )}
          {/* The page's main buttons (PageHeader puts them here on wide screens). */}
          <div id="page-action" className="hidden items-center gap-2 lg:flex" />
          {adds && (
            <Menu
              label="Add new"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-600 px-5 text-sm font-medium text-white transition-colors hover:bg-primary-700"
              button={
                <>
                  <PlusIcon className="h-4 w-4" />
                  New
                  <ChevronDownIcon className="h-3.5 w-3.5 opacity-80" />
                </>
              }
            >
              {adds.map((a) => (
                <Link key={a.href} href={a.href} role="menuitem" className={menuItem}>
                  <PlusIcon className="h-4 w-4 text-ink-subtle" />
                  {a.label}
                </Link>
              ))}
            </Menu>
          )}
          {role === 'ADMIN' && (
            // Requests waiting for admin, one tap away on every admin page.
            <Link
              href="/admin/reschedules"
              aria-label={requests ? `${requests} request${requests === 1 ? '' : 's'} waiting` : 'Requests'}
              title="Requests to move a class or add an extra class"
              className="relative rounded-full p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <BellIcon className="h-5 w-5" />
              {requests > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-semibold leading-none text-white">
                  {requests > 9 ? '9+' : requests}
                </span>
              )}
            </Link>
          )}
          {areas.length > 0 && (
            <>
              <Link href="/admin" aria-label="Home" title="Home" className="hidden rounded-full p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink md:block">
                <HomeIcon className="h-5 w-5" />
              </Link>
              <Menu label="Areas" panelClassName="w-80 p-3" className="hidden rounded-full p-2 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink md:block" button={<GridIcon className="h-5 w-5" />}>
                <p className="px-1 pb-2 text-xs font-medium uppercase tracking-wide text-ink-subtle">Areas</p>
                <div className="grid grid-cols-3 gap-1">
                  {areas.map((a) => {
                    const Icon = a.icon!;
                    return (
                      <Link
                        key={a.title}
                        href={a.items[0].href}
                        role="menuitem"
                        className={cn('flex flex-col items-center gap-1.5 rounded-lg px-2 py-3 text-xs transition-colors hover:bg-surface-muted', a === area ? 'text-primary-700' : 'text-ink-muted hover:text-ink')}
                      >
                        <Icon className={cn('h-6 w-6', a === area ? 'text-primary-600' : 'text-ink-subtle')} />
                        {a.title}
                      </Link>
                    );
                  })}
                </div>
              </Menu>
            </>
          )}
          <Menu
            label="Account"
            className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-2 transition-colors hover:bg-surface-muted"
            button={
              <>
                <Avatar name={name} image={image} className="h-7 w-7" />
                <span className="hidden max-w-[10rem] truncate text-sm font-medium text-ink sm:block">{name}</span>
                <ChevronDownIcon className="h-3.5 w-3.5 text-ink-subtle" />
              </>
            }
          >
            <div className="border-b border-line px-3 pb-2 pt-1.5">
              <p className="truncate text-sm font-medium text-ink">{name}</p>
              <p className="text-xs text-ink-subtle">{trial ? 'Free trial' : roleLabel[role]}</p>
            </div>
            <div className="flex flex-col pt-1">
              {profile && (
                <Link href={profile} role="menuitem" className={menuItem}>
                  Profile
                </Link>
              )}
              <button type="button" role="menuitem" onClick={toggleDark} className={menuItem}>
                {isDark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
                {isDark ? 'Light mode' : 'Dark mode'}
              </button>
              <SignOutButton className={menuItem} />
            </div>
          </Menu>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-14 hidden w-60 p-3 print:!hidden md:flex">
        <div className="flex-1 overflow-y-auto rounded-2xl bg-surface-muted p-2">
          {area && AreaIcon && (
            <p className="flex items-center gap-2 px-3 pb-2 pt-2 text-sm font-semibold text-ink">
              <AreaIcon className="h-[18px] w-[18px] text-primary-600" />
              {area.title}
            </p>
          )}
          <NavLinks sections={side} pathname={pathname} group="side" />
        </div>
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
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-surface-muted px-3 py-5 shadow-lg"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            >
              <div className="mb-4 flex items-center justify-between px-3">
                <Logo className="text-base" />
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-md p-2 text-ink-subtle transition-colors hover:bg-surface hover:text-ink"
                >
                  <XIcon className="h-5 w-5" />
                </button>
              </div>
              <NavLinks sections={sections} pathname={pathname} onNavigate={() => setMobileOpen(false)} group="drawer" />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-h-[calc(100vh-3.5rem)] flex-col md:pl-60 print:pl-0">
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
