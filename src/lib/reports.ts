import { classEnded, CLASS_MINUTES } from '@/lib/class-status';

// Admin → Reports: per-teacher and per-student numbers for a date range, from classes,
// attendance and ratings.

type RClass = {
  status: string;
  scheduledAt: Date;
  takenById: string | null;
  batch: { teacherId: string };
  attendance: { studentId: string; present: boolean }[];
  feedback: { studentId: string; stars: number }[];
  note: unknown | null; // class notes written
  location: unknown | null; // in person: never recorded
  recording: { status: string } | null;
  health: number | null; // AI class health score (class reports)
  onTime: boolean | null; // the teacher joined the Meet on time (class reports, Meet notes extension); null if not known
};

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : null);

export function teacherRows(classes: RClass[], now = new Date()) {
  const rows = new Map<string, { classes: number; stars: number[]; present: number; marked: number; notes: number; online: number; recorded: number; health: number[]; joined: number; onTime: number }>();
  for (const c of classes) {
    if (!classEnded(c, now)) continue;
    const id = c.takenById ?? c.batch.teacherId;
    const r = rows.get(id) ?? { classes: 0, stars: [], present: 0, marked: 0, notes: 0, online: 0, recorded: 0, health: [], joined: 0, onTime: 0 };
    r.classes++;
    if (c.note) r.notes++;
    if (!c.location) r.online++;
    if (!c.location && c.recording?.status === 'RECORDED') r.recorded++;
    if (c.health != null) r.health.push(c.health);
    if (c.onTime != null) r.joined++;
    if (c.onTime) r.onTime++;
    r.stars.push(...c.feedback.map((f) => f.stars));
    r.present += c.attendance.filter((a) => a.present).length;
    r.marked += c.attendance.length;
    rows.set(id, r);
  }
  return new Map(
    [...rows].map(([id, r]) => [
      id,
      {
        classes: r.classes,
        hours: (r.classes * CLASS_MINUTES) / 60,
        rating: avg(r.stars),
        ratings: r.stars.length,
        attendance: pct(r.present, r.marked),
        notes: pct(r.notes, r.classes),
        recorded: pct(r.recorded, r.online),
        health: r.health.length ? Math.round(avg(r.health)!) : null,
        onTime: pct(r.onTime, r.joined),
      },
    ]),
  );
}

export function studentRows(classes: RClass[]) {
  const rows = new Map<string, { present: number; marked: number; stars: number[] }>();
  const row = (id: string) => rows.get(id) ?? rows.set(id, { present: 0, marked: 0, stars: [] }).get(id)!;
  for (const c of classes) {
    for (const a of c.attendance) {
      const r = row(a.studentId);
      r.marked++;
      if (a.present) r.present++;
    }
    for (const f of c.feedback) row(f.studentId).stars.push(f.stars);
  }
  return new Map([...rows].map(([id, r]) => [id, { attended: r.present, marked: r.marked, attendance: pct(r.present, r.marked), rated: r.stars.length, rating: avg(r.stars) }]));
}

// RFC 4180: quote every field, double inner quotes.
export const toCsv = (rows: (string | number | null)[][]) => rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
