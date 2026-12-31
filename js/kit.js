// The building kit. A place is drawn in its own frame: u runs along the building, v across it, y up from its ground level,
// all in metres. Every part looks solid, blocks feet and camera at its own height, and catches daylight through real openings.
import * as THREE from 'three';
import { D, U, lampLit, col, rng, inRing, mobile } from './core.js';
import { SURF } from './world.js';
import { PAVED, addFloor, addBlock, addBody, daylight, PLACES, SPOTS, ARRIVE } from './inside.js';
import { facade } from './buildings.js';
const { sin, cos, min, max, abs, hypot, round, ceil, floor, PI, atan2 } = Math,
  RAD = PI / 180;
export const KIND = {
  paint: 0,
  tile: 1,
  stone: 2,
  concrete: 3,
  wood: 4,
  metal: 5,
  brick: 6,
  books: 7,
  mosaic: 8,
  lamp: 9,
  cloth: 10,
  jaali: 11,
  bars: 12,
  paver: 13,
  rock: 14,
  leaf: 15,
  water: 16,
  sheet: 17,
  board: 18,
  mesh: 19,
  glazed: 20,
};
export const DIR = { S: 0, E: 90, N: 180, W: 270 };
const rad = (d) => (typeof d === 'string' ? DIR[d] : d) * RAD;
const cache = new Map(),
  C_ = (c) => (c?.isColor ? c : cache.get(c) || cache.set(c, col(c)).get(c));
class Buf {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.t = [];
    this.i = [];
  }
  get count() {
    return this.p.length / 3;
  }
  geo(day, lamps) {
    const g = new THREE.BufferGeometry(),
      N = this.count,
      l = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = this.p[i * 3] + this.n[i * 3] * 0.42,
        y = this.p[i * 3 + 1] + this.n[i * 3 + 1] * 0.42,
        z = this.p[i * 3 + 2] + this.n[i * 3 + 2] * 0.42;
      l[i * 2] = day(x, y, z);
      let s = 0;
      for (const q of lamps) {
        const dy = q[1] - y;
        if (dy < -0.5 || dy > 5) continue;
        const dx = q[0] - x,
          dz = q[2] - z,
          d2 = dx * dx + dy * dy * 0.64 + dz * dz;
        if (d2 >= q[3] * q[3]) continue;
        const d = Math.sqrt(d2);
        s += (1 - d / q[3]) ** 2 * q[4];
      }
      l[i * 2 + 1] = min(1.2, s);
    }
    const f = (a, s) => new THREE.Float32BufferAttribute(a, s);
    g.setAttribute('position', f(this.p, 3));
    g.setAttribute('normal', f(this.n, 3));
    g.setAttribute('color', f(this.c, 3));
    g.setAttribute('aT', f(this.t, 3));
    g.setAttribute('aL', new THREE.BufferAttribute(l, 2));
    g.setIndex(this.i);
    return g;
  }
}
// ---- one material for everything the kit draws; the kind of surface is a number on each corner
let M = null,
  DM = null;
