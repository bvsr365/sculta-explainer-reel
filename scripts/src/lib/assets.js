// Loads the GLBs exported from Sculta and hands out clones with the shared materials.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material, longAxis } from './materials.js';

const loaded = new Map();

export async function loadAssets(names) {
  const loader = new GLTFLoader();
  await Promise.all(names.map(async (name) => {
    const gltf = await loader.loadAsync(`/assets/${name}.glb`);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material.name;
      o.material = material(mat, { axis: longAxis(o.geometry) });
      o.castShadow = true;
      o.receiveShadow = true;
    });
    loaded.set(name, gltf.scene);
  }));
}

/** A fresh copy of a model; geometry and materials are shared. */
export function model(name) {
  const src = loaded.get(name);
  if (!src) throw new Error(`asset ${name} not loaded`);
  const g = new THREE.Group();
  g.name = `model:${name}`;
  for (const child of src.children) g.add(child.clone(true));
  return g;
}

/** A single named part of a model, placed where it was modelled. */
export function part(name, partName) {
  const src = loaded.get(name);
  const node = src?.getObjectByName(partName);
  if (!node) throw new Error(`no part ${partName} in ${name}`);
  return node.clone(true);
}

export const get = (obj, partName) => {
  const node = obj.getObjectByName(partName);
  if (!node) throw new Error(`no part ${partName} in ${obj.name}`);
  return node;
};

/** Repaint a clone: { old material: new material }. */
export function repaint(obj, map) {
  obj.traverse((o) => {
    if (o.isMesh && map[o.material.name]) o.material = material(map[o.material.name], { axis: longAxis(o.geometry) });
  });
  return obj;
}

/**
 * Bake a static object into one mesh per material, to keep draw calls low.
 * Returns a new Group; the original is left alone.
 */
export function merged(obj) {
  obj.updateMatrixWorld(true);
  const byMat = new Map();
  obj.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry.clone();
    for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
    const push = (matrix) => {
      const gg = g.clone();
      gg.applyMatrix4(matrix);
      // a mirrored copy needs its triangles wound the other way round
      if (matrix.determinant() < 0) {
        const ix = gg.index.array;
        for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
      }
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(gg);
    };
    if (o.isInstancedMesh) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); push(m.premultiply(o.matrixWorld)); }
    } else {
      push(o.matrixWorld);
    }
  });
  const out = new THREE.Group();
  for (const [mat, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
    geos.forEach((x) => x.dispose());
  }
  return out;
}
