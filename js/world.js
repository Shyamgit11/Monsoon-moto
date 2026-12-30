// The endless world: biome sequence, road, terrain, sky, scenery instancing and tunnels.
import * as THREE from 'three';
import { U, DECL, FOG, BEND, patch, uberMaterial } from './shaders.js';
import * as T from './textures.js';
import { at, rbox, cyl, lathe, tube, part, merge, limb } from './geo.js';
const c3 = (r, g, b) => new THREE.Color(r, g, b), P = at;
const sun = (az, el) => { az *= Math.PI / 180; el *= Math.PI / 180; return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); };
// g = terrain: amplitude, drop beside the road, shoulder width ; c1/c2 = ground colours
export const BIOMES = {
  city: { name: 'Monsoon City', sun: sun(-38, 7), sunCol: c3(1.0, .42, .2), sunI: .55, zen: c3(.028, .05, .085), hor: c3(.20, .105, .08), den: .0038, fall: .018, cloud: .9, stars: 0, wet: 1, rain: 1, lamp: 1, env: 1.9, g: [0, 0, 40], c1: c3(.10, .10, .105), c2: c3(.09, .09, .09), exp: 1.15 },
  coast: { name: 'Pearl Causeway', sun: sun(-34, 13), sunCol: c3(1.0, .56, .25), sunI: 3.0, zen: c3(.07, .20, .36), hor: c3(.66, .34, .19), den: .0022, fall: .012, cloud: .55, stars: 0, wet: .5, rain: 0, lamp: .35, env: 1.1, g: [0, 7, 19], c1: c3(.33, .25, .15), c2: c3(.28, .2, .12), exp: .84 },
  ghats: { name: 'Ghat Road', sun: sun(48, 24), sunCol: c3(1.0, .86, .62), sunI: 1.5, zen: c3(.26, .38, .46), hor: c3(.50, .57, .56), den: .0068, fall: .03, cloud: .7, stars: 0, wet: .72, rain: .3, lamp: .1, env: 1.0, g: [105, 0, 13], c1: c3(.07, .115, .035), c2: c3(.13, .11, .075), exp: .9 },
  desert: { name: 'Thar Straight', sun: sun(-52, 26), sunCol: c3(1.0, .80, .52), sunI: 5.2, zen: c3(.10, .27, .50), hor: c3(.78, .62, .42), den: .0020, fall: .014, cloud: .25, stars: 0, wet: .06, rain: 0, lamp: 0, env: .95, g: [17, 0, 14], c1: c3(.52, .34, .17), c2: c3(.46, .27, .12), exp: .8 },
  night: { name: 'Starlit Plateau', sun: sun(30, 32), sunCol: c3(.55, .68, .85), sunI: .75, zen: c3(.008, .016, .032), hor: c3(.045, .06, .075), den: .0026, fall: .02, cloud: .25, stars: 1, wet: .35, rain: 0, lamp: .8, env: 1.6, g: [34, 0, 15], c1: c3(.12, .115, .09), c2: c3(.12, .1, .08), exp: 1.35 },
};
const ORDER = ['city', 'coast', 'ghats', 'desert', 'night'], TUN = 130;
const HG = `uniform vec3 uGA,uGB; uniform float uBd; uniform vec3 uC1A,uC2A,uC1B,uC2B;
float gMix(float z){ return smoothstep(uBd-50.,uBd+50.,-z); }
float gH(vec2 p){ float ax=abs(p.x),s=uS-p.y,m=gMix(p.y); vec3 g=mix(uGA,uGB,m);
 float n=textureLod(uNoise,vec2(p.x+(p.x>0.?311.:0.),s)/1024.,0.).r*.72+textureLod(uNoise,vec2(p.x,s)/256.,0.).g*.28;
 return -.04+smoothstep(g.z,g.z+62.,ax)*g.x*n - smoothstep(g.z,g.z+5.,ax)*g.y; }`;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export class World {
  constructor(scene, root, tier) {
    this.scene = scene; this.root = root; this.tier = tier; this.s = 0; this.seg = []; this.hideInReflection = [];
    this.scatters = []; this.cur = { ...BIOMES.city }; this.uber = uberMaterial(); U.uNoise.value = T.noiseTexture();
    this.G = { uGA: { value: new THREE.Vector3() }, uGB: { value: new THREE.Vector3() }, uBd: { value: 1e5 }, uC1A: { value: c3() }, uC2A: { value: c3() }, uC1B: { value: c3() }, uC2B: { value: c3() } };
    this.dummy = new THREE.Object3D(); this.r = T.rng(2026); this.boundary = null;
    this.sky(); this.road(); this.ground(); this.ocean(); this.lights(); this.props();
  }
  // ---- biome sequence
  start(first) { this.seg = [{ b: first, a: -400, z: 1200 }]; this.s = 0; this.params = null; for (const k of this.scatters) k.reset(); this.tunnels.forEach(t => t.at = null); this.apply(0, true); }
  segAt(s) {
    while (this.seg[this.seg.length - 1].z < s + 400) { const l = this.seg[this.seg.length - 1], i = ORDER.indexOf(l.b); this.seg.push({ b: ORDER[(i + 1) % ORDER.length], a: l.z, z: l.z + 1700 + this.r() * 500 }); }
    while (this.seg.length > 3 && this.seg[1].z < this.s - 300) this.seg.shift();
    return this.seg.find(q => s < q.z) || this.seg[this.seg.length - 1];
  }
  biome(s) { return this.segAt(s).b; }
  nearTunnel(s, pad) { for (const q of this.seg) if (Math.abs(s - q.z) < TUN + pad) return true; return false; }
  height(x, s) { const g = BIOMES[this.biome(s)].g, ax = Math.abs(x), n = T.sampleNoise(T.noiseA, (x + (x > 0 ? 311 : 0)) / 1024, s / 1024) * .72 + T.sampleNoise(T.noiseB, x / 256, s / 256) * .28; return -.04 + ss(g[2], g[2] + 62, ax) * g[0] * n - ss(g[2], g[2] + 5, ax) * g[1]; }
  // ---- sky dome, shared with the image-based-lighting capture
  sky() {
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `${DECL}\n varying vec3 vD; ${FOG}
        float h1(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 air=airColor(vec3(d.x,y,d.z));
          vec3 col=mix(air,uZenith,1.-exp(-y*4.2)); float s=max(dot(d,uSunDir),0.);
          if(uStars>.01){ vec3 q=floor(d*300.); float h=h1(q); col+=uStars*step(.9982,h)*(.65+.35*sin(uTime*2.+h*9000.))*smoothstep(.05,.35,y)*1.6; 
            float mw=exp(-pow(dot(d,normalize(vec3(.6,.25,.5)))*4.,2.)); col+=uStars*mw*vec3(.05,.06,.075)*(.4+texture2D(uNoise,d.xy*.5+d.zz*.3).r)*smoothstep(.0,.4,y); }
          vec2 p=d.xz/(y+.12); float n=texture2D(uNoise,p*.045+uTime*.0007).r*.62+texture2D(uNoise,p*.17+uTime*.0014).g*.38;
          float cl=smoothstep(1.02-uCloud,1.38-uCloud*.75,n+.22)*smoothstep(.0,.16,y);
          float lit=texture2D(uNoise,p*.045+uTime*.0007+uSunDir.xz*.02).r;
          vec3 cc=mix(uZenith*.55+uFogCol*.35, uFogCol*1.05+uSunCol*(.25+.9*pow(s,3.)), clamp((n-lit)*3.+.45,0.,1.));
          col=mix(col,cc,cl*.85); col+=uSunCol*(smoothstep(.9992,.9997,s)*14.*(1.-cl*.8)+pow(s,220.)*1.1);
          gl_FragColor=vec4(col,1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), this.skyMat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.root.add(this.dome);
    this.envScene = new THREE.Scene(); const d2 = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), this.skyMat); this.envScene.add(d2);
    this.envFloor = new THREE.Mesh(new THREE.CircleGeometry(49, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#222' })); this.envFloor.position.y = -1.2; this.envScene.add(this.envFloor);
    this.envLamps = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, .3, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 7.5, 3) })); m.position.set(i % 2 ? 8 : -8, 8, -14 + (i >> 1) * 14); this.envLamps.add(m); } this.envScene.add(this.envLamps);
  }
  bakeEnv(renderer) {
    this.pm ||= new THREE.PMREMGenerator(renderer); const f = U.uFlip.value, t = U.uTunnel.value; U.uFlip.value = 1; U.uTunnel.value = 0;
    const B = this.target; this.envFloor.material.color.copy(B.c1).multiplyScalar(.5).add(B.hor.clone().multiplyScalar(.18)); this.envLamps.visible = B.lamp > .5;
    const rt = this.pm.fromScene(this.envScene, 0, .1, 100), old = this.envRT; this.scene.environment = rt.texture; this.envRT = rt; old?.dispose(); U.uFlip.value = f; U.uTunnel.value = t; this.envDirty = false;
  }
  // ---- wet asphalt with roughness-aware planar reflection
  road() {
    const a = T.asphalt(512), g = new THREE.PlaneGeometry(20.4, 960, 8, 240).rotateX(-Math.PI / 2); g.translate(0, 0, -440);
    this.R = { uRefl: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uHeadX: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ ...a, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(.42, .42), envMapIntensity: .35 });
    patch(m, 'road', { uniforms: this.R, v: [['#include <uv_vertex>', '#include <uv_vertex>\n vec2 ruv=vec2(position.x+20.,uS2-position.z)/3.; vMapUv=ruv; vNormalMapUv=ruv; vRoughnessMapUv=ruv;']],
      fHead: `uniform sampler2D uRefl; uniform vec2 uRes; float pud,wetF,ripA; vec2 ripN;
        float band(float x,float c,float w){ float aa=fwidth(x)+.004; return smoothstep(w+aa,w-aa,abs(x-c)); }
        vec2 ripple(vec2 p,float t){ vec2 c=floor(p),f=fract(p)-.5; vec4 h=fract(sin(vec4(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9)),1.))*43758.5453); float k=fract(t+h.z); vec2 q=f-(h.xy-.5)*.5; float d=length(q); float w=sin((d-k*.42)*46.)*smoothstep(.07,.0,abs(d-k*.42))*(1.-k); return q/max(d,.001)*w; }`,
      f: [['#include <map_fragment>', `#include <map_fragment>
          float rs=uS2-vWP.z; vec2 np=vec2(vWP.x,rs);
          vec4 nz=texture2D(uNoise,np/vec2(48.,80.)); vec4 nz2=texture2D(uNoise,np/16.);
          float worn=smoothstep(.25,.75,nz2.b); diffuseColor.rgb*=.75+.5*nz.g;
          float track=exp(-pow((abs(abs(abs(vWP.x)-4.)-2.)-.85)*2.6,2.)); diffuseColor.rgb*=1.-.22*track; // tyre paths
          float dash=smoothstep(0.,.05,.25-abs(mod(rs,12.)/12.-.5)); 
          float mk=max(band(abs(vWP.x),8.35,.075),band(abs(vWP.x),4.,.07)*dash)*(.55+.45*worn), my=band(abs(vWP.x),.16,.06)*(.6+.4*worn);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.6,.55),mk); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.40,.05),my);
          float crown=smoothstep(2.,9.5,abs(vWP.x))*.10; pud=smoothstep(.78-uWet*.30,.86-uWet*.26,nz.r*.8+nz2.g*.2+crown+track*.05)*smoothstep(.02,.35,uWet); wetF=uWet;
          diffuseColor.rgb*=mix(1.,.5,max(wetF*.8,pud)); ripN=vec2(0.); if(uRain>.01&&-vWP.z<45.){ ripN=(ripple(np*2.1,uTime*1.3)+ripple(np*3.3+7.3,uTime*1.7+.4))*uRain; }`],
        ['#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,roughnessFactor*.52,wetF); roughnessFactor=mix(roughnessFactor,.045,pud); roughnessFactor=clamp(roughnessFactor-.18*mk*(1.-pud),.04,1.);`],
        ['#include <normal_fragment_maps>', `vec3 flatN=normal;\n#include <normal_fragment_maps>\n normal=normalize(mix(normal,flatN,max(pud,wetF*.45))); normal=normalize(normal+(viewMatrix*vec4(ripN.x,0.,-ripN.y,0.)).xyz*.35*max(pud,.25*wetF));`],
        ['#include <opaque_fragment>', `
          { float L=0.; for(int i=0;i<2;i++){ float sd=i==0?-1.:1.; float off=i==0?0.:20.; float ds=mod(rs+off+20.,40.)-20.; vec2 q=vec2(vWP.x-sd*6.8,ds); float d2=dot(q,q)+58.; L+=440./(d2*sqrt(d2)); }
            outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.30)*L*uLamp*(1.-uTunnel)*3.2; }
          vec3 VN=(vec4(normal,0.)*viewMatrix).xyz; vec3 toC=normalize(cameraPosition-vWP); float nv=max(toC.y,.0);
          float fr=mix(.02,.06,wetF)+.94*pow(1.-nv,5.); vec2 suv=gl_FragCoord.xy/uRes; float dist=length(cameraPosition-vWP);
          suv+=vec2(VN.x,-abs(VN.z)*.6)*(.10+1.1/dist)*mix(.9,.5,pud); float lod=roughnessFactor*6.5; vec3 rf=vec3(0.); float wt=0.;
          for(int i=-2;i<=2;i++){ float w=1.-abs(float(i))*.28; rf+=textureLod(uRefl,clamp(suv+vec2(0.,float(i)*.022*roughnessFactor),.001,.999),lod).rgb*w; wt+=w; }
          rf/=wt; float str=mix(.10,.78,wetF)*(1.-roughnessFactor*.55); str=mix(str,1.,pud);
          outgoingLight=mix(outgoingLight,rf,clamp(fr*str,0.,1.)); 
          #include <opaque_fragment>`]] });
    this.roadMesh = new THREE.Mesh(g, m); this.roadMesh.receiveShadow = true; this.roadMesh.frustumCulled = false; this.root.add(this.roadMesh); this.hideInReflection.push(this.roadMesh);
  }
  ground() {
    const xs = []; for (let i = 0; i <= 44; i++) xs.push(9.9 + Math.pow(i / 44, 2.1) * 470); const pos = [], idx = [], nz = 160, dz = 6;
    for (const s of [-1, 1]) { const b = pos.length / 3; for (let j = 0; j <= nz; j++) for (const x of xs) pos.push(s * x, 0, 36 - j * dz); const w = xs.length; for (let j = 0; j < nz; j++) for (let i = 0; i < w - 1; i++) { const a = b + j * w + i; s > 0 ? idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) : idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
    const m = patch(new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .55 }), 'ground', { uniforms: this.G, vHead: HG + 'varying float vSl;varying float vGm;', fHead: 'varying float vSl;varying float vGm; uniform vec3 uC1A,uC2A,uC1B,uC2B;',
      v: [['#include <beginnormal_vertex>', 'vec2 gp=vec2(position.x,(modelMatrix*vec4(position,1.)).z); float e=3.; vec3 objectNormal=normalize(vec3(gH(gp-vec2(e,0.))-gH(gp+vec2(e,0.)),2.*e,gH(gp-vec2(0.,e))-gH(gp+vec2(0.,e)))); vSl=objectNormal.y; vGm=gMix(gp.y);'], ['#include <begin_vertex>', 'vec3 transformed=position; transformed.y=gH(gp);']],
      f: [['#include <map_fragment>', `vec2 q=vec2(vWP.x,uS-vWP.z); float a=texture2D(uNoise,q/96.).r,b=texture2D(uNoise,q/8.).b,cc=texture2D(uNoise,q/2.).g; float sl=smoothstep(.93,.72,vSl+(a-.5)*.2);
        diffuseColor.rgb=mix(mix(uC1A,uC2A,sl),mix(uC1B,uC2B,sl),vGm)*(.55+.5*a+.35*b)*(.78+.44*cc);`], ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.55+.3*b,uWet*.7);']] });
    this.groundMesh = new THREE.Mesh(g, m); this.groundMesh.receiveShadow = true; this.groundMesh.frustumCulled = false; this.root.add(this.groundMesh); this.hideInReflection.push(this.groundMesh);
  }
  ocean() {
    const g = new THREE.PlaneGeometry(1600, 960, 40, 80).rotateX(-Math.PI / 2); g.translate(0, -3.2, -440);
    const m = patch(new THREE.MeshStandardMaterial({ color: '#0a2a2e', roughness: .12, metalness: .1, envMapIntensity: 1.6 }), 'ocean', { f: [['#include <normal_fragment_maps>', `
      vec2 q=vec2(vWP.x,uS-vWP.z); float dd=length(cameraPosition-vWP); vec2 w=vec2(0.); float e=.012;
      vec2 u1=q/32.+uTime*vec2(.012,.02),u2=q/12.-uTime*vec2(.022,.013); float h0=texture2D(uNoise,u1).r+.45*texture2D(uNoise,u2).g;
      w.x=texture2D(uNoise,u1+vec2(e,0.)).r+.45*texture2D(uNoise,u2+vec2(e,0.)).g-h0; w.y=texture2D(uNoise,u1+vec2(0.,e)).r+.45*texture2D(uNoise,u2+vec2(0.,e)).g-h0;
      normal=normalize((viewMatrix*vec4(normalize(vec3(-w.x*4.,1.,w.y*4.)),0.)).xyz);`]] });
    this.oceanMesh = new THREE.Mesh(g, m); this.oceanMesh.frustumCulled = false; this.root.add(this.oceanMesh); this.hideInReflection.push(this.oceanMesh);
  }
  lights() {
    const L = this.sun = new THREE.DirectionalLight('#fff', 1), z = this.tier.shadow; L.castShadow = true; L.shadow.mapSize.set(z, z); L.shadow.radius = 3; L.shadow.bias = -.0004; L.shadow.normalBias = .025; Object.assign(L.shadow.camera, { left: -17, right: 17, top: 24, bottom: -20, near: 1, far: 160 });
    this.root.add(L, L.target); L.target.position.set(0, 0, -13);
    this.lampLight = new THREE.PointLight('#ffa254', 0, 26, 1.6); this.lampLight.position.set(0, 7, 0); this.root.add(this.lampLight);
    this.head = new THREE.SpotLight('#fff0d6', 0, 95, .42, .75, 1.25); this.root.add(this.head, this.head.target);
  }
  // ---- instanced scenery. place() positions a dummy, or returns false to skip that slot.
  scatter(geo, mat, n, gap, place, o = {}) {
    const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !!o.shadow && this.tier.sceneryShadow; m.receiveShadow = !!o.recv; const S = new Float64Array(n), on = new Uint8Array(n); this.root.add(m); const W = this, D = this.dummy, col = new THREE.Color();
    if (o.color) for (let i = 0; i < n; i++) m.setColorAt(i, col.set('#fff'));
    const k = { live: 0, m, n, gap, base: 0, next: -40, S, head: 0,
      put(i, s) { S[i] = s; D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); const ok = place(D, s, i, col); k.live += (ok !== false) - on[i]; on[i] = ok !== false; m.visible = k.live > 0; if (ok === false) D.scale.set(0, 0, 0); D.position.z = -(s + (D.userData.ds || 0) - k.base); D.userData.ds = 0; D.updateMatrix(); m.setMatrixAt(i, D.matrix); if (o.color && ok !== false) { m.setColorAt(i, col); m.instanceColor.needsUpdate = true; } m.instanceMatrix.needsUpdate = true; },
      reset() { k.base = 0; k.next = -40; k.head = 0; for (let i = 0; i < n; i++) { k.put(i, k.next); k.next += gap; } },
      update(s) { if (s - k.base > 3000) { const d = s - k.base; k.base = s; const a = m.instanceMatrix.array; for (let i = 0; i < n; i++) a[i * 16 + 14] += d; m.instanceMatrix.needsUpdate = true; }
        let g = 0; while (S[k.head] < s - (o.behind || 24) && g++ < n) { k.put(k.head, k.next); k.next += gap; k.head = (k.head + 1) % n; } m.position.z = s - k.base; } };
    this.scatters.push(k); return k;
  }
  props() {
    const r = this.r, U1 = this.uber, d = this.tier.scenery, W = this, N = (len, gap) => Math.ceil(len / gap), is = (s, ...b) => b.includes(W.biome(s)) && !W.nearTunnel(s, 18);
    // buildings: facade albedo, roughness and emissive window maps, tiled per instance
    const bx = (w, h, dd, x, y, z) => { const g = new THREE.BoxGeometry(w, h, dd); g.translate(x, y + h / 2, z); return g; };
    const forms = [[bx(1, 1, 1, 0, 0, 0)], [bx(1, .7, 1, 0, 0, 0), bx(.74, .22, .74, .04, .7, 0), bx(.4, .08, .4, 0, .92, 0)], [bx(1, .16, 1, 0, 0, 0), bx(.8, .8, .8, 0, .16, 0), bx(.12, .1, .12, .2, .96, .1)]];
    for (let f = 0; f < 3; f++) {
      const n = Math.round(N(900, 26) * 1.35 * d) , g = merge(forms[f]), rep = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aRep', rep); const fa = T.facade(f);
      const m = patch(new THREE.MeshStandardMaterial({ map: fa.map, emissiveMap: fa.emissiveMap, roughnessMap: fa.roughnessMap, emissive: '#fff', emissiveIntensity: 2.6, metalness: .1 }), 'facade', { vHead: 'attribute vec4 aRep;',
        v: [['#include <uv_vertex>', `#include <uv_vertex>
          vec2 fu; float wd=abs(normal.x)>.5?aRep.y:aRep.x; float ex=abs(normal.x)>.5?position.z:position.x; fu=vec2(ex*wd,position.y*aRep.z)/24.+aRep.w; if(abs(normal.y)>.5) fu=vec2(.004); vMapUv=fu; vEmissiveMapUv=fu; vRoughnessMapUv=fu;`]] });
      this.scatter(g, m, n, 900 / n, (D, s, i, c) => { if (!is(s, 'city')) return false; const side = (i + f) % 2 ? 1 : -1, far = r() < .33, w = 14 + r() * 12, dp = 15 + r() * 10, h = far ? 60 + r() * 95 : 14 + r() * r() * 70; D.position.set(side * (far ? 62 + r() * 60 : 19.5 + w / 2 + r() * 3), -.1, 0); D.scale.set(w, h, dp); rep.setXYZW(i, w, dp, h, Math.floor(r() * 8) / 8); rep.needsUpdate = true; c.setHSL(.07 + r() * .06, .12 * r(), .55 + r() * .3); }, { color: true, behind: 30 });
    }
    // neon shop signs from one emissive atlas
    { const n = Math.round(90 * d), g = new THREE.PlaneGeometry(1, 1), off = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aO', off); const t = T.signAtlas();
      const m = patch(new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 3.4, side: THREE.DoubleSide, roughness: .4 }), 'signs', { vHead: 'attribute float aO;', v: [['#include <uv_vertex>', '#include <uv_vertex>\n vEmissiveMapUv=vec2((uv.x+mod(aO,2.))*.5,(uv.y+7.-floor(aO*.5))*.125);']] });
      this.scatter(g, m, n, 900 / n, (D, s, i) => { if (!is(s, 'city')) return false; const side = r() < .5 ? 1 : -1, w = 4 + r() * 4.5, blade = r() < .6; D.position.set(side * (blade ? 17.2 : 19.2), 4 + r() * r() * 17, 0); D.rotation.y = blade ? 0 : -side * Math.PI / 2; D.scale.set(blade ? w * .72 : w, w * .25 * (blade ? .72 : 1), 1); off.setX(i, Math.floor(r() * 16)); off.needsUpdate = true; }, { behind: 10 }); }
    // street lamps
    { const g = merge([part(P(cyl(.07, .13, 9, 20), 0, 4.5, 0), '#3b4245', .7, .45), part(tube([[0, 8.9, 0], [-.3, 9.5, 0], [-1.3, 9.75, 0], [-2.5, 9.7, 0]], .055, 24, 10), '#3b4245', .7, .45), part(P(rbox(1.0, .1, .32, .04), -2.9, 9.68, 0), '#2a2f31', .6, .5), part(P(rbox(.8, .03, .24, .01), -2.9, 9.615, 0), '#ffb56b', 0, .3, 14), part(P(cyl(.24, .28, .7, 20), 0, .35, 0), '#8b8a84', 0, .85)]);
      this.scatter(g, U1, 47, 20, (D, s, i) => { const b = W.biome(s); if (W.nearTunnel(s, 4) || b === 'desert' || b === 'ghats') return false; const k = !(Math.round(s / 20) & 1); D.position.x = k ? -10.6 : 10.6; D.rotation.y = k ? Math.PI : 0; }, { behind: 24 }); }
    // guard rails with reflectors, both sides in one piece
    { const w = new THREE.Shape(); [[0, 0], [.05, .04], [.05, .1], [0, .155], [.05, .21], [.05, .27], [0, .31], [-.012, .31], [.036, .268], [.036, .214], [-.014, .155], [.036, .096], [.036, .044], [-.012, 0]].forEach((p, i) => i ? w.lineTo(...p) : w.moveTo(...p)); const L = [];
      for (const s of [-1, 1]) { const e = new THREE.ExtrudeGeometry(w, { depth: 10, bevelEnabled: false, steps: 2 }); if (s > 0) { e.rotateY(Math.PI); e.translate(0, 0, 10); } L.push(part(P(e, s * 9.75, .5, -5), '#a9aeb0', .85, .42)); for (let i = 0; i < 4; i++) L.push(part(P(rbox(.1, .85, .07, .015, 2), s * 9.86, .4, -3.75 + i * 2.5), '#777c7e', .8, .5)); L.push(part(P(rbox(.02, .08, .1, .006, 2), s * 9.69, .65, 0), s < 0 ? '#ff7a1a' : '#fff0c8', 0, .3, 1.6)); }
      this.scatter(merge(L), U1, 88, 10, () => {}, { behind: 12, recv: true }); }
    // palms
    { const L = [part(limb([[0, -.4, 0, .26], [.15, 2.4, 0, .17], [.5, 5, .1, .14], [1.1, 7.8, .2, .12]], 14, 22), '#5b4a38', 0, .9)];
      for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + (i % 3) * .25, dr = i % 3, len = 3.4 - dr * .25, pos = [], idx = [], uv = []; for (let j = 0; j <= 12; j++) { const t = j / 12, x = t * len, y = Math.sin(t * 2.2) * (1.0 - dr * .35) - t * t * (1.7 + dr * .9), w = Math.sin(Math.min(1, t * 1.15 + .08) * Math.PI) * .27; for (const q of [-1, 0, 1]) { pos.push(x, y - Math.abs(q) * w * .55, q * w); uv.push(t, q); } if (j) { const b = j * 3; for (const q of [0, 1]) idx.push(b - 3 + q, b + q, b - 2 + q, b - 2 + q, b + q, b + 1 + q); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([...idx, ...idx.slice().reverse()]); g.computeVertexNormals(); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 1, 0); L.push(part(P(g, 1.1, 7.8, .2, 0, a), i % 3 ? '#3c5a22' : '#557030', 0, .6)); }
      for (let i = 0; i < 5; i++) L.push(part(P(new THREE.SphereGeometry(.15, 14, 10), 1.1 + Math.cos(i * 1.25) * .25, 7.55, .2 + Math.sin(i * 1.25) * .25), '#6b4a1e', 0, .7));
      this.scatter(merge(L), U1, Math.round(74 * d), 900 / Math.round(74 * d), (D, s, i) => { const b = W.biome(s); if (!is(s, 'coast') && !(is(s, 'city') && r() < .3)) return false; D.position.set((r() < .5 ? -1 : 1) * (13 + r() * 3.4), b === 'coast' ? -.05 : -.1, 0); D.rotation.y = r() * 6.28; const q = .8 + r() * .5; D.scale.set(q, q, q); }, { shadow: true }); }
    // cable-stayed bridge pylons over the causeway
    { const L = [], z0 = 0; for (const s of [-1, 1]) { L.push(part(limb([[s * 13, -5, 0, 1.0], [s * 12.6, 14, 0, .85], [s * 9, 34, 0, .75], [s * 5, 52, 0, .6]], 24, 40), '#cfc7ba', 0, .7)); for (let i = 1; i <= 9; i++) for (const q of [-1, 1]) { const a = new THREE.Vector3(s * (12.2 - i * .72), 16 + i * 3.6, 0), b = new THREE.Vector3(s * 11.4, .4, q * i * 11.5), m = a.clone().add(b).multiplyScalar(.5), h = a.distanceTo(b), g = cyl(.05, .05, h, 6, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.sub(b).normalize())); g.translate(m.x, m.y, m.z); L.push(part(g, '#e8dfd0', .3, .4)); } L.push(part(P(new THREE.SphereGeometry(.4, 16, 12), s * 5, 53, 0), '#ff2a12', 0, .3, 9)); }
      L.push(part(P(rbox(23, 1.6, 1.6, .2), 0, 12, 0), '#cfc7ba', 0, .7), part(P(rbox(12, 1.4, 1.4, .2), 0, 48, 0), '#cfc7ba', 0, .7), part(P(rbox(21, .08, .1, .02), 0, 11.15, -.75), '#ffc27a', 0, .4, 5));
      this.scatter(merge(L), U1, 5, 260, (D, s) => { if (W.biome(s) !== 'coast' || W.nearTunnel(s, 130)) return false; }, { behind: 120, shadow: false }); }
    // pines, two shapes
    for (let v = 0; v < 2; v++) { const L = [part(P(cyl(.1, .22, 3, 10), 0, 1.2, 0), '#3b2b1f', 0, .95)], tiers = v ? 9 : 7, H = v ? 11 : 8, rr = T.rng(50 + v);
      for (let i = 0; i < tiers; i++) { const t = i / tiers, R = (1 - t) * (v ? 1.9 : 2.3) + .25, g = new THREE.ConeGeometry(R, H / tiers * 2.0, 18, 3, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), low = 1 - (y / (H / tiers * 2) + .5), j = 1 + low * (.22 * Math.sin(a * 9 + i) + rr() * .16); p.setXYZ(k, x * j, y - low * low * .35, z * j); } g.computeVertexNormals(); L.push(part(P(g, 0, 1.5 + i * H / tiers * .9 + .8, 0, 0, i), ['#1d3219', '#243c1c', '#1a2c1b'][i % 3], 0, .85)); }
      const n = Math.round(230 * d); this.scatter(merge(L), U1, n, 900 / n, (D, s, i) => { if (!is(s, 'ghats') && !(W.biome(s) === 'ghats' && !W.nearTunnel(s, 2))) return false; const x = (r() < .5 ? -1 : 1) * (12.5 + r() ** 1.7 * 80); D.position.set(x, W.height(x, s) - .3, 0); D.rotation.y = r() * 6.28; const q = .75 + r() * .8; D.scale.set(q, q * (.9 + r() * .3), q); }, { shadow: v === 0 }); }
    // rocks, scrub and mesas
    { const rock = (sd, sq, col, det = 5) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = T.sampleNoise(T.noiseA, x * .21 + sd + y * .13, z * .21 + y * .17) + .35 * T.sampleNoise(T.noiseB, x * .8 + y * .3, z * .8 + sd - y * .4), k = .55 + n * .62; p.setXYZ(i, x * k, Math.min(y * k * sq, .62 * sq), z * k); } g.computeVertexNormals(); return part(g, col, 0, .92); };
      const n = Math.round(110 * d); this.scatter(rock(.3, .8, '#6f6455'), U1, n, 900 / n, (D, s, i) => { const b = W.biome(s); if (!is(s, 'ghats', 'desert', 'night', 'coast')) return false; const x = (r() < .5 ? -1 : 1) * (12.5 + r() ** 2 * (b === 'coast' ? 7 : 60)), q = .3 + r() ** 3 * 3.4; D.position.set(x, W.height(x, s) - q * .15, 0); D.rotation.set(0, r() * 6.28, 0); D.scale.set(q * (1 + r() * .6), q, q); }, { shadow: true });
      const mesa = new THREE.CylinderGeometry(.72, 1, 1, 90, 40), p = mesa.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), R = Math.hypot(p.getX(i), p.getZ(i)); if (R < .05) continue; const n = T.sampleNoise(T.noiseA, a / 6.2832, .2) * .5 + T.sampleNoise(T.noiseB, a / 6.2832 * 3, y * .12) * .3, st = (Math.sin(y * 38) * .5 + .5) * .035, k = .72 + n * .55 + st - ss(.35, .6, y) * .08; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } mesa.computeVertexNormals(); part(mesa, '#a5613a', 0, .95); { const c = mesa.attributes.color; for (let i = 0; i < c.count; i++) { const y = p.getY(i) + .5, k = .75 + .4 * T.sampleNoise(T.noiseB, .3, y * 1.3); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
      this.scatter(mesa, U1, 14, 66, (D, s) => { const b = W.biome(s); if (!is(s, 'desert', 'night') || r() < .25) return false; const x = (r() < .5 ? -1 : 1) * (115 + r() * 190), q = 26 + r() * 46; D.position.set(x, 24, 0); D.scale.set(q, 48 + r() * 60, q * (.7 + r())); D.rotation.y = r() * 6; }, { behind: 90 });
      const L = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .3 + (i % 3) * .1; L.push(part(P(new THREE.IcosahedronGeometry(q, 2), Math.cos(a) * .35 * (i % 4) * .6, .28 + (i % 3) * .16, Math.sin(a) * .35 * (i % 4) * .6), i % 2 ? '#5d5a2c' : '#74683a', 0, .95)); }
      const m = Math.round(120 * d); this.scatter(merge(L), U1, m, 900 / m, (D, s) => { if (!is(s, 'desert', 'night', 'ghats')) return false; const x = (r() < .5 ? -1 : 1) * (11.5 + r() ** 1.6 * 46), q = .5 + r() * 1.3; D.position.set(x, W.height(x, s), 0); D.scale.set(q, q * .9, q); D.rotation.y = r() * 6; }, { shadow: true }); }
    // wind turbines, blades turned on the CPU
    { const g = merge([part(P(cyl(.7, 1.5, 58, 24), 0, 29, 0), '#d9d9d4', .1, .5), part(P(rbox(2.2, 2.2, 6, .6), 0, 58.5, -.6), '#d9d9d4', .1, .5), part(P(new THREE.SphereGeometry(.3, 12, 8), 0, 60, 1), '#ff2a12', 0, .4, 9)]), pos = [];
      const t = this.scatter(g, U1, 9, 105, (D, s, i) => { pos[i] = null; if (!is(s, 'desert', 'night')) return false; const x = (i % 2 ? 1 : -1) * (58 + r() * 60), y = W.height(x, s) - 2; D.position.set(x, y, 0); pos[i] = [x, y + 58.5, s, r() * 6]; }, { behind: 60 });
      const bl = []; for (let i = 0; i < 3; i++) { const b = limb([[0, 0, 0, .55], [.4, 6, 0, 1.1], [.2, 16, 0, .7], [0, 28, 0, .15]], 12, 24); b.scale(1, 1, .22); bl.push(part(P(b, 0, 0, 0, 0, 0, i * 2.0944), '#e4e4de', .1, .45)); } bl.push(part(new THREE.SphereGeometry(1.3, 20, 14), '#d9d9d4', .1, .5));
      const bm = this.blades = new THREE.InstancedMesh(merge(bl), U1, 9); bm.frustumCulled = false; this.root.add(bm); const D = new THREE.Object3D();
      this.spinBlades = s => { let any = false; for (let i = 0; i < 9; i++) { const q = pos[i]; if (q) { any = true; D.position.set(q[0], q[1], s - q[2] + 3.2); D.rotation.z = q[3] + U.uTime.value * .9; D.scale.setScalar(1); } else D.scale.setScalar(0); D.updateMatrix(); bm.setMatrixAt(i, D.matrix); } bm.visible = any; if (any) bm.instanceMatrix.needsUpdate = true; }; }
    this.makeTunnels(); this.makeGantry();
  }
  makeTunnels() {
    const pr = []; for (let i = 0; i <= 8; i++) pr.push([-10.4, i / 8 * 4.6, 1, 0]); for (let i = 1; i <= 40; i++) { const a = Math.PI - i / 40 * Math.PI; pr.push([Math.cos(a) * 10.4, 4.6 + Math.sin(a) * 4.4, -Math.cos(a), -Math.sin(a)]); } for (let i = 1; i <= 8; i++) pr.push([10.4, 4.6 - i / 8 * 4.6, -1, 0]);
    const n = pr.length, Z = 131, pos = [], nor = [], uv = [], idx = [];
    for (let j = 0; j < Z; j++) pr.forEach((p, i) => { pos.push(p[0], p[1] - .02, TUN - j * 2); nor.push(p[2], p[3], 0); uv.push(i / (n - 1), j * 2 / 8); });
    for (let j = 0; j < Z - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const c = T.concrete(); for (const t of Object.values(c)) t.repeat.set(5, 1);
    const m = patch(new THREE.MeshStandardMaterial({ ...c, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: T.tunnelEmissive(), emissiveIntensity: 7 }), 'tunnel', { f: [['#include <opaque_fragment>', `{ float y=max(abs(vWP.y),.0); vec3 glow=vec3(1.,.62,.32)*(.25+.35*smoothstep(8.,1.,abs(y-6.5)))*(.75+.25*cos((uS-vWP.z)*.7854)); outgoingLight+=diffuseColor.rgb*glow*1.3; }\n#include <opaque_fragment>`]] });
    // portal: hillside headwall with a lit arch
    const sh = new THREE.Shape(); sh.moveTo(-34, -1); sh.lineTo(-30, 9); sh.quadraticCurveTo(-18, 17, 0, 17.5); sh.quadraticCurveTo(18, 17, 30, 9); sh.lineTo(34, -1); const ho = new THREE.Path(); ho.moveTo(-10.4, -1); ho.lineTo(-10.4, 4.6); ho.absellipse(0, 4.6, 10.4, 4.4, Math.PI, 0, true); ho.lineTo(10.4, -1); sh.holes.push(ho);
    const wall = z => { const e = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelSize: .25, bevelThickness: .25, bevelSegments: 2, curveSegments: 40 }); return part(P(e, 0, 0, z), '#8d857a', 0, .85); }, arch = z => { const p = []; for (let i = 0; i <= 40; i++) { const a = Math.PI - i / 40 * Math.PI; p.push([Math.cos(a) * 10.85, 4.6 + Math.sin(a) * 4.85, z]); } p.unshift([-10.85, 0, z]); p.push([10.85, 0, z]); return part(tube(p, .09, 120, 8), '#ffb050', 0, .4, 7); };
    const hill = new THREE.SphereGeometry(1, 60, 30, 0, Math.PI * 2, 0, Math.PI / 2); P(hill, 0, -2, 0, 0, 0, 0, [58, 24, 124]); { const p = hill.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setY(i, y * (.85 + .4 * T.sampleNoise(T.noiseB, p.getX(i) / 90, p.getZ(i) / 90))); } hill.computeVertexNormals(); } part(hill, '#4a4a30', 0, .95);
    const ug = merge([wall(TUN - .5), wall(-TUN - 2.5), arch(TUN + 3), arch(-TUN - 3), hill]);
    this.tunnels = [0, 1].map(() => { const o = new THREE.Group(), a = new THREE.Mesh(g, m), b = new THREE.Mesh(ug, this.uber); a.frustumCulled = b.frustumCulled = false; o.add(a, b); o.at = null; this.root.add(o); return o; });
  }
  makeGantry() {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 320; this.gcv = cv; this.gtex = new THREE.CanvasTexture(cv); this.gtex.colorSpace = THREE.SRGBColorSpace; this.gtex.anisotropy = 8;
    const L = []; for (const s of [-1, 1]) L.push(part(P(cyl(.2, .26, 8.6, 24), s * 11.2, 4.3, 0), '#7d8385', .8, .45)); for (const y of [7.2, 8.4]) for (const z of [-.35, .35]) L.push(part(P(cyl(.08, .08, 22.4, 12), 0, y, z, 0, 0, Math.PI / 2), '#8d9395', .8, .4)); for (let i = 0; i < 24; i++) L.push(part(P(cyl(.04, .04, 1.45, 8), -10.8 + i * .94, 7.8, .35, 0, 0, i % 2 ? .6 : -.6), '#8d9395', .8, .4)); for (let i = 0; i < 4; i++) L.push(part(P(rbox(.5, .08, .16, .03), -8 + i * 2.7, 9.45, 1.0), '#fff3dc', 0, .4, 7));
    const o = this.gantry = new THREE.Group(), f = new THREE.Mesh(merge(L), this.uber), b = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 3.25), patch(new THREE.MeshStandardMaterial({ map: this.gtex, emissiveMap: this.gtex, emissive: '#fff', emissiveIntensity: .9, roughness: .5 }), 'gsign')); b.position.set(-4, 7.9, .5); f.frustumCulled = b.frustumCulled = false; o.add(f, b); o.at = -1e4; this.root.add(o);
  }
  drawGantry(name, m) { const g = this.gcv.getContext('2d'); g.fillStyle = '#0b5a3c'; g.fillRect(0, 0, 1024, 320); g.strokeStyle = '#f3f3ea'; g.lineWidth = 10; g.beginPath(); g.roundRect(16, 16, 992, 288, 28); g.stroke(); g.fillStyle = '#f7f7ef'; g.font = '800 104px Overpass, sans-serif'; g.textBaseline = 'middle'; g.fillText(name, 56, 118, 900); g.font = '600 78px Overpass, sans-serif'; g.fillText(m, 56, 232); g.beginPath(); g.moveTo(900, 270); g.lineTo(900, 205); g.lineTo(868, 205); g.lineTo(918, 150); g.lineTo(968, 205); g.lineTo(936, 205); g.lineTo(936, 270); g.fill(); this.gtex.needsUpdate = true; }
  apply(dt, snap) {
    const s = this.s, seg = this.segAt(s), i = this.seg.indexOf(seg), nx = this.seg[i + 1] || seg, prev = this.seg[i - 1];
    // inside a tunnel the mood changes to the next biome before the exit appears
    const ahead = s > seg.z - TUN + 25 ? nx : seg; if (this.target !== BIOMES[ahead.b]) { this.target = BIOMES[ahead.b]; this.envDirty = true; this.onBiome?.(this.target); }
    const inT = Math.max(...[seg.z, prev ? prev.z : -1e5].map(z => ss(TUN + 8, TUN - 14, Math.abs(s - z)))); U.uTunnel.value = inT;
    const k = snap ? 1 : 1 - Math.exp(-dt * 1.5), c = this.cur, t = this.target; if (snap) for (const q of ['sun', 'sunCol', 'zen', 'hor']) c[q] = t[q].clone();
    for (const q of ['sunI', 'den', 'fall', 'cloud', 'stars', 'wet', 'rain', 'lamp', 'env', 'exp']) c[q] = snap ? t[q] : c[q] + (t[q] - c[q]) * k; for (const q of ['sun', 'sunCol', 'zen', 'hor']) c[q].lerp(t[q], k);
    U.uSunDir.value.copy(c.sun).normalize(); U.uSunCol.value.copy(c.sunCol).multiplyScalar(Math.min(1.1, .25 + c.sunI * .22)); U.uFogCol.value.copy(c.hor); U.uZenith.value.copy(c.zen); U.uFogDen.value = c.den; U.uFogFall.value = c.fall; U.uCloud.value = c.cloud; U.uStars.value = c.stars; U.uWet.value = c.wet; U.uRain.value = c.rain * (1 - inT); U.uLamp.value = c.lamp;
    this.sun.color.copy(c.sunCol); this.sun.intensity = c.sunI * (1 - inT); this.scene.environmentIntensity = c.env * (1 - inT * .62);
    const nextB = seg.z - s; const A = BIOMES[seg.b], B = BIOMES[nx.b], past = prev && s - prev.z < 60; const a = past ? BIOMES[prev.b] : A, b = past ? A : B; this.G.uBd.value = past ? prev.z - s : nextB;
    this.G.uGA.value.set(...a.g); this.G.uGB.value.set(...b.g); this.G.uC1A.value.copy(a.c1); this.G.uC2A.value.copy(a.c2); this.G.uC1B.value.copy(b.c1); this.G.uC2B.value.copy(b.c2);
    this.oceanMesh.visible = seg.b === 'coast' || (nx.b === 'coast' && nextB < 900) || (prev && prev.b === 'coast' && s - prev.z < 200);
    const want = [seg, prev].filter(q => q && Math.abs(q.z - s) < 1100).map(q => q.z); for (const z of want) if (!this.tunnels.some(t => t.at === z)) { const f = this.tunnels.find(t => t.at === null || !want.includes(t.at)); if (f) f.at = z; }
    this.tunnels.forEach(t => { t.visible = t.at !== null && Math.abs(t.at - s) < 1100; t.position.z = s - t.at; });
    if (seg.z - s < 1000 && this.gantry.at !== seg.z - 420) { this.gantry.at = seg.z - 420; this.drawGantry(BIOMES[nx.b].name, '500 m'); } this.gantry.position.z = s - this.gantry.at; this.gantry.visible = this.gantry.position.z < 20;
  }
  update(dt, ds, bike) {
    const s = this.s += ds; U.uS.value = s % 15360; U.uS2.value = s % 240; this.apply(dt, false); for (const k of this.scatters) k.update(s); this.spinBlades(s);
    this.groundMesh.position.z = s % 6; const inT = U.uTunnel.value, x = bike.x;
    this.sun.position.copy(U.uSunDir.value).multiplyScalar(70).add(this.sun.target.position);
    const p = inT > .5 ? 8 : 20, ph = ((s + p / 2) % p + p) % p - p / 2, side = inT > .5 ? 0 : (Math.round(s / 20) & 1 ? 1 : -1); this.lampLight.position.set(side * 7, inT > .5 ? 7.5 : 8.4, ph); this.lampLight.intensity = (inT > .5 ? 120 : 115 * this.cur.lamp);
    const dark = Math.max(inT, Math.min(1, Math.max(0, 1.4 - this.cur.sunI * .45))); this.head.intensity = 95 * dark; this.head.position.set(x, .95, -1.3); this.head.target.position.set(x + bike.vx * .8, -.4, -34);
  }
}
export { BEND };
