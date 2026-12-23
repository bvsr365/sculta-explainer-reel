// The cast. One skeleton, two costumes. Each joint is its own named part with the
// pivot at the hinge; src/lib/rig.js links them into a hierarchy.
import { S, Model, ring, n } from './sc.mjs';
import { SPECS } from '../../src/lib/charspec.js';

export function character(name) {
  const c = SPECS[name];
  const m = new Model(`${name.toUpperCase()} - posable cartoon character`);
  const r = c.headR, hz = c.headZ;

  // how far forward (-Y) the face surface is at (x, z relative to head centre)
  const faceY = (x, z) => {
    const skull = 1 - (x / r) ** 2 - (z / (1.06 * r)) ** 2;
    const jaw = 1 - (x / (0.816 * r)) ** 2 - ((z + 0.36 * r) / (0.64 * r)) ** 2;
    let y = 0;
    if (skull > 0) y = Math.min(y, -0.95 * r * Math.sqrt(skull));
    if (jaw > 0) y = Math.min(y, -0.04 * r - 0.768 * r * Math.sqrt(jaw));
    return y;
  };

  // ---- hips and torso
  const hips = m.part('hips', [0, 0, c.hipZ + 0.04]);
  const tw = c.tw, td = c.td;
  hips.add(
    S.loft([
      [c.hipZ - 0.1, ring(tw * 0.55, td * 0.55)],
      [c.hipZ - 0.05, ring(c.hipX + c.legR * 0.86, td * 0.74)],
      [c.hipZ + 0.03, ring(tw * 0.87, td * 0.93)],
      [c.waistZ + 0.05, ring(tw * 0.86, td * 0.95)],
    ], { sub: 1 }),
    c.trousers, { smooth: 60 },
  );

  const torso = m.part('torso', [0, 0, c.waistZ]);
  torso.add(
    S.loft([
      [c.waistZ - 0.02, ring(tw * 0.9, td * 0.98)],
      [c.waistZ + 0.13, ring(tw * 0.93, td * 1.05)],
      [c.shoulderZ - 0.13, ring(tw * 1.05, td * 1.05)],
      [c.shoulderZ + 0.02, ring(tw * 1.02, td * 0.95)],
      [c.shoulderZ + 0.09, ring(tw * 0.55, td * 0.66)],
    ], { sub: 1 }),
    c.shirt, { smooth: 60 },
  );
  torso.add(S.extrude(ring(tw * 0.88, td * 0.97, { count: 28 }), c.waistZ - 0.01, c.waistZ + 0.06), c.belt ?? 'belt');
  torso.add(S.box([0.075, 0.03, 0.055], { bevel: 0.01, at: [0, -td * 0.97, c.waistZ + 0.025] }), 'brass');
  torso.add(S.torus(c.neckR * 1.12, 0.028, { at: [0, -0.005, c.shoulderZ + 0.075] }), c.collar ?? c.shirt);
  torso.add(S.cyl(c.neckR, hz - c.shoulderZ - r * 0.4, { at: [0, 0, (c.shoulderZ + hz - r * 0.4) / 2 + 0.01] }), c.skin, { smooth: 60 });
  for (let i = 0; i < 3; i++) {
    const z = c.shoulderZ - 0.05 - i * ((c.shoulderZ - c.waistZ - 0.14) / 2.4);
    torso.add(S.ball(0.019, { segs: 10, at: [0, -td * 1.02, z] }), 'button');
  }

  // ---- head
  const head = m.part('head', [0, 0, c.neckZ]);
  const skull = `${S.ball(r, { segs: 36, rings: 26, scale: [1, 0.95, 1.06], at: [0, 0, hz] })} | add(${S.ball(r * 0.8, { segs: 28, rings: 20, scale: [1.02, 0.96, 0.8], at: [0, -0.04 * r, hz - 0.36 * r] })})`;
  head.add(skull, c.skin, { smooth: 70 });
  head.add(S.ball(r * 0.165, { segs: 18, scale: [0.95, 1.05, 1.0], at: [0, faceY(0, -0.12 * r) - 0.045 * r, hz - 0.13 * r] }), c.nose ?? c.skin, { smooth: 70 });
  for (const s of [-1, 1]) {
    head.add(S.ball(r * 0.2, { segs: 14, scale: [0.55, 0.8, 1.1], at: [s * 0.985 * r, 0.04 * r, hz - 0.04 * r] }), c.skin, { smooth: 70 });
    head.add(S.ball(r * 0.1, { segs: 10, scale: [0.5, 0.8, 1.1], at: [s * 1.07 * r, 0.02 * r, hz - 0.04 * r] }), 'skin_tan', { smooth: 70 });
  }

  // hair: a cap that leaves the face open
  if (c.hair) {
    const cap = `${S.ball(r * 1.055, { segs: 32, rings: 22, scale: [1, 0.97, 1.06], at: [0, 0.01, hz] })}`
      + ` | cut(${S.slab([3 * r, 2 * r, 2 * r], { at: [0, -1.16 * r, hz - 0.56 * r] })})`
      + ` | cut(${S.slab([3 * r, 3 * r, 2 * r], { at: [0, 0, hz - 1.42 * r] })})`;
    head.add(cap, c.hair, { smooth: 50 });
  }
  if (c.fringe) {
    // tufts that stick out from under the hat
    const tufts = [[-0.5, -0.78, 0.55, -30], [-0.18, -0.86, 0.58, -12], [0.16, -0.86, 0.6, 14], [0.48, -0.78, 0.54, 32]];
    for (const [x, y, z, a] of tufts) head.add(S.cone(0.17 * r, 0.02 * r, 0.42 * r, { segs: 10, rot: [115, a, 0], at: [x * r, y * r, hz + z * r] }), c.hair);
    for (const s of [-1, 1]) head.add(S.cone(0.2 * r, 0.02 * r, 0.55 * r, { segs: 10, rot: [0, s * 115, 0], at: [s * 1.12 * r, -0.02 * r, hz + 0.16 * r] }), c.hair);
  }

  const mz = -0.44 * r;
  const mouthY = faceY(0, mz);
  if (c.beard) {
    const zTop = hz - 0.2 * r;
    const beard = `${S.ball(r * 0.86, { segs: 32, rings: 22, scale: [1.07, 1.02, 0.9], at: [0, -0.04 * r, hz - 0.37 * r] })}`
      + ` | intersect(${S.slab([3 * r, 3 * r, 1.2 * r], { at: [0, -0.62 * r, zTop - 0.6 * r] })})`
      + ` | cut(${S.ball(r * 0.33, { segs: 18, scale: [1.15, 1.3, 0.72], at: [0, mouthY - 0.05 * r, hz + mz] })})`;
    head.add(beard, c.hair, { smooth: 55 });
    for (const [x, z] of [[-0.45, -0.95], [-0.16, -1.04], [0.16, -1.04], [0.45, -0.95]]) {
      head.add(S.ball(r * 0.17, { segs: 10, at: [x * r, -0.55 * r, hz + z * r] }), c.hair, { smooth: 55 });
    }
  }
  if (c.mustache) {
    for (const s of [-1, 1]) {
      head.add(
        S.ball(r * 0.14, { segs: 14, scale: [1.75, 0.75, 0.62], rot: [0, s * 18, 0], at: [s * 0.19 * r, mouthY - 0.1 * r, hz - 0.29 * r] }),
        c.hair, { smooth: 60 },
      );
    }
  }
  if (c.freckles) {
    for (const [x, z] of [[-0.52, -0.12], [-0.44, -0.2], [-0.57, -0.22], [0.52, -0.12], [0.44, -0.2], [0.57, -0.22]]) {
      head.add(S.ball(r * 0.028, { segs: 8, at: [x * r, faceY(x * r, z * r) - 0.005 * r, hz + z * r] }), 'skin_tan');
    }
  }

  // ---- face parts that move
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const ex = s * 0.36 * r, ez = 0.09 * r;
    const ey = faceY(ex, ez) + 0.045 * r;
    m.part(`eye${side}`, [ex, ey, hz + ez]).add(S.ball(r * 0.2, { segs: 18, scale: [1, 0.62, 1.16], at: [ex, ey, hz + ez] }), 'eye_white', { smooth: 70 });
    const pupil = m.part(`pupil${side}`, [ex, ey, hz + ez]);
    pupil.add(S.ball(r * 0.108, { segs: 14, scale: [1, 0.55, 1.15], at: [ex * 0.95, ey - 0.108 * r, hz + ez - 0.01 * r] }), 'pupil', { smooth: 70 });
    pupil.add(S.ball(r * 0.035, { segs: 8, at: [ex * 0.95 + 0.04 * r, ey - 0.17 * r, hz + ez + 0.055 * r] }), 'glint');

    const bz = 0.41 * r;
    const by = faceY(ex, bz) - 0.035 * r;
    const brow = m.part(`brow${side}`, [ex, by, hz + bz]);
    const a = [ex - 0.17 * r, by + 0.01 * r, hz + bz - 0.012 * r];
    const b = [ex, by - 0.025 * r, hz + bz + 0.03 * r];
    const d = [ex + 0.17 * r, by + 0.01 * r, hz + bz - 0.012 * r];
    brow.add(S.tube([a, b, d], 0.052 * r), c.brow ?? c.hair);
    brow.add(S.ball(0.052 * r, { segs: 10, at: a }), c.brow ?? c.hair);
    brow.add(S.ball(0.052 * r, { segs: 10, at: d }), c.brow ?? c.hair);
  }

  // mouths: only one is shown at a time
  const mp = [0, mouthY, hz + mz];
  const curve = (name_, zs, rad) => {
    const part = m.part(name_, mp);
    const xs = [-0.24, -0.13, 0, 0.13, 0.24];
    const pts = xs.map((x, i) => [x * r, faceY(x * r, mz) - 0.02 * r, hz + mz + zs[i] * r]);
    part.add(S.tube(pts, rad * r), 'mouth');
    part.add(S.ball(rad * r, { segs: 10, at: pts[0] }), 'mouth');
    part.add(S.ball(rad * r, { segs: 10, at: pts[4] }), 'mouth');
  };
  curve('mouth_smile', [0.075, -0.01, -0.04, -0.01, 0.075], 0.036);
  curve('mouth_flat', [0, 0.004, 0.006, 0.004, 0], 0.034);
  curve('mouth_frown', [-0.07, 0.0, 0.03, 0.0, -0.07], 0.036);
  const open = m.part('mouth_open', mp);
  open.add(S.ball(r * 0.2, { segs: 18, scale: [1.15, 0.45, 0.82], at: [0, mouthY + 0.01 * r, hz + mz - 0.02 * r] }), 'mouth', { smooth: 60 });
  open.add(S.ball(r * 0.12, { segs: 14, scale: [1.2, 0.45, 0.6], at: [0, mouthY - 0.035 * r, hz + mz - 0.1 * r] }), 'tongue', { smooth: 60 });
  open.add(S.box([0.26 * r, 0.05 * r, 0.07 * r], { bevel: 0.015 * r, at: [0, mouthY - 0.07 * r, hz + mz + 0.09 * r] }), 'teeth');
  m.part('mouth_o', mp).add(S.ball(r * 0.12, { segs: 14, scale: [0.95, 0.5, 1.2], at: [0, mouthY - 0.02 * r, hz + mz - 0.02 * r] }), 'mouth', { smooth: 60 });

  // ---- hats (pivot near the crown so they can be lifted)
  const hatPivot = [0, 0, hz + 0.8 * r];
  const dome = (rad, scale, at, cutBelow) =>
    `${S.ball(rad, { segs: 32, rings: 20, scale, at })} | cut(${S.slab([4 * r, 4 * r, 2 * r], { at: [0, 0, cutBelow - r] })})`;
  for (const h of c.hats) {
    const hat = m.part(`hat_${h}`, hatPivot);
    if (h === 'cloth') {
      hat.add(dome(r * 1.12, [1.02, 1.02, 0.86], [0, 0.04 * r, hz + 0.4 * r], hz + 0.43 * r), 'hat_brown', { smooth: 60 });
      hat.add(S.torus(r * 1.06, r * 0.11, { rot: [-7, 0, 0], at: [0, 0.02 * r, hz + 0.49 * r] }), 'hat_brown', { smooth: 60 });
      hat.add(S.ball(r * 0.14, { segs: 12, at: [0, 0.14 * r, hz + 1.34 * r] }), 'hat_brown');
    } else if (h === 'flat') {
      hat.add(dome(r * 1.14, [1.06, 1.14, 0.55], [0, -0.03 * r, hz + 0.56 * r], hz + 0.52 * r), 'hat_tweed', { smooth: 60 });
      hat.add(S.ball(r * 0.6, { segs: 24, scale: [1.35, 1.0, 0.13], rot: [10, 0, 0], at: [0, -0.92 * r, hz + 0.55 * r] }), 'hat_tweed', { smooth: 60 });
      hat.add(S.ball(r * 0.1, { segs: 10, scale: [1, 1, 0.6], at: [0, -0.03 * r, hz + 1.17 * r] }), 'hat_tweed');
    }
  }

  // ---- arms
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const x = s * c.shoulderX, sz = c.shoulderZ, ez = sz - c.upperArm, wz = ez - c.foreArm;
    const a = c.armR;
    const arm = m.part(`arm${side}`, [x, 0, sz]);
    arm.add(S.ball(a * 1.22, { segs: 18, at: [x, 0, sz] }), c.shirt, { smooth: 60 });
    arm.add(S.cone(a * 0.98, a * 1.18, c.upperArm, { segs: 18, at: [x, 0, (sz + ez) / 2] }), c.shirt, { smooth: 50 });
    arm.add(S.ball(a * 0.98, { segs: 16, at: [x, 0, ez] }), c.shirt, { smooth: 60 });

    const fore = m.part(`fore${side}`, [x, 0, ez]);
    fore.add(S.torus(a * 0.82, a * 0.3, { at: [x, 0, ez - 0.035] }), c.shirt, { smooth: 60 });
    fore.add(S.cone(a * 0.62, a * 0.86, c.foreArm, { segs: 18, at: [x, 0, (ez + wz) / 2] }), c.skin, { smooth: 50 });
    fore.add(S.ball(a * 0.98, { segs: 18, scale: [0.72, 1.02, 1.12], at: [x, -0.005, wz - a * 0.85] }), c.skin, { smooth: 70 });
    fore.add(S.ball(a * 0.7, { segs: 14, scale: [0.9, 1.05, 1.0], at: [x - s * a * 0.14, -a * 0.12, wz - a * 1.55] }), c.skin, { smooth: 70 });
    const t0 = [x - s * a * 0.3, -a * 0.55, wz - a * 0.5];
    const t1 = [x - s * a * 0.55, -a * 0.95, wz - a * 1.2];
    fore.add(S.tube([t0, t1], a * 0.3), c.skin, { smooth: 60 });
    fore.add(S.ball(a * 0.31, { segs: 10, at: t1 }), c.skin, { smooth: 60 });
  }

  // ---- legs
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const x = s * c.hipX, g = c.legR;
    const thigh = m.part(`thigh${side}`, [x, 0, c.hipZ]);
    thigh.add(S.ball(g * 1.12, { segs: 18, at: [x, 0, c.hipZ] }), c.trousers, { smooth: 60 });
    thigh.add(S.cone(g * 0.92, g * 1.12, c.hipZ - c.kneeZ, { segs: 18, at: [x, 0, (c.hipZ + c.kneeZ) / 2] }), c.trousers, { smooth: 50 });
    thigh.add(S.ball(g * 0.92, { segs: 16, at: [x, 0, c.kneeZ] }), c.trousers, { smooth: 60 });

    const shin = m.part(`shin${side}`, [x, 0, c.kneeZ]);
    shin.add(S.cone(g * 0.78, g * 0.92, c.kneeZ - c.ankleZ, { segs: 18, at: [x, 0, (c.kneeZ + c.ankleZ) / 2] }), c.trousers, { smooth: 50 });
    const foot = m.part(`foot${side}`, [x, 0, c.ankleZ]);
    foot.add(S.ball(g * 0.8, { segs: 14, at: [x, 0, c.ankleZ] }), c.trousers, { smooth: 60 });
    foot.add(S.cyl(g * 0.98, 0.12, { at: [x, 0.005, c.ankleZ - 0.02] }), c.boots, { smooth: 50 });
    foot.add(S.torus(g * 0.92, 0.022, { at: [x, 0.005, c.ankleZ + 0.04] }), c.boots, { smooth: 60 });
    foot.add(S.box([g * 2.15, g * 3.0, 0.11], { bevel: 0.05, bsegs: 3, at: [x, -g * 0.55, 0.075] }), c.boots, { smooth: 60 });
    foot.add(S.box([g * 2.22, g * 3.1, 0.035], { bevel: 0.012, at: [x, -g * 0.55, 0.018] }), 'boot_sole');
  }
  return m;
}


export default Object.fromEntries(Object.keys(SPECS).map((k) => [k, () => character(k)]));
