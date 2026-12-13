import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { PlusIcon, BookOpenIcon } from '@/components/ui/icons';
import { BatchesTable, findBatchesWithNextClass } from './batches-table';
import { tableView, type TableParams } from '@/lib/table-view';
import { TablePager, TableSearch } from '@/components/table-controls';

export default async function BatchesPage({ searchParams }: { searchParams: TableParams }) {
  const batches = await findBatchesWithNextClass();
  // Search, sortable columns and pages (lib/table-view.ts); soonest next class first, none last.
  const path = '/admin/batches';
  const view = tableView(batches, searchParams, {
    search: (b) => `${b.name} ${b.teacher.name}`,
    sorts: {
      name: (b) => b.name.trim().toLowerCase(),
      teacher: (b) => b.teacher.name.trim().toLowerCase(),
      students: (b) => b._count.students,
      next: (b) => b.classes[0]?.scheduledAt.getTime() ?? Number.MAX_SAFE_INTEGER,
    },
    sort: 'next',
  });

  return (
    <div>
      <PageHeader
        title="Batches"
        description="Each batch is one teacher, its students and one class link (Google Meet or Zoom)."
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
            <>
              <TableSearch path={path} params={searchParams} placeholder="Search batch or teacher" />
              <BatchesTable batches={view.rows} sorting={{ path, params: searchParams, view }} />
              <TablePager path={path} params={searchParams} view={view} />
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
