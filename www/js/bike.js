// The player's bike and rider. Forward is -Z, ground is y = 0, units are metres.
import * as THREE from 'three';
import { loft, limb, at, rbox, cyl, wheelAxis, lathe, tube, mirror, extrude, merge, tris } from './geo.js';
import { patch } from './shaders.js';
import * as T from './textures.js';
export const PAINTS = [
  { id: 'sindoor', name: 'Sindoor red', a: '#c4161c', b: '#f4efe6', c: '#1a1413', price: 0 },
  { id: 'haldi', name: 'Haldi yellow', a: '#f2a900', b: '#161412', c: '#fff4d6', price: 150 },
  { id: 'peacock', name: 'Peacock teal', a: '#00717a', b: '#ffb21e', c: '#04262b', price: 350 },
  { id: 'chalk', name: 'Chalk white', a: '#e9e6de', b: '#d3361f', c: '#22252a', price: 600 },
  { id: 'kohl', name: 'Kohl black', a: '#17181b', b: '#ff6a13', c: '#5d6066', price: 1000 },
];
export function buildBike(q = 1) {
  const R = n => Math.max(8, Math.round(n * q)), P = (g, x, y, z, rx, ry, rz, s) => at(g, x, y, z, rx, ry, rz, s);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const livery = new THREE.CanvasTexture(cv); livery.colorSpace = THREE.SRGBColorSpace; livery.anisotropy = 8; livery.wrapS = THREE.RepeatWrapping;
  const cf = T.carbon(), le = T.leather(), br = T.brushed(), tr = T.tread(); for (const t of Object.values(cf)) t.repeat.set(10, 10); for (const t of Object.values(le)) t.repeat.set(3, 3); tr.normalMap.repeat.set(1, 1); 
  const mk = (k, o, phys) => patch(new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(o), 'bike-' + (phys ? 'p' : 's'));
  const M = {
    paint: mk('paint', { map: livery, metalness: .25, roughness: .34, clearcoat: 1, clearcoatRoughness: .05 }, true),
    carbon: mk('carbon', { map: cf.map, normalMap: cf.normalMap, roughnessMap: cf.roughnessMap, metalness: .15, roughness: 1, clearcoat: .8, clearcoatRoughness: .1 }, true),
    metal: mk('metal', { color: '#b9bcc0', metalness: 1, roughness: .8, roughnessMap: br.roughnessMap, normalMap: br.normalMap }),
    steel: mk('steel', { color: '#8c6a50', metalness: 1, roughness: .55, roughnessMap: br.roughnessMap }),
    dark: mk('dark', { color: '#16171a', metalness: .3, roughness: .55 }),
    rubber: mk('rubber', { color: '#0e0e10', roughness: .82, normalMap: tr.normalMap }),
    plain: mk('plain', { color: '#0e0e10', roughness: .8 }),
    suit: mk('suit', { color: '#1b1c20', roughness: .9, roughnessMap: le.roughnessMap, normalMap: le.normalMap, metalness: .05 }),
    accent: mk('accent', { color: '#c4161c', roughness: .7, roughnessMap: le.roughnessMap, normalMap: le.normalMap }),
    pale: mk('pale', { color: '#f4efe6', roughness: .55, normalMap: le.normalMap }),
    glass: mk('glass', { color: '#1a1410', metalness: .9, roughness: .06, transparent: true, opacity: .55, side: THREE.DoubleSide }),
    visor: mk('visor', { color: '#ffb066', metalness: 1, roughness: .07 }),
    tail: mk('tail', { color: '#300', emissive: '#ff0a04', emissiveIntensity: 2.6, roughness: .3 }),
    head: mk('head', { color: '#fff', emissive: '#fff1d8', emissiveIntensity: 7, roughness: .2 }),
    dash: mk('dash', { color: '#000', emissive: '#ffb21e', emissiveIntensity: 1.6 }),
    flame: patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 4, 9), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), 'flame'),
  };
  const mesh = (m, list, parent, shadow = true) => { const o = new THREE.Mesh(merge(list), M[m]); o.castShadow = shadow; o.receiveShadow = shadow; o.frustumCulled = false; parent.add(o); return o; };
  const root = new THREE.Group(), lean = new THREE.Group(), body = new THREE.Group(), front = new THREE.Group(), rider = new THREE.Group(); root.add(lean); lean.add(body, front, rider);
  // ---- wheels
  const wheel = (r, w, rear) => {
    const g = new THREE.Group(), pts = [], pr = 24; for (let i = 0; i <= pr; i++) { const a = -Math.PI * .62 + i / pr * Math.PI * 1.24; pts.push([r - w * .5 + Math.cos(a) * w * .5, Math.sin(a) * w * .54]); }
    const t = lathe(pts, R(128)), uv = t.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 3);
    mesh('rubber', [wheelAxis(t)], g);
    const ri = r - w * .62, rim = lathe([[ri, -w * .42], [ri + .012, -w * .44], [ri + .006, -w * .36], [ri - .02, -w * .2], [ri - .026, 0], [ri - .02, w * .2], [ri + .006, w * .36], [ri + .012, w * .44], [ri, w * .42]], R(128));
    const hub = lathe([[0, -.075], [.034, -.075], [.04, -.05], [.03, -.03], [.03, .03], [.04, .05], [.034, .075], [0, .075]], R(40)), sp = [];
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = i / 5 * Math.PI * 2, b = a + s * .23, k = tube([[0, Math.cos(a) * .03, Math.sin(a) * .03], [s * .008, Math.cos(a + s * .12) * ri * .55, Math.sin(a + s * .12) * ri * .55], [0, Math.cos(b) * (ri - .012), Math.sin(b) * (ri - .012)]], .0105, R(24), R(12)); sp.push(k); }
    mesh('carbon', [wheelAxis(rim), ...sp], g); mesh('metal', [wheelAxis(hub)], g);
    const disc = d => { const s = new THREE.Shape(); s.absarc(0, 0, d, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, d * .66, 0, Math.PI * 2, true); s.holes.push(h); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, rr = d * (i % 2 ? .77 : .9), p = new THREE.Path(); p.absarc(Math.cos(a) * rr, Math.sin(a) * rr, .0048, 0, Math.PI * 2, true); s.holes.push(p); } const e = extrude(s, .004, .0006, R(24)); e.rotateY(Math.PI / 2); return e; };
    if (rear) mesh('metal', [P(disc(.11), .07)], g); else mesh('metal', [P(disc(.155), .064), P(disc(.155), -.07)], g);
    if (rear) { const sh = new THREE.Shape(), N = 42; for (let i = 0; i <= N * 4; i++) { const a = i / (N * 4) * Math.PI * 2, rr = .098 + [0, .0075, .0075, 0][i % 4]; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(rr, 0); } const e = extrude(sh, .006, .001, 4); e.rotateY(Math.PI / 2); mesh('steel', [P(e, -.092)], g); }
    return g;
  };
  const wf = wheel(.31, .12, false), wr = wheel(.325, .19, true); wr.position.set(0, .325, .68); wf.position.set(0, .31, -.74); lean.add(wr); front.add(wf);
  // ---- fairing, tank, tail
  const L = (s, r = 72, n = 110) => loft(s, R(r), R(n));
  const fairing = L([{ z: -1.03, y: .90, w: .02, t: .02 }, { z: -.99, y: .895, w: .085, t: .055, b: .05 }, { z: -.88, y: .885, w: .15, t: .115, b: .10, e: 2.2 }, { z: -.72, y: .87, w: .2, t: .165, b: .17, e: 2.3 }, { z: -.52, y: .80, w: .232, t: .19, b: .25, e: 2.6 }, { z: -.3, y: .69, w: .238, t: .2, b: .37, e: 2.9 }, { z: -.05, y: .57, w: .222, t: .2, b: .38, e: 2.8 }, { z: .16, y: .46, w: .175, t: .15, b: .27, e: 2.5 }, { z: .34, y: .33, w: .09, t: .07, b: .12 }, { z: .42, y: .29, w: .03, t: .02 }]);
  const tank = L([{ z: -.46, y: .9, w: .06, t: .03 }, { z: -.38, y: .92, w: .14, t: .09, b: .1 }, { z: -.2, y: .93, w: .182, t: .135, b: .14, e: 2.6 }, { z: 0, y: .9, w: .168, t: .125, b: .14, e: 2.5 }, { z: .16, y: .855, w: .11, t: .07, b: .1 }, { z: .22, y: .83, w: .06, t: .03, b: .06 }]);
  const tail = L([{ z: .16, y: .79, w: .06, t: .03 }, { z: .26, y: .80, w: .125, t: .055, b: .07, e: 3 }, { z: .46, y: .845, w: .145, t: .055, b: .075, e: 3 }, { z: .66, y: .905, w: .135, t: .075, b: .06, e: 2.6 }, { z: .86, y: .965, w: .095, t: .055, b: .035, e: 2.8 }, { z: 1.0, y: 1.0, w: .055, t: .022, b: .018 }, { z: 1.03, y: 1.005, w: .02, t: .008 }]);
  const winglet = s => { const g = loft([{ z: -.1, y: 0, w: .001, t: .001 }, { z: -.08, y: 0, w: .075, t: .008 }, { z: .02, y: .006, w: .085, t: .012 }, { z: .1, y: .012, w: .08, t: .002 }], R(32), R(24)); return P(g, s * .255, .79, -.74, .12, 0, s * -.35); };
  mesh('paint', [fairing, tank, tail], body);
  mesh('carbon', [winglet(1), winglet(-1), P(rbox(.05, .16, .34, .02), .238, .56, -.2, 0, .02), P(rbox(.05, .16, .34, .02), -.238, .56, -.2, 0, -.02), L([{ z: .42, y: .72, w: .05, t: .02 }, { z: .55, y: .70, w: .1, t: .03, b: .02 }, { z: .72, y: .695, w: .108, t: .022, b: .012, e: 4 }, { z: .92, y: .66, w: .095, t: .01, b: .008, e: 4 }], 48, 40)], body);
  // seat, dash, under-tail, chain guard, air-intake mouth
  const fins = []; for (let i = 0; i < 9; i++) for (const s of [1, -1]) fins.push(P(rbox(.012, .012, .26, .004, 2), s * .24, .40 + i * .024, -.12, 0, s * .05));
  mesh('dark', [L([{ z: .1, y: .865, w: .05, t: .02 }, { z: .2, y: .865, w: .13, t: .03, b: .04, e: 3 }, { z: .38, y: .87, w: .14, t: .036, b: .04, e: 3 }, { z: .5, y: .9, w: .11, t: .03 }, { z: .54, y: .91, w: .05, t: .01 }], 48, 40), P(rbox(.2, .1, .03, .012), 0, 1.0, -.56, -.6), P(rbox(.11, .035, .06, .012), 0, .895, -1.0), P(rbox(.3, .3, .34, .05), 0, .42, .1), P(rbox(.1, .012, .24, .004), 0, .84, .98, .5), P(rbox(.2, .13, .012, .004), 0, .72, 1.07, .3), ...fins], body);
  mesh('dash', [P(rbox(.15, .06, .004, .002), 0, 1.012, -.542, -.6)], body, false);
  // frame spars, swingarm, engine cases, shock
  const spar = tube([[.09, .92, -.52], [.17, .82, -.32], [.18, .66, -.02], [.15, .5, .2], [.12, .40, .3]], .032, R(60), R(20)), arm = tube([[.11, .44, .22], [.135, .40, .42], [.14, .345, .62], [.13, .325, .72]], .027, R(50), R(20));
  const cover = s => wheelAxis(lathe([[0, 0], [.075, 0], [.088, -.012], [.09, -.03], [.09, -.06]].map(p => [p[0], p[1] * s]), R(48)));
  const spring = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 14; spring.push([Math.cos(a) * .035, .48 + i / 90 * .2, .3 + Math.sin(a) * .035]); }
  mesh('metal', [spar, mirror(spar), arm, mirror(arm), P(cover(1), .2, .38, .02), P(cover(-1), -.2, .38, .02), P(wheelAxis(cyl(.012, .012, .34, 24)), 0, .325, .68), P(wheelAxis(cyl(.022, .022, .02, 6)), .165, .325, .68), P(wheelAxis(cyl(.022, .022, .02, 6)), -.165, .325, .68)], body);
  // exhaust: headers sweep under the engine into twin cans under the seat
  const hdr = x => tube([[x, .5, -.3], [x * 1.1, .33, -.36], [x, .19, -.2], [x * .7, .17, .1], [.08, .2, .3], [.13, .34, .4]], .021, R(80), R(16));
  const can = (x, y, z) => P(lathe([[.0, 0], [.03, 0], [.046, .03], [.052, .07], [.052, .3], [.046, .34], [.04, .35], [.036, .345], [.034, .2], [0, .2]], R(48)), x, y, z, 1.36, 0, 0);
  mesh('steel', [hdr(.1), hdr(.035), hdr(-.035), hdr(-.1), tube(spring, .0065, R(220), 8), tube([[.13, .34, .4], [.17, .42, .46], [.17, .47, .54]], .026, R(30), R(16))], body);
  mesh('metal', [can(.175, .46, .52)], body);
  // chain
  const ch = []; for (let i = 0; i < 62; i++) { const t = i / 62, up = t < .5, k = up ? t * 2 : (1 - t) * 2; ch.push(P(rbox(.009, .016, .015, .003, 2), -.118 + 0, (up ? .41 : .31) + (up ? .01 : -.09 + .02) * k - (up ? 0 : -.0), .1 + k * .56, up ? 0 : .1)); }
  mesh('plain', ch, body, false);
  // windscreen, mirrors
  const scr = new THREE.SphereGeometry(1, R(48), R(24), 0, Math.PI, .25, 1.05); P(scr, 0, .99, -.6, -.35, Math.PI, 0, [.165, .2, .3]);
  mesh('glass', [scr], body, false);
  const mir = s => [tube([[s * .15, 1.0, -.72], [s * .25, 1.07, -.74], [s * .33, 1.09, -.7]], .008, 20, 10), P(new THREE.SphereGeometry(1, R(32), R(20)), s * .36, 1.1, -.69, 0, 0, s * .1, [.068, .038, .03])]; mesh('dark', [...mir(1), ...mir(-1)], body);
  mesh('visor', [1, -1].map(s => P(rbox(.11, .056, .006, .003), s * .36, 1.1, -.664, 0, 0, s * .1)), body, false);
  // lights
  const eye = s => P(L([{ z: -.03, y: 0, w: .004, t: .004 }, { z: 0, y: 0, w: .045, t: .014 }, { z: .06, y: .004, w: .05, t: .012 }, { z: .1, y: .004, w: .01, t: .004 }], 32, 20), s * .085, .925, -.955, -.35, s * -.5, s * .25);
  mesh('head', [eye(1), eye(-1)], body, false);
  mesh('tail', [P(rbox(.12, .022, .03, .008), 0, .985, 1.03), ...[1, -1].flatMap(s => [P(rbox(.05, .012, .03, .005), s * .076, .985, .985, 0, s * .7, s * .5), P(rbox(.012, .04, .02, .005), s * .1, .955, .935)])], body, false);
  // ---- steering assembly
  const fork = s => [P(lathe([[0, 0], [.021, 0], [.021, .3], [.029, .31], [.029, .68], [.024, .7], [0, .7]], R(32)), s * .105, .31, -.74, .36, 0, 0)];
  mesh('metal', [...fork(1), ...fork(-1), P(wheelAxis(cyl(.01, .01, .24, 20)), 0, .31, -.74), P(rbox(.28, .03, .07, .012), 0, .93, -.52, .36), ...[1, -1].map(s => P(rbox(.035, .1, .06, .012), s * .09, .4, -.61, .5))], front);
  mesh('paint', [P(L([{ z: -.2, y: -.03, w: .045, t: .012 }, { z: -.12, y: .02, w: .066, t: .02, b: .012, e: 3 }, { z: 0, y: .05, w: .072, t: .022, b: .012, e: 3 }, { z: .12, y: .03, w: .068, t: .02, b: .012, e: 3 }, { z: .24, y: -.06, w: .05, t: .01 }], 48, 48), 0, .625, -.74)], front);
  const grip = s => P(lathe([[0, 0], [.018, 0], [.018, .012], [.0165, .014], [.0165, .11], [.021, .115], [.021, .125], [0, .125]], R(24)), s * .2, .945, -.485, 0, s * .15, s * -1.5);
  mesh('plain', [grip(1), grip(-1)], front); mesh('dark', [1, -1].map(s => tube([[s * .2, .95, -.53], [s * .3, .945, -.57], [s * .36, .94, -.55]], .006, 20, 8)), front);
  // ---- rider in a race tuck
  const B = (o, r = 64, n = 80) => L(o, r, n);
  const torso = B([{ z: -.17, y: 1.27, w: .06, t: .04 }, { z: -.12, y: 1.265, w: .175, t: .095, b: .1, e: 2.4 }, { z: 0, y: 1.215, w: .215, t: .13, b: .13, e: 2.5 }, { z: .14, y: 1.14, w: .185, t: .135, b: .12, e: 2.4 }, { z: .28, y: 1.04, w: .165, t: .13, b: .12, e: 2.4 }, { z: .4, y: .965, w: .175, t: .115, b: .1, e: 2.4 }, { z: .5, y: .935, w: .12, t: .07, b: .06 }, { z: .54, y: .93, w: .04, t: .02 }]);
  const hump = B([{ z: -.12, y: 1.36, w: .02, t: .01 }, { z: -.05, y: 1.35, w: .07, t: .055, b: .05 }, { z: .06, y: 1.31, w: .075, t: .06, b: .05 }, { z: .2, y: 1.23, w: .045, t: .025, b: .04 }, { z: .27, y: 1.19, w: .01, t: .005 }], 40, 36);
  const armR = limb([[.2, 1.245, -.05, .07], [.27, 1.16, -.1, .062], [.335, 1.06, -.17, .05], [.325, 1.01, -.3, .046], [.285, .965, -.43, .033]], R(32), R(60)), legR = limb([[.1, .93, .36, .1], [.18, .92, .18, .092], [.235, .87, -.02, .072], [.24, .80, -.06, .068], [.215, .62, .1, .06], [.19, .47, .25, .043]], R(36), R(80));
  mesh('suit', [torso, armR, mirror(armR), legR, mirror(legR)], rider);
  const pad = limb([[.262, .87, -.06, .038], [.278, .80, -.08, .042], [.262, .72, -.02, .03]], 20, 16), sh = P(new THREE.SphereGeometry(1, R(32), R(20)), .222, 1.27, -.055, 0, 0, -.6, [.07, .055, .085]), el = P(new THREE.SphereGeometry(1, 24, 16), .352, 1.05, -.165, 0, 0, 0, [.035, .05, .05]);
  const stripe = limb([[.12, 1.352, 0, .012], [.115, 1.30, .14, .013], [.1, 1.17, .3, .012], [.1, 1.07, .42, .01]], 14, 30);
  mesh('accent', [hump, pad, mirror(pad), sh, mirror(sh), el, mirror(el)], rider); mesh('pale', [stripe, mirror(stripe)], rider);
  const glove = s => { const o = [P(rbox(.075, .05, .1, .022), s * .27, .958, -.475, .1, s * .15)]; for (let i = 0; i < 4; i++) o.push(limb([[s * (.243 + i * .021), .972, -.52, .0115], [s * (.243 + i * .021), .955, -.545, .011], [s * (.243 + i * .021), .93, -.525, .01]], 12, 10)); return o; };
  const boot = s => [limb([[s * .19, .5, .22, .05], [s * .19, .4, .3, .046], [s * .19, .345, .3, .042], [s * .2, .33, .2, .04], [s * .2, .32, .1, .032]], R(28), R(40)), P(wheelAxis(cyl(.014, .014, .1, 16)), s * .2, .29, .17)];
  mesh('dark', [...glove(1), ...glove(-1), ...boot(1), ...boot(-1)], rider);
  const helmet = new THREE.Group(); helmet.position.set(0, 1.42, -.24); helmet.rotation.x = .12; rider.add(helmet);
  const shell = loft([{ z: -.165, y: -.03, w: .03, t: .03 }, { z: -.15, y: -.03, w: .075, t: .06, b: .06 }, { z: -.09, y: -.005, w: .115, t: .115, b: .115, e: 2.2 }, { z: 0, y: .005, w: .13, t: .14, b: .135, e: 2.1 }, { z: .08, y: .01, w: .12, t: .125, b: .12, e: 2.1 }, { z: .15, y: .02, w: .08, t: .075, b: .08 }, { z: .19, y: .035, w: .03, t: .02, b: .02 }], R(80), R(80));
  mesh('paint', [shell], helmet);
  mesh('visor', [P(new THREE.SphereGeometry(1, R(56), R(28), Math.PI * 1.12, Math.PI * .76, 1.1, .62), 0, .012, -.012, 0, 0, 0, [.1345, .15, .165])], helmet);
  mesh('dark', [P(rbox(.05, .012, .06, .005), 0, .143, .03, -.12), P(rbox(.03, .02, .05, .008), .09, .1, .06), P(rbox(.03, .02, .05, .008), -.09, .1, .06), P(new THREE.TorusGeometry(.1, .018, 12, R(48)), 0, -.125, .02, Math.PI / 2)], helmet);
  // nitro flame
  const flames = new THREE.Group(); flames.position.set(.175, .535, .87); flames.rotation.x = -.2; const fg = new THREE.ConeGeometry(.036, .5, 24, 8, true); fg.rotateX(Math.PI / 2); fg.translate(0, 0, .25); const fm = new THREE.Mesh(fg, M.flame); fm.frustumCulled = false; flames.add(fm); body.add(flames); flames.visible = false;
  function setPaint(p) {
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = p.a; g.fillRect(0, 0, 1024, 512);
    for (const m of [0, 1]) { g.save(); if (m) { g.translate(1024, 0); g.scale(-1, 1); } // u .25 = right side, .5 = top
      g.fillStyle = p.b; g.beginPath(); g.moveTo(150, 512); g.lineTo(330, 0); g.lineTo(400, 0); g.lineTo(250, 512); g.fill(); g.fillStyle = p.c; g.beginPath(); g.moveTo(0, 0); g.lineTo(140, 0); g.lineTo(70, 512); g.lineTo(0, 512); g.fill(); g.beginPath(); g.moveTo(268, 512); g.lineTo(415, 0); g.lineTo(430, 0); g.lineTo(288, 512); g.fill(); g.restore(); }
    livery.needsUpdate = true; M.accent.color.set(p.a);
  }
  setPaint(PAINTS[0]);
  const triangles = Math.round(tris(root));
  return { root, lean, body, front, rider, helmet, wf, wr, flames, M, setPaint, triangles };
}
