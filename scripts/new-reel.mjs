// Starts a reel: copies this folder to <folder>/build, with a two-shot starter.
//   node new-reel.mjs <folder>
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { positionals } = parseArgs({ allowPositionals: true });
const here = import.meta.dirname;
if (positionals.length !== 1) {
  console.error('usage: node new-reel.mjs <folder>');
  process.exit(1);
}
const target = path.resolve(positionals[0]);
const build = path.join(target, 'build');
if (fs.existsSync(build)) {
  console.error(`${build} already exists`);
  process.exit(1);
}

const skip = new Set(['node_modules', 'out', 'assets', 'new-reel.mjs', 'narration.txt']);
fs.mkdirSync(build, { recursive: true });
for (const name of fs.readdirSync(here).filter((n) => !skip.has(n))) fs.cpSync(path.join(here, name), path.join(build, name), { recursive: true });
fs.copyFileSync(path.join(here, 'narration.txt'), path.join(target, 'narration.txt'));
console.log(`${target} is ready. Next:
  cd "${build}"
  npm ci
  node voice.mjs --estimate
  node tools/build-models.mjs
  node tools/still.mjs
  node render.mjs --skip-models`);
