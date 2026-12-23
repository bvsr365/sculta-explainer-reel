// Links the character's parts into a skeleton, with two-bone IK for arms and legs.
import * as THREE from 'three';
import { model, get } from './assets.js';
import { SPECS } from './charspec.js';
import { rand } from './ease.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MOUTHS = ['smile', 'flat', 'frown', 'open', 'o'];
let count = 0;

export class Char {
  constructor(name, { hat = null, parent = null } = {}) {
    const spec = SPECS[name];
    this.spec = spec;
    this.name = name;
    this.seed = count++;
    const src = model(name);
    this.root = new THREE.Group();
    this.root.name = `char-${name}`;
    const n = {};
    const want = ['hips', 'torso', 'head', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR',
      'eyeL', 'eyeR', 'pupilL', 'pupilR', 'browL', 'browR', ...MOUTHS.map((m) => `mouth_${m}`), ...spec.hats.map((h) => `hat_${h}`)];
    for (const p of want) n[p] = get(src, p);
    this.n = n;
    this.root.add(src);
    this.root.updateMatrixWorld(true);
    this.root.add(n.hips);
    const link = (parentName, ...kids) => kids.forEach((k) => n[parentName].attach(n[k]));
    link('hips', 'torso', 'thighL', 'thighR');
    link('torso', 'head', 'armL', 'armR');
    link('head', 'eyeL', 'eyeR', 'pupilL', 'pupilR', 'browL', 'browR', ...MOUTHS.map((m) => `mouth_${m}`), ...spec.hats.map((h) => `hat_${h}`));
    link('armL', 'foreL');
    link('armR', 'foreR');
    link('thighL', 'shinL');
    link('thighR', 'shinR');
    link('shinL', 'footL');
    link('shinR', 'footR');
    this.root.remove(src);
    this.rest = new Map(Object.values(n).map((o) => [o, { p: o.position.clone(), s: o.scale.clone() }]));
    this.len = {
      a1: spec.upperArm, a2: spec.foreArm + spec.armR * 0.9,
      l1: spec.hipZ - spec.kneeZ, l2: spec.kneeZ - spec.ankleZ,
    };
    this.hatName = hat;
    this.reset();
    if (parent) parent.add(this.root);
  }

  reset() {
    for (const [o, r] of this.rest) {
      o.position.copy(r.p);
      o.scale.copy(r.s);
      o.quaternion.identity();
    }
    this.hat(this.hatName);
    this.mouth('smile');
    return this;
  }

