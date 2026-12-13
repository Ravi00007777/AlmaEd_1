import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinLabel, platformOf } from '../src/lib/platform';
import { vttText, zoomMeetingId } from '../src/lib/zoom-notes';

test('platformOf: a zoom.us link is Zoom; otherwise the batch field, Google Meet by default', () => {
  assert.equal(platformOf({ meetLink: 'https://us05web.zoom.us/j/81234567890?pwd=abc' }), 'zoom');
  assert.equal(platformOf({ meetLink: 'https://meet.google.com/abc-defg-hij' }), 'google_meet');
  assert.equal(platformOf({ platform: 'zoom', meetLink: 'https://meet.google.com/abc-defg-hij' }), 'zoom');
  assert.equal(platformOf({}), 'google_meet');
  assert.equal(joinLabel('zoom'), 'Join on Zoom');
  assert.equal(joinLabel('google_meet'), 'Join on Google Meet');
});

test('zoomMeetingId: the meeting id of a Zoom join link, none for anything else', () => {
  assert.equal(zoomMeetingId('https://us05web.zoom.us/j/81234567890?pwd=abc'), '81234567890');
  assert.equal(zoomMeetingId('https://zoom.us/j/123456789'), '123456789');
  assert.equal(zoomMeetingId('https://meet.google.com/abc-defg-hij'), null);
  assert.equal(zoomMeetingId('https://evil.example/zoom.us/j/123456789'), null);
  assert.equal(zoomMeetingId(null), null);
});

test('vttText: a Zoom transcript as its spoken lines', () => {
  const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:04.000\nRishabh: Today we do conic sections.\n\n2\n00:00:05.000 --> 00:00:07.000\nAdidev: What is a parabola?\n';
  assert.equal(vttText(vtt), 'Rishabh: Today we do conic sections.\nAdidev: What is a parabola?');
});
