// Deciding who a WhatsApp message is for. Pure functions, no database.
//
// A teacher has many students across many batches, and a parent can have
// several children, so an incoming message is often ambiguous. The rule is
// never to guess: when it isn't clear, nothing is sent and the sender is
// asked. A message going to the wrong family is the one mistake that leaks
// private information.

export type StudentTarget = {
  kind: 'student';
  tag: string;
  batchId: string;
  studentId: string;
  studentName: string;
  batchName: string;
};

export type BatchTarget = {
  kind: 'batch';
  tag: string;
  batchId: string;
  batchName: string;
};

export type Target = StudentTarget | BatchTarget;

export type Routed =
  | { kind: 'send'; target: Target; body: string }
  | { kind: 'ask'; reply: string }
  | { kind: 'list'; reply: string };

const LEADING_TAG = /^\s*#([\w-]+)\s*/;

// Reserved so they can never be mistaken for a student or batch tag.
export const RESERVED_TAGS = ['result', 'list', 'assignment', 'test', 'note'];

export function normalizeTag(value: string, fallbackName: string): string | null {
  const raw = (value || fallbackName.trim().split(/\s+/)[0] || '').toLowerCase().replace(/^#/, '');
  const tag = raw.replace(/[^a-z0-9_-]/g, '');
  if (!tag || tag.length > 20 || RESERVED_TAGS.includes(tag)) return null;
  return tag;
}

const tagList = (targets: Target[]) => targets.map((t) => `#${t.tag}`).join(' or ');

export function listReply(targets: Target[], noun: 'student' | 'child'): string {
  if (targets.length === 0) return `You have no ${noun === 'child' ? 'children' : 'students'} assigned.`;
  const lines = targets.map((t) =>
    t.kind === 'batch'
      ? `#${t.tag} everyone in ${t.batchName}`
      : `#${t.tag} ${t.studentName} (${t.batchName})`,
  );
  return `Your tags:\n${lines.join('\n')}`;
}

/**
 * Picks the target of a message, in this order:
 *  1. a leading #tag — an explicit choice always wins;
 *  2. a swipe-reply to an earlier relayed message — same conversation;
 *  3. the sender's only student thread — nothing to be ambiguous about;
 *  4. otherwise: ask, and send nothing.
 *
 * `repliedTo` is the thread the replied-to message belonged to, looked up by
 * the caller; null means the message replied to nothing we know. A thread the
 * sender no longer has (assignment ended) is refused, never rerouted.
 */
export function route(
  targets: Target[],
  body: string,
  repliedTo: { batchId: string; studentId: string } | null,
  noun: 'student' | 'child',
): Routed {
  if (/^\s*#list\s*$/i.test(body)) return { kind: 'list', reply: listReply(targets, noun) };

  if (targets.length === 0) {
    return { kind: 'ask', reply: `No ${noun} is assigned to you yet. The admin has been notified.` };
  }

  const tagMatch = body.match(LEADING_TAG);
  if (tagMatch) {
    const wanted = tagMatch[1]!.toLowerCase();
    const target = targets.find((t) => t.tag === wanted);
    if (!target) {
      return { kind: 'ask', reply: `No ${noun} or batch has the tag #${wanted}. Use ${tagList(targets)}.` };
    }
    return { kind: 'send', target, body: body.slice(tagMatch[0]!.length) };
  }

  if (repliedTo) {
    const target = targets.find(
      (t) => t.kind === 'student' && t.batchId === repliedTo.batchId && t.studentId === repliedTo.studentId,
    );
    if (target) return { kind: 'send', target, body };
    return { kind: 'ask', reply: 'That conversation has ended, so your message was not sent.' };
  }
  const students = targets.filter((t): t is StudentTarget => t.kind === 'student');
  if (students.length === 1) return { kind: 'send', target: students[0]!, body };

  return { kind: 'ask', reply: `Which ${noun}? Start your message with ${tagList(targets)}.` };
}
