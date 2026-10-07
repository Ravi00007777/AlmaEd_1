import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { PlusIcon, BookOpenIcon } from '@/components/ui/icons';
import { BatchesTable, findBatchesWithNextClass } from './batches-table';

export default async function BatchesPage() {
  const batches = await findBatchesWithNextClass();

  return (
    <div>
      <PageHeader
        title="Batches"
        description="Each batch is one teacher, its students and one Meet link."
        action={
          <Link href="/admin/batches/new" className={buttonVariants({ size: 'sm' })}>
            <PlusIcon className="h-4 w-4" />
            Create batch
          </Link>
        }
      />
      <Card>
        <div className="p-4 sm:p-5">
          {batches.length === 0 ? (
            <EmptyState
              icon={<BookOpenIcon className="h-8 w-8" />}
              title="No batches yet"
              description="Create a batch to pair a teacher with students."
            />
          ) : (
            <BatchesTable batches={batches} />
          )}
        </div>
      </Card>
    </div>
  );
}
