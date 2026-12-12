import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docText } from '../src/lib/gemini-notes';

test('docText: a Docs API document as plain text, paragraphs and tables in order', () => {
  const p = (t: string) => ({ paragraph: { elements: [{ textRun: { content: t } }] } });
  const doc = {
    body: {
      content: [
        { sectionBreak: {} },
        p('Summary\n'),
        p('Adidev worked through conic sections.\n'),
        { table: { tableRows: [{ tableCells: [{ content: [p('Next steps\n')] }, { content: [p('Practice 10 problems\n')] }] }] } },
        p('\n\n\n'),
        p('Details\n'),
      ],
    },
  };
  assert.equal(docText(doc), 'Summary\nAdidev worked through conic sections.\nNext steps\n\nPractice 10 problems\n\nDetails');
  assert.equal(docText(null), '');
  assert.equal(docText({}), '');
});
