import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, FRACTIONS_CLASS } from '../src/components/landing/lessons';
import { classTalk, fractionsClass, translations } from '../src/components/landing/lessons-i18n';

test('each translation keeps the lesson shape: parts, steps, quiz options, answers', () => {
  for (const [lang, parts] of Object.entries(translations)) {
    assert.equal(parts.length, PLAN.length, lang);
    parts.forEach((p, i) => assert.equal(p.steps.length, PLAN[i]!.steps.length, `${lang} part ${i + 1}`));
    const l = fractionsClass(lang as 'hi' | 'hinglish');
    assert.equal(l.steps.length, FRACTIONS_CLASS.steps.length);
    assert.equal(l.key, FRACTIONS_CLASS.key, 'same class key: places, games and checks are shared');
    l.steps.forEach((s, i) => {
      const en = FRACTIONS_CLASS.steps[i]!;
      assert.ok(s.text && s.text !== en.text, `${lang} step ${i} translated`);
      assert.deepEqual(s.pics, en.pics);
      if (en.quiz) {
        assert.equal(s.quiz!.options.length, en.quiz.options.length, `${lang} step ${i} options`);
        assert.equal(s.quiz!.answer, en.quiz.answer);
        assert.notEqual(s.quiz!.hint, en.quiz.hint, `${lang} step ${i} hint translated`);
      }
    });
  }
  assert.match(fractionsClass('hi').steps[1]!.text, /[ऀ-ॿ]/, 'Hindi in Devanagari');
  assert.doesNotMatch(fractionsClass('hinglish').steps[1]!.text, /[ऀ-ॿ]/, 'Hinglish in Roman script');
});

test('the class talk exists in each language', () => {
  for (const lang of ['en', 'hi', 'hinglish'] as const) {
    const t = classTalk(lang);
    assert.equal(t.openers.length, 3);
    assert.deepEqual(Object.keys(t.sorry).sort(), ['error', 'limit', 'off-topic']);
    assert.equal(t.doubt.steps.length, 2);
  }
});

test('every game line in Hindi and Hinglish is whole, in the right script', async () => {
  const { gameLinesIn, roundLinesIn, fractionIn } = await import('../src/lib/fraction-games');
  assert.equal(fractionIn(1, 4, 'hi'), 'एक चौथाई');
  assert.equal(fractionIn(3, 8, 'hi'), 'तीन बटा आठ');
  assert.equal(fractionIn(3, 8, 'hinglish'), 'three eighths');
  for (const lang of ['hi', 'hinglish'] as const) {
    const lines = gameLinesIn(lang);
    assert.ok(lines.length > 60, `${lang}: ${lines.length} lines`);
    for (const l of lines) {
      assert.doesNotMatch(l, /undefined|NaN|\[object/, l);
      if (lang === 'hi') assert.match(l, /[ऀ-ॿ]/, l);
      else assert.doesNotMatch(l, /[ऀ-ॿ]/, l);
    }
  }
  assert.match(roundLinesIn('share', { n: 1, d: 6, pieces: 6 }, 'hinglish').right!, /matlab ek piece\./);
});
