// Small animation maths. Everything is a pure function of time.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
/** 0..1 progress of t between a and b */
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (k) => k * k * (3 - 2 * k);
export const smoother = (k) => k * k * k * (k * (k * 6 - 15) + 10);
export const easeIn = (k) => k * k * k;
export const easeOut = (k) => 1 - (1 - k) ** 3;
export const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const backOut = (k, s = 1.7) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
export const ramp = (t, a, b, f = smooth) => f(prog(t, a, b));
/** the one camera move for all five "you have a ..." lines: pull back and settle on the machine */
export const reveal = (t) => easeInOut(prog(t, -0.05, 1.1));
/** damped wobble that starts at time t0 */
export const wobble = (t, t0, freq = 6, decay = 5) => (t < t0 ? 0 : Math.sin((t - t0) * freq * Math.PI * 2) * Math.exp(-(t - t0) * decay));
/** piecewise keyframes [[t, v], ...] with smooth easing between keys */
export function keys(t, list, f = smooth) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [t1, v1] = list[i];
    if (t <= t1) {
      const [t0, v0] = list[i - 1];
      const k = f(prog(t, t0, t1));
      return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], k)) : lerp(v0, v1, k);
    }
  }
  return list[list.length - 1][1];
}
/** deterministic pseudo random in [0,1) from an integer seed */
export const rand = (seed) => {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
