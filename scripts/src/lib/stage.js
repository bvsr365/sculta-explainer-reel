// Sky, image-based light and the two shadow lights (sun, and a "sky dome" light whose
// direction changes every sub-frame so that corners and contact points darken).
import * as THREE from 'three';
import { rand } from './ease.js';

export const SKIES = {
  day: { top: '#3f8fe0', mid: '#8cc4f2', low: '#dcefff', ground: '#8d9a78', sun: '#fff0d6', cloud: '#ffffff', clouds: 0.85 },
  morning: { top: '#5a9fe0', mid: '#a5d2f5', low: '#fdebd0', ground: '#98906e', sun: '#ffe2b8', cloud: '#fff6ea', clouds: 0.8 },
  dusk: { top: '#3b4f96', mid: '#c98a9a', low: '#ffc681', ground: '#6e5a55', sun: '#ffb067', cloud: '#ffd2b0', clouds: 0.8 },
  desert: { top: '#3d93dc', mid: '#9fd0ee', low: '#f7e3bd', ground: '#c9a46c', sun: '#ffeac2', cloud: '#fff8ea', clouds: 0.45 },
  hall: { top: '#8fb4d8', mid: '#c4d8e8', low: '#f3ead6', ground: '#a98f6c', sun: '#ffedcc', cloud: '#ffffff', clouds: 0.5 },
  studio: { top: '#2e4466', mid: '#55739a', low: '#8ea7c2', ground: '#3a3a40', sun: '#fff0dc', cloud: '#8ea7c2', clouds: 0 },
  warm: { top: '#2b2430', mid: '#4a3a38', low: '#6b4f3c', ground: '#2a211c', sun: '#ffd9a0', cloud: '#6b4f3c', clouds: 0 },
};

