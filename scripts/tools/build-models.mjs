// Writes models/*.sculta from the generators and exports each to assets/*.glb with Sculta.
//   node tools/build-models.mjs [name ...] [--preview]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { findSculta } from './paths.mjs';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const preview = args.includes('--preview');
const only = args.filter((a) => !a.startsWith('--'));

const genDir = path.join(root, 'models', 'gen');
const models = {};
for (const file of fs.readdirSync(genDir).filter((f) => f.endsWith('.mjs') && f !== 'sc.mjs').sort()) {
  const mod = await import(`../models/gen/${file}`);
  Object.assign(models, mod.default ?? {});
}

const sculta = findSculta();
fs.mkdirSync(path.join(root, 'assets'), { recursive: true });
const names = only.length ? only : Object.keys(models);
let failed = 0;
for (const name of names) {
  if (!models[name]) throw new Error(`no model called ${name}; have: ${Object.keys(models).join(', ')}`);
  const src = path.join(root, 'models', `${name}.sculta`);
  fs.writeFileSync(src, models[name]().source());
  const glb = path.join(root, 'assets', `${name}.glb`);
  const cmd = ['eval', '--scene', '--out', glb];
  if (preview) {
    fs.mkdirSync(path.join(root, 'out', 'preview'), { recursive: true });
    cmd.push('--render', path.join(root, 'out', 'preview', `${name}.png`), '--size', '900');
  }
  cmd.push(src);
  const t0 = Date.now();
  try {
    execFileSync(sculta, cmd, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
    console.log(`ok   ${name.padEnd(16)} ${(fs.statSync(glb).size / 1024).toFixed(0).padStart(6)} KB  ${Date.now() - t0} ms`);
  } catch (err) {
    failed++;
    const out = `${err.stdout ?? ''}\n${err.stderr ?? ''}`;
    console.log(`FAIL ${name}\n${out.split('\n').filter((l) => /error|fail|warn|WT=|NM=[1-9]/i.test(l)).slice(0, 30).join('\n') || out.slice(-3000)}`);
  }
}
process.exit(failed ? 1 : 0);
