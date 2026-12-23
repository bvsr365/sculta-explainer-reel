// Draws one frame as the average of many jittered sub-frames. That one trick gives
// soft sun shadows, sky occlusion in corners, real motion blur, clean edges and a
// little depth of field, all deterministic. Then tone map, bloom and cut whips.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { uniforms } from './materials.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const halton = (i, base) => {
  let f = 1, r = 0;
  while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); }
  return r;
};

export class Pipeline {
  constructor(canvas, width = 1080, height = 1920) {
    this.w = width;
    this.h = height;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(width, height, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    this.renderer = r;

    const rt = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...extra });
    this.rtSample = rt(width, height, { depthBuffer: true });
    this.rtAccum = rt(width, height);
    const bw = Math.round(width / 4), bh = Math.round(height / 4);
    this.rtBloomA = rt(bw, bh);
    this.rtBloomB = rt(bw, bh);
    this.bloomTexel = new THREE.Vector2(1 / bw, 1 / bh);

    this.add = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: 'uniform sampler2D tex; uniform float weight; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb * weight, 1.0); }',
      uniforms: { tex: { value: null }, weight: { value: 1 } },
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      depthTest: false, depthWrite: false,
    }));

    this.bright = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: `uniform sampler2D tex; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tex, vUv).rgb; float l = max(c.r, max(c.g, c.b));
          gl_FragColor = vec4(c * smoothstep(1.15, 2.2, l), 1.0); }`,
      uniforms: { tex: { value: null } }, depthTest: false, depthWrite: false,
    }));
    this.blur = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
        void main(){ vec3 s = vec3(0.0); float t = 0.0;
          for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 22.0); s += texture2D(tex, vUv + dir * float(i)).rgb * w; t += w; }
          gl_FragColor = vec4(s / t, 1.0); }`,
      uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    }));

    this.final = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D tex, bloom; uniform float exposure, offset, blur, bloomAmt, vignette, sat; varying vec2 vUv;
        vec3 neutral(vec3 color){
          float x = min(color.r, min(color.g, color.b));
          float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
          color -= off;
          float peak = max(color.r, max(color.g, color.b));
          if (peak < 0.76) return color;
          float d = 0.24;
          float newPeak = 1.0 - d * d / (peak + d - 0.76);
          color *= newPeak / peak;
          float g = 1.0 - 1.0 / (0.15 * (peak - newPeak) + 1.0);
          return mix(color, vec3(newPeak), g);
        }
        float mirror(float u){ return 1.0 - abs(mod(u, 2.0) - 1.0); }
        vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 c = vec3(0.0);
          if (blur > 0.0005 || abs(offset) > 0.0005) {
            float j = h(vUv * 517.0) - 0.5;
            for (int i = 0; i < 40; i++) {
              float k = (float(i) + 0.5 + j) / 40.0 - 0.5;
              vec2 uv = vec2(mirror(vUv.x + offset + k * blur), vUv.y);
              c += texture2D(tex, uv).rgb + texture2D(bloom, uv).rgb * bloomAmt;
            }
            c /= 40.0;
          } else {
            c = texture2D(tex, vUv).rgb + texture2D(bloom, vUv).rgb * bloomAmt;
          }
          c = neutral(c * exposure);
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, sat);
          vec2 q = (vUv - 0.5) * vec2(0.8, 1.0);
          c *= 1.0 - vignette * smoothstep(0.25, 0.75, length(q));
          gl_FragColor = vec4(srgb(clamp(c, 0.0, 1.0)) + (h(vUv * 911.0) - 0.5) / 255.0, 1.0);
        }`,
      uniforms: {
        tex: { value: null }, bloom: { value: null }, exposure: { value: 1 }, offset: { value: 0 }, blur: { value: 0 },
        bloomAmt: { value: 0.55 }, vignette: { value: 0.22 }, sat: { value: 1.06 },
      },
      depthTest: false, depthWrite: false,
    }));
  }

  /**
   * shot: { scene, camera, light, update(local) }, local: seconds since the shot started
   * whip: { offset, blur } in screen widths
   */
  render(shot, local, { samples = 16, fps = 30, shutter = 0.5, whip = null } = {}) {
    const r = this.renderer;
    const { scene, camera } = shot;
    const rig = scene.userData.rig;
    r.setRenderTarget(this.rtAccum);
    r.setClearColor(0x000000, 1);
    r.clear();
    this.add.material.uniforms.weight.value = 1 / samples;

    for (let i = 0; i < samples; i++) {
      // strata in time, shuffled against the light samples so they don't correlate
      const ti = (i * 7 + 3) % samples;
      const dt = samples > 1 ? ((ti + 0.5) / samples - 0.5) * (shutter / fps) : 0;
      uniforms.uTime.value = local + dt;
      shot.update(local + dt);
      camera.updateMatrixWorld(true);

      const jx = samples > 1 ? halton(i + 1, 2) - 0.5 : 0;
      const jy = samples > 1 ? halton(i + 1, 3) - 0.5 : 0;
      let ox = 0, oy = 0;
      const savedPos = camera.position.clone();
      const lens = shot.lens?.(local + dt);
      if (lens && lens.aperture > 0 && samples > 1) {
        const a = i * 2.399963, rad = Math.sqrt((i + 0.5) / samples) * lens.aperture;
        const dx = Math.cos(a) * rad, dy = Math.sin(a) * rad;
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        camera.position.addScaledVector(right, dx).addScaledVector(up, dy);
        const k = this.h / (2 * lens.focus * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
        ox = -dx * k;
        oy = dy * k;
      }
      camera.setViewOffset(this.w, this.h, jx + ox, jy + oy, this.w, this.h);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      rig?.sample(i, samples, camera);

      r.setRenderTarget(this.rtSample);
      r.render(scene, camera);
      this.add.material.uniforms.tex.value = this.rtSample.texture;
      r.setRenderTarget(this.rtAccum);
      r.autoClear = false;
      this.add.render(r);
      r.autoClear = true;
      camera.position.copy(savedPos);
    }
    camera.clearViewOffset();

    this.bright.material.uniforms.tex.value = this.rtAccum.texture;
    r.setRenderTarget(this.rtBloomA);
    this.bright.render(r);
    for (const [from, to, x, y] of [[this.rtBloomA, this.rtBloomB, 1.3, 0], [this.rtBloomB, this.rtBloomA, 0, 1.3]]) {
      this.blur.material.uniforms.tex.value = from.texture;
      this.blur.material.uniforms.dir.value.set(x * this.bloomTexel.x, y * this.bloomTexel.y);
      r.setRenderTarget(to);
      this.blur.render(r);
    }

    const u = this.final.material.uniforms;
    u.tex.value = this.rtAccum.texture;
    u.bloom.value = this.rtBloomA.texture;
    u.exposure.value = shot.light?.exposure ?? 1;
    u.vignette.value = shot.light?.vignette ?? 0.2;
    u.offset.value = whip?.offset ?? 0;
    u.blur.value = whip?.blur ?? 0;
    r.setRenderTarget(null);
    this.final.render(r);
  }
}
