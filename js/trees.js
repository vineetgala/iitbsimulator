// 100,000 trees. Close ones are full models, the next ring is lighter models, and the rest are impostors:
// flat cards that show a pre-rendered picture of the tree from the right angle, with its own normals so the sun still lights it.
import * as THREE from 'three';
import { D, U, GL, ground, farGround, rng, lampLit, lite, pixels, X0, Z0, X1, Z1, WX, WZ, S } from './core.js';
import { kindAt, onRoad, SURF } from './world.js';
import { leafAtlas } from './leaves.js';
import { SP, grow } from './species.js';
import { GROUNDS, rim, toLocal } from './ball.mjs';
const N = 16,
  FR = 8,
  PX = lite ? 64 : 128,
  AW = (N / 4) * FR * PX;
const HEMI = `vec3 hDec(vec2 e){vec2 t=vec2(e.x+e.y,e.x-e.y)*.5;return normalize(vec3(t.x,1.-abs(t.x)-abs(t.y),t.y));}
vec2 hEnc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);return vec2(d.x+d.z,d.x-d.z);}
void basis(vec3 d,out vec3 r,out vec3 u){r=normalize(cross(vec3(0.,1.,0.),d));u=cross(d,r);}
`;
// placement shared by every level of detail: iP = position and turn, iS = width, height, species, random
const PLACE = `attribute vec4 iP,iS;uniform vec4 uSelP,uLod;
vec3 turn(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
float shrink(){return 1.-uSelP.w*.86*(1.-smoothstep(uSelP.z+4.,uSelP.z+16.,distance(iP.xz,uSelP.xy)));}
bool flat_(){return projectionMatrix[3][3]>.5;}
bool farPass(){return flat_()&&projectionMatrix[0][0]<.0008;}
`;
export function makeTrees(scene, renderer) {
  const leafT = leafAtlas(),
    models = [0, 1].map((l) => SP.map((_, i) => grow(i, l))),
    R = rng(11),
    tints = { value: SP.map((s) => new THREE.Vector3(...s.tint)) },
    barks = { value: SP.map((s) => new THREE.Vector3(...(s.bark || [1, 1, 1]))) };
  // ---- impostor pictures: every species from 64 directions, colour and normals in one pass
  const rt = new THREE.WebGLRenderTarget(AW, AW, {
    count: 2,
    samples: lite ? 0 : 4,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const bs = new THREE.Scene(),
    bc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  models[0].forEach((g, i) => {
    const q = new THREE.InstancedBufferGeometry();
    q.index = g.index;
    for (const k in g.attributes) q.setAttribute(k, g.attributes[k]);
    q.instanceCount = FR * FR;
    q.setAttribute(
      'fi',
      new THREE.InstancedBufferAttribute(
        Float32Array.from({ length: FR * FR }, (_, k) => k),
        1,
      ),
    );
    const m = new THREE.Mesh(
      q,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        side: THREE.DoubleSide,
        alphaToCoverage: !lite,
        uniforms: {
          leafT: { value: leafT },
          uSurf: U.uSurf,
          slot: { value: i },
          rad: { value: g.userData.r },
          cy: { value: g.userData.cy },
        },
        vertexShader: `in float fi;in vec3 aT;uniform float slot,rad,cy;out vec2 vU;out vec3 vN,vT;out vec2 vL;${HEMI}
      void main(){vec2 f=vec2(mod(fi,${FR}.),floor(fi/${FR}.));vec3 d=hDec(f/${FR - 1}.*2.-1.),r,u;basis(d,r,u);vec3 p=(position-vec3(0.,cy,0.))/rad;vL=vec2(dot(p,r),dot(p,u));
      vec2 c=(vec2(mod(slot,4.),floor(slot/4.))+(f+.5+vL*.49)/${FR}.)/4.;gl_Position=vec4(c*2.-1.,-dot(p,d)*.9,1.);vU=uv;vN=normal;vT=aT;}`,
        fragmentShader: `precision mediump sampler2DArray;in vec2 vU;in vec3 vN,vT;in vec2 vL;uniform sampler2D leafT;uniform sampler2DArray uSurf;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
      void main(){float lf=step(.5,vT.x);vec4 c=lf>.5?texture(leafT,vU):vec4(texture(uSurf,vec3(vU,9.)).rgb,1.);if(c.a<.4)discard;float a=1.;vec3 n=normalize(vN)*(lf<.5&&!gl_FrontFacing?-1.:1.);
      A=vec4(sqrt(c.rgb*abs(vT.y)),a);B=vec4(n*.5+.5,lf>.5?1.:vT.y<0.?.5:0.);}`,
      }),
    );
    m.frustumCulled = false;
    bs.add(m);
  });
  {
    const o = renderer.getRenderTarget(),
      c = renderer.getClearColor(new THREE.Color()),
      a = renderer.getClearAlpha();
    renderer.setClearColor('#000', 0);
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(bs, bc);
    renderer.setRenderTarget(o);
    renderer.setClearColor(c, a);
  }
  const impU = {
    iA: { value: rt.textures[0] },
    iB: { value: rt.textures[1] },
    geo: { value: models[0].map((g) => new THREE.Vector2(g.userData.r, g.userData.cy)) },
    tints,
    barks,
    leafT: { value: leafT },
  };
  // ---- where everything grows
  const T = D.tree,
    rec = [],
    put = (x, z, y, h, k, r, road) => {
      const s = SP[k],
        f = h / s.H,
        w = f * (0.86 + r * 0.3) * (k === 0 || k === 13 ? (h > 14 ? 0.92 : 1.05) : 1);
      rec.push(x, y, z, (r * 6.283 * 7) % 6.283, w, f, k, road ? 1 + r * 0.98 : r * 0.98);
    };
  for (let i = 0; i < T.length; i += 3) {
    const x = T[i] / 10,
      z = T[i + 1] / 10,
      h = (T[i + 2] & 511) / 10;
    let k = T[i + 2] >> 9;
    const r = R();
    if (k === 0 && r < 0.45) k = 13;
    if (k === 1 && r < 0.45) k = 14;
    put(x, z, ground(x, z) - 0.12, h, k, R(), onRoad(x, z, -1, 5));
  }
  const campusN = T.length / 3,
    mask = pixels(D.i_mask, 800, 800);
  for (let i = 0, n = 0; i < (lite ? 26000 : 90000) && n < (lite ? 6000 : 17000); i++) {
    const x = X0 + R() * WX,
      z = Z0 + R() * WZ,
      q = kindAt(x, z);
    if (q[1] > 0.25 || (q[0] > 0.62 && R() < 0.8) || (q[2] < 0.3 && R() < 0.86) || onRoad(x, z, -1, 0.8)) continue;
    n++;
    const h = 0.7 + R() * R() * 1.9,
      k = R() < 0.045 && q[2] < 0.5 ? 15 : 12,
      r = R();
    if (!D.opened?.(x, z) && !D.cleared?.(x, z) && !GROUNDS.some((g) => rim(g, ...toLocal(g, x, z)) < 1.03))
      put(x, z, ground(x, z) - 0.05, h, k, r, false);
  } // undergrowth
  for (let i = 0, n = 0; i < 400000 && n < (lite ? 16000 : 58000); i++) {
    const x = R() * 7900 - 3950,
      z = R() * 7900 - 3950;
    if (x > X0 && x < X1 && z > Z0 && z < Z1) continue;
    const q = (((z + 4000) / 10) | 0) * 800 + (((x + 4000) / 10) | 0);
    if (mask[q * 4] > 90 || mask[q * 4 + 1] / 255 < 0.44 + R() * 0.16) continue;
    n++;
    const r = R(),
      k = r < 0.34 ? 6 : r < 0.52 ? 5 : r < 0.7 ? 1 : r < 0.82 ? 0 : r < 0.92 ? 11 : 7;
    put(x, z, farGround(x, z) - 0.2, SP[k].H * (0.6 + R() * 0.5), k, R(), false);
  }
  const M = Float32Array.from(rec),
    total = M.length / 8,
    quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const ib = new THREE.InstancedInterleavedBuffer(M, 8);
  quad.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0));
  quad.setAttribute('iS', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  quad.instanceCount = total;
  // ---- impostor material
  const IV =
    HEMI +
    PLACE +
    `uniform vec2 geo[16];varying vec2 vCorner,vFr;varying float vYaw,vSlot,vRnd,vFadeI;varying vec2 vScl;varying float vHt;`;
  const IB = `int sl=int(iS.z+.5);float gr=geo[sl].x,sk=shrink();vec3 ctr=iP.xyz+vec3(0.,geo[sl].y*iS.y,0.);
    vec3 tw=flat_()?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-ctr);vec3 dm=turn(tw,-iP.w)*vec3(iS.x,1.,iS.x)*vec3(1.,iS.y,1.);dm=normalize(turn(tw,-iP.w)/vec3(iS.x,iS.y,iS.x));dm.y=max(dm.y,.0);dm=normalize(dm);
    vec2 fi=clamp(floor((hEnc(dm)*.5+.5)*${FR - 1}.+.5),0.,${FR - 1}.);vec3 fd=hDec(fi/${FR - 1}.*2.-1.),fr,fu;basis(fd,fr,fu);
    vec3 mp=(fr*position.x+fu*position.y)*gr+vec3(0.,geo[sl].y,0.);mp*=vec3(iS.x,iS.y,iS.x)*sk;vec3 transformed=iP.xyz+turn(mp,iP.w);
    vCorner=position.xy;vFr=fi;vYaw=iP.w;vSlot=iS.z;vRnd=fract(iS.w);vScl=iS.xy;vHt=mp.y;float ed=distance(iP.xyz,uEye);vFadeI=farPass()?1.:smoothstep(uLod.z,uLod.z+uLod.w,ed);if(vFadeI<=0.)transformed=vec3(0.,-9999.,0.);`;
  const IF =
    HEMI +
    `uniform sampler2D iA,iB;uniform vec3 tints[16],barks[16];varying vec2 vCorner,vFr;varying float vYaw,vSlot,vRnd,vFadeI,vHt;varying vec2 vScl;
    vec4 impA,impB;float cvI;bool impostor(){vec2 c=(vec2(mod(vSlot,4.),floor(vSlot/4.))+(vFr+.5+vCorner*.49)/${FR}.)/4.;vec2 dx=dFdx(c)*${AW}.,dy=dFdy(c)*${AW}.;float l=clamp(.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-6)),0.,${lite ? 3 : 4}.);
    impA=textureLod(iA,c,l);float a=impA.a*(1.+l*.22);cvI=clamp((a-.45)/max(fwidth(a),.03)+.5,0.,1.);if(cvI<=.02||impA.a<.12)return false;impB=textureLod(iB,c,l)/impA.a;impA.rgb/=impA.a;impA.rgb*=impA.rgb;return true;}
`;
  const TINT = `vec3 leafTint(float slot,float r,vec2 w){vec3 t=tints[int(slot+.5)];float n=vn(w*.011),q=r*7.;t*=mix(vec3(.82,.92,.84),vec3(1.14,1.08,.88),fract(q))*(.86+.28*n);t=mix(t,t*vec3(.72,1.02,.62),uWet*.7);return mix(t,t*vec3(1.35,1.02,.55),step(.94,fract(r*13.7))*.55);}\n`;
  const im = new THREE.MeshLambertMaterial();
  im.defines = { LEAF: '(impB.a>.75?1.:.15)' };
  im.shadowSide = THREE.DoubleSide;
  im.alphaToCoverage = !lite;
  lampLit(
    im,
    (s) => {
      Object.assign(s.uniforms, impU);
      s.vertexShader =
        IV +
        'uniform vec3 uEye,uSun;\n' +
        s.vertexShader
          .replace('#include <begin_vertex>', IB)
          .replace('#include <shadowmap_vertex>', 'worldPosition.xyz+=uSun*gr*iS.x*1.15;\n#include <shadowmap_vertex>');
      s.fragmentShader = s.fragmentShader
        .replace('void main() {', IF + TINT + 'void main() {\nif(vFadeI<1.&&ign()>vFadeI)discard;if(!impostor())discard;')
        .replace(
          '#include <color_fragment>',
          `diffuseColor.a=cvI;{float lf=step(.75,impB.a),cs=step(.3,impB.a)*(1.-lf);vec3 c=impA.rgb;c=mix(c*barks[int(vSlot+.5)],c*leafTint(vSlot,vRnd,vWp.xz),lf);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.80);c=mix(c,vec3(.12,.2,.05),cs);diffuseColor.rgb=c;}`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          'vec3 normal;{vec3 q=(impB.xyz*2.-1.+vec3(.001,.06,.001))/vec3(vScl.x,vScl.y,vScl.x);float c=cos(vYaw),z=sin(vYaw);q=vec3(q.x*c+q.z*z,q.y,-q.x*z+q.z*c);normal=normalize((viewMatrix*vec4(q,0.)).xyz);}vec3 nonPerturbedNormal=normal;',
        )
        .replace('lamp()*uNight*2.6', 'lamp()*uNight*.7*exp(-max(vHt-3.,0.)*.2)');
    },
    { noShade: 1 },
  );
  const depth = (frag) => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    return m;
  };
  const imD = depth();
  imD.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, impU);
    s.vertexShader = IV + 'uniform vec3 uEye;\n' + s.vertexShader.replace('#include <begin_vertex>', IB);
    s.fragmentShader =
      IF +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        'if(vFadeI<.5||!impostor()||cvI<.5||impB.a>.75&&fract(sin(dot(floor(vCorner*11.+vRnd*40.),vec2(12.9898,78.233)))*43758.5)<.52)discard;',
      );
  };
  const imp = new THREE.Mesh(quad, im);
  imp.customDepthMaterial = imD;
  imp.renderOrder = 4;
  imp.frustumCulled = false;
  imp.castShadow = imp.receiveShadow = true;
  scene.add(imp);
  // ---- real geometry for the inner rings
  const MV = (l) =>
      PLACE +
      `attribute vec3 aT;varying vec3 vT;varying vec2 vU2;varying float vSlot,vRnd,vRoad,vHt,vFadeA;uniform float uTime,uWet;uniform vec3 uEye;
`,
    MB = (
      l,
    ) => `vec3 q=position*vec3(iS.x,iS.y,iS.x)*shrink();vHt=q.y;float wa=(.35+uWet*.9)*aT.x;q.xz+=(sin(uTime*(.9+uWet*.8)+iP.x*.11+iP.z*.09)*.010*max(q.y-1.,0.)*(.6+uWet*1.6))*vec2(1.,.6);q+=vec3(sin(uTime*2.3+aT.z*3.+iP.x),sin(uTime*2.9+aT.z*5.)*.7,cos(uTime*2.1+aT.z*4.+iP.z))*.035*wa;
    vec3 transformed=iP.xyz+turn(q,iP.w);vT=aT;vU2=uv;vSlot=iS.z;vRnd=fract(iS.w);vRoad=step(1.,iS.w);{float ed=distance(iP.xyz,uEye);vFadeA=${l ? 'ed<uLod.z?smoothstep(uLod.x,uLod.x+uLod.y,ed):-(1.-smoothstep(uLod.z,uLod.z+uLod.w,ed))-.0001' : '-(1.-smoothstep(uLod.x,uLod.x+uLod.y,ed))-.0001'};}if(abs(vFadeA)<.001||farPass())transformed=vec3(0.,-9999.,0.);`;
  const MF = `uniform float uNear;uniform vec4 uPeek;uniform sampler2D leafT;uniform vec3 tints[16],barks[16];varying vec3 vT;varying vec2 vU2;varying float vSlot,vRnd,vRoad,vHt,vFadeA;
    float cut(){vec2 dx=dFdx(vU2)*vec2(2048.,1536.),dy=dFdy(vU2)*vec2(2048.,1536.);return texture2D(leafT,vU2).a*(1.+.24*max(0.,.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-6))));}
`;
  const mats = [0, 1].map((l) => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.defines = { LEAF: '(lf?1.:0.)' };
    m.alphaToCoverage = !lite;
    return lampLit(
      m,
      (s) => {
        Object.assign(s.uniforms, impU);
        s.vertexShader =
          MV(l) +
          (l ? 'uniform vec3 uSun;\n' : '') +
          s.vertexShader
            .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=turn(normal/vec3(iS.x,iS.y,iS.x),iP.w);')
            .replace('#include <begin_vertex>', MB(l))
            .replace(
              '#include <shadowmap_vertex>',
              l ? 'worldPosition.xyz+=uSun*1.6*aT.x;\n#include <shadowmap_vertex>' : '#include <shadowmap_vertex>',
            );
        s.fragmentShader = s.fragmentShader
          .replace(
            'void main() {',
            SURF +
              MF +
              TINT +
              `void main() {
      if(vFadeA<0.){if(ign()>-vFadeA)discard;}else if(vFadeA<1.&&ign()<=1.-vFadeA)discard;bool lf=vT.x>.5;float cv=1.;if(lf){float a=cut();cv=clamp((a-.5)/max(fwidth(a),.02)+.5,0.,1.);if(cv<=.02)discard;float nd=length(vWp-cameraPosition);if(nd<uNear&&ign()>(nd-uNear*.35)/(uNear*.65))discard;if(uPeek.w>0.){vec3 q=vWp-cameraPosition;float a=dot(q,uPeek.xyz),r=length(q-a*uPeek.xyz)/(max(a,0.)*.62+1.5);if(a>-1.5&&a<uPeek.w&&ign()>smoothstep(.72,1.12,r)+smoothstep(.86,1.,a/uPeek.w))discard;}}`,
          )
          .replace(
            '#include <color_fragment>',
            `diffuseColor.a=cv;if(lf){vec3 c=texture2D(leafT,vU2).rgb*leafTint(vSlot,vRnd,vWp.xz);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.80);diffuseColor.rgb=c*vT.y*1.04;}
      else{vec3 b=texture(uSurf,vec3(vU2,9.)).rgb*barks[int(vSlot+.5)];b=vSlot>9.5&&vSlot<10.5?mix(vec3(.34,.33,.30),b,.35):b;if(vT.y<0.)b=vec3(.13,.22,.05);float pd=vRoad*step(vHt,1.25+.12*vn(vWp.xz*9.))*step(.06,vHt);b=mix(b,(vHt<.55?vec3(.30,.075,.035):vec3(.62,.60,.54))*(.7+.45*vn(vWp.xz*7.+vWp.y*5.)),pd*.9*step(vSlot,11.5+2.));b=mix(b,b*vec3(.6,.8,.42),.5*smoothstep(.5,.8,vn(vWp.xz*1.3+vWp.y*.6)));diffuseColor.rgb=b*abs(vT.y);}`,
          )
          .replace(
            '#include <normal_fragment_begin>',
            'vec3 normal=normalize(vNormal);if(!lf){if(!gl_FrontFacing)normal=-normal;vec3 bm=bump(9.,vU2);normal=normalize(normal+(viewMatrix*vec4(bm.x,bm.y*.3,bm.x,0.)).xyz*.5);}vec3 nonPerturbedNormal=normal;',
          )
          .replace('lamp()*uNight*2.6', 'lamp()*uNight*(lf?.9:1.6)*exp(-max(vHt-3.,0.)*.2)');
      },
      { noShade: 1 },
    );
  });
  const dm = [0, 1].map((l) => {
    const m = depth();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, impU);
      s.vertexShader = MV(l) + s.vertexShader.replace('#include <begin_vertex>', MB(l));
      s.fragmentShader =
        MF +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          'if(abs(vFadeA)<.5||(vT.x>.5&&(cut()<.5||(vSlot<1.5||vSlot>2.5&&vSlot<7.5||vSlot>10.5)&&fract(floor(vT.z+.5)*.618+vRnd*7.)<.7)))discard;',
        );
    };
    m.customProgramCacheKey = () => 'treeDepth' + l;
    return m;
  });
  imD.customProgramCacheKey = () => 'impDepth';
  const cap = [lite ? 160 : 420, lite ? 500 : 1700],
    inst = [0, 1].map((l) =>
      models[l].map((g, i) => {
        const c = i === 6 || i === 12 ? cap[l] * 2 : cap[l],
          q = new THREE.InstancedBufferGeometry();
        q.index = g.index;
        for (const k in g.attributes) q.setAttribute(k, g.attributes[k]);
        const a = new Float32Array(c * 8),
          b = new THREE.InstancedInterleavedBuffer(a, 8);
        b.setUsage(THREE.DynamicDrawUsage);
        q.setAttribute('iP', new THREE.InterleavedBufferAttribute(b, 4, 0));
        q.setAttribute('iS', new THREE.InterleavedBufferAttribute(b, 4, 4));
        q.instanceCount = 0;
        const m = new THREE.Mesh(q, mats[l]);
        m.customDepthMaterial = dm[l];
        m.renderOrder = 1 + l;
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        m.visible = false;
        scene.add(m);
        return { m, q, a, b, c, n: 0 };
      }),
    );
  const at = new THREE.Vector3(1e9, 0, 0);
  let lq = -1;
  const QL = [
    [26, 6, 85, 14],
    [42, 8, 130, 18],
    [60, 10, 185, 24],
  ];
  return {
    count: total,
    campus: campusN,
    M,
    models,
    rt,
    leafT,
    lod(cam, q, force) {
      // refill the two inner rings when the viewer has moved a little
      const c = cam.position;
      if (!force && q === lq && at.distanceToSquared(c) < 9) return false;
      at.copy(c);
      if (q !== lq) {
        lq = q;
        U.uLod.value.set(...QL[q]);
      }
      const L = U.uLod.value,
        r0 = (L.x + L.y + 4) ** 2,
        a1 = Math.max(0, L.x - 4) ** 2,
        r1 = (L.z + L.w + 4) ** 2;
      for (const l of inst) for (const e of l) e.n = 0;
      for (let i = 0; i < M.length; i += 8) {
        const x = M[i] - c.x,
          z = M[i + 2] - c.z,
          d = x * x + z * z;
        if (d > r1) continue;
        const y = M[i + 1] - c.y,
          e = d + y * y;
        if (e > r1) continue;
        const k = M[i + 6];
        if (e < r0) {
          const t = inst[0][k];
          if (t.n < t.c) {
            for (let j = 0; j < 8; j++) t.a[t.n * 8 + j] = M[i + j];
            t.n++;
          }
        }
        if (e > a1) {
          const t = inst[1][k];
          if (t.n < t.c) {
            for (let j = 0; j < 8; j++) t.a[t.n * 8 + j] = M[i + j];
            t.n++;
          }
        }
      }
      for (const l of inst)
        for (const e of l) {
          e.q.instanceCount = e.n;
          e.m.visible = e.n > 0;
          if (e.n) {
            e.b.clearUpdateRanges();
            e.b.addUpdateRange(0, e.n * 8);
            e.b.needsUpdate = true;
          }
        }
      return true;
    },
  };
}
// ---- grass: a patch of tufts that travels with the viewer, growing only where the ground map says grass
export function makeGrass(scene) {
  const n = lite ? 80 : 230,
    sz = lite ? 0.4 : 0.25,
    B = 7,
    P = [],
    Nn = [],
    T = [],
    I = [],
    R = rng(5);
  for (let b = 0; b < B; b++) {
    const a = R() * 6.283,
      x = (R() - 0.5) * 0.3,
      z = (R() - 0.5) * 0.3,
      h = 0.65 + R() * 0.5,
      ln = 0.18 + R() * 0.35,
      w = 0.0065 + R() * 0.005,
      dx = Math.cos(a),
      dz = Math.sin(a),
      k = P.length / 3;
    for (const [y, ww, o] of [
      [0, 1, 0],
      [0.55, 0.8, 0.35],
      [1, 0, 1],
    ])
      for (const s of y === 1 ? [0] : [-1, 1]) {
        P.push(x - dz * s * w * ww + dx * ln * o * h, y * h, z + dx * s * w * ww + dz * ln * o * h);
        Nn.push(dx * 0.35, 0.9, dz * 0.35);
        T.push(y, b / B);
      }
    I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I);
  g.instanceCount = n * n;
  const uGn = { value: n }; // tufts along one side: fewer when the picture has to be made faster
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.defines = { LEAF: '.8' };
  lampLit(
    m,
    (s) => {
      s.uniforms.uGn = uGn;
      s.vertexShader =
        `attribute vec2 aB;uniform float uGn;varying vec2 vB;varying vec3 vC;uniform vec3 uEye;uniform float uTime,uWet;uniform highp sampler2D uHgt;uniform sampler2D uSplat,uMacro;
    float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float hgt(vec2 p){vec2 g=(p-vec2(${X0}.,${Z0}.))/${S}.;g=clamp(g,vec2(0.),vec2(${D.NX - 1}.001,${D.NZ - 1}.001)-1.01);ivec2 i=ivec2(floor(g));vec2 f=g-vec2(i);float a=texelFetch(uHgt,i,0).r,b=texelFetch(uHgt,i+ivec2(1,0),0).r,c=texelFetch(uHgt,i+ivec2(0,1),0).r,d=texelFetch(uHgt,i+ivec2(1,1),0).r;return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
    ` +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `float id=float(gl_InstanceID);vec2 c=floor(uEye.xz/${sz})+vec2(mod(id,uGn),floor(id/uGn))-uGn*.5;float r1=hs(c),r2=hs(c+31.7),r3=hs(c*1.3+7.1);vec2 p=(c+vec2(r1,r2))*${sz};
      vec2 uv2=(p-vec2(${X0}.,${Z0}.))/vec2(${WX}.,${WZ}.);vec3 sp=textureLod(uSplat,uv2,0.).rgb;float gr=1.-max(sp.r,max(sp.g,sp.b)),dd=distance(p,uEye.xz),R0=uGn*${sz / 2};float wild=smoothstep(.12,.4,sp.b+sp.r*.6);
      float k=smoothstep(.40,.62,gr+(r3-.5)*.3)*(1.-smoothstep(R0*.62,R0*.97,dd+r3*2.))*step(abs(uv2.x-.5),.499)*step(abs(uv2.y-.5),.499);
      float h=mix(.055+.05*r3,.10+.24*r2*r3,wild)*(1.+.5*uWet);float a=r1*6.283;vec3 q=position;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;q.xz*=(.55+wild*.7);q.y*=h;q.xz*=mix(1.,1.8,smoothstep(6.,24.,dd));
      q.xz+=vec2(sin(uTime*1.7+p.x*.6+p.y*.3),cos(uTime*1.3+p.y*.5))*.03*aB.x*aB.x*(1.+uWet)*(.5+wild);vec3 transformed=vec3(p.x,k>.02?hgt(p)-.01:-9999.,p.y)+q*k;vB=aB;
      vec3 mac=textureLod(uMacro,uv2,0.).rgb;vC=mix(mac*vec3(1.05,1.12,.62),vec3(.30,.27,.10),step(.86,r2)*.7+.1*wild)*(.75+.6*r3);vC=mix(vC,vC*vec3(.6,1.05,.5),uWet*.7);`,
        );
      s.fragmentShader =
        'varying vec2 vB;varying vec3 vC;\n' +
        s.fragmentShader
          .replace('#include <color_fragment>', 'diffuseColor.rgb=vC*mix(.42,1.35,vB.x)*(.8+.4*vB.y);')
          .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    },
    { solid: 1 },
  );
  const me = new THREE.Mesh(g, m);
  me.frustumCulled = false;
  me.receiveShadow = true;
  me.visible = false;
  me.renderOrder = 5;
  me.layers.set(1);
  scene.add(me);
  me.userData.thin = (k) => {
    uGn.value = 2 * Math.round((n * k) / 2);
    g.instanceCount = uGn.value ** 2;
  };
  return me;
}
