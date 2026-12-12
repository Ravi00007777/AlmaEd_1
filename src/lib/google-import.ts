import type { GoogleEvent } from '@/lib/google-calendar';
import { formatIstTime } from '@/lib/ist';

// Google events becoming AlmaEd classes. Pure, so it's tested; the callers do the reading and writing:
// - Admin → Calendar → "Import classes from Google": events already in the admin's main calendar
//   (personalEvents), picked by hand (google-import-card.tsx, importGoogleClasses).
// - A new event the admin adds in their "AlmaED classes" calendar becomes a class by itself
//   (newClassFromGoogle, run by pullGoogleChanges in google-pull.ts).
// - So does a new or changed event in their main calendar, when it is a class's (mainEventBatch):
//   that calendar has the admin's own events too.
// - A class going into an admin's main calendar takes the event already there for it (adoptable).

/**
 * The batch an event is for: the longest batch name its title contains, any case. Else, since
 * people title events their own way ("Class 11 Maths-Milind s/o Ganapathy Sir" for the batch
 * "AlmaED-class 11 Maths JEE+CBSE(Milind s/o Ganapathy Sir)"), the one batch sharing the most name
 * words with it (a letter off still counts: "Neellakhya" is "Neellakya"), never one for another
 * subject or class (grade). A tie is no guess.
 */
export function guessBatch<B extends { name: string }>(title: string, batches: B[]): B | null {
  const lower = title.toLowerCase();
  const named = batches.filter((b) => b.name.trim());
  const whole = [...named].sort((a, b) => b.name.length - a.name.length).find((b) => lower.includes(b.name.trim().toLowerCase()));
  if (whole) return whole;

  const t = parts(title);
  let best: B | null = null;
  let bestScore = 0;
  let tie = false;
  for (const b of named) {
    const p = parts(b.name);
    if (clash(p.subjects, t.subjects) || clash(p.grades, t.grades)) continue;
    const score = p.names.filter((w) => t.names.some((x) => nearly(w, x))).length;
    if (score > bestScore) [best, bestScore, tie] = [b, score, false];
    else if (score && score === bestScore) tie = true;
  }
  return tie ? null : best;
}

// Words that don't tell batches apart.
const FILLER = new Set('almaed class classes lecture lectures batch online sir maam mam madam prof the and with for jee cbse icse ncert neet'.split(' '));
const SUBJECT: Record<string, string> = { math: 'maths', maths: 'maths', mathematics: 'maths', physics: 'physics', chemistry: 'chemistry', biology: 'biology', science: 'science', english: 'english' };

// A title's or batch name's name words, subjects and grades ("12th" → 12).
function parts(text: string) {
  const words = text.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const grades = words.map((w) => /^(\d{1,2})(st|nd|rd|th)?$/.exec(w)?.[1]).filter((g): g is string => !!g);
  const subjects = words.map((w) => SUBJECT[w]).filter((s): s is string => !!s);
  const names = words.filter((w) => w.length >= 3 && /^[a-z]+$/.test(w) && !FILLER.has(w) && !SUBJECT[w]);
  return { names, subjects, grades };
}
const clash = (a: string[], b: string[]) => a.length > 0 && b.length > 0 && !a.some((x) => b.includes(x));

