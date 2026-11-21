// In a Google Meet call: records the teacher's own microphone (never the other people in the call)
// and sends it to AlmaED in 1-minute pieces (closing the tab loses at most the last minute). After
// class AlmaED's AI listens to all of it at once, writes the class report and deletes the audio.
// Paused while the teacher is muted in Meet.
// ponytail: "in the call" and "muted" are read from Meet's buttons. If Google renames them, the badge
// stays on "waiting" (or recording carries on through mutes); adjust inCall() / muted() then.

const meetCode = location.pathname.slice(1);
if (/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(meetCode)) start();

function start() {
  const startedAt = Date.now();
  const PIECE_MS = 60e3;
  const waiting = new Map(); // piece start -> base64 audio, until AlmaED has it
  let stream = null;
  let rec = null;
  let status = 'waiting for the class to start';

  const inCall = () => !!document.querySelector('button[aria-label="Leave call" i]');
  const muted = () => !!document.querySelector('button[data-is-muted="true"][aria-label*="microphone" i]');

  // A new recorder per piece, so each piece is a whole audio file.
  function record() {
    const chunks = [];
    const at = Date.now();
    rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 12000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => keep(at, new Blob(chunks, { type: 'audio/webm' }));
    rec.start();
  }

  function keep(at, blob) {
    const reader = new FileReader();
    reader.onload = () => {
      waiting.set(at, String(reader.result).split(',')[1]);
      send();
    };
    reader.readAsDataURL(blob);
  }

  function send() {
    for (const [pieceAt, audio] of waiting) {
      chrome.runtime.sendMessage({ type: 'save', payload: { meetCode, startedAt, pieceAt, audio } }, (r) => {
        if (chrome.runtime.lastError) return;
        if (r?.error) status = r.error;
        else {
          waiting.delete(pieceAt);
          status = `recording your voice, ${r.pieces} saved`;
        }
      });
    }
  }

  async function begin() {
    stream = 'starting';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      record();
      status = 'recording your voice';
    } catch {
      stream = null;
      status = 'allow the microphone for Meet';
    }
  }

  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:12px Arial,sans-serif;background:#9e2259;color:#fff;padding:3px 8px;border-radius:4px;opacity:.85;pointer-events:none';
  setInterval(() => {
    if (!stream && inCall()) begin();
    if (rec) {
      stream.getAudioTracks().forEach((t) => (t.enabled = !muted()));
      // Left the call: send the last piece. Rejoining starts a new one.
      if (!inCall()) {
        rec.stop();
        rec = null;
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    }
    badge.textContent = `AlmaED notes: ${status}${rec && muted() ? ' (muted: paused)' : ''}`;
    if (!badge.isConnected) document.body.append(badge);
  }, 1000);
  setInterval(() => {
    if (!rec) return;
    rec.stop();
    record();
  }, PIECE_MS);
  // Pieces AlmaED didn't get (offline, a slow moment) are sent again.
  setInterval(send, 60e3);
}
