// Traffic vehicles, each merged into a single draw call and instanced.
import * as THREE from 'three';
import { loft, at, rbox, cyl, wheelAxis, lathe, part, merge } from './geo.js';
const P = at, K = { glass: ['#07090b', .6, .08], black: ['#0d0e10', .1, .7], chrome: ['#c9ccd0', 1, .2], tyre: ['#0c0c0d', 0, .9] };
const k = (g, n) => part(g, ...K[n]);
function wheels(list, x, zs, r, w) {
  for (const z of zs) for (const s of [-1, 1]) {
    const t = lathe([[r * .62, -w / 2], [r * .93, -w / 2], [r, -w * .36], [r, w * .36], [r * .93, w / 2], [r * .62, w / 2]], 36), h = lathe([[0, w * .3], [r * .16, w * .3], [r * .2, w * .16], [r * .5, w * .24], [r * .62, w * .46], [r * .64, w * .3]], 30);
    if (s > 0) h.rotateX(Math.PI); wheelAxis(t); wheelAxis(h); list.push(k(P(t, s * x, r, z), 'tyre'), k(P(h, s * x, r, z), 'chrome'));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; list.push(k(P(rbox(.03, r * .5, .05, .01, 2), s * (x + w * .36), r + Math.cos(a) * r * .34, z + Math.sin(a) * r * .34, a), 'chrome')); }
  }
}
const lamp = (g, c, e) => part(g, c, 0, .3, e);
function car() {
  const o = [];
  o.push(part(loft([{ z: -2.12, y: .52, w: .5, t: .1 }, { z: -2.06, y: .52, w: .74, t: .17, b: .22, e: 4 }, { z: -1.75, y: .54, w: .86, t: .24, b: .28, e: 4.5 }, { z: -1, y: .56, w: .9, t: .33, b: .32, e: 4.5 }, { z: 0, y: .57, w: .91, t: .35, b: .33, e: 4.5 }, { z: 1, y: .59, w: .91, t: .36, b: .34, e: 4.5 }, { z: 1.8, y: .62, w: .86, t: .33, b: .32, e: 4.5 }, { z: 2.06, y: .62, w: .78, t: .26, b: .24, e: 4 }, { z: 2.12, y: .62, w: .6, t: .16 }], 56, 70), '#ffffff', .35, .3, 0, 1));
  o.push(part(loft([{ z: -.72, y: 1.36, w: .5, t: .015 }, { z: -.55, y: 1.41, w: .6, t: .03, e: 4 }, { z: .4, y: 1.45, w: .63, t: .04, e: 4 }, { z: 1.15, y: 1.40, w: .6, t: .03, e: 4 }, { z: 1.4, y: 1.34, w: .52, t: .015 }], 40, 30), '#ffffff', .35, .3, 0, 1));
  o.push(k(loft([{ z: -1.2, y: .86, w: .72, t: .02 }, { z: -.95, y: .96, w: .74, t: .12, e: 4 }, { z: -.6, y: 1.1, w: .7, t: .29, b: .25, e: 4 }, { z: .3, y: 1.12, w: .71, t: .32, b: .3, e: 4.5 }, { z: 1.2, y: 1.1, w: .69, t: .28, b: .25, e: 4 }, { z: 1.7, y: .96, w: .7, t: .1, b: .1, e: 4 }, { z: 1.85, y: .9, w: .66, t: .02 }], 48, 44), 'glass'));
  for (const s of [-1, 1]) { o.push(part(P(rbox(.035, .56, .05, .015), s * .7, 1.13, .28, 0, 0, s * .12), '#fff', .35, .3, 0, 1), lamp(P(rbox(.34, .09, .1, .03), s * .6, .64, -2.0, 0, s * -.35), '#fff2dc', 9), lamp(P(rbox(.36, .1, .09, .03), s * .6, .76, 2.03, 0, s * .28), '#ff0a05', 2.6), part(P(rbox(.16, .11, .1, .04), s * .98, .98, -.72), '#fff', .3, .3, 0, 1), k(P(rbox(.02, .02, .16, .008), s * .925, .74, .55), 'chrome'), k(P(rbox(.05, .06, 2.5, .02), s * .88, .25, 0), 'black')); }
  o.push(k(P(rbox(.9, .14, .06, .02), 0, .46, -2.1), 'black'), k(P(rbox(1.3, .16, .1, .04), 0, .36, 2.06), 'black'), part(P(rbox(.5, .11, .015, .005), 0, .5, 2.13), '#f0f0ea', 0, .5, .12), part(P(rbox(.5, .11, .015, .005), 0, .4, -2.14), '#f0f0ea', 0, .5), lamp(P(rbox(.3, .02, .02, .006), 0, 1.36, 1.42), '#ff0a05', 2));
  wheels(o, .8, [-1.32, 1.3], .33, .22); return merge(o);
}
function rickshaw() {
  const o = [], G = '#0e6b3a', Y = '#f4b400';
  o.push(part(loft([{ z: -1.32, y: .72, w: .12, t: .14 }, { z: -1.22, y: .74, w: .3, t: .3, b: .3, e: 3 }, { z: -.9, y: .7, w: .5, t: .32, b: .36, e: 3.4 }, { z: -.2, y: .52, w: .64, t: .16, b: .2, e: 5 }, { z: .3, y: .58, w: .66, t: .24, b: .24, e: 5 }, { z: 1.2, y: .64, w: .66, t: .34, b: .3, e: 5 }, { z: 1.34, y: .64, w: .6, t: .28, b: .22, e: 4 }], 48, 50), G, .1, .45));
  o.push(part(loft([{ z: -1.02, y: 1.62, w: .5, t: .02 }, { z: -.9, y: 1.66, w: .58, t: .08, b: .04, e: 4 }, { z: 0, y: 1.7, w: .64, t: .1, b: .05, e: 4 }, { z: 1.1, y: 1.66, w: .64, t: .1, b: .06, e: 4 }, { z: 1.3, y: 1.56, w: .6, t: .06, b: .08, e: 4 }], 40, 30), Y, 0, .75));
  o.push(part(P(rbox(1.26, .74, .08, .05), 0, 1.22, 1.27), Y, 0, .75), k(P(rbox(.7, .28, .02, .02), 0, 1.36, 1.315), 'glass'), k(P(rbox(.92, .56, .03, .03), 0, 1.33, -.98, -.18), 'glass'));
  for (const s of [-1, 1]) o.push(part(P(rbox(.05, .8, .05, .015), s * .52, 1.28, -.95, -.15), G, .1, .5), part(P(rbox(.05, .85, .05, .015), s * .62, 1.25, .25), G, .1, .5), part(P(rbox(.05, .7, .9, .03), s * .63, 1.25, .84), Y, 0, .75), lamp(P(rbox(.12, .16, .04, .03), s * .52, .8, 1.335), '#ff0a05', 2.6), lamp(P(cyl(.05, .05, .03, 20), s * .33, .85, -1.2, 1.57), '#ffb347', 4));
  o.push(lamp(P(cyl(.1, .1, .05, 28), 0, .84, -1.3, 1.57), '#fff0d2', 8), k(P(rbox(1.2, .08, .05, .02), 0, .42, 1.36), 'black'), part(P(rbox(.42, .12, .015, .004), 0, .56, 1.345), '#f2c21a', 0, .5, .1), k(P(rbox(1.1, .4, .4, .06), 0, .95, .8), 'black'));
  wheels(o, .52, [.92], .24, .13); wheels(o, .035, [-1.02], .24, .07); return merge(o);
}
function truck() {
  const o = [], tr = ['#c4391d', '#f0a81c', '#127a78', '#efe6d2'];
  o.push(part(P(rbox(2.3, 2.2, 1.9, .16), 0, 1.75, -3.1), '#fff', .1, .4, 0, 1), k(P(rbox(2.0, .85, .06, .05), 0, 2.15, -4.05), 'glass'), k(P(rbox(2.34, .7, .9, .04), 0, 2.12, -3.2), 'glass'), part(P(rbox(2.42, .4, .5, .08), 0, 2.95, -3.7), tr[1], 0, .5), k(P(rbox(1.5, .5, .08, .03), 0, 1.25, -4.07), 'black'), k(P(rbox(2.35, .3, .3, .06), 0, .72, -4.0), 'chrome'));
  o.push(part(P(rbox(2.42, 2.3, 5.5, .06), 0, 2.25, 1.0), '#7a3b22', 0, .7), k(P(rbox(1.1, .3, 7.4, .04), 0, .85, .2), 'black'));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) o.push(part(P(rbox(.05, 2.2, .1, .02, 2), s * 1.22, 2.25, -1.5 + i * .62), tr[1], 0, .5));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) o.push(part(P(rbox(.03, .32, 5.3, .01, 2), s * 1.215, 1.4 + i * .55, 1), tr[i], 0, .5));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(part(P(rbox(.54, .66, .04, .03, 2), -.87 + c * .58, 1.52 + r * .72, 3.77), tr[(r + c) % 4], 0, .5), part(P(new THREE.TorusGeometry(.16, .035, 8, 24), -.87 + c * .58, 1.52 + r * .72, 3.79), tr[(r + c + 2) % 4], 0, .5));
  for (const s of [-1, 1]) o.push(lamp(P(rbox(.3, .24, .06, .05), s * .85, 1.0, -4.12), '#fff0d2', 8), lamp(P(rbox(.34, .14, .05, .02), s * .95, .98, 3.8), '#ff0a05', 2.8), lamp(P(rbox(.12, .06, .04, .02), s * 1.1, 3.38, 3.78), '#ff5a12', 5), k(P(rbox(.12, .5, .06, .03), s * 1.38, 2.2, -3.95), 'black'));
  for (let i = -2; i < 3; i++) o.push(lamp(P(rbox(.1, .06, .05, .02), i * .42, 3.18, -3.96), '#ffa62b', 5));
  o.push(part(P(rbox(.55, .14, .02, .005), 0, .92, 3.8), '#f2c21a', 0, .5, .1), k(P(rbox(2.2, .12, .1, .03), 0, .62, 3.75), 'chrome'));
  wheels(o, 1.0, [-2.9, 1.6, 2.7], .5, .34); return merge(o);
}
function bus() {
  const o = [];
  o.push(part(P(rbox(2.5, 2.75, 10.4, .26, 6), 0, 1.85, 0), '#fff', .15, .35, 0, 1), k(P(rbox(2.2, 1.15, .08, .06), 0, 2.25, -5.18), 'glass'), k(P(rbox(1.9, .8, .06, .06), 0, 2.45, 5.18), 'glass'), part(P(rbox(2.54, .2, 10, .04), 0, 1.25, 0), '#f2ede0', .1, .4), part(P(rbox(1.9, .6, 3, .14), 0, 3.3, 1), '#dcd8cc', .1, .5));
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) o.push(part(P(rbox(.05, .82, 1.18, .05), s * 1.245, 2.2, -4 + i * 1.32), '#ffc986', 0, .15, .85));
  for (const s of [-1, 1]) o.push(lamp(P(rbox(.42, .2, .06, .05), s * .85, .95, -5.19), '#fff4e0', 9), lamp(P(rbox(.16, .6, .06, .04), s * 1.05, 1.4, 5.19), '#ff0a05', 2.6), lamp(P(rbox(.12, .06, .05, .02), s * .95, 3.12, 5.16), '#ff6a14', 4), k(P(rbox(.14, .5, .08, .04), s * 1.42, 2.3, -5.3), 'black'));
  o.push(lamp(P(rbox(1.5, .24, .05, .03), 0, 3.0, -5.17), '#ffab2e', 3), lamp(P(rbox(.7, .2, .05, .03), 0, 3.0, 5.17), '#ffab2e', 2.4), part(P(rbox(.55, .14, .02, .005), 0, .72, 5.2), '#f2c21a', 0, .5, .1), k(P(rbox(2.4, .3, .14, .06), 0, .5, 5.18), 'black'), k(P(rbox(2.4, .3, .14, .06), 0, .5, -5.18), 'black'));
  wheels(o, 1.08, [-3.3, 2.9], .5, .3); return merge(o);
}
export const TYPES = [
  { make: car, n: 14, hw: .92, hl: 2.1, v: [17, 25], w: 6, col: ['#8f1d1a', '#d9d6cd', '#2a2d31', '#15506b', '#a9acae', '#c98a12', '#e9e6df'] },
  { make: rickshaw, n: 7, hw: .68, hl: 1.35, v: [11, 14], w: 3, col: ['#ffffff'] },
  { make: truck, n: 6, hw: 1.22, hl: 4, v: [13, 17], w: 2, col: ['#d8551f', '#1f5f8a', '#d9a514'] },
  { make: bus, n: 5, hw: 1.28, hl: 5.2, v: [15, 19], w: 1.5, col: ['#b3231b', '#1f6f73', '#d5a11a'] },
];
export const LANES = [-6, -2, 2, 6]; // left pair runs with you, right pair runs at you
export class Traffic {
  constructor(parent, mat) {
    this.list = []; this.t = 0; this.next = [0, 0, 0, 0];
    TYPES.forEach(T => { T.mesh = new THREE.InstancedMesh(T.make(), mat, T.n); T.mesh.castShadow = true; T.mesh.receiveShadow = true; T.mesh.frustumCulled = false; T.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(T.mesh);
      T.pool = [...Array(T.n)].map((_, i) => ({ T, i, on: false, z: 0, x: 0, lane: 0, v: 0, tx: 0, yaw: 0 })); T.pool.forEach(c => { c.col = new THREE.Color(T.col[c.i % T.col.length]); T.mesh.setColorAt(c.i, c.col); }); T.mesh.count = 0; });
    this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.qn = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1);
  }
  hide(c) { c.on = false; }
  clear(near = 1e9) { this.list = this.list.filter(c => { if (Math.abs(c.z) < near) { this.hide(c); return false; } return true; }); if (near > 1e8) this.next = [90, 40, 130, 200]; }
  spawn(lane, z) {
    let r = Math.random() * 12.5, T = TYPES[0]; for (const t of TYPES) { r -= t.w; if (r <= 0) { T = t; break; } }
    const c = T.pool.find(c => !c.on); if (!c) return; const same = lane < 2;
    Object.assign(c, { on: true, z, lane, x: LANES[lane], tx: LANES[lane], same, v: (T.v[0] + Math.random() * (T.v[1] - T.v[0])) * (same ? 1 : -1.1), passed: false, sw: 4 + Math.random() * 14, yaw: 0 }); c.gap = 9; this.list.push(c);
  }
  update(dt, v, dist, active) {
    for (const T of TYPES) T.mesh.count = 0;
    if (active) for (let L = 0; L < 4; L++) { const same = L < 2; this.next[L] -= dt * (same ? Math.max(4, v - 19) : v + 19);
      if (this.next[L] <= 0) { this.spawn(L, -470); const dens = Math.min(1, dist / 9000); this.next[L] = (same ? 125 : 165) * (1 - dens * .5) * (.6 + Math.random() * .9); } }
    for (const c of this.list) {
      c.z += (v - c.v) * dt; c.sw -= dt;
      if (active && c.same && c.sw < 0 && c.T.hl < 3 && c.z < -45) { const nl = c.lane ? 0 : 1; if (!this.list.some(o => o !== c && o.lane === nl && Math.abs(o.z - c.z) < 16)) { c.lane = nl; c.tx = LANES[nl]; } c.sw = 8 + Math.random() * 12; }
      for (const o of this.list) if (o !== c && o.lane === c.lane && c.same === o.same) { const gap = c.same ? c.z - o.z : o.z - c.z; if (gap > 0 && gap < c.T.hl + o.T.hl + 5) c.v = o.v; }
      const dx = c.tx - c.x, mv = Math.sign(dx) * Math.min(Math.abs(dx), dt * 2.2); c.x += mv; c.yaw += ((Math.abs(dx) > .1 ? -Math.sign(dx) * .07 : 0) - c.yaw) * Math.min(1, dt * 4);
      this.e.set(0, (c.same ? 0 : Math.PI) + c.yaw, 0); this.m.compose(this.p.set(c.x, 0, c.z), this.qn.setFromEuler(this.e), this.one); const k = c.T.mesh.count++; c.T.mesh.setMatrixAt(k, this.m); c.T.mesh.setColorAt(k, c.col);
    }
    this.list = this.list.filter(c => { if (c.z > 25 || c.z < -640) { this.hide(c); return false; } return true; });
    for (const T of TYPES) { T.mesh.visible = T.mesh.count > 0; T.mesh.instanceMatrix.needsUpdate = true; T.mesh.instanceColor.needsUpdate = true; }
  }
}
