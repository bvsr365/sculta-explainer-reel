// Effects made in Three.js: ropes, soft puffs (dust, smoke, steam), sparks and drops.
// All of them are placed from the time alone, so any frame can be drawn again.
import * as THREE from 'three';
import { material } from './materials.js';
import { rand, clamp } from './ease.js';

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();

/** a rope through up to `n` points; set() with fewer points hides the rest */
export class Rope {
  constructor(parent, { radius = 0.04, color = 'rope', n = 12 } = {}) {
    this.radius = radius;
    this.end = null;
    const geo = new THREE.CylinderGeometry(radius, radius, 1, 8, 1, true);
    const ball = new THREE.SphereGeometry(radius, 8, 6);
    const mat = material(color);
    this.segs = [];
    this.knots = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geo, mat), k = new THREE.Mesh(ball, mat);
      s.castShadow = k.castShadow = true;
      s.receiveShadow = true;
      s.userData.rope = k.userData.rope = true;
      parent.add(s, k);
      this.segs.push(s);
      this.knots.push(k);
    }
  }

  set(points) {
    const p = points.map((q) => (q.isVector3 ? q : new THREE.Vector3(...q)));
    this.end = p.length > 1 ? p[p.length - 1].clone() : null;
    this.segs.forEach((s, i) => {
      const a = p[i], b = p[i + 1], k = this.knots[i];
      s.visible = k.visible = !!b;
      if (!b) return;
      tmp.subVectors(b, a);
      const len = tmp.length();
      s.position.copy(a).addScaledVector(tmp, 0.5);
      s.scale.set(1, Math.max(len, 0.0001), 1);
      s.quaternion.setFromUnitVectors(UP, tmp.normalize());
      k.position.copy(b);
    });
    return this;
  }
}

let soft = null;
function softTexture() {
  if (soft) return soft;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  // a lumpy round blob, so smoke and dust don't read as perfect discs
  const blob = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(0.62, `rgba(255,255,255,${a * 0.72})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  };
  blob(64, 64, 46, 0.9);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    blob(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 24, 26 + rand(i) * 8, 0.55);
  }
  soft = new THREE.CanvasTexture(c);
  return soft;
}

/** a pool of soft billboards */
export class Puffs {
  constructor(parent, count, { color = '#d8c7a4', opacity = 0.8, additive = false, order = 2 } = {}) {
    this.list = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.SpriteMaterial({ map: softTexture(), color, transparent: true, depthWrite: false, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(m);
      s.visible = false;
      s.renderOrder = order;
      parent.add(s);
      this.list.push(s);
    }
    this.opacity = opacity;
  }

  put(i, x, y, z, size, alpha = 1) {
    const s = this.list[i];
    s.visible = alpha > 0.005 && size > 0.001;
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    s.material.opacity = this.opacity * clamp(alpha);
    s.material.rotation = rand(i + 3) * 6.28;
  }

  hide() { for (const s of this.list) s.visible = false; }

  /** a one-off burst of dust starting at t0 */
  burst(t, t0, origin, { spread = 1.2, rise = 0.5, size = 0.7, life = 1.1, flat = 0.35, seed = 0 } = {}) {
    this.list.forEach((s, i) => {
      const age = (t - t0 - rand(seed + i * 5) * 0.08) / (life * (0.7 + rand(seed + i) * 0.6));
      if (age < 0 || age > 1) { s.visible = false; return; }
      const a = (i / this.list.length) * Math.PI * 2 + rand(seed + i * 3);
      const r = spread * (0.35 + 0.65 * rand(seed + i * 7)) * (1 - (1 - age) ** 3);
      this.put(i, origin[0] + Math.cos(a) * r, origin[1] + rise * age * rand(seed + i * 11) + size * 0.2, origin[2] + Math.sin(a) * r * flat, size * (0.45 + age * 0.9), (1 - age) ** 1.4);
    });
  }

  /** an endless stream from `origin`, `rate` puffs a second, each living `life` seconds */
  stream(t, origin, { life = 2, rate = 6, velocity = [0, 1, 0], drift = [0.3, 0, 0], size = 0.5, grow = 1.4, jitter = 0.15, seed = 0, strength = 1 } = {}) {
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      // puff i of this window was born at a fixed moment
      const k = Math.floor(t * rate) - i;
      const age = t - k / rate;
      if (age > life || age < 0) { this.list[i].visible = false; continue; }
      const u = age / life;
      const j = (q) => (rand(seed + k * 13 + q) - 0.5) * 2 * jitter;
      this.put(i,
        origin[0] + velocity[0] * age + drift[0] * age * age + j(1) * (1 + age),
        origin[1] + velocity[1] * age + drift[1] * age * age + j(2),
        origin[2] + velocity[2] * age + drift[2] * age * age + j(3),
        size * (0.6 + grow * u), Math.min(1, u * 6) * (1 - u) ** 1.2 * strength);
    }
  }
}

/** bright streaks flying out from a point from t0 on */
export class Sparks {
  constructor(parent, count = 40, { color = '#ffd36a', size = 0.02 } = {}) {
    const geo = new THREE.BoxGeometry(size, size, 1);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(5) });
    this.list = Array.from({ length: count }, () => {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      parent.add(m);
      return m;
    });
  }

  burst(t, t0, origin, { dir = [1, 0.3, 0.4], cone = 1.1, speed = 3.2, life = 0.5, gravity = 6, seed = 0 } = {}) {
    const d = new THREE.Vector3(...dir).normalize();
    this.list.forEach((s, i) => {
      const age = t - t0 - rand(seed + i) * 0.05;
      const l = life * (0.4 + rand(seed + i * 3) * 0.8);
      if (age < 0 || age > l) { s.visible = false; return; }
      const v = new THREE.Vector3(rand(seed + i * 5) - 0.5, rand(seed + i * 7) - 0.5, rand(seed + i * 11) - 0.5).multiplyScalar(cone * 2).add(d).normalize().multiplyScalar(speed * (0.35 + rand(seed + i * 13)));
      const p = new THREE.Vector3(...origin).addScaledVector(v, age);
      p.y -= 0.5 * gravity * age * age;
      const vel = v.clone();
      vel.y -= gravity * age;
      s.visible = true;
      s.position.copy(p);
      s.scale.set(1 - age / l, 1 - age / l, Math.max(0.02, vel.length() * 0.035 * (1 - age / l)));
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vel.normalize());
    });
  }
}

/** little blobs of a palette material: sweat, splashes, spray */
export class Drops {
  constructor(parent, count, color, radius = 0.05) {
    const geo = new THREE.SphereGeometry(radius, 10, 8);
    const mat = material(color);
    this.list = Array.from({ length: count }, () => {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      m.castShadow = true;
      parent.add(m);
      return m;
    });
  }

  put(i, x, y, z, s = 1, stretch = 1) {
    const m = this.list[i];
    m.visible = s > 0.01;
    m.position.set(x, y, z);
    m.scale.set(s, s * stretch, s);
  }

  hide() { for (const m of this.list) m.visible = false; }
}
