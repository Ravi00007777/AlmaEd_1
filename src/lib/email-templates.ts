// The wording of AlmaED's class emails: plain, courteous and signed by the team, like a letter
// from a coaching institute, with no emoji. Each email goes to one address at a time, so nobody
// sees who else received it.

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
    p(greeting) +
    lines.map(p).join('') +
    `<table style="border-collapse:collapse;margin:0 0 16px;font-size:15px">${table}</table>` +
    p('If you have any questions, simply reply to this email.') +
    `<p style="margin:20px 0 0">Warm regards,<br>Team AlmaED<br><span style="color:#6b7280">+91 73630 88804 | almaed021@gmail.com</span></p>` +
    `</div>`
  );
}

type Reminder = { at: Date; topic: string | null; link: string };

function details(r: Reminder): [string, string][] {
  const topic = r.topic?.replace(/^Test:\s*/, '');
  return [
    ['Date', istDate(r.at)],
    ['Time', `${istTime(r.at)} (IST)`],
    ...(topic ? ([['Topic', esc(topic)]] as [string, string][]) : []),
    ['Google Meet', `<a href="${esc(r.link)}">${esc(r.link)}</a>`],
  ];
}

/** The reminder 3 hours before a class or test, for the student's family. */
export function familyReminder(students: string[], r: Reminder) {
  const isTest = r.topic?.startsWith('Test:') ?? false;
  const what = isTest ? 'test' : 'class';
  const who = esc(names(students)) || 'your child';
  return {
    subject: `Reminder: ${names(students) ? `${names(students)}'s ` : ''}${what} today at ${istTime(r.at)} (IST)`,
    html: layout(
      'Dear Parent,',
      [
        `This is a reminder that ${who}’s ${what} is scheduled for today at ${istTime(r.at)} (IST).`,
        isTest
          ? `Please ensure ${who} joins a few minutes early, with a pen, paper and a quiet place to write.`
          : `Please ensure ${who} joins a few minutes early from a quiet place with a stable internet connection.`,
      ],
      details(r),
    ),
  };
}

/** The same reminder for the teacher, naming their students. */
export function teacherReminder(teacher: string, students: string[], r: Reminder) {
  const isTest = r.topic?.startsWith('Test:') ?? false;
  const what = isTest ? 'test' : 'class';
  return {
    subject: `Reminder: ${what}${students.length ? ` with ${names(students)}` : ''} today at ${istTime(r.at)} (IST)`,
    html: layout(
      `Dear ${esc(firstName(teacher))},`,
      [
        `This is a reminder that your ${what}${students.length ? ` with ${esc(names(students))}` : ''} is scheduled for today at ${istTime(r.at)} (IST).`,
        'Thank you for your time and guidance.',
      ],
      details(r),
    ),
  };
}

/** Sent to the student's family when a new batch is set up. */
export function studentWelcome(student: string, batch: string, scheduleNote: string | null, link: string) {
  const name = esc(firstName(student));
  return {
    subject: `Welcome to AlmaED: ${firstName(student)}'s classes`,
    html: layout(
      'Dear Parent,',
      [
        `Thank you for choosing AlmaED. We are delighted to welcome ${name} and look forward to working together.`,
        `${name}’s classes will be held online on Google Meet. You will receive a reminder by email three hours before every class.`,
      ],
      [
        ['Batch', esc(batch)],
        ...(scheduleNote ? ([['Schedule', esc(scheduleNote)]] as [string, string][]) : []),
        ['Google Meet', `<a href="${esc(link)}">${esc(link)}</a>`],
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
        `A new batch${students.length ? ` with ${esc(names(students))}` : ''} has been set up for you. Every class uses the Google Meet link below, and you will receive a reminder three hours before each one.`,
        'Thank you, and we wish you a great start.',
      ],
      [
        ['Batch', esc(batch)],
        ...(scheduleNote ? ([['Schedule', esc(scheduleNote)]] as [string, string][]) : []),
        ['Google Meet', `<a href="${esc(link)}">${esc(link)}</a>`],
      ],
    ),
  };
}
