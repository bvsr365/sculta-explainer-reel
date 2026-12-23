// Checks the finished MP4 itself: tracks and length, that it plays, that sound and
// picture line up at the start, middle and end, and frames pulled back out of it.
//   node tools/verify.mjs [file.mp4]
import fs from 'node:fs';
import path from 'node:path';
import { Input, FilePathSource, ALL_FORMATS } from 'mediabunny';
import { openFilm, root, project } from './browser.mjs';
import { FILM } from '../src/film.js';
import { DURATION, FPS, FRAMES, SHOTS } from '../src/timeline.js';

const file = path.resolve(process.argv[2] ?? path.join(project, `${FILM.name}.mp4`));
if (!file.startsWith(project + path.sep)) throw new Error('the file to check must be inside the project folder');
const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(34)} ${detail}`);
};

// ---- the container
const input = new Input({ formats: ALL_FORMATS, source: new FilePathSource(file) });
const video = await input.getPrimaryVideoTrack();
const audio = await input.getPrimaryAudioTrack();
const stats = await video.computePacketStats();
const vdur = await video.computeDuration(), adur = await audio.computeDuration();
const vcodec = await video.getCodec(), acodec = await audio.getCodec();
const w = await video.getDisplayWidth(), h = await video.getDisplayHeight();
console.log(`${file}\n${(fs.statSync(file).size / 1048576).toFixed(1)} MB`);
check('video is H.264 1080x1920', vcodec === 'avc' && w === 1080 && h === 1920, `${vcodec} ${w}x${h}`);
check('30 fps, every frame there', stats.packetCount === FRAMES && Math.abs(stats.averagePacketRate - FPS) < 0.05, `${stats.packetCount} frames, ${stats.averagePacketRate.toFixed(3)} fps`);
check('audio is AAC', acodec === 'aac', `${acodec} ${await audio.getSampleRate()} Hz, ${await audio.getNumberOfChannels()} channels`);
check('length matches the plan', Math.abs(vdur - DURATION) < 0.04 && Math.abs(adur - DURATION) < 0.1, `video ${vdur.toFixed(3)} s, audio ${adur.toFixed(3)} s, planned ${DURATION} s`);
input.dispose?.();

// ---- playback, sync and frames, in the browser
const rel = path.relative(project, file).split(path.sep).join('/');
const session = await openFilm({ quiet: true });
try {
  const { page } = session;
  const hasVoice = fs.existsSync(path.join(project, 'voiceover.mp3'));
  if (!hasVoice) console.log('SKIP  voice in sync                      no voiceover.mp3 yet');
  const windows = [['start', 0.2], ['middle', +(DURATION * 0.47).toFixed(1)], ['end', +(DURATION - 3.5).toFixed(1)]];
  const sync = !hasVoice ? [] : await page.evaluate(async (url, windows) => {
    const { voiceover } = await import('/src/audio.js');
    const { lag } = await import('/src/lib/sync.js');
    const voice = await voiceover();
    const data = await (await fetch(url)).arrayBuffer();
    const mix = await new OfflineAudioContext(2, 1, voice.sampleRate).decodeAudioData(data);
    const a = voice.getChannelData(0), b = mix.getChannelData(0);
    return windows.map(([where, from]) => ({ where, from, ...lag(a, b, voice.sampleRate, from, 3) }));
  }, `/final/${rel}`, windows);
  for (const s of sync) check(`voice in sync at the ${s.where}`, Math.abs(s.ms) < 5 && s.match > 0.9, `${s.ms.toFixed(2)} ms off, correlation ${s.match.toFixed(3)} (${s.from}-${s.from + 3} s)`);

  const play = await page.evaluate(async (url) => {
    const v = document.createElement('video');
    v.muted = true;
    v.src = url;
    await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error(v.error?.message)); });
    window.probe = v;
    await v.play();
    await new Promise((r) => setTimeout(r, 1500));
    v.pause();
    return { duration: v.duration, played: v.currentTime, width: v.videoWidth, height: v.videoHeight };
  }, `/final/${rel}`);
  check('it plays in the browser', play.played > 1 && play.width === 1080, `reports ${play.duration.toFixed(2)} s, played to ${play.played.toFixed(2)} s`);

  // a frame of every shot out of the file, plus the first and last, against the same moments drawn fresh
  const times = [0, ...SHOTS.map((s) => +(s.start + (s.end - s.start) * 0.58).toFixed(2)), +((FRAMES - 1) / FPS).toFixed(3)];
  const frames = await page.evaluate(async (list, fps) => {
    const v = window.probe;
    const grab = (src, w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(src, 0, 0, w, h);
      return { c, data: g.getImageData(0, 0, w, h).data };
    };
    const sheet = document.createElement('canvas');
    const COLS = 10;
    sheet.width = COLS * 270;
    sheet.height = Math.ceil(list.length / COLS) * 480;
    const sg = sheet.getContext('2d');
    const out = [];
    for (const [i, t] of list.entries()) {
      const frame = Math.round(t * fps);
      v.currentTime = (frame + 0.5) / fps;
      await new Promise((r) => { v.onseeked = r; });
      const got = grab(v, 270, 480);
      const x = (i % COLS) * 270, y = Math.floor(i / COLS) * 480;
      sg.drawImage(v, x, y, 270, 480);
      sg.fillStyle = '#000';
      sg.fillRect(x, y, 80, 24);
      sg.fillStyle = '#fff';
      sg.font = '16px monospace';
      sg.fillText(`${t}s`, x + 6, y + 17);
      await window.film.still(frame / fps, 'verify/fresh.png', { samples: 20 });
      const want = grab(document.getElementById('view'), 270, 480);
      let err = 0;
      for (let p = 0; p < got.data.length; p += 4) for (let k = 0; k < 3; k++) err += (got.data[p + k] - want.data[p + k]) ** 2;
      out.push({ t, psnr: 10 * Math.log10((255 * 255) / (err / ((got.data.length / 4) * 3))) });
    }
    const blob = await new Promise((r) => sheet.toBlob(r, 'image/png'));
    await fetch('/save?name=verify/frames.png', { method: 'POST', body: blob });
    return out;
  }, times, FPS);
  const worst = Math.min(...frames.map((f) => f.psnr));
  check('frames in the file look right', worst > 28, `${frames.length} frames, worst ${worst.toFixed(1)} dB at ${frames.find((f) => f.psnr === worst).t}s`);
  console.log(`frames from the file: ${path.join(root, 'out', 'verify', 'frames.png')}`);
} finally {
  fs.rmSync(path.join(root, 'out', 'verify', 'fresh.png'), { force: true });
  await session.close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `${failed} check(s) failed` : `all ${checks.length} checks passed (${SHOTS.length} shots)`);
process.exit(failed ? 1 : 0);
