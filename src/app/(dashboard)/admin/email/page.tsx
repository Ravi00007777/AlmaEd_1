import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmailForm } from './email-form';
import { liveBatch } from '@/lib/workspace';

// Admin → Email: one message to a batch's families, every family or every teacher, by email only
// (WhatsApp stays with the relay). Each person gets their own copy, so nobody sees other addresses.
export default async function EmailPage() {
  const batches = await prisma.batch.findMany({
    where: liveBatch(),
    orderBy: { name: 'asc' },
    select: { id: true, name: true, _count: { select: { students: true } } },
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Email"
        description="Write once, send to a batch's families, every family or every teacher. Each person gets their own copy, from the AlmaED email. Free-trial accounts are left out."
      />
      <Card>
        <CardContent className="pt-5">
          <EmailForm batches={batches.map((b) => ({ id: b.id, name: b.name, students: b._count.students }))} />
        </CardContent>
      </Card>
    </div>
  );
}
