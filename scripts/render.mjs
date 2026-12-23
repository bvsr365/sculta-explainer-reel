// The one command: build the models, render every frame, mux the sound, check the file.
//   node render.mjs                 full video → ../<name>.mp4
//   node render.mjs --no-music      voice and effects only
//   node render.mjs --no-effects    voice and music only
//   node render.mjs --skip-models   reuse the GLBs in assets/
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openFilm, root, project } from './tools/browser.mjs';
import { FILM } from './src/film.js';

const args = new Set(process.argv.slice(2));
const run = (script, ...rest) => execFileSync(process.execPath, [path.join(root, script), ...rest], { stdio: 'inherit' });

const free = os.freemem() / 1024 ** 3;
console.log(`free memory: ${free.toFixed(1)} GB`);
if (free < 3) throw new Error('less than 3 GB of memory free; close something and run again');

if (!args.has('--skip-models')) run('tools/build-models.mjs');

const final = path.join(project, `${FILM.name}.mp4`);
const work = path.join(root, 'out', 'video.mp4');
const film = await openFilm({ quiet: false });
try {
  const res = await film.page.evaluate((o) => window.film.video(o), {
    name: 'video.mp4', samples: 20, bitrate: 12e6, music: !args.has('--no-music'), effects: !args.has('--no-effects'),
  });
  if (film.errors.length) throw new Error(`the page reported errors: ${film.errors.join('; ')}`);
  console.log(`${res.frames} frames in ${(res.seconds / 60).toFixed(1)} min`);
} finally {
  await film.close();
}
try {
  fs.renameSync(work, final);
} catch (err) {
  // Windows refuses to replace a file that a player or web server has open; writing into it works
  if (!['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
  fs.copyFileSync(work, final);
  fs.rmSync(work);
}
console.log(final);
run('tools/verify.mjs', final);
