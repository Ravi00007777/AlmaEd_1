// Admin lists like the reference app's: a search box and filters, a click on a column to sort it,
// and 25 rows a page. All of it is in the address (?q=&sort=&dir=&page=), so a view can be
// bookmarked and the browser's Back works. Sorting and paging happen here, on the server.
export const PAGE_SIZE = 25;
export type TableParams = Record<string, string | undefined>;

export function tableView<T>(
  rows: T[],
  p: TableParams,
  opts: { search: (r: T) => string; sorts: Record<string, (r: T) => string | number>; sort: string; dir?: 'asc' | 'desc' },
) {
  const q = (p.q ?? '').trim().toLowerCase();
  const sort = p.sort && p.sort in opts.sorts ? p.sort : opts.sort;
  const dir: 'asc' | 'desc' = p.dir === 'asc' || p.dir === 'desc' ? p.dir : (opts.dir ?? 'asc');
  const key = opts.sorts[sort];
  const found = q ? rows.filter((r) => opts.search(r).toLowerCase().includes(q)) : rows;
  const sorted = [...found].sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return dir === 'asc' ? c : -c;
  });
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(p.page)) || 1));
  return { rows: sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: sorted.length, page, pages, sort, dir };
}
export type TableView = Omit<ReturnType<typeof tableView>, 'rows'>;

/** This list's address with some parameters changed (undefined or '' removes one). */
export function withParams(path: string, p: TableParams, changes: TableParams) {
  const all = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...p, ...changes })) if (v) all.set(k, v);
  const s = all.toString();
  return s ? `${path}?${s}` : path;
}
