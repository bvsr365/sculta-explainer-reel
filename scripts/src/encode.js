// H.264 + AAC with the browser's own encoders (WebCodecs), muxed by Mediabunny.
import {
  Output, Mp4OutputFormat, StreamTarget, BufferTarget, CanvasSource, AudioSampleSource, AudioSample,
} from 'mediabunny';
import { FPS, FRAMES } from './timeline.js';
import { soundtrack, voiceover } from './audio.js';
import { lag } from './lib/sync.js';
import { rand } from './lib/ease.js';

const AAC = { codec: 'aac', bitrate: 192000 };

async function addAudio(source, buffer, lead) {
  // a negative start becomes an MP4 edit list that trims the encoder's lead-in
  for (const sample of AudioSample.fromAudioBuffer(buffer, -lead / buffer.sampleRate)) {
    await source.add(sample);
    sample.close();
  }
}

/** how many samples of lead-in this machine's AAC encoder puts in front */
export async function measureLead(lead = 0) {
  const rate = 48000, n = rate * 5;
  const voice = (await voiceover())?.getChannelData(0) ?? Float32Array.from({ length: n }, (_, i) => rand(i) * 0.4 - 0.2);
  const clip = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate });
  for (let c = 0; c < 2; c++) clip.copyToChannel(voice.subarray(0, n), c);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new AudioSampleSource(AAC);
  output.addAudioTrack(source);
  await output.start();
  await addAudio(source, clip, lead);
  await output.finalize();
  const back = await new OfflineAudioContext(2, 1, rate).decodeAudioData(output.target.buffer);
  return lag(clip.getChannelData(0), back.getChannelData(0), rate, 0.5, 3).samples;
}

export async function encode({ canvas, draw, name = 'video.mp4', from = 0, to = FRAMES, bitrate = 14e6, sound = true, music = true, effects = true }) {
  let audio = null, lead = 0;
  if (sound) {
    lead = await measureLead();
    console.log(`AAC lead-in: ${lead} samples`);
    audio = await soundtrack({ withMusic: music, withEffects: effects });
  }
  const writable = new WritableStream({
    async write(chunk) {
      const res = await fetch(`/write?name=${encodeURIComponent(name)}&pos=${chunk.position}`, { method: 'POST', body: chunk.data });
      if (!res.ok) throw new Error(`write failed: ${res.status}`);
    },
  });
  // room for the index is reserved at the front, so the file plays from the start anywhere
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'reserve' }), target: new StreamTarget(writable, { chunked: true, chunkSize: 4 * 1024 * 1024 }) });
  const video = new CanvasSource(canvas, {
    codec: 'avc', bitrate, keyFrameInterval: 1, latencyMode: 'quality',
    fullCodecString: 'avc1.640032', hardwareAcceleration: 'no-preference',
  });
  const count = to - from;
  output.addVideoTrack(video, { frameRate: FPS, maximumPacketCount: count + 8 });
  let track = null;
  if (audio) {
    track = new AudioSampleSource(AAC);
    output.addAudioTrack(track, { maximumPacketCount: Math.ceil((audio.duration * audio.sampleRate) / 1024) + 16 });
  }
  await output.start();
  if (track) await addAudio(track, slice(audio, from / FPS, to / FPS), lead);

  const t0 = performance.now();
  for (let i = from; i < to; i++) {
    draw(i / FPS);
    await video.add((i - from) / FPS, 1 / FPS);
    if ((i - from) % 150 === 149) console.log(`frame ${i + 1 - from}/${count}  ${((performance.now() - t0) / (i - from + 1)).toFixed(0)} ms each`);
  }
  await output.finalize();
  return { frames: count, lead, seconds: (performance.now() - t0) / 1000 };
}

function slice(buf, a, b) {
  const rate = buf.sampleRate, start = Math.round(a * rate), len = Math.min(Math.round((b - a) * rate), buf.length - start);
  if (start === 0 && len === buf.length) return buf;
  const out = new AudioBuffer({ length: len, numberOfChannels: buf.numberOfChannels, sampleRate: rate });
  for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(start, start + len), c);
  return out;
}
