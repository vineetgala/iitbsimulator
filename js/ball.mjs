// Cricket: the grounds, and where the ball is at any moment. The campus server and every page work it out from the same few numbers,
// so everybody sees the same ball although only the throw and the shot travel over the line. No three.js in here, and no randomness.
// Positions on a ground are metres: u along the pitch from the bowler to the batter, v across it, y up. The batter's right is -v.
const { sin, cos, min, max, abs, hypot, sqrt, atan2 } = Math,
  G = 9.8,
  GRASS = 2.4, // how fast a rolling ball loses speed, m/s2
  R = 0.036;
export const S = 8.8, // the stumps stand at u = -S and u = S
  C = 7.6, // and the creases at -C and C
  RUNUP = 1.5, // seconds between the bowler's decision and the ball leaving the hand
  LAG = 0.35, // everybody but the batter sees the ball this much later, so that the shot is there in time
  RUN = 2.7, // seconds from crease to crease
  HOLD = 5, // seconds a fielder may keep the ball
  WIDE = 1.45,
  // who the computer plays, where a member of a game has a number above 0. Its fielders are -10, -11 and so on
  NPC = { bowl: -1, keep: -2, bat: -3, non: -4, out: -10 };
// x, z: middle of the pitch. a: how it lies. ru, rv: the boundary, an ellipse along and across the pitch. cap: players in a team.
// They are the pitches painted by world.js from data/land.json
export const GROUNDS = [
  { id: 0, n: 'Gymkhana Cricket Ground', x: -73.89, z: -153.2, a: -1.1149, ru: 60, rv: 54, cap: 11, men: 7 },
  { id: 1, n: 'H3 Cricket Ground', x: -123.87, z: -421.55, a: 0.1201, ru: 20, rv: 11.3, cap: 6, men: 5 },
  { id: 2, n: 'H2 Cricket Ground', x: -64.5, z: -388.6, a: -3.0206, ru: 20.3, rv: 10.5, cap: 6, men: 5 },
  { id: 3, n: 'West Cricket Ground', x: -1043.61, z: -654.18, a: -2.7583, ru: 36.9, rv: 36.6, cap: 11, men: 7 },
];
for (const g of GROUNDS) {
  g.c = cos(g.a);
  g.s = sin(g.a);
  g.k = sqrt((g.ru + g.rv) / 2 / 57); // a small ground needs a softer bat
  g.low = g.ru < 30 ? 1.3 : g.ru < 50 ? 1.08 : 1; // and shots along the grass a bit more again
}
export const toWorld = (g, u, v) => [g.x + u * g.c - v * g.s, g.z + u * g.s + v * g.c],
  toLocal = (g, x, z) => [(x - g.x) * g.c + (z - g.z) * g.s, (z - g.z) * g.c - (x - g.x) * g.s],
  yawOf = (g, du, dv) => atan2(du * g.c - dv * g.s, du * g.s + dv * g.c),
  // 1 on the rope, less inside
  rim = (g, u, v, k = 1) => hypot(u / (g.ru * k), v / (g.rv * k));

export const STYLES = {
  fast: { n: 'Fast', turns: ['Swings away', 'Straight', 'Swings in'], v: 17, dv: 4, swing: 3.2, cut: 0.3, up: 0.56, back: 7 },
  medium: { n: 'Medium', turns: ['Cuts away', 'Straight', 'Cuts in'], v: 13, dv: 3, swing: 0, cut: 1.5, up: 0.58, back: 4.5 },
  spin: { n: 'Spin', turns: ['Leg break', 'Straight', 'Off break'], v: 9.5, dv: 2.5, swing: 0, cut: 2.7, up: 0.5, back: 2 },
};
export const SHOTS = {
  hit: { n: 'Hit', win: 1, v: 15, dv: 10, up: 0.03, far: 1.8 },
  loft: { n: 'Loft', win: 0.85, v: 13, dv: 13, up: 0.66, far: 1.5 },
  fancy: { n: 'Fancy', win: 0.65, v: 13, dv: 8, up: 0.34, far: 3.15 }, // sweeps, scoops and cuts: anywhere, even behind you
};
// what a team can switch on for one ball in the special mode
export const POWERS = {
  bat: {
    monster: ['Monster bat', 'Any touch goes for six'],
    quick: ['Quick feet', 'Run much faster between the wickets'],
    holo: ['Hologram', 'Five balls fly off the bat, one is real'],
    slow: ['Slow motion', 'The ball comes slowly'],
    magnet: ['Magnet bat', 'Much longer reach, easier timing'],
    life: ['Second life', 'Your next wicket does not count'],
    double: ['Double runs', 'Runs off this ball count twice'],
    butter: ['Butterfingers', 'The first catch is dropped'],
    short: ['Short boundary', 'The rope moves in'],
    slip: ['Slippery ball', 'Whoever stops it cannot throw at once'],
  },
  bowl: {
    fire: ['Fireball', 'Very, very fast'],
    multi: ['Multi-ball', 'Three balls come, one is real'],
    vanish: ['Vanishing ball', 'Fades before it reaches the bat'],
    zigzag: ['Zigzag', 'The ball wobbles from side to side'],
    giant: ['Giant stumps', 'Wider and taller to hit'],
    tiny: ['Tiny bat', 'Half the reach'],
    heavy: ['Heavy ball', 'Travels half as far'],
    sprint: ['Super sprint', 'Your fielders run faster'],
    hands: ['Magnet hands', 'Catch and stop from further away'],
    nomark: ['No marker', 'The batter cannot see where it will land'],
  },
};
const clamp = (v, a, b) => max(a, min(b, v));

