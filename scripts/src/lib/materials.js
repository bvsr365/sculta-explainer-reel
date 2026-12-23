// Materials by palette name, with small procedural textures and a soft rim light.
import * as THREE from 'three';
import { PALETTE } from '../palette.js';

export const uniforms = { uTime: { value: 0 } };

const NOISE = /* glsl */ `
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return vn(p) * 0.55 + vn(p * 2.13 + 7.1) * 0.3 + vn(p * 4.37 + 19.7) * 0.15; }
`;

// Each pattern edits diffuseColor. p = object position, w = world position, n = world normal.
const PATTERNS = {
  cloth: 'diffuseColor.rgb *= 0.95 + 0.1 * fbm(p * 38.0);',
  tweed: 'diffuseColor.rgb *= 0.8 + 0.42 * vn(p * 70.0);',
  hair: 'diffuseColor.rgb *= 0.82 + 0.36 * fbm(p * vec3(60.0, 14.0, 60.0));',
  wood: `vec3 q = p * AXIS;
    float g = fbm(q * 9.0);
    float line = smoothstep(0.35, 0.5, abs(fract(g * 7.0) - 0.5));
    diffuseColor.rgb *= 0.8 + 0.34 * fbm(q * 3.5) + 0.13 * line;`,
  rings: `float d = length(p.xy) + length(p.z) * 0.15 + 0.02 * vn(p * 9.0);
    diffuseColor.rgb *= 0.88 + 0.2 * smoothstep(0.2, 0.8, abs(fract(d * 14.0) - 0.5) * 2.0);`,
  rope: 'diffuseColor.rgb *= 0.75 + 0.45 * smoothstep(0.2, 0.8, abs(fract((p.y + p.x * 0.6) * 26.0) - 0.5) * 2.0);',
  stone: `diffuseColor.rgb *= 0.82 + 0.32 * fbm(w * 3.1);
    diffuseColor.rgb *= 1.0 - 0.16 * step(0.78, vn(w * 23.0));`,
  concrete: `diffuseColor.rgb *= 0.9 + 0.18 * fbm(w * 2.2);
    diffuseColor.rgb *= 1.0 - 0.13 * step(0.8, vn(w * 31.0)); diffuseColor.rgb *= 1.0 + 0.1 * step(0.84, vn(w * 19.0 + 5.0));`,
  brick: `vec2 uv = abs(n.y) > 0.6 ? w.xz : vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y);
    float row = floor(uv.y / 0.26);
    vec2 cell = vec2(uv.x / 0.56 + 0.5 * mod(row, 2.0), uv.y / 0.26);
    vec2 f = fract(cell);
    float mort = 1.0 - step(0.045, f.x) * step(0.1, f.y);
    diffuseColor.rgb *= 0.82 + 0.36 * h13(vec3(floor(cell), 3.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.55, 0.46), mort * 0.85);`,
  tile: `float row = w.y / 0.22 + w.z * 0.001;
    float f = fract(row);
    diffuseColor.rgb *= 0.78 + 0.32 * smoothstep(0.0, 0.35, f) + 0.16 * h13(vec3(floor(row), floor(w.x / 0.3), 1.0));`,
  grass: `diffuseColor.rgb *= 0.78 + 0.42 * fbm(w * 1.3);
    diffuseColor.rgb *= 0.9 + 0.22 * vn(w * vec3(14.0, 3.0, 14.0));`,
  soil: `diffuseColor.rgb *= 0.82 + 0.34 * fbm(w * 2.4);
    diffuseColor.rgb *= 1.0 - 0.22 * step(0.77, vn(w * 9.0));`,
  gravel: `vec3 c = w * 6.0; float v = h13(floor(c + 0.35 * vec3(vn(c), vn(c + 4.0), vn(c + 9.0))));
    diffuseColor.rgb *= 0.68 + 0.62 * v;`,
  leaves: `diffuseColor.rgb *= 0.74 + 0.5 * fbm(w * 4.5);
    diffuseColor.rgb *= 1.0 + 0.22 * step(0.72, vn(w * 11.0));`,
};

const cache = new Map();

/** axis: 0,1,2 = long axis of the mesh, used to run wood grain along it */
export function material(name, { axis = 0, rim = true, ...over } = {}) {
  const def = PALETTE[name];
  if (!def) throw new Error(`unknown material ${name}`);
  const key = `${name}|${def.p === 'wood' ? axis : 0}|${rim}|${JSON.stringify(over)}`;
  if (cache.has(key)) return cache.get(key);

  const m = new THREE.MeshStandardMaterial({
    name,
    color: new THREE.Color(def.c),
    roughness: def.r ?? 0.6,
    metalness: def.m ?? 0,
    envMapIntensity: 1,
  });
  if (def.e) {
    m.emissive = new THREE.Color(def.e);
    m.emissiveIntensity = def.ei ?? 1;
  }
  Object.assign(m, over);

  const pattern = def.p;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vWorld;\nvarying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vObj = position;
        vec4 wp_ = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_;
        #endif
        vWorld = (modelMatrix * wp_).xyz;
        vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    let frag = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uTime;\nvarying vec3 vObj;\nvarying vec3 vWorld;\nvarying vec3 vWN;\n${NOISE}`);
    if (pattern) {
      const ax = ['vec3(0.16, 1.0, 1.0)', 'vec3(1.0, 0.16, 1.0)', 'vec3(1.0, 1.0, 0.16)'][axis];
      frag = frag.replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 p = vObj; vec3 w = vWorld; vec3 n = vWN; ${PATTERNS[pattern].replaceAll('AXIS', ax)} }`);
    }
    if (rim) {
      frag = frag.replace('#include <opaque_fragment>', `
        float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += diffuseColor.rgb * vec3(0.9, 0.95, 1.0) * rimF * 0.22;
        #include <opaque_fragment>`);
    }
    shader.fragmentShader = frag;
  };
  m.customProgramCacheKey = () => `${pattern}|${axis}|${rim}`;
  cache.set(key, m);
  return m;
}

export function longAxis(geometry) {
  geometry.computeBoundingBox();
  const b = geometry.boundingBox;
  const s = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
  return s.indexOf(Math.max(...s));
}
