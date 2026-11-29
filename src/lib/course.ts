// The YouTube video id in a watch, youtu.be, shorts, live or embed link (or a bare id), else null.
export function youtubeId(input: string) {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(s);
  return m ? m[1] : null;
}

// Like Wise's drip content: admin can have a course's lessons open in order, each once the one before
// is marked done, and with `days` only that many days after it. Per course, in app_settings
// `course.drip:<courseId>` (the days); absent: every lesson is open at once.
export const dripKey = (courseId: string) => `course.drip:${courseId}`;
export const DRIP_DAYS = [0, 1, 2, 3, 7];
/** For each lesson in order: null if open, 'after' until the one before is done, else the date it opens. */
export function lessonLocks(lessons: { doneAt: Date | null }[], days: number | null, now = new Date()): (null | 'after' | Date)[] {
  return lessons.map((_, i) => {
    if (days == null || i === 0) return null;
    const prev = lessons[i - 1].doneAt;
    if (!prev) return 'after';
    const opens = new Date(prev.getTime() + days * 864e5);
    return opens > now ? opens : null;
  });
}
