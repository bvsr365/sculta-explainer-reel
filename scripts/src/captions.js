// Captions: 2-5 words at a time, timed from the voiceover's word list.
import { FILM } from './film.js';
import { matchWords } from './timeline.js';

/** groups used when film.js gives none: break at punctuation, else at about 22 letters */
export function autoChunks(words) {
  const out = [];
  let line = [];
  for (const [i, { word }] of words.entries()) {
    line.push(word);
    const next = words[i + 1]?.word;
    if (!next || /[.,!?;:]["'\u201d\u2019]?$/.test(word) || line.length === 5 || [...line, next].join(' ').length > 22) {
      out.push(line.join(' '));
      line = [];
    }
  }
  return out;
}

export function buildCaptions(words) {
  const chunks = FILM.captions ?? autoChunks(words);
  const list = matchWords(words, chunks, 'caption').map(({ first, last }, k) => (
    { text: FILM.written?.[chunks[k]] ?? chunks[k], start: words[first].start, end: words[last].end }));
  list.forEach((c, k) => {
    const next = list[k + 1];
    c.until = next ? Math.min(next.start, c.end + 0.45) : c.end + 0.2;
  });
  return list;
}

export const captionAt = (list, t) => list.find((c) => t >= c.start - 0.02 && t < c.until);

export const CAPTION_Y = 0.69;

/** draws the chunk and returns its box in pixels */
export function drawCaption(ctx, cap, t, w, h, y = CAPTION_Y) {
  const pop = Math.min(1, Math.max(0, (t - cap.start + 0.02) / 0.11));
  const scale = 0.84 + 0.16 * (1 - (1 - pop) ** 3) + 0.05 * Math.sin(Math.PI * pop);
  let size = 80;
  const font = (s) => `900 ${s}px "Nunito", "Segoe UI", sans-serif`;
  ctx.save();
  ctx.font = font(size);
  const width = () => ctx.measureText(cap.text).width;
  const lines = [];
  if (width() > w * 0.82) {
    // two balanced lines
    const ws = cap.text.split(' ');
    let best = null;
    for (let k = 1; k < ws.length; k++) {
      const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' ');
      const m = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
      if (!best || m < best.m) best = { a, b, m };
    }
    lines.push(best.a, best.b);
  } else {
    lines.push(cap.text);
  }
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > w * 0.88) { size *= (w * 0.88) / widest; ctx.font = font(size); }
  const lh = size * 1.12;
  const cy = h * y;
  ctx.translate(w / 2, cy);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  lines.forEach((line, k) => {
    const ly = (k - (lines.length - 1) / 2) * lh;
    ctx.shadowColor = 'rgba(10,14,30,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.strokeStyle = '#141826';
    ctx.lineWidth = size * 0.2;
    ctx.strokeText(line, 0, ly);
    ctx.shadowColor = 'transparent';
    ctx.strokeText(line, 0, ly);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, 0, ly);
  });
  const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + size * 0.3;
  const boxH = lh * lines.length;
  ctx.restore();
  return { x: (w - boxW) / 2, y: cy - boxH / 2, w: boxW, h: boxH };
}
