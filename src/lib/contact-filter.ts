// Blocks email addresses and phone-number-shaped digit runs in doubt chat
// text — teachers and students are meant to coordinate entirely through
// the platform, never exchange direct contact details (see
// ARCHITECTURE.md's privacy rule). This is a heuristic on plain text only;
// it can't inspect image attachments.

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_CANDIDATE_REGEX = /\d[\d\-\s().]{5,}\d/g;
const MIN_PHONE_DIGITS = 7;

export function containsContactInfo(text: string): boolean {
  if (EMAIL_REGEX.test(text)) return true;

  const candidates = text.match(PHONE_CANDIDATE_REGEX) ?? [];
  return candidates.some((candidate) => candidate.replace(/\D/g, '').length >= MIN_PHONE_DIGITS);
}

// Fees and payments are between the family and AlmaEd, never teacher and student, so doubt chat
// blocks them in both directions. Same word list as the WhatsApp relay (almaed src/redact.js).
// ponytail: keyword list; "pay", "paid", "rs" and "₹" are left out because they turn up in maths
// word problems. Add words here (and in the relay) as real payment messages slip through.
const PAYMENT_REGEX =
  /\b(?:fees?|payments?|upi|g-?pay|google ?pay|phone ?pe|paytm|bhim|ifsc|bank (?:account|details|transfer)|account (?:number|no)|a\/c|refund|transaction|send money|qr code)\b/i;
// A UPI ID: like an email but with no dot after the @ ("diya@okaxis", "98765@ybl").
const UPI_ID_REGEX = /[\w.-]{2,}@[a-z]{2,}\b(?!\.)/i;

export function containsPaymentTalk(text: string): boolean {
  return PAYMENT_REGEX.test(text) || UPI_ID_REGEX.test(text);
}
