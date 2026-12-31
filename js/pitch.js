// What a game of cricket looks like: stumps, rope, ball, its path, the marks on the ground, and those the computer plays.
// cricket.js says what is going on, ball.mjs where the ball is, this file only draws it.
import * as THREE from 'three';
import { ground, mobile } from './core.js';
import { person, humanMat } from './bodies.js';
import { LOOKS } from './looks.js';
import { gait, watch, ss, mix, clamp } from './motion.js';
import { over, hail } from './moves.js';
import { put } from './kinds.js';
import { tint, fuse, blk, ball as sphere } from './cast.js';
import { GROUNDS, S, C, at, toWorld, yawOf } from './ball.mjs';
const { sin, cos, min, max, hypot, atan2, PI } = Math,
  wrap = (a) => atan2(sin(a), cos(a));
export const MARK = C + 8.5, // where the bowler starts from
  TEAM = ['#ff8a1f', '#2f8fff'];
const DOTS = 70,
  BRIGHT = 2.4; // marks shine through the light of the day

export function makePitch(scene, P) {
  const root = new THREE.Group(),
    L1 = (o) => (o.traverse((q) => q.layers.set(1)), o),
    glow = (c, o = {}) =>
      new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o }),
    flat = (g) => (g.rotateX(-PI / 2), g),
    add = (m, parent = root) => (parent.add(L1(m)), m);
  root.visible = false;
  scene.add(root);
  let G = null; // the ground we are on
  const high = (u, v) => ground(...toWorld(G, u, v)),
    set = (o, u, v, y = 0) => {
      const [x, z] = toWorld(G, u, v);
      o.position.set(x, ground(x, z) + y, z);
      return o;
    };
  // ---- stumps, with bails that fly when somebody is bowled
  const wood = '#e2c48f',
    wickets = [-1, 1].map((e) => {
      const w = new THREE.Group(),
        s = [-0.115, 0, 0.115].map((x) => tint(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8), wood, x, 0.36, 0));
      const m = fuse(s),
        b = fuse([tint(blk(0.115, 0.025, 0.025), '#b5432f', -0.06, 0.735, 0), tint(blk(0.115, 0.025, 0.025), '#b5432f', 0.06, 0.735, 0)]);
      w.add(m, b);
      w.b = b;
      w.e = e;
      return add(w);
    });
  // ---- the rope and the white lines, laid on the ground
  let rope = null,
    lines = null;
  const white = new THREE.MeshBasicMaterial({ color: '#f4f1e6', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    ropeM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  function lay(k = 1) {
    for (const m of [rope, lines]) if (m) (root.remove(m), m.geometry.dispose());
    const pts = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * 2 * PI,
        u = cos(a) * G.ru * k,
        v = sin(a) * G.rv * k,
        [x, z] = toWorld(G, u, v);
      pts.push(new THREE.Vector3(x, ground(x, z) + 0.07, z));
    }
    rope = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 192, 0.075, 6, true), ropeM));
    const pos = [];
    for (const [u0, u1, v0, v1] of [
      ...[-1, 1].flatMap((e) => [
        [e * C - 0.035, e * C + 0.035, -1.83, 1.83],
        [e * S - 0.03, e * S + 0.03, -1.32, 1.32],
        [e > 0 ? C : -S, e > 0 ? S : -C, -1.35, -1.29],
        [e > 0 ? C : -S, e > 0 ? S : -C, 1.29, 1.35],
      ]),
    ]) {
      const c = [
        [u0, v0],
        [u0, v1],
        [u1, v1],
        [u1, v0],
      ].map(([u, v]) => {
        const [x, z] = toWorld(G, u, v);
        return [x, ground(x, z) + 0.022, z];
      });
      pos.push(...c[0], ...c[1], ...c[2], ...c[0], ...c[2], ...c[3]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    white.side = THREE.DoubleSide;
    lines = add(new THREE.Mesh(g, white));
    rope.k = k;
  }
  // ---- the ball and those that only look like it. Bigger than a real one, or nobody would see it from the rope
  const balls = Array.from({ length: 5 }, () => {
      const m = add(fuse([tint(sphere(0.075), '#d8261c'), tint(new THREE.TorusGeometry(0.075, 0.008, 5, 20), '#f3e9d8')]));
      m.visible = false;
      return m;
    }),
    fire = add(new THREE.Mesh(sphere(0.2), glow('#ff7a1a', { opacity: 0.55, blending: THREE.AdditiveBlending })));
  // ---- dots along a path: where the ball will go
  const dots = add(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glow('#fff3c0', { opacity: 0.75 }), DOTS)),
    M4 = new THREE.Matrix4();
  dots.frustumCulled = false;
  dots.count = 0;
  let drawn = null,
    since = 0;
  function path(Q, o = {}) {
    if (!Q) return void (dots.count = 0);
    if (drawn === Q && since === o.from && dots.count) return;
    drawn = Q;
    since = o.from;
    const t0 = o.from ?? Q.L[0].t,
      t1 = min(o.to ?? Q.end, Q.end),
      q = {},
      n = min(DOTS, max(8, Math.ceil((t1 - t0) / (o.step || 0.07))));
    dots.material.color.set(o.c || '#fff3c0').multiplyScalar(BRIGHT);
    dots.material.opacity = o.a ?? 0.75;
    for (let i = 0; i < n; i++) {
      at(Q, mix(t0, t1, i / (n - 1)), q);
      const [x, z] = toWorld(G, q.u, q.v),
        r = o.r || 0.07;
      M4.makeScale(r, r, r).setPosition(x, ground(x, z) + q.y + 0.03, z);
      dots.setMatrixAt(i, M4);
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;
  }
  // ---- marks on the ground
  const arrow = (l, w) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0);
      s.lineTo(-w / 2, l * 0.68);
      s.lineTo(-w * 1.25, l * 0.68);
      s.lineTo(0, l);
      s.lineTo(w * 1.25, l * 0.68);
      s.lineTo(w / 2, l * 0.68);
      s.lineTo(w / 2, 0);
      const g = new THREE.ShapeGeometry(s);
      g.rotateX(PI / 2); // points to +z, lies flat
      return g;
    },
    disc = (r0, r1, c, a) => {
      const m = add(new THREE.Mesh(flat(new THREE.RingGeometry(r0, r1, 40)), glow(c, { opacity: a, depthTest: false })));
      m.renderOrder = 6;
      m.visible = false;
      return m;
    },
    marks = [0, 1, 2].map(() => {
      const m = disc(0.13, 0.3, '#ffe14d', 0.95),
        a = new THREE.Mesh(arrow(1, 0.13), glow('#ffe14d', { opacity: 0.95, depthTest: false }));
      a.renderOrder = 6;
      a.position.y = 0.005;
      m.add(L1(a));
      m.a = a;
      return m;
    }),
    timing = disc(0.92, 1, '#ffffff', 0.9),
    land = disc(0.75, 1, '#ff7a1a', 0.8),
    aim = add(new THREE.Mesh(arrow(3.4, 0.22), glow('#7fe0ff', { opacity: 0.8, depthTest: false })));
  for (const m of [aim, land, timing]) m.material.color.multiplyScalar(BRIGHT);
  aim.renderOrder = 6;
  aim.visible = false;
  // who belongs to which team: a ring round the feet
  const feet = [];
  let nf = 0;
  const ring = (x, y, z, team, me) => {
    const m = (feet[nf] ||= add(new THREE.Mesh(flat(new THREE.RingGeometry(0.36, 0.45, 28)), glow('#fff', { opacity: 0.85 }))));
    nf++;
    m.visible = true;
    m.material.color.set(TEAM[team]).multiplyScalar(1.6);
    m.material.opacity = me ? 1 : 0.7;
    m.position.set(x, y + 0.035, z);
  };
  // ---- a bat for each of the two who run
  const bats = [0, 1].map(() =>
    L1(
      fuse([
        tint(blk(0.108, 0.56, 0.045), '#d9bd86', 0, -0.52, 0),
        tint(blk(0.09, 0.05, 0.05), '#b5432f', 0, -0.27, 0),
        tint(blk(0.032, 0.3, 0.032), '#1d1e22', 0, -0.09, 0),
      ]),
    ),
  );
  const hold = (i, p, x, y, z, rx, ry, rz) => {
    const b = bats[i];
    if (b.parent !== p.g) p.g.add(b);
    b.visible = true;
    b.scale.setScalar(b.k || 1);
    b.position.set(x, y, z);
    b.rotation.set(rx, ry, rz);
  };
  // ---- poses, on top of standing or running. The same for you, the others and the computer's
  const POSE = {
    // side on, the bat behind the ball. u: 0..1 through the shot, or null while waiting
    bat(p, i, t, u, k = 'hit') {
      const back = u == null ? 0.12 + 0.1 * max(0, sin(t * 5)) : ss(0, 0.16, u) * (1 - ss(0.2, 0.34, u)) + 0.12 * (1 - ss(0, 0.16, u)),
        w = u == null ? 0 : ss(0.2, 0.52, u) * (1 - ss(0.78, 1, u)),
        top = k === 'loft' ? 1 : k === 'fancy' ? 0.55 : 0.35,
        x = mix(-0.02 - 0.2 * back, 0.32, w),
        y = mix(0.84 + 0.2 * back, 1.0 + 0.42 * top, w);
      over(p, 1, () => {
        p.b.spine.rotation.x += 0.26 * (1 - 0.6 * w);
        p.b.chest.rotation.y += 0.25 * w;
        put(p, 'L', x + 0.02, y + 0.06, 0.32, 0.8, -1, -0.3, -0.5, -0.4, 0.7, -0.7, 0, -0.6);
        put(p, 'R', -x + 0.02, y - 0.06, 0.33, 0.8, -1, -0.3, -0.5, -0.4, 0.7, -0.7, 0, -0.6);
      });
      hold(i, p, x, y, 0.36, -0.3 * (1 - w), 0, mix(-0.2 - 1.1 * back, 1.15 + 1.2 * top, w));
    },
    // the bat in the right hand while running or waiting
    carry(p, i) {
      over(p, 0.85, () => put(p, 'R', 0.27, 0.86, 0.16, 0.7, -1, -0.5, 0, -0.5, 0.8, 1, 0, 0));
      hold(i, p, -0.27, 0.88, 0.2, -1.15, 0, 0.1);
    },
    // k: 0..1, the arm goes over the top
    bowl(p, k) {
      if (k <= 0 || k >= 1) return;
      over(p, ss(0, 0.12, k) * (1 - ss(0.75, 1, k)), () => {
        const a = -2.4 + ss(0.05, 0.75, k) * 5.2;
        p.b.spine.rotation.x += 0.3 * ss(0.35, 0.8, k);
        put(p, 'R', 0.2, 1.42 + 0.55 * cos(a), 0.55 * sin(a), 1, -0.1, -0.4, 0, cos(a), sin(a), -1, 0, 0);
        put(p, 'L', 0.2, 1.42 + 0.5 * cos(a + 2.6), 0.5 * sin(a + 2.6), 1, -0.1, -0.4, 0, cos(a), sin(a), -1, 0, 0);
      });
    },
    // hands out for the ball. y: how high it comes
    hands(p, k, y = 1) {
      over(p, clamp(k, 0, 1), () => {
        const h = clamp(y, 0.35, 1.95);
        p.b.spine.rotation.x += 0.75 * (1 - ss(0.3, 1.1, h));
        for (const s of ['L', 'R']) put(p, s, 0.07, h, 0.42, 0.8, -1, -0.2, -0.2, 0.6, 0.8, -0.3, 0.9, 0.2);
      });
    },
    ready(p, k) {
      over(p, k, () => {
        p.b.spine.rotation.x += 0.55;
        for (const s of ['L', 'R']) put(p, s, 0.17, 0.72, 0.36, 0.9, -1, -0.1, -0.2, -0.3, 0.9, 0, 1, 0.3);
      });
    },
    // flat out through the air and along the grass
    dive(p, k, dir = 1) {
      const w = ss(0, 0.25, k) * (1 - ss(0.8, 1, k));
      p.g.rotation.x = 1.35 * w * dir;
      p.g.position.y = 0.32 * w * (1 - ss(0.3, 0.5, k)) + 0.16 * w;
      over(p, w, () => {
        for (const s of ['L', 'R']) put(p, s, 0.12, 2.0, 0.12, 0.8, 0.2, 0.6, 0, 1, 0.1, 0, 0, 1);
      });
    },
    level(p) {
      p.g.rotation.x = 0;
      p.g.position.y = 0;
    },
    // what the umpire shows
    umpire(p, s, t) {
      const up = (e, a) => put(p, e, 0.2 + a, 1.98, 0.05, 1, 0.1, -0.3, 0, 1, 0, -1, 0, 0),
        side = (e) => put(p, e, 0.78, 1.42, 0.05, 0.3, -1, -0.3, 1, 0, 0, 0, -1, 0);
      over(p, 1, () => {
        if (s === 'six') for (const e of ['L', 'R']) up(e, 0.02);
        else if (s === 'four') put(p, 'R', 0.22 + 0.34 * sin(t * 6), 1.22, 0.45, 0.8, -0.8, -0.2, -0.6, 0, 0.7, 0, -1, 0);
        else if (s === 'wide') for (const e of ['L', 'R']) side(e);
        else if (s === 'out') put(p, 'R', 0.16, 1.92, 0.22, 1, 0.1, -0.3, 0, 1, 0.1, -1, 0, 0);
        else if (s === 'bye') hail(p, 'R', 0, 0, 1);
        else if (s === 'safe')
          for (const e of ['L', 'R']) put(p, e, 0.3 + 0.3 * sin(t * 5), 0.95, 0.36, 0.8, -0.8, -0.2, 0.5, -0.4, 0.5, 0, -1, 0);
        else if (s === 'third')
          for (const e of ['L', 'R'])
            put(p, e, 0.26 + 0.1 * sin(t * 4), 1.55 + 0.22 * cos(t * 4), 0.42, 0.9, -0.8, -0.2, 0, 0.8, 0.5, -0.5, 0, 0);
      });
    },
  };
  // ---- those the computer plays. Made when they are first needed, then kept
  const PLAIN = LOOKS.map((_, i) => i).filter((i) => !LOOKS[i].parts.includes('pack')),
    WHITE = {
      f: 0,
      parts: ['Mface', 'Marm', 'Mformal', 'Mpyjama', 'Mlea', 'Mleasole', 'Hbuzz'],
      pal: { 1: ['#8f6549', 12], 2: ['#f1eee4', 3, 1], 3: ['#1b1c20', 1, 1], 4: ['#15100d', 0], 5: ['#17120f', 1], 6: '#12100e' },
      tall: 1,
    },
    men = new Map();
  let made = 0;
  function man(n) {
    let m = men.get(n);
    if (m) return m;
    if (made) return null; // one new body in a frame
    made = 1;
    const p = person({ ...(n === 'ump' ? WHITE : LOOKS[PLAIN[((typeof n === 'number' ? -n : 1) * 5) % PLAIN.length]]), mat: humanMat() }),
      g = new THREE.Group();
    p.seed = 1 + men.size * 1.3;
    g.add(p.g);
    g.rotation.order = 'YXZ';
    add(g);
    m = { p, g, n, u: null, v: 0, yaw: 0, sp: 0 };
    men.set(n, m);
    return m;
  }
  // puts one of them at (u, v), looking at (lu, lv); pose is what goes on top
  function stand(n, u, v, lu, lv, dt, t, cam, pose) {
    const m = man(n);
    if (!m) return null;
    const [x, z] = toWorld(G, u, v),
      jump = m.u == null || hypot(u - m.u, v - m.v) > 3,
      go = jump ? 0 : hypot(u - m.u, v - m.v) / max(dt, 1e-3);
    m.sp = mix(m.sp, go, min(1, dt * 10));
    let yaw = m.sp > 1.2 && !m.still ? yawOf(G, u - m.u, v - m.v) : yawOf(G, lu - u, lv - v);
    if (jump) m.yaw = yaw;
    m.yaw += wrap(yaw - m.yaw) * min(1, dt * 9);
    m.u = u;
    m.v = v;
    const y = ground(x, z) + 0.03,
      D = hypot(x - cam.position.x, z - cam.position.z);
    m.g.visible = true;
    m.g.position.set(x, y, z);
    m.g.rotation.set(0, m.yaw, 0);
    m.p.lod(D > 17);
    POSE.level(m.p);
    watch(m.p, 0, 0, dt);
    gait(m.p, x, y, z, m.yaw, dt, t, { floor: D < 34 ? (a, b) => ground(a, b) + 0.03 : null, lock: D < 34 });
    pose?.(m.p, m);
    m.seen = 1;
    return m;
  }
  const F = {
    POSE,
    men,
    marks,
    balls,
    aim,
    timing,
    land,
    fire,
    ring,
    path,
    stand,
    set,
    tone: (m, c) => m.material.color.set(c).multiplyScalar(BRIGHT),
    high,
    bats,
    root,
    get G() {
      return G;
    },
    get line() {
      return dots.count; // for the tests: how much of a path is drawn
    },
    // which ground is in use, or null
    stage(i) {
      const g = i == null ? null : GROUNDS[i];
      if (g === G) return;
      G = g;
      root.visible = !!g;
      for (const m of men.values()) ((m.g.visible = false), (m.u = null));
      for (const b of bats) b.removeFromParent();
      drawn = null;
      dots.count = 0;
      if (!g) return;
      for (const w of wickets) {
        set(w, w.e * S, 0);
        w.rotation.y = yawOf(G, 1, 0);
      }
      lay();
    },
    short(k) {
      if (G && rope?.k !== k) lay(k);
    },
    // big: giant stumps at the batter's end. T: seconds since they were hit, or null
    stumps(big, e, T) {
      for (const w of wickets) {
        const k = w.e > 0 && big ? [2.3, 1.6, 1.6] : [1, 1, 1],
          h = T != null && w.e === e ? max(0, T) : null;
        w.scale.set(...k);
        w.b.visible = h == null || h < 1.1;
        w.b.position.set(0, h == null ? 0 : h * 2.2 - 4.9 * h * h, h == null ? 0 : -h * 1.6 * e);
        w.b.rotation.x = h == null ? 0 : h * 9;
      }
    },
    // a ball at (u, v, y); it grows a little with distance, so that it is never lost
    ball(i, u, v, y, cam, show = true) {
      const b = balls[i];
      b.visible = show;
      if (!show) return;
      set(b, u, v, y + 0.03);
      const D = b.position.distanceTo(cam.position);
      b.scale.setScalar(clamp(D / (mobile ? 16 : 22), 1, 3.2));
      b.rotation.x += 0.3;
    },
    begin() {
      made = 0;
      nf = 0;
      for (const m of men.values()) m.seen = 0;
      for (const b of bats) b.visible = false;
    },
    end() {
      for (const m of men.values()) if (!m.seen) ((m.g.visible = false), (m.u = null));
      for (let i = nf; i < feet.length; i++) feet[i].visible = false;
      for (const b of bats) if (!b.visible) b.removeFromParent();
    },
    P,
  };
  return F;
}
