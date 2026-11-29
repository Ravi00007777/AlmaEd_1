import Link from 'next/link';
import { TableHead } from '@/components/ui/table';
import { buttonVariants } from '@/components/ui/button';
import { SearchIcon } from '@/components/ui/icons';
import { withParams, PAGE_SIZE, type TableParams, type TableView } from '@/lib/table-view';

// The controls around an admin list (lib/table-view.ts): search and filters above it, sortable
// column heads, and the page links below. Plain links and a GET form: no JavaScript needed.

/** Search box and filters (each a select); keeps the sort and `keep` (e.g. a tab), goes back to page 1. */
export function TableSearch({ path, params, placeholder, filters = [], keep = [] }: { path: string; params: TableParams; placeholder: string; filters?: { name: string; label: string; options: [string, string][] }[]; keep?: string[] }) {
  const active = !!params.q || filters.some((f) => params[f.name]);
  return (
    <form action={path} className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      {params.sort && <input type="hidden" name="sort" value={params.sort} />}
      {params.dir && <input type="hidden" name="dir" value={params.dir} />}
      {keep.map((k) => params[k] && <input key={k} type="hidden" name={k} value={params[k]} />)}
      <div className="relative min-w-0 flex-1 sm:max-w-xs">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
        <input
          name="q"
          type="search"
          defaultValue={params.q ?? ''}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:outline-none"
        />
      </div>
      {filters.map((f) => (
        <select key={f.name} name={f.name} defaultValue={params[f.name] ?? ''} aria-label={f.label} className="h-9 rounded-lg border border-line bg-surface px-2 text-ink">
          <option value="">{f.label}: all</option>
          {f.options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      ))}
      <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        Apply
      </button>
      {active && (
        <Link href={withParams(path, Object.fromEntries(['sort', 'dir', ...keep].map((k) => [k, params[k]])), {})} className="text-ink-subtle hover:text-ink">
          Clear
        </Link>
      )}
    </form>
  );
}

/** A column head that sorts by `col`; a second click turns the order round. */
export function SortHead({ label, col, path, params, view, className }: { label: string; col: string; path: string; params: TableParams; view: TableView; className?: string }) {
  const on = view.sort === col;
  const next = on && view.dir === 'asc' ? 'desc' : 'asc';
  return (
    <TableHead className={className} aria-sort={on ? (view.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <Link href={withParams(path, params, { sort: col, dir: next, page: undefined })} className="inline-flex items-center gap-1 hover:text-primary-700">
        {label}
        <span className={on ? 'text-primary-600' : 'text-ink-subtle/50'} aria-hidden>
          {on && view.dir === 'desc' ? '▼' : '▲'}
        </span>
      </Link>
    </TableHead>
  );
}

/** "Showing 26-50 of 80" and the page links. */
export function TablePager({ path, params, view }: { path: string; params: TableParams; view: TableView }) {
  if (!view.total) return null;
  const from = (view.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(view.total, view.page * PAGE_SIZE);
  const link = (page: number, label: string, disabled: boolean) =>
    disabled ? (
      <span className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'pointer-events-none opacity-40' })}>{label}</span>
    ) : (
      <Link href={withParams(path, params, { page: page === 1 ? undefined : String(page) })} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        {label}
      </Link>
    );
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-subtle">
      <span className="tabular-nums">
        Showing {from}–{to} of {view.total}
      </span>
      {view.pages > 1 && (
        <span className="flex items-center gap-1 tabular-nums">
          {link(view.page - 1, '‹ Previous', view.page === 1)}
          <span className="px-2">
            {view.page} / {view.pages}
          </span>
          {link(view.page + 1, 'Next ›', view.page === view.pages)}
        </span>
      )}
    </div>
  );
}
