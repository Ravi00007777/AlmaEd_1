// Who a demo class is with, in one shape: its demo teacher, and its student, whether an existing
// account (studentId) or someone new typed in by admin (the student* fields). Used by the admin
// Demo classes tab and the reminder job.
type Person = { name: string; email: string; altEmails: string[]; phone: string | null; parentPhone: string | null };
type DemoRow = {
  teacher: { name: string; email: string | null; phone: string | null };
  student: Person | null;
  studentName: string | null;
  studentEmail: string | null;
  studentPhone: string | null;
  parentPhone: string | null;
};

export function demoPeople(d: DemoRow) {
  const s = d.student;
  return {
    teacher: { name: d.teacher.name, emails: d.teacher.email ? [d.teacher.email] : [], phone: d.teacher.phone },
    student: s
      ? { name: s.name, emails: [s.email, ...s.altEmails], phone: s.phone, parentPhone: s.parentPhone }
      : { name: d.studentName ?? 'Student', emails: d.studentEmail ? [d.studentEmail] : [], phone: d.studentPhone, parentPhone: d.parentPhone },
  };
}

export const DEMO_INCLUDE = {
  teacher: true,
  student: { select: { name: true, email: true, altEmails: true, phone: true, parentPhone: true } },
} as const;
