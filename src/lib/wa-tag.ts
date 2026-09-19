// How a teacher picks one student on WhatsApp: "#rahul homework done?". Typed by hand on a
// phone, so tags are lowercase, short, and clear of the relay's own keywords. Lives here
// rather than in a server-actions file, where every export must be an async function.

const RESERVED = ['result', 'list'];

export function normaliseTag(raw: string | undefined, name: string): string {
  const tag = (raw || name.split(/\s+/)[0]).toLowerCase().replace(/^#/, '');
  if (!/^[a-z0-9_-]{1,20}$/.test(tag)) throw new Error('Tag must be 1-20 letters, digits, - or _');
  if (RESERVED.includes(tag)) throw new Error(`#${tag} is reserved; pick another tag`);
  return tag;
}
