import { auth } from '@/lib/auth';
import { getLeads, LEAD_STATUSES } from '@/lib/leads';
import { toCsv } from '@/lib/reports';
import { istYmd } from '@/lib/ist';

// Admin → Leads → Download CSV.
export async function GET() {
  if ((await auth())?.user.role !== 'ADMIN') return new Response('Not authorized', { status: 403 });
  const leads = await getLeads();
  const rows = [
    ['Name', 'Phone', 'Email', 'From', 'Details', 'Date', 'Status', 'Follow up on', 'Note'],
    ...leads.map((l) => [l.name, l.phone, l.email, l.source, l.detail, istYmd(l.createdAt), LEAD_STATUSES[l.status], l.followUpOn, l.note]),
  ];
  return new Response(toCsv(rows), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="leads_${istYmd(new Date())}.csv"` },
  });
}