// ---- a path is a list of stretches: from t on, start and speed, slowing down (rolling) or falling (g)
function onwards(P, t, u, v, y, du, dv, dy) {
  for (let i = 0; i < 40; i++) {
    const h = hypot(du, dv);
    if (y <= R + 1e-6 && abs(dy) < 0.8) {
      // rolls until it lies still
      const T = h / GRASS;
      P.L.push({ t, u, v, y: R, du, dv, dy: 0, au: h ? (-du / h) * GRASS : 0, av: h ? (-dv / h) * GRASS : 0, g: 0 });
      P.end = t + T;
      return P;
    }
    P.L.push({ t, u, v, y, du, dv, dy, au: 0, av: 0, g: G });
    const f = (dy + sqrt(dy * dy + 2 * G * max(0, y - R))) / G;
    t += f;
    u += du * f;
    v += dv * f;
    y = R;
    dy = -0.45 * (dy - G * f);
    P.first ??= t;
    du *= 0.8;
    dv *= 0.8;
  }
  P.end = t;
  return P;
}
export function at(P, t, o = {}) {
  let q = P.L[0];
  for (const s of P.L) if (s.t <= t) q = s;
  const f = max(0, min(t, P.end) - q.t);
  o.u = q.u + q.du * f + (q.au * f * f) / 2;
  o.v = q.v + q.dv * f + (q.av * f * f) / 2;
  o.y = max(R, q.y + q.dy * f - (q.g * f * f) / 2);
  if (P.zig && t < P.zig) o.v += 0.6 * sin(t * 11) * clamp((P.zig - t) / 0.3, 0, 1) * clamp(t / 0.2, 0, 1); // honest again before it arrives
  return o;
}

// where the ball leaves the hand: over the wicket the bowler's arm is next to the stumps, round it they run in on the other side of them
export const hand = (round) => (round ? 0.45 : -0.35);
// ---- the throw. d: {st: style, L: metres before the stumps where it lands, v: how far to the side, turn: -1, 0, 1, pace: 0..1,
// round: 1 for round the wicket}
// on: the powers in use, {bat, bowl}
export function delivery(d, on = {}) {
  const K = STYLES[d.st],
    speed = (K.v + K.dv * d.pace) * (on.bowl === 'fire' ? 1.45 : 1) * (on.bat === 'slow' ? 0.68 : 1),
    u0 = -C + 0.3,
    v0 = hand(d.round),
    y0 = 2.05,
    tb = (S - d.L - u0) / speed,
    dy = (0.5 * G * tb * tb - (y0 - R)) / tb,
    w = d.turn * K.swing * (on.bat === 'slow' ? 0.4 : 1),
    dv = (d.v - v0 - 0.5 * w * tb * tb) / tb,
    P = { L: [{ t: 0, u: u0, v: v0, y: y0, du: speed, dv, dy, au: 0, av: w, g: G }], tb, u: S - d.L, v: d.v };
  onwards(P, tb, S - d.L, d.v, R + 1e-5, speed * 0.88, dv * 0.7 + w * tb + d.turn * K.cut, -K.up * (dy - G * tb));
  P.first = tb;
  P.tS = when(P, S); // reaches the batter's stumps
  if (on.bowl === 'zigzag') P.zig = when(P, C - 0.8);
  const q = at(P, P.tS),
    big = on.bowl === 'giant' ? 2.3 : 1;
  P.bowled = abs(q.v) < 0.155 * big && q.y < 0.76 * (big > 1 ? 1.6 : 1);
  P.wide = abs(q.v) > WIDE;
  return P;
}
// when the ball passes u, on its way to the batter
export function when(P, u) {
  let a = 0,
    b = P.end;
  if (at(P, b).u < u) return b;
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (at(P, m).u < u) a = m;
    else b = m;
  }
  return b;
}
// the best moment to press: just before the ball reaches the bat of somebody standing at u
export const meet = (P, u) => when(P, u - 0.6) - 0.06;