// The same word, or one letter added, dropped or changed (5+ letters only, so short words must match).
function nearly(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/**
 * The batch an event in an admin's main calendar is for, so it becomes a class by itself. That
 * calendar has the admin's own events too, so only an event with a video link, or someone from
 * AlmaEd on it, is taken for a class (else null: passed over quietly). Its title decides when it
 * names a batch (guessBatch). Else the people on it decide: its guests and whoever made it, by
 * email, against each batch's teacher and students ("Physics" with Rishabh and Adidev invited is
 * Adidev's Physics batch with Rishabh). The one batch of theirs that fits the title's subject and
 * class, or the one with the most of them on it; a tie is no batch.
 */
export function mainEventBatch<B extends { name: string; emails: string[] }>(
  e: { title: string; emails?: string[]; meet?: string; location?: string; description?: string },
  batches: B[],
): { batch: B } | { why: string } | null {
  const people = new Set((e.emails ?? []).map((x) => x.toLowerCase()));
  const theirs = batches.map((b) => ({ b, n: new Set(b.emails.map((x) => x.toLowerCase()).filter((x) => people.has(x))).size })).filter((x) => x.n);
  if (!e.title || OURS.test(e.title) || (!theirs.length && !VIDEO.test(`${e.meet ?? ''} ${e.location ?? ''} ${e.description ?? ''}`))) return null;
  const byTitle = guessBatch(e.title, batches);
  if (byTitle) return { batch: byTitle };
  const t = parts(e.title);
  const fit = theirs.filter(({ b }) => !clash(parts(b.name).subjects, t.subjects) && !clash(parts(b.name).grades, t.grades));
  const top = fit.filter((x) => x.n === Math.max(...fit.map((y) => y.n)));
  if (top.length === 1) return { batch: top[0]!.b };
  return { why: fit.length ? 'its title and guests fit more than one batch' : 'no batch name in its title, and no teacher or student of a batch among its guests' };
}
const VIDEO = /https:\/\/(meet\.google\.com|([\w-]+\.)*zoom\.us|teams\.microsoft\.com|teams\.live\.com)\//i;

export type ImportRow = { eventId: string; scheduledAt: Date; title: string; batchId: string | null; meetLink: string | null };

/** Events that can be classes (a set start time: all-day ones are left out), soonest first, each with its guessed batch. */
export function importRows(events: GoogleEvent[], batches: { id: string; name: string }[]): ImportRow[] {
  return events
    .filter((e) => !e.allDay)
    .map((e) => {
      const title = e.title.trim();
      return {
        eventId: e.id,
        scheduledAt: e.start,
        title,
        batchId: guessBatch(title, batches)?.id ?? null,
        meetLink: e.meet?.startsWith('https://') ? e.meet : null,
      };
    })
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

/** The class topic: the event title without the batch's name ("Class 5 Maths - Fractions" → "Fractions"). */
export function importTopic(title: string, batchName: string): string | null {
  const name = batchName.trim();
  const at = title.toLowerCase().indexOf(name.toLowerCase());
  const rest = at < 0 ? title : title.slice(0, at) + title.slice(at + name.length);
  return rest.replace(/^[\s\-–—:|·,]+|[\s\-–—:|·,]+$/g, '').replace(/\s{2,}/g, ' ').slice(0, 200) || null;
}

// Titles AlmaEd itself gives class events (eventFor in google-calendar.ts), so its own events are
// never taken for new ones, even if one comes back before AlmaEd has noted its id.
const OURS = /^(✓ Ended · )?AlmaED (Class|Test)\b/;

/**
 * A new event in the admin's "AlmaED classes" calendar: the class to add for it, or why not (shown
 * in Activity), or null to pass over it quietly (AlmaEd's own event, or one with no title yet).
 */
export function newClassFromGoogle<B extends { id: string; name: string; meetLink: string }>(
  e: { title: string; start: Date | null; meet?: string; repeating: boolean },
  batches: B[],
  now = new Date(),
): { batch: B; scheduledAt: Date; topic: string | null; meetLink: string | null } | { why: string } | null {
  if (!e.title || OURS.test(e.title)) return null;
  if (e.repeating) return { why: 'repeating events aren’t added; add a weekly class on the batch page' };
  if (!e.start) return { why: 'it has no start time (all-day)' };
  if (e.start <= now) return { why: 'it is in the past' };
  const batch = guessBatch(e.title, batches);
  if (!batch) return { why: 'its title has no batch name' };
  const meet = e.meet?.startsWith('https://') && e.meet !== batch.meetLink ? e.meet : null;
  return { batch, scheduledAt: e.start, topic: importTopic(e.title, batch.name), meetLink: meet };
}

/**
 * The event already in an admin's main calendar that is this class's, so the class takes it instead
 * of a copy being made: one AlmaEd marked with this class, else a timed one at the same time whose
 * title is for this batch (guessBatch over every batch, so "Maths 2" isn't taken for "Maths"),
 * never a whole weekly series (the list has each date as its own event). taken: events already some class's.
 */
export function adoptable(
  cls: { id: string; batchId: string; scheduledAt: Date },
  events: { id: string; start: Date; allDay: boolean; title: string; classId?: string; mine: boolean }[],
  taken: Set<string>,
  batches: { id: string; name: string }[],
): string | null {
  // Only the account's own events: one it was invited to can't be moved or deleted from it.
  const free = events.filter((e) => e.mine && !taken.has(e.id));
  const at = cls.scheduledAt.getTime();
  return (
    free.find((e) => e.classId === cls.id) ??
    free.find((e) => !e.classId && !e.allDay && e.start.getTime() === at && guessBatch(e.title, batches)?.id === cls.batchId)
  )?.id ?? null;
}

/**
 * The daily roll-forward (rollForward in google-pull.ts): dates of an admin's repeating events whose
 * earlier dates are classes, now inside the import window and kept by no class yet. Each comes with
 * the batch its series' classes are in. Only the account's own, timed, future dates.
 */
export function newSeriesDates(events: GoogleEvent[], seriesBatch: Map<string, string>, linked: Set<string>, now: Date) {
  return events.flatMap((e) => {
    // The series as the classes' links name it (the date's id less its "_" + start), else Google's.
    const series = seriesKey(e);
    const batchId = series ? seriesBatch.get(series) : undefined;
    return batchId && e.mine && !e.allDay && !e.classId && !linked.has(e.id) && e.start > now ? [{ batchId, series: series!, e }] : [];
  });
}

const DATE_ID = /_\d{8}(T\d{6}Z)?$/;
/** The repeating event a date belongs to: its id less "_" + its start, as the classes' links are keyed. */
export const seriesKey = (e: { id: string; series?: string }) => (DATE_ID.test(e.id) ? e.id.replace(DATE_ID, '') : e.series);

// How far back Admin → Calendar → Import can look, for classes that were only in Google then.
export const PAST_DAYS = 30;

const istDay = (d: Date) => new Date(d.getTime() + 330 * 60e3).toISOString().slice(0, 10);

/**
 * A repeating event whose time changed in Google (all events, or this and following): its dates get
 * new ids, so the classes on them look gone and the new dates look new. Each new date takes the gone
 * class of the same batch on the same day (IST), so that class moves and keeps its topic, notes and
 * attendance, instead of one being cancelled and another added. The returned function hands out each
 * gone class once.
 */
export function movesByDay(gone: { id: string; batchId: string; scheduledAt: Date }[]) {
  const left = new Map<string, string[]>();
  for (const c of gone) {
    const k = `${c.batchId}|${istDay(c.scheduledAt)}`;
    left.set(k, [...(left.get(k) ?? []), c.id]);
  }
  return (batchId: string, at: Date) => left.get(`${batchId}|${istDay(at)}`)?.shift();
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/**
 * How a batch's classes repeat, from their dates (IST): "every Tue, Thu and Sat at 9:15 pm", "every
 * day at 6:00 am"; several times earliest first, joined with "; ", days Monday first. Null without dates.
 */
export function repeatPattern(dates: Date[]) {
  const byTime = new Map<string, Set<number>>();
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60e3);
  const minute = (d: Date) => ist(d).getUTCHours() * 60 + ist(d).getUTCMinutes();
  for (const d of [...dates].sort((a, b) => minute(a) - minute(b))) {
    const time = formatIstTime(d);
    byTime.set(time, (byTime.get(time) ?? new Set()).add(ist(d).getUTCDay()));
  }
  if (!byTime.size) return null;
  return [...byTime]
    .map(([time, days]) => `every ${days.size === 7 ? 'day' : list([1, 2, 3, 4, 5, 6, 0].filter((d) => days.has(d)).map((d) => DAYS[d]!))} at ${time}`)
    .join('; ');
}

/** `at`'s date (IST) at the IST time `hhmm` ("20:00"). */
export function atIstTime(at: Date, hhmm: string) {
  return new Date(`${istDay(at)}T${hhmm}:00+05:30`);
}

/**
 * The IST time ("HH:MM") a repeating event's classes are mostly at, per weekday. When admin moved
 * every date from AlmaEd (changeSeriesTime), Google's own time for the series is still the old one,
 * so its dates coming in later (rollForward) are put at this time instead.
 */
export function seriesTimes(classes: { series: string; at: Date }[]) {
  const count = new Map<string, Map<string, number>>();
  for (const c of classes) {
    const ist = new Date(c.at.getTime() + 330 * 60e3);
    const k = `${c.series}|${ist.getUTCDay()}`;
    const times = count.get(k) ?? new Map<string, number>();
    const time = ist.toISOString().slice(11, 16);
    times.set(time, (times.get(time) ?? 0) + 1);
    count.set(k, times);
  }
  const most = new Map<string, string>();
  for (const [k, times] of count) most.set(k, [...times].sort((a, b) => b[1] - a[1])[0]![0]);
  return (series: string, at: Date) => most.get(`${series}|${new Date(at.getTime() + 330 * 60e3).getUTCDay()}`);
}
