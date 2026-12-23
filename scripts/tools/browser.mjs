// A local file server plus one headless Edge/Chrome using the GPU. One render at a time.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import puppeteer from 'puppeteer-core';
import { findBrowser } from './paths.mjs';

export const root = path.resolve(import.meta.dirname, '..');
export const project = path.resolve(root, '..');

// the GPU backend; without one, headless browsers fall back to slow software drawing
const angle = { win32: ['--use-angle=d3d11'], darwin: ['--use-angle=metal'] }[process.platform] ?? [];

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.mp4': 'video/mp4' };
const inputs = { '/voiceover.mp3': 'voiceover.mp3', '/voiceover-words.json': 'voiceover-words.json' };

const inside = (base, rel) => {
  const p = path.resolve(base, `.${path.posix.normalize(`/${rel}`)}`);
  if (!p.startsWith(base + path.sep)) throw new Error('path escapes the project');
  return p;
};

export async function open({ quiet = false } = {}) {
  const outDir = path.join(root, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const started = new Set();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      const file = inside(outDir, url.searchParams.get('name'));
      const pos = url.searchParams.get('pos');
      const parts = [];
      req.on('data', (d) => parts.push(d));
      req.on('end', () => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const buf = Buffer.concat(parts);
        if (pos === null) {
          fs.writeFileSync(file, buf);
        } else {
          const fd = fs.openSync(file, started.has(file) ? 'r+' : 'w');
          started.add(file);
          fs.writeSync(fd, buf, 0, buf.length, Number(pos));
          fs.closeSync(fd);
        }
        res.end('ok');
      });
      return;
    }
    if (url.pathname === '/assets-list') {
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify(fs.readdirSync(path.join(root, 'assets')).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))));
    }
    const rel = decodeURIComponent(url.pathname);
    const file = inputs[rel] ? path.join(project, inputs[rel]) : rel.startsWith('/final/') ? inside(project, rel.slice(7)) : inside(root, rel);
    fs.stat(file, (err, st) => {
      if (err && rel === '/voiceover.mp3') { res.statusCode = 204; return res.end(); } // no voice yet: a silent draft
      if (err || !st.isFile()) { res.statusCode = 404; return res.end('not found'); }
      res.setHeader('content-type', types[path.extname(file)] || 'application/octet-stream');
      res.setHeader('accept-ranges', 'bytes');
      const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
      if (range) {
        const a = Number(range[1]), b = range[2] ? Number(range[2]) : st.size - 1;
        res.writeHead(206, { 'content-range': `bytes ${a}-${b}/${st.size}`, 'content-length': b - a + 1 });
        return fs.createReadStream(file, { start: a, end: b }).pipe(res);
      }
      res.setHeader('content-length', st.size);
      fs.createReadStream(file).pipe(res);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-browser-'));
  const browser = await puppeteer.launch({
    executablePath: findBrowser(),
    headless: true,
    userDataDir: profile,
    protocolTimeout: 0,
    args: ['--enable-gpu', ...angle, '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=2048',
      '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const close = async () => {
    await browser.close().catch(() => {});
    server.closeAllConnections?.();
    server.close();
    for (let i = 0; i < 5; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 400)); }
    }
  };
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (!quiet || m.type() === 'error' || m.type() === 'warn') console.log('  page:', m.text()); });
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  page error:', e.message); });
  page.on('response', (r) => { if (r.status() >= 400) console.log('  missing:', r.url()); });
  return { page, base, close, errors };
}

export async function openFilm(opts) {
  const s = await open(opts);
  try {
    await s.page.goto(`${s.base}/src/index.html`);
    await s.page.waitForFunction('window.filmReady || window.filmError', { timeout: 60000 });
    const err = await s.page.evaluate('window.filmError');
    if (err) throw new Error(err);
  } catch (e) {
    await s.close();
    throw e;
  }
  return s;
}
