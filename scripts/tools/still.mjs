// Stills and contact sheets.
//   node tools/still.mjs s01 s02        one full-size PNG per shot (out/stills)
//   node tools/still.mjs 12.4 30.1      full-size PNG at those times
//   node tools/still.mjs --sheet name s01 s02 ...   grid; --times n samples n moments per shot
import { openFilm } from './browser.mjs';
import { SHOTS } from '../src/timeline.js';

const args = process.argv.slice(2);
const flag = (name, def) => {
  const i = args.indexOf(name);
  if (i < 0) return def;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const sheet = flag('--sheet', null);
const times = Number(flag('--times', 1));
const at = flag('--at', null);
const cols = Number(flag('--cols', 4));
const width = Number(flag('--width', 360));
const samples = Number(flag('--samples', sheet ? 8 : 16));
const wanted = args.length ? args : SHOTS.map((s) => s.id);

const items = [];
for (const a of wanted) {
  if (/^s\d\d$/.test(a)) {
    const s = SHOTS.find((x) => x.id === a);
    const fr = at !== null ? at.split(',').map(Number) : times === 1 ? [0.62] : Array.from({ length: times }, (_, i) => 0.08 + (0.84 * i) / (times - 1));
    for (const f of fr) items.push({ t: s.start + (s.end - s.start) * f, label: `${a} ${(s.start + (s.end - s.start) * f).toFixed(2)}`, id: a });
  } else {
    items.push({ t: Number(a), label: a, id: `t${a}` });
  }
}

const { page, close, errors } = await openFilm({ quiet: true });
const t0 = Date.now();
try {
  if (sheet) {
    const report = await page.evaluate((i, p, o) => window.film.sheet(i, p, o), items, `sheets/${sheet}.png`, { cols: Math.min(cols, items.length), width, samples });
    for (const r of report) console.log(r.id, r.t.toFixed(2), r.issues.join('; '));
    console.log(`out/sheets/${sheet}.png`);
  } else {
    for (const it of items) {
      const name = `stills/${it.id}${items.filter((x) => x.id === it.id).length > 1 ? `_${it.t.toFixed(2)}` : ''}.png`;
      const res = await page.evaluate((t, p, o) => window.film.still(t, p, o), it.t, name, { samples, check: true });
      console.log(`out/${name}`, res.issues.join('; '));
    }
  }
  console.log(`${items.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s${errors.length ? `, ${errors.length} page errors` : ''}`);
} finally {
  await close();
}
