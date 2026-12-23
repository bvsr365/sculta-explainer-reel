// Sound effects for this reel. A whoosh on every cut is already there.
// at('s02') is the time that shot starts. Each tool makes one sound at a time you give:
//   thump, clang, creak, splat (time, loudness), or build your own from tone and hiss (see audio.js).
export function cues({ at, note, tone }) {
  for (const [i, n] of [76, 83].entries()) tone(at('s02') + 0.4 + i * 0.09, note(n), { peak: 0.035, decay: 0.5 });
}
