// Shared by the shot files.
import * as THREE from 'three';
import { Char } from '../lib/rig.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const cast = (parent, name, hat) => new Char(name, { hat, parent });

/** face list for the caption check */
export const faces = (...chars) => () => chars.filter((c) => c.root.visible).map((c) => ({ who: c.name, pos: c.headWorld(), r: c.spec.headR * 1.15 }));

/** arms swinging at the sides, elbows a little bent */
export function swingArms(c, phase, amount = 0.45, bend = 0.45) {
  const s = Math.sin(phase * Math.PI * 2);
  c.fk('armL', -amount * s, 0, 0.14);
  c.fk('armR', amount * s, 0, -0.14);
  c.fk('foreL', -bend - 0.2 * Math.max(0, s));
  c.fk('foreR', -bend - 0.2 * Math.max(0, -s));
}

export function hangArms(c, out = 0.1, bend = 0.12) {
  c.fk('armL', 0, 0, out);
  c.fk('armR', 0, 0, -out);
  c.fk('foreL', -bend);
  c.fk('foreR', -bend);
}

/** yaw that turns a character at `from` to look at `to` */
export const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
