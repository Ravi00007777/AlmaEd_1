import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptable, atIstTime, guessBatch, importRows, importTopic, mainEventBatch, movesByDay, newClassFromGoogle, newSeriesDates, repeatPattern, seriesTimes } from '../src/lib/google-import';
import type { GoogleEvent } from '../src/lib/google-calendar';

const batches = [
  { id: 'b5', name: 'Class 5' },
  { id: 'b5m', name: 'Class 5 Maths' },
  { id: 'b8', name: 'Class 8 Science' },
];
const ev = (title: string, start: string, more: Partial<GoogleEvent> = {}): GoogleEvent => ({
  id: title,
  title,
  start: new Date(start),
  end: new Date(new Date(start).getTime() + 3600e3),
  allDay: false,
  mine: true,
  ...more,
});

test('timed events become rows soonest first, each with the longest batch name in its title', () => {
  const rows = importRows(
    [
      ev('class 8 science: Light', '2026-12-03T17:30:00+05:30'),
      ev('Class 5 Maths - Fractions', '2026-12-01T17:30:00+05:30', { meet: 'https://meet.google.com/abc-defg-hij' }),
      ev('Dentist', '2026-12-02T10:00:00+05:30'),
      ev('Class 5 holiday', '2026-12-04T00:00:00+05:30', { allDay: true }),
    ],
    batches,
  );
  assert.deepEqual(
    rows.map((r) => [r.scheduledAt.toISOString(), r.batchId, r.meetLink]),
    [
      ['2026-12-01T12:00:00.000Z', 'b5m', 'https://meet.google.com/abc-defg-hij'],
      ['2026-12-02T04:30:00.000Z', null, null],
      ['2026-12-03T12:00:00.000Z', 'b8', null],
    ],
  );
});

test('only an https Meet link is kept', () => {
  assert.equal(importRows([ev('x', '2026-12-01T10:00:00Z', { meet: 'javascript:alert(1)' })], batches)[0]!.meetLink, null);
});

test('the topic is the title without the batch name and its separators', () => {
  assert.equal(importTopic('Class 5 Maths - Fractions', 'Class 5 Maths'), 'Fractions');
  assert.equal(importTopic('Fractions | class 5 maths', 'Class 5 Maths'), 'Fractions');
  assert.equal(importTopic('Class 5 Maths', 'Class 5 Maths'), null);
  assert.equal(importTopic('Weekend doubt class', 'Class 8 Science'), 'Weekend doubt class');
});

test('a new event in the admin\'s AlmaED calendar becomes a class only when it can', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const withLinks = batches.map((b) => ({ ...b, meetLink: `https://meet.google.com/${b.id}` }));
  const at = new Date('2026-12-02T12:00:00Z');
  const add = newClassFromGoogle({ title: 'Class 5 Maths: Fractions', start: at, meet: 'https://meet.google.com/new', repeating: false }, withLinks, now);
  assert.ok(add && !('why' in add));
  assert.deepEqual([add.batch.id, add.scheduledAt, add.topic, add.meetLink], ['b5m', at, 'Fractions', 'https://meet.google.com/new']);
  // The batch's own Meet link isn't copied onto the class.
  const same = newClassFromGoogle({ title: 'Class 8 Science', start: at, meet: 'https://meet.google.com/b8', repeating: false }, withLinks, now);
  assert.ok(same && !('why' in same) && same.meetLink === null && same.topic === null);

  const why = (e: Parameters<typeof newClassFromGoogle>[0]) => {
    const r = newClassFromGoogle(e, withLinks, now);
    return r && 'why' in r ? r.why : r;
  };
  assert.match(String(why({ title: 'Dentist', start: at, repeating: false })), /no batch name/);
  assert.match(String(why({ title: 'Class 5 weekly', start: at, repeating: true })), /repeating/);
  assert.match(String(why({ title: 'Class 5', start: null, repeating: false })), /all-day/);
  assert.match(String(why({ title: 'Class 5', start: new Date('2026-11-30T12:00:00Z'), repeating: false })), /past/);
  // AlmaEd's own events and untitled ones are passed over quietly.
  assert.equal(why({ title: 'AlmaED Class · Asha: Class 5 Maths', start: at, repeating: false }), null);
  assert.equal(why({ title: '✓ Ended · AlmaED Test · Asha', start: at, repeating: false }), null);
  assert.equal(why({ title: '', start: at, repeating: false }), null);
});