const CUT = `bool cut(vec3 t){float k=floor(t.z+.5);if(k==11.){vec2 p=t.xy/vec2(.30,.30),f=fract(p)-.5;return max(abs(f.x),abs(f.y))<.33;}if(k==12.){return fract(t.x/.125)>.17&&!(t.y<.045||fract(t.y/1.)>.95);}if(k==19.){vec2 f=fract(t.xy/.09);return f.x>.14&&f.y>.14;}return false;}`;
function material() {
  if (M) return M;
  M = lampLit(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    (s) => {
      s.vertexShader =
        'attribute vec3 aT;attribute vec2 aL;varying vec3 vT;varying vec2 vL;varying vec3 vNk;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;vL=aL;vNk=normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          'void main() {',
          'varying vec3 vT;varying vec2 vL;varying vec3 vNk;float kR;vec3 kE;\n' +
            SURF +
            CUT +
            `
void main() {if(cut(vT))discard;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  {float k=floor(vT.z+.5);vec2 q=vT.xy;float dc=length(vWp-cameraPosition),nr=1.-smoothstep(18.,75.,dc),up=abs(vNk.y);vec3 c=diffuseColor.rgb;kR=.9;kE=vec3(0.);
  float n1=vn(q*.7+vWp.y),n2=vn(q*3.1);
  if(k<.5){if(vNk.y<-.5)c*=.95+.06*n1;else c*=mix(vec3(1.),det(7.,q*.33),nr*.24)*(.95+.07*n1);if(up<.5){c*=mix(.88,1.,smoothstep(0.,.5,q.y+.25*n2));}}
  else if(k<1.5){vec2 g=q/.6,f=fract(g),w=fwidth(g)*1.2+.006;float j=1.-(smoothstep(0.,w.x,f.x)*smoothstep(0.,w.x,1.-f.x)*smoothstep(0.,w.y,f.y)*smoothstep(0.,w.y,1.-f.y));c*=.95+.10*h21(floor(g));c=mix(c,c*.62,j*.6*nr);c*=.95+.08*n1;kR=.24;}
  else if(k<2.5){vec2 g=q/vec2(.9,.6);g.x+=.5*floor(mod(floor(g.y),2.));vec2 f=fract(g),w=fwidth(g)*1.2+.01;float j=1.-(smoothstep(0.,w.x,f.x)*smoothstep(0.,w.x,1.-f.x)*smoothstep(0.,w.y,f.y)*smoothstep(0.,w.y,1.-f.y));float r=h21(floor(g));c*=(.80+.32*r)*mix(vec3(1.),det(7.,q*.6+r*3.),nr*.6);c=mix(c,c*vec3(1.05,.95,.82),step(.7,r)*.6);c=mix(c,c*.55,j*.75*nr);kR=.62;}
  else if(k<3.5){c*=mix(vec3(1.),det(7.,q*.21),.75*nr+.25)*(.82+.28*n1);c*=1.-.25*smoothstep(.55,.85,vn(vec2(q.x*1.3,q.y*.12)))*step(up,.5);kR=.95;}
  else if(k<4.5){float g=vn(vec2(q.x*1.6,q.y*26.))*.6+vn(vec2(q.x*5.,q.y*70.))*.4;c*=mix(1.,.72+.5*g,nr);c*=.92+.14*h21(vec2(floor(q.y/.14),3.));kR=.5;}
  else if(k<5.5){c*=.95+.08*n1;kR=.38;}
  else if(k<6.5){vec2 g=q/vec2(.23,.076);g.x+=.5*floor(mod(floor(g.y),2.));vec2 f=fract(g),w=fwidth(g)+.02;float j=1.-(smoothstep(.0,w.x+.03,f.x)*smoothstep(0.,w.y+.09,f.y));c*=.72+.5*h21(floor(g));c=mix(c,vec3(.42,.38,.33),j*nr*.8);c*=.8+.3*n1;}
  else if(k<7.5){float sh=floor(q.y/.36),y=fract(q.y/.36);float a=q.x/.035+h21(vec2(sh,7.))*9.,b=floor(a),r=h21(vec2(b,sh+floor(q.x/3.)*13.)),hh=.66+.24*r;vec3 bk=r<.18?vec3(.34,.05,.04):r<.36?vec3(.04,.09,.24):r<.50?vec3(.05,.17,.10):r<.64?vec3(.42,.34,.20):r<.80?vec3(.50,.47,.40):r<.90?vec3(.10,.09,.09):vec3(.46,.20,.05);bk*=.65+.5*h21(vec2(b*1.7,sh));bk=mix(bk,vec3(.55,.48,.30),step(.42,y)*step(y,.47)*step(.5,r));bk*=smoothstep(0.,.16,fract(a))*.5+.5;c=y<.07?c:y>hh+.07||h21(vec2(floor(a/11.),sh*3.+1.))<.10?vec3(.02,.018,.016):bk;kR=.7;}
  else if(k<8.5){float r=h21(floor(q*70.)),r2=h21(floor(q*31.)+5.);c*=mix(1.,.86+.24*r,nr);c=mix(c,c*vec3(.60,.56,.52),step(.88,r2)*nr*.5);vec2 g=q/1.2,f=fract(g);c*=1.-.35*nr*(1.-smoothstep(0.,.01,min(min(f.x,1.-f.x),min(f.y,1.-f.y))));kR=.33;}
  else if(k<9.5){kE=c*(.55+uNight*1.5);c*=.5;kR=.4;}
  else if(k<10.5){c*=.86+.22*h21(floor(q*180.))+.0;c*=.88+.2*n1;kR=.97;}
  else if(k<13.5&&k>12.5){c*=mix(vec3(1.),det(4.,q*.42),nr*.9)*(.85+.25*n1);kR=.93;}
  else if(k<14.5&&k>13.5){vec2 g=q/vec2(.55,.30);g.x+=h21(vec2(floor(g.y),1.));vec2 f=fract(g);float r=h21(floor(g));c*=(.62+.62*r)*mix(vec3(1.),det(4.,q*.8),nr);c*=1.-.5*nr*(1.-smoothstep(.0,.08,min(f.x,1.-f.x))*smoothstep(0.,.12,min(f.y,1.-f.y)));}
  else if(k<15.5&&k>14.5){float a=vn(q*13.),b=vn(q*5.+9.),e=vn(q*31.);c*=(.35+.75*a)*(.65+.6*b)*(.7+.6*e);kR=.8;}
  else if(k<16.5&&k>15.5){c*=.85+.2*vn(q*2.+uTime*.35);kR=.06;}
  else if(k<17.5&&k>16.5){c*=.74+.32*(.5+.5*sin(q.x*42.));kR=.45;}
  else if(k>19.5&&k<20.5){vec2 g=q/vec2(.2,.1),w=fwidth(g);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g),e=w*.7+vec2(.025,.05);float m=smoothstep(.35,1.1,max(w.x,w.y)),j=1.-smoothstep(0.,e.x,min(f.x,1.-f.x))*smoothstep(0.,e.y,min(f.y,1.-f.y));c*=.88+.24*mix(h21(floor(g)),.5,m);c*=1.-.45*mix(j,.24,m);c*=.95+.08*n1;kR=.26;}
  else if(k>10.5&&k<11.5)c*=.9+.12*n1;
  diffuseColor.rgb=c;}`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=kR;')
        .replace(
          '#include <aomap_fragment>',
          `{float v_=clamp(vL.x,0.,1.),a=pow(v_,.62);reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.93,.82)*(.16*v_*(1.-v_)*(1.-uNight));if(vNk.y<-.5){float l=dot(reflectedLight.indirectDiffuse,vec3(.33));reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,l*vec3(1.02,1.,.96),.6)*(1.55+.5*uNight);}reflectedLight.indirectDiffuse*=mix(.085,1.,a);reflectedLight.indirectSpecular*=a*a*mix(.35,1.,a);}`,
        )
        .replace(
          'lamp()*uNight*2.6;',
          'lamp()*uNight*2.2*vL.x+diffuseColor.rgb*vec3(1.,.93,.80)*(vL.y*mix(.17,.62,uNight)+(1.-vL.x)*.028)+kE;',
        );
    },
    { noShade: 1 },
  );
  DM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  DM.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec3 aT;varying vec3 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;');
    s.fragmentShader = 'varying vec3 vT;\n' + CUT + '\n' + s.fragmentShader.replace('void main() {', 'void main() {if(cut(vT))discard;');
  };
  DM.customProgramCacheKey = () => 'kitDepth';
  return M;
}
let GM = null;
const glassMat = () =>
  GM ||
  (GM = lampLit(
    new THREE.MeshStandardMaterial({
      color: '#6f8a8c',
      roughness: 0.05,
      metalness: 0.2,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    null,
    { noShade: 1 },
  ));
// ---- lettering: one shared sheet, a line per sign. Phones get it a third smaller
const SW = mobile ? 2048 : 4096,
  SH = mobile ? 4096 : 3072,
  SK = mobile ? 0.7 : 1;
const SG = { c: null, g: null, n: 0, y: 0, rows: [], lost: 0, t: null, m: null, seen: new Map() };
function letters(text, bg, fg, ratio, big = 1) {
  if (!SG.c) {
    SG.c = document.createElement('canvas');
    SG.c.width = SW;
    SG.c.height = SH;
    SG.g = SG.c.getContext('2d');
    SG.t = new THREE.CanvasTexture(SG.c);
    SG.t.colorSpace = THREE.SRGBColorSpace;
    SG.t.anisotropy = 8;
    SG.m = lampLit(
      new THREE.MeshStandardMaterial({ map: SG.t, roughness: 0.6, side: THREE.FrontSide }),
      (s) => {
        s.fragmentShader = s.fragmentShader.replace('lamp()*uNight*2.6', '(lamp()*2.+.16)*uNight+diffuseColor.rgb*.10');
      },
      { noShade: 1 },
    );
  }
  const id = text + bg + fg + ratio.toFixed(2);
  if (SG.seen.has(id)) return SG.seen.get(id);
  const H = Math.round((big > 0.34 ? 128 : 64) * SK),
    w = min(1016 * SK, ratio * (H - 8)),
    h = min(H - 8, w / ratio);
  let row = SG.rows.find((r) => r.H === H && r.x + w + 8 <= SW);
  if (!row) {
    if (SG.y + H > SH) {
      SG.lost++;
      return null;
    }
    SG.rows.push((row = { H, x: 0, y: SG.y }));
    SG.y += H;
  }
  const x0 = row.x,
    y0 = row.y;
  row.x += Math.ceil(w) + 8;
  SG.n++;
  const g = SG.g,
    L = text.split('\n');
  g.fillStyle = bg;
  g.fillRect(x0, y0, w + 6, h + 6);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let z = (h / L.length) * 0.74;
  const f = () => (g.font = `600 ${z}px Mukta,"Noto Sans Devanagari",sans-serif`);
  f();
  for (const l of L)
    while (g.measureText(l).width > w * 0.92 && z > 8) {
      z *= 0.94;
      f();
    }
  L.forEach((l, i) => g.fillText(l, x0 + w / 2, y0 + (h * (i + 0.54)) / L.length));
  SG.t.needsUpdate = true;
  const r = [x0 / SW, 1 - (y0 + h) / SH, (x0 + w) / SW, 1 - y0 / SH];
  SG.seen.set(id, r);
  return r;
}
export const lettering = SG;
// ---- the kit itself. o: {id, name, b: building number, x, z, yaw (degrees), y: ground level}
export const UNSURE = [];
export class Place {
  constructor(scene, o) {
    Object.assign(this, { scene, b: -1, yaw: 0, ...o });
    this.a = this.yaw * RAD;
    this.s = sin(this.a);
    this.c = cos(this.a);
    this.S = new Buf();
    this.N = new Buf();
    this.G = [];
    this.F = facade.geo();
    this.signs = [];
    this.lamps = [];
    this.R = rng((o.b + 3) * 131 + 7);
    this.near = false;
    this.o = [0, 0, 0];
  }
  // draw what follows shifted and turned inside the frame; call off() to go back
  on(u, v, y = 0, dir = 0) {
    const a = rad(dir);
    this.o = [u, v, y];
    this.oa = a;
    this.os = sin(a);
    this.oc = cos(a);
    this.turned = true;
    return this;
  }
  off() {
    this.turned = false;
    this.oa = 0;
    return this;
  }
  // frame -> world. dir 0 faces +v
  uv(u, v) {
    if (this.turned) {
      const a = u * this.oc + v * this.os + this.o[0];
      v = -u * this.os + v * this.oc + this.o[1];
      u = a;
    }
    return [this.x + u * this.c + v * this.s, this.z - u * this.s + v * this.c];
  }
  h(y) {
    return this.y + y + (this.turned ? this.o[2] : 0);
  }
  ang(d = 0) {
    return this.a + (this.turned ? this.oa : 0) + rad(d);
  }
  ring(r) {
    const o = [];
    for (const [u, v] of r) o.push(...this.uv(u, v));
    return o;
  }
  local(x, z) {
    const a = x - this.x,
      b = z - this.z;
    return [a * this.c - b * this.s, a * this.s + b * this.c];
  } // world -> frame
  detail(f) {
    const n = this.near;
    this.near = true;
    f(this);
    this.near = n;
    return this;
  } // small things, drawn only when you are close
  // what can be put away for a while, like a net where cricket is played: a mesh of its own, this.away
  loose(f) {
    const n = this.N;
    this.N = this.W ||= new Buf();
    this.detail(f);
    this.N = n;
    return this;
  }
  // ---- raw faces. P: 4 corners [u,y,v], n: normal [u,y,v], t: 4 pairs of surface coordinates in metres
  quad(P, n, c, k, t) {
    const B = this.near ? this.N : this.S,
      q = this.near ? 1e9 : 3.4,
      l1 = hypot(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]),
      l2 = hypot(P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]),
      a = min(40, max(1, round(l1 / q))),
      b = min(40, max(1, round(l2 / q))),
      k0 = B.count,
      A = this.ang(),
      s = sin(A),
      e = cos(A),
      nx = n[0] * e + n[2] * s,
      nz = -n[0] * s + n[2] * e;
    c = C_(c);
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const f = i / a,
          g = j / b,
          m = (w) => (P[0][w] * (1 - f) + P[1][w] * f) * (1 - g) + (P[3][w] * (1 - f) + P[2][w] * f) * g,
          [x, z] = this.uv(m(0), m(2));
        B.p.push(x, this.h(m(1)), z);
        B.n.push(nx, n[1], nz);
        B.c.push(c.r, c.g, c.b);
        B.t.push(
          (t[0][0] * (1 - f) + t[1][0] * f) * (1 - g) + (t[3][0] * (1 - f) + t[2][0] * f) * g,
          (t[0][1] * (1 - f) + t[1][1] * f) * (1 - g) + (t[3][1] * (1 - f) + t[2][1] * f) * g,
          k,
        );
      }
    const X = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]],
      Y = [P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]],
      f = (X[1] * Y[2] - X[2] * Y[1]) * n[0] + (X[2] * Y[0] - X[0] * Y[2]) * n[1] + (X[0] * Y[1] - X[1] * Y[0]) * n[2] > 0;
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) {
        const p = k0 + j * (a + 1) + i,
          r = p + 1,
          w = p + a + 1,
          z = w + 1;
        f ? B.i.push(p, r, z, p, z, w) : B.i.push(p, z, r, p, w, z);
      }
    return this;
  }
  // a box: middle (u,v), bottom y, w along u, h up, d along v, turned by rot degrees. o: {k kind, rot, solid, block, no: faces to leave out 'udnsew'}
  box(u, v, y, w, h, d, c, o = {}) {
    const k = typeof o.k === 'string' ? KIND[o.k] : o.k || 0,
      a = (o.rot || 0) * RAD,
      s = sin(a),
      e = cos(a),
      no = o.no || '',
      T = (p, q) => [u + p * e + q * s, v - p * s + q * e],
      hw = w / 2,
      hd = d / 2,
      y1 = y + h,
      F = (id, A, B, n, l, cc) => {
        if (no.includes(id)) return;
        const [a0, a1] = T(...A),
          [b0, b1] = T(...B),
          q0 = o.t0 || 0;
        this.quad(
          [
            [a0, y, a1],
            [b0, y, b1],
            [b0, y1, b1],
            [a0, y1, a1],
          ],
          [n[0] * e + n[1] * s, 0, -n[0] * s + n[1] * e],
          cc,
          k,
          [
            [q0, y],
            [q0 + l, y],
            [q0 + l, y1],
            [q0, y1],
          ],
        );
      };
    F('s', [-hw, hd], [hw, hd], [0, 1], w, o.cs || c);
    F('n', [-hw, -hd], [hw, -hd], [0, -1], w, o.cn || c);
    F('e', [hw, -hd], [hw, hd], [1, 0], d, o.ce || c);
    F('w', [-hw, -hd], [-hw, hd], [-1, 0], d, o.cw || c);
    const Q = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map((p) => T(...p)),
      kt = o.kt !== undefined ? (typeof o.kt === 'string' ? KIND[o.kt] : o.kt) : k,
      kb = o.kb !== undefined ? (typeof o.kb === 'string' ? KIND[o.kb] : o.kb) : 0;
    if (!no.includes('u'))
      this.quad(
        Q.map((p) => [p[0], y1, p[1]]),
        [0, 1, 0],
        o.ct || c,
        kt,
        Q,
      );
    if (!no.includes('d'))
      this.quad(
        Q.map((p) => [p[0], y, p[1]]),
        [0, -1, 0],
        o.cb || c,
        kb,
        Q,
      );
    const [x, z] = this.uv(u, v),
      A = this.ang(o.rot || 0);
    if (o.solid) addBody(x, z, w, d, A, this.h(y), this.h(y1), this.y);
    if (o.block) addBlock({ x, z, hw, hl: hd, s: sin(A), c: cos(A), y0: this.h(y), y1: this.h(y1) });
    return this;
  }
  // ---- floors. top is the height you stand on
  slab(u0, v0, u1, v1, top, o = {}) {
    const t = o.t ?? 0.26,
      u = (u0 + u1) / 2,
      v = (v0 + v1) / 2,
      w = abs(u1 - u0),
      d = abs(v1 - v0),
      [x, z] = this.uv(u, v),
      A = this.ang();
    this.box(u, v, top - t, w, t, d, o.edge || '#cfc8b8', {
      kt: o.k ?? 'tile',
      ct: o.c || '#c9c2b2',
      kb: o.kb ?? 0,
      cb: o.under || '#e6e2d8',
      no: o.no || '',
    });
    if (o.walk !== false) addFloor({ x, z, hw: w / 2 + 0.02, hl: d / 2 + 0.02, s: sin(A), c: cos(A), y: this.h(top), pit: o.pit });
    if (t > 0.05) addBlock({ x, z, hw: w / 2, hl: d / 2, s: sin(A), c: cos(A), y0: this.h(top - t), y1: this.h(top) });
    return this;
  }
  // the same for any outline: ring [[u,v],...], holes [ring,...]
  deck(ring, top, o = {}) {
    const t = o.t ?? 0.26,
      holes = o.holes || [],
      V2 = (r) => r.map((p) => new THREE.Vector2(p[0], p[1])),
      cw = THREE.ShapeUtils.isClockWise(V2(ring)),
      R = cw ? [...ring].reverse() : ring,
      Hs = holes.map((h) => (THREE.ShapeUtils.isClockWise(V2(h)) ? h : [...h].reverse())),
      all = R.concat(...Hs),
      T = THREE.ShapeUtils.triangulateShape(V2(R), Hs.map(V2)),
      B = this.near ? this.N : this.S;
    const kt = typeof (o.k ?? 'tile') === 'string' ? KIND[o.k ?? 'tile'] : o.k,
      tri = (a, b, c, y, ny, cc, k, n = 0) => {
        const l = [hypot(a[0] - b[0], a[1] - b[1]), hypot(b[0] - c[0], b[1] - c[1]), hypot(c[0] - a[0], c[1] - a[1])],
          m = max(...l);
        if (m > 4.6 && n < 7) {
          const i = l.indexOf(m),
            q = [a, b, c],
            p = q[i],
            r = q[(i + 1) % 3],
            s = q[(i + 2) % 3],
            h = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2];
          tri(p, h, s, y, ny, cc, k, n + 1);
          tri(h, r, s, y, ny, cc, k, n + 1);
          return;
        }
        const k0 = B.count;
        for (const p of [a, b, c]) {
          const [x, z] = this.uv(...p);
          B.p.push(x, this.h(y), z);
          B.n.push(0, ny, 0);
          B.c.push(cc.r, cc.g, cc.b);
          B.t.push(p[0], p[1], k);
        }
        const f = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
        f === ny > 0 ? B.i.push(k0, k0 + 1, k0 + 2) : B.i.push(k0, k0 + 2, k0 + 1);
      };
    for (const q of T) {
      const [a, b, c] = q.map((i) => all[i]);
      if (!(o.no || '').includes('u')) tri(a, b, c, top, 1, C_(o.c || '#c9c2b2'), kt);
      if (!(o.no || '').includes('d')) tri(a, b, c, top - t, -1, C_(o.under || '#e6e2d8'), o.kb ? KIND[o.kb] : 0);
    }
    if (t > 0.01)
      for (const r of [R, ...Hs])
        for (let i = 0; i < r.length; i++) {
          const a = r[i],
            b = r[(i + 1) % r.length],
            l = hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 0.02) continue;
          const n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l];
          this.quad(
            [
              [a[0], top - t, a[1]],
              [b[0], top - t, b[1]],
              [b[0], top, b[1]],
              [a[0], top, a[1]],
            ],
            n,
            o.edge || '#cfc8b8',
            0,
            [
              [0, 1],
              [l, 1],
              [l, 1 + t],
              [0, 1 + t],
            ],
          );
        }
    const e = { ring: this.ring(ring), holes: holes.length ? holes.map((h) => this.ring(h)) : null };
    if (o.walk !== false) addFloor({ ...e, y: this.h(top), pit: o.pit });
    if (t > 0.05) addBlock({ ...e, y0: this.h(top - t), y1: this.h(top) });
    return this;
  }
  // ---- walls from (u0,v0) to (u1,v1). c1: colour on your right when walking from the first point to the second, c2: on your left. holes: [{at: middle, metres from the start, w, y0: bottom above the wall's foot, h}]
  wall(u0, v0, u1, v1, o = {}) {
    const { y = 0, h = 3.2, t = 0.2, c = '#ebe6da', k = 0, holes = [] } = o,
      L = hypot(u1 - u0, v1 - v0);
    if (L < 0.02) return this;
    const a = atan2(u1 - u0, v1 - v0),
      du = (u1 - u0) / L,
      dv = (v1 - v0) / L,
      H = holes
        .map((q) => ({ a: max(0, q.at - q.w / 2), b: min(L, q.at + q.w / 2), y0: q.y0 || 0, y1: min(h, (q.y0 || 0) + q.h) }))
        .filter((q) => q.b > q.a + 0.01),
      X = [...new Set([0, L, ...H.flatMap((q) => [q.a, q.b])].map((x) => +x.toFixed(3)))].sort((p, q) => p - q);
    let run = null;
    const put = (p, q, y0, y1) => {
      if (q - p < 0.01 || y1 - y0 < 0.01) return;
      const m = (p + q) / 2;
      // the box runs along v in its own frame, so its w and e sides are the two faces of the wall
      this.box(u0 + du * m, v0 + dv * m, y + y0, t, y1 - y0, q - p, c, {
        k,
        rot: a / RAD,
        cw: o.c1 || c,
        ce: o.c2 || c,
        no: o.no || (y0 < 0.01 ? 'd' : ''),
        block: true,
        t0: p,
        solid: o.solid !== false,
      });
    };
    const flush = () => {
      if (run) put(...run);
      run = null;
    };
    for (let i = 0; i < X.length - 1; i++) {
      const p = X[i],
        q = X[i + 1],
        m = (p + q) / 2,
        on = H.filter((e) => e.a < m && e.b > m).sort((e, f) => e.y0 - f.y0);
      if (!on.length) {
        if (run && abs(run[1] - p) < 0.002) run[1] = q;
        else {
          flush();
          run = [p, q, 0, h];
        }
        continue;
      }
      flush();
      let y0 = 0;
      for (const e of on) {
        put(p, q, y0, e.y0);
        y0 = max(y0, e.y1);
      }
      put(p, q, y0, h);
    }
    flush();
    return this;
  }
  // a wall of windows: evenly spaced openings with frames and glass. o adds {bay, gap, sill, head, glass, bars, frame, doors: [{at,w,h}]}
  windows(u0, v0, u1, v1, o = {}) {
    const L = hypot(u1 - u0, v1 - v0),
      bay = o.bay || 3,
      n = max(1, round(L / bay)),
      b = L / n,
      w = o.w || b - (o.gap ?? 0.6),
      sill = o.sill ?? 0.9,
      top = o.head ?? 2.4,
      D_ = o.doors || [],
      holes = [];
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) * b;
      if (D_.some((d) => abs(d.at - at) < (d.w + w) / 2 + 0.05)) continue;
      holes.push({ at, w, y0: sill, h: top - sill });
    }
    this.wall(u0, v0, u1, v1, { ...o, holes: [...holes, ...D_.map((d) => ({ y0: 0, h: 2.2, ...d }))] });
    const du = (u1 - u0) / L,
      dv = (v1 - v0) / L,
      a = atan2(u1 - u0, v1 - v0) / RAD,
      y = o.y || 0,
      f = o.frame || '#4a4a46';
    this.detail(() => {
      for (const q of holes) {
        const u = u0 + du * q.at,
          v = v0 + dv * q.at,
          m = max(1, round(q.w / 1.1));
        for (let i = 0; i <= m; i++) {
          const s = (i / m - 0.5) * (q.w - 0.05);
          this.box(u + du * s, v + dv * s, y + sill, 0.05, q.h, 0.05, f, { k: 5, rot: a });
        }
        for (const e of [0, q.h - 0.05]) this.box(u, v, y + sill + e, 0.05, 0.05, q.w, f, { k: 5, rot: a });
        if (o.bars)
          this.quad(
            [
              [u - (du * q.w) / 2, y + sill, v - (dv * q.w) / 2],
              [u + (du * q.w) / 2, y + sill, v + (dv * q.w) / 2],
              [u + (du * q.w) / 2, y + top, v + (dv * q.w) / 2],
              [u - (du * q.w) / 2, y + top, v - (dv * q.w) / 2],
            ],
            [dv, 0, -du],
            f,
            12,
            [
              [0, 0.1],
              [q.w, 0.1],
              [q.w, 0.9],
              [0, 0.9],
            ],
          );
      }
    });
    if (o.glass !== false)
      for (const q of holes)
        this.pane(
          u0 + du * (q.at - q.w / 2),
          v0 + dv * (q.at - q.w / 2),
          u0 + du * (q.at + q.w / 2),
          v0 + dv * (q.at + q.w / 2),
          y + sill,
          q.h,
          { thru: true },
        );
    return this;
  }
  // see-through glass. It stops feet unless thru is set (windows already have a sill below them)
  pane(u0, v0, u1, v1, y, h, o = {}) {
    const A = this.uv(u0, v0),
      B = this.uv(u1, v1);
    this.G.push([A[0], this.h(y), A[1], B[0], this.h(y + h), B[1]]);
    if (!o.thru) {
      const l = hypot(B[0] - A[0], B[1] - A[1]);
      addBody((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0.06, l, atan2(B[0] - A[0], B[1] - A[1]), this.h(y), this.h(y + h), this.y);
    }
    return this;
  }
  col(u, v, y, h, o = {}) {
    const w = o.w || 0.4,
      d = o.d || w,
      c = o.c || '#e3ddd0',
      k = o.k || 0;
    if (o.round) {
      const n = 12,
        r = w / 2,
        kk = typeof k === 'string' ? KIND[k] : k;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * PI,
          b = ((i + 1) / n) * 2 * PI,
          m = (a + b) / 2;
        this.quad(
          [
            [u + cos(a) * r, y, v + sin(a) * r],
            [u + cos(b) * r, y, v + sin(b) * r],
            [u + cos(b) * r, y + h, v + sin(b) * r],
            [u + cos(a) * r, y + h, v + sin(a) * r],
          ],
          [cos(m), 0, sin(m)],
          c,
          kk,
          [
            [a * r, y],
            [b * r, y],
            [b * r, y + h],
            [a * r, y + h],
          ],
        );
      }
      const [x, z] = this.uv(u, v);
      addBody(x, z, w * 0.88, w * 0.88, this.ang(), this.h(y), this.h(y + h), this.y);
      addBlock({ x, z, hw: r * 0.8, hl: r * 0.8, s: 0, c: 1, y0: this.h(y), y1: this.h(y + h) });
    } else this.box(u, v, y, w, h, d, c, { k, solid: true, block: true, no: 'd', rot: o.rot });
    return this;
  }
  cols(list, y, h, o) {
    for (const [u, v] of list) this.col(u, v, y, h, o);
    return this;
  }
  // railing along points [[u,v],...]. style: bars, pipe, wall, glass
  rail(P, y, o = {}) {
    if (!this.near && o.style !== 'wall') return this.detail(() => this.rail(P, y, o));
    const h = o.h || 1.05,
      st = o.style || 'bars',
      c = o.c || '#5a5f60';
    for (let i = 0; i < P.length - 1; i++) {
      const [a0, a1] = P[i],
        [b0, b1] = P[i + 1],
        L = hypot(b0 - a0, b1 - a1);
      if (L < 0.05) continue;
      const a = atan2(b0 - a0, b1 - a1),
        r = a / RAD,
        u = (a0 + b0) / 2,
        v = (a1 + b1) / 2,
        du = (b0 - a0) / L,
        dv = (b1 - a1) / L;
      if (st === 'wall') {
        this.wall(a0, a1, b0, b1, { y, h, t: o.t || 0.14, c, k: o.k || 0, no: 'd' });
        continue;
      }
      const [x, z] = this.uv(u, v);
      addBody(x, z, 0.1, L, this.ang(r), this.h(y), this.h(y + h), this.y);
      this.box(u, v, y + h - 0.05, 0.06, 0.05, L, c, { k: 5, rot: r });
      const n = max(1, round(L / (o.post || 1.8)));
      for (let j = 0; j <= n; j++)
        this.box(a0 + ((b0 - a0) * j) / n, a1 + ((b1 - a1) * j) / n, y, 0.05, h - 0.02, 0.05, c, { k: 5, rot: r, no: 'du' });
      if (st === 'pipe') for (const e of o.pipes || [0.35, 0.68]) this.box(u, v, y + h * e, 0.04, 0.04, L, c, { k: 5, rot: r });
      else if (st === 'glass') this.pane(a0, a1, b0, b1, y + 0.08, h - 0.16, { thru: true });
      else this.sheer([a0, a1], [b0, b1], y + 0.06, h - 0.12, c, 12);
    }
    return this;
  }
  // one flat sheet seen from both sides: bars, mesh, jaali
  sheer(A, B, y, h, c, k, o = {}) {
    const L = hypot(B[0] - A[0], B[1] - A[1]),
      n = [(B[1] - A[1]) / L, 0, -(B[0] - A[0]) / L],
      K = typeof k === 'string' ? KIND[k] : k;
    for (const s of [1, -1])
      this.quad(
        [
          [A[0], y, A[1]],
          [B[0], y, B[1]],
          [B[0], y + h, B[1]],
          [A[0], y + h, A[1]],
        ],
        n.map((q) => q * s),
        c,
        K,
        [
          [0, 0.06],
          [L, 0.06],
          [L, 0.06 + h],
          [0, 0.06 + h],
        ],
      );
    if (o.solid) {
      const [x, z] = this.uv((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
      addBody(x, z, 0.08, L, this.ang(atan2(B[0] - A[0], B[1] - A[1]) / RAD), this.h(y), this.h(y + h), this.y);
    }
    return this;
  }
  // a flight of steps: (u,v) is the middle of its lowest edge, dir the way you climb, L its length on plan
  stair(u, v, dir, w, L, y0, y1, o = {}) {
    const a = rad(dir),
      n = max(1, round((y1 - y0) / (o.rise || 0.16))),
      run = L / n,
      rise = (y1 - y0) / n,
      s = sin(a),
      e = cos(a),
      r = a / RAD,
      c = o.c || '#b9b1a2',
      under = o.solid === false ? 0.22 : 1e3,
      m = [u + (s * L) / 2, v + (e * L) / 2];
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) * run,
        top = y0 + (i + 1) * rise,
        b = max(y0 - (o.foot || 0), top - rise - under);
      this.box(u + s * q, v + e * q, b, w, top - b, run + 0.01, c, { k: o.k ?? 'mosaic', rot: r, no: 'd' + (under < 1e3 ? '' : '') });
    }
    const [x, z] = this.uv(...m),
      A = this.ang(r);
    addFloor({ x, z, hw: w / 2, hl: L / 2, s: sin(A), c: cos(A), y: this.h(y0), k: y1 - y0, n, run, rise });
    const g = max(1, round(L / 1.1));
    for (let i = 0; i < g; i++) {
      const q = ((i + 0.5) * L) / g,
        lo = y0 + ((y1 - y0) * i) / g,
        [X, Z] = this.uv(u + s * q, v + e * q),
        b = o.solid === false ? lo - 0.3 : y0 - (o.foot || 0);
      if (lo - b < 0.05) continue;
      const E = { x: X, z: Z, hw: w / 2, hl: L / g / 2, s: sin(A), c: cos(A), y0: this.h(b), y1: this.h(lo) };
      addBlock(E);
      if (lo - y0 > 0.4) addBody(X, Z, w - 0.1, L / g, A, E.y0, E.y1, this.y);
    }
    if (o.rail)
      for (const q of o.rail === 'both' ? [1, -1] : [o.rail === 'R' ? -1 : 1]) {
        const oU = e * q * (w / 2 - 0.06),
          oV = -s * q * (w / 2 - 0.06),
          N = max(1, ceil(L / 1.5)),
          rc = o.rc || '#5a5f60';
        for (let i = 0; i <= N; i++) {
          const f = i / N;
          this.box(u + s * L * f + oU, v + e * L * f + oV, y0 + (y1 - y0) * f, 0.045, 0.95, 0.045, rc, { k: 5, rot: r, no: 'du' });
        }
        const P = (f, y) => [u + s * L * f + oU, y0 + (y1 - y0) * f + y, v + e * L * f + oV];
        for (const [p, h] of [
          [0.9, 0.06],
          [0.45, 0.03],
        ])
          for (const z of [1, -1])
            this.quad([P(0, p), P(1, p), P(1, p + h), P(0, p + h)], [e * z, 0, -s * z], rc, 5, [
              [0, 0],
              [L, 0],
              [L, h],
              [0, h],
            ]);
        const [X, Z] = this.uv(m[0] + oU, m[1] + oV);
        addBody(X, Z, 0.06, L, A, this.h(y0 + 0.4), this.h(y1 + 0.9), this.y + 1e3);
      }
    return this;
  }
  // stepped seating: rows climb towards dir. (u,v) is the middle of the lowest front edge. Returns each row's [u,v,y]
  tiers(u, v, dir, w, rows, o = {}) {
    const a = rad(dir),
      run = o.run || 0.95,
      rise = o.rise ?? 0.22,
      y0 = o.y || 0,
      s = sin(a),
      e = cos(a),
      r = a / RAD,
      out = [];
    for (let i = 0; i < rows; i++) {
      const q = (i + 0.5) * run,
        top = y0 + (i + 1) * rise,
        p = [u + s * q, v + e * q];
      this.box(p[0], p[1], y0 - (o.foot || 0), w, top - y0 + (o.foot || 0), run + 0.01, o.c || '#9a8f80', {
        k: o.k ?? 'mosaic',
        rot: r,
        no: 'd' + (i ? '' : ''),
      });
      const [x, z] = this.uv(...p),
        A = this.ang(r);
      addFloor({ x, z, hw: w / 2, hl: run / 2 + 0.01, s: sin(A), c: cos(A), y: this.h(top) });
      addBlock({ x, z, hw: w / 2, hl: run / 2, s: sin(A), c: cos(A), y0: this.h(y0 - (o.foot || 0)), y1: this.h(top) });
      out.push([p[0], p[1], top]);
    }
    return out;
  }
  // a closed volume with ordinary windows drawn on it: floors you cannot enter. ring in frame coordinates, any order
  mass(ring, y0, y1, o = {}) {
    const V2 = ring.map((p) => new THREE.Vector2(p[0], p[1])),
      R = THREE.ShapeUtils.isClockWise(V2) ? [...ring].reverse() : ring;
    for (let i = 0; i < R.length; i++)
      if (!(o.skip || []).includes(i)) this.facade(...R[i], ...R[(i + 1) % R.length], y0, y1 + (o.parapet ?? 0.9), { ...o, H: y1 - y0 });
    this.deck(R, y1, { t: 0.02, c: o.roof || '#a7a194', k: 'concrete', walk: false, no: 'd', edge: o.c });
    if (y0 > 0.6) this.deck(R, y0 + 0.02, { t: 0.02, walk: false, no: 'u', under: o.under || '#e2ddd2' });
    if (o.parapet !== 0 && !o.flat)
      for (let i = 0; i < R.length; i++) {
        const a = R[i],
          b = R[(i + 1) % R.length];
        this.wallTop(a, b, y1, o.parapet ?? 0.9, o.c || '#e6e1d3');
      }
    addBlock({ ring: this.ring(R), y0: this.h(y0), y1: this.h(y1 + (o.parapet ?? 0.9)), vol: true });
    return this;
  }
  wallTop(a, b, y, h, c) {
    const L = hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.3) return;
    this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y + h - 0.02, 0.24, 0.1, L + 0.1, c, { rot: atan2(b[0] - a[0], b[1] - a[1]) / RAD });
    this.quad(
      [
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        [b[0], y + h, b[1]],
        [a[0], y + h, a[1]],
      ],
      [-(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L],
      c,
      3,
      [
        [0, 0],
        [L, 0],
        [L, h],
        [0, h],
      ],
    );
  }
  // one stretch of wall with drawn windows, seen from outside. Walking from the first point to the second, outside is on your left
  facade(u0, v0, u1, v1, y0, y1, o = {}) {
    const [ax, az] = this.uv(u0, v0),
      [bx, bz] = this.uv(u1, v1),
      L = hypot(bx - ax, bz - az);
    if (L < 0.05) return this;
    facade.wall(this.F, ax, az, bx, bz, this.h(y0), this.h(y1), {
      style: o.style || 'concrete',
      c: C_(o.c || '#e6e1d3'),
      fh: o.fh || 3.4,
      H: o.H || y1 - y0,
      b: this.b,
      seed: o.seed ?? 0.37,
      clean: o.clean ?? this.clean,
    });
    return this;
  }
  // ---- furniture, signs, light, people
  table(u, v, y, w, d, o = {}) {
    const h = o.h || 0.75,
      c = o.c || '#8a6a48';
    this.detail(() => {
      this.box(u, v, y + h - 0.04, w, 0.04, d, c, { k: o.k || 'wood', rot: o.rot, cb: c });
      if (o.block) this.box(u, v, y, w * 0.96, h - 0.04, d * 0.9, o.cl || c, { k: o.k || 'wood', rot: o.rot, no: 'ud' });
      else {
        const a = (o.rot || 0) * RAD;
        for (const [p, q] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ]) {
          const x = p * (w / 2 - 0.06),
            z = q * (d / 2 - 0.06);
          this.box(u + x * cos(a) + z * sin(a), v - x * sin(a) + z * cos(a), y, 0.045, h - 0.04, 0.045, o.cl || '#3c3c3a', {
            k: 5,
            no: 'ud',
          });
        }
      }
    });
    const [x, z] = this.uv(u, v);
    if (o.solid !== false) addBody(x, z, w, d, this.ang(o.rot || 0), this.h(y), this.h(y + h), this.y);
    return this;
  }
  chair(u, v, y, dir = 0, o = {}) {
    const c = o.c || '#7a3b2a',
      a = rad(dir),
      s = sin(a),
      e = cos(a),
      r = a / RAD,
      sh = o.h || 0.45;
    this.detail(() => {
      this.box(u, v, y + sh - 0.05, 0.44, 0.05, 0.42, c, { k: o.k || 0, rot: r, cb: c });
      this.box(u - s * 0.2, v - e * 0.2, y + sh + 0.1, 0.42, 0.36, 0.03, c, { k: o.k || 0, rot: r });
      for (const [p, q] of [
        [0.19, 0.17],
        [-0.19, 0.17],
        [0.19, -0.19],
        [-0.19, -0.19],
      ])
        this.box(u + p * e + q * s, v - p * s + q * e, y, 0.03, q < 0 ? sh + 0.12 : sh - 0.05, 0.03, o.cl || '#3b3b3a', {
          k: 5,
          rot: r,
          no: 'ud',
        });
    });
    if (o.solid) {
      const [x, z] = this.uv(u, v);
      addBody(x, z, 0.42, 0.42, this.ang(dir), this.h(y), this.h(y + 0.8), this.y);
    }
    return this;
  }
  // a row of fixed seats facing dir, w metres wide
  seats(u, v, y, dir, w, o = {}) {
    const n = max(1, floor(w / (o.pitch || 0.56))),
      a = rad(dir),
      s = sin(a),
      e = cos(a),
      r = a / RAD,
      c = o.c || '#8f2f26';
    this.detail(() => {
      for (let i = 0; i < n; i++) {
        const p = ((i - (n - 1) / 2) * w) / n,
          U = u + p * e,
          V_ = v - p * s;
        this.box(U, V_, y + 0.38, (w / n) * 0.86, 0.07, 0.42, c, { k: o.k || 'cloth', rot: r, cb: c });
        this.box(U - s * 0.22, V_ - e * 0.22, y + 0.36, (w / n) * 0.86, 0.52, 0.06, c, { k: o.k || 'cloth', rot: r });
      }
      this.box(u - s * 0.05, v - e * 0.05, y, w * 0.96, 0.36, 0.05, '#4a4844', { k: 5, rot: r, no: 'ud' });
    });
    const [x, z] = this.uv(u - s * 0.08, v - e * 0.08);
    if (o.solid !== false) addBody(x, z, w, 0.45, this.ang(dir), this.h(y), this.h(y + 0.85), this.y);
    return this;
  }
  bench(u, v, y, w, dir = 0, o = {}) {
    const a = rad(dir),
      r = a / RAD,
      h = o.h || 0.45,
      d = o.d || 0.42;
    this.box(u, v, y + h - 0.09, w, 0.09, d, o.c || '#b7aea0', { k: o.k || 'mosaic', rot: r });
    for (const q of [-1, 1])
      this.box(u + cos(a) * q * (w / 2 - 0.25), v - sin(a) * q * (w / 2 - 0.25), y, 0.14, h - 0.09, d * 0.8, o.cl || '#8c8578', {
        rot: r,
        no: 'ud',
      });
    const [x, z] = this.uv(u, v);
    addBody(x, z, w, d, this.ang(dir), this.h(y), this.h(y + h + 0.1), this.y);
    return this;
  }
  shelf(u, v, y, dir, w, o = {}) {
    const h = o.h || 2.15,
      d = o.d || 0.46,
      a = rad(dir),
      r = a / RAD;
    this.detail(() => {
      this.box(u, v, y, w, h, d, o.c || '#6b4a30', { k: 'books', rot: r, ce: o.c || '#6b4a30', ct: '#5a3f2a', kt: 4 });
      for (const q of [-1, 1])
        this.box(u + (cos(a) * q * w) / 2, v - (sin(a) * q * w) / 2, y, 0.04, h + 0.04, d + 0.03, o.c || '#6b4a30', { k: 'wood', rot: r });
    });
    const [x, z] = this.uv(u, v),
      A = this.ang(dir);
    addBody(x, z, w, d, A, this.h(y), this.h(y + h), this.y);
    addBlock({ x, z, hw: w / 2, hl: d / 2, s: sin(A), c: cos(A), y0: this.h(y), y1: this.h(y + h) });
    return this;
  }
  plant(u, v, y, o = {}) {
    const h = o.h || 0.8,
      r = o.r || 0.32,
      c = o.c || '#4d7a33';
    this.detail(() => {
      if (o.pot !== false) this.box(u, v, y, 0.4, 0.34, 0.4, o.pot || '#a5563a', { solid: true });
      const b = y + (o.pot === false ? 0 : 0.3);
      for (const [a, q] of [
        [0, 1],
        [60, 0.86],
        [120, 0.94],
      ])
        for (const s of [1, -1]) {
          const A = a * RAD,
            x = cos(A) * r * q,
            z = sin(A) * r * q;
          this.quad(
            [
              [u - x, b, v - z],
              [u + x, b, v + z],
              [u + x * 0.7, b + h * q, v + z * 0.7],
              [u - x * 0.7, b + h * q, v - z * 0.7],
            ],
            [-sin(A) * s, 0.3, cos(A) * s],
            c,
            15,
            [
              [a, 0],
              [a + 2 * r, 0],
              [a + 2 * r, h],
              [a, h],
            ],
          );
        }
    });
    return this;
  }
  hedge(u0, v0, u1, v1, y, o = {}) {
    const L = hypot(u1 - u0, v1 - v0);
    return this.box((u0 + u1) / 2, (v0 + v1) / 2, y, o.w || 0.6, o.h || 0.6, L, o.c || '#3f6b2b', {
      k: 'leaf',
      rot: atan2(u1 - u0, v1 - v0) / RAD,
      solid: true,
      no: 'd',
    });
  }
  // lettering on a flat board. dir is the way it faces
  sign(text, u, v, y, w, h, dir = 0, o = {}) {
    const a = rad(dir),
      s = sin(a),
      e = cos(a);
    if (o.board !== false) this.box(u - s * 0.03, v - e * 0.03, y, w + 0.08, h + 0.08, 0.05, o.rim || '#3a3a38', { rot: a / RAD });
    const off = 0.012,
      P = [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([p, q]) => {
        const [x, z] = this.uv(u + (e * p * w) / 2 + s * off, v - (s * p * w) / 2 + e * off);
        return [x, this.h(y + 0.04 + q * h), z];
      }),
      A = this.ang(dir);
    const r = letters(text, o.bg || '#1c4f8c', o.fg || '#fbfaf3', w / h, h / text.split('\n').length);
    if (r) this.signs.push({ P, n: [sin(A), 0, cos(A)], r });
    return this;
  }
  // a light and the glow around it. r: how far it reaches
  tube(u, v, y, dir = 0, o = {}) {
    this.detail(() => this.box(u, v, y - 0.05, o.w || 1.2, 0.05, 0.08, o.c || '#f4f1e4', { k: 'lamp', rot: rad(dir) / RAD }));
    return this.glow(u, v, y, o.r || 6.5, o.p || 0.75);
  }
  glow(u, v, y, r = 6.5, p = 0.75) {
    const [x, z] = this.uv(u, v);
    this.lamps.push([x, this.h(y), z, r, p]);
    return this;
  }
  fan(u, v, y) {
    this.detail(() => {
      this.box(u, v, y - 0.35, 0.03, 0.35, 0.03, '#6a6a66', { k: 5 });
      this.box(u, v, y - 0.42, 0.2, 0.09, 0.2, '#d8d4c8', { k: 5 });
      for (const a of [0, 120, 240])
        this.box(u + sin(a * RAD) * 0.36, v + cos(a * RAD) * 0.36, y - 0.4, 0.12, 0.015, 0.56, '#cfcabc', { k: 5, rot: a });
    });
    return this;
  }
  // somebody who belongs here. who: b g p q (boy, girl, professor, woman professor), guard, cook. pose: stand, sit, chat (give the same hub to those who talk to each other)
  person(u, v, y, dir, who, o = {}) {
    const [x, z] = this.uv(u, v);
    SPOTS.push({
      x,
      z,
      y: this.h(y),
      yaw: this.ang(dir),
      who,
      at: this.name,
      seat: o.seat,
      hub: o.hub ? this.uv(...o.hub) : null,
      ...(o.say ? { say: o.say } : {}),
    });
    return this;
  }
  // where "walk here" puts you
  // something here has no picture or text behind it: the visitor can switch these notes on under (i)
  paved(...r) {
    const [a, b, c, d] = r;
    PAVED.push(
      [
        [a, b],
        [c, b],
        [c, d],
        [a, d],
      ].map((q) => this.uv(q[0], q[1])),
    );
    return this;
  }
  unsure(text, u, v, y = 1.5) {
    const [x, z] = this.uv(u, v);
    UNSURE.push({ text, x, z, y: this.h(y), at: this.name });
    return this;
  }
  arrive(name, u, v, y, dir) {
    const [x, z] = this.uv(u, v);
    ARRIVE.push({ name, x, z, y: this.h(y), yaw: this.ang(dir) });
    return this;
  }
  // the main door, for the watchman, the name board and people who wait outside
  entrance(u, v, dir, w) {
    const b = D.buildings[this.b],
      [x, z] = this.uv(u, v),
      a = this.ang(dir);
    if (b) b.door = { x, z, nx: sin(a), nz: cos(a), tx: cos(a), tz: -sin(a), L: w };
    return this;
  }
  finish() {
    const day = daylight(),
      sc = this.scene,
      mk = (g, m, near) => {
        const q = new THREE.Mesh(g, m);
        q.castShadow = q.receiveShadow = true;
        q.userData.b = this.b;
        if (m === M) q.customDepthMaterial = DM;
        q.layers.enable(0);
        sc.add(q);
        return q;
      };
    material();
    this.meshes = [];
    if (this.S.count) this.meshes.push((this.shell = mk(this.S.geo(day, this.lamps), M)));
    if (this.N.count) this.small = mk(this.N.geo(day, this.lamps), M);
    if (this.W) this.away = mk(this.W.geo(day, this.lamps), M);
    if (this.F.count) this.meshes.push((this.face = facade.mesh(sc, this.F)));
    if (this.G.length) {
      const p = [],
        n = [],
        ix = [];
      this.G.forEach(([ax, y0, az, bx, y1, bz], i) => {
        const l = hypot(bx - ax, bz - az) || 1,
          k = i * 4;
        p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
        for (let q = 0; q < 4; q++) n.push((bz - az) / l, 0, -(bx - ax) / l);
        ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, glassMat());
      m.renderOrder = 8;
      sc.add(m);
      this.glass = m;
    }
    if (this.signs.length) {
      const p = [],
        n = [],
        t = [],
        ix = [];
      this.signs.forEach((q, i) => {
        const [a, b, c, d] = q.r;
        q.P.forEach((e, j) => {
          p.push(...e);
          n.push(...q.n);
          t.push(j === 1 || j === 2 ? c : a, j > 1 ? d : b);
        });
        const k = i * 4;
        ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, SG.m);
      m.receiveShadow = true;
      sc.add(m);
      this.text = m;
    }
    this.verts = this.S.count + this.N.count + this.F.count;
    this.S = this.N = this.F = null;
    this.G = null;
    PLACES.push(this);
    return this;
  }
}
// hides chairs, frames and railings of places you are far from
const REACH = mobile ? 45 : 75;
export function tickPlaces(p) {
  for (const q of PLACES) {
    const d = hypot(p.x - q.x, p.z - q.z) - (q.size || 40),
      v = d < REACH && p.y - q.y < REACH + 25;
    if (q.small) {
      q.small.visible = v;
      q.small.castShadow = d < 25;
    }
    if (q.glass) q.glass.visible = v || d < 400;
    if (q.text) q.text.visible = d < 260;
  }
}
