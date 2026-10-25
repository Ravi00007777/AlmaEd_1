// A recorded line's silences: the longest pause inside the speech and the silence after it, in
// seconds, from a 16-bit PCM WAV. Gemini's "young explorer" style sometimes waits 2-3 s mid-line
// ("... one half. [silence] Each hop ..."), which a child hears as the teacher stopping; the
// voice recorder (scripts/teacher-voices.ts) records such a line again.
export function pauses(wav: Buffer, threshold = 0.02, frameSec = 0.05) {
  let rate = 24000;
  let channels = 1;
  let data = wav.subarray(44);
  // Find the fmt and data chunks rather than assuming a 44-byte header.
  for (let i = 12; i + 8 <= wav.length; ) {
    const id = wav.toString('ascii', i, i + 4);
    const size = wav.readUInt32LE(i + 4);
    if (id === 'fmt ') {
      channels = wav.readUInt16LE(i + 10);
      rate = wav.readUInt32LE(i + 12);
    }
    if (id === 'data') {
      data = wav.subarray(i + 8, Math.min(wav.length, i + 8 + size));
      break;
    }
    i += 8 + size + (size % 2);
  }
  const step = 2 * channels;
  const frame = Math.max(1, Math.round(rate * frameSec));
  const loud: boolean[] = [];
  for (let s = 0; s + frame * step <= data.length; s += frame * step) {
    let sum = 0;
    for (let j = 0; j < frame; j++) {
      const v = data.readInt16LE(s + j * step) / 32768;
      sum += v * v;
    }
    loud.push(Math.sqrt(sum / frame) > threshold);
  }
  const first = loud.indexOf(true);
  const last = loud.lastIndexOf(true);
  if (first < 0) return { inside: Infinity, after: 0, speech: 0 };
  let longest = 0;
  let run = 0;
  for (let i = first; i <= last; i++) {
    run = loud[i] ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  return { inside: longest * frameSec, after: (loud.length - 1 - last) * frameSec, speech: (last - first + 1) * frameSec };
}
