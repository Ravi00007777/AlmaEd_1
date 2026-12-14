// The wording of AlmaED's class emails: plain, courteous and signed by the team, like a letter
// from a coaching institute, with no emoji. Each email goes to one address at a time, so nobody
// sees who else received it.

import { zoneTime } from '@/lib/ist';
import { PLATFORMS, platformOf } from '@/lib/platform';
import { OBS_RECORDING } from '@/lib/recording-switch';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const IST = { timeZone: 'Asia/Kolkata' } as const;
export const istTime = (d: Date) =>
  d.toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit' }).toUpperCase();
export const istDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { ...IST, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const names = (list: string[]) => {
  const n = list.map(firstName);
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
};

// One paragraph per line, the class details as a short block, then the sign-off.
function layout(greeting: string, lines: string[], details: [string, string][]) {
  const p = (html: string) => `<p style="margin:0 0 14px">${html}</p>`;
  const table = details
    .map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#6b7280;vertical-align:top">${k}</td><td style="padding:2px 0">${v}</td></tr>`)
    .join('');
  return (
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:560px">` +
    // The wordmark as text, not an image: it shows in every inbox, even with images blocked.
    `<p style="margin:0 0 20px;padding-bottom:12px;border-bottom:3px solid #9e2259;font-size:24px;font-weight:800;letter-spacing:-0.5px">Alma<span style="color:#9e2259">ED</span></p>` +
    p(greeting) +
    lines.map(p).join('') +
    (table ? `<table style="border-collapse:collapse;margin:0 0 16px;font-size:15px">${table}</table>` : '') +
    p('If you have any questions, simply reply to this email.') +
    `<p style="margin:20px 0 0">Warm regards,<br>Team AlmaED<br><span style="color:#6b7280">+91 73630 88804 | almaed021@gmail.com</span></p>` +
    `</div>`
  );
}

// tz: the student's own time zone, for families abroad (lib/time-zone.ts); their time follows India's.
type Reminder = { at: Date; topic: string | null; link: string; place?: string | null; tz?: string | null };
const atTime = (r: Reminder) => `${istTime(r.at)} (IST)${zoneTime(r.at, r.tz) ? `, ${zoneTime(r.at, r.tz)}` : ''}`;

// "in 28 minutes": how long until the class when the reminder goes out (about 30, see the cron route).
const startsIn = (at: Date, now: Date) => {
  const mins = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60000));
  return `in ${mins} minute${mins === 1 ? '' : 's'}`;
};

// A link styled as a button (inline styles: email clients ignore stylesheets), then the plain URL
// for clients that strip it.
const meetButton = (link: string) =>
  `<a href="${esc(link)}" style="display:inline-block;background:#9e2259;color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 20px;border-radius:6px">Join ${PLATFORMS[platformOf({ meetLink: link })].name}</a>`;

// No topic: the planned topic often changes on the day, so the reminder says only when and where.
// (`r.topic` still tells a test from a class: "Test: …".)
function reminderBody(r: Reminder, now: Date, opening: string, advice: string) {
  return [
    `${opening} starts ${startsIn(r.at, now)}, at <strong>${atTime(r)}</strong>.`,
    meetButton(r.link),
    `<span style="color:#6b7280;font-size:13px">Or open this link: <a href="${esc(r.link)}">${esc(r.link)}</a></span>`,
    advice,
  ];
}

/** The reminder about 30 minutes before a class or test, to one student (and their parent's addresses). */
export function studentReminder(students: string[], r: Reminder, now = new Date()) {
  const isTest = r.topic?.startsWith('Test:') ?? false;
  const what = isTest ? 'test' : 'class';
  const who = names(students);
  return {
    subject: `Your ${what} starts at ${atTime(r)}`,
    html: layout(
      who ? `Dear ${esc(who)},` : 'Dear Student,',
      reminderBody(
        r,
        now,
        `Your ${what}`,
        isTest
          ? 'Please join a few minutes early, with a pen, paper and a quiet place to write. All the best!'
          : 'Please join a few minutes early from a quiet place with a stable internet connection, and keep your notebook ready.',
      ),
      [],
    ),
  };
}

