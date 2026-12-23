// The starter's two shots. A shot is a function that builds a scene once and returns
// { scene, camera, update(t) }: t is seconds since the shot began, and update must place
// everything from t alone, so any frame can be drawn again.
// Also optional: faces (keeps captions off them), lens (depth of field), captionY.
import { lot } from '../lib/lot.js';
import { stage, camera, orbit } from '../lib/stage.js';
import { lerp, easeInOut, smooth, prog } from '../lib/ease.js';
import { V, cast, faces, hangArms } from './common.js';

const Z = 5;

/** raise the right arm and wave it, 0..1 how far it is up */
function wave(c, t, up) {
  if (up <= 0) return;
  const side = Math.sin(t * 13) * 0.13 * up;
  const s = c.spec;
  c.reach('R', c.at(-s.shoulderX - lerp(0.05, 0.2, up) + side, lerp(s.waistZ - 0.1, s.headZ + 0.12, up), lerp(0.08, 0.2, up)), [-1, -0.4, -0.2]);
}

function yard(renderer) {
  const { scene } = stage(renderer, { sky: 'day', sunDir: [0.35, 0.7, 0.6], center: [0, 1, Z], size: 8 });
  scene.add(lot({ front: 13 }));
  return scene;
}

export function s01(renderer) {
  const scene = yard(renderer);
  const you = cast(scene, 'hero', 'cloth'), neighbor = cast(scene, 'neighbor', 'flat');
  const cam = camera(30);
  return {
    scene,
    camera: cam,
    faces: faces(you, neighbor),
    update(t) {
      for (const [c, x, yaw, from] of [[you, -0.5, 0.55, 0.05], [neighbor, 0.75, -0.55, 1.45]]) {
        const up = smooth(prog(t, from, from + 0.35));
        c.reset().place(x, 0, Z, yaw).pose({ head: [0, Math.sign(yaw) * 0.25, 0] }).stand({ spread: 0.03 });
        hangArms(c);
        wave(c, t, up);
        c.face({ t, mouth: up > 0.5 ? 'open' : 'smile', brow: up * 0.6 });
      }
      orbit(cam, [0, 1.0, Z], lerp(5.2, 4.8, easeInOut(prog(t, 0, 2.6))), 0.05, 0.06);
    },
  };
}

export function s02(renderer) {
  const scene = yard(renderer);
  const you = cast(scene, 'hero', 'cloth');
  const cam = camera(28);
  return {
    scene,
    camera: cam,
    faces: faces(you),
    lens: () => ({ aperture: 0.04, focus: cam.position.distanceTo(cam.userData.look) }),
    update(t) {
      you.reset().place(0, 0, Z, 0.1).pose({ head: [0, 0, Math.sin(t * 2.2) * 0.06] }).stand({ spread: 0.03 });
      hangArms(you);
      wave(you, t, 1 - smooth(prog(t, 1.2, 1.7)));
      you.face({ t, mouth: 'smile', brow: 0.4 });
      orbit(cam, V(0, 1.2, Z).toArray(), lerp(2.7, 2.4, smooth(prog(t, 0, 2.2))), -0.12, 0.04);
    },
  };
}
