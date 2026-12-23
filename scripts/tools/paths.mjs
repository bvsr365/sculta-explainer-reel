// Where the two outside programs live. Override with SCULTA_EXE / BROWSER_EXE.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function find(envName, candidates, what) {
  const list = [process.env[envName], ...candidates].filter(Boolean);
  const hit = list.find((p) => fs.existsSync(p));
  if (!hit) throw new Error(`${what} not found. Set ${envName}. Looked in: ${list.join(', ')}`);
  return hit;
}

const exe = process.platform === 'win32' ? 'sculta.exe' : 'sculta';

export const findSculta = () => find('SCULTA_EXE', [
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'sculta', 'bin', exe),
  path.join(os.homedir(), '.local', 'bin', exe),
  ...(process.env.PATH ?? '').split(path.delimiter).filter(Boolean).map((dir) => path.join(dir, exe)),
], 'Sculta');

export const findBrowser = () => find('BROWSER_EXE', [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
], 'Edge or Chrome');
