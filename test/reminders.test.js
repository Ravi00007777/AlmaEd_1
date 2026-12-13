// Teacher WhatsApp class reminders, offline: database and gowa are stubbed.
Object.assign(process.env, {
  DATABASE_URL: 'postgresql://unused:unused@localhost:5432/unused',
  GOWA_BASE_URL: 'http://gowa.test', GOWA_BASIC_AUTH: 'u:p',
  TEACHER_DEVICE_ID: 'teacher', STUDENT_DEVICE_ID: 'student', WEBHOOK_SECRET: 's3cret',
  ADMIN_WA_JID: '910000000000@s.whatsapp.net', ADMIN_TOKEN: 't',
});

const test = require('node:test');
const assert = require('node:assert/strict');
const people = require('../src/people');
const gowa = require('../src/gowa');

// A class 25 minutes away: inside the 30-minute window.
const classes = [{ id: 'c1', scheduledAt: new Date(Date.now() + 25 * 60000), students: 'Akash Verma',
  meetLink: 'https://meet.google.com/abc-defg-hij', topic: 'Quadratic equations', teacher: 'Vishwas Rao', phone: '99342 37343' }];
const claimed = new Set(); // class_alerts_sent: "classId|kind"
people.pool = {
  query: async (sql, args = []) => {
    if (sql.includes('FROM "Class" c')) {
      // The window's minutes and kind, read back from the SQL.
      const [from, to] = [...sql.matchAll(/interval '(-?\d+) minutes'/g)].map((m) => Number(m[1]));
      const kind = sql.match(/a\.kind = '([^']+)'/)[1];
      const mins = (c) => (c.scheduledAt.getTime() - Date.now()) / 60000;
      return { rows: classes.filter((c) => mins(c) > from && mins(c) <= to && !claimed.has(`${c.id}|${kind}`)) };
    }
    if (sql.includes('SELECT c."studentGroupJid"')) return { rows: [{ studentGroupJid: '120363000000000002@g.us', student: 'Akash Verma' }] };
    if (sql.startsWith('INSERT INTO class_alerts_sent')) {
      const key = `${args[0]}|${args[1]}`;
      if (claimed.has(key)) return { rowCount: 0 };
      claimed.add(key);
      return { rowCount: 1 };
    }
    if (sql.startsWith('DELETE FROM class_alerts_sent')) return { rowCount: Number(claimed.delete(`${args[0]}|${args[1]}`)) };
    throw new Error(`unexpected query: ${sql}`);
  },
};
const sent = [];
gowa.sendText = async (device, jid, text) => { sent.push({ device, jid, text }); };

const { remindTeachers, teacherText, studentText, WINDOWS } = require('../src/reminders');

test('the teacher and each student group get one WhatsApp reminder per class', async () => {
  await remindTeachers();
  await remindTeachers();
  assert.equal(sent.length, 2);
  assert.deepEqual([sent[1].device, sent[1].jid], ['student', '120363000000000002@g.us']);
  assert.match(sent[1].text, /^Hi Akash,\nYour class starts in (24|25) min, at .* IST\./);
  assert.doesNotMatch(sent[1].text, /Topic|Quadratic/);
  assert.match(sent[1].text, /Join on Google Meet: https:\/\/meet\.google\.com\/abc-defg-hij/);
  assert.match(sent[1].text, /join a few minutes early/);
  assert.deepEqual([sent[0].device, sent[0].jid], ['teacher', '919934237343@s.whatsapp.net']);
  assert.match(sent[0].text, /^Hi Vishwas,\nYour class with Akash starts in (24|25) min/);
  assert.doesNotMatch(sent[0].text, /Topic|Quadratic/);
  assert.match(sent[0].text, /meet\.google\.com\/abc-defg-hij/);
});