test('a class going into a main calendar takes the event already there for it, never another\'s', () => {
  const at = '2026-12-01T12:00:00Z';
  const cls = { id: 'c1', batchId: 'b5', scheduledAt: new Date(at) };
  const none = new Set<string>();
  // AlmaEd's own mark for this class wins.
  assert.equal(adoptable(cls, [ev('Class 5 class', at, { id: 'x' }), ev('AlmaED Class', '2026-12-02T12:00:00Z', { id: 'm', classId: 'c1' })], none, batches), 'm');
  // Else the admin's own event at that time for that batch.
  assert.equal(adoptable(cls, [ev('Class 5 - Fractions', at, { id: 'e1' })], none, batches), 'e1');
  // Not one for a longer batch name, another class's, a taken one, an all-day one, another time,
  // or one the account was only invited to.
  assert.equal(adoptable(cls, [ev('Class 5 Maths', at, { id: 'e2' })], none, batches), null);
  assert.equal(adoptable(cls, [ev('Class 5', at, { id: 'e3', classId: 'other' })], none, batches), null);
  assert.equal(adoptable(cls, [ev('Class 5', at, { id: 'e4' })], new Set(['e4']), batches), null);
  assert.equal(adoptable(cls, [ev('Class 5', at, { id: 'e5', allDay: true })], none, batches), null);
  assert.equal(adoptable(cls, [ev('Class 5', '2026-12-01T13:00:00Z', { id: 'e6' })], none, batches), null);
  assert.equal(adoptable(cls, [ev('Class 5', at, { id: 'e7', mine: false })], none, batches), null);
});

test('a batch is guessed from the names in the title when the event is titled another way', () => {
  // AlmaEd's real batch names and the titles in the admin's own calendar, 5 Dec 2026.
  const real = [
    { id: 'chem', name: 'AlmaED- Class 12th-Chemistry (CBSE NCERT +NEET)(Neellakya s/o Manjil Sir)' },
    { id: 'phy', name: 'AlmaED- Class 12th-Physics (CBSE NCERT +NEET)(Neellakya s/o Manjil Sir)' },
    { id: 'adi', name: "AlmaED-Adidev S/O pramada ma'am JEE Maths." },
    { id: 'mil', name: 'AlmaED-class 11 Maths JEE+CBSE(Milind s/o Ganapathy Sir)' },
    { id: 'vs', name: 'VishwasSir' },
  ];
  const guess = (title: string) => guessBatch(title, real)?.id ?? null;
  assert.equal(guess('Class 11 Maths-Milind s/o Ganapathy Sir'), 'mil');
  assert.equal(guess("Class 11 lecture(Mathematics) (Adidev s/o Pramada Ma'am)"), 'adi');
  // A letter off in the name still counts; the subject picks between the two batches.
  assert.equal(guess('Class 12 lecture(PHYSICS) (Neellakhya S/o Manjil Das)'), 'phy');
  assert.equal(guess('Class 12 lecture(Chemistry) (Neellakhya S/o Manjil Das)'), 'chem');
  // Another subject or class than the batch's: no guess.
  assert.equal(guess("Class 11 lecture(Physics) (Adidev s/o Pramada Ma'am)"), null);
  assert.equal(guess('Class 11 Physics (Neellakhya s/o Manjil)'), null);
  // Both batches fit equally: no guess. Nobody's name: no guess.
  assert.equal(guess('Neellakhya doubt session'), null);
  assert.equal(guess('Class 7th Science Class -Prof.Debi Prosad Sir'), null);
  assert.equal(guess('Dentist'), null);
  // Short words must match exactly.
  assert.equal(guessBatch('Ravi maths', [{ id: 'r', name: 'Ravu Maths' }]), null);
});