/**
 * The last call, about 2 minutes before a class or test: join now. To the students (greeted by name)
 * or, with `teacher`, to the teacher naming the students.
 */
export function startingReminder(students: string[], r: Reminder, teacher?: string) {
  const what = r.topic?.startsWith('Test:') ? 'test' : 'class';
  const withWho = teacher && students.length ? ` with ${names(students)}` : '';
  const who = names(students);
  return {
    subject: `Your ${what}${withWho} starts in 2 minutes: join now`,
    html: layout(
      teacher ? `Dear ${esc(firstName(teacher))},` : who ? `Dear ${esc(who)},` : 'Dear Student,',
      [`Your ${what}${esc(withWho)} starts at <strong>${atTime(r)}</strong>, in about 2 minutes. Please join now.`, meetButton(r.link)],
      [],
    ),
  };
}

/** The same reminder for the teacher, naming their students. */
export function teacherReminder(teacher: string, students: string[], r: Reminder, now = new Date()) {
  const isTest = r.topic?.startsWith('Test:') ?? false;
  const what = isTest ? 'test' : 'class';
  const withWho = students.length ? ` with ${names(students)}` : '';
  return {
    subject: `Your ${what}${withWho} starts at ${istTime(r.at)} (IST)`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      reminderBody(r, now, `Your ${what}${esc(withWho)}`, 'Thank you for your time and guidance.'),
      [],
    ),
  };
}

/** Sent to the student's family when a new batch is set up. */
export function studentWelcome(student: string, batch: string, scheduleNote: string | null, link: string, note?: string | null) {
  const name = esc(firstName(student));
  return {
    subject: `Welcome to AlmaED: ${firstName(student)}'s classes`,
    html: layout(
      'Dear Parent,',
      [
        `Thank you for choosing AlmaED. We are delighted to welcome ${name} and look forward to working together.`,
        `${name}’s classes will be held online on ${PLATFORMS[platformOf({ meetLink: link })].name}. You will receive a reminder by email about 30 minutes before every class, with the link to join.`,
        ...(note ? [esc(note)] : []),
      ],
      [
        ['Batch', esc(batch)],
        ...(scheduleNote ? ([['Schedule', esc(scheduleNote)]] as [string, string][]) : []),
        [PLATFORMS[platformOf({ meetLink: link })].name, `<a href="${esc(link)}">${esc(link)}</a>`],
      ],
    ),
  };
}

/** Sent to the teacher when a new batch is set up for them. */
export function teacherWelcome(teacher: string, students: string[], batch: string, scheduleNote: string | null, link: string) {
  return {
    subject: `New batch: ${batch}`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [
        `A new batch${students.length ? ` with ${esc(names(students))}` : ''} has been set up for you. Every class uses the ${PLATFORMS[platformOf({ meetLink: link })].name} link below, and you will receive a reminder about 30 minutes before each one.`,
        'Thank you, and we wish you a great start.',
      ],
      [
        ['Batch', esc(batch)],
        ...(scheduleNote ? ([['Schedule', esc(scheduleNote)]] as [string, string][]) : []),
        [PLATFORMS[platformOf({ meetLink: link })].name, `<a href="${esc(link)}">${esc(link)}</a>`],
      ],
    ),
  };
}

/** To a student's family when admin asks for a payment: amount, what for, and how to pay by UPI. */
export function paymentRequest(student: string, amount: string, note: string | null, upiId: string | null, feesUrl: string, discount?: { original: string; label: string; reason: string | null } | null, dueBy?: string | null) {
  return {
    subject: `Payment due for ${firstName(student)}: ${amount}`,
    html: layout(
      'Dear Parent,',
      [
        `A payment of <strong>${esc(amount)}</strong> is due for ${esc(firstName(student))}’s classes at AlmaED.`,
        upiId
          ? `Please pay by UPI to <strong>${esc(upiId)}</strong> from any UPI app (Google Pay, PhonePe, Paytm or your bank’s app). After paying, open your Fees page and tap “I’ve paid”, so we can confirm it.`
          : 'Our payment details are on your Fees page. After paying, tap “I’ve paid” there, so we can confirm it.',
        `<a href="${esc(feesUrl)}" style="display:inline-block;background:#9e2259;color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 20px;border-radius:6px">Open Fees page</a>`,
      ],
      [
        ...(discount ? ([['Fee', esc(discount.original)], ['Discount', `${esc(discount.label)}${discount.reason ? ` (${esc(discount.reason)})` : ''}`]] as [string, string][]) : []),
        ['Amount', esc(amount)],
        ...(dueBy ? ([['Due by', esc(dueBy)]] as [string, string][]) : []),
        ...(note ? ([['For', esc(note)]] as [string, string][]) : []),
        ...(upiId ? ([['UPI ID', esc(upiId)]] as [string, string][]) : []),
      ],
    ),
  };
}

