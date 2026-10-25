/** "Good morning, Ravi": by the hour in India (IST), with the first name only. */
export function greeting(name: string | null | undefined, now = new Date()) {
  const hour = (now.getUTCHours() + now.getUTCMinutes() / 60 + 5.5) % 24;
  const part = hour < 5 ? 'Good evening' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}
