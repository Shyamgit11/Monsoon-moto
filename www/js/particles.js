// GPU particles: every position is computed in the vertex shader; the CPU only writes spark bursts.
import * as THREE from 'three';
import { U, DECL, FOG, BEND } from './shaders.js';
const pts = (n, f) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4)); return g; };
export class Particles {
  constructor(root, world, tier) {
    this.u = { uX: { value: 0 }, uV: { value: 0 }, uSpray: { value: 0 }, uPx: { value: 800 }, uTint: { value: new THREE.Color() }, uTravel: { value: 0 }, uMote: { value: 0 } };
    const uniforms = { ...U, ...this.u }, mk = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: `${DECL}\n${BEND}\n uniform float uX,uV,uSpray,uPx,uTravel,uMote; attribute vec4 aR; varying float vA; varying vec3 vWP; varying vec4 vR; ${vs}`, fragmentShader: `${DECL}\n${FOG}\n uniform vec3 uTint; varying float vA; varying vec3 vWP; varying vec4 vR; ${fs}`, ...o });
    const add = (o) => { o.frustumCulled = false; root.add(o); world.hideInReflection.push(o); return o; };
    // rain: camera-facing streaks aligned to the velocity relative to the rider
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); q.setIndex([0, 1, 2, 2, 1, 3]); const n = Math.round(5200 * tier.fx), a = new Float32Array(n * 4).map(() => Math.random()); q.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = n;
    this.rain = add(new THREE.Mesh(q, mk(`void main(){ vec3 v=vec3(1.2,-15.-aR.w*4.,uV*.55+2.); vec3 b=vec3((aR.x-.5)*34.,mod(aR.y*17.-uTime*(15.+aR.w*4.),17.),mod(aR.z*46.+uTravel+uTime*2.,46.)-40.);
        vec3 ax=normalize(v),vw=normalize(cameraPosition-b),sd=normalize(cross(ax,vw)); vec3 p=b+sd*position.x*.0075+ax*position.y*(.35+uV*.011); vWP=p; vR=aR; vA=(.16+.25*aR.w)*(1.-abs(position.x)*.0)*uRain*smoothstep(0.,.2,position.y+.1); gl_Position=projectionMatrix*viewMatrix*bent(vec4(p,1.)); }`,
      `void main(){ float s=pow(max(dot(normalize(vWP-cameraPosition),uSunDir),0.),5.); gl_FragColor=vec4((uFogCol*1.6+uSunCol*(.25+s*1.4)+vec3(.05)+uLamp*vec3(.13,.08,.04)),vA); }`)));
    // tyre spray (or dust on dry ground)
    this.spray = add(new THREE.Points(pts(Math.round(420 * tier.fx)), mk(`void main(){ float life=.32+aR.w*.55,t=fract(aR.x+uTime/life); float a=t*life; float sd=aR.y<.72?1.:0.; vec3 o=vec3(uX+(aR.y-.5)*.16,.06,sd>.5?.95:-.5); vec3 v=vec3((aR.z-.5)*(1.4+uV*.045),1.1+aR.w*uV*.045,uV*(.16+.3*aR.x)); vec3 p=o+v*a+vec3(0.,-4.*a*a,0.); p.y=max(p.y,.03); vWP=p; vR=aR;
        vA=uSpray*(1.-t)*smoothstep(0.,.08,t)*(sd>.5?.20:.10); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(.05+t*.62)/max(.5,-mv.z); }`,
      `void main(){ vec2 c=gl_PointCoord-.5; float d=length(c)*2.; float n=texture2D(uNoise,gl_PointCoord*.35+vR.xy).b; float a=vA*smoothstep(1.,.1,d)*(.35+1.1*n); gl_FragColor=vec4(uTint,a); }`)));
    // drifting motes: pollen, sea spray, dust, embers
    this.motes = add(new THREE.Points(pts(Math.round(520 * tier.fx)), mk(`void main(){ vec3 p=vec3((aR.x-.5)*44.+sin(uTime*.7+aR.w*40.)*.6,aR.y*aR.y*9.+.2+sin(uTime+aR.x*30.)*.25,mod(aR.z*64.+uTravel,64.)-58.); vWP=p; vR=aR; vec4 mv=viewMatrix*bent(vec4(p,1.)); vA=uMote*(.25+.75*aR.w)*smoothstep(1.,4.,-mv.z)*(1.-uTunnel); gl_Position=projectionMatrix*mv; gl_PointSize=max(1.5,uPx*.028*(.5+aR.w)/max(1.,-mv.z)); }`,
      `void main(){ float d=length(gl_PointCoord-.5)*2.; float s=pow(max(dot(normalize(vWP-cameraPosition),uSunDir),0.),4.); gl_FragColor=vec4(uFogCol*.8+uSunCol*(.6+2.2*s),vA*smoothstep(1.,.2,d)*.55); }`, { blending: THREE.AdditiveBlending })));
    // sparks: ballistic ring buffer
    const N = this.N = 700, g = new THREE.BufferGeometry(); this.sp = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.sv = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-99), 4); this.si = new THREE.BufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('position', this.sp); g.setAttribute('aV', this.sv); g.setAttribute('aR', this.si); this.head = 0;
    this.sparks = add(new THREE.Points(g, mk(`attribute vec4 aV; void main(){ float a=uTime-aV.w,L=.45+aR.y*.9,t=a/L; vec3 p=position+aV.xyz*a+vec3(0.,-7.*a*a,uTravel-aR.x); if(p.y<.03){ p.y=.03+abs(sin(a*9.))*.12*(1.-t); } vWP=p; vR=aR; vA=(a<0.||t>1.)?0.:(1.-t); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=vA>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.); gl_PointSize=uPx*.013*aR.z*(1.-t*.6)/max(.4,-mv.z); }`,
      `void main(){ float d=length(gl_PointCoord-.5)*2.; vec3 c=mix(vec3(8.,1.4,.15),vec3(14.,7.,2.4),vA); if(vR.w>.5) c=vec3(9.,6.,1.2); gl_FragColor=vec4(c,vA*smoothstep(1.,.3,d)); }`, { blending: THREE.AdditiveBlending })));
  }
  burst(x, y, z, n, vx, vy, vz, spread, gold = 0) { const T = U.uTime.value; for (let k = 0; k < n; k++) { const i = this.head = (this.head + 1) % this.N, r = () => (Math.random() - .5) * 2 * spread; this.sp.setXYZ(i, x, y, z); this.sv.setXYZW(i, vx + r(), vy + Math.random() * spread, vz + r(), T); this.si.setXYZW(i, this.u.uTravel.value, Math.random(), .5 + Math.random(), gold); } this.sp.needsUpdate = this.sv.needsUpdate = this.si.needsUpdate = true; }
  update(b, w, v, travel, px) {
    const u = this.u, c = w.cur; u.uX.value = b.x; u.uV.value = v; u.uTravel.value = travel; u.uPx.value = px; const wet = c.wet; u.uSpray.value = Math.min(1, v / 45) * Math.max(wet * 1.1, .4 * (1 - wet)) * (1 - U.uTunnel.value * .6);
    u.uTint.value.copy(c.hor).multiplyScalar(wet > .3 ? .95 : 1).addScalar(wet > .3 ? .07 : 0).add(new THREE.Color().copy(c.sunCol).multiplyScalar(c.sunI * .04)); this.rain.visible = U.uRain.value > .02; u.uMote.value = c.rain > .5 ? .12 : .8; this.motes.visible = U.uTunnel.value < .95;
  }
}
