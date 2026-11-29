import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { pickStats, type HomeStat } from '@/lib/home-stats';

// Counted at most once a day. A failed count is not cached: that request just shows no strip.
const load = unstable_cache(
  async () => {
    // A class counts as held an hour after it starts (src/lib/class-status.ts).
    const ended = new Date(Date.now() - 60 * 60 * 1000);
    const [students, classes, rating] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT', batchMemberships: { some: {} } } }),
      prisma.class.count({ where: { scheduledAt: { lt: ended }, status: { in: ['SCHEDULED', 'COMPLETED'] } } }),
      prisma.classFeedback.aggregate({ _avg: { stars: true }, _count: { _all: true } }),
    ]);
    return pickStats({ students, classes, ratings: rating._count._all, avgStars: rating._avg.stars });
  },
  ['home-stats'],
  { revalidate: 86400 },
);

export async function homeStats(): Promise<HomeStat[]> {
  try {
    return await load();
  } catch {
    return [];
  }
}
