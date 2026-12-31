// People with a place of their own: watchmen at the gates, hostels and halls, friends and professors in conversation, joggers' audience, and children at play.
import * as THREE from 'three';
import { D, U, ground, buildingAt, lakeAt, rng, mobile } from './core.js';
import { gait, watch, sit, ss, mix } from './motion.js';
import { over, hail, party, dance } from './moves.js';
import {
  guard,
  lathi,
  prof,
  student,
  child,
  cook,
  cleaner,
  gardener,
  visitor,
  placeOf,
  carry,
  ease,
  salute,
  chat,
  crossed,
  chairGeo,
} from './kinds.js';
import { wardrobe, shelter } from './cast.js';
import { onRoad } from './world.js';
import { box, drop, each, gap, hit, near, movers } from './solid.js';
import { SPOTS, floorAt, sightAt, blockAt } from './inside.js';
import { makeScenes } from './scenes.js';
const { sin, cos, min, max, abs, hypot, atan2, PI } = Math,
  wrap = (a) => atan2(sin(a), cos(a)),
  SEE = 240;
export function makeFolk(scene, P, items, graph) {
  const R = rng(907),
    list = [],
    kids = [],
    games = [];
  let chair = null,
    time = 0,
    made = 0;
  const lift = (x, z) => (onRoad(x, z, -1, 0.1) ? 0.16 : 0.03),
    free = (x, z) => {
      if (buildingAt(x, z)) return false;
      const w = lakeAt(x, z);
      return !w || w.lvl - ground(x, z) < 0.1;
    },
    clear = (x, z, r = 0.4) => {
      for (let a = 0; a < 6.28; a += 0.9) if (!free(x + cos(a) * r, z + sin(a) * r)) return false;
      return free(x, z);
    };
  // flat, open, and not in the middle of the road
  const good = (x, z, r = 0.45, s = 0.4) =>
    clear(x, z, r) &&
    !near(x, z, s) &&
    !onRoad(x, z, -1, 0.25) &&
    abs(ground(x + 1, z) - ground(x - 1, z)) < 0.5 &&
    abs(ground(x, z + 1) - ground(x, z - 1)) < 0.5;
  const find = (x, z, far, r, s, ok) => {
    for (let q = 0; q < far; q += 0.7)
      for (let a = 0; a < 6.28; a += 0.5) {
        const X = x + cos(a) * q,
          Z = z + sin(a) * q;
        if (good(X, Z, r, s) && (!ok || ok(X, Z))) return [X, Z];
      }
    return null;
  };
  const add = (o) => {
    o.v = 0;
    o.yaw0 = o.yaw;
    o.home = { x: o.x, z: o.z };
    o.seed = R() * 9;
    o.rs = (1 + R() * 1e6) | 0;
    list.push(o);
    return o;
  };
  // ---- watchmen: beside the porch of every hostel and of the places people go, and at the gates
  const posts = [],
    busy =
      /Main Building|SAC\)|Central Library|Lecture Hall|Victor Menezes|Convocation|Hospital|KReSIT|Gymkhana Indoor|Mehta School|ASPIRE|Nandan/;
  for (const i of items) {
    if (!i.b || !(/^Hostel \d+$/.test(i.n) || /Tansa House/.test(i.n) || busy.test(i.n))) continue;
    let b = null,
      p = null;
    for (const q of i.all) if (q.door && (!b || q.a > b.a)) b = q;
    const d = b?.door,
      w = b ? min(d.L * 0.7, b.a > 900 ? 7 : 4.4) / 2 : 0;
    if (b)
      for (const s of [1, -1])
        for (const u of [0.75, 1.4, -1.0, 2.2])
          for (const n of [2.9, 3.6, 2.2, 4.6]) {
            const x = d.x + d.tx * (w + u) * s + d.nx * n,
              z = d.z + d.tz * (w + u) * s + d.nz * n;
            if (!p && good(x, z, 0.4, 0.45)) p = { x, z, yaw: atan2(d.nx, d.nz), s };
          }
    if (!p) {
      const n = graph.N[graph.near(i.x, i.z, true)],
        L = hypot(i.x - n[0], i.z - n[1]) || 1;
      let t = 0;
      while (t < L && clear(n[0] + ((i.x - n[0]) * t) / L, n[1] + ((i.z - n[1]) * t) / L, 2.2)) t += 0.7;
      const q = find(n[0] + ((i.x - n[0]) * t) / L, n[1] + ((i.z - n[1]) * t) / L, 26, 0.4, 0.45);
      if (q) p = { x: q[0], z: q[1], yaw: atan2(n[0] - q[0], n[1] - q[1]) };
    }
    if (p) {
      posts.push(p);
      p.n = i.n;
    }
  }
  for (const i of items)
    if (i.k === 'gate') {
      const n = graph.N[graph.near(i.x, i.z, true)];
      for (const s of [1, -1]) {
        const q = find(n[0] + 5 * s, n[1] + 3 * s, 14, 0.4, 0.6);
        if (q) {
          posts.push({ x: q[0], z: q[1], yaw: atan2(n[0] - q[0], n[1] - q[1]), n: i.n, gate: 1 });
          if (!/Main/.test(i.n)) break;
        }
      }
    }
  for (const [k, p] of posts.entries())
    add({
      ...p,
      kind: 'guard',
      law: 1,
      seat: k % 3 === 1,
      make: (q) =>
        guard(q, { wear: p.gate ? 'camo' : /^Hostel|Tansa/.test(p.n) ? (k % 4 === 2 ? 'blue' : 'khaki') : k % 3 ? 'khaki' : 'blue' }),
    });
  // ---- small groups talking: students
  const spots_ = [
    ['SAC)', 3, 'bgb'],
    ['SAC)', 3, 'gbg'],
    ['Main Building', 3, 'bbg'],
    ['Central Library', 2, 'gb'],
    ['Lecture Hall', 3, 'ggb'],
    ['Lecture Hall', 3, 'bbg'],
    ['Hostel 12', 3, 'bbb'],
    ['Hostel 15', 2, 'gg'],
    ['Hostel 10', 3, 'ggg'],
    ['Hostel 5', 3, 'bbb'],
    ['Hostel 2', 2, 'bb'],
    ['Convocation', 2, 'bg'],
    ['KReSIT', 2, 'bb'],
    ['Victor Menezes', 3, 'bgb'],
    ['Gymkhana Indoor', 2, 'bg'],
    ['Mehta School', 3, 'bgb'],
    ['Convocation', 3, 'vwv'],
    ['Main Building', 2, 'wv'],
  ];
  const who_ = (g, w, o) =>
    w === 'p' || w === 'q' ? prof(g, w === 'q') : w === 'v' || w === 'w' ? visitor(g, w === 'w') : student(g, w === 'g', o);
  spots_.slice(0, mobile ? 7 : 18).forEach(([n, c, who], k) => {
    const i = items.find((i) => i.n.includes(n) && i.b);
    if (!i) return;
    const d = i.all.find((q) => q.door)?.door,
      ax = d ? d.x + d.nx * 7 : i.x,
      az = d ? d.z + d.nz * 7 : i.z,
      q = find(
        ax + (R() - 0.5) * 8,
        az + (R() - 0.5) * 8,
        22,
        1.5,
        1.3,
        (x, z) => !onRoad(x, z, -1, 1.3) && !list.some((o) => hypot(o.x - x, o.z - z) < 4),
      );
    if (!q) return;
    const a0 = R() * 6.28,
      m = who.length;
    [...who].forEach((w, j) => {
      const a = a0 + (j / m) * 2 * PI + (R() - 0.5) * 0.35,
        r = m === 2 ? 0.52 : 0.72;
      add({
        x: q[0] + sin(a) * r,
        z: q[1] + cos(a) * r,
        yaw: a + PI,
        kind: 'chat',
        who: w,
        hub: q,
        turn: j,
        of: m,
        make: (g) => who_(g, w, { at: placeOf(n) }),
      });
    });
  });
  // ---- housekeeping beside some hostels, gardeners on the lawns
  for (const [n, w] of mobile
    ? [['Hostel 5', 'c']]
    : [
        ['Hostel 5', 'c'],
        ['Hostel 12', 'd'],
        ['Hostel 2', 'c'],
        ['Lecture Hall', 'd'],
        ['Main Building', 'm'],
        ['Convocation', 'm'],
        ['Central Library', 'm'],
      ]) {
    const i = items.find((i) => i.b && (i.n === n || (!/^Hostel/.test(n) && i.n.includes(n))));
    if (!i) continue;
    const d = i.all.find((q) => q.door)?.door,
      q = find(
        (d ? d.x + d.nx * 9 : i.x) + 9,
        (d ? d.z + d.nz * 9 : i.z) + 4,
        26,
        0.6,
        0.8,
        (x, z) => !onRoad(x, z, -1, 1.2) && !list.some((o) => hypot(o.x - x, o.z - z) < 3),
      );
    if (q)
      add({
        x: q[0],
        z: q[1],
        yaw: R() * 6.28,
        kind: 'idle',
        job: w,
        n: i.n,
        make: (g) => (w === 'm' ? gardener(g) : cleaner(g, w === 'd')),
      });
  }
  // ---- people inside the open buildings, where kit.js put them. A seat's place is the seat, their feet are in front of it
  {
    const hubs = new Map();
    SPOTS.forEach((s, i) => {
      if (mobile && i % 2) return;
      const w = s.prof ? s.who : { p: 'b', q: 'g' }[s.who] || s.who,
        o = {
          x: s.x + (s.seat ? sin(s.yaw) * 0.4 : 0),
          z: s.z + (s.seat ? cos(s.yaw) * 0.4 : 0),
          yaw: s.yaw,
          lv: s.y,
          n: s.at,
          who: w,
          seat: s.seat,
          say: w === s.who ? s.say : null,
          prof: s.prof,
          kind: w === 'guard' ? 'guard' : s.hub ? 'chat' : 'idle',
          law: w === 'guard' ? 1 : 0,
          make: (g) =>
            w === 'guard'
              ? guard(g, { wear: /^Hostel/.test(s.at || '') ? 'khaki' : 'blue' })
              : w === 'cook'
                ? cook(g, s.at || '')
                : who_(g, w, { at: placeOf(s.at), ...(s.seat ? { bag: false } : {}) }),
        };
      if (s.hub) {
        const k = s.hub.map((v) => v.toFixed(1)).join(),
          h = hubs.get(k) || hubs.set(k, []).get(k);
        o.hub = s.hub;
        o.turn = h.length;
        h.push(o);
        for (const q of h) q.of = h.length;
      }
      add(o);
    });
  }
  // ---- children play tag, three at a time
  for (const n of mobile ? ['Childrens Park', 'KV Ground'] : ['Childrens Park', 'KV Ground', 'Campus School']) {
    const i = items.find((i) => i.n === n) || items.find((i) => i.n === 'Kendriya Vidyalaya');
    if (!i) continue;
    const d = i.b?.door || i.all?.find((q) => q.door)?.door,
      q = find(
        d ? d.x + d.nx * 12 : i.x,
        d ? d.z + d.nz * 12 : i.z,
        60,
        4.6,
        2.6,
        (x, z) => !onRoad(x, z, -1, 7) && !games.some((g) => hypot(g.x - x, g.z - z) < 30),
      );
    if (!q) continue;
    const g = { x: q[0], z: q[1], r: 5.6, it: 0, rest: 1, l: [], shy: 0 };
    games.push(g);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1,
        o = {
          x: q[0] + sin(a) * 2,
          z: q[1] + cos(a) * 2,
          yaw: a,
          v: 0,
          g_: g,
          i: k,
          rs: 77 + kids.length * 13,
          make: (s) => child(s, (k + games.length) % 2 === 1),
          wave: 0,
          cd: 0,
        };
      g.l.push(o);
      kids.push(o);
    }
  }
  const going = makeScenes({ scene, add, find, items, onRoad, P });
  // ---- a leopard or a crocodile comes near: everybody but the watchmen and the real professors runs, and walks back when it is gone
  const BRAVE = (o) => o.law || o.prof;
  function dread(o, S, g) {
    let b = null,
      m = o.flee ? 17 : 11;
    for (const s of S) {
      const d = hypot(s.x - g.x, s.z - g.z);
      if (d < m && abs(s.y - g.y) < 4) {
        m = d;
        b = s;
      }
    }
    if (!b) {
      if (o.flee && (o.flee.t -= 0.016) < 0) {
        o.x = o.flee.x;
        o.z = o.flee.z;
        o.flee = null;
      }
      return;
    }
    if (BRAVE(o) || (o.lv != null && !(o.seat === 0))) {
      o.stare = { x: b.x, z: b.z, t: 1.2 };
      return;
    }
    if (o.flee && o.flee.t > 3.2) return; // already on the way
    const a = atan2(g.x - b.x, g.z - b.z);
    for (const q of [0, 0.5, -0.5, 1, -1, 1.5, -1.5])
      for (const r of [12, 7, 4]) {
        const x = g.x + sin(a + q) * r,
          z = g.z + cos(a + q) * r;
        let ok = clear(x, z, 0.4) && !near(x, z, 0.4);
        for (let k = 1; ok && k < r; k++)
          ok = clear(g.x + sin(a + q) * k, g.z + cos(a + q) * k, 0.3) && !near(g.x + sin(a + q) * k, g.z + cos(a + q) * k, 0.3);
        if (!ok) continue;
        if (!o.flee) F.onScare?.(o, b.k);
        o.flee = { x: o.flee ? o.flee.x : o.x, z: o.flee ? o.flee.z : o.z, t: 5 };
        o.x = x;
        o.z = z;
        return;
      }
    o.stare = { x: b.x, z: b.z, t: 1.2 };
  }
  const wake = (o) => {
    if (o.lv == null) {
      const q = ground(o.x, o.z),
        f = floorAt(o.x, o.z, q + 1.2);
      if (f > q + 0.2 && f < q + 1.3) o.lv = f;
    }
    if (o.kind === 'guard' && !o.seat) {
      const y_ = o.lv ?? ground(o.x, o.z),
        shut = (w) =>
          [0.7, 1.2, 1.8].some(
            (d) => near(o.x + sin(w) * d, o.z + cos(w) * d, 0.12, y_) || blockAt(o.x + sin(w) * d, y_ + 1.4, o.z + cos(w) * d),
          );
      if (shut(o.yaw))
        for (let i = 1; i < 9; i++) {
          const w = o.yaw + ((i & 1 ? 1 : -1) * ((i + 1) >> 1) * PI) / 4;
          if (!shut(w)) {
            o.yaw = w;
            break;
          }
        }
    }
    const p = (o.p = o.make(rng(o.rs)));
    p.seed = p.seed || R() * 9;
    o.g = p.g;
    p.g.traverse((q) => q.layers.set(1));
    o.lift = lift(o.x, o.z);
    p.g.position.set(o.x, o.lv ?? ground(o.x, o.z) + o.lift, o.z);
    p.g.rotation.y = o.yaw;
    scene.add(p.g);
    if (o.law && !o.seat) {
      o.st = lathi();
      p.stick = 1;
      o.st.castShadow = true;
      scene.add(o.st);
    }
    if (o.seat && o.lv != null) o.k = 1;
    else if (o.seat) {
      chair = chair || chairGeo();
      const c = (o.ch = new THREE.Mesh(chair.geometry, chair.material));
      c.castShadow = c.receiveShadow = true;
      c.layers.set(1);
      const x = o.x - sin(o.yaw) * 0.44,
        z = o.z - cos(o.yaw) * 0.44;
      c.position.set(x, ground(x, z) + lift(x, z) - 0.01, z);
      c.rotation.y = o.yaw;
      scene.add(c);
      box(x, z, 0.44, 0.44, o.yaw);
      o.k = 1;
    }
  };
  // is a wall between the camera and somebody indoors? Then there is no need to draw them
  const walled = (c, o) => {
    const dx = o.x - c.x,
      dy = o.lv + 1.2 - c.y,
      dz = o.z - c.z,
      n = Math.ceil(hypot(dx, dy, dz) / 1.1);
    for (let i = 1; i < n - 1; i++) {
      const k = i / n;
      if (sightAt(c.x + dx * k, c.y + dy * k, c.z + dz * k)) return true;
    }
    return false;
  };
  const show = (o, v) => {
    o.g.visible = v;
    if (o.st) o.st.visible = v;
    if (o.ch) o.ch.visible = v;
  };
  const F = {
    list: [],
    kids,
    posts,
    games,
    onSalute: null,
    onScare: null,
    scary: [], // set by life.js: {x, y, z, k} of every leopard and crocodile
    scenes: going,
    match: false, // real players are on the Gymkhana ground: those of the scene (side) stay away
    all: list,
    alarm(who, x, z) {
      for (const o of F.list) {
        if (o === who || o.f || o.prof) continue;
        const g = o.g.position,
          d = hypot(g.x - x, g.z - z);
        if (o.law && d < 30 && !who.law) F.fight?.summon(o);
        else if (d < 14) o.stare = { x, z, t: 3 + Math.random() * 3 };
      }
      for (const g of games) if (hypot(g.x - x, g.z - z) < 22) g.shy = 6;
    },
    track(track, body, cam) {
      for (const o of F.list)
        if (o.g.visible) {
          o.m = o.m || body(o, 'folk');
          track(o.m, o.g, o.v);
        }
      for (const o of kids)
        if (o.p && o.g.visible) {
          if (!o.m) {
            o.m = body(o, 'kid');
            o.m.r = 0.17;
          }
          track(o.m, o.g, o.v);
          o.m.r = 0.17;
        }
    },
    tick(dt, t, cam, fight) {
      F.fight = fight;
      time += dt;
      made = 0;
      wardrobe();
      const wet = U.uWet.value > 0.4;
      const cx = cam.position.x,
        cz = cam.position.z,
        up = cam.position.y - ground(cx, cz) > 260;
      going.tick(dt, cam, F.match);
      for (const o of list) {
        const d0 = hypot(o.x - cx, o.z - cz);
        let far = up || (o.side && F.match) || d0 > (o.prof ? 90 : o.lv == null ? SEE : 115);
        if (!far && o.lv != null && d0 > 30 && !o.f) {
          if (!(o.vt > t) || o.vt > t + 1) {
            o.vt = t + 0.35 + 0.3 * Math.random();
            o.hid = walled(cam.position, o);
          }
          far = o.hid;
        } else o.hid = false;
        if (!o.p) {
          if (far || made) continue;
          made = 1;
          wake(o);
          F.list.push(o);
        }
        if (o.f) {
          show(o, true);
          if (o.p.um) o.p.um.visible = false;
          o.p.lod(false);
          const D_ = o.g.position.distanceTo(cam.position);
          if (o.st && !o.lay) {
            o.lay = 1;
            o.st.position.set(o.x + cos(o.yaw) * -0.5, (o.lv ?? ground(o.x, o.z) + o.lift) + 0.02, o.z);
            o.st.rotation.set(PI / 2, 0, o.yaw + 0.6, 'YXZ');
          }
          o.k = 0;
          fight.tick(o, dt, t, D_);
          continue;
        }
        if (o.g.visible === far) show(o, !far);
        if (far) continue;
        if (F.scary.length || o.flee) dread(o, F.scary, o.g.position);
        const p = o.p,
          g = p.g.position,
          D_ = hypot(g.x - cx, g.y + 1 - cam.position.y, g.z - cz);
        p.lod(D_ > 17);
        if (p.ex) for (const m of p.ex) m.visible = D_ < 110;
        if (D_ > 60 && (o.n_ = (o.n_ || 0) + 1) % 3) continue;
        const d_ = D_ > 60 ? dt * 3 : dt;
        // walk back to the post if something moved them
        const bx = o.x - g.x,
          bz = o.z - g.z,
          b = hypot(bx, bz);
        let yaw = o.yaw,
          v = 0;
        if (b > 0.12) {
          v = min(o.flee ? 5 : o.pace || 1.3, b * 2 + 0.25);
          const k = min(1, (v * d_) / b);
          g.x += bx * k;
          g.z += bz * k;
          if (b > 0.5) yaw = atan2(bx, bz);
        } else if (o.lay) {
          o.lay = 0;
        }
        const you = abs(P.y - g.y) > 1.8 ? 99 : hypot(P.x - g.x, P.z - g.z),
          seen = P.g.visible && !P.tree,
          a = atan2(P.x - g.x, P.z - g.z);
        let lx = 0.55 * sin(t * 0.23 + o.seed) * sin(t * 0.11 + o.seed * 2),
          ln = 0;
        if (o.stare) {
          const q = atan2(o.stare.x - g.x, o.stare.z - g.z);
          yaw = o.seat && !o.law ? o.yaw : o.yaw + wrap(q - o.yaw) * 0.8;
          lx = wrap(q - p.g.rotation.y);
          if ((o.stare.t -= d_) < 0) o.stare = null;
        } else if (o.kind === 'guard') {
          if (seen && you < 7) {
            const r = wrap(a - p.g.rotation.y);
            if (abs(r) < 1.6) lx = r;
          }
          if (seen && you < 3.6 && abs(wrap(a - o.yaw)) < 1.3) {
            yaw = o.yaw + wrap(a - o.yaw) * 0.6;
            if (!(o.cool > 0) && !P.on && !P.fight?.busy) {
              o.cool = 45;
              o.sal = 2.1;
              F.onSalute?.();
            }
          }
          o.cool = (o.cool || 0) - d_;
        } else if (!o.hub) {
          const r = wrap(a - p.g.rotation.y);
          if (seen && you < 3 && abs(r) < 1.5) lx = r;
          else if (o.seat) {
            lx *= 0.5;
            ln = 0.12 + 0.08 * sin(t * 0.3 + o.seed);
          }
        } else {
          const n = Math.floor(t / 4.6 + o.hub[0]) % o.of,
            me = n === o.turn,
            q = me
              ? atan2(o.hub[0] - g.x, o.hub[1] - g.z) + 0.25 * sin(t * 0.8)
              : (() => {
                  const s = list.find((w) => w.hub === o.hub && w.turn === n && w.p);
                  return s ? atan2(s.g.position.x - g.x, s.g.position.z - g.z) : o.yaw;
                })();
          lx = wrap(q - p.g.rotation.y);
          if (seen && you < 2.2) lx = wrap(a - p.g.rotation.y);
          ln = me ? 0.03 * sin(t * 4.6) : 0.07 * max(0, sin(t * 2.3 + o.seed)) * (sin(t * 0.7 + o.seed) > 0.2 ? 1 : 0);
          o.me = (o.me || 0) + ((me ? 1 : 0) - (o.me || 0)) * min(1, d_ * 3);
        }
        const dy = wrap(yaw - p.g.rotation.y);
        p.g.rotation.y += dy * min(1, d_ * (v > 0.6 ? 6 : 2.6));
        const gy = o.lv != null ? floorAt(g.x, g.z, g.y) : ground(g.x, g.z) + o.lift;
        g.y += (gy - g.y) * min(1, d_ * 12);
        o.v = v;
        const L = o.lift,
          fl = o.lv != null ? (x, z) => floorAt(x, z, g.y, true) : (x, z) => ground(x, z) + L;
        watch(p, abs(lx) < 2 ? lx : 0, ln, d_);
        if (o.seat) {
          const w = o.flee || (o.law && seen && you < 3.4) || (o.stare && o.law) || b > 0.2 || o.sal > 0 || (party.on && !o.prof) ? 0 : 1;
          o.k += (w - o.k) * min(1, d_ * (w ? 1.6 : 4));
        }
        if (D_ < 90 || b > 0.1) gait(p, g.x, g.y, g.z, p.g.rotation.y, d_, t, { lock: D_ < 34, floor: D_ < 34 ? fl : null });
        else continue;
        const still = b < 0.15;
        if (party.k > 0.01 && still && !o.prof && !(o.seat && o.k > 0.1)) {
          dance(p);
          continue;
        }
        if (o.act && !o.flee && !(o.tk > 0.3)) {
          if (o.seat && o.k > 0.01 && still) rest(o, p);
          o.act(p, t, o);
          if (o.tk > 0.02 && still) over(p, min(1, o.tk), () => chat(p, t * 1.35));
          continue;
        }
        if (o.kind === 'guard') {
          o.sal = (o.sal || 0) - d_;
          const s = ss(0, 0.25, 2.1 - o.sal) * ss(0, 0.3, o.sal);
          if (o.seat) {
            if (o.k > 0.01)
              over(p, ss(0, 1, o.k), () => {
                const y = p.st;
                sit(p, { seat: 0.445, foot: 0.41, lean: -0.1, open: 0.13, look: y.y, nod: y.p });
                p.b.hips.position.z -= 0.43 / p.g.scale.x;
              });
          } else if (still) over(p, 1, () => ease(p, t));
          if (s > 0.01) over(p, s, () => salute(p));
          if (o.st && !o.lay) {
            const c = cos(p.g.rotation.y),
              q = sin(p.g.rotation.y),
              K = p.g.scale.x,
              x = 0.262 * K,
              z = 0.182 * K;
            o.st.position.set(g.x + x * c + z * q, g.y + 0.592, g.z - x * q + z * c);
            o.st.rotation.set(0, 0, 0);
          }
        } else if (o.lv == null && !o.seat && o.kind === 'chat' && shelter(p, wet));
        else if (still) {
          if (o.seat) rest(o, p);
          else if (p.way) carry(p);
          else if (o.turn === 1 && !p.o.f && !(o.me > 0.4)) over(p, 1 - min(1, o.me * 2.5), () => crossed(p));
          if (o.me > 0.05 && !o.stare) over(p, o.me, () => chat(p, t));
        }
        if (o.tk > 0.02 && still) over(p, min(1, o.tk), () => chat(p, t * 1.35));
      }
      for (const g of games) play(g, dt, t, cam, up);
    },
  };
  function rest(o, p) {
    if (o.k > 0.01)
      over(p, ss(0, 1, o.k), () => {
        const y = p.st;
        sit(p, { seat: o.seat, foot: 0.41, lean: 0.04 + 0.05 * sin(o.seed), open: 0.1, look: y.y, nod: y.p });
        p.b.hips.position.z -= 0.4 / p.g.scale.x;
      });
  }
  // one is It and runs after the nearest; a touch swaps. They wave at you, and keep well away from trouble
  function play(g, dt, t, cam, up) {
    const D0 = hypot(g.x - cam.position.x, g.z - cam.position.z),
      far = up || D0 > SEE;
    for (const o of g.l) {
      if (!o.p) {
        if (far || made) continue;
        made = 1;
        wake(o);
      }
      if (o.g.visible === far) o.g.visible = !far;
    }
    if (far || g.l.some((o) => !o.p) || (D0 > 130 && (g.n = (g.n || 0) + 1) % 3)) return;
    if (D0 > 130) dt *= 3;
    g.shy -= dt;
    g.rest -= dt;
    const you = P.g.visible && !P.tree,
      it = g.l[g.it],
      yd = hypot(P.x - g.x, P.z - g.z),
      wild = g.shy > 0 || (you && P.fight?.busy && yd < 14);
    if (wild) g.shy = max(g.shy, 0.5);
    for (const o of g.l) {
      const p = o.p,
        q = o.g.position,
        px = q.x - P.x,
        pz = q.z - P.z,
        pd = hypot(px, pz) || 1;
      let dx = 0,
        dz = 0,
        want = 0;
      if (wild) {
        if (pd < 15) {
          dx = px / pd;
          dz = pz / pd;
          want = 3.5;
        }
      } else if (you && pd < 4.5 && P.v < 1.5 && !P.ko) {
        want = 0;
        o.wave = min(1, o.wave + dt * 3);
        dx = -px;
        dz = -pz;
      } else if (g.rest < 0) {
        let b = null,
          bd = 1e9;
        if (o === it) {
          for (const w of g.l)
            if (w !== o) {
              const d = hypot(w.g.position.x - q.x, w.g.position.z - q.z);
              if (d < bd) {
                bd = d;
                b = w;
              }
            }
          dx = b.g.position.x - q.x;
          dz = b.g.position.z - q.z;
          want = 3.0;
          if (bd < 0.62) {
            g.it = b.i;
            g.rest = 1.1;
            b.cd = 1.3;
            g.tag = t;
          }
        } else {
          const w = it.g.position,
            d = hypot(q.x - w.x, q.z - w.z) || 1;
          dx = (q.x - w.x) / d;
          dz = (q.z - w.z) / d;
          const s = (o.i % 2 ? 1 : -1) * 0.7;
          [dx, dz] = [dx - dz * s, dz + dx * s];
          want = d < 3.4 ? 2.75 : 1.5;
        }
      }
      if (want || wild) {
        const hx = g.x - q.x,
          hz = g.z - q.z,
          h = hypot(hx, hz),
          k = wild ? ss(16, 24, h) : ss(g.r * 0.6, g.r * 1.1, h);
        dx = mix(dx / (hypot(dx, dz) || 1), hx / (h || 1), k);
        dz = mix(dz / (hypot(dx, dz) || 1), hz / (h || 1), k);
      }
      if (!(you && pd < 4.5 && P.v < 1.5) || wild) o.wave = max(0, o.wave - dt * 2.5);
      o.v += (want - o.v) * min(1, dt * (want > o.v ? 4 : 6));
      if (o.v < 0.06) o.v = 0;
      const to = dx || dz ? atan2(dx, dz) : o.g.rotation.y;
      o.g.rotation.y += wrap(to - o.g.rotation.y) * min(1, dt * (want ? 7 : 3));
      if (o.v) {
        const s = o.v * dt,
          y = o.g.rotation.y;
        for (const e of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
          const x = q.x + sin(y + e) * s,
            z = q.z + cos(y + e) * s;
          if (clear(x, z, 0.3) && !onRoad(x, z, -1, 0.6)) {
            q.x = x;
            q.z = z;
            if (e) o.g.rotation.y += e * min(1, dt * 6);
            break;
          }
        }
      }
      const out = (e, k) => {
        const d = gap(e, q.x, q.z) - 0.19;
        if (d < 0) {
          q.x -= hit.x * d * k;
          q.z -= hit.z * d * k;
        }
      };
      each(q.x, q.z, (e) => out(e, 1));
      for (const e of movers) if (e.o !== o && abs(e.x - q.x) < 5 && abs(e.z - q.z) < 5) out(e, 0.7);
      const L = (o.lift += (lift(q.x, q.z) - o.lift) * min(1, dt * 6));
      q.y += (ground(q.x, q.z) + L - q.y) * min(1, dt * 12);
      const D_ = hypot(q.x - cam.position.x, q.y + 0.8 - cam.position.y, q.z - cam.position.z);
      p.lod(D_ > 17);
      if (p.ex) for (const m of p.ex) m.visible = D_ < 80;
      const r = wrap(atan2(-px, -pz) - o.g.rotation.y);
      watch(p, pd < 9 && abs(r) < 1.6 && o.v < 2 ? r : 0, pd < 5 ? -0.22 : 0, dt);
      gait(p, q.x, q.y, q.z, o.g.rotation.y, dt, t, { lock: D_ < 34, floor: D_ < 34 ? (x, z) => ground(x, z) + L : null });
      const cheer = !wild && g.tag && t - g.tag < 1.2 && o !== it ? ss(0, 0.25, t - g.tag) * (1 - ss(0.9, 1.2, t - g.tag)) : 0;
      if (o.wave > 0.02) over(p, ss(0, 1, o.wave), () => hail(p, o.i % 2 ? 'L' : 'R', t + o.i, 1, 0.3));
      else if (cheer > 0.02 && o.v < 1.2)
        over(p, cheer, () => {
          hail(p, 'L', t + o.i, 0.6, 1);
          hail(p, 'R', t + o.i + 0.6, 0.6, 1);
        });
    }
  }
  return F;
}