const SKY_FRAG = /* glsl */ `
uniform vec3 top, mid, low, ground, sunColor, cloudColor, sunDir; uniform float clouds, time;
varying vec3 vDir;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.07 + 11.3; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 c = mix(low, mid, smoothstep(0.0, 0.22, y));
  c = mix(c, top, smoothstep(0.18, 0.75, y));
  c = mix(c, ground, smoothstep(0.0, -0.08, y));
  float s = max(dot(d, sunDir), 0.0);
  c += sunColor * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.18);
  if (clouds > 0.0 && y > 0.0) {
    vec2 p = vec2(atan(d.x, -d.z) * 2.6, y * 7.0) + vec2(time * 0.02, 0.0);
    float n = fbm(p + fbm(p * 1.7) * 0.6);
    float cover = smoothstep(0.5, 0.74, n) * smoothstep(0.02, 0.14, y) * (1.0 - smoothstep(0.55, 0.9, y));
    float shade = fbm(p + vec2(0.0, 0.35));
    vec3 cc = mix(cloudColor * 0.82, cloudColor * 1.08, smoothstep(0.35, 0.65, n - shade * 0.5 + 0.2));
    c = mix(c, cc, cover * clouds);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

function skyMaterial(sky, sunDir) {
  const col = (v) => ({ value: new THREE.Color(v) });
  return new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: SKY_FRAG,
    uniforms: {
      top: col(sky.top), mid: col(sky.mid), low: col(sky.low), ground: col(sky.ground), sunColor: col(sky.sun), cloudColor: col(sky.cloud),
      sunDir: { value: sunDir.clone() }, clouds: { value: sky.clouds }, time: { value: 0 },
    },
    side: THREE.BackSide, depthWrite: false,
  });
}

const envCache = new Map();
function environment(renderer, preset) {
  if (envCache.has(preset)) return envCache.get(preset);
  const sky = SKIES[preset];
  const s = new THREE.Scene();
  const mat = skyMaterial({ ...sky, clouds: 0 }, new THREE.Vector3(0.5, 0.6, 0.6).normalize());
  mat.vertexShader = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  envCache.set(preset, tex);
  return tex;
}

/**
 * A scene with sky and lights. sunDir points toward the sun. box: centre and size of the
 * region that needs shadows. Returns { scene, sun, dome, frame(center, size), setSun(dir) }.
 */
export function stage(renderer, {
  sky = 'day', sunDir = [0.45, 0.75, 0.55], sunI = 2.3, domeI = 0.85, envI = 0.55, hemiI = 0.25,
  center = [0, 2, 0], size = 14, softness = 0.035, background = true, mapSize = 2048, domeColor, fog,
} = {}) {
  const preset = { ...SKIES[sky] };
  // with fog on, everything below the horizon takes the fog colour so the town fades into it
  const fogColor = new THREE.Color(preset.low).lerp(new THREE.Color(preset.mid), 0.35);
  if (fog) preset.ground = `#${fogColor.getHexString()}`;
  const scene = new THREE.Scene();
  const dir = new THREE.Vector3(...sunDir).normalize();
  scene.environment = environment(renderer, sky);
  scene.environmentIntensity = envI;
  if (fog) scene.fog = new THREE.Fog(fogColor, fog[0], fog[1]);

  let skyMat = null;
  if (background) {
    skyMat = skyMaterial(preset, dir);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    scene.add(dome);
  }

  const mk = (color, intensity) => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.castShadow = true;
    l.shadow.mapSize.set(mapSize, mapSize);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.02;
    l.shadow.radius = 2;
    scene.add(l, l.target);
    return l;
  };
  const sun = mk(new THREE.Color(preset.sun), sunI);
  const dome = mk(new THREE.Color(domeColor ?? preset.mid).lerp(new THREE.Color('#ffffff'), 0.55), domeI);
  const hemi = new THREE.HemisphereLight(new THREE.Color(preset.mid), new THREE.Color(preset.ground), hemiI);
  scene.add(hemi);

  const state = { center: new THREE.Vector3(...center), size, dir };
  const aim = (light, d) => {
    const dist = state.size * 1.6;
    light.position.copy(state.center).addScaledVector(d, dist);
    light.target.position.copy(state.center);
    const c = light.shadow.camera;
    const half = state.size / 2;
    if (c.right !== half || c.far !== dist + state.size * 1.5) {
      c.left = -half; c.right = half; c.top = half; c.bottom = -half;
      c.near = 0.1;
      c.far = dist + state.size * 1.5;
      c.updateProjectionMatrix();
      light.shadow.normalBias = Math.max(0.015, (state.size / mapSize) * 2.2);
    }
    light.updateMatrixWorld(true);
    light.target.updateMatrixWorld(true);
  };

  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), d = new THREE.Vector3();
  const rig = {
    sun, dome, hemi, state,
    frame(c, s) { state.center.set(...c); if (s) state.size = s; },
    setSun(v) { state.dir.set(...v).normalize(); skyMat?.uniforms.sunDir.value.copy(state.dir); },
    time(t) { if (skyMat) skyMat.uniforms.time.value = t; },
    sample(i, n) {
      // sun: a small disc around its direction
      const a = i * 2.399963, rad = Math.sqrt((i + 0.5) / n) * softness;
      t1.set(0, 1, 0).cross(state.dir).normalize();
      t2.copy(state.dir).cross(t1);
      d.copy(state.dir).addScaledVector(t1, Math.cos(a) * rad).addScaledVector(t2, Math.sin(a) * rad).normalize();
      aim(sun, d);
      // sky dome: evenly spread directions, favouring straight up
      const u = (i + 0.5) / n, phi = i * 2.399963 + 1.7 + rand(i) * 0.3;
      const s = Math.sqrt(u) * 0.93, y = Math.sqrt(1 - s * s);
      aim(dome, d.set(Math.cos(phi) * s, y, Math.sin(phi) * s * 0.85 + 0.15).normalize());
    },
  };
  scene.userData.rig = rig;
  return { scene, rig };
}

/** a camera for the 9:16 frame; fov is vertical */
export function camera(fov = 32, near = 0.1, far = 2000) {
  const c = new THREE.PerspectiveCamera(fov, 1080 / 1920, near, far);
  c.userData.look = new THREE.Vector3();
  return c;
}

export function aimCamera(cam, pos, look, roll = 0) {
  cam.position.set(...pos);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(look[0], look[1], look[2]);
  cam.userData.look.set(...look);
}

/** camera that sees `height` metres at the target distance, looking from a yaw/pitch */
export function orbit(cam, target, height, yaw = 0, pitch = 0) {
  const dist = height / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
  aimCamera(cam, [
    target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
    target[1] + Math.sin(pitch) * dist,
    target[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
  ], target);
  return dist;
}
