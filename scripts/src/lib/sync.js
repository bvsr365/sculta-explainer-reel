// Finds how late a decoded soundtrack runs against the source, by cross-correlation.

/** samples by which `b` lags `a` in a window starting at `from` seconds */
export function lag(a, b, rate, from, seconds = 2, reach = 6000) {
  const start = Math.round(from * rate), len = Math.round(seconds * rate);
  const score = (d, step) => {
    let ab = 0, aa = 0, bb = 0;
    for (let i = start; i < start + len; i += step) {
      const x = a[i] ?? 0, y = b[i + d] ?? 0;
      ab += x * y;
      aa += x * x;
      bb += y * y;
    }
    return ab / Math.sqrt(aa * bb + 1e-12);
  };
  // coarse search, then every sample around the best
  let best = 0, top = -2;
  for (let d = -reach; d <= reach; d += 4) { const s = score(d, 3); if (s > top) { top = s; best = d; } }
  const centre = best;
  top = -2;
  for (let d = centre - 6; d <= centre + 6; d++) { const s = score(d, 1); if (s > top) { top = s; best = d; } }
  return { samples: best, ms: (best / rate) * 1000, match: top };
}
