// The soundtrack: the voiceover exactly as recorded, a quiet music bed and a few
// effects (sound.js says when). Every sound except the voice is synthesised here, so there is nothing
// to license. The voice samples are never scaled; only the bed gives way.
import { DURATION, SHOTS, WORDS, cutTime } from './timeline.js';
import { rand } from './lib/ease.js';
import { cues } from './sound.js';

const RATE = 48000;
const LENGTH = Math.round(DURATION * RATE);
// overall levels of the two made layers, set by measuring the mix against the voice
const MUSIC_LEVEL = 2.3;
const EFFECTS_LEVEL = 0.62;
const note = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI number to Hz

function toolkit(ctx) {
  const noise = ctx.createBuffer(1, RATE * 4, RATE);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rand(i) * 2 - 1;
  const out = ctx.destination;

  const env = (t, peak, attack, decay, pan = 0) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, Math.max(0, t));
    g.gain.linearRampToValueAtTime(peak, Math.max(0, t) + attack);
    g.gain.setTargetAtTime(0, Math.max(0, t) + attack, decay / 3);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(out);
    return g;
  };
  const tone = (t, freq, { peak = 0.1, attack = 0.004, decay = 0.3, type = 'sine', slide, pan } = {}) => {
    if (t >= DURATION) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, Math.max(0, t));
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, Math.max(0, t) + decay);
    o.connect(env(t, peak, attack, decay, pan));
    o.start(Math.max(0, t));
    o.stop(Math.max(0, t) + attack + decay * 2.5);
  };
  const hiss = (t, { peak = 0.1, attack = 0.01, decay = 0.2, type = 'bandpass', freq = 1000, q = 1, sweep, pan } = {}) => {
    if (t >= DURATION) return;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, Math.max(0, t));
    for (const [at, hz] of sweep ?? []) f.frequency.exponentialRampToValueAtTime(hz, Math.max(0, t) + at);
    s.connect(f).connect(env(t, peak, attack, decay, pan));
    s.start(Math.max(0, t), (t * 0.37) % 3);
    s.stop(Math.max(0, t) + attack + decay * 2.5);
  };
  return { tone, hiss };
}

// ---------------------------------------------------------------- music

function music(ctx) {
  const { tone, hiss } = toolkit(ctx);
  const BAR = 2.5, BEAT = BAR / 4;
  const FINALE = cutTime(SHOTS[SHOTS.length - 1]);
  // C, G, Am, F: [bass, then chord tones]
  const chords = [[36, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]];
  const lines = [[0, 1, 2, -1, 1, 2, 0, -1], [2, -1, 1, 0, 2, -1, 1, -1], [0, 2, 1, -1, 2, 1, -1, 0], [1, -1, 2, 1, 0, -1, 2, -1]];
  const offset = (FINALE % BAR) - BAR;
  for (let k = 0; offset + k * BAR < FINALE - 0.1; k++) {
    const t = offset + k * BAR;
    const [bass, ...tones] = chords[k % 4];
    for (const [i, n] of tones.entries()) {
      for (const detune of [-0.06, 0.06]) tone(t, note(n + detune), { type: 'triangle', peak: 0.011, attack: 0.5, decay: 2.6, pan: (i - 1) * 0.35 });
    }
    tone(t, note(bass), { peak: 0.045, attack: 0.02, decay: 0.9 });
    tone(t + 2 * BEAT, note(bass + 7), { peak: 0.028, attack: 0.02, decay: 0.6 });
    if (k > 0) {
      lines[k % 4].forEach((step, i) => {
        if (step < 0) return;
        const at = t + (i * BEAT) / 2;
        const f = note(tones[step] + 12);
        const loud = i % 2 ? 0.02 : 0.028;
        tone(at, f, { peak: loud, decay: 0.32, pan: (step - 1) * 0.3 });
        tone(at, f * 3.93, { peak: loud * 0.18, decay: 0.07, pan: (step - 1) * 0.3 });
      });
      for (let b = 0; b < 4; b++) hiss(t + b * BEAT + BEAT / 2, { type: 'highpass', freq: 6500, peak: 0.006, decay: 0.05, pan: 0.25 });
    }
  }
  // a last bright chord under the final shot, ringing out on the last word
  for (const [i, n] of [48, 60, 64, 67, 72].entries()) tone(FINALE + i * 0.04, note(n), { type: 'triangle', peak: 0.02, attack: 0.1, decay: 3.4, pan: (i - 2) * 0.25 });
  for (const [i, n] of [72, 76, 79, 84].entries()) tone(WORDS.at(-1).start + i * 0.13, note(n), { peak: 0.028, decay: 0.7 });
}

