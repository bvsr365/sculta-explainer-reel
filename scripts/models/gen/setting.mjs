// The city lot: ground slab with a flat cut front, brick houses, round trees.
import { S, Model } from './sc.mjs';
import { rand } from '../../src/lib/ease.js';

// Ground: front face at Sculta y=0, runs back to y=+70. Top surface at z=0.
function ground() {
  const m = new Model('GROUND - grass, topsoil, clay and gravel, sliced flat at the front');
  const g = m.part('ground', [0, 0, 0]);
  const X = 45;
  const wavy = (z, amp, seed) => {
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const x = -X + i;
      pts.push([x, z + (z === 0 ? 0 : amp * (Math.sin(x * 0.9 + seed) * 0.5 + Math.sin(x * 0.37 + seed * 3) * 0.5))]);
    }
    return pts;
  };
  const band = (top, bottom) => [...wavy(bottom[0], bottom[1], bottom[2]), ...wavy(top[0], top[1], top[2]).reverse()];
  const L = [[0, 0, 0], [-0.22, 0.05, 1], [-0.95, 0.14, 2], [-2.2, 0.22, 3], [-6, 0, 4]];
  const mats = ['grass', 'topsoil', 'clay', 'gravel'];
  for (let i = 0; i < 4; i++) g.add(S.wall(band(L[i], L[i + 1]), 0, 70), mats[i], { flat: true });
  // stones in the layers, half sunk into the cut face
  for (let i = 0; i < 150; i++) {
    const x = -22 + rand(i * 7) * 44;
    const deep = rand(i * 7 + 1);
    const z = -0.6 - deep * 4.6;
    const r = 0.05 + rand(i * 7 + 2) * (z < -2.2 ? 0.2 : 0.09);
    g.add(S.ball(r, { segs: 9, rings: 7, scale: [1.3, 0.5, 0.9], at: [x, 0.01, z] }), z < -2.2 ? 'pebble' : 'stone_b', { smooth: 50 });
  }
  // grass tufts along the front lip
  for (let i = 0; i < 170; i++) {
    const x = -22 + i * 0.26 + rand(i + 900) * 0.2;
    const h = 0.09 + rand(i + 300) * 0.12;
    g.add(S.cone(0.055, 0.0, h, { segs: 6, rot: [0, (rand(i + 50) - 0.5) * 36, 0], at: [x, 0.07 + rand(i + 60) * 0.1, h / 2 - 0.01] }), i % 3 ? 'grass' : 'grass_dark', { smooth: 60 });
  }
  return m;
}

function house(name, wallMat, roofMat, w, wallH, roofH, seed) {
  return () => {
    const m = new Model(`${name} - low brick house`);
    const p = m.part(name, [0, 0, 0]);
    const d = 5.2;
    p.add(S.box([w, d, wallH], { bevel: 0.05, at: [0, 0, wallH / 2] }), wallMat, { smooth: 30 });
    p.add(S.box([w + 0.14, d + 0.14, 0.28], { bevel: 0.04, at: [0, 0, 0.14] }), 'stone_dark', { smooth: 30 });
    // gable ends and roof slabs
    p.add(S.wall([[-w / 2, wallH], [w / 2, wallH], [0, wallH + roofH]], -d / 2 + 0.02, d / 2 - 0.02), wallMat, { flat: true });
    const t = 0.2, o = 0.35;
    const slope = roofH / (w / 2);
    for (const s of [-1, 1]) {
      p.add(S.wall([
        [s * (w / 2 + o), wallH - o * slope], [s * (w / 2 + o), wallH - o * slope + t],
        [0, wallH + roofH + t + 0.02], [0, wallH + roofH - 0.02],
      ], -d / 2 - o, d / 2 + o), roofMat, { smooth: 30 });
    }
    p.add(S.tube([[0, -d / 2 - o, wallH + roofH + t], [0, d / 2 + o, wallH + roofH + t]], 0.12), roofMat, { smooth: 60 });
    const cx = (rand(seed) > 0.5 ? 1 : -1) * w * 0.26;
    p.add(S.box([0.55, 0.55, 1.5], { at: [cx, 0.3, wallH + roofH * 0.75] }), 'brick_b');
    p.add(S.box([0.72, 0.72, 0.16], { at: [cx, 0.3, wallH + roofH * 0.75 + 0.78] }), 'stone_dark');
    // windows and door on the front
    const front = -d / 2;
    const win = (x, z, ww, wh) => {
      p.add(S.box([ww + 0.2, 0.1, wh + 0.2], { at: [x, front - 0.02, z] }), 'trim');
      p.add(S.box([ww, 0.08, wh], { bevel: 0.01, at: [x, front - 0.06, z] }), 'window_dark');
      p.add(S.box([0.06, 0.06, wh], { bevel: 0.01, at: [x, front - 0.11, z] }), 'trim');
      p.add(S.box([ww, 0.06, 0.06], { bevel: 0.01, at: [x, front - 0.11, z] }), 'trim');
      p.add(S.box([ww + 0.34, 0.2, 0.1], { at: [x, front - 0.08, z - wh / 2 - 0.1] }), 'stone_c');
    };
    const rows = Math.max(1, Math.floor(wallH / 2.5));
    const doorX = (rand(seed + 3) - 0.5) * w * 0.3;
    for (let r = 0; r < rows; r++) {
      for (const x of [-w * 0.32, 0, w * 0.32]) {
        if (r === 0 && Math.abs(x - doorX) < 1.3) continue;
        win(x, 1.45 + r * 2.4, 0.95, 1.1);
      }
    }
    p.add(S.box([1.25, 0.1, 2.3], { at: [doorX, front - 0.02, 1.15] }), 'trim');
    p.add(S.box([1.0, 0.1, 2.1], { at: [doorX, front - 0.07, 1.08] }), 'door');
    p.add(S.ball(0.06, { segs: 8, at: [doorX + 0.33, front - 0.14, 1.05] }), 'brass');
    return m;
  };
}

function tree(name, seed, scale) {
  return () => {
    const m = new Model(`${name} - round tree`);
    const p = m.part(name, [0, 0, 0]);
    const k = scale;
    p.add(S.cone(0.24 * k, 0.15 * k, 1.9 * k, { segs: 12, at: [0, 0, 0.95 * k] }), 'trunk');
    p.add(S.ball(1.15 * k, { segs: 22, at: [0, 0, 2.7 * k] }), 'leaves', { smooth: 80 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + seed;
      const z = 2.55 + (rand(seed * 31 + i) - 0.35) * 1.1;
      p.add(S.ball((0.5 + rand(seed + i) * 0.3) * k, { segs: 14, at: [Math.cos(a) * 0.85 * k, Math.sin(a) * 0.85 * k, z * k] }), i % 2 ? 'leaves' : 'leaves_b', { smooth: 80 });
    }
    p.add(S.ball(0.62 * k, { segs: 16, at: [0.1 * k, -0.1 * k, 3.7 * k] }), 'leaves_b', { smooth: 80 });
    return m;
  };
}

export default {
  ground,
  house_a: house('house', 'brick', 'roof_tile', 7.4, 4.6, 2.3, 1),
  house_b: house('house', 'brick_b', 'roof_red', 6.2, 3.0, 2.0, 2),
  house_c: house('house', 'brick_c', 'roof_tile', 8.6, 5.4, 2.0, 5),
  tree_a: tree('tree', 1.3, 1.0),
  tree_b: tree('tree', 4.1, 0.78),
};
