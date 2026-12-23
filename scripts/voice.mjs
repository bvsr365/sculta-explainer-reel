// The voiceover: ../narration.txt → ../voiceover.mp3 and ../voiceover-words.json (start and end of every word).
//   node voice.mjs --estimate      made-up timings and no sound, to build shots before paying for a voice
//   node voice.mjs                 the real voice, from ElevenLabs
//   node voice.mjs --check         transcribe voiceover.mp3 and compare it with the script
//   node voice.mjs --voices        list the voices your account can use
// Options: --voice <id>  --model <id>  --speed 1.1  --stability 0.45  --style 0.2  --seed 7  --force
//
// The key is read from the ELEVENLABS_API_KEY environment variable and nowhere else.
// It is never printed or written to a file.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const project = path.resolve(import.meta.dirname, '..');
const script = path.join(project, 'narration.txt');
const mp3 = path.join(project, 'voiceover.mp3');
const timings = path.join(project, 'voiceover-words.json');
const API = 'https://api.elevenlabs.io/v1';

const { values: opt } = parseArgs({
  options: {
    voice: { type: 'string', default: 'pNInz6obpgDQGcFmaJgB' }, // Adam: deep, firm, American
    model: { type: 'string', default: 'eleven_multilingual_v2' },
    speed: { type: 'string', default: '1.1' },
    stability: { type: 'string', default: '0.45' },
    style: { type: 'string', default: '0.2' },
    seed: { type: 'string', default: '7' },
    estimate: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    voices: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
  },
});

function stop(message) {
  console.error(message);
  process.exit(1);
}

async function api(route, { json, form } = {}) {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) stop('Set the ELEVENLABS_API_KEY environment variable first (elevenlabs.io, API keys).');
  const headers = { 'xi-api-key': key };
  if (json) headers['content-type'] = 'application/json';
  const res = await fetch(API + route, {
    method: json || form ? 'POST' : 'GET', headers, body: json ? JSON.stringify(json) : form,
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) stop(`ElevenLabs answered ${res.status}: ${(await res.text()).slice(0, 400)}`);
  return res.json();
}

const readScript = () => {
  if (!fs.existsSync(script)) stop(`No script: write the narration in ${script}`);
  const lines = fs.readFileSync(script, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) stop(`${script} is empty`);
  return lines;
};

const round = (v) => Math.round(v * 1000) / 1000;

/** letters with times → words with times */
function toWords({ characters, character_start_times_seconds: from, character_end_times_seconds: to }) {
  const words = [];
  let word = null;
  characters.forEach((c, i) => {
    if (/\s/.test(c)) { word = null; return; }
    if (!word) words.push(word = { word: '', start: round(from[i]), end: 0 });
    word.word += c;
    word.end = round(to[i]);
  });
  return words;
}

/** about 3.4 words a second, longer words taking longer, with a breath at punctuation */
function guess(text) {
  let t = 0;
  return text.split(/\s+/).map((word) => {
    const start = t, end = t + 0.1 + word.replace(/\W/g, '').length * 0.034;
    t = end + (/[.!?]["']?$/.test(word) ? 0.3 : /[,;:]$/.test(word) ? 0.16 : 0.035);
    return { word, start: round(start), end: round(end) };
  });
}

function save(text, voice, words, lines) {
  fs.writeFileSync(timings, `${JSON.stringify({ text, voice, words }, null, 1)}\n`);
  let i = 0;
  for (const line of lines) {
    const span = words.slice(i, i += line.split(/\s+/).length);
    console.log(`${span[0].start.toFixed(2).padStart(6)} ${span.at(-1).end.toFixed(2).padStart(6)}  ${line}`);
  }
  const length = words.at(-1).end;
  console.log(`${words.length} words in ${length.toFixed(1)} s, ${(words.length / length).toFixed(1)} a second`);
}

if (opt.voices) {
  for (const v of (await api('/voices')).voices) console.log(v.voice_id, v.name, Object.values(v.labels ?? {}).join(', '));
} else if (opt.check) {
  if (!fs.existsSync(mp3)) stop('No voiceover.mp3 to check yet.');
  const form = new FormData();
  form.append('model_id', 'scribe_v2');
  form.append('file', new Blob([fs.readFileSync(mp3)], { type: 'audio/mpeg' }), 'voiceover.mp3');
  const heard = (await api('/speech-to-text', { form })).text;
  const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean);
  const a = plain(readScript().join(' ')), b = plain(heard);
  console.log(heard);
  const at = a.findIndex((w, i) => w !== b[i]);
  console.log(at < 0 && a.length === b.length ? `\nSame ${a.length} words as the script.`
    : `\nFirst difference near "${a.slice(Math.max(0, at - 2), at + 4).join(' ')}" (script) / "${b.slice(Math.max(0, at - 2), at + 4).join(' ')}" (heard). Numbers written as digits are fine.`);
} else {
  const lines = readScript();
  const text = lines.join(' ');
  if (fs.existsSync(mp3) && !opt.force) {
    stop(`voiceover.mp3 is already there. ${opt.estimate ? 'Its real timings would be lost' : 'Making it again costs credits and moves the timings'}; add --force to go ahead.`);
  }
  if (opt.estimate) {
    fs.rmSync(mp3, { force: true });
    save(text, 'estimate', guess(text), lines);
  } else {
    console.log(`${text.length} characters to ElevenLabs`);
    const d = await api(`/text-to-speech/${encodeURIComponent(opt.voice)}/with-timestamps?output_format=mp3_44100_128`, {
      json: {
        text, model_id: opt.model, seed: Number(opt.seed),
        voice_settings: { stability: Number(opt.stability), similarity_boost: 0.75, style: Number(opt.style), use_speaker_boost: true, speed: Number(opt.speed) },
      },
    });
    fs.writeFileSync(mp3, Buffer.from(d.audio_base64, 'base64'));
    save(text, opt.voice, toWords(d.alignment), lines);
  }
}
