// The wording of AlmaEd's class emails, in the team's own warm style ("Greetings of the day!",
// signed "Team AlmaED"). Each email is written for one reader: a student's family gets their
// child's name, the teacher gets their own version, and neither sees the other's details.

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const IST = { timeZone: 'Asia/Kolkata' } as const;
export const istTime = (d: Date) =>
  d.toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit' }).toUpperCase();
export const istDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { ...IST, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const possessive = (name: string) => `${name}${name.endsWith('s') ? '’' : '’s'}`;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

// Plain, readable HTML: one paragraph per line of the message, the Meet link as a button-like link.
function layout(lines: string[], link?: string) {
  const body = lines.map((l) => `<p style="margin:0 0 14px">${l}</p>`).join('');
  const meet = link
    ? `<p style="margin:0 0 14px"><strong>Google Meet:</strong><br><a href="${esc(link)}">${esc(link)}</a></p>`
    : '';
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2937;max-width:560px">${body}${meet}<p style="margin:18px 0 0">Regards,<br><strong>Team AlmaED</strong></p></div>`;
}

type Reminder = { at: Date; topic: string | null; link: string };

/** The reminder a few hours before a class or test, for one student's family. */
export function studentReminder(student: string, r: Reminder) {
  const isTest = r.topic?.startsWith('Test:') ?? false;
  const what = isTest ? 'test' : 'class';
  const name = esc(firstName(student));
  const topic = r.topic ? esc(r.topic.replace(/^Test:\s*/, '')) : '';
  return {
    subject: `🔔 ${isTest ? 'Test' : 'Class'} Reminder: ${firstName(student)} at ${istTime(r.at)} (IST) today`,
    html: layout(
      [
        `<strong>🔔 ${isTest ? 'Test' : 'Class'} Reminder</strong>`,
        'Dear Sir/Ma’am,',
        'Greetings of the day! 🌸',
        `Just a gentle reminder that ${possessive(name)} ${what} is scheduled to begin at <strong>${istTime(r.at)} (IST) today</strong>${topic ? `. Topic: <strong>${topic}</strong>` : ''}.`,
        isTest
          ? `Please make sure ${name} joins on time with a pen, paper and a quiet place to write. All the best! 🍀`
          : `Looking forward to seeing ${name} in the session! 📚✨`,
      ],
      r.link,
    ),
  };
}

/** The same reminder for the teacher, naming their students. */
export function teacherReminder(teacher: string, students: string[], r: Reminder) {
  const isTest = r.topic?.startsWith('Test:') ?? false;
  const who = students.map((s) => esc(firstName(s))).join(', ');
  const topic = r.topic ? esc(r.topic.replace(/^Test:\s*/, '')) : '';
  return {
    subject: `🔔 ${isTest ? 'Test' : 'Class'} Reminder: ${istTime(r.at)} (IST) today`,
    html: layout(
      [
        `<strong>🔔 ${isTest ? 'Test' : 'Class'} Reminder</strong>`,
        `Dear ${esc(firstName(teacher))},`,
        'Greetings of the day! 🌸',
        `Just a gentle reminder that your ${isTest ? 'test' : 'class'}${who ? ` with ${who}` : ''} is scheduled to begin at <strong>${istTime(r.at)} (IST) today</strong>${topic ? `. Topic: <strong>${topic}</strong>` : ''}.`,
        'Thank you for your time and guidance! 📚✨',
      ],
      r.link,
    ),
  };
}

/** Sent when a student is added to a new batch, to the student's family. */
export function studentWelcome(student: string, batch: string, scheduleNote: string | null, link: string) {
  const name = esc(firstName(student));
  return {
    subject: `Welcome to AlmaED: ${firstName(student)}’s classes`,
    html: layout(
      [
        'Dear Sir/Ma’am,',
        'Greetings of the day! 🌸',
        `We’re delighted to welcome ${name} to AlmaED! ${possessive(name)} classes (<strong>${esc(batch)}</strong>) will be held on Google Meet${scheduleNote ? `, <strong>${esc(scheduleNote)}</strong>` : ''}. You’ll get a reminder email before every class.`,
        `We’re looking forward to having ${name} in the sessions and beginning a great learning journey together! 📚✨`,
      ],
      link,
    ),
  };
}

/** Sent to the teacher when a new batch is set up for them. */
export function teacherWelcome(teacher: string, students: string[], batch: string, scheduleNote: string | null, link: string) {
  const who = students.map((s) => esc(firstName(s))).join(', ');
  return {
    subject: `New batch: ${batch}`,
    html: layout(
      [
        `Dear ${esc(firstName(teacher))},`,
        'Greetings of the day! 🌸',
        `A new batch, <strong>${esc(batch)}</strong>${who ? `, with ${who}` : ''}, has been set up for you${scheduleNote ? ` (<strong>${esc(scheduleNote)}</strong>)` : ''}. Every class uses this Google Meet link, and you’ll get a reminder before each one.`,
        'Thank you, and wishing you a great start! 📚✨',
      ],
      link,
    ),
  };
}
