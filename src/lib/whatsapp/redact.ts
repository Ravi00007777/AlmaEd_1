// Pure helpers: phone <-> JID conversion and stripping contact details out of
// relayed text. The platform's rule is that teachers and parents never learn
// each other's number, so this runs on every message before it is relayed.
// `src/lib/contact-filter.ts` answers "does this text contain contact info?"
// for the dashboard, which rejects such a message outright; WhatsApp can't
// reject usefully (the sender keeps typing), so here it is removed instead.

const PHONE = /\+?\d(?:[\s\-.()]*\d){9,}/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const WA_LINK = /(?:https?:\/\/)?(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\/\S*/gi;
const JID = /\d+(?::\d+)?@(?:s\.whatsapp\.net|lid|c\.us)/gi;
const MARK = /\[(?:number|email|link) removed\]/g;

// flagged = something was removed AND nothing meaningful is left, i.e. the
// message was only contact details, so there is nothing worth relaying.
export function redact(input: string | null | undefined): { text: string; flagged: boolean } {
  const raw = String(input ?? '');
  const text = raw
    .replace(JID, '[number removed]')
    .replace(WA_LINK, '[link removed]')
    .replace(EMAIL, '[email removed]')
    .replace(PHONE, '[number removed]');
  const leftover = text.replace(MARK, '').replace(/[\s\p{P}\p{S}]/gu, '');
  return { text, flagged: text !== raw && leftover === '' };
}

const matches = (re: RegExp, s: string) => {
  re.lastIndex = 0;
  return re.test(s);
};

// Last line of defence on every outbound message: never a payment email next
// to a phone number, which is what a scam handover would look like.
export function assertSafeOutbound(text: string | null | undefined): void {
  const s = String(text ?? '');
  if (matches(EMAIL, s) && (matches(PHONE, s) || matches(JID, s))) {
    throw new Error('Refusing to send: outbound text contains both an email and a phone number');
  }
}

// "98765 43210" / "919876543210" / a JID -> "919876543210@s.whatsapp.net".
// Returns null rather than throwing: most callers have a half-filled phone
// field and just want to know whether WhatsApp can reach this person.
export function toJid(value: string | null | undefined, countryCode = '91'): string | null {
  let digits = String(value ?? '').split('@')[0]!.split(':')[0]!.replace(/\D/g, '');
  if (digits.length === 10 && countryCode) digits = countryCode + digits;
  if (digits.length < 11 || digits.length > 15) return null;
  return `${digits}@s.whatsapp.net`;
}
