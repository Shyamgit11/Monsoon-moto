// Shared uniforms and the shader patch every world material goes through:
// road bending, analytic height fog with sun in-scattering, reflection flip.
import * as THREE from 'three';
export const U = {
  uBend: { value: new THREE.Vector2() }, uFlip: { value: 1 }, uTime: { value: 0 },
  uS: { value: 0 }, uS2: { value: 0 },            // distance, wrapped to texture periods
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
  uFogCol: { value: new THREE.Color() }, uFogDen: { value: 0.004 }, uFogFall: { value: 0.03 },
  uZenith: { value: new THREE.Color() }, uCloud: { value: 0.5 }, uStars: { value: 0 },
  uNoise: { value: null }, uWet: { value: 0 }, uRain: { value: 0 }, uLamp: { value: 0 }, uTunnel: { value: 0 },
};
export const DECL = /* glsl */`
uniform vec2 uBend; uniform float uFlip,uTime,uS,uS2,uFogDen,uFogFall,uCloud,uStars,uWet,uRain,uLamp,uTunnel;
uniform vec3 uSunDir,uSunCol,uFogCol,uZenith; uniform sampler2D uNoise;`;
export const FOG = /* glsl */`
vec3 airColor(vec3 d){ float s=max(dot(d,uSunDir),0.); return uFogCol+uSunCol*(pow(s,6.)*.35+pow(s,40.)*.5); }
vec3 applyFog(vec3 col, vec3 p){
  p.y*=uFlip; vec3 r=p-cameraPosition; float d=length(r); vec3 n=r/d;
  float k=n.y*uFogFall*d; float t=abs(k)>1e-3?(1.-exp(-k))/k:1.;
  float a=uFogDen*exp(-max(cameraPosition.y,0.)*uFogFall)*d*t;
  float f=1.-exp(-a); f=max(f,smoothstep(560.,860.,d)*.97);
  return mix(col,airColor(vec3(n.x,max(n.y,0.),n.z))*(1.-uTunnel*.55),clamp(f,0.,1.));
}`;
export const BEND = /* glsl */`
vec4 bent(vec4 w){ float b=max(0.,-w.z); w.xy+=uBend*b*b; return w; }`;
export function patch(mat, key, opt = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, opt.uniforms || {});
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = v.replace('#include <common>', `#include <common>\n${DECL}\n${BEND}\nvarying vec3 vWP;\n${opt.vHead || ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp4=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp4=instanceMatrix*wp4;
        #endif
        wp4=modelMatrix*wp4; vWP=wp4.xyz;
        vec4 mvPosition=viewMatrix*bent(wp4); gl_Position=projectionMatrix*mvPosition;`);
    f = f.replace('#include <common>', `#include <common>\n${DECL}\n${FOG}\nvarying vec3 vWP;\n${opt.fHead || ''}`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vWP);');
    for (const [a, b] of opt.v || []) v = v.replace(a, b);
    for (const [a, b] of opt.f || []) f = f.replace(a, b);
    sh.vertexShader = v; sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
// One material for props and traffic: per-vertex colour, metalness, roughness, glow and paint mask.
export function uberMaterial() {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), 'uber', {
    vHead: 'attribute vec4 aM; varying vec4 vM;',
    fHead: 'varying vec4 vM;',
    v: [['#include <color_vertex>', `vColor=color; vM=aM;
      #ifdef USE_INSTANCING_COLOR
        vColor*=mix(vec3(1.),instanceColor,aM.w);
      #endif`]],
    f: [['#include <roughnessmap_fragment>', 'float roughnessFactor=vM.y;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor=vM.x;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance=vColor.rgb*vM.z;']],
  });
}
