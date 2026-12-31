// Things that are going on: the graduation ceremony, family photos outside, a dance rehearsal, football, cricket and a song by the lake.
// Everybody here is an ordinary member of folk.js, so you can talk to them, bump into them and scare them. This file only tells them where to be and what to do.
import * as THREE from 'three';
import { ground, rng, mobile } from './core.js';
import { ss, mix, phone } from './motion.js';
import { over, hail, groove } from './moves.js';
import { fuse, tint, blk, ball as sphere } from './cast.js';
import { graduate, student, prof, visitor, put, clap, crossed } from './kinds.js';
import { ARRIVE, floorAt } from './inside.js';
import { hall } from './places/land.js';
const { sin, cos, min, max, hypot, atan2, PI, floor, random } = Math,
  to = (a, b) => atan2(b[0] - a[0], b[1] - a[1]);

export function makeScenes({ scene, add, find, items, onRoad, P }) {
  const R = rng(4711),
    acts = [], // {x, z, r, tick}
    mesh = (g, parent = scene) => {
      const m = g.isMesh ? g : fuse(g);
      m.castShadow = true;
      m.layers.set(1);
      parent.add(m);
      return m;
    },
    prop = (o, make) => {
      // something held: it hangs on the person and is only made once they are
      if (!o.p) return null;
      return (o.prop ||= mesh(make(), o.p.g));
    },
    who = (f) => (g) => student(g, f, { at: 'sport', bag: false });

  // ---- Convocation Hall
  {
    const lv = hall.y(hall.stage),
      at = (s, t) => hall.at(s, t),
      N = mobile ? 5 : 7,
      seat = (s, t, dir, o) => {
        const a = at(s, t),
          yaw = to(a, at(s + dir, t));
        return add({ x: a[0] + sin(yaw) * 0.4, z: a[1] + cos(yaw) * 0.4, yaw, seat: 0.45, lv, n: 'Convocation Hall', kind: 'idle', ...o });
      },
      stand = (s, t, s2, t2, o) => {
        const a = at(s, t);
        return add({ x: a[0], z: a[1], yaw: to(a, at(s2, t2)), lv, n: 'Convocation Hall', kind: 'idle', ...o });
      };
    let cheer = 0,
      T = 0;
    const applaud = (p, t) => cheer > 0.02 && over(p, min(1, cheer), () => clap(p, t));
    // the people behind the long table, the one who hands over the degrees, the one who reads the names
    for (const [i, t] of [-3, -1.5, 0, 1.5, 3].entries())
      if (!mobile || i % 2 === 0)
        seat(5.35, hall.mid + t, 1, { who: i % 2 ? 'q' : 'p', make: (g) => prof(g, i % 2 === 1, { specs: true }), act: applaud });
    const C = [11.4, hall.mid],
      give = stand(C[0], C[1] - 0.5, C[0], C[1] + 5, {
        who: 'p',
        make: (g) => prof(g, false),
        say: [
          'Congratulations. Aage kya kar rahe ho? || Congratulations. What are you doing next?',
          'Seedhe chalo, haath milao, phir seedhi se neeche. || Walk straight, shake hands, then down the steps.',
        ],
        act: (p, t, o) => over(p, o.arm || 0, () => put(p, 'R', 0.05, 1.12, 0.42, 0.7, -1, -0.3, 0, 0.05, 1, -0.6, -0.6, 0)),
      });
    stand(12.95, hall.mid - 5.2, 30, hall.mid - 5.2, {
      who: 'q',
      make: (g) => prof(g, true),
      say: ['Naam theek se bol rahi hoon na? Galat ho toh bata dena. || Am I saying the names right? Tell me if one is wrong.'],
    });
    // those who get their degree: wait in line, cross the stage, walk round behind the curtain and queue again
    const WAY = [
        [12.7, hall.mid - 1.3],
        [12.4, hall.mid - 8.1],
        [4.1, hall.mid - 8.1],
        [4.1, hall.mid + 8.2],
        [8.6, hall.mid + 8.2],
      ],
      line = (k) => [10.9 + (k % 2) * 0.15, hall.mid + 2 + k * 0.85],
      G = Array.from({ length: N }, (_, k) => {
        const q = line(k);
        return stand(q[0], q[1], C[0], C[1], {
          who: k % 3 === 1 ? 'g' : 'b',
          make: (g) => graduate(g, k % 3 === 1),
          pace: 1.45,
          part: 'q',
          slot: k,
          say: [
            'Mera number aane wala hai. Haath thande ho gaye. || My turn is coming. My hands are cold.',
            'Mummy third row mein hain, unhe dikh raha hoga na? || My mother is in the third row, she can see from there, right?',
            'Kal raat tak dues clear kar raha tha. Ho gaya. || I was clearing my dues till last night. It is done.',
          ].slice(k % 3, (k % 3) + 1),
          act: (p, t, o) => {
            if (o.arm > 0.02) over(p, o.arm, () => put(p, 'R', 0.05, 1.12, 0.42, 0.7, -1, -0.3, 0, 0.05, 1, -0.6, -0.6, 0));
            const d = prop(o, () => [tint(blk(0.235, 0.32, 0.016), '#7a1f24'), tint(blk(0.09, 0.09, 0.018), '#d6b04a', 0, 0.02, 0)]);
            d.visible = !!o.got;
            if (o.got) {
              over(p, 1, () => {
                put(p, 'L', 0.12, 1.1, 0.27, 0.8, -1, -0.3, -0.4, 0.1, 1, -0.4, 0.8, 0.1);
                if (o.part === 'c') put(p, 'R', 0.12, 1.1, 0.27, 0.8, -1, -0.3, -0.4, 0.1, 1, -0.4, 0.8, 0.1);
              });
              d.position.set(o.part === 'c' ? 0 : 0.1, 1.2, 0.33);
              d.rotation.set(-0.12, 0, 0);
            }
          },
        });
      }),
      go = (o, q, s2, t2) => {
        const a = at(q[0], q[1]);
        o.x = a[0];
        o.z = a[1];
        if (s2 != null) o.yaw = to(a, at(s2, t2));
      },
      near = (o) => !o.p || hypot(o.g.position.x - o.x, o.g.position.z - o.z) < 0.3;
    // graduates and families in the red seats
    const rows = mobile ? [0, 1] : [0, 1, 2, 5, 9];
    for (const [i, r] of rows.entries())
      for (const b of [-6, 6])
        for (const c of mobile ? [-1, 1] : [-2, -0.5, 1, 2]) {
          if (R() < 0.12) continue;
          const q = hall.seat(r, b, c + (r % 2) * 0.5),
            a = at(q[0], q[1]),
            yaw = to(a, at(C[0], C[1])),
            fam = i > 2,
            f = R() < 0.42;
          add({
            x: a[0] + sin(yaw) * 0.4,
            z: a[1] + cos(yaw) * 0.4,
            yaw,
            lv: hall.y(q[2]),
            seat: 0.45,
            n: 'Convocation Hall',
            kind: 'idle',
            who: fam ? (f ? 'w' : 'v') : f ? 'g' : 'b',
            make: (g) => (fam ? visitor(g, f) : graduate(g, f)),
            act: applaud,
          });
        }
    const mid = at(20, hall.mid);
    let turn = null,
      ph = 0;
    acts.push({
      x: mid[0],
      z: mid[1],
      r: 130,
      tick(dt) {
        T += dt;
        const q = G.filter((o) => o.part === 'q').sort((a, b) => a.slot - b.slot);
        q.forEach((o, k) => {
          o.slot = k;
          go(o, line(k), C[0], C[1]);
        });
        for (const o of G)
          if (o.part === 'w' && near(o)) {
            if (++o.way < WAY.length) go(o, WAY[o.way], ...(WAY[o.way + 1] || [C[0], C[1]]));
            else {
              o.part = 'q';
              o.slot = 99;
              o.got = false;
            }
          }
        if (!turn) {
          if (q[0] && near(q[0]) && T > 1) {
            turn = q[0];
            turn.part = 'c';
            go(turn, [C[0], C[1] + 0.42], C[0], C[1] - 1);
            ph = 0;
          }
        } else {
          if (ph > 0 || near(turn)) ph += dt;
          const arm = ss(0.1, 0.5, ph) * (1 - ss(1.2, 1.6, ph));
          turn.arm = give.arm = arm;
          if (ph > 1.1) turn.got = true;
          if (ph > 1.5) {
            turn.yaw = to(at(C[0], C[1]), at(30, C[1])); // both turn to the camera
            give.yaw = turn.yaw + 0.25;
          }
          cheer = ss(1.4, 1.9, ph) * (1 - ss(4.2, 5, ph));
          if (ph > 4.3 && turn.part === 'c') {
            turn.part = 'w';
            turn.way = 0;
            go(turn, WAY[0], ...WAY[1]);
            give.yaw = give.yaw0;
          }
          if (ph > 5.2) {
            turn.arm = 0;
            turn = null;
          }
        }
      },
    });
    // outside: everybody wants the same photograph
    for (const [k, t] of (mobile ? [-3] : [-11, -3, 7]).entries()) {
      const a = at(78, t),
        c = find(a[0], a[1], 14, 1.6, 1.2, (x, z) => !onRoad(x, z, -1, 1.5));
      if (!c) continue;
      const w = to(c, at(95, t)),
        side = [cos(w), -sin(w)],
        cast = [
          ['v', (g) => visitor(g, false)],
          [k % 2 ? 'g' : 'b', (g) => graduate(g, k % 2 === 1)],
          ['w', (g) => visitor(g, true)],
          [k % 2 ? 'b' : 'g', (g) => graduate(g, k % 2 === 0)],
        ].slice(0, k === 1 ? 4 : 3);
      cast.forEach(([id, make], i) => {
        const d = (i - (cast.length - 1) / 2) * 0.62;
        add({
          x: c[0] + side[0] * d,
          z: c[1] + side[1] * d,
          yaw: w,
          kind: 'idle',
          n: 'Convocation Hall',
          who: id,
          make,
          say: /[bg]/.test(id)
            ? ['Ek aur lete hain. Is baar sab aage dekho. || Let us take one more. Everybody look here this time.']
            : ['Chaar saal pehle yahin chhodne aaye the isko. || We came to drop our child here four years ago.'],
          act: (p, t) => {
            const u = (t + k * 3) % 9;
            if (/[bg]/.test(id) && u > 5.5) over(p, ss(5.5, 5.9, u) * (1 - ss(8.4, 9, u)), () => hail(p, i % 2 ? 'R' : 'L', t, 0.35, 1));
          },
        });
      });
      const f = [c[0] + sin(w) * 2.9, c[1] + cos(w) * 2.9];
      add({
        x: f[0],
        z: f[1],
        yaw: w + PI,
        kind: 'idle',
        n: 'Convocation Hall',
        who: 'b',
        make: (g) => student(g, false),
        say: ['Teen, do, ek... uncle, thoda left. || Three, two, one... uncle, a little to the left.'],
        act: (p, t, o) => {
          prop(o, () => [tint(blk(0.15, 0.072, 0.009), '#101114')]).position.set(0, 1.47, 0.36);
          over(p, 1, () => {
            for (const s of ['L', 'R']) put(p, s, 0.085, 1.44, 0.33, 0.9, -1, -0.3, -0.35, 0.75, 0.6, -0.5, -0.2, -0.8);
          });
        },
      });
    }
  }

  // ---- a dance crew rehearses for PAF beside the open-air theatre
  {
    const a = ARRIVE.find((q) => /Open Air/.test(q.name));
    if (a) {
      const fx = sin(a.yaw),
        fz = cos(a.yaw),
        n = mobile ? 3 : 5,
        o0 = { kind: 'idle', n: 'Open Air Theatre' };
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * 1.25,
          v = 5.2 + (i % 2) * 1.1,
          x = a.x + fx * v + fz * u,
          z = a.z + fz * v - fx * u;
        add({
          ...o0,
          x,
          z,
          yaw: a.yaw + PI,
          lv: floorAt(x, z, a.y + 0.5),
          who: i % 2 ? 'g' : 'b',
          make: who(i % 2),
          say: ['Paanch, chhe, saat, aath. Wahi step phir se. || Five, six, seven, eight. That step again.'],
          act: (p, t) => {
            const T = t % 26;
            if (T < 21) over(p, ss(0, 0.6, T) * (1 - ss(20.2, 21, T)), () => groove(p, floor(T / 5.3) % 4, t));
          },
        });
      }
      const x = a.x + fx * 1.6,
        z = a.z + fz * 1.6;
      add({
        ...o0,
        x,
        z,
        yaw: a.yaw,
        lv: floorAt(x, z, a.y + 0.5),
        who: 'g',
        make: who(1),
        say: [
          'Phir se, shuru se. Hero abhi workshop mein hai, main bol deta hoon. || Again, from the start. The hero is still at the workshop, I will say his lines.',
          'PAF teen hafte mein hai. || PAF is in three weeks.',
        ],
        act: (p, t) => (t % 26 < 21 ? over(p, 1, () => clap(p, t)) : 0),
      });
    }
  }

  // ---- football: whoever has the ball looks for somebody to pass to
  const field = (n) => items.find((i) => i.n === n);
  {
    const F = field('Football field');
    if (F) {
      const n = mobile ? 4 : 7,
        home = () => {
          const a = R() * 6.28,
            r = 4 + R() * 11;
          return [F.x + cos(a) * r, F.z + sin(a) * r];
        },
        L = Array.from({ length: n }, (_, i) => {
          const h = home();
          return add({
            x: h[0],
            z: h[1],
            yaw: R() * 6,
            kind: 'idle',
            n: 'Football field',
            who: i % 4 === 3 ? 'g' : 'b',
            make: who(i % 4 === 3),
            pace: 4.4,
            say: [
              'Pass kar, main khaali hoon! || Pass, I am free!',
              'GC agle hafte hai. Aaj poori team aayi hai. || The GC is next week. The whole team is here today.',
            ].slice(i % 2, (i % 2) + 1),
            act: (p, t, o) => {
              const k = o.kick > 0 ? o.kick : 0;
              if (k)
                over(p, ss(0, 0.12, k) * (1 - ss(0.38, 0.5, k)), () => {
                  const u = mix(0.75, -1.05, ss(0.06, 0.26, k));
                  p.b.thR.rotation.set(u, 0, -0.06);
                  p.b.shR.rotation.set(max(0, u) * 1.2 + 0.15, 0, 0);
                });
            },
          });
        });
      const b = mesh([tint(sphere(0.115), '#f4f2ea'), ...[0, 1, 2, 3, 4, 5].map((i) => patch(i))]),
        A = [F.x, F.z],
        B = [F.x, F.z],
        free = () => L.filter((o) => !o.f && !o.flee);
      let has = L[0],
        u = 1,
        d = 1,
        wait = 0.6,
        high = 0;
      const send = (x, z, o) => {
        A[0] = b.position.x;
        A[1] = b.position.z;
        B[0] = x;
        B[1] = z;
        d = max(0.35, hypot(x - A[0], z - A[1]) / 11);
        high = random() < 0.4 ? 0.12 * d * d * 11 : 0.05;
        u = 0;
        has = o;
        o.x = x + (random() - 0.5) * 0.3;
        o.z = z + 0.35;
      };
      b.position.set(F.x, ground(F.x, F.z) + 0.15, F.z);
      acts.push({
        x: F.x,
        z: F.z,
        r: 170,
        mesh: b,
        tick(dt) {
          for (const o of L) if (o.kick > 0 && (o.kick += dt) > 0.5) o.kick = 0;
          if (u < 1) u = min(1, u + dt / d);
          const x = mix(A[0], B[0], u),
            z = mix(A[1], B[1], u),
            y = ground(x, z) + 0.15 + 4 * high * u * (1 - u);
          b.rotation.x += hypot(x - b.position.x, z - b.position.z) / 0.115;
          b.rotation.y = atan2(B[0] - A[0], B[1] - A[1]);
          b.position.set(x, y, z);
          const pd = hypot(P.x - x, P.z - z);
          if (P.g.visible && !P.on && pd < 0.75 && P.v > 0.8 && !(b.cd > 0)) {
            // you may join in: walk into the ball
            b.cd = 0.8;
            const r = 6 + P.v * 2.2,
              X = P.x + sin(P.yaw) * r,
              Z = P.z + cos(P.yaw) * r,
              o = free().sort((p, q) => hypot(p.x - X, p.z - Z) - hypot(q.x - X, q.z - Z))[0];
            if (o && hypot(X - F.x, Z - F.z) < 26) send(X, Z, o);
          }
          b.cd = (b.cd || 0) - dt;
          const l = free();
          if (l.length < 2) return;
          for (const o of l) if (o.p) o.yaw = atan2(x - o.g.position.x, z - o.g.position.z);
          if (u < 1) return;
          if (has.f || has.flee) return send(x, z, l[floor(random() * l.length)]);
          if (has.p && hypot(has.g.position.x - x, has.g.position.z - z) > 0.95) return;
          if ((wait -= dt) > 0) return;
          wait = 0.3 + random() * 0.7;
          const m = l.filter((o) => o !== has),
            o = m[floor(random() * m.length)],
            h = home();
          has.kick = 0.01;
          const w = m[floor(random() * m.length)];
          if (w !== o) [w.x, w.z] = home();
          send(mix(o.x, h[0], 0.45), mix(o.z, h[1], 0.45), o);
        },
      });
    }
  }

  // ---- cricket: one over after the other
  {
    const F = field('Gymkhana Cricket Ground');
    if (F) {
      const Y = (z) => ground(F.x, z),
        bowlEnd = F.z + 9,
        batEnd = F.z - 9,
        o0 = { kind: 'idle', n: 'Gymkhana Cricket Ground', side: 1 },
        bat = add({
          ...o0,
          x: F.x - 0.45,
          z: batEnd,
          yaw: PI / 2,
          who: 'b',
          make: who(0),
          say: ['Ek over aur, phir main field karunga. || One more over, then I will field.'],
          act: (p, t, o) => {
            const m = prop(o, () => [
                tint(blk(0.105, 0.56, 0.04), '#d9bd86', 0, -0.52, 0),
                tint(blk(0.032, 0.3, 0.032), '#1d1e22', 0, -0.09, 0),
              ]),
              k = o.swing > 0 ? ss(0, 0.16, o.swing) * (1 - ss(0.45, 0.8, o.swing)) : 0,
              x = mix(-0.02, 0.34, k),
              y = mix(0.86, 1.2, k);
            over(p, 1, () => {
              p.b.spine.rotation.x += 0.28 * (1 - k);
              put(p, 'L', x + 0.02, y + 0.07, 0.3, 0.8, -1, -0.3, -0.5, -0.4, 0.7, -0.7, 0, -0.6);
              put(p, 'R', -x + 0.02, y - 0.05, 0.32, 0.8, -1, -0.3, -0.5, -0.4, 0.7, -0.7, 0, -0.6);
            });
            m.position.set(x, y, 0.35);
            m.rotation.set(-0.35 * (1 - k), 0, mix(-0.25, 2.1, k));
          },
        }),
        bowl = add({
          ...o0,
          x: F.x + 0.6,
          z: bowlEnd + 10,
          yaw: PI,
          who: 'b',
          make: who(0),
          pace: 4.6,
          say: ['Tennis ball hai par swing ho rahi hai. || It is a tennis ball but it is swinging.'],
        }),
        keep = add({ ...o0, x: F.x, z: batEnd - 5, yaw: 0, who: 'b', make: who(0), act: (p) => over(p, 1, () => crossed(p)) }),
        men = (
          mobile
            ? [
                [14, 4],
                [-13, 9],
              ]
            : [
                [16, 2],
                [-15, 7],
                [9, 17],
                [-11, -14],
              ]
        ).map(([x, z], i) =>
          add({
            ...o0,
            x: F.x + x,
            z: F.z + z,
            yaw: atan2(-x, batEnd - F.z - z),
            who: i === 2 ? 'g' : 'b',
            make: who(i === 2),
            pace: 4.2,
            say: ['Yahan ball kam aati hai. || The ball does not come here much.'],
          }),
        ),
        b = mesh([tint(sphere(0.045), '#c9d83a')]),
        wood = [];
      for (const z of [batEnd - 0.7, bowlEnd + 0.7])
        for (const x of [-0.11, 0, 0.11]) wood.push(tint(blk(0.035, 0.71, 0.035), '#d9bd86', F.x + x, Y(z) + 0.36, z));
      const stumps = mesh(wood);
      bowl.act = (p, t, o) => {
        const k = o.arm_ || 0;
        if (k > 0)
          over(p, ss(0, 0.1, k) * (1 - ss(0.5, 0.75, k)), () => {
            const a = -2.4 + ss(0.05, 0.5, k) * 5.2; // the arm goes over the top
            put(p, 'R', 0.2, 1.42 + 0.55 * cos(a), 0.55 * sin(a), 1, -0.1, -0.4, 0, cos(a), sin(a), -1, 0, 0);
          });
      };
      let T = 0,
        hit = null,
        man = men[0];
      const fly = (a, c, u, h, y0 = 0.9, y1 = 0.1) => {
        const x = mix(a[0], c[0], u),
          z = mix(a[1], c[1], u);
        b.position.set(x, ground(x, z) + mix(y0, y1, u) + 4 * h * u * (1 - u), z);
      };
      acts.push({
        x: F.x,
        z: F.z,
        r: 170,
        mesh: b,
        side: 1,
        stumps,
        tick(dt) {
          const t0 = T;
          T += dt;
          const cross = (s) => t0 < s && T >= s,
            hand = [F.x + 0.7, bowlEnd];
          if (cross(0.6)) bowl.z = bowlEnd; // run in
          if (T > 2.5 && T < 3.4) bowl.arm_ = T - 2.5;
          else bowl.arm_ = 0;
          if (cross(2.35)) {
            man = men[floor(random() * men.length)];
            hit = [man.home.x + (random() - 0.5) * 9, man.home.z + (random() - 0.5) * 9];
          }
          b.visible = T > 2.9 || T < 0.4;
          if (T > 2.9 && T <= 3.65) fly(hand, [F.x, batEnd + 0.4], (T - 2.9) / 0.75, 0.1, 1.9, 0.55);
          bat.swing = T > 3.5 && T < 4.4 ? T - 3.5 : 0;
          if (cross(3.65) && hit) {
            man.x = hit[0];
            man.z = hit[1];
          }
          if (T > 3.65 && T <= 5.6 && hit) fly([F.x, batEnd + 0.4], hit, (T - 3.65) / 1.95, 1.6, 0.6, 0.1);
          if (T > 5.6 && T < 7 && hit) fly(hit, hit, 0, 0, 0.1, 0.1);
          if (T > 7 && T <= 8.2 && hit) fly(hit, [F.x + 0.6, bowlEnd + 10], (T - 7) / 1.2, 2.2, 1.4, 1.2);
          if (cross(7)) {
            man.x = man.home.x;
            man.z = man.home.z;
          }
          if (cross(4.6)) bowl.z = bowlEnd + 10;
          if (T > 9.4) T = 0;
        },
      });
      bat.home = { x: bat.x, z: bat.z };
      void keep;
    }
  }

  // ---- a guitar and too many singers near the boathouse
  {
    const B = field('Bench: Boathouse'),
      c = B && find(B.x + 6, B.z - 4, 26, 1.7, 1.3, (x, z) => !onRoad(x, z, -1, 1.6));
    if (c) {
      const n = mobile ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * PI,
          q = [c[0] + sin(a) * 1.35, c[1] + cos(a) * 1.35];
        add({
          x: q[0],
          z: q[1],
          yaw: a + PI,
          kind: 'idle',
          seat: i < 3 ? 0.445 : 0,
          n: 'Boathouse',
          who: i % 2 ? 'g' : 'b',
          make: (g) => student(g, i % 2 === 1, { bag: false }),
          say: i
            ? ['Yeh gaana abhi seekha hai, isliye dheere baja rahe hain. || We just learnt this song, so we are playing it slowly.']
            : ['Koi gaana sunna hai? Aata hoga toh baja denge. || Do you want to hear something? If we know it we will play it.'],
          act: i
            ? (p, t) => {
                p.b.head.rotation.z += 0.07 * sin(t * 2.6 + i);
                if (i % 2) over(p, 1, () => clap(p, t * 0.8));
              }
            : (p, t, o) => {
                const h = p.b.hips.position.y - 0.93,
                  g = prop(o, () => {
                    const w = '#b5712f',
                      r = (x, k, d) => tint(new THREE.CylinderGeometry(k, k, d, 18), w, x, 0, 0, 1, 1, 1, PI / 2);
                    return [
                      r(-0.1, 0.165, 0.085),
                      r(0.1, 0.125, 0.085),
                      tint(blk(0.5, 0.045, 0.03), '#3a2416', 0.42, 0, 0.03),
                      tint(blk(0.13, 0.07, 0.025), '#3a2416', 0.71, 0, 0.02),
                      tint(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 14), '#1b120c', 0.05, 0, 0.001, 1, 1, 1, PI / 2),
                    ];
                  });
                g.position.set(-0.06, 1.12 + h, 0.24);
                g.rotation.set(-0.1, 0, 0.2);
                over(p, 1, () => {
                  put(p, 'L', 0.42, 1.24 + h, 0.31, 0.9, -1, -0.3, -0.5, 0.75, 0.2, -0.2, 0.2, -1);
                  put(p, 'R', 0.07, 1.11 + h + 0.05 * sin(t * 9), 0.34, 1, -0.4, -0.4, 0.8, -0.5, 0.2, 0, -0.2, -1);
                });
              },
        });
      }
    }
  }
  function patch(i) {
    const a = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ][i];
    return tint(sphere(0.045), '#1b1c1f', a[0] * 0.082, a[1] * 0.082, a[2] * 0.082);
  }
  return {
    acts,
    tick(dt, cam, match) {
      for (const a of acts) {
        if (a.stumps) a.stumps.visible = !match;
        const on = !(a.side && match) && hypot(a.x - cam.position.x, a.z - cam.position.z) < a.r && cam.position.y - ground(a.x, a.z) < 200;
        if (a.mesh && !on) a.mesh.visible = false;
        else if (a.mesh) a.mesh.visible = true;
        if (on) a.tick(dt);
      }
    },
  };
}