/** To a student's family: the month's progress report, admin's text (paragraphs) and the numbers. */
export function progressReport(
  student: string,
  month: string,
  text: string,
  f: { marked: number; attended: number; topics: string[]; puzzlesSolved: number; roomsDone: number },
  link?: string,
) {
  return {
    subject: `${firstName(student)}'s progress report: ${month}`,
    html: layout(
      'Dear Parent,',
      [
        ...text.split(/\n\s*\n/).map((para) => esc(para.trim()).replace(/\n/g, '<br>')).filter(Boolean),
        ...(link ? [`To keep a copy, <a href="${esc(link)}">open the report</a> after logging in and press Download PDF.`] : []),
      ],
      [
        ...(f.marked ? ([['Classes attended', `${f.attended} of ${f.marked}`]] as [string, string][]) : []),
        ...(f.topics.length ? ([['Topics', esc(f.topics.join(', '))]] as [string, string][]) : []),
        ['Game rounds solved', String(f.puzzlesSolved)],
        ["Almo's Big Day rooms", `${f.roomsDone} of 9`],
      ],
    ),
  };
}

type Demo = { at: Date; topic: string | null; link: string };

const demoDetails = (d: Demo): [string, string][] => [
  ['Date', istDate(d.at)],
  ['Time', `${istTime(d.at)} (IST)`],
  ...(d.topic ? ([['Topic', esc(d.topic)]] as [string, string][]) : []),
];

/** To the student (and their family) when admin books a demo class. */
export function demoConfirmationStudent(student: string, d: Demo) {
  return {
    subject: `Your AlmaED demo class: ${istDate(d.at)}, ${istTime(d.at)} (IST)`,
    html: layout(
      `Dear ${esc(firstName(student))},`,
      [
        'Your demo class with AlmaED is booked. A mentor will teach you live, one-on-one, on Google Meet.',
        meetButton(d.link),
        'Please join a few minutes early from a quiet place with a stable internet connection. We will remind you 30 minutes before.',
      ],
      demoDetails(d),
    ),
  };
}

/** To the demo teacher when admin books a demo class with them. */
export function demoConfirmationTeacher(teacher: string, student: string, d: Demo) {
  return {
    subject: `Demo class booked with ${firstName(student)}: ${istDate(d.at)}, ${istTime(d.at)} (IST)`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [`A demo class with ${esc(firstName(student))} is booked. You will get a reminder 30 minutes before.`, meetButton(d.link)],
      demoDetails(d),
    ),
  };
}

/** About 30 minutes before a demo class, to the student or to the teacher. */
export function demoReminder(to: 'student' | 'teacher', name: string, other: string, d: Demo, now = new Date()) {
  const opening = to === 'student' ? 'Your demo class' : `Your demo class with ${esc(firstName(other))}`;
  return {
    subject: `${to === 'student' ? 'Your demo class' : `Demo class with ${firstName(other)}`} starts at ${istTime(d.at)} (IST)`,
    html: layout(
      `Dear ${esc(firstName(name))},`,
      reminderBody(
        d,
        now,
        opening,
        to === 'student' ? 'Please join a few minutes early from a quiet place with a stable internet connection.' : 'Thank you for taking this demo.',
      ),
      [],
    ),
  };
}

type Move = { batch: string; from: Date; to: Date };
const moveDetails = (m: Move): [string, string][] => [
  ['Batch', esc(m.batch)],
  ['Was', `${istDate(m.from)}, ${istTime(m.from)} (IST)`],
  ['New time', `<strong>${istDate(m.to)}, ${istTime(m.to)} (IST)</strong>`],
];

