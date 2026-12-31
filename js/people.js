// The other people on campus: real ones. Keeps the line to the campus server (campus/world.mjs), tells it where you are,
// and draws whoever is near you. Where the page names no server, nothing in here ever runs.
import * as THREE from 'three';
import { ground, mobile, lite, X0, Z0 } from './core.js';
import { person, humanMat } from './bodies.js';
import { LOOKS } from './looks.js';
import { gait, ride, watch, ss, mix, clamp } from './motion.js';
import { scoot, astride, swim, climb, perch, fall, vault, spring, hail, groove, party, over } from './moves.js';
import { shuffle, fists, reel, floored, squat, flat, FALL, UP } from './fists.js';
import { rideOf, scooterOf } from './cast.js';
import { beast, canter } from './beasts.js';
import { Guest } from './cars.js';
import { floorAt } from './inside.js';
const { sin, cos, min, max, abs, hypot, atan2, PI, round } = Math,
  TAU = PI * 2,
  wrap = (a) => atan2(sin(a), cos(a));
// what somebody is doing, as a number on the line
const FOOT = 0,
  SWIM = 1,
  CLIMB = 2,
  PERCH = 3,
  AIR = 4,
  RIDES = { cycle: 5, scooter: 6, cow: 7, dog: 8, leopard: 9, croc: 10, car: 11 },
  BUS = 12,
  AWAY = 13, // looking at the map or flying the drone: the body stays where it was
  DOWN = 14,
  RIDE = Object.fromEntries(Object.entries(RIDES).map(([k, v]) => [v, k]));
const LATE = 330, // ms. Everybody is drawn a moment late, so that there is always a next place to walk to. Later in a big crowd
  MOST = mobile ? 12 : lite ? 16 : 24,
  REEL = 0.62,
  SWING = 0.46;
export const DOING = { FOOT, BUS, AWAY, DOWN, RIDES };