test('an event in a main calendar is a class by its title, else by the people on it', () => {
  const people = [
    { id: 'am', name: "AlmaED-Adidev S/O pramada ma'am JEE Maths.", emails: ['rishabh@x.com', 'adidev@x.com', 'pramada@x.com'] },
    { id: 'ap', name: "AlmaED-class 11 Physics (Adidev S/O pramada ma'am)", emails: ['rishabh@x.com', 'adidev@x.com'] },
    { id: 'mm', name: 'AlmaED-class 11 Maths JEE+CBSE(Milind s/o Ganapathy Sir)', emails: ['Rishabh@x.com', 'milind@x.com'] },
    { id: 'np', name: 'Neellakhya Class 12 Physics', emails: ['shownok@x.com', 'neel@x.com'] },
  ];
  const meet = 'https://meet.google.com/abc-defg-hij';
  const pick = (e: Parameters<typeof mainEventBatch>[0]) => {
    const r = mainEventBatch(e, people);
    return r && ('batch' in r ? r.batch.id : r.why);
  };
  // The title names a batch: that one, whoever is invited.
  assert.equal(pick({ title: 'Class 11 Maths-Milind s/o Ganapathy Sir', meet }), 'mm');
  assert.equal(pick({ title: 'Neellakhya physics', emails: ['someone@else.com'], location: 'https://us06web.zoom.us/j/123' }), 'np');
  // No batch in the title: the teacher's and student's emails decide, the subject narrowing it.
  assert.equal(pick({ title: 'Physics', emails: ['rishabh@x.com', 'adidev@x.com'] }), 'ap');
  assert.equal(pick({ title: 'JEE class', emails: ['RISHABH@x.com', 'pramada@x.com'] }), 'am');
  assert.equal(pick({ title: 'Doubt class', emails: ['shownok@x.com'] }), 'np');
  // The teacher alone, with three batches: no guess.
  assert.match(String(pick({ title: 'Class', emails: ['rishabh@x.com'], meet })), /more than one batch/);
  assert.match(String(pick({ title: 'Class 7 Science', meet })), /no batch name/);
  // The admin's own events (no video link, nobody from AlmaEd) are passed over quietly.
  assert.equal(pick({ title: 'Dinner with Milind' }), null);
  assert.equal(pick({ title: 'Dentist', emails: ['doctor@clinic.com'] }), null);
  assert.equal(pick({ title: 'AlmaED Class · Asha: Class 5 Maths', meet }), null);
  assert.equal(pick({ title: 'Call', location: 'https://evil.com/meet.google.com/x' }), null);
});

test('newSeriesDates: only new, own, timed, future dates of a series whose dates are classes', () => {
  const now = new Date('2027-12-01T00:00:00Z');
  const at = (id: string, start: string, more: Partial<GoogleEvent> = {}) => ev(id, start, { id, series: id.replace(/_\d{8}T\d{6}Z$/, ''), mine: true, ...more });
  const events = [
    at('maths_20271209T003000Z', '2027-12-09T00:30:00Z'), // new date of a known series: added
    at('maths_20271208T003000Z', '2027-12-08T00:30:00Z'), // already a class's event
    at('maths_20271130T003000Z', '2027-11-30T00:30:00Z'), // in the past
    at('maths_20271210T003000Z', '2027-12-10T00:30:00Z', { allDay: true }),
    at('maths_20271211T003000Z', '2027-12-11T00:30:00Z', { mine: false }), // only invited
    at('maths_20271212T003000Z', '2027-12-12T00:30:00Z', { classId: 'c9' }), // AlmaEd's own mark
    at('yoga_20271209T003000Z', '2027-12-09T00:30:00Z'), // a series that is no batch's
    ev('one-off', '2027-12-09T10:00:00Z', { mine: true }), // not repeating
  ];
  const got = newSeriesDates(events, new Map([['maths', 'b5m']]), new Set(['maths_20271208T003000Z']), now);
  assert.deepEqual(got.map((x) => [x.batchId, x.e.id]), [['b5m', 'maths_20271209T003000Z']]);
});

