// You: on foot, on wheels, on animals, up trees and in the lakes. Bumps into everything in solid.js.
import * as THREE from 'three';
import { D, U, ground, buildingAt, lakeAt, X0, X1, Z0, Z1 } from './core.js';
import { person as body, bodyMat } from './bodies.js';
import { LOOKS } from './looks.js';
import { gait, ride, umbrella, watch, measure, ss, mix, clamp } from './motion.js';
import { shuffle, FALL, UP } from './fists.js';
import { party, dance, scoot, astride, swim, climb, perch, fall, vault, spring, hail, forget, over as onto } from './moves.js';
import { lit, rideOf, scooterOf, brolly } from './cast.js';
import { canter } from './beasts.js';
import { circle, each, gap, hit, near, movers } from './solid.js';
import { weedy, poolShut, poolOffer, poolDip, poolKeep, poolOver } from './lake.js';
import { floorAt, solidAt, inPlace, sightAt } from './inside.js';
import { Drive } from './cars.js';
const { sin, cos, min, max, abs, hypot, atan2, PI } = Math,
  TAU = PI * 2,
  wrap = (a) => atan2(sin(a), cos(a)),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// top speed, sprint, how fast it turns, gathers and loses speed, how much room it needs, where its ends are, eye height, camera distance
const KIND = {
  cycle: {
    top: 9.5,
    run: 15,
    turn: 3.6,
    up: 1.7,
    down: 1.3,
    room: 0.7,
    ends: [0.52, -0.52],
    r: 0.26,
    eye: 1.58,
    ahead: -0.12,
    zoom: 5.6,
    off: 0.72,
  },
  scooter: {
    top: 10.5,
    run: 17,
    turn: 2.9,
    up: 1.1,
    down: 1.5,
    room: 0.75,
    ends: [0.58, -0.62],
    r: 0.3,
    eye: 1.46,
    ahead: -0.12,
    zoom: 5.6,
    off: 0.78,
  },
  cow: {
    top: 1.9,
    run: 6.5,
    turn: 1.8,
    up: 2,
    down: 2.4,
    room: 0.95,
    indoor: 0.42, // she fits through doors and climbs stairs
    ends: [0.85, 0.1, -0.62],
    r: 0.3,
    eye: 2.12,
    ahead: -0.02,
    zoom: 6.6,
    off: 0.95,
    y: 1.28,
    z: -0.1,
    w: 0.33,
    dy: 0.62,
    fz: 0.16,
    out: 0.85,
    hold: [0.1, 1.46, 0.42],
    lean: 0.12,
  },
  dog: {
    top: 2.8,
    run: 8.5,
    turn: 4,
    up: 3,
    down: 4,
    room: 0.6,
    ends: [0.28, -0.18],
    r: 0.26,
    eye: 1.28,
    ahead: -0.1,
    zoom: 4.6,
    off: 0.6,
    y: 0.535,
    z: -0.1,
    w: 0.25,
    dy: 0.135,
    fz: 0.3,
    out: 0.75,
    hold: [0.07, 0.7, 0.42],
    lean: 0.42,
    tuck: [0.3, -0.02],
  },
  leopard: {
    top: 3.2,
    run: 15,
    turn: 3.4,
    up: 1.8,
    down: 3,
    room: 0.8,
    ends: [0.5, -0.4],
    r: 0.26,
    eye: 1.42,
    ahead: -0.05,
    zoom: 5.4,
    off: 0.7,
    y: 0.69,
    z: -0.12,
    w: 0.24,
    dy: 0.15,
    fz: 0.22,
    out: 0.8,
    hold: [0.09, 0.8, 0.5],
    lean: 0.36,
    tuck: [0.36, -0.12],
  },
  croc: {
    top: 3.2,
    run: 7.5,
    turn: 2.3,
    up: 1.8,
    down: 1.2,
    room: 0.9,
    ends: [0.95, 0, -0.95],
    r: 0.3,
    eye: 0.98,
    ahead: 0,
    zoom: 5.2,
    off: 0.8,
    wet: 1,
    y: 0.135,
    z: 0,
    w: 0.36,
    dy: -0.12,
    fz: 0.34,
    out: 0.9,
    hold: [0.13, 0.17, 0.52],
    lean: 0.2,
  },
};
export function makePlayer(scene, { trees, parked, lake }) {
  const own = bodyMat(undefined, {}, { solid: 1 }),
    fp = { value: 0 },
    bag = { value: 0 };
  {
    const f = own.onBeforeCompile;
    own.onBeforeCompile = (s) => {
      f(s);
      s.uniforms.uFp = fp;
      s.uniforms.uBag = bag;
      s.fragmentShader = s.fragmentShader.replace(
        'void main() {',
        'uniform float uFp,uBag;\nvoid main() {\nif(uBag>.5&&(vI==7||vI==8))discard;if(uFp>.5&&(abs(vR.x)<(uFp>1.5?.255:.375)||vR.y<.7))discard;',
      );
    };
  } // through your own eyes only the hands stay
  const pp = body({ ...LOOKS[0], mat: own }),
    mine = lit({}, { solid: 1 }),
    RED = '#c0392b';
  const um = brolly('#1c5a9c');
  const G = new THREE.Group();
  G.rotation.order = 'YXZ';
  pp.seed = 3;
  G.add(pp.g, um);
  G.visible = false;
  const L1 = (o) => o.traverse((q) => q.layers.set(1));
  L1(G);
  scene.add(G);
  const P = {
    P_: 1,
    x: 228,
    z: 150,
    y: 0,
    yaw: 0,
    v: 0,
    cy: 0,
    cp: 0.16,
    ph: 0,
    t: 0,
    g: G,
    pp,
    free: 0,
    dist: 5,
    fp: true,
    on: null,
    tree: null,
    air: null,
    wet: false,
    weed: 0,
    sw: null,
    KIND,
    ko: null,
    boost: 0,
    fight: null,
    kick: { p: 0, y: 0, r: 0 },
  };
  {
    const T = D.tree;
    for (let i = 0; i < T.length; i += 3) circle(T[i] / 10, T[i + 1] / 10, 0.14 + ((T[i + 2] & 511) / 10) * 0.016, i / 3);
  }
  P.near = near;
  // ---- where you can stand
  const edge = (x, z) => x < X0 + 15 || x > X1 - 15 || z < Z0 + 15 || z > Z1 - 15,
    wall = (x, z) => !!buildingAt(x, z) || edge(x, z) || !!lakeAt(x, z),
    RING = Array.from({ length: 10 }, (_, i) => [cos(i * 0.6283), sin(i * 0.6283)]);
  const count = (f, x, z, r) => {
    if (f(x, z)) return 0;
    let n = 1;
    for (const [a, b] of RING) if (!f(x + a * r, z + b * r)) n++;
    return n;
  }; // 11 = clear all round
  P.room = (x, z, r) => count(wall, x, z, r);
  const shut = (x, z) => {
      const q = poolShut(P, x, z);
      if (q != null) return q || edge(x, z);
      const K = P.on?.K;
      // whatever floats has the lake bed far below it: that is no ledge
      if (
        edge(x, z) ||
        (K
          ? (buildingAt(x, z) && !(K.indoor && buildingAt(x, z).open)) || solidAt(x, z, K.wet ? null : P.y)
          : solidAt(x, z, P.wet || P.air || P.tree ? null : P.y))
      )
        return true;
      if (!K) return false;
      const w = lakeAt(x, z),
        d = w ? w.lvl - ground(x, z) - 0.16 : -1;
      return K.wet ? d < 0.3 : d > 0.35;
    },
    open = (x, z, r) => count(shut, x, z, r); // walkers may go into the water, wheels and hooves may not
  const reset = () => {
    P.up = P.vy = 0;
    P.tree = P.air = P.ko = null;
    P.wet = false;
    P.v = 0;
    P.sw = null;
    pp.g.position.set(0, 0, 0);
    pp.g.rotation.set(0, 0, 0);
    G.rotation.set(0, P.yaw, 0);
  };
  P.place = (x, z, face, at) => {
    if (at) {
      P.x = x;
      P.z = z;
      P.cy = P.yaw = at.yaw;
      reset();
      P.y = at.y;
      P.show();
      return;
    }
    for (const [need, far] of face === null
      ? [
          [6, 45],
          [3, 45],
          [1.7, 90],
          [0.75, 90],
        ]
      : [
          [1.7, 90],
          [0.75, 90],
        ])
      for (let r = 0; r < far; r += 1.5)
        for (let a = 0; a < 6.28; a += 0.45) {
          const X = x + cos(a) * r,
            Z = z + sin(a) * r;
          if (P.room(X, Z, need) === 11 && !near(X, Z, need === 1.7 ? 1.4 : 0.6)) {
            P.x = X;
            P.z = Z;
            if (face && hypot(face.x - X, face.z - Z) > 1) P.cy = P.yaw = atan2(face.x - X, face.z - Z);
            reset();
            P.y = ground(X, Z) + 0.16;
            P.show();
            return;
          }
        }
  };
  const tidy = (x, z) => {
    for (let r = 0; r < 24; r += 0.5)
      for (let a = 0; a < 6.28; a += 0.52) {
        const X = x + cos(a) * r,
          Z = z + sin(a) * r;
        if (open(X, Z, 0.55) === 11 && !near(X, Z, 0.32) && !poolKeep(P, X, Z)) return [X, Z];
      }
    return [x, z];
  };
  // is there a wall or a fence on the straight line between two spots? Nobody gets off a cycle or out of a car through one
  const behind = (x0, z0, x, z) => {
    const n = Math.ceil(hypot(x - x0, z - z0) / 0.06);
    let r = false;
    for (let i = 1; i < n && !r; i++) {
      const X = x0 + ((x - x0) * i) / n,
        Z = z0 + ((z - z0) * i) / n;
      each(
        X,
        Z,
        (q) => {
          if (!r && q.hl && (q.y1 !== undefined || q.wall) && gap(q, X, Z) < 0.02) r = true;
        },
        P.y,
      );
    }
    return r;
  };
  P.look = () => {
    // turn towards the most open direction, so you never start with your nose against a wall
    let b = -1,
      B = P.cy;
    for (let i = 0; i < 24; i++) {
      const a = P.cy + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262;
      let t = 1;
      for (; t < 60; t += 1.5) if ([-0.42, -0.2, 0, 0.2, 0.42].some((e) => buildingAt(P.x + sin(a + e) * t, P.z + cos(a + e) * t))) break;
      if (t >= 60 && lakeAt(P.x + sin(a) * 60, P.z + cos(a) * 60)) t += 25;
      const s =
        min(t, 85) -
        abs(a - P.cy) * 3.2 -
        (near(P.x + sin(a) * 3, P.z + cos(a) * 3, 0.9) ? 14 : 0) -
        (near(P.x + sin(a) * 7, P.z + cos(a) * 7, 1) ? 6 : 0);
      if (s > b) {
        b = s;
        B = a;
      }
    }
    P.cy = P.yaw = B;
  };
  const floorP = (x, z) => floorAt(x, z, P.y),
    tread = (x, z) => floorAt(x, z, P.y, true);
  P.tread = tread;
  // ---- jumping. The feet leave the ground, but P.y stays on it, so walls, steps and people count as before
  const HOP = { foot: 4.7, cycle: 2.9, scooter: 2.5, cow: 2.9, dog: 4, leopard: 5.8 };
  P.up = P.vy = 0;
  P.hop = () => {
    if (P.up > 0 || P.air || P.tree || P.ko || P.wet || P.fight?.busy) return false;
    const v = HOP[P.on ? P.on.k : 'foot'];
    if (!v) return false;
    P.vy = P.moon ? v * 1.35 : v;
    P.up = 0.001;
    P.hopT = 0;
    return true;
  };
  const hopping = (dt) => {
    P.land = max(0, (P.land || 0) - dt * 5);
    if (!P.up) return;
    P.hopT += dt;
    P.vy -= (P.moon ? 2.1 : 11.5) * dt;
    P.up += P.vy * dt;
    // moon jumps go high enough to meet a ceiling
    if (P.moon && P.up > 0.9 && sightAt(P.x, P.y + P.up + 1.9, P.z)) {
      P.vy = min(P.vy, -0.5);
      P.up = max(0.001, P.up - 6 * dt);
    }
    if (P.up <= 0) {
      P.up = P.vy = 0;
      P.land = 1;
    }
  };
  P.show = () => {
    G.position.set(P.x, P.y + P.up, P.z);
    G.rotation.set(P.on ? P.pitch || 0 : 0, P.yaw, 0);
  };
  P.hide = (v) => {
    P.on?.d?.inside(v);
    const h = v && (P.on || P.wet || (P.tree && !P.tree.sit) || P.ko || P.fight?.busy);
    fp.value = h ? (P.fight?.busy && !P.on && !P.wet ? 2 : 1) : 0;
    own.colorWrite = own.depthWrite = !v || !!h;
  }; // the body still casts a shadow while you look through its eyes
  // ---- poses melt into each other
  const BN = Object.values(pp.b),
    old = BN.map(() => new THREE.Quaternion()),
    oh = V(),
    og = V();
  let fd = 0,
    FD = 1;
  const fade = (s = 0.35) => {
      BN.forEach((b, i) => old[i].copy(b.quaternion));
      oh.copy(pp.b.hips.position);
      og.copy(pp.g.position);
      fd = FD = s;
    },
    blend = (dt) => {
      if (fd <= 0) return;
      fd -= dt;
      const k = ss(0, 1, 1 - fd / FD);
      BN.forEach((b, i) => b.quaternion.copy(old[i].slerp(b.quaternion, k)));
      pp.b.hips.position.lerpVectors(oh, pp.b.hips.position, k);
    };
  P.fade = fade;
  // somebody else's clothes, or somebody else altogether. Everybody holds on to pp, so it stays and gets new insides
  P.look_ = 0;
  P.wear = (n) => {
    if (n === P.look_ || !LOOKS[n]) return;
    P.look_ = n;
    const at = pp.g.parent,
      q = body({ ...LOOKS[n], mat: own });
    q.g.position.copy(pp.g.position);
    q.g.rotation.copy(pp.g.rotation);
    at?.remove(pp.g);
    pp.m.forEach((m) => m.geometry.dispose());
    q.b.head.scale.copy(pp.b.head.scale);
    Object.assign(pp, q);
    delete pp.mo;
    forget(pp);
    measure(pp);
    BN.splice(0, BN.length, ...Object.values(pp.b));
    fd = 0;
    L1(pp.g);
    at?.add(pp.g);
  };
  P.floor = floorP;
  P.nudge = (dx, dz) => {
    const r = inPlace(P.x, P.z) ? 0.34 : 0.5,
      n = min(11, open(P.x, P.z, r));
    for (const [a, b] of [
      [1, 1],
      [1, 0],
      [0, 1],
    ]) {
      const x = P.x + dx * a,
        z = P.z + dz * b;
      if (open(x, z, r) >= n) {
        P.x = x;
        P.z = z;
        return;
      }
    }
  };
  // ---- bumping into things. Everything pushes you out along the shortest way, so nothing can hold you
  const pass = new Set(),
    FOOT = [0];
  function bump(dt) {
    const M = P.on,
      r = M ? M.K.r : 0.3,
      E = M ? M.K.ends : FOOT,
      s = sin(P.yaw),
      c = cos(P.yaw),
      R = M ? (M.K.indoor && inPlace(P.x, P.z) ? M.K.indoor : M.K.room) : P.wet ? 0.5 : inPlace(P.x, P.z) ? 0.34 : 0.55;
    let imp = 0;
    for (const e of E) {
      const go = (q) => {
        const d = gap(q, P.x + s * e, P.z + c * e) - r;
        if (d >= 0) {
          pass.size && pass.delete(q.o || q);
          return;
        }
        if (pass.has(q.o || q)) return;
        const hx = hit.x,
          hz = hit.z,
          x = P.x - hx * d,
          z = P.z - hz * d;
        if (open(x, z, R) >= min(11, open(P.x, P.z, R))) {
          P.x = x;
          P.z = z;
        }
        imp = max(imp, -(hx * s + hz * c) * (q.v ? 1 - min(1, (max(0, q.s * s + q.c * c) * q.v) / max(0.5, P.v)) : 1));
      };
      // on a stair her front hooves are higher than her back ones
      const up = M && M.K.indoor && inPlace(P.x, P.z);
      each(P.x, P.z, go, up ? floorAt(P.x + s * e, P.z + c * e, floorAt(P.x + s * e * 0.5, P.z + c * e * 0.5, P.y)) : P.y);
      for (const q of movers) if (q.o !== P && abs(q.x - P.x) < 9 && abs(q.z - P.z) < 9 && !(abs(q.y - P.y) > 1.7)) go(q);
    }
    if (imp > 0.12) P.v *= 1 - min(1, imp * 1.15) * min(1, dt * (M ? 16 : 8));
    P.hit = imp;
  }
  // ---- getting on and off
  const OWN = () => {
    const g = rideOf(RED, mine);
    L1(g.g);
    return g;
  };
  let ownC = null,
    left = null;
  // cars: in on the right-hand side, out wherever there is room
  P.drive = (c) => {
    if (P.tree || P.air || P.wet || P.ko) return false;
    const d = new Drive(c, P);
    P.on = { k: 'car', K: d.K, d };
    P.sw = null;
    P.pitch = 0;
    P.yaw = P.cy = c.yaw;
    um.visible = false;
    bag.value = 1;
    pass.clear();
    fd = 0;
    d.seat(pp);
    d.tick(1e-4, 0, 0, false, false, false);
    P.eyeY = P.y + 1.2;
    P.show();
    return true;
  };
  const getOut = (M) => {
    const c = M.d.end(),
      s = sin(c.yaw),
      k = cos(c.yaw),
      w = c.T.W / 2 + 0.46,
      zs = M.d.A.zs + 0.15;
    G.add(pp.g);
    P.on = null;
    reset();
    P.y = c.y;
    P.yaw = c.yaw;
    let ok = false;
    for (const [u, v] of [
      [-w, zs],
      [-w, zs - 0.9],
      [-w, zs + 0.8],
      [w, zs],
      [w, zs - 0.9],
      [w, zs + 0.8],
      [0, -c.T.L / 2 - 0.6],
      [0, c.T.L / 2 + 0.6],
      [-w - 0.5, zs],
      [w + 0.5, zs],
    ]) {
      const X = c.x + u * k + v * s,
        Z = c.z - u * s + v * k;
      if (open(X, Z, 0.45) === 11 && !near(X, Z, 0.31) && !poolKeep(P, X, Z, 1) && !behind(c.x, c.z, X, Z)) {
        P.x = X;
        P.z = Z;
        ok = true;
        break;
      }
    }
    if (!ok) {
      poolKeep(P, 0, 0, 1);
      [P.x, P.z] = tidy(c.x, c.z);
    }
    P.byCar = false;
    pass.clear();
    P.y = floorP(P.x, P.z);
    fade();
    P.show();
  };
  P.mount = (k, o) => {
    if (k === 'car') return P.drive(o.c);
    const K = KIND[k],
      M = { k, K, ph: 0, down: 1, ...o };
    if (P.tree || P.air || (P.wet && k !== 'croc')) return false;
    P.on = M;
    P.wet = false;
    P.ko = null;
    if (k === 'cycle' || k === 'scooter') {
      if (!M.m) {
        if (M.color) {
          M.m = k === 'cycle' ? rideOf(M.color, mine) : scooterOf(M.color, mine);
        } else {
          M.own = 1;
          M.color = RED;
          M.m = ownC || (ownC = OWN());
          if (left) {
            if (!left.gone) {
              P.onTake?.(left);
              parked.cycle.take(left);
            }
            left = null;
          }
        }
      }
      L1(M.m.g);
      M.m.g.position.set(0, 0, 0);
      M.m.g.rotation.set(0, 0, 0);
      G.add(M.m.g);
      M.m.g.visible = true;
    } else {
      const a = M.a;
      a.rid = true;
      a.g.visible = true;
      a.g.position.set(0, 0, 0);
      a.g.rotation.set(0, 0, 0);
      G.add(a.g);
      M.bob = 0;
    }
    if (o?.x != null) {
      P.x = o.x;
      P.z = o.z;
      P.cy += clamp(wrap(o.yaw - P.cy), -1.2, 1.2);
      P.yaw = o.yaw;
    }
    P.v = min(o?.v || 0, 4);
    P.y = k === 'croc' ? (lakeAt(P.x, P.z)?.lvl ?? P.y) : floorP(P.x, P.z);
    P.pitch = 0;
    um.visible = false;
    pass.clear();
    const s = sin(P.yaw),
      c = cos(P.yaw);
    for (const e of K.ends) {
      const f = (q) => {
        if (gap(q, P.x + s * e, P.z + c * e) < K.r) pass.add(q.o || q);
      };
      each(P.x, P.z, f);
      movers.forEach(f);
    }
    fade();
    P.show();
    return true;
  };
  P.leave = () => {
    const M = P.on;
    if (!M) return;
    if (M.k === 'car') return getOut(M);
    const K = M.K,
      yaw = P.yaw,
      x = P.x,
      z = P.z;
    G.remove(M.m ? M.m.g : M.a.g);
    P.on = null;
    reset();
    if (M.m) {
      const q = parked[M.k].add(x, z, yaw, new THREE.Color(M.color));
      P.onPark?.(q);
      if (M.own) left = q;
    } else {
      M.a.rid = false;
      scene.add(M.a.g);
      M.a.g.position.set(x, M.k === 'croc' || (K.indoor && inPlace(x, z)) ? P.y : ground(x, z), z);
      M.a.g.rotation.set(0, yaw, 0);
      M.a.settle(x, z, yaw);
    }
    const s = sin(yaw),
      c = cos(yaw);
    let ok = false;
    for (const [u, v] of [
      [1, 0],
      [-1, 0],
      [1, -0.7],
      [-1, -0.7],
      [1, 0.7],
      [-1, 0.7],
      [0, -2],
      [0, 2],
    ]) {
      const X = x + (c * u + s * v) * K.off,
        Z = z + (-s * u + c * v) * K.off;
      if (open(X, Z, 0.5) === 11 && !near(X, Z, 0.31) && !poolKeep(P, X, Z) && !behind(x, z, X, Z)) {
        P.x = X;
        P.z = Z;
        ok = true;
        break;
      }
    }
    if (!ok) [P.x, P.z] = tidy(x, z);
    P.v = 0;
    pass.clear();
    if (M.a) pass.add(M.a);
    const w = lakeAt(P.x, P.z);
    P.y = w && w.lvl - floorP(P.x, P.z) > 1.2 ? w.lvl - 1.42 : floorP(P.x, P.z);
    fade();
    P.show();
  };
  // ---- trees
  const way = (i) => {
    const M = trees.M,
      j = i * 8,
      U = trees.models[0][M[j + 6]].userData;
    if (!U.name) return null;
    const X = M[j],
      Y = M[j + 1],
      Z = M[j + 2],
      a = M[j + 3],
      w = M[j + 4],
      f = M[j + 5],
      c = cos(a),
      s = sin(a);
    let best = null;
    for (const y of U.ways) {
      const p = y.p.map((q) => ({ x: X + q[0] * w * c + q[2] * w * s, y: Y + q[1] * f, z: Z - q[0] * w * s + q[2] * w * c, r: q[3] * w }));
      if (
        p.some((q) => {
          const b = buildingAt(q.x, q.z);
          return b && b.top > q.y - 1.2;
        })
      )
        continue;
      p[0] = { ...p[1], y: Y + 0.05, x: p[0].x + (p[1].x - p[0].x) * 0.5, z: p[0].z + (p[1].z - p[0].z) * 0.5, r: p[1].r * 1.1 };
      const L = [0];
      for (let k = 1; k < p.length; k++) L.push(L[k - 1] + hypot(p[k].x - p[k - 1].x, p[k].y - p[k - 1].y, p[k].z - p[k - 1].z));
      const n = y.n - 1,
        e = p[p.length - 1],
        q = p[n],
        tl = L[n],
        end = U.palm ? L[L.length - 1] * 0.93 - 1.5 : tl + (L[L.length - 1] - tl) * 0.74,
        hx = e.x - q.x,
        hz = e.z - q.z,
        hl = hypot(hx, hz) || 1,
        o = { p, L, tl, end, palm: U.palm, name: U.name, hx: hx / hl, hz: hz / hl, rise: (e.y - q.y) / hl };
      if (end < 2.6 || p[1].r < 0.1) continue;
      const at = pt(o, end + (U.palm ? 1.5 : 0));
      if (at.y - Y < 3) continue;
      let sc = at.r * 14 - o.rise * 1.2;
      for (let k = 0; k < 3; k++) {
        const t = 6 + k * 8;
        if (!buildingAt(at.x + o.hz * t, at.z - o.hx * t) && !buildingAt(at.x - o.hz * t, at.z + o.hx * t)) sc += 0.6;
      }
      if (!best || sc > best.sc) {
        o.sc = sc;
        best = o;
      }
    }
    return best;
  };
  const pt = (o, s) => {
    let k = 1;
    while (k < o.L.length - 1 && s > o.L[k]) k++;
    const t = clamp((s - o.L[k - 1]) / (o.L[k] - o.L[k - 1] || 1), 0, 1),
      a = o.p[k - 1],
      b = o.p[k];
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), r: mix(a.r, b.r, t) };
  };
  P.way = way;
  const ux = V(),
    uy = V(),
    uz = V(),
    un = V(),
    m4 = new THREE.Matrix4(),
    eye = V(),
    pq = new THREE.Quaternion();
  P.climb = (i, o) => {
    const a = o.p[1];
    P.tree = Object.assign(o, { i, s: 0.12, ph: 0, sit: 0, az: atan2(P.x - a.x, P.z - a.z), to: o.palm ? null : atan2(-o.hx, -o.hz) });
    P.v = 0;
    um.visible = false;
    fade(0.4);
    pq.copy(G.quaternion);
    P.tb = 1;
  };
  function up(dt, iz, run, ix) {
    const Q = P.tree;
    P.v = 0;
    P.sw = null;
    P.tb = max(0, P.tb - dt * 2.6);
    if (Q.sit) {
      if (iz < -0.2) {
        Q.sit = 0;
        fade(0.45);
        P.tb = 1;
        pq.copy(G.quaternion);
        og.copy(G.position);
      }
    } else {
      const v = iz * (run ? 1.9 : 1.05);
      Q.s += v * dt;
      Q.ph += ((v * dt) / 0.6) * TAU;
      Q.mv = mix(Q.mv || 0, abs(iz) > 0.1 ? 1 : 0, min(1, dt * 6));
      if (Q.s <= 0.05 && iz < -0.1) {
        const [x, z] = tidy(P.x, P.z);
        P.x = x;
        P.z = z;
        P.tree = null;
        P.y = floorP(x, z);
        P.yaw = G.rotation.y;
        fade();
        return P.show();
      }
      Q.s = max(0.05, Q.s);
      if (Q.s >= Q.end) {
        Q.s = Q.end;
        if (!Q.palm && !Q.sit) {
          Q.sit = 1;
          fade(0.55);
          P.tb = 1;
          pq.copy(G.quaternion);
          og.copy(G.position);
          seat(Q);
        }
      }
    }
    if (Q.sit) {
      m4.makeRotationY(Q.yaw);
      G.quaternion.setFromRotationMatrix(m4);
      P.x = Q.sx;
      P.z = Q.sz;
      P.y = Q.sy - 0.46;
      perch(pp, P.t, Q.hand, 0.3 * Q.rise);
      eye.set(Q.sx + sin(Q.yaw) * 0.1, Q.sy + 0.8, Q.sz + cos(Q.yaw) * 0.1);
    } else {
      const A = pt(Q, Q.s),
        B = pt(Q, Q.s + 1.3),
        R = pt(Q, Q.s + 0.8).r,
        az = Q.to == null ? Q.az : Q.az + wrap(Q.to - Q.az) * ss(0.2, max(0.9, Q.tl - 0.5), Q.s);
      uy.set(B.x - A.x, B.y - A.y, B.z - A.z).normalize();
      un.set(sin(az), 0, cos(az))
        .addScaledVector(uy, -(sin(az) * uy.x + cos(az) * uy.z))
        .normalize();
      uz.copy(un).negate();
      ux.crossVectors(uy, uz);
      G.quaternion.setFromRotationMatrix(m4.makeBasis(ux, uy, uz));
      const Dd = R + 0.25;
      P.x = A.x + un.x * Dd;
      P.y = A.y + un.y * Dd;
      P.z = A.z + un.z * Dd;
      P.yaw = atan2(uz.x, uz.z);
      Q.n = [un.x, un.z];
      climb(pp, { ph: Q.ph, r: R, D: Dd, move: Q.mv, look: 0.5 * sin(P.t * 0.6) * (1 - Q.mv) });
      eye.set(P.x, P.y, P.z).addScaledVector(uy, 1.55).addScaledVector(un, 0.04);
    }
    G.position.set(P.x, P.y, P.z);
    if (P.tb > 0) {
      const k = ss(0, 1, 1 - P.tb);
      G.quaternion.copy(pq.clone().slerp(G.quaternion, k));
    }
    blend(dt);
  }
  const seat = (Q) => {
    const e = pt(Q, Q.end),
      c = 1 / hypot(1, Q.rise);
    Q.sx = e.x - Q.hx * Q.rise * c * e.r;
    Q.sz = e.z - Q.hz * Q.rise * c * e.r;
    Q.sy = e.y + c * e.r;
    let b = -1;
    for (const s of [1, -1]) {
      const fx = Q.hz * s,
        fz = -Q.hx * s;
      let t = 2;
      for (; t < 70; t += 2) {
        const q = buildingAt(e.x + fx * t, e.z + fz * t);
        if (q && q.top > e.y) break;
      }
      if (lakeAt(e.x + fx * 60, e.z + fz * 60)) t += 30;
      if (t > b) {
        b = t;
        Q.yaw = atan2(fx, fz);
      }
    }
    Q.hand = cos(Q.yaw) * Q.hx - sin(Q.yaw) * Q.hz > 0 ? 'L' : 'R';
    P.yaw = Q.yaw;
    P.cy = Q.yaw;
    P.cp = 0.08;
    P.free = 0;
  };
  P.jump = () => {
    const Q = P.tree;
    if (!Q) return;
    const n = Q.sit ? [sin(Q.yaw), cos(Q.yaw)] : Q.n || [0, 1];
    P.air = { x: n[0] * 1.9, y: 1.5, z: n[1] * 1.9 };
    P.tree = null;
    P.yaw = atan2(n[0], n[1]);
    P.cy = P.yaw;
    fade(0.2);
  };
  // over the campus wall: land on the far side if there is room
  const over = (q) => {
    const d = gap(q, P.x, P.z),
      nx = -hit.x,
      nz = -hit.z,
      top = ground(q.x, q.z) + 1.92;
    for (const far of [0.95, 1.4, 2])
      for (const s of [0, 0.8, -0.8]) {
        const x = P.x + nx * (d + 0.5 + far) + nz * s,
          z = P.z + nz * (d + 0.5 + far) - nx * s;
        if (open(x, z, 0.45) === 11 && !near(x, z, 0.33))
          return () => {
            const w = lakeAt(x, z),
              y1 = w && w.lvl - floorP(x, z) > 1.28 ? w.lvl - 1.42 : floorP(x, z),
              yaw = atan2(x - P.x, z - P.z);
            P.wet = false;
            bag.value = 0;
            P.yaw = yaw;
            P.cy = yaw;
            P.v = 0;
            fade(0.25);
            P.air = { hop: 1, u: 0, x0: P.x, y0: P.y, z0: P.z, x1: x, y1, z1: z, D: d + 0.25, L: hypot(x - P.x, z - P.z), top };
          };
      }
    return null;
  };
  function leap(dt) {
    const A = P.air;
    A.u = min(1, A.u + dt / 1.15);
    const u = A.u,
      k = u * 0.35 + 0.65 * ss(0.12, 0.92, u),
      mid = (A.y0 + A.y1) / 2,
      pk = max(A.y0, A.y1, A.top - 0.52);
    P.x = mix(A.x0, A.x1, k);
    P.z = mix(A.z0, A.z1, k);
    const b = clamp((u - 0.1) / 0.84, 0, 1);
    P.y = mix(A.y0, A.y1, ss(0.1, 0.95, u)) + (pk - mid) * 4 * b * (1 - b);
    vault(pp, u, A.top - P.y, A.D - k * A.L);
    G.quaternion.identity();
    P.show();
    P.eyeY = P.y + 1.6 - 0.35 * sin(Math.PI * u);
    if (u >= 1) {
      P.air = null;
      fade(0.35);
    }
    blend(dt);
  }
  function drop(dt) {
    const A = P.air;
    if (A.hop) return leap(dt);
    A.y -= 9.8 * dt;
    const x = P.x + A.x * dt,
      z = P.z + A.z * dt;
    if (shut(x, z)) A.x = A.z = 0;
    else {
      P.x = x;
      P.z = z;
    }
    P.y += A.y * dt;
    const w = lakeAt(P.x, P.z),
      f = floorP(P.x, P.z);
    fall(pp, P.t);
    G.quaternion.identity();
    P.show();
    if (w && w.lvl - f > 1.2) {
      if (P.y < w.lvl - 1) {
        lake.spray(P.x, w.lvl, P.z, 60, 3.4);
        P.air = null;
        P.wet = true;
        P.sk = 0;
        fade(0.4);
      }
    } else if (P.y <= f) {
      P.y = f;
      P.air = null;
      const [X, Z] = tidy(P.x, P.z);
      P.x = X;
      P.z = Z;
      fade(0.45);
      P.y = floorP(X, Z);
    }
    P.eyeY = P.y + 1.6;
    blend(dt);
  }
  // ---- one step
  P.step = (dt, ix, iz, run, rain, view) => {
    // ix right, iz ahead, relative to where the camera looks
    P.t += dt;
    if (P.tree) return up(dt, iz, run, ix);
    if (P.air) return drop(dt);
    if (P.ko) {
      P.v = 0;
      P.amp = 0;
      P.sw = null;
      P.idle = 0;
      um.visible = false;
      P.fight.ko(dt);
      bump(dt);
      P.eyeY = P.y + 1.6;
      return blend(dt);
    }
    if (P.on?.k === 'car') {
      const d = P.on.d;
      d.tick(dt, ix, iz, run, U.uWet.value > 0.3, P.hb);
      P.lean = P.amp = P.idle = 0;
      P.eyeY = P.y + 1.2;
      P.show();
      if (d.stop === 2) {
        P.leave();
        P.out = 1;
      }
      return;
    }
    const M = P.on,
      K = M?.K,
      w = lakeAt(P.x, P.z),
      dep = w ? w.lvl - floorP(P.x, P.z) : -1,
      wet = !M && dep > (P.wet ? (w.own ? 1.2 : 1.05) : 1.28);
    bag.value = wet ? 1 : 0;
    if (wet !== P.wet) {
      P.wet = wet;
      fade(0.5);
      if (wet) {
        P.sk = 0;
        P.sc = 0;
        P.sp = 0;
        lake.spray(P.x + sin(P.yaw) * 0.4, w.lvl, P.z + cos(P.yaw) * 0.4, P.v > 3 ? 50 : 22, P.v > 3 ? 3 : 1.7);
      }
    }
    let m = min(1, hypot(ix, iz));
    const brake = M && iz < -0.1 && P.v > 1.2;
    if (brake) m = 0;
    const fk = P.fight ? P.fight.before(dt) : 1,
      B = !M && !wet && P.fight?.busy;
    if (!M && !wet) m *= fk;
    P.wt = (P.wt || 0) - dt;
    if (wet && P.wt < 0) {
      P.wt = 0.12;
      P.weed += (weedy(P.x + sin(P.yaw) * 0.8, P.z + cos(P.yaw) * 0.8) - P.weed) * 0.35;
    }
    if (!wet) P.weed = 0;
    const wade = !M && dep > 0 ? clamp(dep / 1.25, 0, 1) : 0,
      top = M ? (run ? K.run : K.top) : wet ? (run ? 3.1 : 1.7) * (1 - 0.4 * P.weed) : (run ? 6 : 1.9) * (1 - 0.62 * wade),
      fast = (!M && P.boost) || (P.nitro && !(K?.indoor && inPlace(P.x, P.z)) ? 1.8 : 1); // boost: in cricket, where nitro would not be fair
    if (m > 0.08) {
      const dx = sin(view) * iz - cos(view) * ix,
        dz = cos(view) * iz + sin(view) * ix,
        d = wrap(atan2(dx, dz) - P.yaw);
      P.yaw += d * min(1, dt * (M ? K.turn : wet ? 2.6 : P.v > 3 ? 7 : 10));
      P.lean = clamp(-d * 0.4, -0.3, 0.3);
    } else P.lean = 0;
    P.v +=
      (top * fast * (m > 0.08 ? m : 0) - P.v) *
      min(1, dt * (M ? (m > 0.08 ? K.up : brake ? 3.4 : K.down) : wet ? 1.5 : m <= 0.08 ? 7 : P.v > 1.6 ? 3.6 : 6.5));
    if (m <= 0.08 && !wet) P.v = max(0, P.v - dt * (M ? 0.8 : 1.6));
    const r = M ? (K.indoor && inPlace(P.x, P.z) ? K.indoor : K.room) : wet ? 0.5 : inPlace(P.x, P.z) ? 0.34 : 0.55,
      cuts = P.nitro ? 1 + Math.floor((P.v * dt) / 0.3) : 1, // short steps, so that speed does not carry you through a wall
      s = (P.v * dt) / cuts;
    for (let n = 0; n < cuts && P.v > 0.02; n++) {
      const R0 = open(P.x, P.z, r);
      let ok = false;
      for (const t of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15, 1.45, -1.45]) {
        const c = cos(t),
          x = P.x + sin(P.yaw + t) * s * c,
          z = P.z + cos(P.yaw + t) * s * c,
          q = open(x, z, r);
        if (q === 11 || (q > 0 && q >= R0 && R0 < 11)) {
          P.x = x;
          P.z = z;
          ok = true;
          if (t) P.v *= 1 - min(1, dt * abs(t) * 1.6);
          break;
        }
      }
      if (!ok) P.v *= 0.3;
    }
    bump(dt);
    const lk = lakeAt(P.x, P.z),
      fl = floorP(P.x, P.z),
      gy = M && K.wet ? (lk ? lk.lvl - 0.02 : P.y) : wet && lk ? lk.lvl - 1.42 : fl;
    P.y += (gy - P.y) * min(1, dt * (wet ? 6 : 14));
    if (wet || (M && K.wet)) P.up = P.vy = 0;
    else hopping(dt);
    if (M) {
      const e = 0.6,
        pi = K.wet
          ? 0
          : -atan2(ground(P.x + sin(P.yaw) * e, P.z + cos(P.yaw) * e) - ground(P.x - sin(P.yaw) * e, P.z - cos(P.yaw) * e), 2 * e);
      P.pitch = mix(P.pitch || 0, clamp(pi, -0.45, 0.45), min(1, dt * 8));
    }
    P.show();
    P.sw =
      lk && (wet || (M && K.wet) || (dep > 0.15 && !M))
        ? {
            x: P.x + sin(P.yaw) * (wet ? 0.25 : 0),
            z: P.z + cos(P.yaw) * (wet ? 0.25 : 0),
            k: M ? 0.9 : wet ? min(1, 0.55 + 0.22 * P.v) : 0.4 * min(1, 0.3 + P.v),
          }
        : null;
    um.visible = rain && !M && !P.fp && !wet && !B;
    const lw = min(1, P.v / 2);
    pp.g.position.set(0, 0, 0);
    pp.g.rotation.set(0, 0, 0);
    P.amp = 0;
    if (M) {
      const L = (P.lean || 0) * lw;
      if (M.k === 'cycle') {
        M.m.spin(P.v * dt);
        if (m > 0.08) M.ph -= (P.v * dt * TAU) / (5 + max(0, P.v - 5) * 0.75);
        ride(pp, M.ph, { lean: run && P.v > 9 ? 0.56 : 0.4 });
        M.m.crank.set(M.ph);
        pp.g.rotation.z = M.m.g.rotation.z = L;
        P.eyeY = P.y + K.eye;
      } else if (M.k === 'scooter') {
        M.down = mix(M.down, P.v < 0.5 && m <= 0.08 ? 1 : 0, min(1, dt * 5));
        watch(pp, L * -2.4, 0, dt);
        scoot(pp, M.down, 0.08 + 0.1 * clamp((P.v - 6) / 11, 0, 1));
        pp.g.position.z = -0.19;
        pp.g.rotation.z = M.m.g.rotation.z = L * 1.15 + 0.05 * M.down;
        P.eyeY = P.y + K.eye;
      } else {
        const a = M.a;
        M.bob = canter(a, M.k, P.v, dt, P.t, P.yaw, L);
        const b = M.bob,
          gal = clamp((P.v - K.top) / (K.run - K.top), 0, 1);
        watch(pp, L * -2, 0, dt);
        const tk = (M.tk = mix(M.tk || 0, K.tuck && P.v > 0.6 ? 1 : 0, min(1, dt * 5)));
        astride(pp, {
          ...K,
          bob: b,
          z: mix(K.fz, K.tuck ? K.tuck[1] : 0, tk),
          dy: mix(K.dy, K.tuck ? K.tuck[0] : 0, tk),
          w: K.w + 0.02 * tk,
          toe: mix(0.05, 0.3, tk),
          lean: K.lean * (1 + 0.5 * gal),
          sway: 0.05 * sin(a.ph || 0) * min(1, P.v),
          roll: -L * 0.25,
          t: P.t,
          wave: P.idle > 5 && P.idle < 9,
        });
        pp.g.position.z = K.z;
        P.idle = P.v > 0.2 ? 0 : (P.idle || 0) + dt;
        P.eyeY = P.y + K.eye + b * 0.8;
        if (K.wet && P.v > 1 && Math.random() < dt * P.v * 5)
          lake.spray(P.x + sin(P.yaw) * 1.1, P.y, P.z + cos(P.yaw) * 1.1, 2, 0.8 + P.v * 0.2);
      }
    } else if (wet) {
      P.sk = mix(P.sk || 0, m > 0.08 ? 1 : 0, min(1, dt * 2.6));
      P.sc = mix(P.sc || 0, run && P.weed < 0.45 ? 1 : 0, min(1, dt * 2.2));
      const w0 = P.sp || 0;
      P.sp = w0 + dt * TAU * mix(0.6, 0.86, P.sc) * mix(0.55, 1, min(1, P.v / 1.5));
      P.wv = 0.03 * sin(P.t * 1.6);
      swim(pp, { W: 1.42 + P.wv, k: P.sk, c: P.sc, ph: P.sp, t: P.t });
      const f = [sin(P.yaw), cos(P.yaw)],
        sh = P.sc * P.sk;
      if (sh > 0.5) {
        for (const o of [0, PI])
          if (Math.floor((w0 + o) / TAU) !== Math.floor((P.sp + o) / TAU)) {
            const e = o ? -1 : 1;
            lake.spray(P.x + f[0] * 0.75 + f[1] * 0.16 * e, lk.lvl, P.z + f[1] * 0.75 - f[0] * 0.16 * e, 9, 1.5);
          }
        if (Math.random() < dt * 26) lake.spray(P.x - f[0] * 1.15, lk.lvl, P.z - f[1] * 1.15, 2, 1.6);
      } else if (P.sk > 0.5 && w0 % TAU < TAU * 0.6 && P.sp % TAU >= TAU * 0.6)
        lake.spray(P.x - f[0] * 0.9, lk.lvl, P.z - f[1] * 0.9, 5, 0.8);
      P.eyeY = (lk?.lvl ?? P.y + 1.42) + 0.2 + 0.06 * (1 - P.sc) * P.sk * sin(P.sp) + P.wv + poolDip(P, dt);
    } else {
      P.idle = m > 0.08 ? 0 : (P.idle || 0) + dt;
      const st = B && P.v < (P.st ? 1.7 : 1.1) && P.fight.Y.n !== 4;
      if (st !== !!P.st) {
        P.st = st;
        if (fd <= 0) fade(B ? 0.14 : 0.3);
      }
      P.fight && (P.fight.Y.legs = st);
      watch(pp, P.idle > 2.5 && !B ? 0.7 * sin(P.t * 0.43) * sin(P.t * 0.17 + 1) : (P.lean || 0) * -1.6, 0, dt);
      if (P.up > 0) {
        P.ph = gait(pp, P.x, P.y + P.up, P.z, P.yaw, dt, P.t, { floor: (x, z) => tread(x, z) + P.up, straps: !um.visible }).u * TAU + 1.57;
        onto(pp, ss(0, 0.1, P.hopT), () => spring(pp, P.vy / 4.7, min(1, P.v / 4)));
      } else if (st) shuffle(pp, P.x, P.y, P.z, P.yaw, dt, { floor: tread });
      else P.ph = gait(pp, P.x, P.y, P.z, P.yaw, dt, P.t, { floor: tread, straps: !um.visible && !B }).u * TAU + 1.57;
      if (B) P.fight.pose(dt);
      else if (party.k > 0.01 && P.v < 0.2 && !P.up && !um.visible) dance(pp);
      if (P.hi > 0) {
        P.hi -= dt;
        if (!B) onto(pp, min(1, P.hi * 4, (2.4 - P.hi) * 5), () => hail(pp, 'R', P.t));
      }
      if (um.visible) {
        umbrella(pp);
        um.position.y = pp.b.hips.position.y - 0.93;
      }
      P.eyeY = P.y + 1.6;
      P.amp = P.up ? 0 : min(1, P.v / 2.4);
      if (P.land > 0 && !P.up && !B) {
        const q = 0.09 * sin(PI * P.land); // knees give a little on landing
        pp.g.position.y = -q * 0.35;
        P.eyeY -= q;
      }
    }
    if (P.up) P.eyeY += P.up;
    blend(dt);
    if (!P.fp && m > 0.08 && performance.now() - P.free > 1300) {
      const d = wrap(P.yaw - P.cy);
      if (abs(d) < 2.4) P.cy += d * min(1, dt * 1.3);
    }
  };
  // where your eyes are, and what the camera behind you looks at
  P.eye = (o) => {
    if (P.on?.k === 'car') return P.on.d.eye(o);
    if (P.tree) return o.copy(eye);
    if (P.ko) {
      const q = P.ko,
        k = ss(0, 0.18, q.T) * (1 - ss(0, 0.5, q.T - UP(q.L)));
      pp.b.head.localToWorld(eye.set(0, 0.07, 0.08));
      pp.b.head.updateWorldMatrix(true, false);
      pp.b.head.localToWorld(eye.set(0, 0.07, 0.08));
      eye.y = max(eye.y, floorP(eye.x, eye.z) + 0.08);
      return o.set(P.x, P.y + 1.6, P.z).lerp(eye, k);
    }
    const a = P.on ? P.on.K.ahead : P.wet ? 0.3 * (P.sk || 0) : 0;
    return o.set(P.x + sin(P.yaw) * a, P.eyeY ?? P.y + 1.6, P.z + cos(P.yaw) * a);
  };
  P.focus = (o) =>
    P.tree
      ? o.set(eye.x, eye.y - 0.25, eye.z)
      : o.set(
          P.x,
          P.y +
            (P.on ? max(0.9, P.on.K.eye - 0.15) : P.wet ? 1.55 : P.ko ? 1.45 - 0.75 * (P.ko.low || 0) : 1.45) +
            P.up * (P.moon ? 0.95 : 0.6),
          P.z,
        );
  // ---- what is within reach right now? {t: what to say, go: what happens}
  P.offer = (life) => {
    if (P.air || P.ko) return null;
    if (P.tree) return poolOver(P) || { t: 'Jump down', go: P.jump };
    if (P.on?.k === 'car')
      return {
        t: P.on.d.stop ? 'Stopping' : 'Get out',
        go: () => {
          if (P.v < 0.7) P.leave();
          else P.on.d.stop = 1;
        },
      };
    if (P.on)
      return {
        t: P.on.k === 'cycle' || P.on.k === 'scooter' ? `Get off the ${P.on.k}` : `Get off the ${P.on.k === 'croc' ? 'crocodile' : P.on.k}`,
        go: P.leave,
      };
    {
      const q = poolOffer(P);
      if (q) return q;
    }
    let b = 1e9,
      r = null;
    const fx = sin(P.cy),
      fz = cos(P.cy),
      bid = (d, x, z, f, w = 0) => {
        const l = hypot(x - P.x, z - P.z) || 1,
          s = d + w - (0.9 * ((x - P.x) * fx + (z - P.z) * fz)) / l;
        if (s < b) {
          const q = f();
          if (q) {
            b = s;
            r = q;
          }
        }
      };
    for (const a of life.beasts) {
      const k = a.kind;
      if (a.rid || a.land || !KIND[k] || (!KIND[k].wet && P.wet)) continue;
      const g = a.g.position,
        d = hypot(g.x - P.x, g.z - P.z);
      if (d < (k === 'croc' ? 3.2 : k === 'cow' ? 2.4 : 2))
        bid(
          d - 0.8,
          g.x,
          g.z,
          () => ({
            t: `Ride the ${k === 'croc' ? 'crocodile' : k}`,
            go: () => P.mount(k, { a: life.saddle(a), x: g.x, z: g.z, yaw: a.g.rotation.y }),
          }),
          -0.4,
        );
    }
    each(P.x, P.z, (q) => {
      if (q.wall) {
        const d = gap(q, P.x, P.z);
        if (d < 0.75 && -(hit.x * fx + hit.z * fz) > 0.2)
          bid(
            d,
            q.x,
            q.z,
            () => {
              const go = over(q);
              return go && { t: 'Hop over the wall', go };
            },
            0.1,
          );
      }
    });
    if (P.wet) return r;
    for (const a of life.agents) {
      const g = a.g.position,
        d = hypot(g.x - P.x, g.z - P.z);
      if ((a.cyc || a.sc) && d < 3.6)
        bid(
          d - 1.6,
          g.x,
          g.z,
          () => ({
            t: `Borrow this ${a.cyc ? 'cycle' : 'scooter'}`,
            go: () => {
              const k = a.cyc ? 'cycle' : 'scooter',
                v = a.v || 0,
                yaw = a.g.rotation.y,
                x = g.x,
                z = g.z,
                m = life.borrow(a);
              P.mount(k, { m, color: a.color, x, z, yaw, v: v * 0.5 });
            },
          }),
          -0.3,
        );
      else if (a.stops && d < 5.2) bid(d - 2.4, g.x, g.z, () => ({ t: 'Hop on the tum-tum', bus: a }), 0.4);
    }
    for (const a of life.cars?.list || [])
      if (a.near && abs(a.v) < 0.5 && abs(a.m.y - P.y) < 1.6) {
        const d = gap(a.m, P.x, P.z);
        if (d < 1.1) bid(d + 0.1, a.m.x, a.m.z, () => ({ t: `Drive this ${a.c.T.name}`, go: () => P.drive(life.oust(a)) }));
      }
    each(P.x, P.z, (q) => {
      if (q.car) {
        const d = gap(q, P.x, P.z);
        if (d < 1.05) bid(d + 0.15, q.x, q.z, () => ({ t: `Drive this ${q.car.T.name}`, go: () => P.drive(q.car) }));
        return;
      }
      if (q.it) {
        const d = gap(q, P.x, P.z);
        if (d < 1.15)
          bid(d, q.x, q.z, () => ({
            t: `Ride this ${q.it.k}`,
            go: () => {
              const i = q.it;
              P.onTake?.(i);
              parked[i.k].take(i);
              if (i === left) {
                left = null;
                P.mount('cycle', { x: i.x, z: i.z, yaw: i.yaw });
              } else P.mount(i.k, { color: '#' + i.c.getHexString(), x: i.x, z: i.z, yaw: i.yaw });
            },
          }));
      } else if (q.i >= 0) {
        const d = gap(q, P.x, P.z);
        if (d < 0.95)
          bid(
            d,
            q.x,
            q.z,
            () => {
              q.way === undefined && (q.way = way(q.i));
              return q.way && { t: `Climb the ${q.way.name}`, go: () => P.climb(q.i, { ...q.way }) };
            },
            0.15,
          );
      }
    });
    return r;
  };
  return P;
}