// ---------------------------------------------------------------- effects

function effects(ctx) {
  const { tone, hiss } = toolkit(ctx);
  const whoosh = (t) => hiss(t - 0.13, { freq: 350, q: 1.4, sweep: [[0.13, 2400], [0.3, 600]], peak: 0.13, attack: 0.13, decay: 0.16, pan: -0.15 });
  const thump = (t, k = 1) => {
    tone(t, 110, { slide: 45, peak: 0.2 * k, decay: 0.22 });
    hiss(t, { type: 'lowpass', freq: 500, peak: 0.08 * k, decay: 0.12 });
  };
  const clang = (t, k = 1, pan = 0) => {
    for (const [f, a, d] of [[523, 1, 0.45], [1189, 0.7, 0.32], [1767, 0.5, 0.22], [2593, 0.35, 0.15]]) tone(t, f, { peak: 0.06 * a * k, decay: d, attack: 0.001, pan });
    hiss(t, { type: 'highpass', freq: 3000, peak: 0.07 * k, decay: 0.03, attack: 0.001 });
  };
  const creak = (t, k = 1) => {
    tone(t, 96, { type: 'sawtooth', slide: 132, peak: 0.022 * k, attack: 0.05, decay: 0.16 });
    hiss(t, { freq: 620, q: 9, peak: 0.05 * k, attack: 0.04, decay: 0.12 });
  };
  const splat = (t, k = 1) => {
    hiss(t, { type: 'lowpass', freq: 1100, peak: 0.2 * k, attack: 0.004, decay: 0.14 });
    tone(t, 190, { slide: 70, peak: 0.08 * k, decay: 0.1 });
  };
  const at = (id) => cutTime(SHOTS[Number(id.slice(1)) - 1]);

  for (const s of SHOTS.slice(1)) whoosh(cutTime(s));
  cues({ at, note, tone, hiss, thump, clang, creak, splat });
}

async function renderLayer(build) {
  const ctx = new OfflineAudioContext(2, LENGTH, RATE);
  build(ctx);
  return ctx.startRendering();
}

/** the voice, or null while there is only a script (`node voice.mjs --estimate`) */
export async function voiceover() {
  const res = await fetch('/voiceover.mp3');
  if (res.status !== 200) return null;
  return new OfflineAudioContext(1, 1, RATE).decodeAudioData(await res.arrayBuffer());
}

/**
 * The full mix, `DURATION` long. `lead` drops that many samples from the start to
 * cancel the delay an AAC encoder adds.
 */
export async function soundtrack({ withMusic = true, withEffects = true, lead = 0 } = {}) {
  const voice = (await voiceover())?.getChannelData(0) ?? new Float32Array(0);
  const bed = withMusic ? await renderLayer(music) : null;
  const fx = withEffects ? await renderLayer(effects) : null;
  const out = new AudioBuffer({ length: LENGTH, numberOfChannels: 2, sampleRate: RATE });
  const L = new Float32Array(LENGTH), R = new Float32Array(LENGTH);
  const channels = [L, R];
  let follow = 0, guard = 1;
  const rise = Math.exp(-1 / (0.008 * RATE)), fall = Math.exp(-1 / (0.28 * RATE));
  const recover = Math.exp(-1 / (0.05 * RATE));
  const extra = [0, 0];
  for (let i = 0; i < LENGTH; i++) {
    const v = i < voice.length ? voice[i] : 0;
    const a = Math.abs(v);
    follow = a > follow ? a + (follow - a) * rise : a + (follow - a) * fall;
    const duck = 1 - 0.5 * Math.min(1, follow / 0.12);
    const end = Math.min(1, Math.max(0, (DURATION - i / RATE) / 0.45));
    for (let c = 0; c < 2; c++) {
      extra[c] = ((bed ? bed.getChannelData(c)[i] * MUSIC_LEVEL * duck : 0) + (fx ? fx.getChannelData(c)[i] * EFFECTS_LEVEL * (0.55 + 0.45 * duck) : 0)) * end;
    }
    // if the voice is near full scale, the bed steps back instead of clipping
    const room = Math.max(0, 0.98 - a), need = Math.max(Math.abs(extra[0]), Math.abs(extra[1]));
    const limit = need > room ? room / need : 1;
    guard = limit < guard ? limit : limit + (guard - limit) * recover;
    for (let c = 0; c < 2; c++) channels[c][i] = v + extra[c] * guard;
  }
  for (let c = 0; c < 2; c++) out.copyToChannel(channels[c].subarray(lead), c);
  return out;
}