test('newSeriesDates: a date is matched by its id, even when Google names its series differently', () => {
  const now = new Date('2027-12-01T00:00:00Z');
  const e = ev('x', '2027-12-10T13:30:00Z', { id: 'llhj_20271210T133000Z', series: 'llhj_R20270101T133000', mine: true });
  assert.deepEqual(newSeriesDates([e], new Map([['llhj', 'b1']]), new Set(), now).map((x) => [x.batchId, x.series]), [['b1', 'llhj']]);
});

test('movesByDay: a series moved in Google moves its classes, same batch and day (IST), each once', () => {
  const ist = (s: string) => new Date(`${s}+05:30`);
  const take = movesByDay([
    { id: 'tue', batchId: 'b1', scheduledAt: ist('2026-12-15T21:15:00') },
    { id: 'thu', batchId: 'b1', scheduledAt: ist('2026-12-17T21:15:00') },
    { id: 'other', batchId: 'b2', scheduledAt: ist('2026-12-15T21:15:00') },
  ]);
  assert.equal(take('b1', ist('2026-12-15T20:00:00')), 'tue'); // 9:15 pm to 8 pm, same day
  assert.equal(take('b1', ist('2026-12-15T22:00:00')), undefined); // that one's taken
  assert.equal(take('b1', ist('2026-12-16T21:15:00')), undefined); // another day: a new class
  assert.equal(take('b2', ist('2026-12-15T07:00:00')), 'other');
  assert.equal(take('b1', ist('2026-12-17T23:30:00')), 'thu'); // late evening is still that day in IST
});

test('repeatPattern: how a batch repeats, from its class dates in IST', () => {
  const ist = (s: string) => new Date(`${s}+05:30`);
  assert.equal(repeatPattern([]), null);
  assert.equal(repeatPattern(['2026-12-15', '2026-12-17', '2026-12-19', '2026-12-22'].map((d) => ist(`${d}T21:15:00`))), 'every Tue, Thu and Sat at 9:15 pm');
  assert.equal(repeatPattern(Array.from({ length: 9 }, (_, i) => ist(`2026-12-${String(11 + i).padStart(2, '0')}T06:00:00`))), 'every day at 6:00 am');
  assert.equal(repeatPattern([ist('2026-12-16T19:00:00'), ist('2026-12-13T19:30:00'), ist('2026-12-16T19:30:00')]), 'every Wed at 7:00 pm; every Wed and Sun at 7:30 pm');
});

test('atIstTime and seriesTimes: a series moved from AlmaEd keeps its new time for later dates', () => {
  const ist = (s: string) => new Date(`${s}+05:30`);
  assert.equal(atIstTime(ist('2026-12-15T21:15:00'), '20:00').getTime(), ist('2026-12-15T20:00:00').getTime());
  assert.equal(atIstTime(ist('2026-12-15T23:30:00'), '06:00').getTime(), ist('2026-12-15T06:00:00').getTime()); // same IST day
  const timeOf = seriesTimes([
    { series: 's1', at: ist('2026-12-15T20:00:00') }, // Tue, moved to 8 pm
    { series: 's1', at: ist('2026-12-22T20:00:00') },
    { series: 's1', at: ist('2026-12-29T22:00:00') }, // one Tue moved on its own
    { series: 's1', at: ist('2026-12-17T21:15:00') }, // Thu stays
  ]);
  assert.equal(timeOf('s1', ist('2027-12-14T21:15:00')), '20:00'); // a later Tuesday: the usual time, not the one-off
  assert.equal(timeOf('s1', ist('2027-12-16T21:15:00')), '21:15');
  assert.equal(timeOf('s1', ist('2027-12-18T21:15:00')), undefined); // no Saturday classes yet: Google's own time
  assert.equal(timeOf('s2', ist('2027-12-14T21:15:00')), undefined);
});
