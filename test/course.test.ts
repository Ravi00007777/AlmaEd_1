import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonLocks, youtubeId } from '../src/lib/course';

test('youtubeId: the usual link shapes, and nothing else', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?t=4',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ',
    'dQw4w9WgXcQ',
  ])
    assert.equal(youtubeId(url), 'dQw4w9WgXcQ', url);
  assert.equal(youtubeId('https://evil.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeId('hello'), null);
});

test('lessonLocks: all open, in order, or days apart', () => {
  const now = new Date('2026-11-21T12:00:00Z');
  const done = (d: number) => ({ doneAt: new Date(now.getTime() - d * 864e5) });
  const notDone = { doneAt: null };
  assert.deepEqual(lessonLocks([notDone, notDone], null, now), [null, null]);
  assert.deepEqual(lessonLocks([notDone, notDone, notDone], 0, now), [null, 'after', 'after']);
  assert.deepEqual(lessonLocks([done(1), notDone, notDone], 0, now), [null, null, 'after']);
  assert.deepEqual(lessonLocks([done(3), done(1), notDone], 2, now), [null, null, new Date(now.getTime() + 864e5)]);
});
