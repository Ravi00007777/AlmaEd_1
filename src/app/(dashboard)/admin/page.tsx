import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { UsersIcon, GraduationCapIcon, BookOpenIcon, CreditCardIcon } from '@/components/ui/icons';

export default async function AdminHomePage() {
  const [allTeacherIds, allStudentIds, batchCount, pendingPayments] = await Promise.all([
    prisma.user.findMany({ where: { role: 'TEACHER' }, select: { id: true } }),
    prisma.user.findMany({ where: { role: 'STUDENT' }, select: { id: true } }),
    prisma.batch.count({ where: { archivedAt: null } }),
    prisma.payment.count({ where: { status: 'PENDING' } }),
  ]);

  const inactiveIds = await getInactiveUserIds([...allTeacherIds, ...allStudentIds].map((u) => u.id));
  const teacherCount = allTeacherIds.filter((t) => !inactiveIds.has(t.id)).length;
  const studentCount = allStudentIds.filter((s) => !inactiveIds.has(s.id)).length;

  const cards = [
    { label: 'Teachers', value: teacherCount, href: '/admin/teachers', icon: UsersIcon, tint: 'bg-primary-50 text-primary-600' },
    { label: 'Students', value: studentCount, href: '/admin/students', icon: GraduationCapIcon, tint: 'bg-accent-soft text-accent' },
    { label: 'Batches', value: batchCount, href: '/admin/batches', icon: BookOpenIcon, tint: 'bg-warning-soft text-warning' },
    { label: 'Pending payments', value: pendingPayments, href: '/admin/payments', icon: CreditCardIcon, tint: 'bg-danger-soft text-danger' },
  ];

  return (
    <div>
      <PageHeader title="Admin overview" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="rounded-lg">
            <Card className="p-5 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg ${card.tint}`}>
                <card.icon className="h-5 w-5" />
              </div>
              <p className="text-3xl font-bold tracking-tight text-ink">{card.value}</p>
              <p className="text-sm font-medium text-ink-subtle">{card.label}</p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
