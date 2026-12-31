// Shared state: data loading, terrain height lookup, collision grid, seeded random.
import * as THREE from 'three';
import { GROUNDS, rim, toLocal } from './ball.mjs';
export const X0 = -1880,
  Z0 = -1580,
  X1 = 1400,
  Z1 = 1620,
  S = 10,
  WX = X1 - X0,
  WZ = Z1 - Z0;
export const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 560;
// The graphics chip, as the browser names it. Weak ones get the lighter campus that phones get. ?lite tries it on any computer
export const chip = (() => {
  if (mobile) return '';
  try {
    const g = document.createElement('canvas').getContext('webgl2'),
      e = g.getExtension('WEBGL_debug_renderer_info'),
      s = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return s;
  } catch {
    return '';
  }
})();
export const weak =
  /[?&]lite\b/.test(location.search) ||
  /swiftshader|llvmpipe|software|basic render|intel.*\bu?hd\b|intel.*graphics \d{3,4}\b|mali|adreno|powervr|geforce (gt |mx|9|8|7|6)|radeon (hd|r[2-5])\b/i.test(
    chip,
  ) ||
  (navigator.deviceMemory || 8) < 4;
export const lite = mobile || weak;
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }),
  T0 = { value: null };
export const U = {
  uNight: { value: 0 },
  uLamp: { value: null },
  uTime: { value: 0 },
  uSel: { value: -1 },
  uHov: { value: -1 },
  uSelP: { value: new THREE.Vector4(0, 0, 1, 0) },
  uWet: { value: 0 },
  uSun: V3(0, 1, 0),
  uSunC: { value: new THREE.Color() },
  uTop: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uCloud: { value: 0.4 },
  uBeam: { value: new THREE.Vector4(0, 0, 0, 1) },
  uBeamK: { value: 0 },
  uSunI: { value: 3 },
  uEye: V3(),
  uWho: V3(),
  uCut: { value: 0 },
  uNear: { value: 1.6 },
  uPeek: { value: new THREE.Vector4(0, 0, 1, 0) },
  uFog: { value: new THREE.Vector4(0.00011, 70, 20, 0) }, // haze: density, fall-off height, base level
  uLod: { value: new THREE.Vector4(55, 8, 170, 22) },
  uSky: { value: null },
  uMacro: { value: null },
  uSplat: { value: null },
  uShade: { value: null },
  uHgt: { value: null },
  uSurf: { value: null },
  uSurfN: { value: null },
  uSat: { value: null },
  uMask: { value: null },
};
export const D = {};
// ---- extra GLSL shared by every lit material
const C = THREE.ShaderChunk;
C.shadowmap_pars_fragment += `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
float sunTap(sampler2D m,vec3 c,float px,float rad){ // rotated disc of taps
  if(c.x<=0.||c.x>=1.||c.y<=0.||c.y>=1.||c.z>1.)return 1.;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
  
  #ifdef LEAF
  const int N=5;
  #else
  const int N=10;
  #endif
  for(int i=0;i<N;i++){float r=sqrt((float(i)+.5)/float(N)),t=a+float(i)*2.39996;s+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*r*rad/px)));}
  return s/float(N);}
#endif
`;
{
  const f = C.lights_fragment_begin,
    i = f.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'),
    j = f.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C.lights_fragment_begin =
    f.slice(0, i) +
    `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{ // one sun, two shadow maps: a crisp one around the viewer and one for the whole campus
  DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);float sunSh=1.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
  if(receiveShadow){vec3 s0=vDirectionalShadowCoord[0].xyz,s1=vDirectionalShadowCoord[1].xyz;s0.z+=directionalLightShadows[0].shadowBias;s1.z+=directionalLightShadows[1].shadowBias;
    vec2 e=abs(s0.xy*2.-1.);float k=smoothstep(.84,.97,max(e.x,e.y)),a=1.,b=1.;
    if(k<1.)a=sunTap(directionalShadowMap[0],s0,directionalLightShadows[0].shadowMapSize.x,directionalLightShadows[0].shadowRadius);
    if(k>0.)b=sunTap(directionalShadowMap[1],s1,directionalLightShadows[1].shadowMapSize.x,directionalLightShadows[1].shadowRadius);
    sunSh=mix(a,b,k);}
  #endif
  directLight.color*=sunSh;
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  #ifdef LEAF
  if((LEAF)>0.){ float nl=dot(geometryNormal,directLight.direction),wr=max(0.,(nl+.45)/1.45)-saturate(nl),tr=pow(saturate(dot(geometryViewDir,-directLight.direction)*.5+.5),4.);
    reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*diffuseColor.rgb*(wr*.8+vec3(1.15,1.15,.5)*tr*1.1)*(LEAF); }
  #endif
}
#endif
` +
    f.slice(j);
}
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogW=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
varying vec3 vFogW;uniform vec4 uFog;uniform vec3 uSun,uSunC,uHor,uTop;
vec4 haze(vec3 w){vec3 d=w-cameraPosition;float l=length(d);vec3 v=d/max(l,1e-3);float a=exp(-max(cameraPosition.y-uFog.z,0.)/uFog.y),k=d.y/uFog.y,t=abs(k)<1e-3?1.:(1.-exp(-k))/k;
  float f=1.-exp(-l*uFog.x*(.16+a*t));float s=max(dot(v,uSun),0.);
  return vec4(mix(uHor*.94+uTop*.06,uHor*.7+uSunC*.55,pow(s,6.)*.55),f);}
