// Who hears about a batch's classes (shared calendar and reminder emails): the addresses admin
// typed on the batch page, or else the accounts' own emails (main + extra).

type Person = { email: string; altEmails: string[]; isActive?: boolean };
type BatchEmails = {
  teacherEmails: string[];
  familyEmails: string[];
  teacher: Person;
  students: { student: Person }[];
};

const clean = (list: string[]) => [...new Set(list.map((e) => e.trim().toLowerCase()).filter(Boolean))];
const ofPeople = (people: Person[]) => clean(people.filter((p) => p.isActive !== false).flatMap((p) => [p.email, ...p.altEmails]));

export function batchEmails(b: BatchEmails) {
  return {
    teacher: b.teacherEmails.length ? clean(b.teacherEmails) : ofPeople([b.teacher]),
    family: b.familyEmails.length ? clean(b.familyEmails) : ofPeople(b.students.map((s) => s.student)),
  };
}

/**
 * Someone other than the batch's teacher marked as taking the class (the batch page's "Taken by"):
 * they get its reminders and invites too, at their own account's addresses. null if nobody else.
 */
export const substituteOf = <T extends Person & { id: string }>(cls: { takenBy: T | null; batch: { teacherId: string } }) =>
  cls.takenBy && cls.takenBy.id !== cls.batch.teacherId && cls.takenBy.isActive !== false ? cls.takenBy : null;
export const ownEmails = (p: Person) => ofPeople([p]);

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
/** "a@x.com, b@y.com" or one per line -> list, or the first entry that isn't an email address. */
export function parseEmails(text: string): { emails: string[] } | { bad: string } {
  const parts = clean(text.split(/[\s,;]+/));
  const bad = parts.find((p) => !EMAIL.test(p));
  return bad ? { bad } : { emails: parts };
}