test('one reminder, from 30 minutes before until the start, claimed with the class time', () => {
  assert.deepEqual(WINDOWS.map((w) => [w.kind, w.from, w.to]), [['wa-30m', 0, 30]]);
  const src = require('fs').readFileSync(require.resolve('../src/reminders'), 'utf8');
  assert.match(src, /a\.at = c\."scheduledAt"/);
  // Added or moved late: says the minutes actually left.
  assert.match(studentText({ scheduledAt: new Date(Date.now() + 12 * 60000), meetLink: 'x' }, 'A'), /starts in 12 min/);
});

test('a last call sent after the start says the class started', () => {
  const row = { scheduledAt: new Date(Date.now() - 60e3), meetLink: 'x', teacher: 'Ravi', students: 'Riya Sen' };
  assert.match(studentText(row, 'Riya Sen', Date.now(), true), /^Hi Riya,\nYour class started at .* IST\.\n.*\nPlease join now\./);
  assert.match(teacherText(row, Date.now(), true), /Your class with Riya started at .* IST\. Please join now\./);
});

test('a test reads as a test, and the topic is never sent', () => {
  const row = { scheduledAt: new Date(Date.now() + 30 * 60000), meetLink: 'x', students: 'Riya Sen,Aarav Kumar' };
  assert.match(studentText({ ...row, topic: 'Test: Algebra' }, 'Riya Sen'), /Your test starts/);
  assert.doesNotMatch(studentText({ ...row, topic: 'Test: Algebra' }, 'Riya Sen'), /Algebra/);
  assert.doesNotMatch(studentText({ ...row, topic: null }, 'Riya Sen'), /Topic/);
  assert.match(teacherText({ ...row, teacher: 'Ravi' }), /with Riya and Aarav starts/);
});

test('database timestamps are read as UTC, so a 11:30 UTC class shows as 5:00 pm IST', () => {
  const { types } = require('pg');
  const at = types.getTypeParser(types.builtins.TIMESTAMP)('2026-10-06 11:30:00.000');
  assert.equal(at.toISOString(), '2026-10-06T11:30:00.000Z');
  assert.match(studentText({ scheduledAt: at, meetLink: 'x' }, 'A', at.getTime() - 30 * 60e3), /starts in 30 min, at 5:00 pm IST/);
});

test('only batches with the "Send reminders" switch on are reminded', () => {
  const sql = require('fs').readFileSync(require.resolve('../src/reminders'), 'utf8');
  assert.match(sql, /b\."waReminders"/);
});

test('without a teacher number, everything goes from the relay number', () => {
  const { execFileSync } = require('node:child_process');
  const env = { ...process.env, TEACHER_DEVICE_ID: '' };
  const out = execFileSync(process.execPath, ['-e', "process.stdout.write(require('./src/config').teacherDevice)"], { env, cwd: require('node:path').join(__dirname, '..') });
  assert.equal(String(out), 'student');
});

test('the 2-minute last call says join now', () => {
  const soon = { ...classes[0], scheduledAt: new Date(Date.now() + 2 * 60000) };
  assert.match(studentText(soon, 'Riya Sen', Date.now(), true), /^Hi Riya,\nYour class starts in 2 min, at .* IST\.\nJoin on Google Meet: https:.*\nPlease join now\./);
  assert.match(teacherText(soon, Date.now(), true), /starts in 2 min, at .* IST\. Please join now\.\nJoin on Google Meet/);
  assert.doesNotMatch(teacherText(soon, Date.now(), false), /join now/);
});

const row = (id, mins, extra = {}) => ({ ...classes[0], id, scheduledAt: new Date(Date.now() + mins * 60000), ...extra });
const take = () => sent.splice(0, sent.length);

test('when every send fails, the claim is given back and the next pass tries again', async () => {
  classes.splice(0, classes.length, row('c2', 20));
  take();
  const real = gowa.sendText;
  gowa.sendText = async () => { throw new Error('gowa down'); };
  await remindTeachers();
  assert.equal(claimed.has('c2|wa-30m'), false);
  gowa.sendText = real;
  await remindTeachers();
  assert.equal(take().length, 2);
  assert.equal(claimed.has('c2|wa-30m'), true);
});

