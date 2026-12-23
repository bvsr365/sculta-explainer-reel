// Shot times, taken from the voiceover's word timings. Runs in Node and in the browser.
// Each shot in film.js says which words it covers; it starts on its first word.
import { FILM } from './film.js';

export const FPS = 30;

async function readWords() {
  if (typeof window !== 'undefined') {
    const res = await fetch('/voiceover-words.json');
    if (!res.ok) throw new Error('voiceover-words.json not found: run `node voice.mjs` or `node voice.mjs --estimate` first');
    return (await res.json()).words;
  }
  const { readFileSync, existsSync } = await import('node:fs');
  const file = new URL('../../voiceover-words.json', import.meta.url);
  if (!existsSync(file)) throw new Error('voiceover-words.json not found: run `node voice.mjs` or `node voice.mjs --estimate` first');
  return JSON.parse(readFileSync(file, 'utf8')).words;
}

/** walk chunks of the script along the word list; every word must be used, in order */
export function matchWords(words, chunks, what) {
  let i = 0;
  const out = chunks.map((chunk) => {
    const first = i;
    for (const w of chunk.trim().split(/\s+/)) {
      if (words[i]?.word !== w) throw new Error(`${what} "${chunk}" does not match voiceover word ${i} "${words[i]?.word}"`);
      i++;
    }
    return { first, last: i - 1 };
  });
  if (i !== words.length) throw new Error(`${what}s cover ${i} of ${words.length} words`);
  return out;
}

export const WORDS = await readWords();
const spans = matchWords(WORDS, FILM.shots.map(([, say]) => say), 'shot');
const starts = spans.map((s, i) => (i === 0 ? 0 : Math.round(WORDS[s.first].start * 100) / 100));

/** seconds; ends just after the last word unless film.js sets it */
export const DURATION = FILM.duration ?? Math.ceil((WORDS.at(-1).end + 0.05) * 10) / 10;
export const FRAMES = Math.round(DURATION * FPS);

export const SHOTS = FILM.shots.map(([id], i) => ({ id, index: i, start: starts[i], end: starts[i + 1] ?? DURATION }));

// a cut happens on the first frame at or after the start time
export const shotAt = (t) => {
  let s = SHOTS[0];
  for (const x of SHOTS) if (t + 1e-6 >= Math.round(x.start * FPS) / FPS) s = x;
  return s;
};
export const cutTime = (shot) => Math.round(shot.start * FPS) / FPS;

/** motion-blur whip around each cut: the picture slides off left and in from the right */
export function whipAt(t) {
  const D = 3.2 / FPS;
  for (const s of SHOTS) {
    if (s.index === 0) continue;
    const c = cutTime(s);
    const d = t - c;
    if (d >= -D && d < 0) {
      const k = (d + D) / D;
      return { offset: 0.16 * k ** 3, blur: 0.2 * k ** 2 };
    }
    if (d >= 0 && d < D - 1e-6) {
      const k = 1 - (d + 0.5 / FPS) / D;
      return { offset: -0.16 * k ** 3, blur: 0.2 * k ** 2 };
    }
  }
  return null;
}