/** To whoever approves: someone asked to move a class. */
export function rescheduleRequested(approver: string, requester: string, m: Move, reason: string | null, link: string) {
  return layout(
    `Dear ${esc(firstName(approver))},`,
    [
      `${esc(requester)} has asked to move a class.${reason ? ` Reason: “${esc(reason)}”` : ''}`,
      `Approve or decline it here: <a href="${esc(link)}">${esc(link)}</a>`,
    ],
    moveDetails(m),
  );
}

/** To whoever asked, when the move is declined. */
export function rescheduleDeclined(requester: string, m: Move) {
  return layout(`Dear ${esc(firstName(requester))},`, ['Your request to move this class could not be approved, so the class stays at its current time.'], moveDetails(m));
}

/** The class reminder (30 minutes before), to the students or, with `teacher`, the teacher. */
export function classAlert(when: string, students: string[], r: Reminder, teacher?: string, policy?: string | null, now = new Date()) {
  const what = r.topic?.startsWith('Test:') ? 'test' : 'class';
  const withWho = teacher && students.length ? ` with ${names(students)}` : '';
  const who = names(students);
  // 30 minutes ahead can still be across midnight: a 12:15 am class is reminded the evening before.
  const day = istDate(r.at) === istDate(now) ? 'today' : `tomorrow, ${istDate(r.at)},`;
  return {
    subject: `Reminder: your ${what}${withWho} is ${when}, at ${atTime(r)}`,
    html: layout(
      teacher ? `Dear ${esc(firstName(teacher))},` : who ? `Dear ${esc(who)},` : 'Dear Student,',
      [
        `This is a reminder that your ${what}${esc(withWho)} is ${day} at <strong>${atTime(r)}</strong>.`,
        r.place ? `It is in person, at <strong>${esc(r.place)}</strong>.` : meetButton(r.link),
        // Teachers' online classes: start from the site so OBS records it to YouTube.
        ...(teacher && !r.place && OBS_RECORDING
          ? [`Please start it from your <a href="${esc((process.env.NEXTAUTH_URL || '').replace(/\/$/, ''))}/teacher/classes">Classes page</a> with <strong>Start class and recording</strong>, and stream from OBS, so the class is recorded for your students.`, `In Meet, click <strong>Take notes</strong> (Gemini) when the class starts: Google emails you AI notes of the class afterwards.`]
          : teacher && !r.place && platformOf({ meetLink: r.link }) === 'google_meet'
            ? [`In Meet, click <strong>Take notes</strong> (Gemini) when the class starts: Google emails you AI notes of the class afterwards.`]
            : []),
        ...(policy ? [`<span style="color:#6b7280;font-size:13px">${esc(policy).replace(/\n/g, '<br>')}</span>`] : []),
      ],
      [],
    ),
  };
}

/** To admins: someone asked for a demo on the public /book page. */
export function demoRequested(r: { studentName: string; phone: string; email: string | null; grade: string | null; note: string | null; slot: Date | null }, link: string) {
  return {
    subject: `Demo request: ${r.studentName}`,
    html: layout(
      'Dear Team,',
      [`A demo class was requested on the website. Book it from the Demo classes page: <a href="${esc(link)}">${esc(link)}</a>`],
      [
        ['Student', esc(r.studentName)],
        ['Phone', esc(r.phone)],
        ...(r.email ? [['Email', esc(r.email)] as [string, string]] : []),
        ...(r.grade ? [['Class', esc(r.grade)] as [string, string]] : []),
        ['Time', r.slot ? `<strong>${istDate(r.slot)}, ${istTime(r.slot)} (IST)</strong>` : 'Asked us to call'],
        ...(r.note ? [['Note', esc(r.note)] as [string, string]] : []),
      ],
    ),
  };
}

