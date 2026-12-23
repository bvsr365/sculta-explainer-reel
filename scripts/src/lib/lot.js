// The one city lot every outdoor shot stands on: ground, houses behind, trees.
import * as THREE from 'three';
import { model, merged } from './assets.js';
import { rand } from './ease.js';

export const LOT_FRONT = 9;

export function lot({ front = LOT_FRONT, houses = true, trees = true } = {}) {
  const g = new THREE.Group();
  const add = (name, x, y, z, yaw = 0, s = 1) => {
    const o = model(name);
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.setScalar(s);
    g.add(o);
    return o;
  };
  add('ground', 0, 0, front);
  if (houses) {
    const kinds = ['house_a', 'house_b', 'house_c'];
    let x = -44;
    for (let i = 0; x < 44; i++) {
      const k = kinds[(i * 2 + (i > 4 ? 1 : 0)) % 3];
      const w = { house_a: 7.4, house_b: 6.2, house_c: 8.6 }[k];
      add(k, x + w / 2, 0, -27 - rand(i + 40) * 3, (rand(i + 7) - 0.5) * 0.14);
      x += w + 1.4 + rand(i) * 1.2;
    }
    // a second row, further off, so the skyline behind the lot isn't bare
    for (let i = 0; i < 16; i++) {
      add(kinds[(i + 1) % 3], -60 + i * 8 + rand(i + 3) * 2, 0, -48 - rand(i + 90) * 6, (rand(i + 70) - 0.5) * 0.4, 0.95);
    }
  }
  if (trees) {
    const spots = [[-22, -15], [-17, -19], [-27, -9], [17, -17], [23, -12], [28, -18], [-10, -20], [9, -21], [1, -22], [-33, -18], [34, -8], [-38, -6], [39, -20]];
    spots.forEach(([x, z], i) => add(i % 2 ? 'tree_b' : 'tree_a', x, 0, z, rand(i) * 6, 0.85 + rand(i + 5) * 0.35));
  }
  return merged(g);
}
