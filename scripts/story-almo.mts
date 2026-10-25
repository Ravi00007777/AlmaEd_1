// Almo, the class's mascot, as still SVG files for the story videos (videos/<id>/assets/almo-<mood>.svg):
// the same drawing as the site (src/components/landing/almo.tsx), so the films star the real character.
// Run: npx tsx scripts/story-almo.mts videos/fractions-part-1/assets
import { writeFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AlmoMood } from '../src/components/landing/almo';

// The site's JSX is compiled by Next; run through tsx it is classic React.createElement, so React
// must be global before the component loads.
(globalThis as { React?: typeof React }).React = React;
const { Almo } = await import('../src/components/landing/almo');

const dir = process.argv[2] ?? 'videos/fractions-part-1/assets';
const poses: [string, AlmoMood, boolean][] = [
  ['hello', 'hello', false],
  ['wave', 'hello', true],
  ['yay', 'yay', false],
  ['hmm', 'hmm', false],
];
for (const [name, mood, waving] of poses) {
  const svg = renderToStaticMarkup(React.createElement(Almo, { view: "full", mood, waving })).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  writeFileSync(`${dir}/almo-${name}.svg`, svg);
}
console.log(`${poses.length} poses written to ${dir}`);
