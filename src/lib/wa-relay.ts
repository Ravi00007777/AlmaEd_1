// The two WhatsApp numbers the relay runs on. Teachers message one, parents the other, and
// the relay carries messages between them so neither side ever learns the other's number.
// Everyone shares these two numbers - there is nothing to set up per person.
export const WA_TEACHER_NUMBER = process.env.WA_TEACHER_NUMBER ?? '';
export const WA_STUDENT_NUMBER = process.env.WA_STUDENT_NUMBER ?? '';

const pretty = (n: string) => (n.length === 12 ? `+${n.slice(0, 2)} ${n.slice(2, 7)} ${n.slice(7)}` : n);

// Added to the batch email, because a teacher who is never told the number cannot use the
// relay at all. Returns '' when the numbers are not configured, so the email still sends.
export function whatsappInstructions(role: 'TEACHER' | 'STUDENT'): string {
  const number = role === 'TEACHER' ? WA_TEACHER_NUMBER : WA_STUDENT_NUMBER;
  if (!number) return '';

  const them = role === 'TEACHER' ? "your student's parent" : 'the teacher';
  return `
    <hr>
    <p><strong>Messaging on WhatsApp</strong></p>
    <p>Save <strong>${pretty(number)}</strong> as AlmaEd, and send anything for ${them} to that number.
       We pass it on, and their reply comes back to you the same way.</p>
    <p>Please do not share or ask for phone numbers or email addresses — messages containing them
       are not delivered. Photos and voice notes are not passed on either; send a PDF instead.</p>`;
}
