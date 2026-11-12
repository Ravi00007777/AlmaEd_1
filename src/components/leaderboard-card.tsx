import { prisma } from '@/lib/prisma';
import { progressFor } from '@/lib/leaderboard-data';
import { level, points, POINTS, rank } from '@/lib/leaderboard';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const TOP = 5;

// The student's points and level, and each of their batches ranked (first names only; the top 5,
// plus them if lower).
export async function LeaderboardCard({ studentId, batchIds }: { studentId: string; batchIds: string[] }) {
  const members = await prisma.batchStudent.findMany({
    where: { batchId: { in: batchIds }, student: { isActive: true } },
    select: { batchId: true, batch: { select: { name: true } }, student: { select: { id: true, name: true } } },
  });
  const progress = await progressFor([...new Set([studentId, ...members.map((m) => m.student.id)])]);
  const pts = (id: string) => points(progress.get(id)!);
  const mine = pts(studentId);
  const lvl = level(mine);
  const toNext = lvl.next ? Math.round(((mine - lvl.from) / (lvl.next.from - lvl.from)) * 100) : 100;

  return (
    <Card className="mt-4">
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-ink">
            Leaderboard <span className="font-normal text-ink-subtle">· {mine} points · {lvl.name}</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-valuenow={toNext} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to the next level">
            <div className="h-full rounded-full bg-primary-600" style={{ width: `${toNext}%` }} />
          </div>
          <p className="text-xs text-ink-subtle">
            {lvl.next ? `${lvl.next.from - mine} points to ${lvl.next.name}. ` : 'Top level reached. '}
            Attend a class +{POINTS.classesAttended}, submit homework +{POINTS.homeworkSubmitted}, take a quiz +{POINTS.quizzesTaken}, rate a class +{POINTS.classesRated}, solve a game round +{POINTS.puzzlesSolved}, ask a doubt +{POINTS.doubtsAsked}, post in a discussion +{POINTS.postsWritten}.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {batchIds.map((batchId) => {
            const inBatch = members.filter((m) => m.batchId === batchId);
            if (inBatch.length < 2) return null; // a 1:1 batch has nobody to compare with
            const ranked = rank(inBatch.map((m) => ({ id: m.student.id, name: firstName(m.student.name), points: pts(m.student.id) })));
            const shown = ranked.filter((r, i) => i < TOP || r.id === studentId);
            return (
              <div key={batchId}>
                <p className="mb-1 text-xs font-medium uppercase tracking-[0.06em] text-ink-subtle">{inBatch[0].batch.name}</p>
                <ol className="flex flex-col text-sm">
                  {shown.map((r) => (
                    <li key={r.id} className={cn('flex items-center gap-3 rounded px-2 py-1', r.id === studentId && 'bg-primary-50 font-medium')}>
                      <span className="w-5 tabular-nums text-ink-subtle">{r.rank}</span>
                      <span className="flex-1 text-ink">{r.id === studentId ? 'You' : r.name}</span>
                      <span className="tabular-nums text-ink-muted">{r.points}</span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