#endif`;
C.fog_fragment = '#ifdef USE_FOG\n{vec4 hz=haze(vFogW);gl_FragColor.rgb=mix(gl_FragColor.rgb,hz.rgb,hz.a);}\n#endif';
THREE.Material.prototype.onBeforeCompile = function (s) {
  Object.assign(s.uniforms, U);
};
export const GL = `float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
// opens a soft hole in whatever stands between the camera and the person it follows
void seeThrough(vec3 w){if(uCut>.01){vec3 a=uWho-uEye;float l=dot(a,a),t=dot(w-uEye,a)/l;if(t<.9){float r=length(w-(uEye+a*max(t,0.)));if(ign()>smoothstep(.55,1.5,r)+1.-uCut)discard;}}}
`;
const UD = 'uniform float uNight,uWet,uTime,uCut;uniform vec3 uEye,uWho;uniform sampler2D uLamp,uShade;\n';
const FILES = {
  'data/profs.json': 42928,
  'data/buildings.json': 196318,
  'data/terrain.json': 422500,
  'data/land.json': 40310,
  'data/places.json': 9221,
  'data/trees.json': 265413,
  'data/roads.json': 134192,
  'data/city.json': 421101,
  'data/far.json': 90428,
  'data/props.json': 14863,
  'data/bodies.json': 4260431,
  'data/light.json': 1201019,
  'tex/sat.jpg': 221092,
  'tex/far.jpg': 209835,
  'tex/mask.jpg': 152219,
  'tex/farwater.png': 13618,
  'tex/surf.webp': 611428,
  'tex/surfn.webp': 711742,
};
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
let H, NX, NZ;
export async function load(progress) {
  const total = Object.values(FILES).reduce((a, b) => a + b),
    got = {},
    say = () => progress(Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / total));
  const get = async (f, tries = 3) => {
    try {
      const r = await fetch(f);
      if (!r.ok) throw Error(`${f}: ${r.status}`);
      const rd = r.body.getReader(),
        parts = [];
      got[f] = 0;
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value);
        got[f] += value.length;
        say();
      }
      const b = new Blob(parts),
        k = f.replace(/^\w+\/|\.\w+$/g, '');
      if (/json$/.test(f)) D[k] = JSON.parse(await b.text());
      else D['i_' + k] = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    } catch (e) {
      if (tries <= 1) throw e;
      await new Promise((r) => setTimeout(r, 500));
      return get(f, tries - 1);
    }
  };
  // the signs on the buildings are painted with the web fonts, so wait for those too, but not for long
  const fonts = Promise.race([
    (async () => {
      // empty answers mean that the list of fonts itself has not arrived yet
      const all = () => Promise.all(['600 20px Mukta', '700 20px Mukta', '700 20px "Baloo 2"'].map((k) => document.fonts.load(k, 'Aआ')));
      while (!(await all()).every((r) => r.length)) await new Promise((r) => setTimeout(r, 60));
    })().catch(() => {}),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
  await Promise.all([fonts, ...Object.keys(FILES).map((k) => get(k))]);
  const t = D.terrain,
    i = new Int16Array(un64(t.h).buffer);
  NX = t.nx;
  NZ = t.nz;
  H = Float32Array.from(i, (v) => v / 50);
  D.H = H;
  D.NX = NX;
  D.NZ = NZ;
  D.cls = un64(t.cls);
  D.tree = new Int16Array(un64(D.trees.d).buffer);
  // the satellite takes the bare pitch of the western ground for a shed
  const B = un64(D.city.d),
    box = new DataView(B.buffer, B.byteOffset),
    onPitch = (o) => GROUNDS.some((g) => rim(g, ...toLocal(g, box.getInt16(o, true) / 5, box.getInt16(o + 2, true) / 5)) < 1);
  let shed;
  D.cityB = B.filter((_, i) => !(i & 7 ? shed : (shed = onPitch(i))));
  D.far.H = Float32Array.from(new Int16Array(un64(D.far.h).buffer), (v) => v / 20);
  // where a lake runs off the detailed area, sink the bank at the border so both waters meet
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      if (i && j && i < NX - 1 && j < NZ - 1) continue;
      const w = lakeAt(X0 + i * S + (i ? (i < NX - 1 ? 0 : -3) : 3), Z0 + j * S + (j ? (j < NZ - 1 ? 0 : -3) : 3));
      if (w) H[j * NX + i] = Math.min(H[j * NX + i], w.y - 1.5);
    }
  D.far.z.forEach((z, j) =>
    D.far.x.forEach((x, i) => {
      if (x < X0 - 1 || x > X1 + 1 || z < Z0 - 1 || z > Z1 + 1) return;
      const e = x < X0 + 1 || x > X1 - 1 || z < Z0 + 1 || z > Z1 - 1,
        w = e && lakeAt(x + (x < X0 + 1 ? 3 : x > X1 - 1 ? -3 : 0), z + (z < Z0 + 1 ? 3 : z > Z1 - 1 ? -3 : 0));
      if (w) D.far.H[j * D.far.x.length + i] = w.y;
    }),
  );
  D.buildings.forEach((b, i) => {
    b.i = i;
    grid(b);
  });
  const hg = new THREE.DataTexture(H, NX, NZ, THREE.RedFormat, THREE.FloatType);
  hg.needsUpdate = true;
  U.uHgt.value = hg;
  const img = (b, srgb) => {
    const t = new THREE.Texture(b);
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  U.uSat.value = img(D.i_sat, true);
  U.uMask.value = img(D.i_mask);
  D.farTex = img(D.i_far, true);
  D.farWater = img(D.i_farwater);
  const strip = (b, srgb) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = b.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(b, 0, 0);
    const n = b.height / 512,
      a = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, 512, b.height).data.buffer), 512, 512, n);
    a.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    a.wrapS = a.wrapT = THREE.RepeatWrapping;
    a.magFilter = THREE.LinearFilter;
    a.minFilter = THREE.LinearMipmapLinearFilter;
    a.generateMipmaps = true;
    a.anisotropy = 8;
    a.needsUpdate = true;
    return a;
  };
  U.uSurf.value = strip(D.i_surf, true);
  U.uSurfN.value = strip(D.i_surfn, false);
}
export function farGround(x, z) {
  // height outside the detailed area
  if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) return ground(x, z);
  const F = D.far,
    f = (a, v) => {
      let i = 0,
        j = a.length - 2;
      while (i < j) {
        const m = (i + j + 1) >> 1;
        a[m] <= v ? (i = m) : (j = m - 1);
      }
      return i;
    },
    i = f(F.x, x),
    j = f(F.z, z),
    u = Math.max(0, Math.min(1, (x - F.x[i]) / (F.x[i + 1] - F.x[i]))),
    v = Math.max(0, Math.min(1, (z - F.z[j]) / (F.z[j + 1] - F.z[j]))),
    n = F.x.length,
    k = j * n + i,
    h = F.H;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
}
export const pixels = (b, w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(b, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
};
// Height of the terrain mesh at (x,z): same triangle split as the mesh, so roads sit flush.
export function ground(x, z) {
  let u = (x - X0) / S,
    v = (z - Z0) / S;
  u = Math.max(0, Math.min(NX - 1.001, u));
  v = Math.max(0, Math.min(NZ - 1.001, v));
  const i = u | 0,
    j = v | 0,
    f = u - i,
    g = v - j,
    k = j * NX + i,
    a = H[k],
    b = H[k + 1],
    c = H[k + NX],
    d = H[k + NX + 1];
  return f + g <= 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}
const G = new Map(),
  CS = 24,
  key = (i, j) => i * 4096 + j;
function grid(b) {
  if (b.c === 'roof' || b.roof) return;
  const r = b.r[0];
  let a = 1e9,
    c = -1e9,
    d = 1e9,
    e = -1e9;
  for (let i = 0; i < r.length; i += 2) {
    a = Math.min(a, r[i]);
    c = Math.max(c, r[i]);
    d = Math.min(d, r[i + 1]);
    e = Math.max(e, r[i + 1]);
  }
  b.bb = [a, d, c, e];
  for (let i = Math.floor((a - X0) / CS); i <= Math.floor((c - X0) / CS); i++)
    for (let j = Math.floor((d - Z0) / CS); j <= Math.floor((e - Z0) / CS); j++) {
      const k = key(i, j);
      (G.get(k) || G.set(k, []).get(k)).push(b);
    }
}
export function inRing(r, x, z) {
  let o = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const zi = r[i + 1],
      zj = r[j + 1];
    if (zi > z !== zj > z && x < ((r[j] - r[i]) * (z - zi)) / (zj - zi) + r[i]) o = !o;
  }
  return o;
}
export function buildingAt(x, z) {
  for (const b of G.get(key(Math.floor((x - X0) / CS), Math.floor((z - Z0) / CS))) || []) {
    let o = false;
    for (const r of b.r) if (inRing(r, x, z)) o = !o;
    if (o) return b;
  }
  return null;
}
export function lakeAt(x, z) {
  for (const w of D.land.water) {
    const b = w.bb || (w.bb = span(w.r[0]));
    if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) continue;
    let o = false;
    for (const r of w.r) if (inRing(r, x, z)) o = !o;
    if (o) return w;
  }
  return null;
}
const span = (r) => {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  for (let i = 0; i < r.length; i += 2) {
    a = Math.min(a, r[i]);
    c = Math.max(c, r[i]);
    b = Math.min(b, r[i + 1]);
    d = Math.max(d, r[i + 1]);
  }
  return [a, b, c, d];
};
export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
// Patches a lit material: world position, street-lamp light pools, canopy shade on the ambient light, see-through hole.
let nLit = 0;
export function lampLit(m, extra, o = {}) {
  const id = 'lit' + nLit++;
  m.customProgramCacheKey = () => id; // each variant needs its own compiled program
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader =
      'varying vec3 vWp;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
    { vec4 wp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;
    #endif
      vWp=(modelMatrix*wp).xyz; }`,
      );
    s.fragmentShader =
      'varying vec3 vWp;' +
      UD +
      GL +
      `vec2 wuv(vec2 p){return vec2((p.x-(${X0}.))/${WX}.,(p.y-(${Z0}.))/${WZ}.);}
    uniform vec4 uBeam;uniform float uBeamK;
    vec3 lamp(){vec3 l=texture2D(uLamp,wuv(vWp.xz)).rgb;if(uBeamK>0.){vec2 d=vWp.xz-uBeam.xy;float f=dot(d,uBeam.zw),s=abs(dot(d,vec2(uBeam.w,-uBeam.z)));if(f>0.)l+=vec3(1.,.92,.76)*uBeamK*smoothstep(.0,3.,f)*exp(-f*.055)*smoothstep(.58,.10,s/(f+1.6));}return l;}\n` +
      s.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
    ${o.solid ? '' : 'seeThrough(vWp);'}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*lamp()*uNight*2.6;`,
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
    ${o.noShade ? '' : '{float sh=1.-.45*texture2D(uShade,wuv(vWp.xz)).r' + (o.shadeK || '') + ';reflectedLight.indirectDiffuse*=sh;reflectedLight.indirectSpecular*=sh*sh;}'}`,
        );
    extra && extra(s);
  };
  return m;
}
export class Geo {
  // growable vertex buffers
  constructor(...extra) {
    this.p = [];
    this.n = [];
    this.c = [];
    this.ix = [];
    this.x = Object.fromEntries(extra.map(([k, s]) => [k, { s, a: [] }]));
  }
  get count() {
    return this.p.length / 3;
  }
  v(x, y, z, nx, ny, nz, c, ex) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(c.r, c.g, c.b);
    if (ex) for (const k in ex) this.x[k].a.push(...ex[k]);
    return this.count - 1;
  }
  quad(a, b, c, d) {
    this.ix.push(a, b, c, a, c, d);
  }
  box(x, y, z, w, h, d, c, ry = 0) {
    // centre-bottom origin
    const co = Math.cos(ry),
      si = Math.sin(ry),
      F = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ];
    for (const [a, b, e] of F) {
      const u = a ? [0, 0, 1] : b ? [1, 0, 0] : [1, 0, 0],
        v = a ? [0, 1, 0] : b ? [0, 0, 1] : [0, 1, 0],
        q = [];
      for (const [s, t] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const lx = ((a + u[0] * s + v[0] * t) * w) / 2,
          ly = ((b + u[1] * s + v[1] * t) * h) / 2 + h / 2,
          lz = ((e + u[2] * s + v[2] * t) * d) / 2;
        q.push(this.v(x + lx * co + lz * si, y + ly, z - lx * si + lz * co, a * co + e * si, b, -a * si + e * co, c));
      }
      const f = a > 0 || b > 0 || e < 0;
      f ? this.ix.push(q[0], q[2], q[1], q[0], q[3], q[2]) : this.quad(...q);
    }
    return this;
  }
  face(P, n, c, ex) {
    const k = P.map((q) => this.v(...q, ...n, c, ex)),
      [A, B, E] = P,
      ux = B[0] - A[0],
      uy = B[1] - A[1],
      uz = B[2] - A[2],
      vx = E[0] - A[0],
      vy = E[1] - A[1],
      vz = E[2] - A[2];
    (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0
      ? this.ix.push(k[0], k[1], k[2], k[0], k[2], k[3])
      : this.ix.push(k[0], k[2], k[1], k[0], k[3], k[2]);
  }
  ledge(x1, z1, x2, z2, nx, nz, d0, d, y0, y1, c, ends) {
    // slab standing proud of a wall, from depth d0 to d
    const a = [x1 + nx * d0, z1 + nz * d0],
      b = [x2 + nx * d0, z2 + nz * d0],
      e = [x2 + nx * d, z2 + nz * d],
      f = [x1 + nx * d, z1 + nz * d];
    this.face(
      [
        [a[0], y1, a[1]],
        [b[0], y1, b[1]],
        [e[0], y1, e[1]],
        [f[0], y1, f[1]],
      ],
      [0, 1, 0],
      c,
    );
    this.face(
      [
        [a[0], y0, a[1]],
        [b[0], y0, b[1]],
        [e[0], y0, e[1]],
        [f[0], y0, f[1]],
      ],
      [0, -1, 0],
      c,
    );
    this.face(
      [
        [f[0], y0, f[1]],
        [e[0], y0, e[1]],
        [e[0], y1, e[1]],
        [f[0], y1, f[1]],
      ],
      [nx, 0, nz],
      c,
    );
    if (ends) {
      const l = Math.hypot(x2 - x1, z2 - z1) || 1,
        tx = (x2 - x1) / l,
        tz = (z2 - z1) / l;
      this.face(
        [
          [b[0], y0, b[1]],
          [e[0], y0, e[1]],
          [e[0], y1, e[1]],
          [b[0], y1, b[1]],
        ],
        [tx, 0, tz],
        c,
      );
      this.face(
        [
          [a[0], y0, a[1]],
          [f[0], y0, f[1]],
          [f[0], y1, f[1]],
          [a[0], y1, a[1]],
        ],
        [-tx, 0, -tz],
        c,
      );
    }
  }
  build() {
    const g = new THREE.BufferGeometry(),
      f = (a, s) => new THREE.Float32BufferAttribute(a, s);
    g.setAttribute('position', f(this.p, 3));
    g.setAttribute('normal', f(this.n, 3));
    g.setAttribute('color', f(this.c, 3));
    for (const k in this.x) g.setAttribute(k, f(this.x[k].a, this.x[k].s));
    g.setIndex(this.ix);
    return g;
  }
}
export const col = (h) => new THREE.Color(h);