/** To a booking link's host teacher: a request came in for them. Admin confirms it and shares the class link. */
export function consultationAssigned(teacher: string, title: string, minutes: number, student: string, grade: string | null, slot: Date | null) {
  return {
    subject: `New booking: ${title}`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [
        `A family booked <strong>${esc(title)}</strong> on the website, and it has been given to you. The AlmaED team will confirm it with the family and send you the class link.`,
        slot ? 'Please keep this time free.' : 'They asked us to call them first; we will tell you the time.',
      ],
      [
        ['Student', esc(firstName(student))],
        ...(grade ? [['Class', esc(grade)] as [string, string]] : []),
        ['Time', slot ? `<strong>${istDate(slot)}, ${istTime(slot)} (IST)</strong>` : 'To be agreed'],
        ['Length', `${minutes} minutes`],
      ],
    ),
  };
}

/** To admins: a student's prepaid classes are running out. */
export function lowCredits(student: string, left: number, link: string) {
  return {
    subject: `${student} has ${left} class${left === 1 ? '' : 'es'} left`,
    html: layout('Dear Team,', [`${esc(student)}'s prepaid pack is nearly used up. Add a new pack once the family renews: <a href="${esc(link)}">${esc(link)}</a>`], [['Classes left', String(left)]]),
  };
}

/** To the family (when admin's credit rule is on): the prepaid pack is nearly used up. */
export function lowCreditsFamily(student: string, left: number, link: string) {
  return {
    subject: `${firstName(student)} has ${left} class${left === 1 ? '' : 'es'} left in the pack`,
    html: layout(
      'Dear Parent,',
      [
        `${esc(firstName(student))}'s prepaid pack of classes is nearly used up. To keep the classes going without a break, please renew the pack. We will add the new classes once the fee is received.`,
        `You can see every class used on the <a href="${esc(link)}">Fees page</a>.`,
      ],
      [['Classes left', String(left)]],
    ),
  };
}

/** The morning after, to a teacher: yesterday's classes still without class notes. */
export function notesMissing(teacher: string, classes: { batch: string; at: Date }[], link: string) {
  const n = classes.length;
  return {
    subject: `Class notes needed for ${n} class${n === 1 ? '' : 'es'} from yesterday`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [
        `${n === 1 ? 'This class has' : 'These classes have'} no class notes yet. Please add the topic covered and any homework on your <a href="${esc(link)}">Classes page</a>. Students get AI revision questions from them, and they go into the monthly report.`,
      ],
      classes.map((c) => [esc(c.batch), `${istDate(c.at)}, ${istTime(c.at)} (IST)`]),
    ),
  };
}

/** To the teacher and admins: a student cancelled an upcoming class. */
export function classCancelledByStudent(student: string, batch: string, at: Date, reason: string | null) {
  return {
    subject: `Class cancelled by ${student}: ${batch}, ${istTime(at)} (IST)`,
    html: layout(
      'Dear Team,',
      [`${esc(student)} has cancelled this class.${reason ? ` Reason: “${esc(reason)}”` : ''} No reminder will go out for it.`],
      [
        ['Batch', esc(batch)],
        ['Was at', `<strong>${istDate(at)}, ${istTime(at)} (IST)</strong>`],
      ],
    ),
  };
}

/** Sunday evening, to a family: the child's week in classes and what's next. */
export function weeklyDigest(
  student: string,
  w: { classes: number; attended: number; marked: number; covered: string[]; homework: string[]; marks: string[]; upcoming: Date[] },
) {
  const name = firstName(student);
  const list = (items: string[]) => items.map((i) => `• ${esc(i).replace(/\n/g, ' ')}`).join('<br>');
  const day = (d: Date) => `${d.toLocaleDateString('en-IN', { ...IST, weekday: 'short', day: 'numeric', month: 'short' })}, ${istTime(d)}`;
  return {
    subject: `${name}'s week at AlmaED`,
    html: layout(
      'Dear Parent,',
      [
        w.classes ? `Here is ${esc(name)}'s week: ${w.classes} class${w.classes === 1 ? '' : 'es'}${w.marked ? `, attended ${w.attended} of ${w.marked}` : ''}.` : `${esc(name)} had no classes this week.`,
        ...(w.covered.length ? [`<strong>What was covered</strong><br>${list(w.covered)}`] : []),
        ...(w.homework.length ? [`<strong>Homework</strong><br>${list(w.homework)}`] : []),
        ...(w.marks.length ? [`<strong>Marks</strong><br>${list(w.marks)}`] : []),
        w.upcoming.length ? `<strong>Coming up</strong><br>${w.upcoming.map((d) => `• ${day(d)} (IST)`).join('<br>')}` : 'No classes are scheduled for the coming week yet.',
      ],
      [],
    ),
  };
}

