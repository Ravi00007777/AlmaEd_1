// In a Google Meet call: turns on live captions, keeps what they say, and sends it to AlmaED every
// 30 seconds (the whole list each time). Speakers are saved as Teacher (Meet's "You") and
// Student, Student 2…, so nobody's name leaves this computer.
// ponytail: Meet's captions have no API, so this reads the page. If Google changes the caption
// layout, captions stop being found and the badge says so; adjust findBlocks() then.

const meetCode = location.pathname.slice(1);
if (/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(meetCode)) start();

function start() {
  const startedAt = Date.now();
  const lines = []; // { s: speaker label, t: text }
  const lineOf = new WeakMap(); // caption block on the page -> its index in lines
  const labels = new Map(); // speaker name in Meet -> Teacher / Student / Student 2
  let lastSent = '';
  let status = 'waiting for the class to start';
  let triedCaptions = false;

  const label = (name) => {
    if (/^you$/i.test(name)) return 'Teacher';
    if (!labels.has(name)) labels.set(name, labels.size ? `Student ${labels.size + 1}` : 'Student');
    return labels.get(name);
  };

  // Meet keeps one block per speaker turn: an avatar, the name, then the words so far.
  function findBlocks() {
    const region = [...document.querySelectorAll('[role="region"]')].find((r) => /caption/i.test(r.getAttribute('aria-label') || ''));
    if (!region) return null;
    return [...region.querySelectorAll('img')].map((img) => {
      let block = img;
      while (block.parentElement && block.parentElement !== region && block.parentElement.querySelectorAll('img').length === 1) block = block.parentElement;
      return block;
    });
  }

  // Meet rewrites a caption as it hears more, and drops the start of a long one.
  function merge(old, now) {
    if (!old || now.includes(old)) return now;
    const tail = old.slice(-2000);
    for (let k = Math.min(tail.length, now.length); k > 20; k--) if (tail.endsWith(now.slice(0, k))) return old + now.slice(k);
    return old.length > now.length + 40 ? `${old} ${now}` : now;
  }

  function read() {
    const blocks = findBlocks();
    if (!blocks) {
      // Turn captions on once, when the call's controls are there.
      // Older Meet: "Turn on captions". Now: "Captions and translation", a toggle with aria-pressed.
      const btn = [...document.querySelectorAll('button[aria-label]')].find((b) => /^(turn on captions|captions and translation)$/i.test(b.getAttribute('aria-label')) && b.getAttribute('aria-pressed') !== 'true');
      if (btn && !triedCaptions) { triedCaptions = true; btn.click(); }
      if (btn) status = 'turn on captions (CC) to save notes';
      return;
    }
    for (const block of blocks) {
      const parts = block.innerText.split('\n').map((x) => x.trim()).filter(Boolean);
      if (parts.length < 2) continue;
      const text = parts.slice(1).join(' ');
      if (lineOf.has(block)) {
        const line = lines[lineOf.get(block)];
        line.t = merge(line.t, text);
      } else {
        lineOf.set(block, lines.push({ s: label(parts[0]), t: text }) - 1);
      }
    }
    if (status.startsWith('waiting') || status.startsWith('turn on')) status = 'saving captions';
  }

  function send() {
    const body = JSON.stringify(lines);
    if (!lines.length || body === lastSent) return;
    chrome.runtime.sendMessage({ type: 'save', payload: { meetCode, startedAt, lines } }, (r) => {
      if (chrome.runtime.lastError) return;
      if (r?.error) status = r.error;
      else { lastSent = body; status = `saved ${r.saved} lines`; }
    });
  }

  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:12px Arial,sans-serif;background:#9e2259;color:#fff;padding:3px 8px;border-radius:4px;opacity:.85;pointer-events:none';
  setInterval(() => {
    read();
    badge.textContent = `AlmaED notes: ${status} (${lines.length} heard)`;
    if (!badge.isConnected) document.body.append(badge);
  }, 1000);
  // First save soon, so a teacher sees straight away whether AlmaED found the class.
  setTimeout(send, 10e3);
  setInterval(send, 30e3);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && send());
  addEventListener('pagehide', send);
}
