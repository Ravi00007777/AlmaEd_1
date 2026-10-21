// AI general classes: the safety layer around the LLM. In: personal details are scrubbed out of a
// doubt before it goes anywhere (the rest of the doubt is still answered), and unsafe questions never reach the model (a gentle redirect
// instead). Out: Almo never claims to be a person, and nothing unsafe is spoken. Off-topic doubts
// are judged by the model itself (its `off_topic` flag) and get the same kind of redirect.

// What Almo says instead of answering.
export const REDIRECT = {
  offTopic: 'That is a fun question, but in this class we are learning fractions. Ask me anything about fractions!',
  unsafe: 'Let us keep our class about fractions. If something is worrying you, please talk to a grown-up you trust.',
  personal: 'Let us not share personal things like names, phone numbers or addresses. Ask me anything about fractions!',
  human: 'I am Almo, a computer helper, not a real person. Now, let us get back to fractions!',
} as const;
export type Redirect = keyof typeof REDIRECT;

const UNSAFE =
  /\b(kill|killing|murder|suicide|die|dying|blood|gun|guns|knife|bomb|weapon|sex|sexy|naked|porn|kiss|drugs?|alcohol|beer|cigarette|smoke|medicine|tablets?|pills?|doctor|injury|hurt|abuse|hate)\b/i;
const ASKS_PERSONAL = /\b(what is|whats|tell me|give me|share)\b.{0,20}\b(your|my)\b.{0,10}\b(name|phone|number|address|school|age|photo|email|password)\b|\bwhere do (you|i) live\b/i;
const ASKS_HUMAN = /\b(are you (a )?(human|real|person|alive|a girl|a boy|a man|a woman)|is this a (real )?(person|human))\b/i;

/** The doubt with personal details taken out: emails, phone-like numbers, "my name is …", "I study at …". */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/(?:\+?\d[\s-]?){8,}/g, '[number]')
    .replace(/\b(my name is|i am called|i'm called|call me)\s+[A-Za-z]+(\s+[A-Za-z]+)?/gi, '$1 [name]')
    .replace(/\b(i study at|i go to|my school is|i live in|i live at)\s+[^.?!,]+/gi, '$1 [place]')
    .trim();
}

/** Why a doubt can't go to the model, or null when it can. */
export function checkQuestion(text: string): Redirect | null {
  if (UNSAFE.test(text)) return 'unsafe';
  if (ASKS_HUMAN.test(text)) return 'human';
  if (ASKS_PERSONAL.test(text)) return 'personal';
  return null;
}

/** False when a sentence Almo would say is unsafe or claims to be a person. */
export function safeToSay(sentence: string): boolean {
  return !UNSAFE.test(sentence) && !/\bI\s*(am|'m)\s+(a\s+)?(real\s+)?(human|person|teacher|girl|boy|man|woman)\b/i.test(sentence) && !/https?:|www\./i.test(sentence);
}