/** To the batch's teacher and admins: a student asked for an extra class. */
export function extraClassRequested(student: string, batch: string, at: Date, note: string | null, link: string) {
  return {
    subject: `Extra class requested: ${batch}, ${istTime(at)} (IST)`,
    html: layout(
      'Dear Team,',
      [`${esc(student)} has asked for an extra class.${note ? ` Note: “${esc(note)}”` : ''}`, `Approve or decline it here: <a href="${esc(link)}">${esc(link)}</a>`],
      [
        ['Batch', esc(batch)],
        ['When', `<strong>${istDate(at)}, ${istTime(at)} (IST)</strong>`],
      ],
    ),
  };
}

/** To the student: their extra class was approved (it's on their schedule) or declined. */
export function extraClassDecided(student: string, batch: string, at: Date, approved: boolean) {
  return {
    subject: `Extra class ${approved ? 'confirmed' : 'not possible'}: ${batch}`,
    html: layout(
      `Dear ${esc(firstName(student))},`,
      [approved ? 'Your extra class is confirmed. The usual reminder will come before it.' : 'Sorry, your teacher can’t take an extra class at that time. Please pick another time.'],
      [
        ['Batch', esc(batch)],
        ['When', `<strong>${istDate(at)}, ${istTime(at)} (IST)</strong>`],
      ],
    ),
  };
}

// Admin → Email: a message admin writes to a batch's families, every family, or every teacher.
// Blank lines start a new paragraph.
export function announcement(subject: string, message: string) {
  return {
    subject,
    html: layout(
      'Hello,',
      message
        .split(/\n\s*\n/)
        .map((para) => esc(para.trim()).replace(/\n/g, '<br>'))
        .filter(Boolean),
      [],
    ),
  };
}

type ClassReport = { summary: string; topics: string[]; homework: string; engagement: string; strengths: string[]; improve: string[]; teacherShare: number | null };
const bullets = (items: string[]) => `<ul style="margin:0;padding-left:20px">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;

/** To the teacher, after a class is analysed (lib/meet-notes.ts): what was taught and how to teach it better. */
export function classReportTeacher(teacher: string, batch: string, at: Date, a: ClassReport, link: string) {
  return {
    subject: `Class report: ${batch}, ${istDate(at)}`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [
        `Here is the AI report of your class on ${istDate(at)} at ${istTime(at)} (IST).`,
        esc(a.summary),
        ...(a.strengths.length ? [`<strong>What went well</strong>${bullets(a.strengths)}`] : []),
        ...(a.improve.length ? [`<strong>To try next class</strong>${bullets(a.improve)}`] : []),
        `The full report is on your <a href="${esc(link)}">Classes page</a>. It is made by AI, so use what helps.`,
      ],
      [
        ['Batch', esc(batch)],
        ['Topics', esc(a.topics.join(', ') || '—')],
        ['Homework', esc(a.homework)],
        ['Student', esc(a.engagement)],
        ...(a.teacherShare !== null ? ([['You spoke', `${a.teacherShare}% of the words`]] as [string, string][]) : []),
      ],
    ),
  };
}

/** To admins each morning (lib/class-reports.ts): yesterday's analysed classes. */
export function classReportsAdmin(rows: { batch: string; teacher: string; at: Date; summary: string; engagement: string; band?: string | null }[], link: string) {
  return {
    subject: `Class reports: ${rows.length} class${rows.length === 1 ? '' : 'es'} from yesterday`,
    html: layout(
      'Hello,',
      [
        ...rows.map((r) => `<strong>${esc(r.batch)}</strong> · ${esc(r.teacher)} · ${istTime(r.at)}${r.band ? ` · ${esc(r.band)}` : ''}<br>${esc(r.summary)}<br><span style="color:#6b7280">${esc(r.engagement)}</span>`),
        `Every report, with the teachers' improvement tips, is on <a href="${esc(link)}">Class reports</a>.`,
      ],
      [],
    ),
  };
}

