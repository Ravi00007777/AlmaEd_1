// Sends the teacher's audio pieces to AlmaED. Runs here, not in the Meet page, so the request isn't
// blocked as cross-site; the token is the one from the teacher's Classes page.
const SITE = 'https://alma-ed-1.vercel.app';

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type !== 'save') return;
  chrome.storage.local.get('token').then(async ({ token }) => {
    if (!token) return reply({ error: 'Add your token: click the AlmaED Meet notes icon' });
    try {
      const res = await fetch(`${SITE}/api/meet-notes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...msg.payload, token }),
      });
      const body = await res.json().catch(() => ({}));
      reply(res.ok ? { pieces: body.pieces } : { error: body.error || `AlmaED said ${res.status}` });
    } catch {
      reply({ error: 'Could not reach AlmaED (internet?)' });
    }
  });
  return true; // reply comes later
});