// ---- the shot. b: {t: when it was pressed, k: which shot, a: where to, 0 straight back, + to the batter's right, u, v: where the bat is}
// Forgiving on purpose. Gives null for thin air, or {t, q: how good, 0..1, edge, P: the new path}
export function shot(g, D, b, on = {}) {
  const K = SHOTS[b.k],
    ti = when(D, b.u - 0.6),
    err = b.t - (ti - 0.06),
    m = on.bat === 'magnet' || on.bat === 'monster',
    win = K.win * (m ? 1.6 : 1) * (err < 0 ? 0.36 : 0.2),
    reach = (on.bowl === 'tiny' ? 0.5 : 0.95) * (m ? 1.9 : 1),
    t = max(ti, b.t),
    p = at(D, t),
    side = abs(p.v - b.v);
  if (abs(err) > win || side > reach || p.y > 2.1) return null;
  const q = on.bat === 'monster' ? 1 : clamp(1 - 0.72 * (abs(err) / win) ** 1.6 - 0.35 * (side / reach) ** 2, 0, 1),
    edge = q < 0.3,
    far = K.far;
  let a = clamp(b.a, -far, far) + clamp(err * 1.3, -0.5, 0.3),
    v = (K.v + K.dv * q) * g.k * (b.k === 'hit' ? g.low : 1),
    up = K.up;
  if (edge) {
    a = (p.v < b.v ? 1 : -1) * (2.5 + err); // off the edge, behind the batter
    v = 11 * g.k;
    up = 0.3;
  } else if (on.bat === 'monster') {
    up = 0.72;
    v = sqrt((1.35 * max(g.ru, g.rv) + S) * G);
  }
  if (on.bowl === 'heavy' && on.bat !== 'monster') v *= 0.72;
  const P = { L: [] };
  onwards(P, t, p.u, p.v, max(0.25, p.y), -cos(a) * cos(up) * v, -sin(a) * cos(up) * v, sin(up) * v);
  P.a = a;
  return { t, q, edge, a, P };
}
// balls that are not there: three more ways a delivery might have gone, or four more ways a shot might have
export const fakes = (d, on, n = 2) =>
  Array.from({ length: n }, (_, i) =>
    delivery(
      { ...d, v: clamp(d.v + (i ? -1 : 1) * 0.8, -1.8, 1.8), L: clamp(d.L + (i ? 1.2 : -0.8), 1.5, 9), turn: -d.turn },
      { ...on, bowl: null },
    ),
  );
export const ghosts = (g, h) =>
  [1, 2, 3, 4].map((i) => {
    const s = h.P.L[0],
      a = h.P.a + i * 1.257,
      up = i % 2 ? 0.7 : 0.08,
      v = (i % 2 ? 23 : 21) * g.k,
      P = { L: [] };
    return onwards(P, s.t, s.u, s.v, s.y, -cos(a) * cos(up) * v, -sin(a) * cos(up) * v, sin(up) * v);
  });
// when and how the ball crosses the rope, or null
export function rope(g, P, k = 1) {
  const o = {};
  for (let t = P.L[0].t; t < P.end; t += 0.02)
    if (rim(g, at(P, t, o).u, o.v, k) >= 1) return { t, six: t < (P.first ?? 1e9), u: o.u, v: o.v };
  return null;
}

// ---- those the computer plays. Where they stand, as parts of the way to the rope: spread so that no side is empty
export const SPOTS = [
  [-0.3, -0.5],
  [-0.1, 0.55],
  [-0.72, 0.42],
  [0.5, 0.5],
  [0.48, -0.52],
  [-0.68, -0.4],
  [0.86, -0.12],
  [-0.05, -0.85],
  [-0.2, 0.86],
  [-0.5, 0.05],
];
export const spot = (g, i) => [SPOTS[i % SPOTS.length][0] * g.ru, SPOTS[i % SPOTS.length][1] * g.rv],
  keeperAt = (g, st) => [S + min(STYLES[st].back, g.ru - S - 2.5), 0];
// how good the computer's fielders are: a bit slower than you, and more so where the rope is close
export const men = (g, on = {}) => ({
  speed: (g.ru < 30 ? 2.6 : 4.4) * (on.bowl === 'sprint' ? 1.4 : 1) * (on.bat === 'holo' ? 0.6 : 1),
  reach: (g.ru < 30 ? 0.7 : 1) * (on.bowl === 'hands' ? 2.2 : 1),
  react: g.ru < 30 ? 0.3 : 0.45,
});
// who gets to the ball first and when: L is a list of {i, u, v} from where they stand. Nobody runs before `from`
export function chase(g, P, L, { from = P.L[0].t, speed = 4.6, reach = 1, react = 0.4, until = 1e9 } = {}) {
  const o = {},
    r = [];
  for (const m of L)
    for (let t = from; t < min(until, P.end + 25); t += 0.04) {
      at(P, t, o);
      const d = hypot(o.u - m.u, o.v - m.v);
      if (o.y < 2.1 && d <= reach + speed * max(0, t - from - react)) {
        r.push({ ...m, t, d, to: [o.u, o.v] });
        break;
      }
    }
  return r.sort((a, b) => a.t - b.t);
}
// seconds a throw takes from (u, v) to the stumps at end e (-1 bowler, 1 keeper)
export const flight = (u, v, e, k = 1) => 0.15 + hypot(u - e * S, v) / (23 * k);
// where somebody running between the creases is: r = {a: start, b: end, from, to: u}. A path straight along the pitch, a little to the side
export const along = (r, t) => r.from + (r.to - r.from) * clamp((t - r.a) / max(0.01, r.b - r.a), 0, 1);
