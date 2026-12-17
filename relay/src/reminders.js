// Class reminders.
// - Every minute, for batches where admin pressed "Send reminders" on the AlmaEd site: WhatsApp
//   30 minutes before each class (the site emails at the same time): the teacher and a marked
//   substitute directly (from the teacher-facing number), and every student group of the batch (from
//   the student-facing number), each greeted by name with the time (also in the student's own time
//   zone, when set) and Meet link (never the topic). Each reminder is claimed in the site's
//   class_alerts_sent table (kind wa-30m, with the class time) before sending, so everyone gets it
//   once even across restarts or overlapping passes, and a moved class is reminded again for its new
//   time. It's the only reminder, so a class added, moved or missed (server down) inside the 30
//   minutes still gets it before the start, saying the minutes left; and when every send for a class
//   fails, the claim is given back so the next pass tries again.
// - A morning class (before noon IST) also gets one the evening before, from 8:30 pm and late until
//   11 pm (kind wa-night), as the site's email (nightDue in its class-alerts.ts): "is tomorrow at".
// - Every 5 minutes: call the AlmaEd site's reminder job (phone pushes, weekly classes, Google
//   Calendar); Supabase's scheduler calls it too.
const cfg = require('./config');
const gowa = require('./gowa');
const people = require('./people');
const { toJid } = require('./redact');

const q = (sql, args) => people.pool.query(sql, args);

// WhatsApp reminders: minutes before the class, after `from` and up to `to`. Passes run every minute.
const WINDOWS = [{ kind: 'wa-30m', from: 0, to: 30 }];
// The evening before a morning class: tomorrow's classes before noon, from 8:30 pm to 11 pm, IST.
const NIGHT = { kind: 'wa-night', night: true };
const IST_NOW = `(now() AT TIME ZONE 'Asia/Kolkata')`;
const IST_AT = `(c."scheduledAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')`;
const NIGHT_SQL = `${IST_NOW}::time >= '20:30' AND ${IST_NOW}::time < '23:00'
    AND ${IST_AT}::date = ${IST_NOW}::date + 1 AND ${IST_AT}::time < '12:00'`;

// Classes in a window that haven't had this reminder for their current time: admin's "Send
// reminders" switch on. `sub`: someone else marked as taking the class (admin's Substitute box).
const due = ({ kind, from, to, night }) => `
  SELECT c.id, c."batchId", c."scheduledAt", c.topic,
         COALESCE(c."meetLink", b."meetLink") AS "meetLink", t.name AS teacher, t.phone,
         sb.name AS sub, sb.phone AS "subPhone",
         (SELECT string_agg(s.name, ',' ORDER BY s.name) FROM "BatchStudent" bs JOIN "User" s ON s.id = bs."studentId"
          WHERE bs."batchId" = b.id AND s."isActive") AS students
  FROM "Class" c JOIN "Batch" b ON b.id = c."batchId" JOIN "User" t ON t.id = b."teacherId"
  LEFT JOIN "User" sb ON sb.id = c."takenById" AND sb.id <> b."teacherId" AND sb."isActive"
  WHERE c.status = 'SCHEDULED'
    AND ${night ? NIGHT_SQL : `c."scheduledAt" > now() + interval '${from} minutes' AND c."scheduledAt" <= now() + interval '${to} minutes'`}
    AND NOT EXISTS (SELECT 1 FROM class_alerts_sent a WHERE a."classId" = c.id AND a.kind = '${kind}' AND a.at = c."scheduledAt")
    AND t."isActive" AND b."archivedAt" IS NULL AND b."waReminders" -- admin's "Send reminders" switch
  ORDER BY c."scheduledAt" LIMIT 10`;
// The claim: one row per class, kind and class time (copied in SQL, so no time zone conversion).
const CLAIM = `INSERT INTO class_alerts_sent ("classId", kind, at) SELECT id, $2, "scheduledAt" FROM "Class" WHERE id = $1 ON CONFLICT DO NOTHING`;
// Giving it back, when nothing went out.
const RELEASE = `DELETE FROM class_alerts_sent WHERE "classId" = $1 AND kind = $2 AND at = (SELECT "scheduledAt" FROM "Class" WHERE id = $1)`;

