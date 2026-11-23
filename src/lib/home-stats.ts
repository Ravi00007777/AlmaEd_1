// The home page's stats strip (src/app/page.tsx), from real counts (home-stats-data.ts). A number
// too small to impress is left out rather than shown, and nothing is ever made up. Tested in
// test/home-stats.test.ts.

export type HomeStat = { value: number; decimals?: number; suffix?: string; label: string };

export type HomeCounts = { students: number; classes: number; ratings: number; avgStars: number | null };

export function pickStats(c: HomeCounts): HomeStat[] {
  const stats: HomeStat[] = [];
  if (c.students >= 10) stats.push({ value: c.students, label: 'Students taught' });
  if (c.classes >= 50) stats.push({ value: c.classes, label: 'Live classes held' });
  if (c.ratings >= 10 && c.avgStars !== null && c.avgStars >= 4) {
    // Rounded down, so 4.78 shows 4.7, never 4.8.
    stats.push({ value: Math.floor(c.avgStars * 10) / 10, decimals: 1, suffix: '★', label: `Average class rating, from ${c.ratings} student ratings` });
  }
  return stats;
}
