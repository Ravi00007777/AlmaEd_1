import {
  BookOpenIcon,
  CalendarIcon,
  ChartIcon,
  GridIcon,
  ClockIcon,
  CreditCardIcon,
  DocumentIcon,
  GraduationCapIcon,
  HomeIcon,
  ListIcon,
  MailIcon,
  SearchIcon,
  UsersIcon,
  VideoIcon,
  WalletIcon,
  type IconComponent,
} from '@/components/ui/icons';

export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type NavItem = { href: string; label: string; icon: IconComponent };
// A group of links in the sidebar, under a small heading (none for the first). Admin's titled groups
// are areas (like the reference app's apps): inside one, the sidebar shows only its pages.
export type NavSection = { title?: string; icon?: IconComponent; items: NavItem[] };

// The dashboard sidebar by role; home pages pick their tiles from it (navItems), so a page has one
// name and icon everywhere. No 'use client': server pages import it too.
export const navByRole: Record<Role, NavSection[]> = {
  ADMIN: [
    {
      items: [
        { href: '/admin', label: 'Home', icon: HomeIcon },
        { href: '/admin/search', label: 'Search', icon: SearchIcon },
      ],
    },
    {
      title: 'Schedule',
      icon: CalendarIcon,
      items: [
        { href: '/admin/schedule', label: 'Overview', icon: GridIcon },
        { href: '/admin/calendar', label: 'Calendar', icon: CalendarIcon },
        { href: '/admin/reschedules', label: 'Reschedules', icon: ClockIcon },
        { href: '/admin/availability', label: 'Availability', icon: ClockIcon },
        { href: '/admin/demos', label: 'Demo classes', icon: VideoIcon },
      ],
    },
    {
      title: 'People',
      icon: UsersIcon,
      items: [
        { href: '/admin/people', label: 'Overview', icon: GridIcon },
        { href: '/admin/students', label: 'Students', icon: GraduationCapIcon },
        { href: '/admin/teachers', label: 'Teachers', icon: UsersIcon },
        { href: '/admin/leads', label: 'Leads', icon: UsersIcon },
        { href: '/admin/onboarding', label: 'Welcome steps', icon: ListIcon },
        { href: '/admin/agreement', label: 'Agreements', icon: DocumentIcon },
      ],
    },
    {
      title: 'Teaching',
      icon: BookOpenIcon,
      items: [
        { href: '/admin/teaching', label: 'Overview', icon: GridIcon },
        { href: '/admin/batches', label: 'Batches', icon: BookOpenIcon },
        { href: '/admin/courses', label: 'Courses', icon: BookOpenIcon },
        { href: '/admin/recordings', label: 'Recordings', icon: VideoIcon },
        { href: '/admin/class-reports', label: 'Class reports', icon: DocumentIcon },
      ],
    },
    {
      title: 'Money',
      icon: WalletIcon,
      items: [
        { href: '/admin/money', label: 'Overview', icon: GridIcon },
        { href: '/admin/payments', label: 'Payments', icon: CreditCardIcon },
        { href: '/admin/finance', label: 'Finance', icon: WalletIcon },
        { href: '/admin/credits', label: 'Class credits', icon: CreditCardIcon },
        { href: '/admin/payouts', label: 'Teacher payouts', icon: WalletIcon },
      ],
    },
    {
      title: 'Insights',
      icon: ChartIcon,
      items: [
        { href: '/admin/metrics', label: 'Metrics', icon: ChartIcon },
        { href: '/admin/analytics', label: 'Analytics', icon: ChartIcon },
        { href: '/admin/reports', label: 'Reports', icon: DocumentIcon },
        { href: '/admin/email', label: 'Email', icon: MailIcon },
        { href: '/admin/activity', label: 'Activity', icon: ListIcon },
      ],
    },
  ],
  TEACHER: [
    {
      items: [
        { href: '/teacher', label: 'My batches', icon: HomeIcon },
        { href: '/teacher/classes', label: 'Classes', icon: VideoIcon },
        { href: '/teacher/reschedule', label: 'Reschedule', icon: ListIcon },
        { href: '/teacher/quizzes', label: 'Quizzes', icon: BookOpenIcon },
        { href: '/teacher/calendar', label: 'Calendar', icon: CalendarIcon },
        { href: '/teacher/availability', label: 'Availability', icon: ClockIcon },
        { href: '/teacher/earnings', label: 'Earnings', icon: WalletIcon },
        { href: '/teacher/profile', label: 'Profile', icon: UsersIcon },
      ],
    },
  ],
  STUDENT: [
    {
      items: [
        { href: '/student', label: 'My classes', icon: HomeIcon },
        { href: '/student/history', label: 'Past classes', icon: ClockIcon },
        { href: '/student/reschedule', label: 'Reschedule', icon: ListIcon },
        { href: '/student/ai-class', label: 'AI classes', icon: VideoIcon },
        { href: '/student/quizzes', label: 'Quizzes', icon: BookOpenIcon },
        { href: '/student/courses', label: 'Courses', icon: BookOpenIcon },
        { href: '/student/payments', label: 'Fees', icon: WalletIcon },
        { href: '/student/profile', label: 'Profile', icon: UsersIcon },
      ],
    },
  ],
};

/** The nav items with these hrefs, in the order given (home page tiles). */
export function navItems(role: Role, hrefs: string[]) {
  const all = navByRole[role].flatMap((s) => s.items);
  return hrefs.flatMap((h) => all.filter((i) => i.href === h));
}
