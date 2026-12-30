// Modelling helpers: lofts, limbs and mesh merging. Everything is original geometry built in code.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/jsm/geometries/RoundedBoxGeometry.js';
// Detail level for scenery and traffic; the bike sets its own ring counts.
export const D = { q: 1 };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// sections: {z,y,w,t,b,e} = centre height, half width, height above/below centre, superellipse exponent
export function loft(sec, ring = 64, steps = 96, cap = true) {
  ring = Math.max(12, Math.round(ring * D.q)); steps = Math.max(8, Math.round(steps * D.q));
  const pos = [], uv = [], idx = [], n = sec.length - 1, K = ['z', 'y', 'w', 't', 'b', 'e'];
  const S = sec.map(s => ({ e: 2.4, ...s, b: s.b ?? s.t }));
  for (let i = 0; i <= steps; i++) {
    const f = i / steps * n, k = Math.min(n - 1, f | 0), q = f - k, o = {};
    for (const p of K) o[p] = cr(S[Math.max(0, k - 1)][p], S[k][p], S[k + 1][p], S[Math.min(n, k + 2)][p], q);
    o.w = Math.max(o.w, .001); o.t = Math.max(o.t, .001); o.b = Math.max(o.b, .001);
    for (let j = 0; j <= ring; j++) { const a = j / ring * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), m = 2 / o.e;
      pos.push(Math.sign(c) * Math.abs(c) ** m * o.w, o.y + Math.sign(s) * Math.abs(s) ** m * (s > 0 ? o.t : o.b), o.z); uv.push(j / ring, i / steps); }
  }
  const R = ring + 1;
  for (let i = 0; i < steps; i++) for (let j = 0; j < ring; j++) { const a = i * R + j; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  if (S[0].z < S[n].z) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  if (cap) for (const [i, fl] of [[0, S[0].z > S[n].z], [steps, S[0].z < S[n].z]]) { const o = pos.length / 3, b = i * R; let y = 0; for (let j = 0; j < ring; j++) y += pos[(b + j) * 3 + 1]; pos.push(0, y / ring, pos[b * 3 + 2]); uv.push(.5, .5); for (let j = 0; j < ring; j++) fl ? idx.push(o, b + j, b + j + 1) : idx.push(o, b + j + 1, b + j); }
  return finish(pos, uv, idx, R, steps);
}
function finish(pos, uv, idx, R, steps) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; // weld the seam so highlights run across it
  for (let i = 0; i <= steps; i++) { const a = i * R, b = a + R - 1, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
// Variable-radius tube with rounded ends: pts [[x,y,z,r,squash?]]
export function limb(pts, ring = 28, steps = 40) {
  ring = Math.max(6, Math.round(ring * D.q)); steps = Math.max(5, Math.round(steps * D.q));
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2])), false, 'centripetal'), fr = c.computeFrenetFrames(steps, false), pos = [], uv = [], idx = [], R = ring + 1, n = pts.length - 1;
  const rows = []; for (let i = 0; i <= 5; i++) rows.push([0, -Math.cos(i / 6 * Math.PI / 2), Math.sin(i / 6 * Math.PI / 2)]);
  for (let i = 0; i <= steps; i++) rows.push([i, 0, 1]); for (let i = 5; i >= 0; i--) rows.push([steps, Math.cos(i / 6 * Math.PI / 2), Math.sin(i / 6 * Math.PI / 2)]);
  rows.forEach(([i, off, sc], row) => { const t = i / steps, f = t * n, k = Math.min(n - 1, f | 0), q = f - k, r = cr(pts[Math.max(0, k - 1)][3], pts[k][3], pts[k + 1][3], pts[Math.min(n, k + 2)][3], q), p = c.getPoint(t).addScaledVector(fr.tangents[i], off * r * .8);
    for (let j = 0; j <= ring; j++) { const a = j / ring * Math.PI * 2, v = p.clone().addScaledVector(fr.normals[i], Math.cos(a) * r * Math.max(sc, .02)).addScaledVector(fr.binormals[i], Math.sin(a) * r * Math.max(sc, .02)); pos.push(v.x, v.y, v.z); uv.push(j / ring * 2, row / rows.length * 4); } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < ring; j++) { const a = i * R + j; idx.push(a, a + 1, a + R, a + 1, a + R + 1, a + R); }
  return finish(pos, uv, idx, R, rows.length - 1);
}
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s)); g.applyMatrix4(m); return g; };
export const rbox = (w, h, d, r = .03, seg = 4) => new RoundedBoxGeometry(w, h, d, Math.max(1, Math.round(seg * D.q)), Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r1, r2, h, s = 32, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, open);
export const wheelAxis = g => { g.rotateZ(Math.PI / 2); return g; };
export const lathe = (pts, s = 64) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), Math.max(12, Math.round(s * D.q)));
export const tube = (pts, r, seg = 48, ring = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, ring);
export const mirror = g => { const m = g.clone(); m.scale(-1, 1, 1); const i = m.index; if (i) { for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } } return m; };
export function extrude(shape, depth, bevel = .006, curve = 10) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: curve }); return g; }
export function merge(list) {
  return mergeGeometries(list.map(g => { if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aM'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {}; g.groups = []; return g; }));
}
const C = new THREE.Color();
// Tag geometry for the uber material: colour + metal, rough, emissive strength, paint mask
export function part(g, color, metal = 0, rough = .6, emis = 0, paint = 0) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), m = new Float32Array(n * 4); C.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; m[i * 4] = metal; m[i * 4 + 1] = rough; m[i * 4 + 2] = emis; m[i * 4 + 3] = paint; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 4)); return g;
}
export const tris = o => { let n = 0; o.traverse(m => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return n; };