test('when some sends go out, the claim is kept, so nobody gets it twice', async () => {
  classes.splice(0, classes.length, row('c3', 20));
  take();
  const real = gowa.sendText;
  gowa.sendText = async (device, jid, text) => {
    if (device === 'teacher') throw new Error('teacher number logged out');
    sent.push({ device, jid, text });
  };
  await remindTeachers();
  await remindTeachers();
  gowa.sendText = real;
  assert.equal(take().length, 1);
  assert.equal(claimed.has('c3|wa-30m'), true);
});

test('a substitute marked on the class gets the teacher\'s reminder too', async () => {
  classes.splice(0, classes.length, row('c4', 20, { sub: 'Meera Iyer', subPhone: '98765 43210' }));
  take();
  await remindTeachers();
  const out = take();
  assert.equal(out.length, 3);
  const sub = out.find((m) => m.jid === '919876543210@s.whatsapp.net');
  assert.equal(sub.device, 'teacher');
  assert.match(sub.text, /^Hi Meera,\nYour class with Akash starts in (19|20) min/);
});

test('a student abroad sees their own time and IST; India stays IST only', () => {
  const at = new Date('2026-10-06T11:30:00.000Z');
  const r = { scheduledAt: at, meetLink: 'x' };
  assert.match(studentText(r, 'A', at.getTime() - 30 * 60e3, false, 'Asia/Dubai'), /starts in 30 min, at 3:30 pm your time \(5:00 pm IST\)\./);
  assert.match(studentText(r, 'A', at.getTime() - 30 * 60e3, false, 'Asia/Kolkata'), /starts in 30 min, at 5:00 pm IST\./);
  assert.match(studentText(r, 'A', at.getTime() - 30 * 60e3), /at 5:00 pm IST\./);
});

test('the evening before a morning class: "is tomorrow", for tomorrow before noon, 8:30-11 pm IST', () => {
  const row = { scheduledAt: new Date('2026-12-11T00:30:00Z'), students: 'Akash Verma', meetLink: 'https://meet.google.com/abc-defg-hij', teacher: 'Vishwas Rao' };
  const now = new Date('2026-12-10T15:00:00Z').getTime(); // 8:30 pm IST
  assert.match(teacherText(row, now, false, true), /^Hi Vishwas,\nYour class with Akash is tomorrow, Fri 11 Dec, at 6:00 am IST\.\nJoin on Google Meet: /);
  assert.match(studentText(row, 'Akash Verma', now, false, null, true), /^Hi Akash,\nYour class is tomorrow, Fri 11 Dec, at 6:00 am IST\./);
  // A student in another zone gets their own date: 6 am IST is the evening before in New York.
  assert.match(studentText(row, 'Akash Verma', now, false, 'America/New_York', true), /Your class is on Thu 10 Dec at 7:30 pm your time \(6:00 am IST\)\./);
  const src = require('fs').readFileSync(require.resolve('../src/reminders'), 'utf8');
  assert.match(src, /::time >= '20:30' AND .*::time < '23:00'/);
  assert.match(src, /::date = .*::date \+ 1 AND .*::time < '12:00'/);
  assert.equal(require('../src/reminders').NIGHT.kind, 'wa-night');
});

test('a Zoom class says Zoom, a Meet class Google Meet', () => {
  const row = { scheduledAt: new Date(Date.now() + 25 * 60000), students: 'Rohit', teacher: 'Vishwas Rao', meetLink: 'https://us05web.zoom.us/j/81234567890?pwd=abc' };
  assert.match(teacherText(row), /Join on Zoom: https:\/\/us05web\.zoom\.us\/j\/81234567890/);
  assert.match(studentText({ ...row, meetLink: 'https://meet.google.com/abc-defg-hij' }, 'Rohit'), /Join on Google Meet: /);
});
