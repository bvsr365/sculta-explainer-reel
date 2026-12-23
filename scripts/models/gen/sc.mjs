// Tiny writer for Sculta-Pipe source. Shapes are built at the origin, transformed,
// then moved into place (Sculta's scale/rot act about the world origin).
// Coordinates are Sculta's: Z up, -Y is the front (becomes +Z in Three.js).
import { PALETTE, hexToRgb } from '../../src/palette.js';

export const n = (v) => {
  const s = (Math.round(v * 10000) / 10000).toString();
  return s === '-0' ? '0' : s;
};
export const v3 = (p) => `(${p.map(n).join(',')})`;
const pts2 = (pts) => `[${pts.map((p) => `(${p.map(n).join(',')})`).join(',')}]`;

const xform = (o = {}) => {
  let s = '';
  if (o.scale) s += ` | scale(${o.scale.map(n).join(',')})`;
  if (o.rot) s += ` | rot(${o.rot.map(n).join(',')})`;
  if (o.at) s += ` | move(${o.at.map(n).join(',')})`;
  return s;
};

export const S = {
  ball: (r, o = {}) => `sphere(${n(r)}, segs=${o.segs ?? 20}, rings=${o.rings ?? Math.max(8, Math.round((o.segs ?? 20) * 0.7))})${xform(o)}`,
  box: (size, o = {}) => {
    const min = Math.min(...size);
    const bevel = Math.min(o.bevel ?? min * 0.12, min * 0.45);
    let s = `box(${size.map(n).join(',')})`;
    if (bevel > 0.0005) s += ` | bevel(all, ${n(bevel)}, ${o.bsegs ?? 2})`;
    return s + xform(o);
  },
  // sharp box: no bevel, for big flat things where bevels cost triangles
  slab: (size, o = {}) => `box(${size.map(n).join(',')})${xform(o)}`,
  cyl: (r, h, o = {}) => `cyl(${n(r)}, ${n(h)}, segs=${o.segs ?? 20}${o.axis ? `, axis=${o.axis}` : ''})${xform(o)}`,
  cone: (r0, r1, h, o = {}) => `cone(${n(r0)}, ${n(r1)}, ${n(h)}, segs=${o.segs ?? 20})${xform(o)}`,
  // square bar between two points
  beam: (a, b, w, o = {}) => {
    const h = (o.h ?? w) / 2, k = w / 2;
    return `sweep(${pts2([[-k, -h], [k, -h], [k, h], [-k, h]])}, [${v3(a)},${v3(b)}])`;
  },
  torus: (R, r, o = {}) => `torus(${n(R)}, ${n(r)}, segs=${o.segs ?? 32}, rings=${o.rings ?? 10})${xform(o)}`,
  pipe: (ro, ri, h, o = {}) => `pipe(${n(ro)}, ${n(ri)}, ${n(h)})${xform(o)}`,
  tube: (points, r, o = {}) => `tube([${points.map(v3).join(',')}], r=${n(r)})${xform(o)}`,
  extrude: (pts, z0, z1, o = {}) => {
    const holes = o.holes ? `, holes=[${o.holes.map(pts2).join(',')}]` : '';
    return `extrude2d(${pts2(pts)}, ${n(z0)}, ${n(z1)}${holes})${xform(o)}`;
  },
  // profile in the X-Z plane (x right, z up), extruded in Y from y0 to y1
  wall: (pts, y0, y1, o = {}) => {
    const holes = o.holes ? `, holes=[${o.holes.map(pts2).join(',')}]` : '';
    return `extrude2d(${pts2(pts)}, ${n(-y1)}, ${n(-y0)}${holes}) | rot(90,0,0)${xform(o)}`;
  },
  revolve: (profile, o = {}) => `revolve(${pts2(profile)}, segs=${o.segs ?? 24})${xform(o)}`,
  loft: (sections, o = {}) => {
    const s = sections.map(([z, pts]) => `(${n(z)}, ${pts2(pts)})`).join(',');
    return `loft([${s}])${o.sub ? ` | subsurf(${o.sub})` : ''}${xform(o)}`;
  },
};

// superellipse outline, p=2 is an ellipse, larger p is squarer
export function ring(rx, ry, { p = 2.4, count = 16, cx = 0, cy = 0 } = {}) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    pts.push([cx + Math.sign(c) * rx * Math.abs(c) ** (2 / p), cy + Math.sign(s) * ry * Math.abs(s) ** (2 / p)]);
  }
  return pts;
}

export class Model {
  constructor(title) {
    this.title = title;
    this.lines = [];
    this.groups = [];
  }

  matExpr(name) {
    const m = PALETTE[name];
    if (!m) throw new Error(`unknown material ${name}`);
    let s = `mat("${name}", color=${v3(hexToRgb(m.c))}, roughness=${n(m.r ?? 0.6)}, metallic=${n(m.m ?? 0)}`;
    if (m.e) s += `, emissive=${v3(hexToRgb(m.e))}`;
    return s + ')';
  }

  /** A named, separately movable part with its hinge at `pivot`. */
  part(name, pivot = [0, 0, 0]) {
    const model = this;
    const pieces = [];
    const group = {
      name,
      pivot,
      pieces,
      add(expr, mat, o = {}) {
        const id = `${name}__${pieces.length}`;
        const sm = o.flat ? 'flat()' : `smooth(${n(o.smooth ?? 40)})`;
        model.lines.push(`${id} = ${expr} | ${model.matExpr(mat)} | ${sm}`);
        pieces.push(id);
        return group;
      },
    };
    this.groups.push(group);
    return group;
  }

  source() {
    const out = [`# ${this.title}`, '# Sculta-Pipe source, Z up, -Y front. Every group is a node in the GLB.'];
    out.push(...this.lines);
    for (const g of this.groups) {
      if (!g.pieces.length) throw new Error(`empty part ${g.name}`);
      out.push(`${g.name} = group("${g.name}", [${g.pieces.map((p) => `"${p}"`).join(',')}], pivot=${v3(g.pivot)})`);
    }
    return out.join('\n') + '\n';
  }
}

export const circle = (r, count = 48, cx = 0, cy = 0) => Array.from({ length: count }, (_, i) => {
  const a = (i / count) * Math.PI * 2;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});
