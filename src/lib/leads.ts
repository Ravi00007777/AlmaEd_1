import { prisma } from '@/lib/prisma';

// Leads: people who asked for a demo on /book or took the free AI-class trial at /register, with
// what admin did about them. A trial account in a batch has joined.
export const LEAD_STATUSES = { NEW: 'New', CONTACTED: 'Contacted', JOINED: 'Joined', NOT_INTERESTED: 'Not interested' } as const;
export type LeadStatus = keyof typeof LEAD_STATUSES;

export type Lead = {
  id: string;
  source: 'Demo request' | 'Free trial';
  name: string;
  phone: string | null;
  email: string | null;
  detail: string | null; // grade, note, asked-for slot
  createdAt: Date;
  status: LeadStatus;
  followUpOn: string | null;
  note: string | null;
};

export async function getLeads(): Promise<Lead[]> {
  const since = new Date(Date.now() - 180 * 86400e3);
  const [demos, trials, saved] = await Promise.all([
    prisma.demoRequest.findMany({ where: { createdAt: { gte: since } } }),
    prisma.user.findMany({
      where: { role: 'STUDENT', trialEndsAt: { not: null }, createdAt: { gte: since } },
      select: { id: true, name: true, email: true, phone: true, createdAt: true, _count: { select: { batchMemberships: true } } },
    }),
    prisma.leadFollowUp.findMany(),
  ]);
  const byId = new Map(saved.map((s) => [s.id, s]));
  const withSaved = (l: Omit<Lead, 'status' | 'followUpOn' | 'note'>, joined = false): Lead => {
    const s = byId.get(l.id);
    return { ...l, status: joined ? 'JOINED' : ((s?.status as LeadStatus) ?? 'NEW'), followUpOn: s?.followUpOn ?? null, note: s?.note ?? null };
  };
  return [
    ...demos.map((d) =>
      withSaved({
        id: `demo:${d.id}`,
        source: 'Demo request',
        name: d.studentName,
        phone: d.phone,
        email: d.email,
        detail: [d.grade, d.note].filter(Boolean).join(' · ') || null,
        createdAt: d.createdAt,
      }),
    ),
    ...trials.map((u) =>
      withSaved({ id: `trial:${u.id}`, source: 'Free trial', name: u.name, phone: u.phone, email: u.email, detail: null, createdAt: u.createdAt }, u._count.batchMemberships > 0),
    ),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
