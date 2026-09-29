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

// Fees and payments are between the family and AlmaEd, never teacher and student. Kept in step
// with the WhatsApp relay (almaed src/redact.js).
// ponytail: word lists, not understanding. A message is payment talk if it has a payment word, or
// a money word together with a send/give word ("paise bhej do", "₹500 transfer karo", "টাকা পাঠাও").
// Money words alone ("50 paise ka sikka", "paid Rs 500 for a pen") are left alone: they turn up
// in maths problems. Add words as real payment messages slip through; an AI check if lists can't keep up.
// Word edges are Unicode-aware, since \b only understands English letters.
const words = (alts: string[]) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${alts.join('|')})(?![\\p{L}\\p{M}])`, 'iu');
const SUFFIX = '[\\p{L}\\p{M}]*';
const PAYMENT = words([
  'fees?', 'payments?', 'upi', 'g-?pay', 'google ?pay', 'phone ?pe', 'paytm', 'bhim', 'ifsc',
  'bank (?:account|details|transfer)', 'account (?:number|no)', 'a/c', 'refund', 'transaction', 'send money', 'qr code',
  'फीस', 'शुल्क', 'भुगतान', 'पेमेंट', 'ফি', 'পেমেন্ট',
]);
const MONEY = words([
  'pais[ae]y?', 'paiso', 'pe?ise', 'rupa[iy]?y?e', 'rupaiya', 'rupiy?a', 'rupya', 'rupees?', 'rs\\.?', 'inr', 'money', 'cash', '₹',
  'पैस' + SUFFIX, 'रुपये', 'रुपए', 'रुपया', 'रूपये', 'रूपए', 'रकम', 'টাকা', 'పైసలు', 'డబ్బు' + SUFFIX, 'பணம்', 'காசு', 'ಹಣ',
  'പണം', 'પૈસા', 'રૂપિયા', 'ਪੈਸੇ', 'ਰੁਪਏ', 'پیسے', 'روپے',
]);
const GIVE = words([
  'bhej' + SUFFIX, 'send' + SUFFIX, 'sent', 'transfer' + SUFFIX, 'de ?do', 'de ?dena', 'dijiye', 'dena', 'dene',
  'jama', 'deposit' + SUFFIX, 'chahiye', 'lage?ga', 'lagenge', 'bharo', 'bharna',
  'भेज' + SUFFIX, 'दे ?दो', 'दीजिए', 'देना', 'जमा', 'चाहिए', 'भरो', 'পাঠা' + SUFFIX, 'দাও', 'দিন',
  'அனுப்ப' + SUFFIX, 'கொடு' + SUFFIX, 'పంప' + SUFFIX, 'ఇవ్వ' + SUFFIX, 'ಕಳುಹಿಸ' + SUFFIX, 'ಕೊಡ' + SUFFIX,
  'അയക്ക' + SUFFIX, 'મોકલ' + SUFFIX, 'આપો', 'ਭੇਜ' + SUFFIX, 'بھیج' + SUFFIX, 'دے دو',
]);
// A UPI ID: like an email but with no dot after the @ ("diya@okaxis", "98765@ybl").
const UPI_ID = /[\w.-]{2,}@[a-z]{2,}\b(?!\.)/i;
// strict (a teacher writing): any money word is enough. Teachers have no reason to mention money
// to a student, and a false alarm only costs them a rephrase.
export function containsPaymentTalk(s: string, { strict = false } = {}): boolean {
  return PAYMENT.test(s) || UPI_ID.test(s) || (MONEY.test(s) && (strict || GIVE.test(s)));
}