const time = (d, timeZone = 'Asia/Kolkata') => new Date(d).toLocaleTimeString('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' });
// "4:30 pm IST", or with a student's own zone (the site's app_settings timeZone:<id>) "6:00 am your time (4:30 pm IST)".
const at = (d, tz) => (tz && tz !== 'Asia/Kolkata' ? `${time(d, tz)} your time (${time(d)} IST)` : `${time(d)} IST`);
// "Fri 11 Dec", in IST or the student's own zone.
const day = (d, timeZone = 'Asia/Kolkata') => new Date(d).toLocaleDateString('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
// Where the class happens, from its link (the AlmaEd site's lib/platform.ts does the same).
const platform = (link) => (/^https:\/\/([\w-]+\.)*zoom\.us\//i.test(link ?? '') ? 'Zoom' : 'Google Meet');
const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0] || '';
const nameList = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// The lines both messages share: when, what, and the link. A "Test: ..." topic reads as a test, but
// the topic itself is never sent: the planned topic often changes on the day. `night`: the
// evening-before one ("is tomorrow, Fri 11 Dec, at 6:00 am IST"; a student elsewhere gets their date).
function details(row, now, tz, night = false) {
  const ms = new Date(row.scheduledAt).getTime() - now;
  const mins = Math.round(ms / 60000);
  const isTest = /^Test:/.test(row.topic ?? '');
  return {
    what: isTest ? 'test' : 'class',
    when: night
      ? tz && tz !== 'Asia/Kolkata'
        ? `is on ${day(row.scheduledAt, tz)} at ${at(row.scheduledAt, tz)}.`
        : `is tomorrow, ${day(row.scheduledAt)}, at ${at(row.scheduledAt)}.`
      : ms > 0
        ? `starts in ${Math.max(1, mins)} min, at ${at(row.scheduledAt, tz)}.`
        : `started at ${at(row.scheduledAt, tz)}.`,
    rest: `Join on ${platform(row.meetLink)}: ${row.meetLink}`,
  };
}

// To the teacher: their first name, and their students' first names (no batch name). `last`: the
// 2-minute last call.
function teacherText(row, now = Date.now(), last = false, night = false) {
  const d = details(row, now, null, night);
  const students = nameList(String(row.students ?? '').split(',').filter(Boolean).map(firstName));
  return `Hi ${firstName(row.teacher)},\nYour ${d.what}${students ? ` with ${students}` : ''} ${d.when}${last ? ' Please join now.' : ''}\n${d.rest}`;
}

// To one student's group (student, parent, admin): greets the student by first name. `tz`: the
// student's own time zone, if they set one.
function studentText(row, student, now = Date.now(), last = false, tz = null, night = false) {
  const d = details(row, now, tz, night);
  const hi = firstName(student);
  return `${hi ? `Hi ${hi}` : 'Hello'},\nYour ${d.what} ${d.when}\n${d.rest}\n${last ? 'Please join now.' : 'Please join a few minutes early.'}\n\nTeam AlmaED`;
}

// The batch's student groups (student, admin and the relay number), with whose group it is and
// that student's time zone.
const GROUPS_OF_BATCH = `
  SELECT c."studentGroupJid", s.name AS student,
         (SELECT value FROM "AppSetting" WHERE key = 'timeZone:' || s.id) AS tz FROM "BatchStudent" bs
  JOIN "Batch" b ON b.id = bs."batchId"
  JOIN "User" s ON s.id = bs."studentId"
  JOIN "WaConversation" c ON c."teacherId" = b."teacherId" AND c."studentId" = bs."studentId"
  WHERE bs."batchId" = $1 AND c."studentGroupJid" IS NOT NULL AND NOT c."removeGroup"`;

// One reminder window: each due class is claimed before sending, so everyone gets it once even
// across restarts or overlapping passes. When every send failed (gowa down, number logged out), the
// claim is given back and the next pass tries again; some sent, it's kept, so nobody gets it twice.
async function remind(w) {
  for (const row of (await q(due(w))).rows) {
    const { rowCount } = await q(CLAIM, [row.id, w.kind]);
    if (rowCount !== 1) continue; // another pass got it
    let tried = 0;
    let ok = 0;
    const send = async (who, device, make) => {
      tried += 1;
      try {
        const [jid, text] = make();
        await gowa.sendText(device, jid, text);
        ok += 1;
      } catch (err) {
        console.error(`[reminders] ${who} reminder for class ${row.id} failed:`, err.message);
      }
    };
    const night = Boolean(w.night);
    if (row.phone) await send('teacher', cfg.teacherDevice, () => [toJid(row.phone, cfg.countryCode), teacherText(row, Date.now(), false, night)]);
    if (row.subPhone) await send('substitute', cfg.teacherDevice, () => [toJid(row.subPhone, cfg.countryCode), teacherText({ ...row, teacher: row.sub }, Date.now(), false, night)]);
    for (const g of (await q(GROUPS_OF_BATCH, [row.batchId])).rows) {
      await send('group', cfg.studentDevice, () => [g.studentGroupJid, studentText(row, g.student, Date.now(), false, g.tz, night)]);
    }
    if (tried && !ok) await q(RELEASE, [row.id, w.kind]);
  }
}
// Every window, each pass (the teacher and the student groups).
const remindTeachers = async () => {
  for (const w of [...WINDOWS, NIGHT]) await remind(w);
};

async function triggerSiteReminders() {
  if (!cfg.appUrl || !cfg.cronSecret) return;
  const res = await fetch(`${cfg.appUrl}/api/cron/class-reminders`, { headers: { Authorization: `Bearer ${cfg.cronSecret}` } });
  if (!res.ok) console.error(`[reminders] site reminder job -> HTTP ${res.status}`);
}

function start() {
  const every = (ms, fn, what) => setInterval(() => fn().catch((err) => console.error(`[reminders] ${what}:`, err.message)), ms).unref();
  every(60e3, remindTeachers, 'WhatsApp reminders');
  every(5 * 60e3, triggerSiteReminders, 'site reminder job');
  if (!cfg.appUrl || !cfg.cronSecret) console.warn('[reminders] APP_URL/CRON_SECRET not set: site reminder emails are not triggered from here');
}

module.exports = { start, remindTeachers, teacherText, studentText, WINDOWS, NIGHT, platform };