  place(x, y, z, yaw = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0);
    return this;
  }

  hat(h) {
    this.hatName = h;
    for (const k of this.spec.hats) this.n[`hat_${k}`].visible = k === h;
    return this;
  }

  mouth(m) {
    for (const k of MOUTHS) this.n[`mouth_${k}`].visible = k === m;
    return this;
  }

  /** look: [x, y] in -1..1, lids 0..1 closes the eyes, brow raise -1..1, sad >0 lifts the inner ends */
  face({ mouth, t, lids, look = [0, 0], brow = 0, sad = 0 } = {}) {
    const r = this.spec.headR;
    if (mouth) this.mouth(mouth);
    let closed = lids ?? 0;
    if (lids === undefined && t !== undefined) {
      // blink about every three seconds, out of step between characters
      const phase = (t + rand(this.seed + 11) * 3) % (2.6 + rand(this.seed + 5));
      if (phase < 0.14) closed = 1 - Math.abs(phase / 0.07 - 1);
    }
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const eye = this.n[`eye${side}`], pupil = this.n[`pupil${side}`], br = this.n[`brow${side}`];
      eye.scale.y = Math.max(0.1, 1 - closed);
      pupil.scale.y = Math.max(0.05, 1 - closed * 1.1);
      pupil.position.x = this.rest.get(pupil).p.x + look[0] * r * 0.065;
      pupil.position.y = this.rest.get(pupil).p.y + look[1] * r * 0.085;
      br.position.y = this.rest.get(br).p.y + brow * r * 0.11 - closed * r * 0.02;
      br.rotation.z = -s * sad * 0.45;
    }
    return this;
  }

  pose({ lift = 0, hips = [0, 0, 0], torso = [0, 0, 0], head = [0, 0, 0], sink = 0 } = {}) {
    this.n.hips.position.y += lift - sink;
    this.n.hips.rotation.set(...hips);
    this.n.torso.rotation.set(...torso);
    this.n.head.rotation.set(head[0], head[1], head[2], 'YXZ');
    return this;
  }

  /** bend angles in radians without IK: swing forward is negative x */
  fk(partName, x = 0, y = 0, z = 0) {
    this.n[partName].rotation.set(x, y, z, 'YXZ');
    return this;
  }

  #solve(upper, lower, l1, l2, target, pole, sign) {
    upper.parent.updateWorldMatrix(true, false);
    upper.updateWorldMatrix(false, false);
    const s = V().setFromMatrixPosition(upper.matrixWorld);
    const u = V().subVectors(target, s);
    let d = u.length();
    u.normalize();
    d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.001), l1 + l2 - 0.0005);
    const v = pole.clone().addScaledVector(u, -pole.dot(u));
    if (v.lengthSq() < 1e-6) v.set(0, 0, 1).addScaledVector(u, -u.z);
    v.normalize();
    const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const elbow = s.clone().addScaledVector(u, l1 * cosA).addScaledVector(v, l1 * sinA);
    const end = s.clone().addScaledVector(u, d);
    const x = V().crossVectors(u, v).multiplyScalar(sign).normalize();
    const orient = (bone, from, to) => {
      const y = V().subVectors(from, to).normalize();
      const xx = x.clone().addScaledVector(y, -x.dot(y)).normalize();
      const z = V().crossVectors(xx, y);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, y, z));
      const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      bone.quaternion.copy(pq.invert().multiply(q));
      bone.updateWorldMatrix(false, false);
    };
    orient(upper, s, elbow);
    orient(lower, elbow, end);
    return end;
  }

  /** put a palm on a world point. pole = where the elbow should point, in body space */
  reach(side, target, pole) {
    const s = side === 'L' ? 1 : -1;
    this.root.updateWorldMatrix(true, false);
    const q = this.n.torso.getWorldQuaternion(new THREE.Quaternion());
    const p = V(...(pole ?? [s * 0.9, -0.35, -0.7])).applyQuaternion(q);
    this.#solve(this.n[`arm${side}`], this.n[`fore${side}`], this.len.a1, this.len.a2, target, p, 1);
    return this;
  }

  /** put a boot sole on a world point; pitch tips the toes down */
  step(side, sole, { pole, pitch = 0, yaw, footQ } = {}) {
    this.root.updateWorldMatrix(true, false);
    const rq = this.root.getWorldQuaternion(new THREE.Quaternion());
    const up = footQ ? V(0, this.spec.ankleZ, 0).applyQuaternion(footQ) : V(0, this.spec.ankleZ, 0).applyEuler(new THREE.Euler(pitch, 0, 0)).applyQuaternion(rq);
    const ankle = sole.clone().add(up);
    const p = V(...(pole ?? [0, 0, 1])).applyQuaternion(rq);
    const shin = this.n[`shin${side}`];
    this.#solve(this.n[`thigh${side}`], shin, this.len.l1, this.len.l2, ankle, p, -1);
    // keep the boot level (or pitched) whatever the shin does
    const foot = this.n[`foot${side}`];
    const want = footQ ?? rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw ?? 0, 0, 'YXZ')));
    foot.quaternion.copy(shin.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want));
    return this;
  }

  /** both boots flat on the ground under the hips; spread in metres */
  stand({ spread = 0, forward = [0, 0], y = 0 } = {}) {
    this.root.updateWorldMatrix(true, false);
    for (const [i, side] of ['L', 'R'].entries()) {
      const s = side === 'L' ? 1 : -1;
      const p = V(s * (this.spec.hipX + spread), y, forward[i]).applyMatrix4(this.root.matrixWorld);
      this.step(side, p);
    }
    return this;
  }

  /** a point given in the character's own space, as a world point */
  at(x, y, z) {
    this.root.updateWorldMatrix(true, false);
    return V(x, y, z).applyMatrix4(this.root.matrixWorld);
  }

  headWorld() {
    this.n.head.updateWorldMatrix(true, false);
    return V(0, this.spec.headZ - this.spec.neckZ, 0).applyMatrix4(this.n.head.matrixWorld);
  }
}
