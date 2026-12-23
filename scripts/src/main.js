// Page entry. window.film.still(...) draws single frames; window.film.video(...) encodes the MP4.
import * as THREE from 'three';
import { Pipeline } from './lib/pipeline.js';
import { loadAssets } from './lib/assets.js';
import { SHOTS, WORDS, FPS, FRAMES, DURATION, shotAt, whipAt, cutTime } from './timeline.js';
import { buildCaptions, captionAt, drawCaption } from './captions.js';
import { encode } from './encode.js';
import { SCENES } from './shots/index.js';

const W = 1080, H = 1920;
const view = document.getElementById('view');
const gl = document.createElement('canvas');
const ctx = view.getContext('2d', { alpha: false });

let pipeline, captions;
const built = new Map();

async function init() {
  const font = new FontFace('Nunito', 'url(/node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff2)', { weight: '900' });
  await font.load();
  document.fonts.add(font);
  captions = buildCaptions(WORDS);
  const assets = await (await fetch('/assets-list')).json();
  await loadAssets(assets);
  pipeline = new Pipeline(gl, W, H);
}

function scene(shot) {
  if (!built.has(shot.id)) {
    const make = SCENES[shot.id];
    if (!make) throw new Error(`no scene for ${shot.id}`);
    built.set(shot.id, make(pipeline.renderer, shot));
  }
  return built.get(shot.id);
}

/** free shadow maps of shots we are done with */
function release(keep) {
  for (const [id, s] of built) {
    if (id === keep) continue;
    s.scene.traverse((o) => { if (o.isLight && o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } });
    built.delete(id);
  }
}

/** faces the caption box covers, or that have left the frame */
function clashes(s, box) {
  const out = [];
  s.camera.updateProjectionMatrix(); // some shots animate the lens
  for (const f of s.faces?.() ?? []) {
    const c = f.pos.clone().project(s.camera);
    if (c.z > 1) continue;
    const px = (c.x * 0.5 + 0.5) * W, py = (-c.y * 0.5 + 0.5) * H;
    const dist = s.camera.position.distanceTo(f.pos);
    const rad = (f.r / (dist * Math.tan(THREE.MathUtils.degToRad(s.camera.fov) / 2))) * (H / 2);
    if (px + rad > box.x && px - rad < box.x + box.w && py + rad > box.y && py - rad < box.y + box.h) out.push(`caption over face of ${f.who}`);
    if (px < -rad || px > W + rad || py < -rad || py > H + rad) out.push(`${f.who} face off screen`);
  }
  return out;
}

function draw(t, { samples = 20, caption = true, check = false } = {}) {
  const shot = shotAt(t);
  const s = scene(shot);
  const local = t - cutTime(shot);
  pipeline.render(s, local, { samples, fps: FPS, shutter: s.shutter ?? 0.45, whip: whipAt(t) });
  ctx.drawImage(gl, 0, 0);
  const cap = caption && captionAt(captions, t);
  const issues = [];
  if (cap) {
    const y = typeof s.captionY === 'function' ? s.captionY(local) : s.captionY;
    const box = drawCaption(ctx, cap, t, W, H, y);
    if (check) {
      s.update(local);
      s.camera.updateMatrixWorld(true);
      issues.push(...clashes(s, box));
    }
  }
  return { id: shot.id, local, issues };
}

window.film = {
  info: { FPS, FRAMES, DURATION, shots: SHOTS },
  /** draw one frame and upload it as out/<path> */
  async still(t, path, opts = {}) {
    const res = draw(t, opts);
    const blob = await new Promise((r) => view.toBlob(r, 'image/png'));
    await fetch(`/save?name=${encodeURIComponent(path)}`, { method: 'POST', body: blob });
    return res;
  },
  /** a contact sheet: [{t, label}] laid out in a grid */
  async sheet(items, path, { cols = 4, width = 360, samples = 8, check = true } = {}) {
    const hh = Math.round(width * H / W);
    const rows = Math.ceil(items.length / cols);
    const sheet = document.createElement('canvas');
    sheet.width = cols * width;
    sheet.height = rows * hh;
    const g = sheet.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const report = [];
    for (const [i, it] of items.entries()) {
      const res = draw(it.t, { samples, check });
      release(res.id);
      const x = (i % cols) * width, y = Math.floor(i / cols) * hh;
      g.drawImage(view, x, y, width, hh);
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(x, y, 150, 26);
      g.fillStyle = '#fff';
      g.font = '18px monospace';
      g.fillText(it.label ?? `${res.id} ${it.t.toFixed(2)}`, x + 6, y + 19);
      g.strokeStyle = '#000';
      g.lineWidth = 3;
      g.strokeRect(x, y, width, hh);
      if (res.issues.length) report.push({ t: it.t, id: res.id, issues: res.issues });
    }
    const blob = await new Promise((r) => sheet.toBlob(r, 'image/png'));
    await fetch(`/save?name=${encodeURIComponent(path)}`, { method: 'POST', body: blob });
    return report;
  },
  /** step through every frame without rendering and report caption or framing clashes */
  async audit(step = 1) {
    const found = [];
    for (let i = 0; i < FRAMES; i += step) {
      const t = i / FPS;
      const shot = shotAt(t);
      const s = scene(shot);
      const local = t - cutTime(shot);
      s.update(local);
      s.camera.updateMatrixWorld(true);
      const cap = captionAt(captions, t);
      if (!cap) continue;
      const y = typeof s.captionY === 'function' ? s.captionY(local) : s.captionY;
      const box = drawCaption(ctx, cap, t, W, H, y);
      for (const text of clashes(s, box)) found.push({ id: shot.id, t: +t.toFixed(2), text });
      release(shot.id);
    }
    return found;
  },
  async video(opts) {
    let last = null;
    return encode({
      canvas: view,
      draw: (t) => {
        const res = draw(t, opts);
        if (res.id !== last) { release(res.id); last = res.id; console.log(`shot ${res.id} at ${t.toFixed(2)}s`); }
        return res;
      },
      ...opts,
    });
  },
};

init().then(() => { window.filmReady = true; }, (e) => { console.error(e.stack || e.message); window.filmError = String(e.stack || e); });
