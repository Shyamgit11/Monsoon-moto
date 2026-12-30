import * as THREE from 'three';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../vendor/jsm/postprocessing/ShaderPass.js';
import { U, patch } from './shaders.js';
import { World, BIOMES } from './world.js';
import { D, lathe } from './geo.js';
import { buildBike, PAINTS } from './bike.js';
import { Traffic, LANES } from './traffic.js';
import { Particles } from './particles.js';
import { Sound } from './audio.js';
import { Ads } from './ads.js';
import { CONFIG } from './config.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// ---------- saved progress
const KEY = 'monsoon-moto', save = { best: 0, coins: 0, owned: ['sindoor'], paint: 'sindoor', up: { engine: 0, grip: 0, nitro: 0 }, set: { sound: true, tilt: false, quality: 'auto' } };
// A game portal can supply its own save storage and play tracking (see portals/crazygames.js).
const portal = window.gamePortal || null, disk = { get: k => (portal?.storage || localStorage).getItem(k), set: (k, v) => (portal?.storage || localStorage).setItem(k, v) };
try { const s = JSON.parse(disk.get(KEY) || '{}'); Object.assign(save, s, { up: { ...save.up, ...s.up }, set: { ...save.set, ...s.set } }); } catch { /* storage may be blocked */ }
const store = () => { try { disk.set(KEY, JSON.stringify(save)); } catch { /* keep playing without it */ } };
// ---------- quality
const TIERS = { high: { pr: 2, msaa: 4, refl: .5, shadow: 2048, q: 1, scenery: 1, fx: 1, bloom: 1, prop: .62, sceneryShadow: true }, medium: { pr: 1.5, msaa: 2, refl: .4, shadow: 1024, q: .7, scenery: .75, fx: .7, bloom: .75, prop: .45 }, low: { pr: 1, msaa: 0, refl: .28, shadow: 1024, q: .3, scenery: .5, fx: .45, bloom: .5, prop: .32 } };
const coarse = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tierName = TIERS[save.set.quality] ? save.set.quality : coarse ? ((navigator.deviceMemory || 4) >= 6 ? 'medium' : 'low') : 'high', tier = TIERS[tierName];

