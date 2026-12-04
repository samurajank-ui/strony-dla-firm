// Buduje przykładowe strony do podglądu offline: dist/przyklad-*.html
import { mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { renderStrona } from '../src/templates/render.js';
import { PRZYKLADY } from '../test/dane.js';

mkdirSync('dist', { recursive: true });
cpSync('public/fonts', 'dist/fonts', { recursive: true });
for (const [nazwa, { strona, ctx }] of Object.entries(PRZYKLADY)) {
  const out = String(renderStrona(strona, ctx)).replaceAll('/fonts/', 'fonts/');
  writeFileSync(`dist/przyklad-${nazwa}.html`, out);
  console.log(nazwa, (Buffer.byteLength(out) / 1024).toFixed(1) + ' KB');
}
