// Every frame, no rendering: is a caption over a face, or a face out of the picture?
//   node tools/audit.mjs
import { openFilm } from './browser.mjs';
import { SHOTS } from '../src/timeline.js';

const { page, close } = await openFilm({ quiet: true });
try {
  const found = await page.evaluate(() => window.film.audit());
  const groups = new Map();
  for (const f of found) {
    const key = `${f.id}  ${f.text}`;
    const g = groups.get(key) ?? { from: f.t, to: f.t, n: 0 };
    g.to = f.t;
    g.n++;
    groups.set(key, g);
  }
  for (const [key, g] of groups) console.log(`${key.padEnd(48)} ${g.n} frames, ${g.from}-${g.to} s`);
  console.log(groups.size ? `${groups.size} kind(s) of clash across ${SHOTS.length} shots` : 'no caption covers a face in any frame');
} finally {
  await close();
}