const step = async (p, t) => { $('bar').style.width = p + '%'; $('loadtext').textContent = t; await new Promise(r => setTimeout(r, 20)); };
async function boot() {
  await step(5, 'Laying the road');
  const cv = $('view'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch { $('loadtext').textContent = 'This device or browser has WebGL 2 turned off, so the game can’t draw. Try a recent Chrome.'; return; }
  await Promise.all([document.fonts.load('800 80px Overpass'), document.fonts.load('600 40px Overpass')]).catch(() => {});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .12, 2200), root = new THREE.Group(); scene.add(root, cam);
  D.q = tier.prop; const world = new World(scene, root, tier); await step(45, 'Building the bike');
  D.q = 1; const bike = buildBike(tier.q); D.q = tier.prop; bike.setPaint(PAINTS.find(p => p.id === save.paint) || PAINTS[0]); root.add(bike.root); await step(65, 'Waking up the traffic');
  const traffic = new Traffic(root, world.uber), fx = new Particles(root, world, tier), snd = new Sound(); snd.on = save.set.sound;
  // coins
  const cg = lathe([[0, -.03], [.2, -.03], [.22, -.045], [.24, -.03], [.34, -.03], [.36, -.055], [.42, -.05], [.43, 0], [.42, .05], [.36, .055], [.34, .03], [.24, .03], [.22, .045], [.2, .03], [0, .03]], 64).rotateX(Math.PI / 2), NC = 40, coinMesh = new THREE.InstancedMesh(cg, patch(new THREE.MeshStandardMaterial({ color: '#ffb92e', metalness: 1, roughness: .22, emissive: '#ff8a00', emissiveIntensity: .9 }), 'coin'), NC); coinMesh.frustumCulled = false; root.add(coinMesh);
  const coins = [...Array(NC)].map(() => ({ s: -1e9, x: 0 })); let coinNext = 0, coinI = 0; const O = new THREE.Object3D();

  // ---------- render pipeline: mirrored pass -> HDR scene -> bloom -> grade + ACES
  const hdr = { type: THREE.HalfFloatType }, refl = new THREE.WebGLRenderTarget(4, 4, { ...hdr, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); world.R.uRefl.value = refl.texture;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: tier.msaa })); composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .62, 1.05); const bs = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bs(w * tier.bloom, h * tier.bloom); composer.addPass(bloom);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uBlur: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Vector2(.5, .55) }, uHit: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp,uBlur,uT,uHit; uniform vec2 uC; varying vec2 vUv;
      vec3 aces(vec3 c){ c*=uExp/.6; mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=a*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(b*c,0.,1.); }
      void main(){ vec2 d=vUv-uC; float r=dot(d,d); vec3 c=vec3(0.); float w=0.; float am=uBlur*smoothstep(.03,.42,r);
        for(int i=0;i<7;i++){ float t=float(i)/6.; vec2 u=vUv-d*am*t*.13; float g=1.-t*.5; vec3 s=texture2D(tDiffuse,u).rgb; if(i==0){ float ca=(.0012+uBlur*.004+uHit*.01)*r*4.; s.r=texture2D(tDiffuse,u+d*ca).r; s.b=texture2D(tDiffuse,u-d*ca).b; } c+=s*g; w+=g; if(am<.01) break; }
        c/=w; c*=1.-smoothstep(.18,.95,r)*.55; c=aces(c); c=pow(c,vec3(1./2.2)); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06-uHit*.7);
        c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c,1.); }` }); composer.addPass(grade);
  let scale = 1, W = 0, H = 0, pr = 1;
  const resize = () => { W = innerWidth; H = innerHeight; pr = Math.min(devicePixelRatio || 1, tier.pr) * scale; renderer.setPixelRatio(pr); renderer.setSize(W, H, false); composer.setPixelRatio(pr); composer.setSize(W, H); const w = Math.round(W * pr), h = Math.round(H * pr); refl.setSize(Math.max(64, w * tier.refl | 0), Math.max(64, h * tier.refl | 0)); world.R.uRes.value.set(w, h); cam.aspect = W / H; };
  addEventListener('resize', resize); resize();
  function render() {
    renderer.info.reset(); const hid = world.hideInReflection.map(o => { const v = o.visible; o.visible = false; return v; });
    U.uFlip.value = -1; root.scale.y = -1; scene.environmentRotation.x = Math.PI; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(refl); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    U.uFlip.value = 1; root.scale.y = 1; scene.environmentRotation.x = 0; renderer.shadowMap.autoUpdate = true; world.hideInReflection.forEach((o, i) => { o.visible = hid[i]; }); composer.render();
  }

  // ---------- game state
  const b = { x: -2, vx: 0, v: 16, lean: 0, nitro: .4, boost: false, brake: 0, yaw: 0, pitch: 0 };
  let state = 'menu', dist = 0, bonus = 0, combo = 0, comboT = 0, near = 0, runCoins = 0, banked = 0, revived = false, doubled = false, inv = 0, crashT = 0, crashDir = 1, shake = 0, hit = 0, curve = 0, curveT = 0, curveIn = 3, hill = 0, hillT = 0, time = 0, gear = 1, orbit = .7, count = 0, wrong = false, sparkT = 0;
  const key = {}, input = { drag: 0, tilt: 0, brake: false, nitro: false };
  world.onBiome = B => { if (state === 'ride') toast(B.name, 'place'); };
  world.start('city'); world.bakeEnv(renderer); traffic.clear();

  // ---------- interface
  const screens = ['menu', 'garage', 'settings', 'pause', 'over']; let shown = 'menu', kb = false; addEventListener('keydown', () => { kb = true; }, true); addEventListener('pointerdown', () => { kb = false; }, true);
  const show = n => { if ((n === null) !== (shown === null)) portal?.playing?.(n === null); shown = n; for (const s of screens) $(s).hidden = s !== n; $('hud').hidden = n !== null; $('touch').hidden = n !== null || !coarse; $('shade').hidden = !n; document.body.classList.toggle('native-banner', ads.kind === 'native' && !ads.broken && (n === 'menu' || n === 'over')); ads.banner(n === 'menu' || n === 'over'); if (n && kb) $(n).querySelector('button')?.focus({ preventScroll: true }); };
  const fmt = n => Math.round(n).toLocaleString('en-IN'), txt = (id, v) => { const e = $(id); if (e._v !== v) { e._v = v; e.textContent = v; } };
  let toastN = 0; const toast = (t, cls = '') => { if (cls === 'place') $('toasts').replaceChildren(); const e = document.createElement('p'); e.className = cls; e.textContent = t; $('toasts').append(e); if (++toastN && $('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), cls === 'place' ? 2600 : 1300); };
  const wallet = () => { document.querySelectorAll('[data-coins]').forEach(e => { e.textContent = fmt(save.coins); }); txt('best', fmt(save.best)); };
  function begin() { show(null); wallet(); Object.assign(b, { x: -2, vx: 0, v: 14, lean: 0, nitro: .45, yaw: 0, pitch: 0 }); dist = bonus = combo = comboT = near = runCoins = banked = 0; revived = doubled = false; inv = 1.5; const first = Object.keys(BIOMES)[runs++ % 5]; if (world.s > 60 || first !== 'city') world.start(first); U.uTunnel.value = 0; world.bakeEnv(renderer); traffic.clear(); coins.forEach(c => { c.s = -1e9; }); coinNext = world.s + 120; curve = curveT = 0; curveIn = 4; state = 'ride'; snd.init(); snd.nitro(); toast(BIOMES[first].name, 'place'); $('hint').hidden = save.best > 0; if (save.best === 0) setTimeout(() => { $('hint').hidden = true; }, 6500); }
  let runs = 0;
  function crash(c) { state = 'crash'; crashT = 0; crashDir = c ? Math.sign(b.x - c.x) || 1 : Math.sign(b.x); shake = 1; hit = 1; b.boost = false; snd.crash(); window.NativeApp?.buzz(1); fx.burst(b.x, .7, -.6, 160, 0, 3, -b.v * .5, 5); if (c && c.same) c.v = Math.max(c.v, b.v * .5); }
  function bank() { save.coins += runCoins - banked; banked = runCoins; save.best = Math.max(save.best, score()); store(); }
  const score = () => Math.floor(dist + bonus);
  function finish() { const rec = score() > save.best; bank(); state = 'over'; $('overtitle').textContent = rec && score() > 0 ? 'New best run' : 'End of the road'; $('o-score').textContent = fmt(score()); $('o-dist').textContent = (dist / 1000).toFixed(1) + ' km'; $('o-near').textContent = fmt(near); $('o-coins').textContent = fmt(runCoins); $('revive').hidden = revived; $('double').hidden = doubled || runCoins === 0 || ads.kind === 'free'; $('revive-n').textContent = ads.kind === 'free' ? 'Once per run' : 'Watch ad'; $('double-n').textContent = '+' + fmt(runCoins); $('adnote').textContent = ''; wallet(); show('over'); }
  const busy = async (btn, f) => { if (busy.on) return; busy.on = true; btn.disabled = true; snd.suspend(); try { await f(); } finally { busy.on = false; btn.disabled = false; snd.resume(); } };
  const on = (id, f) => $(id).addEventListener('click', () => { snd.init(); snd.click(); f($(id)); });
  const ads = await new Ads(); const adsReady = ads.init().then(() => { $('privacyopts').hidden = !ads.hasPrivacyOptions; wireNative(); if (shown) show(shown); });
  on('ride', begin); on('again', e => busy(e, async () => { await ads.betweenRuns(); begin(); })); on('home', e => busy(e, async () => { await ads.betweenRuns(); menu(); }));
  on('revive', e => busy(e, async () => { if (await ads.rewarded('continue')) { revived = true; traffic.clear(170); Object.assign(b, { x: clamp(b.x, -6, 6), vx: 0, v: 20, lean: 0, yaw: 0, pitch: 0, nitro: Math.max(b.nitro, .5) }); inv = 3; state = 'ride'; show(null); } else $('adnote').textContent = 'No ad was finished, so there’s no reward this time.'; }));
  on('double', e => busy(e, async () => { if (await ads.rewarded('double-coins')) { doubled = true; save.coins += runCoins; store(); wallet(); $('double').hidden = true; $('adnote').textContent = 'Coins doubled.'; } else $('adnote').textContent = 'No ad was finished, so there’s no reward this time.'; }));
  function menu() { state = 'menu'; b.x = -2; b.vx = b.lean = b.yaw = b.pitch = 0; b.v = 16; traffic.clear(); coins.forEach(c => { c.s = -1e9; }); wallet(); show('menu'); }
  const pause = () => { if (state !== 'ride') return; state = 'pause'; snd.suspend(); show('pause'); }, resume = () => { if (state !== 'pause') return; state = 'ride'; snd.resume(); show(null); last = performance.now(); };
  on('pausebtn', pause); on('resume', resume); on('quit', () => { bank(); snd.resume(); menu(); }); on('togarage', () => { garage(); show('garage'); }); on('tosettings', () => { settings(); show('settings'); }); for (const e of document.querySelectorAll('[data-back]')) e.addEventListener('click', () => { snd.click(); bike.setPaint(PAINTS.find(p => p.id === save.paint)); show('menu'); });
  function garage() {
    const P = $('paints'); P.replaceChildren(...PAINTS.map(p => { const own = save.owned.includes(p.id), e = document.createElement('button'); e.type = 'button'; e.className = 'paint'; e.id = 'paint-' + p.id; e.setAttribute('aria-pressed', save.paint === p.id); const sw = document.createElement('i'); sw.style.background = `linear-gradient(115deg, ${p.a} 0 56%, ${p.b} 56% 74%, ${p.c} 74%)`; const n = document.createElement('b'); n.textContent = p.name; const s = document.createElement('span'); s.textContent = save.paint === p.id ? 'On the bike' : own ? 'Owned' : fmt(p.price) + ' coins'; e.append(sw, n, s);
      e.onclick = () => { snd.init(); snd.click(); bike.setPaint(p); if (!own) { if (save.coins < p.price) { s.textContent = `Need ${fmt(p.price - save.coins)} more`; return; } save.coins -= p.price; save.owned.push(p.id); snd.coin(); } save.paint = p.id; store(); wallet(); garage(); $(e.id).focus(); }; return e; }));
    const names = { engine: ['Engine', 'Higher top speed'], grip: ['Tyres', 'Quicker lane changes'], nitro: ['Nitro tank', 'Longer boost'] };
    $('upgrades').replaceChildren(...Object.entries(names).map(([k, [t, d]]) => { const l = save.up[k], cost = 120 * (l + 1) ** 2, e = document.createElement('button'); e.type = 'button'; e.id = 'up-' + k; e.className = 'upgrade'; const n = document.createElement('b'), s = document.createElement('span'), m = document.createElement('i'); n.textContent = t; s.textContent = l >= 5 ? 'Fully fitted' : `${d}, ${fmt(cost)} coins`; m.style.setProperty('--l', l); e.append(n, m, s); e.disabled = l >= 5; e.onclick = () => { snd.init(); if (save.coins < cost) { snd.click(); s.textContent = `Need ${fmt(cost - save.coins)} more coins`; return; } save.coins -= cost; save.up[k]++; snd.coin(); store(); wallet(); garage(); $(e.id).focus(); }; return e; }));
  }
  function settings() { $('s-sound').checked = save.set.sound; $('s-tilt').checked = save.set.tilt; $('s-tilt').closest('label').hidden = !coarse; $('s-quality').value = save.set.quality; }
  $('s-sound').onchange = e => { save.set.sound = e.target.checked; snd.init(); snd.mute(!save.set.sound); store(); }; $('s-tilt').onchange = e => { save.set.tilt = e.target.checked; store(); }; $('s-quality').onchange = e => { save.set.quality = e.target.value; store(); location.reload(); };
  $('privacyopts').onclick = () => ads.privacyOptions(); $('privacylink').href = CONFIG.privacyUrl;
  const back = () => { if (shown === null) return pause(); if (shown === 'pause') return resume(); if (shown === 'menu') return window.NativeApp?.exit(); if (shown === 'over') return $('home').click(); show('menu'); };
  function wireNative() { window.NativeApp?.onBack(back); window.NativeApp?.onState(a => { if (!a) { pause(); snd.suspend(); } else if (state !== 'pause') snd.resume(); }); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); snd.suspend(); } else if (state !== 'pause') snd.resume(); });
  addEventListener('keydown', e => { if (e.repeat && !e.code.startsWith('Arrow')) return; key[e.code] = true; if (shown === null && /Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'Escape' || (e.code === 'KeyP' && (shown === null || shown === 'pause'))) back(); }); addEventListener('keyup', e => { key[e.code] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; });
  let pid = null, px = 0; cv.addEventListener('pointerdown', e => { if (pid !== null) return; pid = e.pointerId; px = e.clientX; try { cv.setPointerCapture(pid); } catch { /* already released */ } }); cv.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; const d = e.clientX - px, m = 74; if (Math.abs(d) > m) px = e.clientX - Math.sign(d) * m; input.drag = clamp((e.clientX - px) / 58, -1, 1); }); const end = e => { if (e.pointerId === pid) { pid = null; input.drag = 0; } }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const hold = (id, k) => { const e = $(id); e.addEventListener('pointerdown', v => { v.preventDefault(); input[k] = true; e.classList.add('on'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(t, () => { input[k] = false; e.classList.remove('on'); }); }; hold('t-brake', 'brake'); hold('t-nitro', 'nitro'); addEventListener('contextmenu', e => { if (coarse) e.preventDefault(); });
  addEventListener('deviceorientation', e => { if (e.gamma === null) return; const a = screen.orientation?.angle ?? 0, g = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma; input.tilt = clamp(g / 22, -1, 1); });

  // ---------- simulation
  function ride(dt) {
    const live = state === 'ride'; let st = live ? clamp((key.ArrowRight || key.KeyD ? 1 : 0) - (key.ArrowLeft || key.KeyA ? 1 : 0) + input.drag + (save.set.tilt ? input.tilt : 0), -1, 1) : 0;
    const want = live && (input.nitro || key.Space || key.ShiftLeft || key.ArrowUp || key.KeyW), brake = live && (input.brake || key.ArrowDown || key.KeyS);
    if (live) {
      if (want && !brake && (b.boost ? b.nitro > 0 : b.nitro > .12)) { if (!b.boost) { snd.nitro(); hit = Math.max(hit, .12); } b.boost = true; b.nitro = Math.max(0, b.nitro - dt * (.36 - save.up.nitro * .04)); } else b.boost = false;
      const top = 34 + save.up.engine * 1.6 + Math.min(20, dist * .0021); const tv = brake ? 15 : top + (b.boost ? 17 : 0); b.brake = damp(b.brake, brake ? 1 : 0, 10, dt); b.v = damp(b.v, tv, brake ? 1.5 : b.boost ? 1.4 : tv < b.v ? .6 : .55, dt);
      const lat = (8.2 + save.up.grip * .8) * clamp(b.v / 26, .5, 1.25); b.vx = damp(b.vx, st * lat - curve * b.v * b.v * 1.15, 6.5 + save.up.grip * .5, dt); b.x += b.vx * dt;
      if (Math.abs(b.x) > 9.05) { b.x = Math.sign(b.x) * 9.05; if (Math.abs(b.vx) > 2) shake = Math.max(shake, .25); b.vx *= -.18; b.v = damp(b.v, 18, 1.4, dt); sparkT -= dt; if (sparkT < 0) { sparkT = .03; fx.burst(b.x + Math.sign(b.x) * .3, .65, .2, 5, -Math.sign(b.x) * 1.5, 1.5, b.v * .5, 1.6); if (Math.random() < .2) snd.scrape(); } }
      wrong = b.x > .5; dist += b.v * dt * (wrong ? 2 : 1); comboT -= dt; if (comboT < 0) combo = 0; inv = Math.max(0, inv - dt);
      for (const c of traffic.list) { const g = Math.abs(c.x - b.x) - c.T.hw - .34; if (Math.abs(c.z) < c.T.hl + .95) { c.gap = Math.min(c.gap ?? 9, g); if (g < 0 && inv <= 0) { crash(c); break; } } else if (!c.passed && c.z > 0) { c.passed = true; if ((c.gap ?? 9) < 1.25 && b.v > 24 && inv <= 0) { near++; combo = Math.min(combo + 1, 9); comboT = 3.5; const p = 60 * combo * (c.same ? 1 : 2); bonus += p; b.nitro = Math.min(1, b.nitro + .13); toast((c.same ? 'Close pass ' : 'Head-on pass ') + '+' + p, 'near'); snd.whoosh(); shake = Math.max(shake, .12); } } }
    } else if (state === 'crash') { crashT += dt; b.v = damp(b.v, 0, 1.7, dt); b.x = clamp(b.x + crashDir * b.v * .05 * dt, -9, 9); b.vx = 0; sparkT -= dt; if (sparkT < 0 && b.v > 3) { sparkT = .025; fx.burst(b.x + (Math.random() - .5) * .8, .08, (Math.random() - .5), 6, crashDir * 1.5, 1.4, b.v * .35, 1.8); } if (crashT > 1.15) finish(); }
    else { b.v = damp(b.v, 16, 1, dt); b.vx = 0; b.x = damp(b.x, -2, 2, dt); }
    // road shape: the whole view bends, bikes are pushed outwards
    curveIn -= dt; if (curveIn < 0) { curveIn = 4 + Math.random() * 6; curveT = Math.random() < .3 ? 0 : (Math.random() - .5) * .0019; hillT = (Math.random() - .55) * .0009; } if (state === 'menu') curveT *= .5; curve = damp(curve, curveT, .5, dt); hill = damp(hill, hillT, .35, dt); U.uBend.value.set(curve, hill);
  }
  function poseBike(dt) {
    const r = bike; r.root.position.set(b.x, 0, 0); const tl = clamp(-b.vx * .062 - curve * b.v * 6, -.72, .72); b.lean = damp(b.lean, tl, 9, dt); const wob = Math.sin(time * 31) * .003 * (b.v / 50);
    if (state === 'crash' || state === 'over') { const k = Math.min(1, crashT * 2.2), e = k * k * (3 - 2 * k); r.lean.rotation.z = b.lean * (1 - e) - crashDir * 1.42 * e; r.lean.position.y = Math.sin(Math.min(1, crashT * 1.4) * Math.PI) * .35 + e * .1; b.yaw += crashDir * b.v * .055 * dt * 2; r.root.rotation.y = b.yaw; }
    else { r.lean.rotation.z = b.lean + wob; r.lean.position.y = 0; r.root.rotation.y = damp(r.root.rotation.y, -b.vx * .012, 8, dt); }
    b.pitch = damp(b.pitch, state === 'ride' ? (b.boost ? .055 : 0) - b.brake * .035 : 0, 5, dt); r.lean.rotation.x = b.pitch; r.lean.position.z = 0; r.lean.position.y += b.pitch > 0 ? b.pitch * .65 : 0; r.front.rotation.y = clamp(b.vx * -.012, -.12, .12);
    r.rider.position.x = clamp(b.vx * .008, -.09, .09); r.rider.rotation.z = clamp(-b.vx * .008, -.1, .1); r.helmet.rotation.z = -b.lean * .45; r.helmet.rotation.y = clamp(-b.vx * .03, -.35, .35);
    r.wf.rotation.x -= b.v * dt / .31; r.wr.rotation.x -= b.v * dt / .325; r.flames.visible = b.boost; r.flames.scale.set(1, 1, .7 + Math.random() * .6); r.M.tail.emissiveIntensity = 2.4 + b.brake * 8; r.root.visible = !(inv > 0 && revived && Math.floor(time * 10) % 2); r.M.head.emissiveIntensity = 7;
  }
  const vo = [0, 0], look = new THREE.Vector3(), cp = new THREE.Vector3(0, 2, 4.4);
  function camera(dt) {
    const tall = cam.aspect < 1, sp = clamp((b.v - 20) / 40, 0, 1.3); let f;
    if (shown === 'menu' || shown === 'garage' || shown === 'settings') { orbit += dt * (calm ? 0 : .10); const a = shown === 'garage' ? .55 + Math.sin(orbit) * .5 : .75 + Math.sin(orbit * .8) * .42, R = tall ? (shown === 'garage' ? 7.2 : 6.4) : 3.7; cp.set(b.x + Math.sin(a) * R, .82 + .22 * Math.sin(orbit * .6), -Math.cos(a) * R); cam.position.lerp(cp, 1 - Math.exp(-4 * dt)); look.set(b.x, .72, 0); vo[0] = damp(vo[0], tall ? 0 : -.2, 4, dt); vo[1] = damp(vo[1], tall ? (shown === 'garage' ? .27 : .06) : 0, 4, dt); f = 42; cam.up.set(0, 1, 0); }
    else { const back = (tall ? 4.9 : 3.95) + sp * .35 + (b.boost ? .4 : 0) + (state === 'crash' || state === 'over' ? 1.6 : 0); cp.set(b.x * .86, (tall ? 2.25 : 1.78) + (state === 'crash' ? .5 : 0), back); cam.position.x = damp(cam.position.x, cp.x, 9, dt); cam.position.y = damp(cam.position.y, cp.y, 5, dt); cam.position.z = damp(cam.position.z, cp.z, 4, dt); look.set(b.x * .93 + b.vx * .06, state === 'crash' || state === 'over' ? .6 : tall ? 1.1 : 1.18, -8); if (state === 'crash' || state === 'over') look.z = 0; const over = shown === 'over'; vo[0] = damp(vo[0], over && !tall ? -.18 : 0, 5, dt); vo[1] = damp(vo[1], over && tall ? .16 : 0, 5, dt); f = (tall ? 70 : 60) + sp * 15 + (b.boost ? 9 : 0); const rl = b.lean * (calm ? 0 : .22); cam.up.set(-Math.sin(rl), Math.cos(rl), 0); }
    if (shake > .002 && !calm) { cam.position.x += (Math.random() - .5) * shake * .22; cam.position.y += (Math.random() - .5) * shake * .18; } shake *= Math.exp(-3.4 * dt); cam.position.y = Math.max(.35, cam.position.y); cam.lookAt(look); cam.fov = damp(cam.fov, f, 5, dt); if (Math.abs(vo[0]) + Math.abs(vo[1]) > .002) cam.setViewOffset(W, H, vo[0] * W, vo[1] * H, W, H); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix();
  }
  function runCoinsUpdate(dt) {
    if (state === 'ride') while (coinNext < world.s + 420) { const L = LANES[Math.random() * 4 | 0], L2 = Math.random() < .4 ? LANES[Math.random() * 4 | 0] : L, n = 7; if (!world.nearTunnel(coinNext, 0) || true) for (let i = 0; i < n; i++) { const c = coins[coinI = (coinI + 1) % NC], t = i / (n - 1); c.s = coinNext + i * 7; c.x = L + (L2 - L) * t * t * (3 - 2 * t); } coinNext += 130 + Math.random() * 160; }
    coins.forEach((c, i) => { const z = world.s - c.s; if (z > 3 || z < -480) O.scale.setScalar(0); else { if (state === 'ride' && Math.abs(z) < 1.3 && Math.abs(c.x - b.x) < 1.05) { c.s = -1e9; runCoins++; bonus += 10; b.nitro = Math.min(1, b.nitro + .012); snd.coin(); fx.burst(c.x, 1, 0, 12, 0, 1.5, -b.v * .8, 1.8, 1); O.scale.setScalar(0); } else { O.scale.setScalar(1); O.position.set(c.x, .95 + Math.sin(time * 3 + i) * .06, z); O.rotation.y = time * 3.2 + i * .35; } } O.updateMatrix(); coinMesh.setMatrixAt(i, O.matrix); }); coinMesh.instanceMatrix.needsUpdate = true;
  }
  function hud() { txt('score', fmt(score())); txt('runcoins', fmt(runCoins)); txt('speed', String(Math.round(b.v * 3.6))); txt('gear', String(gear)); $('nitrobar').style.transform = `scaleX(${b.nitro.toFixed(3)})`; $('mult').hidden = !(combo > 1 || wrong); txt('mult', combo > 1 ? `${combo}× combo` : 'Oncoming lane 2×'); }

  // ---------- main loop with adaptive resolution
  let last = performance.now(), acc = 0, fr = 0, warm = 0;
  function frame(now) { requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return; tick(Math.min(raw, .05)); render(); if (raw < .25) { acc += raw; fr++; } if (acc > 1.5) { const ms = acc / fr * 1000; acc = fr = 0; if (warm++ > 1) { if (ms > 21 && scale > .5) { scale = Math.max(.5, scale * .86); resize(); } else if (ms < 13.5 && scale < 1) { scale = Math.min(1, scale * 1.08); resize(); } } } }
  function tick(real) {
    if (state === 'pause' || busy.on) return; const dt = real * (state === 'crash' ? .5 : 1); time += dt; U.uTime.value = time; if (state !== 'over') ride(dt); else b.v = 0;
    if (world.envDirty && U.uTunnel.value > .9) world.bakeEnv(renderer);
    world.update(dt, b.v * dt, b); traffic.update(dt, b.v, dist, state === 'ride' || state === 'crash'); runCoinsUpdate(dt); poseBike(dt); camera(real); fx.update(b, world, b.v, world.s, H * pr);
    const k = b.v / 11; gear = clamp(Math.floor(k) + 1, 1, 6); const rpm = gear === 6 ? .45 + (b.v - 55) / 45 : .3 + (k % 1) * .6; snd.engine(clamp(rpm, .1, 1.25), b.boost ? 1 : b.brake > .5 ? .1 : .6, b.v, U.uRain.value, state === 'ride' || state === 'crash');
    hit *= Math.exp(-2.2 * real); grade.uniforms.uExp.value = world.cur.exp * (1 + U.uTunnel.value * .25); grade.uniforms.uBlur.value = calm ? 0 : damp(grade.uniforms.uBlur.value, state === 'ride' ? clamp((b.v - 32) / 40, 0, .75) + (b.boost ? .45 : 0) : 0, 5, real); grade.uniforms.uT.value = time % 7; grade.uniforms.uHit.value = state === 'crash' ? .5 : hit * .3; if (shown === null) hud();
  }
  await step(85, 'Compiling shaders'); wallet(); show('menu'); tick(.016); render(); await step(100, 'Ready'); $('load').classList.add('done'); setTimeout(() => $('load').remove(), 700); last = performance.now(); requestAnimationFrame(frame);
  window.__moto = { b, world, traffic, bike, renderer, begin, tick, render, crash, menu, show, garage, U, cam, ads, adsReady, get state() { return state; }, get tier() { return tierName; }, set scale(v) { scale = v; resize(); }, set dist(v) { dist = v; }, stop() { frame = () => {}; } };
}
boot().catch(e => { console.error(e); $('loadtext').textContent = 'The game couldn’t start: ' + e.message; });
