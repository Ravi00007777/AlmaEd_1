'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { addStudent } from '@/lib/add-student';
import { parseCsv } from '@/lib/csv';

export type ImportResult = { error?: string; added?: number; skipped?: { row: number; reason: string }[] } | undefined;

const COLUMNS = ['name', 'email', 'phone', 'parentphone', 'watag'];
const MAX_ROWS = 300;

/** Admin: a CSV of students (name, email, phone, parent phone, tag) -> accounts, row by row. */
export async function importStudents(_: ImportResult, formData: FormData): Promise<ImportResult> {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return { error: 'Not authorized.' };
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a CSV file.' };
  if (file.size > 500_000) return { error: 'That file is too big (500 KB at most).' };

  const rows = parseCsv(await file.text());
  // A header row (any order of the known column names) or else name, email, phone, parent phone, tag.
  const ALIAS: Record<string, string> = { tag: 'watag', whatsapptag: 'watag', parentsphone: 'parentphone', parentwhatsapp: 'parentphone', whatsapp: 'phone' };
  const head = rows[0]?.map((h) => h.toLowerCase().replace(/[^a-z]/g, '')).map((h) => ALIAS[h] ?? h) ?? [];
  const hasHeader = head.includes('email');
  const at = (k: string) => (hasHeader ? head.indexOf(k) : COLUMNS.indexOf(k));
  const data = hasHeader ? rows.slice(1) : rows;
  if (data.length === 0) return { error: 'No rows found.' };
  if (data.length > MAX_ROWS) return { error: `At most ${MAX_ROWS} students at a time.` };

  let added = 0;
  const skipped: { row: number; reason: string }[] = [];
  for (const [i, r] of data.entries()) {
    const get = (k: string) => (at(k) >= 0 ? r[at(k)] || undefined : undefined);
    const reason = await addStudent({ name: get('name') ?? '', email: get('email') ?? '', phone: get('phone'), parentPhone: get('parentphone'), waTag: get('watag') }, session.user.id);
    if (reason) skipped.push({ row: i + (hasHeader ? 2 : 1), reason });
    else added++;
  }
  revalidatePath('/admin/students');
  return { added, skipped };
}