/** To admins as soon as a class report has a critical flag (lib/class-reports.ts). */
export function classCritical(batch: string, teacher: string, at: Date, flags: { level: string; what: string; quote: string }[], link: string) {
  return {
    subject: `Please check: ${batch}, ${istDate(at)}`,
    html: layout(
      'Hello,',
      [
        `The AI class report flagged something to look at today. It is made by AI, so please check before acting.`,
        bullets(flags.map((f) => `${f.level}: ${f.what}${f.quote ? ` ("${f.quote}")` : ''}`)),
        `The full report is on <a href="${esc(link)}">Class reports</a>.`,
      ],
      [
        ['Batch', esc(batch)],
        ['Teacher', esc(teacher)],
        ['Class', `${istDate(at)}, ${istTime(at)} (IST)`],
      ],
    ),
  };
}

/** To admins: online classes past their time that the teacher hasn't started on the site. */
export function lateClasses(rows: { batch: string; teacher: string; at: Date }[], link: string) {
  return {
    subject: rows.length === 1 ? `Class not started yet: ${rows[0].batch}` : `${rows.length} classes not started yet`,
    html: layout(
      'Hello,',
      [
        `${rows.length === 1 ? 'This class is' : 'These classes are'} past ${rows.length === 1 ? 'its' : 'their'} start time and the teacher hasn't pressed <strong>Start class and recording</strong>. You may want to call the teacher.`,
        `All classes are on the <a href="${esc(link)}">Calendar</a>.`,
      ],
      rows.map((r) => [esc(r.batch), `${esc(r.teacher)} · ${istTime(r.at)} (IST)`]),
    ),
  };
}

/** To admins when WhatsApp messages aren't going out: the relay on the Oracle server is likely down. */
export function whatsappStuck(classes: { batch: string; teacher: string; at: Date }[], unsentReplies: number) {
  const details: [string, string][] = classes.map((c) => [esc(c.batch), `${esc(c.teacher)} · ${istTime(c.at)} (IST): no WhatsApp reminder`]);
  if (unsentReplies) details.push(['Doubt replies', `${unsentReplies} not sent to WhatsApp for 15+ minutes`]);
  return {
    subject: 'WhatsApp messages are not going out',
    html: layout(
      'Hello,',
      [
        'WhatsApp messages that should have gone out haven’t. The WhatsApp relay on the Oracle server (<strong>almaed-relay</strong>) is probably stopped or logged out.',
        'Restart it: Oracle Cloud console → Compute → Instances → almaed-relay → Reboot. If that doesn’t help, read its log on the server (<code>sudo journalctl -u almaed -u gowa</code>); the WhatsApp number may need pairing again.',
        'You won’t get this email again for 6 hours.',
      ],
      details,
    ),
  };
}

/** To admins: classes that started with their reminder never sent (alertMissedReminders). */
export function missedReminders(classes: { batch: string; teacher: string; at: Date; missed: string[] }[], link: string) {
  const details: [string, string][] = classes.map((c) => [esc(c.batch), `${esc(c.teacher)} · ${istDate(c.at)}, ${istTime(c.at)} (IST): no ${c.missed.join(' or ')} reminder`]);
  return {
    subject: `Class reminder not sent: ${classes.length} class${classes.length === 1 ? '' : 'es'}`,
    html: layout(
      'Hello,',
      [
        'These classes started without their 30-minute reminder, so the teacher and family may not have been told.',
        'If it was a real class, check with the family. If several are listed, email or the WhatsApp relay may be down. Classes cancelled at the time and brought back later also show here.',
        `<a href="${link}">Open the calendar</a>. Each class is reported once.`,
      ],
      details,
    ),
  };
}