export function makePeople({ scene, P, life, parked, cam, foot, mode, busAt, heard, extra = () => null }) {
  const M = document.querySelector('meta[name="campus"]'),
    at = M && (!M.dataset.on || M.dataset.on.split(' ').includes(location.host)) ? M.content : '',
    all = new Map(), // id: everybody on campus
    list = [], // those you could reach with a fist
    me = { id: 0, name: '', dept: '', look: 0, crew: '' },
    F = {
      at,
      all,
      list,
      me,
      on: false, // the line is up
      why: '', // why you are alone, if you are and did not choose to
      near: 0,
      send,
      connect,
      quit,
      tick,
      hit,
      get,
      where,
      mini,
      scene,
      high: ground,
      bikes: null,
    };
  life.people = F;
  let ws = null,
    want = false,
    retry = 0,
    timer = 0,
    hiT = null,
    said = '',
    saidAt = 0,
    stood = false,
    heardAt = 0,
    till = 0,
    errors = 0,
    broken = false,
    pace = 200, // ms between two words about where you are. The server asks for more in a big crowd
    late = LATE,
    away = 0;
  let key = '';
  const fresh = () => {
    key = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
    try {
      sessionStorage.setItem('campus-tab', key);
    } catch {}
  };
  try {
    key = sessionStorage.getItem('campus-tab') || '';
  } catch {}
  if (!/^[\w-]{16,40}$/.test(key)) fresh();
  // ---- the line
  function send(m) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(m));
  }
  // hi: what to say on arrival, asked again every time the line comes back
  function connect(hi = hiT) {
    hiT = hi;
    want = true;
    clearTimeout(timer);
    if (!at || ws || broken || document.hidden) return;
    let w;
    try {
      w = ws = new WebSocket(new URL(at, location.href.replace(/^http/, 'ws')));
    } catch {
      return lone('down'); // this browser or this network does not do it
    }
    heardAt = performance.now();
    w.onopen = () => {
      try {
        w.send(JSON.stringify({ t: 'hi', key, ...hiT() }));
      } catch (e) {
        broke(e);
      }
    };
    w.onclose = w.onerror = () => gone(w);
    w.onmessage = (e) => {
      if (ws !== w) return;
      heardAt = performance.now();
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      try {
        if (Array.isArray(m)) return news(m);
        if (Object.hasOwn(HEAR, m.t)) HEAR[m.t](m);
        if (ws === w || m.t === 'full' || m.t === 'rest') heard(m);
      } catch (x) {
        broke(x);
      }
    };
  }
  // the line is down, or never came up
  function gone(w) {
    if (ws !== w || !w) return;
    ws = null;
    w.onclose = w.onerror = w.onmessage = w.onopen = null;
    try {
      w.close();
    } catch {}
    const was = F.on;
    F.on = false;
    F.near = 0;
    list.length = 0;
    try {
      for (const o of all.values()) lose(o);
    } catch (e) {
      console.error('With the others:', e);
    }
    all.clear();
    try {
      if (was) heard({ t: 'off' });
    } catch (e) {
      console.error('With the others:', e);
    }
    if (!want || broken) return;
    const soft = 0.7 + 0.6 * Math.random(); // not everybody at the same moment
    let ms = min(300000, 1000 * 2 ** retry++) * soft;
    if (F.why === 'full') ms = 45000 * soft;
    else if (F.why === 'rest') ms = max(60000, till - Date.now()) + 60000 * soft;
    else if (retry > 1 && !was) lone('down');
    timer = setTimeout(connect, ms);
  }
  // on your own, and why: 'down', 'full', 'rest' (used up for today) or 'bug'. Said once, however often we try
  function lone(why) {
    if (F.why === why) return;
    F.why = why;
    heard({ t: 'lone', why, till });
  }
  // something in here went wrong. The campus must go on: after a few of these you walk alone until the page is opened again
  function broke(e) {
    console.error('With the others:', e);
    if (++errors < 4 || broken) return;
    broken = true;
    want = false;
    clearTimeout(timer);
    gone(ws);
    try {
      lone('bug');
    } catch (x) {
      console.error(x);
    }
  }
  const guard =
    (f, or) =>
    (...a) => {
      if (broken) return or;
      try {
        return f(...a);
      } catch (e) {
        broke(e);
        return or;
      }
    };
  // somebody asked for it: now, not in five minutes
  function again() {
    if (F.on || broken) return;
    retry = 0;
    F.why = '';
    gone(ws);
    connect();
  }
  // no word for a while, although the server says something every five seconds: the line is dead and nobody told us
  if (at)
    setInterval(() => {
      if (ws && performance.now() - heardAt > (F.on ? 20000 : 10000)) {
        if (!F.on) retry++;
        gone(ws);
      }
    }, 2000);
  addEventListener('online', () => want && !F.on && F.why !== 'rest' && again());
  function quit() {
    want = false;
    clearTimeout(timer);
    F.why = '';
    gone(ws);
  }
  // a hidden tab stays for a few minutes, then makes room for others
  document.addEventListener('visibilitychange', () => {
    clearTimeout(away);
    if (document.hidden) away = setTimeout(() => gone(ws), 240000);
    else if (want && !ws && !(F.why === 'rest' && Date.now() < till)) {
      retry = 0;
      connect();
    }
  });
  const card = ([id, name, dept, look, crew]) => {
    if (id === me.id) return void Object.assign(me, { name, dept, crew });
    let o = all.get(id);
    if (!o) all.set(id, (o = { id, S: [], x: null, z: null, online: 1, rt: 9, sw: null, k: -1 }));
    if (o.look !== undefined && o.look !== look) undress(o);
    Object.assign(o, { name, dept, look: LOOKS[look] ? look : 0, crew });
  };
  const HEAR = {
    hi(m) {
      F.on = true;
      F.why = '';
      retry = 0;
      pace = m.pace || 200;
      said = '';
      me.id = m.id;
      m.who.forEach(card);
      bikes(m.bikes);
    },
    full() {
      lone('full');
      gone(ws);
    },
    rest(m) {
      till = Date.now() + clamp(+m.till || 0, 0, 864e5);
      lone('rest');
      gone(ws);
    },
    beat(m) {
      if (m.pace) pace = m.pace;
    },
    twice() {
      fresh(); // this tab was copied, and the copy goes by the same key: be somebody new
    },
    who(m) {
      m.who.forEach(card);
    },
    bye(m) {
      for (const id of m.ids) {
        const o = all.get(id);
        if (o) lose(o);
        all.delete(id);
      }
    },
    dots(m) {
      if (m.all) for (const o of all.values()) if (!o.S.length) o.x = null;
      for (const [id, x, z] of m.d) {
        const o = all.get(id);
        if (o && !o.S.length) Object.assign(o, { x, z });
      }
    },
    gone(m) {
      const o = all.get(m.id);
      if (o) lose(o);
      if (o) o.x = null;
    },
    crew(m) {
      me.crew = m.code;
    },
    bike(m) {
      bike(m.id, m.b);
    },
    mine(m) {
      const q = left.get(m.was);
      left.delete(m.was);
      if (q && !q.gone) mark(m.id, q);
    },
    hit(m) {
      if (m.id === me.id) return;
      const o = all.get(m.id);
      if (!o?.p) return;
      if (m.big) o.ko = { T: 0, yaw: atan2(-m.dx, -m.dz), L: 1.15 };
      else if (m.by !== me.id) Object.assign(o, { rt: 0, rn: m.n });
    },
  };
  // ---- where everybody near you is
  function news([, L, out]) {
    const now = performance.now();
    for (const [id, t, x, y, z, yaw, v, up, k, c, e] of L) {
      const o = all.get(id);
      if (!o) continue;
      const s = { t, x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 100, v: v / 100, up: up / 100, k, c, e: e || [] },
        S = o.S,
        l = S.at(-1);
      // the clock over there, seen from here: the quickest message tells best
      o.off = o.off == null || abs(now - t - o.off) > 3000 ? now - t : min(now - t, o.off + 1.5);
      if (l && s.t <= l.t) S.length = 0;
      // they stood still for a while and said nothing: they start from there now, not back then
      else if (l && s.t - l.t > pace + 250) S.push({ ...l, t: s.t - pace });
      S.push(s);
      if (S.length > 12) S.shift();
    }
    for (const id of out || []) {
      const o = all.get(id);
      if (o) lose(o);
    }
  }
  function lose(o) {
    undress(o);
    o.S.length = 0;
    o.off = null;
  }
  function get(id) {
    return all.get(id);
  }
  function where(o) {
    return o.S.length
      ? { x: o.g?.visible ? o.g.position.x : o.S.at(-1).x, z: o.g?.visible ? o.g.position.z : o.S.at(-1).z }
      : o.x == null
        ? null
        : o;
  }
  // ---- what you are doing yourself
  const cm = (v) => round(v * 100);
  function mine() {
    const m = mode();
    if (foot()) stood = true;
    if (!stood) return null; // you have not come down to the ground yet
    let k = FOOT,
      c = '',
      e = [],
      { x, y, z } = P;
    const M = P.on,
      T = P.tree;
    if (m === 'ride') {
      k = BUS;
      ({ x, y, z } = busAt());
    } else if (!foot()) k = AWAY;
    else if (M) {
      k = RIDES[M.k];
      if (M.k === 'car') c = `${M.d.c.k}-${M.d.c.col.getHexString()}`;
      else {
        c = M.m ? M.color : '';
        e = [cm(P.lean || 0), cm(P.pitch || 0)];
      }
    } else if (T?.sit) {
      k = PERCH;
      e = [T.hand === 'L' ? 1 : 0, cm(T.rise)];
    } else if (T) {
      k = CLIMB;
      const q = P.g.quaternion;
      e = [q.x * 1000, q.y * 1000, q.z * 1000, q.w * 1000, cm(T.ph), 14, 39, cm(T.mv || 0)].map(round);
    } else if (P.air) {
      k = AIR;
      e = P.air.hop ? [cm(P.air.u), cm(P.air.top - P.y), cm(P.air.D)] : [];
    } else if (P.ko) {
      k = DOWN;
      e = [cm(P.ko.T), cm(P.ko.L)];
    } else if (P.wet) k = SWIM;
    else {
      const Y = P.fight.Y;
      e = [P.fight.swings % 1e4, max(0, Y.n), Y.gd > 0 ? 1 : 0, P.hi > 0 ? 2 : party.k > 0.5 && P.v < 0.2 ? 1 : 0];
    }
    return [cm(x), cm(y), cm(z), cm(wrap(P.yaw)), cm(P.v), cm(max(0, P.up)), k, c, e];
  }
  // ---- bodies and what they ride. Both are kept for the next one who needs the same
  const bodies = new Map(),
    things = new Map(),
    store = (M, k, v) => (M.get(k) || M.set(k, []).get(k)).push(v),
    L1 = (g) => g.traverse((q) => q.layers.set(1));
  let made = 0;
  function dress(o) {
    if (o.p) return true;
    let b = bodies.get(o.look)?.pop();
    if (!b) {
      if (made) return false; // one new body in a frame
      made = 1;
      const p = person({ ...LOOKS[o.look], mat: humanMat() }),
        g = new THREE.Group();
      p.seed = 1 + Math.random() * 8;
      g.add(p.g);
      g.rotation.order = 'YXZ';
      L1(g);
      scene.add(g);
      b = { p, g };
    }
    Object.assign(o, b, { k: -1, ko: null, rt: 9, sw: null, hid: 0, hidT: 0 });
    o.p.mo = null;
    o.q = Object.values(o.p.b).map(() => new THREE.Quaternion());
    return true;
  }
  function undress(o) {
    if (!o.p) return;
    off(o);
    o.g.visible = false;
    store(bodies, o.look, { p: o.p, g: o.g });
    o.p = o.g = null;
  }
  function off(o) {
    if (!o.r) return;
    o.r.g.parent?.remove(o.r.g);
    store(things, o.r.key, o.r);
    o.r = null;
  }
  function on(o, k, c) {
    const key = k + c;
    if (o.r?.key === key) return;
    off(o);
    let r = things.get(key)?.pop();
    if (!r) {
      if (k === 'car') {
        const [t, h] = c.split('-');
        try {
          r = new Guest(t, '#' + h);
        } catch {
          return; // a car we do not know
        }
      } else if (k === 'cycle' || k === 'scooter') r = (k === 'cycle' ? rideOf : scooterOf)(/^#[\da-f]{6}$/i.test(c) ? c : '#c0392b');
      else {
        r = beast(k, 2, Math.random, P.x, P.z, P, { x: P.x, z: P.z, lakeY: 0 }, true);
        r.rid = true;
      }
      r.key = key;
      L1(r.g);
    }
    o.r = r;
    if (k === 'car') return void scene.add(r.g);
    r.g.position.set(0, 0, 0);
    r.g.rotation.set(0, 0, 0);
    r.g.visible = true;
    o.g.add(r.g);
  }
  // ---- between two places they told us about
  const now_ = {};
  function between(o, T) {
    const S = o.S;
    while (S.length > 3 && S[2].t <= T) S.shift();
    let i = 0;
    while (i < S.length - 1 && S[i + 1].t <= T) i++;
    const a = S[i],
      b = S[i + 1],
      r = now_;
    Object.assign(r, a);
    if (!b) {
      // nothing new yet: carry on for a moment
      const d = a.v > 0.2 && a.k !== DOWN ? clamp((T - a.t) / 1000, 0, 0.25) * a.v : 0;
      r.x += sin(a.yaw) * d;
      r.z += cos(a.yaw) * d;
      return r;
    }
    if (hypot(b.x - a.x, b.z - a.z) > 14) return r; // went somewhere else at once
    const h = b.t - a.t,
      u = clamp((T - a.t) / h, 0, 1),
      p = S[i - 1],
      n = S[i + 2],
      f = (k) => {
        const d = b[k] - a[k],
          m0 = p && a.t - p.t < pace * 3 ? ((b[k] - p[k]) / (b.t - p.t)) * h : d,
          m1 = n && n.t - b.t < pace * 3 ? ((n[k] - a[k]) / (n.t - a.t)) * h : d,
          u2 = u * u,
          u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
      };
    r.x = f('x');
    r.z = f('z');
    r.y = mix(a.y, b.y, u);
    r.v = mix(a.v, b.v, u);
    r.up = mix(a.up, b.up, u);
    r.vy = (b.up - a.up) / (h / 1000);
    r.yaw = a.yaw + wrap(b.yaw - a.yaw) * u;
    if (a.k === b.k && a.e.length === b.e.length && a.k >= CLIMB && a.k !== DOWN) r.e = a.e.map((v, j) => mix(v, b.e[j], u));
    return r;
  }
  let fy = 0;
  const floor = (x, z) => floorAt(x, z, fy, true),
    aim = new THREE.Vector3(0, 1.5, 0.75);
  function pose(o, s, dt, t, D) {
    const { p, g } = o,
      G = p.g,
      k = s.k;
    if (k !== o.k) {
      // one pose melts into the next
      Object.values(p.b).forEach((b, i) => o.q[i].copy(b.quaternion));
      o.fd = o.k < 0 ? 0 : 0.3;
      if (o.k === CLIMB) g.rotation.set(0, s.yaw, 0);
      if (k === FOOT) p.mo = null;
      if (k === DOWN && !o.ko) o.ko = { T: (s.e[0] || 0) / 100, L: (s.e[1] || 115) / 100, yaw: s.yaw };
      if (RIDE[k]) on(o, RIDE[k], s.c);
      else off(o);
      o.k = k;
      o.ph = o.ph || 0;
      o.sw = s.e[0];
      o.sk = o.sc = 0;
      G.position.set(0, 0, 0);
      G.rotation.set(0, 0, 0);
      G.visible = k !== RIDES.car;
    } else if (RIDE[k]) on(o, RIDE[k], s.c);
    const [e0 = 0, e1 = 0] = s.e;
    g.position.set(s.x, s.y + s.up, s.z);
    if (k !== CLIMB) g.rotation.set(0, s.yaw, 0);
    fy = s.y;
    o.v = s.v;
    // somebody standing about looks at you when you come close
    let y = 0;
    if (D < 8 && s.v < 0.4) {
      const a = wrap(atan2(P.x - s.x, P.z - s.z) - s.yaw);
      if (abs(a) < 1.4) y = a;
    }
    if (o.ko) {
      const q = o.ko,
        up = UP(q.L);
      q.T += dt;
      const lo = flat(q.T, q.L),
        a = s.yaw,
        w = -atan2(ground(s.x + sin(a) * 0.4, s.z + cos(a) * 0.4) - ground(s.x - sin(a) * 1.1, s.z - cos(a) * 1.1), 1.5);
      g.rotation.set(abs(ground(s.x, s.z) - s.y) < 0.4 ? w * lo : 0, a, 0);
      if (q.T < up) floored(p, q.T, q.L, t, p.o.parts.includes('pack'));
      else {
        if (!q.up) ((q.up = 1), (p.mo = null));
        shuffle(p, s.x, s.y, s.z, a, dt, { floor, st: 0.5 });
        over(p, 1 - ss(0, 0.55, q.T - up), () => squat(p));
      }
      if (q.T > FALL + 0.15 && q.T < up - 0.5) P.fight.ring(p, min(1, (q.T - FALL - 0.15) * 4) * min(1, (up - 0.5 - q.T) * 3));
      if (q.T > up + 0.55) o.ko = null;
      return;
    }
    if (k === FOOT || k === AWAY || k === DOWN) {
      if (o.sw !== null && k === FOOT && e0 !== o.sw) {
        o.sw = e0;
        o.u = 0;
        o.n = clamp(e1, 0, 4);
      }
      if (o.u != null && (o.u += dt / SWING) >= 1) o.u = null;
      const guard = k === FOOT && (s.e[2] || o.u != null) ? 1 : 0;
      o.gk = mix(o.gk || 0, guard, min(1, dt * (guard ? 14 : 5)));
      watch(p, o.gk > 0.3 ? 0 : y, 0, dt);
      if (o.gk > 0.5 && s.v < 1.2 && o.n !== 4) shuffle(p, s.x, s.y, s.z, s.yaw, dt, { floor });
      else gait(p, s.x, s.y + s.up, s.z, s.yaw, dt, t, { floor: D < 34 ? (x, z) => floor(x, z) + s.up : null, lock: D < 34 });
      if (s.up > 0.02) over(p, min(1, s.up * 8), () => spring(p, clamp((s.vy || 0) / 4.7, -1, 1), min(1, s.v / 4)));
      if (o.gk > 0.01) over(p, o.gk, () => fists(p, { n: o.u == null ? -1 : o.n, u: o.u || 0, t, run: s.v > 1.7 ? 1 : 0, T: aim }));
      o.wv = mix(o.wv || 0, s.e[3] === 2 && k === FOOT ? 1 : 0, min(1, dt * 6));
      if (o.wv > 0.02) over(p, o.wv, () => hail(p, 'R', t));
      o.dc = mix(o.dc || 0, s.e[3] === 1 && k === FOOT ? 1 : 0, min(1, dt * 4));
      if (o.dc > 0.02) over(p, o.dc, () => groove(p, o.id % 4, t));
    } else if (k === SWIM) {
      o.sk = mix(o.sk, s.v > 0.4 ? 1 : 0, min(1, dt * 2.6));
      o.sc = mix(o.sc, s.v > 2 ? 1 : 0, min(1, dt * 2.2));
      o.ph += dt * TAU * mix(0.6, 0.86, o.sc) * mix(0.55, 1, min(1, s.v / 1.5));
      swim(p, { W: 1.42 + 0.03 * sin(t * 1.6), k: o.sk, c: o.sc, ph: o.ph, t });
    } else if (k === CLIMB) {
      if (s.e.length > 7) g.quaternion.set(s.e[0], s.e[1], s.e[2], s.e[3]).normalize();
      climb(p, { ph: (s.e[4] || 0) / 100, r: 0.14, D: 0.39, move: (s.e[7] || 0) / 100, look: 0 });
    } else if (k === PERCH) perch(p, t, e0 > 0.5 ? 'L' : 'R', (0.3 * e1) / 100);
    else if (k === AIR) s.e.length > 2 ? vault(p, clamp(e0 / 100, 0, 1), e1 / 100, s.e[2] / 100) : fall(p, t);
    else if (k === RIDES.car) o.r?.put(s.x, s.y, s.z, s.yaw, s.v, dt, D);
    else if (o.r) {
      const L = (e0 / 100) * min(1, s.v / 2),
        n = RIDE[k];
      g.rotation.x = e1 / 100;
      if (n === 'cycle') {
        o.r.spin(s.v * dt);
        if (s.v > 0.4) o.ph -= (s.v * dt * TAU) / (5 + max(0, s.v - 5) * 0.75);
        ride(p, o.ph, { lean: s.v > 10 ? 0.56 : 0.4 });
        o.r.crank.set(o.ph);
        G.rotation.z = o.r.g.rotation.z = L;
      } else if (n === 'scooter') {
        o.dn = mix(o.dn ?? 1, s.v < 0.5 ? 1 : 0, min(1, dt * 5));
        watch(p, s.v < 0.4 ? y : L * -2.4, 0, dt);
        scoot(p, o.dn, 0.08 + 0.1 * clamp((s.v - 6) / 11, 0, 1));
        G.position.z = -0.19;
        G.rotation.z = o.r.g.rotation.z = L * 1.15 + 0.05 * o.dn;
      } else {
        const K = P.KIND[n],
          a = o.r,
          bob = canter(a, n, s.v, dt, t, s.yaw, L),
          tk = (o.tk = mix(o.tk || 0, K.tuck && s.v > 0.6 ? 1 : 0, min(1, dt * 5)));
        watch(p, s.v < 0.4 ? y : L * -2, 0, dt);
        astride(p, {
          ...K,
          bob,
          z: mix(K.fz, K.tuck ? K.tuck[1] : 0, tk),
          dy: mix(K.dy, K.tuck ? K.tuck[0] : 0, tk),
          w: K.w + 0.02 * tk,
          toe: mix(0.05, 0.3, tk),
          lean: K.lean * (1 + 0.5 * clamp((s.v - K.top) / (K.run - K.top), 0, 1)),
          sway: 0.05 * sin(a.ph || 0) * min(1, s.v),
          roll: -L * 0.25,
          t,
        });
        G.position.z = K.z;
      }
    }
    if (o.rt < REEL) reel(p, { u: o.rt / REEL, n: o.rn });
    if (o.fd > 0) {
      o.fd -= dt;
      const w = ss(0, 1, 1 - o.fd / 0.3);
      Object.values(p.b).forEach((b, i) => b.quaternion.copy(o.q[i].slerp(b.quaternion, w)));
    }
  }
  const c = [];
  let fr = 0;
  function tick(dt, t) {
    if (!F.on) return;
    const now = performance.now();
    // ---- say where you are: five times a second in company, once a second alone, and not at all while nothing changes
    if (now - saidAt > (F.near ? pace - 5 : 1000)) {
      const m = mine(),
        s = m && JSON.stringify(m);
      if (s && s !== said) {
        said = s;
        saidAt = now;
        send([round(now), ...m]);
      }
    }
    // ---- and draw the others
    late += (LATE - 200 + pace + (all.size > 200 ? 100 : 0) - late) * min(1, dt * 0.4);
    fr++;
    made = 0;
    c.length = list.length = 0;
    F.near = 0;
    const high = cam.position.y - P.y > 260;
    for (const o of all.values()) {
      if (!o.S.length) continue;
      F.near++;
      const s = o.S.at(-1);
      o.D = hypot(s.x - cam.position.x, s.y - cam.position.y, s.z - cam.position.z);
      c.push(o);
    }
    if (c.length > MOST) {
      const g = extra(); // those who bat, bowl and keep come first
      for (const o of c) o.K = o.D - (g?.first(o.id) ? 1e4 : 0);
      c.sort((a, b) => a.K - b.K);
    }
    c.forEach((o, i) => {
      const s = between(o, now - o.off - late),
        game = s.k === FOOT && !o.ko ? extra() : null; // a match knows better where somebody runs, and what their arms do
      game?.bend(o, s);
      const show = i < MOST && !high && s.k !== BUS;
      if (!show || !dress(o)) {
        if (o.p) {
          o.g.visible = false;
          if (o.r?.S) o.r.g.visible = false;
        }
        return;
      }
      o.g.visible = true;
      if (o.r?.S) o.r.g.visible = true;
      o.rt += dt;
      o.p.lod(o.D > 17);
      o.dT = (o.dT || 0) + dt;
      if (o.D > 55 && (fr + i) % 2 && !game?.has(o.id)) {
        o.g.position.set(s.x, s.y + s.up, s.z);
      } else {
        pose(o, s, o.dT, t, o.D);
        game?.dress(o, s, t);
        o.dT = 0;
      }
      if (s.k === FOOT && !o.ko) list.push(o);
    });
  }
  // your fist arrived. The server decides whether it counts and tells everybody; the reeling starts at once
  function hit(o, n, dx, dz) {
    send({ t: 'hit', id: o.id, n, dx, dz });
    Object.assign(o, { rt: 0, rn: n });
    return n > 2;
  }
  // ---- parked cycles and scooters: taken for one, taken for all
  const byId = new Map(),
    home = new Map(),
    left = new Map();
  let seq = 0;
  const mark = (id, q) => {
    q.id = id;
    byId.set(id, q);
  };
  if (at)
    for (const k in parked)
      for (const q of parked[k].L) {
        byId.set(q.id, q);
        home.set(q.id, [k[0], q.x, q.z, q.yaw, '#' + q.c.getHexString()]);
      }
  function bike(id, b) {
    const q = byId.get(id);
    if (q && !q.gone) parked[q.k].take(q);
    byId.delete(id);
    if (b === 1) b = home.get(id);
    if (b) mark(id, parked[b[0] === 's' ? 'scooter' : 'cycle'].add(b[1], b[2], b[3], new THREE.Color(b[4])));
  }
  function bikes(L) {
    const M = new Map(L);
    for (const [id, q] of [...byId]) if (id[0] === 'n' && !M.has(id)) bike(id, null);
    for (const id of home.keys()) if (!M.has(id) && !byId.has(id)) bike(id, 1);
    for (const [id, b] of L) bike(id, b);
  }
  if (at) {
    P.onTake = (q) => {
      if (!q.id || !F.on) return;
      byId.delete(q.id);
      send({ t: 'take', id: q.id, k: q.k[0], c: '#' + q.c.getHexString() });
    };
    P.onPark = (q) => {
      if (!F.on) return;
      left.set(++seq, q);
      send({ t: 'park', k: q.k[0], x: q.x, z: q.z, yaw: q.yaw, c: '#' + q.c.getHexString(), was: seq });
    };
  }
  F.parked = byId;
  // ---- on the small map: orange for your crew, blue for the rest
  function mini(g, k, z) {
    for (const crew of [false, true])
      for (const o of all.values()) {
        if (!!(me.crew && o.crew === me.crew) !== crew) continue;
        const w = where(o);
        if (!w) continue;
        g.beginPath();
        g.arc((w.x - X0) * k, (w.z - Z0) * k, (crew ? 10 : 7) / z, 0, 7);
        g.fillStyle = crew ? '#ff7a1a' : '#2f7de0';
        g.fill();
        g.lineWidth = 3 / z;
        g.strokeStyle = '#fff';
        g.stroke();
      }
  }
  F.guard = guard;
  F.again = again;
  F.tick = guard(tick);
  F.mini = guard(mini);
  return F;
}
