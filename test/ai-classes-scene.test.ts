import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyScene, Beat, boardBefore, emptyBoard, sentences, validScene } from '../src/lib/ai-classes/scene';
import { CLASSES, clipTexts } from '../src/lib/ai-classes/lesson';

test('only the fixed scene commands, in range, are kept', () => {
  const raw = [
    { cmd: 'show_fraction_bar', n: 3, d: 4 },
    { cmd: 'show_circle_fraction', n: 1, d: 0 }, // no zero parts
    { cmd: 'show_number_line', min: 0, max: 1, marks: ['1/2', '3/4'] },
    { cmd: 'show_number_line', min: 2, max: 1, marks: [] }, // backwards
    { cmd: 'write_step', text: '<script>alert(1)</script> and a lot more text than fits' }, // too long
    { cmd: 'eval', code: 'x' },
    { cmd: 'show_equivalent_ladder', n: 1, d: 2, k: 3 },
    { cmd: 'show_fraction_bar', n: 50, d: 4 }, // more than 3 wholes
    'clear',
    { cmd: 'highlight', termId: 'numerator' },
    { cmd: 'highlight', termId: 'body' },
  ];
  assert.deepEqual(validScene(raw).map((c) => c.cmd), ['show_fraction_bar', 'show_number_line', 'show_equivalent_ladder', 'highlight']);
  assert.deepEqual(validScene('nope'), []);
});

test('beats keep to 3 sentences, cues point at real sentences and commands, checks have their answer', () => {
  const ok = { id: 'a-1', topic: 'a', speech: 'One. Two. Three.', scene: [{ cmd: 'clear' }], cues: [{ at: 2, scene: 0 }], reviewStatus: 'draft' };
  assert.ok(Beat.safeParse(ok).success);
  assert.ok(!Beat.safeParse({ ...ok, speech: 'One. Two. Three. Four.' }).success);
  assert.ok(!Beat.safeParse({ ...ok, cues: [{ at: 3, scene: 0 }] }).success);
  assert.ok(!Beat.safeParse({ ...ok, check: { prompt: '?', answer: '1/2', hint: 'h', options: ['1/3', '2/3'] } }).success);
  assert.deepEqual(sentences('Half is 1/2. Is it? Yes!'), ['Half is 1/2.', 'Is it?', 'Yes!']);
});

test('the board: clear empties it, pictures and steps scroll, and a beat starts from the earlier beats', () => {
  let b = emptyBoard();
  for (const c of validScene([{ cmd: 'show_fraction_bar', n: 1, d: 2 }, { cmd: 'show_circle_fraction', n: 1, d: 4 }, { cmd: 'show_circle_fraction', n: 2, d: 4 }])) b = applyScene(b, c);
  assert.deepEqual(b.drawings.map((d) => d.cmd === 'show_circle_fraction' && d.n), [1, 2]);
  assert.deepEqual(applyScene(b, { cmd: 'clear' }), emptyBoard());
  const beats = [{ scene: validScene([{ cmd: 'write_step', text: 'a' }]) }, { scene: validScene([{ cmd: 'write_step', text: 'b' }]) }, { scene: [] }];
  assert.deepEqual(boardBefore(beats, 2).steps.map((s) => s.text), ['a', 'b']);
  assert.deepEqual(boardBefore(beats, 0), emptyBoard());
});

test('every class has narration for every beat, check, hint and line, timed sentence by sentence', () => {
  for (const c of CLASSES) {
    for (const [id, text] of Object.entries(clipTexts(c.lesson))) {
      const clip = c.narration.clips[id];
      assert.ok(clip, `${c.id}: no narration for ${id} (run scripts/generate-narration.ts)`);
      assert.equal(clip.text, text, `${c.id}: narration of ${id} is out of date`);
      assert.equal(clip.sentences.length, sentences(text).length, id);
    }
    assert.equal(new Set(c.lesson.beats.map((b) => b.id)).size, c.lesson.beats.length, 'beat ids are unique');
  }
});
