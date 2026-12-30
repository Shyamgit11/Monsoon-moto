// All textures are generated in code, so there are no image files to license or download.
import * as THREE from 'three';
export function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NS = 256;
function valueNoise(size, cells, seed) {
  const r = rng(seed), g = new Float32Array(cells * cells).map(() => r()), o = new Float32Array(size * size);
  const s = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < size; y++) { const fy = y / size * cells, y0 = fy | 0, ty = s(fy - y0), y1 = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) { const fx = x / size * cells, x0 = fx | 0, tx = s(fx - x0), x1 = (x0 + 1) % cells;
      const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
      o[y * size + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty; } }
  return o;
}
export function fbm(size, cells, oct, seed) {
  const o = new Float32Array(size * size); let amp = 1, tot = 0;
  for (let i = 0; i < oct; i++) { const n = valueNoise(size, cells << i, seed + i * 17); for (let k = 0; k < o.length; k++) o[k] += n[k] * amp; tot += amp; amp *= .5; }
  let lo = 9, hi = -9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let k = 0; k < o.length; k++) o[k] = (o[k] - lo) / (hi - lo);
  return o;
}
export const noiseA = fbm(NS, 4, 5, 11), noiseB = fbm(NS, 6, 5, 77);
export function sampleNoise(n, u, v) {
  u = (u - Math.floor(u)) * NS - .5; v = (v - Math.floor(v)) * NS - .5;
  const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y, w = i => (i + NS) % NS;
  return (n[w(y) * NS + w(x)] * (1 - a) + n[w(y) * NS + w(x + 1)] * a) * (1 - b) + (n[w(y + 1) * NS + w(x)] * (1 - a) + n[w(y + 1) * NS + w(x + 1)] * a) * b;
}
export function noiseTexture() {
  const c = fbm(NS, 16, 4, 5), d = new Uint16Array(NS * NS * 4), h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < NS * NS; i++) { d[i * 4] = h(noiseA[i]); d[i * 4 + 1] = h(noiseB[i]); d[i * 4 + 2] = h(c[i]); d[i * 4 + 3] = h(1); }
  const t = new THREE.DataTexture(d, NS, NS, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function tex(data, n, srgb, aniso = 8) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export function normalFrom(h, n, k) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const g = (a, b) => h[((y + b + n) % n) * n + (x + a + n) % n];
    let nx = (g(-1, 0) - g(1, 0)) * k, ny = (g(0, -1) - g(0, 1)) * k; const l = 1 / Math.hypot(nx, ny, 1), i = (y * n + x) * 4;
    d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
  } return tex(d, n, false);
}
// three reads roughness from G and metalness from B, so one packed map serves both.
function pack(n, fn, srgb) { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const c = fn(i, i % n, (i / n) | 0); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; } return tex(d, n, srgb); }
export function asphalt(n = 512) {
  const r = rng(3), h = new Float32Array(n * n), tone = new Float32Array(n * n), big = fbm(n, 5, 5, 41);
  for (let k = 0; k < n * n / 14; k++) { const cx = r() * n, cy = r() * n, R = 1.2 + r() * 2.6, a = .4 + r() * .6, t = r();
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = 1 - (x * x + y * y) / (R * R); if (q <= 0) continue; const i = (((cy + y) | 0) + n) % n * n + (((cx + x) | 0) + n) % n, v = Math.sqrt(q) * a; if (v > h[i]) { h[i] = v; tone[i] = t; } } }
  return { map: pack(n, i => { const v = 34 + h[i] * 22 + (tone[i] - .5) * 26 + (big[i] - .5) * 26; return [v, v * .99, v * 1.0]; }, true),
    normalMap: normalFrom(h, n, 1.1), roughnessMap: pack(n, i => [0, 175 + (big[i] - .5) * 70 + tone[i] * 30 - h[i] * 26, 0]) };
}
export function concrete(n = 256) {
  const a = fbm(n, 6, 6, 91), b = fbm(n, 40, 3, 19), h = a.map((v, i) => v * .7 + b[i] * .3 - ((i % n) % 128 < 2 || ((i / n) | 0) % 128 < 2 ? .5 : 0));
  return { map: pack(n, i => { const v = 122 + (a[i] - .5) * 30 + (b[i] - .5) * 22; return [v, v * .98, v * .93]; }, true), normalMap: normalFrom(h, n, 2.2), roughnessMap: pack(n, i => [0, 150 + b[i] * 80, 0]) };
}
export function carbon(n = 128) {
  const h = new Float32Array(n * n), c = 16;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const w = ((x / c | 0) + (y / c | 0) * 1) % 4 < 2, q = (w ? (x % c) : (y % c)) / c; h[y * n + x] = Math.sin(q * Math.PI) * .6 + (w ? .25 : 0); }
  return { map: pack(n, i => { const v = 16 + h[i] * 26; return [v, v, v * 1.05]; }, true), normalMap: normalFrom(h, n, 2), roughnessMap: pack(n, i => [0, 70 + h[i] * 50, 60]) };
}
export function leather(n = 256) { const a = fbm(n, 28, 3, 7), h = a.map(v => Math.pow(Math.abs(v - .5) * 2, .6)); return { normalMap: normalFrom(h, n, 1.6), roughnessMap: pack(n, i => [0, 120 + h[i] * 60, 0]) }; }
export function tread(n = 256) {
  const h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = Math.abs(x / n - .5) * 2, g = ((y / n * 4 + u * 1.3) % 1); h[y * n + x] = (g < .1 && u > .12 && u < .75) || u < .02 ? 0 : 1; }
  return { normalMap: normalFrom(h, n, 2.4) };
}
export function brushed(n = 256) { const r = rng(9), row = new Float32Array(n).map(() => r()), f = fbm(n, 5, 4, 8); return { roughnessMap: pack(n, (i, x, y) => [0, 70 + row[y] * 55 + f[i] * 50, 255]), normalMap: normalFrom(new Float32Array(n * n).map((_, i) => row[(i / n) | 0]), n, .25) }; }
export function canvas(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
// Facade tile: 8 x 8 windows. Lit rooms live in the emissive map, glass is smooth in the roughness map.
export function facade(kind) {
  const n = 512, c = n / 8, r = rng(100 + kind), wall = ['#6d6761', '#4b5358', '#7a6152'][kind];
  const box = kind === 1 ? [3, 5, 58, 48] : kind === 0 ? [12, 14, 40, 38] : [8, 10, 20, 44];
  const each = f => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { f(x * c + box[0], y * c + box[1], box[2], box[3], x, y); if (kind === 2) f(x * c + 36, y * c + box[1], box[2], box[3], x + 8, y); } };
  const map = canvas(n, n, g => { g.fillStyle = wall; g.fillRect(0, 0, n, n); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,240,220'},${r() * .06})`; g.fillRect(r() * n, r() * n, 2 + r() * 5, 10 + r() * 70); }
    each((x, y, w, h) => { g.fillStyle = '#0b0f13'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 2, y + h, w + 4, 5); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x - 2, y - 3, w + 4, 3); }); });
  const emissiveMap = canvas(n, n, g => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); each((x, y, w, h) => { const q = r(); if (q > .46) return; const cols = ['#ffb765', '#ffd9a0', '#ff9a4a', '#cfe4e0', '#ffe9c8'], k = .35 + r() * .65; g.globalAlpha = k; const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, cols[r() * 5 | 0]); gr.addColorStop(1, '#5a2e12'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.fillStyle = '#000'; if (r() < .5) g.fillRect(x + w * (.2 + r() * .5), y + h * .4, w * .16, h * .6); g.fillRect(x + w / 2 - 1, y, 2, h); }); });
  const roughnessMap = canvas(n, n, g => { g.fillStyle = 'rgb(0,215,0)'; g.fillRect(0, 0, n, n); g.fillStyle = 'rgb(0,28,0)'; each((x, y, w, h) => g.fillRect(x, y, w, h)); }, false);
  return { map, emissiveMap, roughnessMap };
}
const SIGNS = [['CHAI', '#ffb21e'], ['HOTEL', '#ff4b2e'], ['GARAGE', '#eafff4'], ['DOSA 24H', '#ff7a1a'], ['TYRES', '#ffd23a'], ['CINEMA', '#ff3d5e'], ['LASSI', '#bff7e6'], ['MOBILE', '#37d6b0'], ['BOOKS', '#ffe0a3'], ['TAILOR', '#ff9f68'], ['PETROL', '#ffd000'], ['ARCADE', '#ff5a3c'], ['BIRYANI', '#ffae00'], ['REPAIRS', '#7fe7d2'], ['LODGE', '#ff6a4d'], ['SWEETS', '#ffc2d0']];
export function signAtlas() { return canvas(1024, 1024, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach(([t, c], i) => { const x = (i % 2) * 512, y = (i >> 1) * 128; g.save(); g.beginPath(); g.rect(x, y, 512, 128); g.clip(); if (i % 3 === 0) { g.fillStyle = c; g.globalAlpha = .85; g.fillRect(x + 8, y + 8, 496, 112); g.globalAlpha = 1; g.fillStyle = '#1a0800'; } else { g.strokeStyle = c; g.lineWidth = 7; g.strokeRect(x + 12, y + 12, 488, 104); g.fillStyle = c; } g.font = '800 82px Overpass, sans-serif'; g.fillText(t, x + 256, y + 72, 440); g.restore(); }); }); }
export function tunnelEmissive() { return canvas(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const s = (u, col, a, b, w) => { g.shadowColor = col; g.shadowBlur = 8; g.fillStyle = col; g.fillRect(u * 256 - w / 2, a * 256, w, (b - a) * 256); }; s(.36, '#ffc073', .06, .6, 6); s(.64, '#ffc073', .06, .6, 6); s(.055, '#ff5a1e', .3, .36, 3); s(.945, '#ff5a1e', .3, .36, 3); }); }