/** To the family after the class report (when admin has turned it on): what was taught. No teacher tips. */
export function classSummaryFamily(students: string[], at: Date, a: { summary: string; topics: string[]; homework: string; engagement: string }) {
  return {
    subject: `Class summary: ${istDate(at)}`,
    html: layout(
      'Dear Parent,',
      [`Here is a short summary of ${students.length ? `${esc(names(students))}'s` : 'your child’s'} class on ${istDate(at)} at ${istTime(at)} (IST).`, esc(a.summary), 'This summary is written by AI from the class notes.'],
      [
        ['Topics', esc(a.topics.join(', ') || '—')],
        ['Homework', esc(a.homework)],
        ['In class', esc(a.engagement)],
      ],
    ),
  };
}

/** To a teacher in the first week of the month (lib/teacher-monthly.ts): last month's numbers and tips from their class reports. */
export function teacherMonthly(
  teacher: string,
  month: string,
  r: { classes: number; attendance: number | null; notes: number | null; recorded: number | null; rating: number | null; ratings: number; health: number | null },
  tips: { reports: number; strengths: string[]; improve: string[] },
) {
  const pct = (v: number | null) => (v === null ? '—' : `${v}%`);
  return {
    subject: `Your month at AlmaED: ${month}`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [
        `Here is how your classes went in ${esc(month)}. Thank you for your teaching.`,
        ...(tips.strengths.length ? [`<strong>What went well</strong>${bullets(tips.strengths)}`] : []),
        ...(tips.improve.length ? [`<strong>To work on this month</strong>${bullets(tips.improve)}`] : []),
        tips.reports
          ? `These come from the AI reports of ${tips.reports} of your classes, so use what helps.`
          : `In Meet, click <strong>Take notes</strong> when a class starts and paste the notes under the class on your Classes page: you then get tips like these for each class.`,
      ],
      [
        ['Classes taught', String(r.classes)],
        ['Student attendance', pct(r.attendance)],
        ['Class notes written', pct(r.notes)],
        ['Online classes recorded', pct(r.recorded)],
        ['Student rating', r.rating === null ? '—' : `${r.rating} / 5 (${r.ratings} rating${r.ratings === 1 ? '' : 's'})`],
        ['Class health', r.health === null ? '—' : `${r.health} / 100`],
      ],
    ),
  };
}

export type InviteKind = 'new' | 'moved' | 'cancelled';

/**
 * The email around a class's calendar invite (lib/class-invite.ts), to the batch's teacher and
 * families: a new class, a class moved from `was`, or a cancelled one. Subjects follow Google
 * Calendar's ("Invitation: …", "Updated invitation: …", "Cancelled: …").
 */
export function classInviteEmail(
  kind: InviteKind,
  c: { batch: string; at: Date; topic: string | null; link: string; place?: string | null; was?: Date | null },
) {
  const what = c.topic?.startsWith('Test:') ? 'test' : 'class';
  const topic = c.topic?.replace(/^Test:\s*/, '') || null;
  const when = `${istDate(c.at)}, ${istTime(c.at)} (IST)`;
  const subject = `${{ new: 'Invitation', moved: 'Updated invitation', cancelled: 'Cancelled' }[kind]}: ${c.batch} @ ${when}`;
  const line = {
    new: `A ${what} has been scheduled. This email is a calendar invite, so it can go straight into your calendar. The usual reminder will come 30 minutes before.`,
    moved: `This ${what} has moved to a new time. If it is in your calendar, it moves there too. The usual reminder will come 30 minutes before the new time.`,
    cancelled: `This ${what} has been cancelled. If it is in your calendar, it comes off there too.`,
  }[kind];
  const details: [string, string][] = [
    ['Batch', esc(c.batch)],
    ...(kind === 'moved' && c.was ? [['Was', `${istDate(c.was)}, ${istTime(c.was)} (IST)`] as [string, string]] : []),
    [kind === 'moved' ? 'New time' : 'When', kind === 'cancelled' ? `<s>${when}</s>` : `<strong>${when}</strong>`],
    ...(topic ? [['Topic', esc(topic)] as [string, string]] : []),
    ...(kind === 'cancelled' ? [] : [(c.place ? ['Where', esc(c.place)] : ['Join', `<a href="${esc(c.link)}">${esc(c.link)}</a>`]) as [string, string]]),
  ];
  return { subject, html: layout('Dear all,', [line], details) };
}
