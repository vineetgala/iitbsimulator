// Hostels 1 to 4 on Hostel Road. 1, 2 and 3 are the same old three-storey type: a long walkway (the spine) with a stair core at every
// row and two shifted halves of a wing left and right of it, open verandahs to the north, rooms to the south. Hostel 4 is new: ground + 9.
// Rooms nobody showed stay closed and carry an F.unsure note.
import { ground } from '../core.js';
import { addBlock } from '../inside.js';
const { sin, cos, atan2, hypot, PI, round, max, min, abs } = Math,
  DEG = 180 / PI;
const G = (F, u, v) => {
  const [x, z] = F.uv(u, v);
  return ground(x, z) - F.y + 0.02;
}; // real ground as a height in the frame
// a frame of the map, and points of it: H.at(u,v) -> [x,z]
const frame = (x, z, yaw, y) => {
  const a = yaw / DEG,
    c = cos(a),
    s = sin(a),
    at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  return {
    yaw,
    y,
    at,
    ring: (...p) => {
      const o = [];
      for (let i = 0; i < p.length; i += 2) o.push(...at(p[i], p[i + 1]));
      return o;
    },
    rect: (a, b, c, d) => [...at(a, b), ...at(c, b), ...at(c, d), ...at(a, d)],
    part(u, v, o) {
      const [X, Z] = at(u, v);
      return { x: X, z: Z, yaw, y, ...o };
    },
  };
};
const H1 = frame(104, -340, 2.4, 53),
  H2 = frame(-40, -370, -6.8, 49.9),
  H3 = frame(-155, -350, -6.7, 48.1),
  H4 = frame(-297, -340, -7.7, 47.4);
// ---- small tools
const NN = { N: [0, 0, -1], S: [0, 0, 1], E: [1, 0, 0], W: [-1, 0, 0] };
// a flat panel on a wall: d the way it looks, p the wall's place, a..b along it
const pan = (F, d, p, a, b, y0, y1, c, k = 0) => {
  const X = (q, y) => (d === 'N' || d === 'S' ? [q, y, p] : [p, y, q]);
  return F.quad([X(a, y0), X(b, y0), X(b, y1), X(a, y1)], NN[d], c, k, [
    [a, y0],
    [b, y0],
    [b, y1],
    [a, y1],
  ]);
};
const lay = (F, u0, v0, u1, v1, y, c, k = 0) =>
  F.quad(
    [
      [u0, y, v0],
      [u1, y, v0],
      [u1, y, v1],
      [u0, y, v1],
    ],
    [0, 1, 0],
    c,
    k,
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
  );
const stop = (F, u, v, y, w, h, d, rot = 0) => F.box(u, v, y, w, h, d, '#fff', { rot, solid: true, block: true, no: 'udnsew' });
const R4 = (a, b, c, d) => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
];
// draw into the shell without cutting faces into small squares: for things in the open, where the light is even
const plainly = (F, f) => {
  if (F.near) return f();
  const N = F.N;
  F.N = F.S;
  F.near = true;
  try {
    f();
  } finally {
    F.near = false;
    F.N = N;
  }
};
// paving that follows the slope of the real ground, to look at only: the feet stay on the ground just below it
const drape = (F, u0, v0, u1, v1, c, k = 13, s = 2, e = 0.04) =>
  plainly(F, () => {
    const n = max(1, round((u1 - u0) / s)),
      m = max(1, round((v1 - v0) / s)),
      U = (i) => u0 + ((u1 - u0) * i) / n,
      V = (j) => v0 + ((v1 - v0) * j) / m,
      H = (i, j) => G(F, U(i), V(j)) + e;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        F.quad(
          [
            [U(i), H(i, j), V(j)],
            [U(i + 1), H(i + 1, j), V(j)],
            [U(i + 1), H(i + 1, j + 1), V(j + 1)],
            [U(i), H(i, j + 1), V(j + 1)],
          ],
          [0, 1, 0],
          c,
          k,
          [
            [U(i), V(j)],
            [U(i + 1), V(j)],
            [U(i + 1), V(j + 1)],
            [U(i), V(j + 1)],
          ],
        );
    if (k === 13) F.paved?.(u0, v0, u1, v1);
  });
// a run cut into short pieces that step down with the ground: green mesh on a low kerb, or a hedge
const run = (F, u0, v0, u1, v1, s, f) => {
  const L = hypot(u1 - u0, v1 - v0),
    n = max(1, round(L / s)),
    r = atan2(u1 - u0, v1 - v0) * DEG;
  for (let i = 0; i < n; i++) {
    const p = [u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n],
      q = [u0 + ((u1 - u0) * (i + 1)) / n, v0 + ((v1 - v0) * (i + 1)) / n];
    f(p, q, min(G(F, ...p), G(F, ...q)), L / n, r);
  }
};
const mesh = (F, u0, v0, u1, v1, c = '#2f8c80') => {
  run(F, u0, v0, u1, v1, 2.4, (p, q, y, l, r) => {
    const u = (p[0] + q[0]) / 2,
      v = (p[1] + q[1]) / 2;
    F.box(u, v, y - 0.6, 0.22, 0.85, l + 0.04, '#a8a49a', { k: 'concrete', rot: r, solid: true, no: 'd' });
    F.sheer(p, q, y + 0.25, 1.2, c, 'mesh', { solid: true });
    F.box(u, v, y + 1.42, 0.05, 0.05, l, c, { k: 5, rot: r });
    F.box(...p, y - 0.2, 0.06, 1.7, 0.06, c, { k: 5, no: 'd' });
  });
  F.box(u1, v1, G(F, u1, v1) - 0.2, 0.06, 1.7, 0.06, c, { k: 5, no: 'd' });
};
const bush = (F, u0, v0, u1, v1, h, w = 1.2, c = '#3f6b2b') =>
  run(F, u0, v0, u1, v1, 2.5, (p, q, y) => F.hedge(...p, ...q, y - 0.25, { h: h + 0.25, w, c }));
// a palm of the garden: a stem and nine fronds
const palm = (F, u, v, h) => {
  const y = G(F, u, v);
  F.col(u, v, y - 0.3, h + 0.3, { w: 0.26, round: true, c: '#8a7c68' });
  F.detail(() => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * PI + u,
        c = cos(a),
        s = sin(a),
        P = (r, z, e) => [u + c * r - s * e * 0.34, y + h + z, v + s * r + c * e * 0.34];
      for (const d of [1, -1])
        for (const [r, z, t, w] of [
          [0, -0.1, 1.5, 0.5],
          [1.5, 0.5, 2.9, -0.7],
        ])
          F.quad([P(r, z, -1), P(r, z, 1), P(t, w, 1), P(t, w, -1)], [0, d, 0], i % 2 ? '#4d7a33' : '#5d8038', 15, [
            [r, 0],
            [r, 0.68],
            [t, 0.68],
            [t, 0],
          ]);
    }
  });
};
// a rectangle of the clear list with small holes where a real tree stays: [u,v] of the tree
const holed = (H, a, b, c, d, T) => {
  const p = [a, b];
  for (const [u, v] of T)
    p.push(u, b, u, v - 1.3, u - 1.3, v - 1.3, u - 1.3, v + 1.3, u + 1.3, v + 1.3, u + 1.3, v - 1.3, u + 0.01, v - 1.3, u + 0.01, b);
  return H.ring(...p, c, b, c, d, a, d);
};
// a closed volume, feet and camera stop at it. o.top: false when a roof slab lies on it
const solid = (F, a, b, c, d, y0, y1, col, o = {}) => {
  const R = [
      [a, b],
      [c, b],
      [c, d],
      [a, d],
    ],
    w = () => {
      for (const [q, p, e, g] of [
        ['N', b, a, c],
        ['S', d, a, c],
        ['W', a, b, d],
        ['E', c, b, d],
      ])
        if (!(o.no || '').includes(q)) pan(F, q, p, e, g, y0, y1, col);
    };
  o.fine ? w() : plainly(F, w);
  plainly(F, () => {
    if (o.top !== false) lay(F, a, b, c, d, y1, '#9c978a', 3);
    if (y0 > 0.6)
      F.quad(
        [
          [a, y0 + 0.01, b],
          [c, y0 + 0.01, b],
          [c, y0 + 0.01, d],
          [a, y0 + 0.01, d],
        ],
        [0, -1, 0],
        o.under || '#e6e3da',
        0,
        [
          [a, b],
          [c, b],
          [c, d],
          [a, d],
        ],
      );
  });
  addBlock({ ring: F.ring(R), y0: F.h(y0), y1: F.h(y1), vol: true });
};
// work in the frame of the whole hostel while the part itself is centred on its own block. F.back() undoes it
const home = (F, H) => {
  const c = [F.x, F.z];
  [F.x, F.z] = H.at(0, 0);
  F.back = () => {
    [F.x, F.z] = c;
  };
};
function disc(F, u, v, y, dir, r, c, off = 0.03, k = 0) {
  const a = dir / DEG,
    s = sin(a),
    e = cos(a),
    g = 0.414,
    P = (p, q) => [u + e * p * r + s * off, y + q * r, v - s * p * r + e * off],
    Q = (l) =>
      F.quad(
        l.map((q) => P(...q)),
        [s, 0, e],
        c,
        k,
        l.map((q) => [q[0] * r, q[1] * r + 9]),
      );
  Q([
    [-1, -g],
    [1, -g],
    [1, g],
    [-1, g],
  ]);
  Q([
    [-1, g],
    [1, g],
    [g, 1],
    [-g, 1],
  ]);
  Q([
    [-g, -1],
    [g, -1],
    [1, -g],
    [-1, -g],
  ]);
}
function strip(F, A, B, w, n, c, k = 5) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    l = hypot(...d),
    p = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]].map((q) => ((q / l) * w) / 2);
  F.quad(
    [
      [A[0] - p[0], A[1] - p[1], A[2] - p[2]],
      [B[0] - p[0], B[1] - p[1], B[2] - p[2]],
      [B[0] + p[0], B[1] + p[1], B[2] + p[2]],
      [A[0] + p[0], A[1] + p[1], A[2] + p[2]],
    ],
    n,
    c,
    k,
    [
      [0, 0],
      [l, 0],
      [l, w],
      [0, w],
    ],
  );
}
// a sheet roof bent across u, running along v
function vault(F, uc, w, v0, v1, y, rise, c, o = {}) {
  const n = o.n || 5,
    t = 0.06,
    X = (i) => uc - w / 2 + (w * i) / n,
    Y = (i) => y + rise * (1 - ((2 * i) / n - 1) ** 2);
  for (let i = 0; i < n; i++) {
    const a = X(i),
      b = X(i + 1),
      p = Y(i),
      q = Y(i + 1),
      l = hypot(b - a, q - p),
      N = [-(q - p) / l, (b - a) / l, 0],
      T = [
        [a, v0],
        [b, v0],
        [b, v1],
        [a, v1],
      ];
    F.quad(
      [
        [a, p, v0],
        [b, q, v0],
        [b, q, v1],
        [a, p, v1],
      ],
      N,
      c,
      17,
      T,
    );
    F.quad(
      [
        [a, p - t, v0],
        [b, q - t, v0],
        [b, q - t, v1],
        [a, p - t, v1],
      ],
      [-N[0], -N[1], 0],
      o.under || c,
      17,
      T,
    );
  }
}
function wheel(F, v, d) {
  const s = d > 0 ? 1 : -1,
    x = 0.02 * s;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 2 * PI,
      b = ((i + 1) / 7) * 2 * PI,
      P = (t, r) => [x + 0.005 * s, 0.33 + sin(t) * r, v + cos(t) * r];
    F.quad([P(a, 0.27), P(b, 0.27), P(b, 0.34), P(a, 0.34)], [s, 0, 0], '#1b1b1b', 0, [
      [0, 9],
      [0.2, 9],
      [0.2, 9.05],
      [0, 9.05],
    ]);
  }
  strip(F, [x, 0.33, v - 0.27], [x, 0.33, v + 0.27], 0.015, [s, 0, 0], '#77776f');
  strip(F, [x, 0.06, v], [x, 0.6, v], 0.015, [s, 0, 0], '#77776f');
}
function cycles(F, u0, v0, u1, v1, n, y0) {
  F.detail(() => {
    const a = atan2(u1 - u0, v1 - v0) * DEG;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n,
        u = u0 + (u1 - u0) * f,
        v = v0 + (v1 - v0) * f,
        y = y0 ?? G(F, u, v),
        c = ['#1f3f6d', '#7a2020', '#2b2b2b', '#3c6b3a', '#8a8a86'][(i * 7) % 5];
      F.on(u, v, y, a + 90 + (((i * 37) % 9) - 4));
      for (const v of [-0.52, 0.52]) for (const d of [1, -1]) wheel(F, v, d);
      for (const d of [1, -1])
        for (const [a, b] of [
          [
            [0.72, -0.28],
            [0.74, 0.36],
          ],
          [
            [0.33, -0.05],
            [0.74, 0.36],
          ],
          [
            [0.33, -0.05],
            [0.84, -0.3],
          ],
          [
            [0.33, -0.52],
            [0.33, -0.05],
          ],
          [
            [0.33, 0.52],
            [0.95, 0.4],
          ],
        ])
          strip(F, [0.03 * d, a[0], a[1]], [0.03 * d, b[0], b[1]], 0.045, [d, 0, 0], c);
      F.box(0, -0.28, 0.86, 0.12, 0.06, 0.24, '#222', { no: 'dns' });
      F.box(0, 0.42, 0.98, 0.5, 0.03, 0.03, '#333', { k: 5, no: 'dew' });
      F.off();
    }
  });
  const y = y0 ?? G(F, (u0 + u1) / 2, (v0 + v1) / 2);
  stop(F, (u0 + u1) / 2, (v0 + v1) / 2, y, 1.6, 0.9, hypot(u1 - u0, v1 - v0), atan2(u1 - u0, v1 - v0) * DEG);
}
function gate(F, w, o = {}) {
  const p = o.pw || 0.6,
    h = o.ph || 1.5,
    lh = o.lh || 1.45;
  for (const s of [-1, 1]) {
    const u = s * (w / 2 + p / 2),
      y = G(F, u, 0),
      L = w / 2 - 0.1,
      uu = s * (w / 2 + 0.02);
    F.box(u, 0, y - 0.6, p, h + 0.6, p, o.pier || '#8a8378', { k: o.pk || 'rock', solid: true, block: true, no: 'd' });
    F.box(u, 0, y + h, p + 0.12, 0.12, p + 0.12, o.cap || '#b9b2a4', { k: 3 });
    F.box(uu, -L / 2 - 0.1, y + 0.12, 0.05, lh, L, o.lc, { k: 'bars', no: 'ud' });
    for (const e of [0.1, lh / 2, lh + 0.1]) F.box(uu, -L / 2 - 0.1, y + e, 0.07, 0.08, L, o.fc || o.lc, { k: 5 });
    stop(F, uu, -L / 2 - 0.1, y, 0.1, 1.5, L);
  }
}
function chair(F, u, v, y, dir = 0, o = {}) {
  const c = o.c || '#7a3b2a',
    l = o.cl || '#3b3b3a',
    a = (typeof dir === 'string' ? { S: 0, E: 90, N: 180, W: 270 }[dir] : dir) / DEG,
    s = sin(a),
    e = cos(a),
    r = a * DEG;
  F.detail(() => {
    F.box(u, v, y + 0.41, 0.44, 0.05, 0.42, c, { rot: r, no: 'd' });
    F.box(u - s * 0.2, v - e * 0.2, y + 0.56, 0.42, 0.34, 0.03, c, { rot: r, no: 'dew' });
    for (const p of [-0.19, 0.19])
      for (const q of [-0.18, 0.18])
        F.box(u + p * e + q * s, v - p * s + q * e, y, 0.03, q < 0 ? 0.6 : 0.42, 0.03, l, { k: 5, rot: r, no: 'udew' });
  });
}
function bed(F, u, v, y, dir, c, fc = '#3d4144') {
  F.on(u, v, y, dir);
  F.detail(() => {
    F.box(0, 0, 0.36, 0.92, 0.05, 1.92, fc, { k: 5 });
    F.box(0, 0, 0.41, 0.88, 0.12, 1.86, c, { k: 'cloth' });
    F.box(0, -0.74, 0.53, 0.6, 0.09, 0.34, '#e6e2d6', { k: 'cloth' });
    for (const s of [-1, 1]) {
      F.box(0, s * 0.96, 0, 0.92, s < 0 ? 0.86 : 0.62, 0.04, fc, { k: 12 });
      for (const e of [-1, 1]) F.box(e * 0.44, s * 0.96, 0, 0.04, s < 0 ? 0.88 : 0.64, 0.05, fc, { k: 5 });
    }
  });
  F.off();
  stop(F, u, v, y, 0.92, 0.6, 1.95, dir);
}
const fridge = (F, u, v, y, dir, c) => {
  F.on(u, v, y, dir);
  F.box(0, 0, 0, 0.7, 1.95, 0.65, c, { k: 5, solid: true, no: 'd' });
  pan(F, 'S', 0.33, -0.29, 0.29, 0.15, 1.6, '#26343c', 5);
  F.off();
};

// ==================== the old three-storey type ====================
const FL = 0.35,
  FH = 3.3,
  TOP = FL + 3 * FH,
  VD = 2.05,
  fy = (f) => FL + f * FH;
// one half of a wing between u0 and u1: verandah v0..v0+2 looking north, rooms behind it to v1.
// K: colours and kinds. o: s look of the south side, room {k: bay, build}, end 'W'|'E' free end, gap: bays with a way out to the court
function wing(F, K, u0, u1, v0, v1, o = {}) {
  const L = u1 - u0,
    n = round(L / 2.95),
    b = L / n,
    vb = v0 + VD,
    m = (i) => u0 + (i + 0.5) * b,
    r = o.room,
    ra = r && u0 + r.k * b,
    rb = r && ra + b,
    gap = o.gap ?? round(n / 2);
  // the closed volume of the rooms, with one room left out
  const nt = { top: false };
  if (!r) solid(F, u0, vb, u1, v1, -1, TOP, K.wall, nt);
  else {
    if (r.k > 0) solid(F, u0, vb, ra, v1, -1, TOP, K.wall, nt);
    if (r.k < n - 1) solid(F, rb, vb, u1, v1, -1, TOP, K.wall, nt);
    solid(F, ra, vb, rb, v1, fy(1) - 0.2, TOP, K.wall, { under: '#ece7da', top: false });
  }
  for (const [a, c] of r
    ? [
        [u0, ra],
        [rb, u1],
      ]
    : [[u0, u1]])
    if (c - a > 0.1) pan(F, 'N', vb - 0.012, a, c, FL, fy(1), K.back);
  pan(F, 'N', vb - 0.012, u0, u1, fy(1), TOP, K.back);
  // verandah floors and the roof
  F.slab(u0, v0, u1, vb, FL, { t: 1.35, k: K.fk, c: K.fc, edge: K.plinth, no: 's' });
  for (const f of [1, 2]) F.slab(u0, v0, u1, vb, fy(f), { t: 0.18, k: K.fk, c: K.fc, edge: K.edge, under: K.ceil, no: 's' });
  plainly(F, () =>
    F.slab(u0, v0 - 0.45, u1, v1 + 0.6, TOP + 0.18, {
      t: 0.18,
      k: 'concrete',
      c: '#9c978a',
      edge: K.edge,
      under: K.ceil,
      walk: false,
      no: 'ew',
    }),
  );
  for (const v of [v0 - 0.2, v1 + 0.4])
    F.detail(() => {
      for (const h of K.para === 'pipe' ? [0.3, 0.6, 0.88] : [0.45, 0.88])
        F.box((u0 + u1) / 2, v, TOP + 0.18 + h, L, 0.045, 0.045, K.pipe, { k: 5, no: 'ewd' });
      for (let i = 0; i <= n; i += 2) F.box(u0 + i * b, v, TOP + 0.18, 0.05, 0.9, 0.05, K.pipe, { k: 5, no: 'udn' });
    });
  plainly(F, () => {
    for (let i = 0; i <= n; i++)
      F.box(min(max(u0 + i * b, u0 + 0.14), u1 - 0.14), v0 + 0.16, -1, 0.28, TOP + 1, 0.3, K.col, { solid: true, no: 'ud' });
    if (K.beam) for (const f of [0, 1, 2]) F.box((u0 + u1) / 2, v0 + 0.1, fy(f) + 2.35, L, 0.14, 0.12, K.col, { no: 'ew' });
  });
  // what keeps you from falling: a solid parapet, or a low upstand with pipe rails
  for (const f of [0, 1, 2]) {
    const y = fy(f),
      h = f ? (K.para === 'pipe' ? 0.34 : 1) : 0.5;
    const S = f
      ? [[u0, u1]]
      : [
          [u0, u0 + gap * b + 0.14],
          [u0 + (gap + 1) * b - 0.14, u1],
        ];
    for (const [a, c] of S) {
      plainly(F, () => F.wall(a, v0 + 0.12, c, v0 + 0.12, { y, h, t: 0.12, c: K.pc || K.wall }));
      if (f && K.para === 'pipe')
        F.rail(
          [
            [a, v0 + 0.12],
            [c, v0 + 0.12],
          ],
          y + 0.3,
          { style: 'pipe', c: K.pipe, h: 0.75, post: b * 2 },
        );
    }
    if (o.end) {
      const e = o.end === 'W' ? u0 + 0.08 : u1 - 0.08;
      F.wall(e, v0, e, vb, { y, h: K.endh || 1, t: 0.14, c: K.pc || K.wall });
    }
    F.detail(() => {
      for (let i = 0; i < n; i++) {
        if (!f && r && i === r.k) continue;
        const M = m(i),
          q = vb - 0.024;
        pan(F, 'N', q, M - 1.12, M - 0.08, y, y + 2.18, K.frame);
        pan(F, 'N', q - 0.01, M - 1.05, M - 0.15, y, y + 2.1, K.door, 4);
        pan(F, 'N', q, M + 0.12, M + 1.12, y + 0.92, y + 2.18, K.frame);
        pan(F, 'N', q - 0.01, M + 0.18, M + 1.06, y + 0.98, y + 2.12, '#20272b', 5);
        pan(F, 'N', q - 0.02, M + 0.18, M + 1.06, y + 0.98, y + 2.12, K.grille || '#3a3d3e', 12);
      }
    });
    for (let i = 1; i < n; i += 4) F.tube(m(i), v0 + 1.6, y + FH - 0.2, 'S');
  }
  // the step down to the court
  F.slab(u0 + gap * b + 0.2, v0 - 0.5, u0 + (gap + 1) * b - 0.2, v0, 0.18, { t: 0.6, k: 'concrete', c: '#aaa392' });
  // south side
  const D = '#2b343a';
  if (o.s === 'fins') {
    for (let i = 0; i <= n; i += 2)
      plainly(F, () => F.box(min(max(u0 + i * b, u0 + 0.12), u1 - 0.12), v1 + 0.24, -1, 0.24, TOP + 1, 0.48, K.fin, { no: 'udn' }));
    for (const f of [0, 1, 2]) {
      const y = fy(f);
      for (let i = 0; i < n; i++) {
        if (!f && r && i === r.k) continue;
        const M = i % 2 ? u0 + (i + 1) * b - 0.85 : u0 + i * b + 0.85;
        pan(F, 'S', v1 + 0.012, M - 0.42, M + 0.42, y + 0.95, y + 2.15, D, 5);
        F.box(M, v1 + 0.24, y + 2.2, 1.15, 0.07, 0.48, K.edge, { no: 'new' });
        F.detail(() => {
          pan(F, 'S', v1 + 0.03, M - 0.42, M + 0.42, y + 0.95, y + 2.15, '#cfcabc', 12);
          pan(F, 'S', v1 + 0.02, M + (i % 2 ? -1.75 : 0.65), M + (i % 2 ? -0.65 : 1.75), y + 0.25, y + 2.9, K.panel);
        });
      }
    }
  }
  if (o.s === 'plain') {
    pan(F, 'S', v1 + 0.02, u0, u1, -1, FL, K.plinth, 3);
    for (const f of [0, 1, 2]) {
      const y = fy(f);
      for (let i = 0; i < n; i++) {
        if (!f && r && i === r.k) continue;
        const M = m(i);
        pan(F, 'S', v1 + 0.012, M - 0.6, M + 0.6, y + 0.95, y + 2.1, D, 5);
        for (const s of [1, -1])
          F.quad(
            [
              [M - 0.75, y + 2.36, v1 + 0.01],
              [M + 0.75, y + 2.36, v1 + 0.01],
              [M + 0.75, y + 2.02, v1 + 0.62],
              [M - 0.75, y + 2.02, v1 + 0.62],
            ],
            [0, s * 0.87, s * 0.49],
            '#4d4338',
            17,
            [
              [0, 0],
              [1.5, 0],
              [1.5, 0.7],
              [0, 0.7],
            ],
          );
        F.detail(() => {
          pan(F, 'S', v1 + 0.03, M - 0.6, M + 0.6, y + 0.95, y + 2.1, '#17191a', 12);
          for (const e of [-0.7, 0.7])
            strip(F, [M + e, y + 1.55, v1 + 0.03], [M + e, y + 2.03, v1 + 0.6], 0.04, [Math.sign(e), 0, 0], '#2b2620');
        });
      }
    }
  }
  if (o.s === 'box' || o.s === 'bars') {
    const bx = o.s === 'box',
      w = b * 0.8,
      d = 0.85;
    for (const f of [0, 1, 2]) {
      const y = fy(f);
      for (let i = 0; i < n; i++) {
        if (!f && r && i === r.k) continue;
        const M = m(i);
        pan(F, 'S', v1 + 0.012, M - 0.95, M + 0.95, f ? y + 0.02 : y + 0.6, y + 2.2, D, 5);
        F.box(M, v1 + d / 2 + 0.05, y + 2.3, w + 0.15, 0.08, d + 0.1, K.edge, { no: 'new' });
        if (!f) F.box(M, v1 + 0.32, -0.2, w, 0.7, 0.64, K.sill, { no: 'nd' });
        else if (bx) F.box(M, v1 + d / 2, y - 0.14, w, 1.08, d, K.sill, { no: 'n' });
        else F.box(M, v1 + d / 2, y - 0.14, w, 0.14, d, K.sill, { no: 'new' });
        F.detail(() => {
          pan(F, 'S', v1 + 0.025, M - 0.9, M - 0.05, f ? y + 0.04 : y + 0.65, y + 2.15, K.shut);
          if (f && !bx) {
            pan(F, 'S', v1 + d - 0.02, M - w / 2, M + w / 2, y, y + 0.95, '#1d1f20', 12);
            F.box(M, v1 + d - 0.03, y + 0.95, w, 0.05, 0.05, '#1d1f20', { k: 5, no: 'dewn' });
            for (const e of [-1, 1]) {
              pan(F, e < 0 ? 'W' : 'E', M + (e * w) / 2, v1, v1 + d, y, y + 1, '#1d1f20', 12);
            }
          }
          if (bx && f)
            for (const e of [-1, 1])
              strip(F, [M + e * w * 0.4, y - 0.7, v1 + 0.02], [M + e * w * 0.4, y - 0.12, v1 + d - 0.1], 0.1, [e, 0, 0], K.edge, 0);
        });
      }
    }
  }
  if (r) {
    roomShell(F, K, ra, rb, vb, v1);
    r.build(ra + 0.1, rb - 0.1, vb + 0.1, v1 - 0.12);
  }
  return { n, b, m };
}
// walls, door and window of the room you can enter
function roomShell(F, K, a, b, v0, v1) {
  const y = FL,
    h = FH - 0.2,
    M = (a + b) / 2;
  F.slab(a, v0, b, v1, FL, { t: 1.3, k: K.rk || 'mosaic', c: K.rf || '#a89f90', edge: K.plinth });
  F.wall(a, v0 + 0.06, b, v0 + 0.06, {
    y,
    h,
    t: 0.12,
    c1: K.rc,
    c2: K.back,
    c: K.back,
    holes: [
      { at: M - a - 0.6, w: 1.1, y0: 0, h: 2.15 },
      { at: M - a + 0.62, w: 0.88, y0: 0.98, h: 1.14 },
    ],
  });
  F.wall(a, v1 - 0.06, b, v1 - 0.06, {
    y,
    h,
    t: 0.12,
    c1: K.wall,
    c2: K.rc,
    c: K.wall,
    holes: [{ at: (b - a) / 2, w: 1.4, y0: 0.95, h: 1.2 }],
  });
  F.wall(a + 0.05, v0 + 0.1, a + 0.05, v1 - 0.1, { y, h, t: 0.1, c: K.rc });
  F.wall(b - 0.05, v0 + 0.1, b - 0.05, v1 - 0.1, { y, h, t: 0.1, c: K.rc });
  for (const v of [v0 + 0.06]) F.sheer([M + 0.18, v], [M + 1.06, v], y + 0.98, 1.14, '#3a3d3e', 'bars');
  F.sheer([M - 0.7, v1 - 0.06], [M + 0.7, v1 - 0.06], y + 0.95, 1.2, '#3a3d3e', 'bars');
  stop(F, M, v1 - 0.06, y + 0.9, 1.5, 1.3, 0.2);
  stop(F, M + 0.62, v0 + 0.06, y + 0.93, 0.98, 1.24, 0.2);
  F.pane(M - 0.7, v1 - 0.09, M + 0.7, v1 - 0.09, y + 0.95, 1.2, { thru: true });
  F.detail(() => {
    for (const e of [-1.17, -0.03]) F.box(M + e, v0 + 0.06, y, 0.07, 2.18, 0.16, K.frame);
    F.box(M - 0.6, v0 + 0.06, y + 2.12, 1.2, 0.07, 0.16, K.frame);
    F.box(M - 1.12, v0 + 0.56, y, 0.05, 2.08, 0.9, K.door, { k: 'wood' });
  });
  F.tube(M, (v0 + v1) / 2, y + h, 'E');
  F.fan(M, (v0 + v1) / 2 + 0.8, y + h);
}
// the stair core where the spine crosses a row. s: west edge of the spine strip, vs: south edge, D: depth, dE: how far the east half is shifted north
function core(F, K, s, vs, D, dE, o = {}) {
  const U = (q) => s + q,
    V = (q) => vs + q,
    A = U(1.5),
    B = U(5.1),
    T = TOP;
  solid(F, U(-5.6), V(-D), A, V(-8), -1, T, K.wall, { fine: 1, top: false });
  solid(F, B, V(-D + VD), U(11.2), V(0), -1, T, K.wall, { fine: 1, top: false });
  for (const f of [0, 1, 2]) {
    const q = f ? { t: 0.18, k: K.fk, c: K.fc, edge: K.edge, under: K.ceil } : { t: 1.35, k: K.fk, c: K.fc, edge: K.plinth };
    F.slab(A, V(-D), B, V(0), fy(f), q);
    F.slab(U(-5.6), V(-8), A, V(-5.95), fy(f), q);
    F.slab(B, V(-D), U(11.2), V(-D + VD), fy(f), q);
    F.slab(U(f ? 1 : -5.6), V(-5.95), A, V(0), fy(f), q);
  }
  F.slab(U(-5.6), V(-D) - 0.4, U(11.2), V(0) + 0.4, T + 0.24, {
    t: 0.2,
    k: 'concrete',
    c: '#9c978a',
    edge: K.edge,
    under: K.ceil,
    walk: false,
  });
  // stair well: two flights per storey, light through louvres in the south wall
  F.wall(U(-5.6), V(-5.85), U(1), V(-5.85), { y: FL, h: T - FL, t: 0.18, c: K.cw });
  F.wall(U(-5.6), V(-0.1), U(1.5), V(-0.1), {
    y: -1,
    h: T + 1,
    t: 0.2,
    c1: K.tower || K.wall,
    c2: K.cw,
    c: K.tower || K.wall,
    k: K.tk || 0,
    holes: [0, 1, 2].map((f) => ({ at: 3.4, w: 3.4, y0: 1 + fy(f) + 1, h: 1.5 })),
  });
  for (const f of [0, 1, 2]) {
    F.sheer([U(-3.9), V(-0.1)], [U(-0.5), V(-0.1)], fy(f) + 1, 1.5, K.louvre || '#d9d3c4', 'jaali');
  }
  solid(F, U(-5.6), V(-5.76), U(-1.95), V(-0.2), -0.5, FL + 1.4, K.cw);
  for (const f of [0, 1]) {
    const y = fy(f);
    F.stair(U(1), V(-4.87), 'W', 1.78, 2.9, y, y + 1.65, { solid: !f, rail: 'both', c: K.st || '#a39a8b' });
    F.slab(U(-5.6), V(-5.76), U(-1.9), V(-0.2), y + 1.65, { t: 0.2, k: K.fk, c: K.fc, under: K.ceil });
    F.stair(U(-1.9), V(-1.06), 'E', 1.78, 2.9, y + 1.65, y + 3.3, { solid: !f, foot: f ? 0 : 1.65, rail: 'both', c: K.st || '#a39a8b' });
    F.rail(
      [
        [U(-1.92), V(-4)],
        [U(-1.92), V(-1.95)],
      ],
      y + 1.65,
      { style: 'pipe', c: '#5a5f60' },
    );
    F.rail(
      [
        [U(1.04), f ? V(-5.7) : V(-4)],
        [U(1.04), V(-1.95)],
      ],
      fy(f + 1),
      { style: 'pipe', c: '#5a5f60' },
    );
    F.tube(U(-3.7), V(-3), y + FH + 1.4, 'S');
  }
  // ends of the passage and the east link
  for (const f of [0, 1, 2]) {
    const y = fy(f),
      up = f === 1 && o.up;
    if (f || !o.n) {
      if (!(up && o.n)) F.wall(A, V(-D) + 0.1, B, V(-D) + 0.1, { y, h: 1, t: 0.14, c: K.pc || K.wall });
    }
    if (f || !o.s) {
      if (!(up && o.s)) F.wall(U(1), V(0) - 0.1, B, V(0) - 0.1, { y, h: 1, t: 0.14, c: K.pc || K.wall });
    }
    F.wall(B, V(-D) + 0.12, U(11.2), V(-D) + 0.12, { y, h: f ? 1 : 0.5, t: 0.12, c: K.pc || K.wall });
    F.tube(U(3.3), V(-3.4), y + FH - 0.2, 'E');
    F.tube(U(3.3), V(-D + 1.5), y + FH - 0.2, 'E');
    F.detail(() => {
      const dr = (d, p, a) => {
        pan(F, d, p, a - 0.55, a + 0.55, y, y + 2.2, K.frame);
        pan(F, d, p + (d === 'E' || d === 'S' ? 0.01 : -0.01), a - 0.48, a + 0.48, y, y + 2.12, K.door, 4);
      };
      dr('W', B - 0.012, V(-2.2));
      dr('W', B - 0.012, V(-6));
      dr('E', A + 0.012, V(-D + 2));
      dr('S', V(-8) + 0.012, U(-2.4));
      dr('N', V(-D + VD) - 0.012, U(8.6));
      for (const [d, p, a] of [
        ['N', V(-D) - 0.012, U(-2)],
        ['N', V(-D) - 0.012, U(-4.4)],
        ['S', V(0) + 0.012, U(7)],
        ['S', V(0) + 0.012, U(9.6)],
      ])
        if (d === 'S' || f >= 0) {
          pan(F, d, p, a - 0.4, a + 0.4, y + 1.2, y + 2.2, '#20272b', 5);
          F.box(a, p + (d === 'S' ? 0.2 : -0.2), y + 2.25, 1, 0.06, 0.4, K.edge);
        }
    });
  }
  F.box(U(-2), V(-D + 2.6), T + 0.24, 2.6, 1.7, 2.2, K.tank || '#d8d5ca');
  F.box(U(8), V(-3), T + 0.24, 1.5, 1.5, 1.5, '#22262a', { k: 5 });
}
// the walkway between two cores: v0 north end, v1 south end
function spine(F, K, s, v0, v1, o = {}) {
  const a = s + 1.5,
    b = s + 5.1,
    L = v1 - v0,
    n = max(2, round(L / 3.5)),
    y = FL,
    g = o.gap ?? n >> 1;
  if (!o.noslab) F.slab(a, v0, b, v1, FL, { t: 1.35, k: K.sk || 'stone', c: K.sc || '#a7a79e', edge: K.plinth });
  if (o.two) F.slab(a, v0, b, v1, fy(1), { t: 0.2, k: K.fk, c: K.fc, edge: '#e9e7e0', under: '#eeece4' });
  const roof = o.two ? fy(1) + 2.6 : y + 2.6;
  vault(F, s + 3.3, 4.3, v0 - 0.1, v1 + 0.1, roof, 0.8, K.vault, { under: K.vaultU });
  for (let i = 0; i <= n; i++) {
    const v = min(max(v0 + (L * i) / n, v0 + 0.15), v1 - 0.15);
    for (const u of [a + 0.1, b - 0.1])
      o.two
        ? plainly(F, () => F.col(u, v, FL, roof - FL + 0.05, { w: 0.38, round: true, c: '#a9abc0' }))
        : F.box(u, v, FL, 0.09, 2.6, 0.09, K.post || '#d9d6cc', { k: 5, solid: true, no: 'ud' });
    F.box(s + 3.3, v, roof - 0.06, 3.7, 0.1, 0.09, '#e4e6e2', { no: 'd' });
    if (!o.two)
      F.detail(() => {
        F.quad(
          [
            [s + 1.6, roof + 0.02, v],
            [s + 5, roof + 0.02, v],
            [s + 4.2, roof + 0.62, v],
            [s + 2.4, roof + 0.62, v],
          ],
          [0, 0, 1],
          '#dfe3e0',
          0,
          [
            [0, 9],
            [3, 9],
            [3, 10],
            [0, 10],
          ],
        );
        F.quad(
          [
            [s + 1.6, roof + 0.02, v - 0.03],
            [s + 5, roof + 0.02, v - 0.03],
            [s + 4.2, roof + 0.62, v - 0.03],
            [s + 2.4, roof + 0.62, v - 0.03],
          ],
          [0, 0, -1],
          '#dfe3e0',
          0,
          [
            [0, 9],
            [3, 9],
            [3, 10],
            [0, 10],
          ],
        );
        for (const d of [0, 180])
          for (const e of [-0.75, 0, 0.75])
            disc(F, s + 3.3 + e, v - (d ? 0.03 : 0), roof + 0.32, d, e ? 0.12 : 0.18, K.vaultU || K.vault, 0.012);
      });
  }
  for (const u of [a + 0.1, b - 0.1])
    for (let i = 0; i < n; i++) {
      if (o.rails != null && !o.rails.includes(u < s + 3 ? 'W' : 'E')) continue;
      const p = v0 + (L * i) / n,
        q = v0 + (L * (i + 1)) / n;
      if (o.two)
        F.rail(
          [
            [u, p],
            [u, q],
          ],
          fy(1),
          { style: 'pipe', c: '#d9d8d2', post: 4 },
        );
      if (o.sill && !(o.glass && u > s + 3)) {
        F.slab(u - 0.15, p, u + 0.15, q, FL + 0.22, { t: 0.5, k: 'concrete', c: '#b9b9bd', edge: '#a9abb8' });
        continue;
      }
      if (i === g) continue;
      if (o.glass && u > s + 3) {
        F.pane(u, p, u, q, FL + 0.1, 2.7);
        F.detail(() => {
          for (const e of [0.05, 1.4, 2.8]) F.box(u, (p + q) / 2, FL + e, 0.06, 0.06, q - p, '#2e3234', { k: 5 });
          F.box(u, (p + q) / 2, FL, 0.06, 2.85, 0.06, '#2e3234', { k: 5 });
        });
      } else
        F.rail(
          [
            [u, p],
            [u, q],
          ],
          FL,
          { post: 4, style: o.rs || 'bars', h: o.rh || 0.95, c: o.rc || K.pipe },
        );
    }
  if (o.rails == null)
    for (const [p, q] of [
      [a - 0.5, a],
      [b, b + 0.5],
    ])
      F.slab(p, v0 + (L * g) / n + 0.3, q, v0 + (L * (g + 1)) / n - 0.3, 0.18, { t: 0.6, k: 'concrete', c: '#aaa392' });
  if (K.carpet) lay(F, s + (o.cu ?? 3.2), v0 - 0.1, s + (o.cu ?? 3.2) + 1.55, v1 + 0.1, FL + 0.012, K.carpet, 10);
  for (let i = 0; i < n; i += 2) F.tube(s + 3.3, v0 + (L * (i + 0.5)) / n, o.two ? fy(1) - 0.2 : roof + 0.05, 'S');
}
// things on the lawns
function goal(F, u, v, dir) {
  F.on(u, v, G(F, u, v) - 0.02, dir);
  const c = '#e9e7df';
  for (const s of [-1, 1]) F.box(s * 1.8, 0, 0, 0.09, 2, 0.09, c, { k: 5, solid: true, no: 'd' });
  F.box(0, 0, 2, 3.7, 0.09, 0.09, c, { k: 5 });
  F.detail(() => {
    F.sheer([-1.8, -1], [1.8, -1], 0, 1.4, '#c9c9c2', 'mesh');
  });
  F.off();
}
function net(F, u, v, dir, w = 9, on = 'detail') {
  F.on(u, v, G(F, u, v) - 0.02, dir);
  for (const s of [-1, 1]) F.box((s * w) / 2, 0, 0, 0.09, 2.45, 0.09, '#8b9294', { k: 5, solid: true, no: 'd' });
  F[on](() => F.sheer([-w / 2, 0], [w / 2, 0], 1.45, 0.95, '#d8d8d0', 'mesh'));
  F.off();
}
function court(F, u0, v0, u1, v1, c, lc = '#e8e6dc') {
  const y = 0.05;
  F.slab(u0, v0, u1, v1, y, { t: 0.5, k: 'paint', c, edge: c });
  F.detail(() => {
    for (const [a, b, d, e] of [
      [u0 + 0.6, v0 + 0.6, u1 - 0.6, v0 + 0.7],
      [u0 + 0.6, v1 - 0.7, u1 - 0.6, v1 - 0.6],
      [u0 + 0.6, v0 + 0.6, u0 + 0.7, v1 - 0.6],
      [u1 - 0.7, v0 + 0.6, u1 - 0.6, v1 - 0.6],
      [u0 + 0.6, (v0 + v1) / 2 - 0.05, u1 - 0.6, (v0 + v1) / 2 + 0.05],
    ])
      lay(F, a, b, d, e, y + 0.012, lc);
  });
}
function hoop(F, u, v, dir) {
  F.on(u, v, 0, dir);
  F.box(0, -0.9, 0, 0.16, 3.4, 0.16, '#6b7074', { k: 5, solid: true, no: 'd' });
  F.box(0, -0.4, 3.2, 0.1, 0.1, 1, '#6b7074', { k: 5 });
  F.box(0, 0.1, 2.9, 1.8, 1.05, 0.05, '#e9e7df');
  F.detail(() => {
    F.box(0, 0.35, 3, 0.46, 0.03, 0.46, '#c4502a', { k: 12 });
  });
  F.off();
}

// ==================== Hostel 1 ====================
const K1 = {
  wall: '#e6e3da',
  back: '#ece2c8',
  fk: 'tile',
  fc: '#cbc3b0',
  edge: '#b9b9bd',
  ceil: '#eceae3',
  plinth: '#8d8a84',
  col: '#b7b8c2',
  fin: '#8f93a0',
  panel: '#d3d2cf',
  para: 'pipe',
  pc: '#dedcd6',
  pipe: '#33383b',
  frame: '#cfc8b6',
  door: '#5a2a24',
  cw: '#e9e4d6',
  vault: '#2a5fb8',
  vaultU: '#4f86d0',
  sk: 'tile',
  sc: '#cfc7b2',
  roof: '#a7a194',
  rc: '#cfe0d2',
  rf: '#b9b2a4',
  tank: '#ecebe4',
  tk: 'rock',
  tower: '#d8d3c6',
};
// origin of the wing part: 60 m north of the front
const O1 = 60;
const h1w = H1.part(0, -O1, {
  id: 'h1w',
  name: 'Hostel 1',
  b: 231,
  size: 62,
  build(F) {
    const S = -1.8;
    for (const [vs, W, E, D, dE, i] of [
      [-28.4, -45.7, 47.7, 12.1, 4.1, 2],
      [-58, -45.2, 48.5, 11.1, 3.1, 3],
      [-88, -43.4, 48.5, 13.7, 5.8, 4],
    ]) {
      const v = vs + O1;
      core(F, K1, S, v, D, dE, { n: i < 4, s: true, up: i < 4 || true });
      wing(F, K1, W, S - 5.6, v - 8, v, { s: 'fins', end: 'W', gap: 6 });
      wing(F, K1, S + 11.2, E, v - dE - 8, v - dE, {
        s: 'fins',
        end: 'E',
        gap: 5,
        room: i === 2 ? { k: 9, build: (a, b, p, q) => room1(F, a, b, p, q) } : null,
      });
    }
    // wing 1 has an east half only
    wing(F, K1, 3.3, 44.3, -12.9 + O1, -6.3 + O1, { s: 'fins', end: 'E', gap: 8 });
    F.wall(3.5, -12.8 + O1, 3.5, -10.9 + O1, { y: fy(2), h: 1, t: 0.14, c: K1.pc });
    spine(F, K1, S, -12.9 + O1, -6.25 + O1, { two: true, rails: 'W', gap: -1, sill: true });
    F.wall(-0.3, -6.35 + O1, 3.4, -6.35 + O1, { y: fy(1), h: 1, t: 0.14, c: K1.pc });
    spine(F, K1, S, -28.4 + O1, -12.9 + O1, { two: true, sill: true });
    spine(F, K1, S, -58 + O1, -40.5 + O1, { two: true, glass: true, sill: true });
    spine(F, K1, S, -88 + O1, -69.1 + O1, { two: true, sill: true });
    F.unsure('Low sill without rail: seen up to the first stairs, continued behind them', 0.2, -48 + O1, 1.5);
    // first east court: a garden under palms and tall trees behind a low hedge
    drape(F, 3.35, -28.2 + O1, 7.4, -13.2 + O1, '#59672f', 15, 3, 0.03);
    F.hedge(4.9, -27.4 + O1, 4.9, -20.2 + O1, 0, { h: 0.6 });
    F.hedge(4.9, -17.2 + O1, 4.9, -14 + O1, 0, { h: 0.6 });
    for (const [u, v, q] of [
      [11, -22.5, 8.5],
      [13.6, -18.6, 7.4],
      [23.6, -20.6, 9],
      [31, -20.6, 8],
      [36.4, -17, 7.5],
    ])
      palm(F, u, v + O1, q);
    for (let i = 0; i < 11; i++)
      F.plant(7.4 + i * 3.2, -17.4 - ((i * 37) % 11) * 0.95 + O1, 0, {
        h: 0.8 + (i % 4) * 0.3,
        r: 0.6 + (i % 3) * 0.15,
        pot: false,
        c: ['#4d7a33', '#3f6b2b', '#5d7f35'][i % 3],
      });
    F.unsure('Garden of the first east court: seen, but not where each plant stands', 7, -20.8 + O1, 1.4);
    // east court between wings 2 and 3: round brick bed with cycads, benches, a goal.
    const bv = -50.5 + O1;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 2 * PI;
      F.box(22 + cos(a) * 2.3, bv + sin(a) * 2.3, -0.2, 1.5, 0.6, 0.3, '#9a4f38', { k: 'brick', rot: -a * DEG + 90, solid: true, no: 'd' });
    }
    lay(F, 20, bv - 2, 24, bv + 2, 0.3, '#4d6b2e', 15);
    for (const [u, v] of [
      [22, 0],
      [20.9, 0.6],
      [23, -0.7],
    ])
      F.plant(u, bv + v, 0.25, { h: 1.3, r: 1, pot: false });
    F.hedge(12, bv + 4, 19, bv + 4, 0, { h: 0.7 });
    F.bench(15, bv + 2.4, 0, 1.6, 'S');
    F.bench(30, bv + 1, 0, 1.6, 'W');
    goal(F, 45, -49.5 + O1, 'W');
    net(F, 24, -80 + O1, 'E');
    // cycle shed right behind the front block, on the west side of the walk
    F.box(-2.9, -20.5 + O1, 2.15, 2.4, 0.08, 13, '#7d8a86', { k: 17 });
    for (let i = 0; i < 5; i++)
      for (const u of [-4, -1.8]) F.box(u, -26.6 + O1 + i * 3.05, -0.2, 0.07, 2.4, 0.07, '#2f7a52', { k: 5, solid: true, no: 'ud' });
    for (const u of [-4, -1.8]) F.box(u, -20.5 + O1, 2.08, 0.06, 0.06, 12.6, '#2f7a52', { k: 5 });
    cycles(F, -2.9, -26.6 + O1, -2.9, -14.4 + O1, 13, 0);
    F.unsure('Rooms, washrooms and stores in the wings: only one room was seen', -3, -33 + O1, 1.6);
    F.unsure('Washroom and stores beside the stairs: not seen, doors stay closed', 8, -34 + O1, 1.6);
    F.unsure('What the west courts look like on the ground: not seen', -28, -48 + O1, 1.6);
    F.person(17, bv + 3.4, 0, 160, 'b', {
      hub: [17.6, bv + 4.4],
      say: ['Wing 4 tak kaafi chalna padta hai. || It is quite a walk to Wing 4.'],
    });
    F.person(18.4, bv + 3.2, 0, 220, 'b', {
      hub: [17.6, bv + 4.4],
      say: ['Football khel ke aa {raha|rahi} hoon. Ab mess, phir sona hai. || I am back from football. Now the mess, then sleep.'],
    });
    F.person(1.6, -36 + O1, FL, 0, 'b', {
      say: [
        'Verandah mein hawa achhi aati hai. Kapde clip laga ke sukhana. || There is a good breeze in the verandah. Use clips when you dry clothes.',
      ],
    });
  },
});
function room1(F, a, b, p, q) {
  const y = FL,
    m = (a + b) / 2;
  bed(F, a + 0.6, q - 1.5, y, 'N', '#8a5a63');
  bed(F, b - 0.6, q - 1.5, y, 'N', '#4d6a8c');
  F.table(m, q - 0.42, y, 0.8, 0.62, { c: '#8a6a48', h: 0.75 });
  chair(F, m, q - 1.05, y, 'S', { c: '#2f62ae' });
  for (const u of [a + 0.36, b - 0.36]) {
    F.box(u, p + 1.7, y, 0.5, 1.85, 0.9, '#8d9498', { k: 5, no: 'd' });
    stop(F, u, p + 1.7, y, 0.8, 1.95, 1.2);
  }
  F.box(m, p + 0.45, y + 2.35, b - a, 0.06, 0.8, '#cfc8b6');
  F.detail(() => {
    F.box(m - 0.5, p + 0.45, y + 2.41, 0.7, 0.38, 0.5, '#3d4a63', { k: 'cloth' });
    F.box(m + 0.5, p + 0.45, y + 2.41, 0.6, 0.3, 0.5, '#7a3030', { k: 'cloth' });
    F.box(m - 0.62, q - 0.14, y + 0.85, 0.4, 1.45, 0.05, '#b58a5a', { k: 'cloth' });
    F.box(m + 0.62, q - 0.14, y + 0.85, 0.4, 1.45, 0.05, '#b58a5a', { k: 'cloth' });
  });
}
// the front: entrance, lounge, small court, mess
const h1f = H1.part(-16, 5, {
  id: 'h1f',
  name: 'Hostel 1',
  b: 231,
  size: 36,
  build(F) {
    home(F, H1);
    const y = FL,
      h = 3.5,
      T = y + h,
      C = '#cfd0dc',
      LL = '#f0eee8',
      RB = '#8a3f34',
      TZ = '#9c5a48';
    const W = (a, b, c, d, o) => F.wall(a, b, c, d, { y, h, t: 0.18, c: C, ...o });
    F.slab(-41, -6.2, 7.8, 16, y, { t: 1.35, k: 'mosaic', c: '#a8a294', edge: '#8d8a84' });
    lay(F, -0.3, -6.2, 3.9, 16, y + 0.012, TZ, 8);
    // roof with the hole over the small court; a broad pale band around it
    F.deck(
      [
        [-42, -6.6],
        [8.6, -6.6],
        [8.6, 17.2],
        [-42, 17.2],
      ],
      T + 0.3,
      {
        t: 0.3,
        k: 'concrete',
        c: '#9c978a',
        edge: '#cfd1d8',
        under: '#eeece4',
        walk: false,
        holes: [
          [
            [-13.4, -5.4],
            [-1, -5.4],
            [-1, 1.6],
            [-13.4, 1.6],
          ],
        ],
      },
    );
    for (const [a, b, c, d] of [
      [-42, 17.15, 8.6, 17.15],
      [-42, -6.6, -42, 17.2],
      [8.6, -6.6, 8.6, 17.2],
    ]) {
      const L = hypot(c - a, d - b);
      F.box((a + c) / 2, (b + d) / 2, T - 0.12, 0.12, 1, L, '#c9ccd4', { rot: atan2(c - a, d - b) * DEG });
    }
    F.rail(
      [
        [-41.5, 16.7],
        [8.1, 16.7],
      ],
      T + 0.3,
      { style: 'bars', c: '#1f2325', h: 1 },
    );
    // outside: round white columns, grilled cream windows
    for (let u = -38; u < 8; u += 4.6) if (u < -1 || u > 4.6) F.col(u, 16.75, -0.6, T + 0.5, { w: 0.34, round: true, c: '#ecebe5' });
    W(-41, 16, -0.3, 16, {
      c1: LL,
      c2: C,
      holes: [
        ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ at: i * 3.2, w: 1.7, y0: 1, h: 1.4 })),
        ...[0, 1, 2, 3].map((i) => ({ at: 28.7 + i * 3.2, w: 1.9, y0: 1, h: 1.45 })),
      ],
    });
    W(3.9, 16, 7.8, 16, { holes: [{ at: 2, w: 1.4, y0: 1, h: 1.3 }] });
    for (let i = 1; i < 9; i++) {
      F.sheer([-41 + i * 3.2 - 0.85, 16], [-41 + i * 3.2 + 0.85, 16], y + 1, 1.4, '#e3dcc6', 'bars', { solid: true });
    }
    for (let i = 0; i < 4; i++)
      F.sheer([-12.3 + i * 3.2 - 0.95, 16], [-12.3 + i * 3.2 + 0.95, 16], y + 1, 1.45, '#e3dcc6', 'bars', { solid: true });
    F.sheer([5.2, 16], [6.6, 16], y + 1, 1.3, '#e3dcc6', 'bars', { solid: true });
    W(-14, -6.1, -0.3, -6.1, { h: 2.2, c: LL });
    W(-41, -6.2, -41, 16, { holes: [2, 5.5, 9, 12.5].map((at) => ({ at, w: 2.2, y0: 1, h: 1.6 })) });
    for (const v of [2, 5.5, 9, 12.5])
      F.sheer([-41, -6.2 + v - 1.1], [-41, -6.2 + v + 1.1], y + 1, 1.6, '#4a4d4c', 'bars', { solid: true });
    W(-41, -6.1, -14, -6.1, { holes: [3, 8, 13, 18, 23].map((at) => ({ at, w: 2.4, y0: 1, h: 1.6 })) });
    for (const u of [3, 8, 13, 18, 23])
      F.sheer([-41 + u - 1.2, -6.1], [-41 + u + 1.2, -6.1], y + 1, 1.6, '#4a4d4c', 'bars', { solid: true });
    W(7.8, 16, 7.8, -6.2, {});
    W(3.9, -6.1, 7.8, -6.1, {});
    // corridor: cream and orange walls with a red skirting, guard table, room board, pin boards, columns towards the little court
    W(3.9, 16, 3.9, -6.2, { c1: '#ece0c4', c2: '#ece0c4' });
    W(-0.3, 16, -0.3, 4.2, {
      c1: '#d98a4f',
      c2: '#8fc4e0',
      c: '#d98a4f',
      holes: [
        { at: 4.4, w: 2.4, y0: 1.05, h: 1.5 },
        { at: 9.4, w: 1.4, y0: 0, h: 2.2 },
      ],
    });
    F.sheer([-0.3, 10.4], [-0.3, 12.8], y + 1.05, 1.5, '#efe6cf', 'bars', { solid: true });
    for (const v of [10.4, 11.6, 12.8]) F.box(-0.3, v, y + 1.05, 0.22, 1.5, 0.07, '#efe6cf');
    W(-0.3, 1.7, -0.3, -6.2, { h: 0.7, c: LL });
    for (const v of [1.4, -1.4, -4.2]) F.col(-0.3, v, y, h, { w: 0.32, c: '#7d3a30' });
    for (const u of [-4.6, -9.2]) F.col(u, 1.7, y, h, { w: 0.32, c: '#7d3a30' });
    W(-14, 1.7, -0.3, 1.7, { h: 0.7, c: LL });
    for (const [a, b] of [
      [3.79, 'W'],
      [-0.19, 'E'],
    ])
      pan(F, b, a, b === 'W' ? -6 : 4.4, 15.8, y, y + 0.16, RB);
    F.table(3.3, 12.6, y, 0.7, 1.5, { c: '#6b4a30', block: true });
    chair(F, 3.45, 11.4, y, 'S', { c: '#33373a' });
    F.detail(() => {
      F.box(3.78, 9.2, y + 1.05, 0.05, 1.1, 2, '#8f2f26', { k: 18 });
      F.box(3.78, 2, y + 1.05, 0.05, 1.1, 3, '#8f2f26', { k: 18 });
      F.box(3.78, -2.6, y + 1.05, 0.05, 1.1, 3, '#8f2f26', { k: 18 });
    });
    F.sign('ROOM LOCATE', 3.8, 14.4, y + 1.2, 1.1, 1.2, 'W', { bg: '#f2efe4', fg: '#23507a' });
    for (const [v, l] of [
      [7.6, 0],
      [-4.6, 0],
    ])
      F.detail(() => {
        pan(F, 'W', 3.795, v - 0.55, v + 0.55, y, y + 2.15, '#3a2a22');
        pan(F, 'W', 3.785, v - 0.48, v + 0.48, y, y + 2.1, '#6b4a30', 4);
      });
    for (const v of [13.5, 8, 2.5, -3]) F.tube(1.8, v, T, 'S');
    // the little court is open to the sky
    F.slab(-14, -6, -0.4, 1.6, y + 0.014, { t: 0.01, walk: false, k: 'paint', c: '#59703a' });
    for (const [u, v, q] of [
      [-2.2, -4.6, 1.6],
      [-5, -3, 1.2],
      [-8, -4.8, 1.8],
      [-11.6, -2, 1.4],
      [-6.6, 0.4, 0.8],
      [-12.6, -5, 1.7],
    ])
      F.plant(u, v, y, { h: q, r: q * 0.45, pot: false });
    F.hedge(-13.6, -0.2, -9, -0.2, y, { h: 0.6 });
    // lounge: sky blue over a white dado with a black band, low cushions under the windows, two foosball tables, tub chairs
    const SB = '#8fc4e0';
    W(-14, 4.2, -0.3, 4.2, { c1: SB, c2: '#ecd98f', c: SB, holes: [2, 6.2, 10.4].map((at) => ({ at, w: 2.4, y0: 1.05, h: 1.5 })) });
    for (const u of [-12, -7.8, -3.6]) {
      F.pane(u - 1.2, 4.2, u + 1.2, 4.2, y + 1.05, 1.5);
      F.detail(() => {
        for (const e of [-1.17, -0.4, 0.4, 1.17]) F.box(u + e, 4.2, y + 1.05, 0.07, 1.5, 0.24, '#efe6cf');
        for (const e of [1.05, 1.98, 2.5]) F.box(u, 4.2, y + e, 2.4, 0.06, 0.24, '#efe6cf');
      });
    }
    lay(F, -14, 1.8, -0.42, 4.1, y + 0.012, TZ, 8);
    pan(F, 'N', 4.095, -13.9, -0.4, y, y + 0.16, RB);
    W(-14, 4.2, -14, 16, { c1: LL, c2: SB, c: SB });
    lay(F, -13.9, 4.3, -0.4, 15.9, y + 0.012, '#e6e4dc', 1);
    for (const [d, p, a, b] of [
      ['S', 4.3, -13.9, -0.4],
      ['E', -13.9, 4.3, 15.9],
    ]) {
      pan(F, d, p + 0.005, a, b, y, y + 0.95, '#efece4', 1);
      pan(F, d, p + 0.01, a, b, y + 0.95, y + 1.03, '#1d1d1d');
    }
    pan(F, 'N', 15.895, -13.9, -0.4, y, y + 0.95, '#efece4', 1);
    pan(F, 'N', 15.89, -13.9, -0.4, y + 0.95, y + 1.03, '#1d1d1d');
    pan(F, 'N', 15.895, -13.9, -0.4, y + 2.5, T, SB);
    pan(F, 'W', -0.4, 4.3, 5.8, y, T, SB);
    for (const [a, b, c, d] of [
      [7.4, 10.4, 0, h],
      [12.8, 15.9, 0, h],
      [10.4, 12.8, 0, 1.05],
      [10.4, 12.8, 2.55, h],
    ])
      pan(F, 'W', -0.4, a, b, y + c, y + d, SB);
    F.box(-7.2, 15.2, y, 12.6, 0.32, 1.2, '#7a5a3e', { k: 'wood', solid: true, no: 'd' });
    F.detail(() => {
      for (let i = 0; i < 6; i++)
        F.box(-12.2 + i * 2, 15.2, y + 0.32, 1.8, 0.14, 1.1, ['#a03a34', '#c79a3a', '#3d5a8a'][i % 3], { k: 'cloth' });
      for (let i = 0; i < 4; i++)
        for (const e of [-1.1, 1.1]) F.box(-12.3 + i * 3.2 + e, 15.82, y + 0.95, 0.36, 1.6, 0.05, '#d9cba6', { k: 'cloth' });
    });
    for (const [u, c] of [
      [-10.4, '#1f4f9a'],
      [-7.2, '#6b1f22'],
    ]) {
      F.table(u, 8.2, y, 0.78, 1.45, { c: '#3f8a4a', cl: c, h: 0.9, block: true });
      F.detail(() => {
        for (let i = 0; i < 4; i++) F.box(u, 7.7 + i * 0.33, y + 0.98, 1.35, 0.03, 0.03, '#c9c9c2', { k: 5 });
        for (const e of [-0.38, 0.38]) F.box(u + e, 8.2, y + 0.8, 0.05, 0.22, 1.45, c);
      });
    }
    // round tub chairs in rows towards the screen, red with a few yellow ones; two dark carved panels between the court windows
    for (let i = 0; i < 20; i++) {
      const u = -1.5 - (i % 4) * 1.15,
        v = 9.5 + ((i / 4) | 0) * 0.98,
        c = i % 5 === 3 ? '#e0b22a' : '#b3202a';
      F.on(u, v, y, 268 + ((i * 7) % 9));
      F.detail(() => {
        F.box(0, 0.02, 0.06, 0.5, 0.32, 0.5, c, { no: 'd' });
        for (const a of [-68, 0, 68]) F.box(-sin(a / DEG) * 0.27, -cos(a / DEG) * 0.27, 0.06, 0.42, 0.62, 0.09, c, { rot: a, no: 'd' });
        if (i % 3 === 1) F.box(0, -0.12, 0.4, 0.36, 0.3, 0.12, i % 2 ? '#6a4a8c' : '#e9e6dd', { k: 'cloth' });
      });
      F.off();
      stop(F, u, v, y, 0.62, 0.66, 0.62);
    }
    for (const u of [-9.9, -5.7]) F.box(u, 4.36, y + 1.35, 1.2, 1.1, 0.07, '#3a2a20', { k: 'wood' });
    F.box(-13.55, 10, y, 0.5, 0.5, 1.9, '#a8622e', { k: 'wood', solid: true, no: 'd' });
    F.box(-13.86, 10, y + 1.3, 0.08, 0.9, 1.5, '#15181a', { k: 5 });
    F.shelf(-13.6, 13, y, 'E', 1.6, { h: 1.6, d: 0.35 });
    for (const [u, v] of [
      [-3.6, 7],
      [-7, 7],
      [-10.4, 7],
      [-3.6, 12.4],
      [-7, 12.4],
      [-10.4, 12.4],
    ])
      F.tube(u, v, T, 'E');
    F.fan(-5, 9.6, T);
    F.fan(-10, 11, T);
    // mess: yellow walls, lilac columns and window piers, white tiles below, long rows of steel tables and black folding chairs, serving counters
    const LI = '#b7a5cf',
      YE = '#e3c04a';
    W(-14, 1.6, -14, -6.2, { c1: YE, c2: LL, c: YE });
    W(-14, 4.2, -14, 1.6, { c1: YE, c2: LL, c: YE, holes: [{ at: 1.3, w: 1.8, y0: 0, h: 2.3 }] });
    W(-41, 8, -14, 8, { c1: LL, c2: '#e3c04a', c: '#e3c04a' });
    pan(F, 'E', -40.9, -6, 7.9, y + 2.62, T, YE);
    for (const [d, p, a, b] of [
      ['N', 7.89, -40.9, -14.1],
      ['W', -14.1, -6, 1.9],
      ['W', -14.1, 3.9, 4.2],
    ])
      pan(F, d, p - 0.005, a, b, y, y + 1.05, '#efece4', 1);
    pan(F, 'S', -6, -40.9, -14.1, y, y + 0.95, '#efece4', 1);
    pan(F, 'S', -5.995, -40.9, -14.1, y + 2.65, T, LI);
    for (const [a, b] of [
      [-40.9, -39.2],
      [-36.8, -34.2],
      [-31.8, -29.2],
      [-26.8, -24.2],
      [-21.8, -19.2],
      [-16.8, -14.1],
    ])
      pan(F, 'S', -5.99, a, b, y + 1, y + 2.65, LI);
    lay(F, -40.9, -6, -14.1, 7.9, y + 0.012, '#5f6b60', 8);
    F.detail(() => {
      for (let i = 0; i < 10; i++)
        for (let j = 0; j < 5; j++) {
          const u = -39.6 + i * 2.7,
            v = -4.6 + j * 2.8,
            q = 0.13,
            Y = y + 0.024;
          F.quad(
            [
              [u - q, Y, v],
              [u, Y, v - q],
              [u + q, Y, v],
              [u, Y, v + q],
            ],
            [0, 1, 0],
            '#15181a',
            0,
            [
              [0, 0],
              [q, 0],
              [q, q],
              [0, q],
            ],
          );
        }
    });
    for (const u of [-34, -27.5, -21])
      for (const v of [-1.6, 3.6]) {
        F.col(u, v, y, h, { w: 0.42, c: LI });
        for (const [d, P, A] of [
          ['N', v - 0.22, u],
          ['S', v + 0.22, u],
          ['E', u + 0.22, v],
          ['W', u - 0.22, v],
        ])
          pan(F, d, P, A - 0.22, A + 0.22, y, y + 1.05, '#efece4', 1);
      }
    F.box(-19.5, 7.86, y + 1.35, 2.2, 1.1, 0.05, '#2f6b4a', { rim: 1 });
    for (const v of [-4.2, 0.9, 6])
      for (let i = 0; i < 7; i++) {
        const u = -38 + i * 3;
        F.table(u, v, y, 2.6, 0.75, { c: '#aab0b2', k: 5, h: 0.76 });
        for (const e of [-0.65, 0.65]) for (const s of [-1, 1]) chair(F, u + e, v + s * 0.72, y, s > 0 ? 'N' : 'S', { c: '#1d1f20' });
      }
    for (const v of [-3.4, -0.6]) {
      F.box(-15.4, v, y, 1, 0.9, 2.5, '#b9bec0', { k: 5, solid: true, no: 'd' });
    }
    F.box(-15, 6.8, y, 0.7, 1.3, 1.6, '#c9ced0', { k: 5, solid: true, no: 'd' });
    for (const u of [-38, -33, -28, -23, -18])
      for (const v of [-4, 1, 6]) {
        F.tube(u, v, T, 'E');
        if (v === 1) F.fan(u + 2.4, v, T);
      }
    F.sheer([-14, 2], [-14, 3.8], y + 2.3, 0.9, '#5b3d2b', 'bars');
    // behind the yellow wall: closed
    F.wall(-14.05, 8, -14.05, 16, { y, h, t: 0.1, c: LL });
    F.unsure('TT room and store on the posted plan: inside not seen', -27, 12, 1.6);
    F.unsure('TV room and lounge: seen; how the chairs stand changes from video to video', -12.8, 12, 1.6);
    F.unsure('Gym, yoga, games and study room upstairs: seen, but not where they are', -6, 2.9, 1.9);
    F.unsure('Offices beside the entrance: not seen', 5.9, 8, 1.6);
    F.unsure('Exact sizes of lounge and mess are read off a posted plan', -15, 2.9, 2.6);
    // the porch: blue sheets on steel, dark board, steps on both sides of a ramp
    F.slab(-3.4, 16, 7, 18.4, y, { t: 1.4, k: 'mosaic', c: '#a39a8b', edge: '#8d8a84' });
    for (const u of [-1.7, 5.3]) {
      F.stair(u, 19.6, 'N', 3, 1.2, -0.33, y, { c: '#a39a8b', foot: 0.6 });
    }
    F.stair(1.8, 22.6, 'N', 2.6, 4.2, -0.33, y, { rise: 0.03, k: 'paver', c: '#5d5a57', foot: 0.6 });
    for (const u of [0.42, 3.18])
      F.rail(
        [
          [u, 18.5],
          [u, 22.4],
        ],
        -0.1,
        { style: 'pipe', c: '#dedad0', h: 1.05 },
      );
    for (const [a, b] of [
      [-3.35, -3.35],
      [6.95, 6.95],
    ])
      F.rail(
        [
          [a, 16.2],
          [b, 18.4],
        ],
        y,
        { style: 'pipe', c: '#dedad0' },
      );
    vault(F, 1.8, 9.6, 16.2, 22.4, 3.55, 1, '#3a78c8', { under: '#6fa3dc' });
    for (const u of [-2.7, 6.3])
      for (const v of [17.4, 20, 22.2]) F.box(u, v, -0.7, 0.1, 4.3, 0.1, '#8b9294', { k: 5, solid: true, no: 'ud' });
    for (const v of [17.4, 22.2]) F.box(1.8, v, 3.5, 9.2, 0.12, 0.1, '#8b9294', { k: 5 });
    F.sign('HOSTEL No.1', 1.8, 22.32, 3.62, 4.4, 0.62, 'S', { bg: '#33373b', fg: '#f2f1ec' });
    F.tube(1.8, 19, 3.6, 'E');
    F.entrance(1.8, 16.2, 'S', 3.6);
    // the tall white board with its motto
    F.box(-6.4, 19.4, -0.6, 1.9, 4, 0.3, '#efeee8', { solid: true, block: true, no: 'd' });
    F.box(-6.4, 19.4, 3.4, 2.1, 0.3, 0.44, '#1f2226');
    F.sign('HOSTEL ONE', -6.4, 19.58, 2.1, 1.6, 0.34, 'S', { bg: '#d9d8d1', fg: '#23272a', board: false });
    F.sign('1', -6.4, 19.58, 1.2, 0.7, 0.85, 'S', { bg: '#d9d8d1', fg: '#23272a', board: false });
    F.sign('The Enlightened Abode', -6.4, 19.58, 0.75, 1.7, 0.26, 'S', { bg: '#d9d8d1', fg: '#23272a', board: false });
    // paved yard: terracotta troughs, pots and shrubs along the wall, shrubs around the board, many cycles
    drape(F, -20, 16.05, 14, 30.6, '#9a948a');
    drape(F, -1, 30.6, 4.2, 33.6, '#9a948a', 13, 1.5);
    drape(F, 0.4, 22.4, 3.2, 33.8, '#9a948a', 13, 0.75, 0.13);
    for (const u of [-4.5, -8.6, -9.7, -10.8, 8.4, 9.5, 10.6]) {
      F.box(u, 17.7, -0.34, 0.95, 0.32, 0.32, '#a5563a', { solid: true, no: 'd' });
      F.plant(u, 17.7, -0.1, { h: 0.55, r: 0.4, pot: false });
    }
    for (let i = 0; i < 13; i++)
      F.plant(-37.4 + i * 2.5, 17.5 + (i % 2) * 0.5, -0.35, {
        h: 0.7 + ((i * 5) % 4) * 0.27,
        r: 0.5 + (i % 3) * 0.15,
        pot: false,
        c: ['#4d7a33', '#3f6b2b', '#5d7f35'][i % 3],
      });
    for (const [u, v, q] of [
      [-7.6, 20.2, 1.3],
      [-6.6, 20.5, 1],
      [-5.4, 20.2, 1.4],
      [-4.9, 19.2, 1.2],
      [-7.9, 19, 1.5],
    ])
      F.plant(u, v, -0.4, { h: q, r: 0.7, pot: false, c: '#3f6b2b' });
    for (const [u, v] of [
      [-3.9, 18],
      [-4, 21.4],
      [7.4, 18.2],
      [7.6, 19.4],
      [11.8, 17.6],
      [12.8, 17.6],
      [-11.9, 17.8],
      [-12.9, 18.4],
    ])
      F.plant(u, v, G(F, u, v) - 0.02, { h: 0.7 });
    for (const [u, v] of [
      [-9.6, 19.6],
      [9.4, 19.4],
      [7.8, 21.6],
    ])
      F.plant(u, v, G(F, u, v) - 0.1, { h: 1.1, r: 1.05, pot: false, c: '#4a6f2f' });
    cycles(F, 9, 22.6, 14, 22.4, 5);
    cycles(F, -20.5, 20.6, -11.5, 20.6, 8);
    cycles(F, -19.5, 24.6, -9.8, 24.6, 8);
    F.unsure('Paved yard: seen; how far it reaches and what grows where is a guess', -13, 27, 1.3);
    F.person(3.25, 11.4, y, 'S', 'guard', {
      seat: 0.45,
      say: ['Namaskar. Register mein naam likhiye, phir andar jaiye. || Hello. Write your name in the register, then go in.'],
    });
    F.person(-5.4, 8.2, y, 'W', 'b', {
      hub: [-7.2, 8.2],
      say: ['Ek game aur, phir padhna hai. || One more game, then I have to study.'],
    });
    F.person(-9, 8.2, y, 'E', 'b', {
      hub: [-7.2, 8.2],
      say: ['Ruk, yeh point khatam hone de. || Wait, let us finish this point.'],
    });
    F.person(-29, 1.62, y, 'N', 'b', {
      seat: 0.45,
      say: ['@meal Aaj khana theek hai. || The food is all right today.'],
    });
    F.person(-15.1, 2.9, y, 'W', 'cook', {
      say: ['@11-23 Bolo, kya du? Roti garam hai. || Tell me, what will you have? The roti is hot.'],
    });
    F.arrive('Hostel 1', 1.8, 27, G(F, 1.8, 27), 'N');
    F.arrive('Hostel 1 mess', -20, 3, y, 'W');
    F.back();
  },
});
const h1c = (() => {
  const f = frame(138, -337, 2.4, 53);
  return f.part(0, 0, {
    id: 'h1c',
    name: 'Hostel 1 canteen',
    b: 232,
    size: 20,
    build(F) {
      const L = ([x, z]) => F.local(x, z),
        P = [
          [126.9, -346.1],
          [128, -327.1],
          [152.2, -327.1],
          [151.6, -334.1],
          [133.3, -334.1],
          [133.4, -346.3],
        ].map(L);
      F.mass(P, -0.8, 3.5, { style: 'plain', c: '#dfe3e8', parapet: 0.4, roof: '#a7a194' });
      const s = P[1],
        e = P[2],
        r = atan2(e[1] - s[1], e[0] - s[0]);
      F.on(s[0], s[1], 0, -r * DEG);
      // counters under a green net, orange chairs outside
      for (let i = 0; i < 4; i++) {
        const u = 3 + i * 5.6;
        pan(F, 'S', 0.015, u - 2.1, u + 2.1, 1, 2.6, '#2b3134', 5);
        F.box(u, 0.3, 0.85, 4.2, 0.08, 0.6, '#b9bec0', { k: 5 });
      }
      for (let i = 0; i < 5; i++) F.box(1 + i * 5.5, 4.4, -1.6, 0.08, 4.4, 0.08, '#8b9294', { k: 5, solid: true, no: 'ud' });
      F.box(12, 2.4, 2.8, 24, 0.05, 4.2, '#3c7a4c', { k: 'mesh' });
      for (let i = 0; i < 4; i++) {
        const u = 3.4 + i * 5.4,
          g = G(F, u, 2.6);
        F.table(u, 2.6, 0, 1, 1, { c: '#d8d4c8' });
        for (const d of [0, 90, 180, 270]) chair(F, u - sin(d / DEG) * 0.85, 2.6 - cos(d / DEG) * 0.85, 0, d, { c: '#d9722a' });
      }
      F.slab(0, 0.05, 24, 4.6, 0.03, { t: 1.6, k: 'paver', c: '#8f8a80' });
      F.off();
      F.unsure('Inside of the canteen block: not seen, only the counters outside', 2, 4, 1.6);
      const q = L([139, -324.6]);
      F.person(q[0], q[1], 0.03, 'N', 'b', {
        say: ['Raat ko maggi yahin milti hai. || You get Maggi here at night.'],
      });
    },
  });
})();
const h1g = H1.part(1.6, 31.3, {
  id: 'h1g',
  name: 'Hostel 1',
  size: 14,
  build(F) {
    F.y = ground(F.x, F.z);
    mesh(F, -22.9, -3.4, -10.6, -3.2);
    mesh(F, -10.6, -3.2, -7.6, -0.2);
    mesh(F, -7.6, -0.2, -2.8, 0);
    mesh(F, 2.8, 0, 7.2, -0.3);
    mesh(F, 7.2, -0.3, 9.8, -3.2);
    mesh(F, 9.8, -3.2, 13.6, -3.3);
    gate(F, 4.4, { pier: '#d9dbe0', pk: 'concrete', lc: '#e0b22a', cap: '#b9b9bd', ph: 1.45 });
    F.unsure('Yellow gate leaves are from 2013, no newer picture', 2.8, 0.6, 1.6);
  },
});

// ==================== Hostel 2 ====================
const K2 = {
  wall: '#dcc6a4',
  back: '#f0e2a4',
  fk: 'concrete',
  fc: '#8a5a4c',
  edge: '#b8a68a',
  ceil: '#efe8d4',
  plinth: '#94908a',
  col: '#d8c3a6',
  para: 'solid',
  pc: '#d3c0a4',
  endh: 3.1,
  beam: 1,
  pipe: '#dedad0',
  frame: '#8a7a60',
  door: '#5b4636',
  cw: '#efe4c0',
  vault: '#1f4fa6',
  vaultU: '#4d8fd6',
  carpet: '#b5434a',
  sk: 'stone',
  sc: '#a9aba6',
  roof: '#a7a194',
  rc: '#efe3b4',
  rf: '#e6e2d6',
  rk: 'tile',
  sill: '#d3c0a4',
  shut: '#c9bd9d',
  tower: '#d9c4a4',
  tank: '#bfc3c4',
};
const O2 = 45;
const h2w = H2.part(0, -O2, {
  id: 'h2w',
  name: 'Hostel 2',
  b: 250,
  size: 66,
  build(F) {
    const S = -4.6;
    for (const [vs, W, E, D, dE, i] of [
      [-26.9, -48.6, 44.9, 12.2, 4.1, 2],
      [-56.5, -47.8, 45.8, 11.1, 3.1, 3],
      [-86.5, -46.1, 45.8, 13.7, 5.8, 4],
    ]) {
      const v = vs + O2;
      core(F, K2, S, v, D, dE, { n: i < 4, s: true });
      wing(F, K2, W, S - 5.6, v - 8, v, { s: 'box', end: 'W', gap: 6 });
      wing(F, K2, S + 11.2, E, v - dE - 8, v - dE, {
        s: 'plain',
        end: 'E',
        gap: 5,
        room: i === 2 ? { k: 3, build: (a, b, p, q) => room2(F, a, b, p, q) } : null,
      });
    }
    // row 1: east half, and the narrow west half
    const v1 = 1 + O2;
    wing(F, K2, 0.5, 41.5, -11.4 + O2, -3.6 + O2, { s: 'plain', end: 'E', gap: 6 });
    wing(F, K2, -43.8, -3.1, -4.8 + O2, 1.4 + O2, { s: 'plain', end: 'W', gap: 6 });
    solid(F, 0.62, -3.62 + O2, 5.4, 1 + O2, -1, TOP, K2.wall);
    for (const f of [1, 2]) {
      F.wall(0.7, -11.3 + O2, 0.7, -9.4 + O2, { y: fy(f), h: 1, t: 0.14, c: K2.pc });
      F.wall(-3.3, -4.7 + O2, -3.3, -2.8 + O2, { y: fy(f), h: 1, t: 0.14, c: K2.pc });
    }
    F.unsure('Narrow west half of the first row: outline seen from above, face continued', -24, -6 + O2, 1.6);
    spine(F, K2, S, -56.5 + O2, -39.1 + O2, {});
    spine(F, K2, S, -86.5 + O2, -67.6 + O2, {});
    spine(F, K2, S, -26.9 + O2, -11.5 + O2, {});
    // through the first row to the porch: the same walk under the blue sheets
    spine(F, K2, S, -11.5 + O2, 1 + O2, { rails: '', gap: -1 });
    spine(F, K2, S, 1 + O2, 16 + O2, { rails: 'E', gap: -1 });
    F.slab(S + 1, 1.6 + O2, S + 1.5, 15.8 + O2, 0.18, { t: 0.6, k: 'concrete', c: '#aaa392' });
    for (let i = 0; i < 5; i++)
      for (const u of [S + 1.6, S + 5])
        F.box(u, min(max(1 + 3.75 * i, 1.15), 15.85) + O2, -0.2, 0.32, 0.75, 0.32, '#8f8b82', { k: 'rock', solid: true, no: 'd' });
    F.box(-11.6, 9.6 + O2, -0.4, 0.4, 2, 11.5, '#8f8b82', { k: 'rock', solid: true, block: true, no: 'd' });
    F.unsure('Rubble wall beside the walk: seen at the edge of a picture, place is a guess', -11.2, 9.6 + O2, 1.5);
    F.col(12, -104 + O2, -1, 17, { w: 4.6, round: true, c: '#b9b7ae', k: 3 }); // the grey water tower behind the last row
    // courts: football west, cricket and lawn, basketball in the north-east
    goal(F, -45, -46 + O2, 'E');
    goal(F, -14, -46 + O2, 'W');
    net(F, -26, -16 + O2, 'E', 9, 'loose'); // it crosses the pitch: js/cricket.js takes it down for a match
    court(F, 14, -83 + O2, 40, -71 + O2, '#6f7f86');
    hoop(F, 14.6, -77 + O2, 'E');
    hoop(F, 39.4, -77 + O2, 'W');
    F.unsure('Rooms, washrooms and stores in the wings: only one kind of room was seen', 2, -31 + O2, 1.6);
    F.unsure('Lounge, gym and reading room of Hostel 2: no picture found', 4, -6 + O2, 1.6);
    F.person(18, -20 + O2, 0, 40, 'b', {
      hub: [18.8, -19 + O2],
      say: ['Is lawn pe cricket mana hai, phir bhi sab khelte hain. || Cricket is not allowed on this lawn, but everybody plays.'],
    });
    F.person(19.6, -20 + O2, 0, 320, 'b', {
      hub: [18.8, -19 + O2],
      say: ['Ball teesre floor pe chali gayi. Koi le aao. || The ball went up to the third floor. Somebody get it.'],
    });
    F.person(-0.9, -31 + O2, FL, 180, 'b', {
      say: ['Red carpet kisi event ke liye laga tha, phir hataya nahi. || The red carpet was put down for some event and then stayed.'],
    });
    F.arrive('Hostel 2 courtyard', 24, -20 + O2, G(F, 24, -20 + O2), 'N');
  },
});
function room2(F, a, b, p, q) {
  const y = FL,
    m = (a + b) / 2;
  bed(F, b - 0.6, q - 1.1, y, 'N', '#4a4d55', '#1f2224');
  F.table(a + 0.55, q - 1.3, y, 0.7, 1.15, { c: '#1f1d1c', cl: '#1f1d1c' });
  chair(F, a + 1.25, q - 1.3, y, 'W', { c: '#2f62ae' });
  F.box(a + 0.3, p + 1.5, y, 0.5, 2.7, 1.5, '#efe6c4', { solid: true, block: true, no: 'd' });
  F.detail(() => {
    for (let i = 0; i < 4; i++) pan(F, 'E', a + 0.56, p + 0.85, p + 2.15, y + 0.25 + i * 0.62, y + 0.75 + i * 0.62, '#4a3a2e');
  });
}
// porch, drive, gate: a dark board with yellow letters, a red gate, the sunset board on two posts
const h2p = H2.part(-1.3, 17, {
  id: 'h2q',
  name: 'Hostel 2',
  b: 250,
  size: 26,
  build(F) {
    const y = FL;
    F.slab(-4.6, -1, 4.6, 3.2, y, { t: 1.4, k: 'stone', c: '#a9aba6', edge: '#94908a' });
    for (const u of [-4.2, 4.2]) for (const v of [-0.6, 2.8]) F.col(u, v, y, 2.7, { w: 0.32, c: '#2b2d30' });
    F.slab(-5, -1.4, 5, 3.6, y + 3.3, { t: 0.6, k: 'concrete', c: '#8d897f', edge: '#23262a', under: '#d9d6cc', walk: false });
    F.sign('HOSTEL 2', 0, 3.62, y + 2.76, 3.6, 0.46, 'S', { bg: '#23262a', fg: '#f0c22e', board: false });
    F.stair(0, 4.35, 'N', 5, 0.62 * 1.8, G(F, 0, 4.8), y, { c: '#a39a8b', foot: 0.6 });
    F.rail(
      [
        [-4.5, -0.9],
        [-4.5, 3.1],
      ],
      y,
      { style: 'pipe', c: '#dedad0' },
    );
    F.rail(
      [
        [4.5, -0.9],
        [4.5, 3.1],
      ],
      y,
      { style: 'pipe', c: '#dedad0' },
    );
    F.rail(
      [
        [-4.5, 3.1],
        [-2.5, 3.1],
      ],
      y,
      { style: 'pipe', c: '#dedad0' },
    );
    F.rail(
      [
        [2.5, 3.1],
        [4.5, 3.1],
      ],
      y,
      { style: 'pipe', c: '#dedad0' },
    );
    F.tube(0, 1, y + 2.68, 'E');
    F.table(-3.2, 0.6, y, 0.7, 1.3, { c: '#6b4a30', block: true });
    chair(F, -3.9, 0.6, y, 'E', { c: '#33373a' });
    F.entrance(0, 3.1, 'S', 4.6);
    F.person(-3.75, 0.6, y, 'E', 'guard', {
      seat: 0.45,
      say: ['ID card dikhaiye. Bas entry karni hai, do second. || Your ID card, please. It is only for the register, two seconds.'],
    });
    cycles(F, -6.6, 3, -6.6, 13, 10); // the drive: kerbs, a raised bed with a stone edge on the left, stone paving, a lamp on a plinth and a red bench on the right
    for (const [u, w] of [
      [-1.75, 0.16],
      [4.05, 0.16],
    ])
      run(F, u, 8, u, 37, 2.9, (p, q, y, l) =>
        F.box(u, (p[1] + q[1]) / 2, y - 0.3, w, 0.42, l + 0.03, '#b9b4a8', { k: 'concrete', no: 'd' }),
      );
    run(F, -2.6, 9.5, -2.6, 35, 2.55, (p, q, y, l) => {
      const v = (p[1] + q[1]) / 2;
      F.box(-2.6, v, y - 0.8, 0.34, 1.25, l + 0.03, '#8f8b82', { k: 'rock', solid: true, no: 'd' });
    });
    for (let i = 0; i < 17; i++) {
      const u = -3.5 - (i % 2) * 0.8,
        v = 10 + i * 1.5;
      F.plant(u, v, G(F, u, v) + 0.05, { h: 0.8 + (i % 3) * 0.3, r: 0.6, pot: false, c: ['#a03a3a', '#4d7a33', '#5d7f35'][i % 3] });
    }
    drape(F, 4.2, 8, 5.7, 36, '#a19c8e', 2);
    {
      const y = G(F, 6.1, 22);
      F.box(6.1, 22, y - 0.5, 0.6, 1, 0.6, '#8f8b82', { k: 'rock', solid: true, no: 'd' });
      F.box(6.1, 22, y + 0.5, 0.12, 4.2, 0.12, '#3a3f42', { k: 5, solid: true });
      F.box(5.7, 22, y + 4.6, 0.95, 0.1, 0.26, '#e9e6d6');
    }
    {
      const y = G(F, 5.2, 16);
      F.bench(5.2, 16, y, 1.7, 'W', { c: '#a3262a', k: 'bars', cl: '#5b1c1c' });
      F.detail(() => F.box(5.42, 16, y + 0.55, 0.05, 0.4, 1.7, '#a3262a', { k: 12 }));
    }
    bush(F, 6.6, 6, 6.6, 20, 0.9, 0.8);
    F.arrive('Hostel 2', 0.4, 14, G(F, 0.4, 14), 'N');
  },
});
const h2g = H2.part(-0.3, 55.2, {
  id: 'h2h',
  name: 'Hostel 2',
  size: 20,
  build(F) {
    F.y = ground(F.x, F.z);
    gate(F, 6.4, { pier: '#cfc6b4', pk: 'rock', pw: 1.1, ph: 1.4, cap: '#3a64a8', lc: '#7a1f22', fc: '#651a1d' });
    const g = G(F, -6.6, 0.6);
    for (const s of [-0.85, 0.85]) F.box(-6.6 + s, 0.6, g - 0.5, 0.09, 3.6, 0.09, '#c9c9c2', { k: 5, solid: true, no: 'd' });
    F.sign('WILD ONES\n \n \n \nHOSTEL 2\n ', -6.6, 0.68, g + 0.95, 1.6, 2.2, 'S', { bg: '#d9543c', fg: '#f4e6c8', rim: '#c9c9c2' });
    // mountain, forest strip, and the wolf on its cliff, as plain dark shapes
    const Z = (z, c, ...p) =>
        F.quad(
          p.map(([a, b]) => [-6.6 + a, g + b + 0.24, z]),
          [0, 0, 1],
          c,
          0,
          [
            [0, 9],
            [1, 9],
            [1, 10],
            [0, 10],
          ],
        ),
      K = '#241a1c';
    Z(0.7, '#a33a30', [-0.35, 1.75], [0.8, 1.75], [0.34, 2.5], [0.2, 2.5]);
    Z(0.704, '#33211f', [-0.8, 1.6], [0.8, 1.6], [0.8, 1.86], [-0.8, 1.86]);
    Z(0.708, K, [-0.8, 1.6], [-0.1, 1.6], [-0.22, 2.08], [-0.8, 2.12]);
    Z(0.711, K, [-0.66, 2.2], [-0.34, 2.2], [-0.32, 2.34], [-0.66, 2.32]);
    Z(0.711, K, [-0.4, 2.28], [-0.3, 2.26], [-0.22, 2.5], [-0.3, 2.52]);
    Z(0.711, K, [-0.32, 2.44], [-0.22, 2.46], [-0.14, 2.6], [-0.18, 2.61]);
    for (const e of [-0.62, -0.4]) Z(0.711, K, [e, 2.06], [e + 0.05, 2.06], [e + 0.06, 2.24], [e, 2.24]);
    F.box(-7.55, 0.62, g + 0.9, 0.07, 2.4, 0.12, '#c9c9c2', { k: 5 });
    F.box(-5.65, 0.62, g + 0.9, 0.07, 2.4, 0.12, '#c9c9c2', { k: 5 });
    mesh(F, -9, -1.6, -4.6, 0);
    mesh(F, 4.6, 0, 8.4, -1.4);
    F.person(4.8, -3, G(F, 4.8, -3), 200, 'b', {
      say: [
        'Seedha andar jao, neeli chhat ke neeche. Red carpet dikhega. || Go straight in, under the blue roof. You will see the red carpet.',
      ],
    });
  },
});
// the mess hall east of the drive, one storey, with the line drawing on its west wall
const h2m = (() => {
  const f = frame(-10.8, -338.2, -4.1, 50.1);
  return f.part(0, 0, {
    id: 'h2m',
    name: 'Hostel 2 mess',
    b: 294,
    size: 30,
    build(F) {
      const y = 0.35,
        h = 3.9,
        T = y + h,
        C = '#e9d9a2',
        a = -20.6,
        b = 20.6,
        p = -17.4,
        q = 17.4,
        m = 4,
        IN = '#f1e6b8';
      const W = (u, v, s, t, o) => F.wall(u, v, s, t, { y: -1, h: T + 1, t: 0.2, c: C, ...o });
      F.slab(a, p, m, q, y, { t: 1.4, k: 'mosaic', c: '#a6a8a0', edge: '#94908a' });
      F.slab(a - 0.7, p - 0.6, b + 0.6, q + 0.7, T + 0.3, {
        t: 0.3,
        k: 'concrete',
        c: '#9c978a',
        edge: '#c4c0b4',
        under: '#efece0',
        walk: false,
      });
      const H = (L, s) => Array.from({ length: s }, (_, i) => ({ at: ((i + 0.5) * L) / s, w: 2.2, y0: 1 + y + 1, h: 1.7 }));
      W(a, q, a, p, { c1: IN, c2: C, holes: [{ at: 8, w: 2.4, y0: 1 + y, h: 2.4 }] });
      W(a, p, m, p, { c1: IN, c2: C, holes: H(m - a, 6) });
      W(a, q, m, q, { c1: C, c2: IN, c: '#a9b8c2', holes: H(m - a, 6) });
      F.wall(m, p, m, q, { y, h, t: 0.2, c1: IN, c2: C, c: IN });
      for (const v of [p, q])
        for (let i = 0; i < 6; i++) {
          const u = a + ((i + 0.5) * (m - a)) / 6;
          F.sheer([u - 1.1, v], [u + 1.1, v], y + 1, 1.7, '#23262a', 'bars', { solid: true });
          F.detail(() => {
            for (const e of [-1.1, 0, 1.1]) F.box(u + e, v, y + 1, 0.07, 1.7, 0.1, '#23262a', { k: 5 });
            F.box(u, v, y + 2.1, 2.2, 0.06, 0.1, '#23262a', { k: 5 });
          });
        }
      F.mass(R4(m + 0.1, p, b, q), -1, T, { style: 'plain', c: C, parapet: 0 });
      for (let i = 0; i < 5; i++) pan(F, 'S', q + 0.015, m + 1 + i * 3.1, m + 3.4 + i * 3.1, y + 0.9, y + 2.9, '#6f858c', 17);
      pan(F, 'S', q + 0.12, a, b, y + 3.1, T, '#a9b8c2');
      // inside: cream columns with tiles below, white hanging lights, white tables and black folding chairs
      for (const u of [-14.4, -8.2, -2])
        for (const v of [-9, 0, 9]) {
          F.col(u, v, y, h, { w: 0.5, c: IN });
          for (const [d, P, A] of [
            ['N', v - 0.26, u],
            ['S', v + 0.26, u],
            ['E', u + 0.26, v],
            ['W', u - 0.26, v],
          ])
            pan(F, d, P, A - 0.26, A + 0.26, y, y + 1.05, '#eeece4', 1);
        }
      for (const v of [-9, 0, 9]) F.box((a + m) / 2, v, T - 0.45, m - a, 0.45, 0.36, IN, { no: 'u' });
      pan(F, 'E', a + 0.115, p + 0.1, q - 0.1, y, y + 0.95, '#eeece4', 1);
      pan(F, 'W', m - 0.115, p + 0.1, q - 0.1, y, y + 1.05, '#eeece4', 1);
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 9; j++)
          lay(F, -18.4 + i * 3.2 - 0.09, -15 + j * 3.7 - 0.09, -18.4 + i * 3.2 + 0.09, -15 + j * 3.7 + 0.09, y + 0.012, '#2a2c2c');
      for (const v of [-13.2, -5.2, 3.6, 13])
        for (let i = 0; i < 5; i++) {
          const u = -17 + i * 3.6;
          F.table(u, v, y, 2.4, 0.8, { c: '#dcdcd4' });
          for (const e of [-0.6, 0.6]) for (const s of [-1, 1]) chair(F, u + e, v + s * 0.75, y, s > 0 ? 'N' : 'S', { c: '#17191a' });
        }
      F.detail(() => {
        for (const v of [-13.2, -5.2, 3.6, 13])
          for (let i = 0; i < 4; i++) {
            const u = -15.4 + i * 4.6;
            F.box(u, v, T - 1.35, 1.9, 0.07, 0.3, '#f6f4ea', { k: 'lamp' });
            for (const e of [-0.8, 0.8]) F.box(u + e, v, T - 1.3, 0.02, 1.3, 0.02, '#d8d8d0', { k: 5 });
          }
      });
      for (const v of [-13.2, -5.2, 3.6, 13]) for (let i = 0; i < 4; i++) F.glow(-15.4 + i * 4.6, v, T - 1.4, 7, 0.8);
      for (const u of [-11, -5]) for (const v of [-4.5, 4.5]) F.fan(u, v, T);
      F.box(m - 0.7, -4, y, 0.8, 0.9, 6, '#b9bec0', { k: 5, solid: true, no: 'd' });
      F.unsure('Kitchen and stores behind the mess hall: not seen', m + 0.6, -8, 1.8);
      F.unsure('Place of the hall inside this block and its door are a guess; the room was seen', a + 1, 9.4, 2.9);
      // west wall: black line drawing with the words
      const X = a - 0.105,
        K = '#1f2122',
        ln = (v0, y0, v1, y1, w = 0.07) => strip(F, [X - 0.012, y0, v0], [X - 0.012, y1, v1], w, [-1, 0, 0], K, 0);
      F.sign('INSIDE ALL OF US', X, -7.6, y + 2.3, 5.6, 0.62, 'W', { bg: '#b3a77f', fg: K, board: false });
      F.sign('IS A WILD ONE', X, -7.6, y + 1.5, 5, 0.62, 'W', { bg: '#b3a77f', fg: K, board: false });
      for (const s of [-1, 1]) {
        const c = -1.4;
        ln(c + s * 0.3, 1.3, c + s * 0.75, 2.2);
        ln(c + s * 0.75, 2.2, c + s * 0.62, 3.1);
        ln(c + s * 0.75, 2.3, c + s * 1.5, 3);
        ln(c + s * 1.5, 3, c + s * 1.45, 3.6);
        ln(c + s * 1.1, 2.65, c + s * 1.7, 2.6);
        ln(c + s * 0.3, 1.3, c + s * 0.12, 0.75);
        ln(c + s * 0.3, 1.35, c + s * 0.7, 1.5);
      }
      ln(-1.52, 0.75, -1.28, 0.75);
      F.slab(a - 1.3, q - 9.4, a, q - 6.6, 0.17, { t: 0.8, k: 'concrete', c: '#aaa392' });
      F.hedge(a + 1, q + 2.2, b - 1, q + 2.2, G(F, 0, q + 2.2), { h: 0.6 });
      F.entrance(a, q - 8, 'W', 2.4);
      F.person(-13.4, 3.6 - 1.27, y, 'S', 'b', {
        seat: 0.45,
        say: ['@meal Extra dahi le liya? Le lo, baad mein khatam ho jata hai. || Did you take extra curd? Take it, it runs out later.'],
      });
      F.person(m - 1.9, -4, y, 'W', 'cook', {
        say: ['@meal Aage aao, line mat roko. Dal ya sambar? || Move up, do not hold up the queue. Dal or sambar?'],
      });
      F.arrive('Hostel 2 mess', a + 3, q - 8, y, 'E');
    },
  });
})();
const h2c = (() => {
  const f = frame(-69.4, -334.9, -7, 47.7);
  return f.part(0, 0, {
    id: 'h2c',
    name: 'Hostel 2 canteen',
    b: 251,
    size: 14,
    build(F) {
      const P = [
        [-74.1, -344.6],
        [-76.1, -326.3],
        [-64.5, -324.7],
        [-62.8, -343.7],
      ].map((p) => F.local(...p));
      F.mass(P, -1, 3.4, { style: 'plain', c: '#d9cdb0', parapet: 0.35 });
      F.box(6.9, 0, 2.6, 2.4, 0.06, 13, '#7d8a86', { k: 17 });
      for (const v of [-6, 0, 6]) F.box(7.9, v, -1.2, 0.08, 3.9, 0.08, '#8b9294', { k: 5, solid: true, no: 'ud' });
      for (const v of [-4, 1.5]) pan(F, 'E', 5.95, v - 1.3, v + 1.3, 1, 2.3, '#2b3134', 5);
      F.unsure('Canteen block: only its outline and label are known', 6.6, 4.8, 1.6);
    },
  });
})();

// ==================== Hostel 3 ====================
const K3 = {
  wall: '#efe8d3',
  back: '#f0ead6',
  fk: 'concrete',
  fc: '#7d4438',
  edge: '#d99a72',
  ceil: '#dfe6e8',
  plinth: '#8f877a',
  col: '#d99a72',
  para: 'solid',
  pc: '#efe8d3',
  pipe: '#c9c4b6',
  frame: '#d8d3c6',
  door: '#dfe0dc',
  cw: '#efe9d8',
  vault: '#27467c',
  vaultU: '#4b6fa8',
  sk: 'tile',
  sc: '#cdc8ba',
  roof: '#a7a194',
  rc: '#f0e4bd',
  rf: '#7d4438',
  rk: 'concrete',
  sill: '#d99a72',
  shut: '#a3a69f',
  tower: '#dcd6c6',
  tk: 'rock',
  louvre: '#cfc8b8',
  tank: '#2a2d30',
  st: '#9b9184',
};
const O3 = 45,
  TEAL = '#38a08c',
  TEALU = '#79cdb8',
  K3T = { ...K3, vault: TEAL, vaultU: TEALU, carpet: '#3f8f4e' };
const h3w = H3.part(0, -O3, {
  id: 'h3w',
  name: 'Hostel 3',
  b: 253,
  size: 66,
  build(F) {
    const S = -5.9;
    for (const [vs, W, E, D, dE, i] of [
      [-21.8, -50.1, 43.4, 12.1, 4.1, 2],
      [-51.5, -49.3, 44.2, 11, 3, 3],
      [-81.4, -47.5, 44.2, 13.5, 5.6, 4],
    ]) {
      const v = vs + O3;
      core(F, K3, S, v, D, dE, { n: i < 4, s: true });
      wing(F, K3, W, S - 5.6, v - 8, v, { s: 'bars', end: 'W', gap: 6 });
      wing(F, K3, S + 11.2, E, v - dE - 8, v - dE, {
        s: 'bars',
        end: 'E',
        gap: 5,
        room: i === 2 ? { k: 4, build: (a, b, p, q) => room3(F, a, b, p, q) } : null,
      });
    }
    wing(F, K3, 0.9, 45.8, -1.6 + O3, 6.2 + O3, { s: 'bars', end: 'E', gap: 6 });
    F.wall(1, -1.5 + O3, 1, 0.4 + O3, { y: fy(2), h: 1, t: 0.14, c: K3.pc });
    // the walk: teal sheets with a green carpet up to the first stairs and again behind the second, dark blue ones between. No rails;
    // on the side of the football field a tall net
    spine(F, K3T, S, -21.8 + O3, -14.2 + O3, { rails: '', gap: -1, cu: 1.65 });
    spine(F, K3T, S, -14.2 + O3, 6.4 + O3, { noslab: 1, rails: '', gap: -1, cu: 1.65 });
    spine(F, K3, S, -51.5 + O3, -33.9 + O3, { rails: '', gap: -1 });
    spine(F, K3T, S, -81.4 + O3, -62.5 + O3, { rails: '', gap: -1, cu: 1.65 });
    for (const [p, q] of [
      [-51.4, -34],
      [-81.2, -62.6],
    ]) {
      F.sheer([S + 5.25, p + O3], [S + 5.25, q + O3], 0, 3.1, '#2f5f6a', 'mesh', { solid: true });
      F.box(S + 5.25, (p + q) / 2 + O3, 3.05, 0.04, 0.04, q - p, '#2f5f6a', { k: 5 });
    }
    // black steel grid from the parapet to the ceiling in the first bays of the second row
    F.sheer([5.5, -62.38 + O3], [14.1, -62.38 + O3], FL + 0.5, 2.62, '#17191a', 'bars', { solid: true });
    F.detail(() => {
      for (let i = 1; i < 14; i++) F.box(9.8, -62.38 + O3, FL + 0.5 + i * 0.185, 8.6, 0.02, 0.03, '#17191a', { k: 5, no: 'ewd' });
    });
    F.unsure('Black grid in the first bays: seen, but which wing it is was not shown', 6.6, -61.4 + O3, 1.7);
    // the first landing: green board, drinking water at the foot of the core
    {
      const v = -21.8 + O3;
      F.box(S + 5.02, v - 4, fy(1) + 1, 0.05, 1.2, 2.2, '#2f6b4a', { rim: 1 });
      F.box(S + 4.8, v - 8.6, FL, 0.55, 1.35, 1.1, '#c5cacc', { k: 5, solid: true, no: 'd' });
      F.detail(() => {
        for (const e of [-0.3, 0, 0.3]) F.box(S + 4.46, v - 8.6 + e, FL + 0.9, 0.12, 0.05, 0.05, '#8b9294', { k: 5 });
      });
    }
    // the lion on the end of a wing: a plain orange panel stands for the painting
    // grounds, round white tree planters
    // football field in the east court; basketball between rows 2 and 3 of the picture: grey ground, orange arc, blue key; the worn blue court behind it
    goal(F, 41, -43 + O3, 'W');
    goal(F, 3.4, -72 + O3, 'E');
    goal(F, -44.6, -41 + O3, 'E');
    {
      const a = -46,
        b = -12,
        p = -49.4 + O3,
        q = -32.4 + O3,
        m = -41 + O3,
        h = b - 1.1,
        Y = 0.05,
        r = 6.75;
      F.slab(a, p, b, q, Y, { t: 0.5, k: 'paint', c: '#7d8285', edge: '#7d8285' });
      F.detail(() => {
        const A = (i) => [h - cos((i / 10 - 0.5) * PI) * r, m + sin((i / 10 - 0.5) * PI) * r];
        for (let i = 0; i < 10; i++) {
          const [u, v] = A(i),
            [s, t] = A(i + 1);
          F.quad(
            [
              [h, Y + 0.01, v],
              [u, Y + 0.01, v],
              [s, Y + 0.01, t],
              [h, Y + 0.01, t],
            ],
            [0, 1, 0],
            '#d9a045',
            0,
            [
              [h, v],
              [u, v],
              [s, t],
              [h, t],
            ],
          );
          strip(F, [u, Y + 0.02, v], [s, Y + 0.02, t], 0.09, [0, 1, 0], '#ecebe4', 0);
        }
        lay(F, h, m - r, b - 0.1, m + r, Y + 0.01, '#d9a045', 0);
        lay(F, h - 4.6, m - 2.45, b - 0.1, m + 2.45, Y + 0.015, '#2f6fa0', 0);
        for (const [c, d, e, f] of [
          [a + 0.5, p + 0.4, b - 0.1, p + 0.5],
          [a + 0.5, q - 0.5, b - 0.1, q - 0.4],
          [a + 0.5, p + 0.4, a + 0.6, q - 0.4],
          [b - 0.2, p + 0.4, b - 0.1, q - 0.4],
          [(a + b) / 2 - 0.05, p + 0.4, (a + b) / 2 + 0.05, q - 0.4],
          [h - 4.65, m - 2.5, b - 0.1, m - 2.4],
          [h - 4.65, m + 2.4, b - 0.1, m + 2.5],
          [h - 4.65, m - 2.5, h - 4.55, m + 2.5],
        ])
          lay(F, c, d, e, f, Y + 0.022, '#ecebe4');
      });
      hoop(F, b - 0.7, m, 'W');
    }
    F.unsure('Basketball court: seen from the walk in 2026; far half and exact size are a guess', -13, -33.6 + O3, 1.5);
    {
      const p = -76 + O3;
      F.slab(-44, p - 2.5, -7.6, p + 13.5, 0.05, { t: 0.5, k: 'concrete', c: '#8a8a6e', edge: '#8a8a6e' });
      for (let i = 0; i < 22; i++) {
        const u = -43.4 + ((i * 7.3) % 31),
          v = p + 0.5 + ((i * 3.7) % 8.6),
          w = 1.6 + ((i * 5) % 4) * 0.55,
          d = 1 + ((i * 3) % 4) * 0.5;
        lay(F, u, v, min(u + w, -8), v + d, 0.056 + (i % 4) * 0.003, ['#3f6fa8', '#4a7bb2', '#38659a'][i % 3]);
      }
      for (let i = 0; i < 12; i++)
        F.plant(-42 + ((i * 7.9) % 33), p + 0.8 + ((i * 4.3) % 10.6), 0.02, { h: 0.35 + (i % 3) * 0.12, r: 0.3, pot: false, c: '#5d7f35' });
    }
    net(F, -31, -70 + O3, 'E');
    for (const [u, v] of [
      [-13.2, -18.6],
      [10, -14],
      [16, -9],
    ]) {
      const n = 10,
        w = v + O3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * PI;
        F.box(u + cos(a) * 1.3, w + sin(a) * 1.3, -0.2, 0.86, 0.7, 0.18, '#efeee6', { rot: -a * DEG + 90, solid: true, no: 'd' });
      }
      lay(F, u - 1.1, w - 1.1, u + 1.1, w + 1.1, 0.36, '#6b5a42', 14);
      if (u > 0) F.plant(u, w, 0.3, { h: 1.5, r: 0.7, pot: false });
    }
    F.slab(-27.4, -21 + O3, -4.5, -14.3 + O3, 0.03, { t: 0.5, k: 'paver', c: '#74756f', edge: '#74756f' });
    F.unsure('Rooms, washrooms and stores in the wings: one kind of room was seen', 2, -26 + O3, 1.6);
    F.unsure('Gym and lounge: seen in a video, but not where they are', -2, -10 + O3, 1.8);
    F.person(22, -40 + O3, 0, 60, 'b', {
      hub: [23, -39.4 + O3],
      say: ['Paanch-paanch ka match, ek banda kam hai. Aaja. || Five a side, and we are one short. Come and play.'],
    });
    F.person(24.2, -39.6 + O3, 0, 260, 'b', {
      hub: [23, -39.4 + O3],
      say: ['Goalie wahi banega jo sabse last aaya. || Whoever came last is the goalkeeper.'],
    });
    F.person(S + 2.4, -15 + O3, FL, 0, 'b', {
      say: ['Baarish mein yahan se jao, chhat hai. || Go this way in the rain, it is covered.'],
    });
    F.arrive('Hostel 3 football field', 26, -38 + O3, G(F, 26, -38 + O3), 'N');
  },
});
function room3(F, a, b, p, q) {
  const y = FL,
    m = (a + b) / 2;
  F.box(b - 0.42, p + 1.1, y, 0.78, 3.1, 1.1, '#f0e4bd', { no: 'd' });
  stop(F, b - 0.55, p + 1.1, y, 1.3, 3.1, 1.6);
  F.detail(() => {
    pan(F, 'W', b - 0.822, p + 0.62, p + 1.58, y + 0.12, y + 0.62, '#c9b98a');
    for (const [c, d] of [
      [0.7, 1.9],
      [2.05, 2.95],
    ])
      pan(F, 'W', b - 0.822, p + 0.62, p + 1.58, y + c, y + d, '#3b2a24', 4);
  });
  bed(F, a + 0.6, q - 1.2, y, 'N', '#5a4a7a');
  F.table(b - 0.6, q - 1.1, y, 0.95, 1.2, { c: '#8a6a48' });
  chair(F, b - 1.35, q - 1.1, y, 'E', { c: '#3a6a4a' });
}
// forecourt open to the sky with one flat pale sheet, the outside stair, the mess block, the drive with its zigzag kerb
const h3f = H3.part(-22, 8, {
  id: 'h3f',
  name: 'Hostel 3',
  b: 253,
  size: 34,
  build(F) {
    home(F, H3);
    const y = FL,
      h = 3.7,
      T = y + h,
      P = '#cf9680',
      C = '#efe9d6',
      MT = '#bfe3cf',
      OR = '#e9a57c',
      PK = '#e3b3bd';
    // paved forecourt between the block and the first wing, floor level with the walk
    F.slab(-27.6, -14.2, 0.9, -5.9, y, { t: 1.3, k: 'stone', c: '#9da39c', edge: '#8f877a' });
    F.slab(-7.2, -5.9, 0.9, 6.6, y, { t: 1.3, k: 'stone', c: '#9da39c', edge: '#8f877a' });
    F.stair(-3.3, 7.9, 'N', 6.6, 1.3, -0.35, y, { foot: 0.6, c: '#9b9184' });
    // one low flat sheet, pale and see-through, on thin white posts over the planter and the benches; a teal lean-to along the wall
    for (const s of [1, -1])
      F.quad(
        [
          [-21.4, y + 2.7 + s * 0.02, -14],
          [-11.6, y + 2.7 + s * 0.02, -14],
          [-11.6, y + 2.7 + s * 0.02, -7.8],
          [-21.4, y + 2.7 + s * 0.02, -7.8],
        ],
        [0, s, 0],
        s > 0 ? '#cfd2c6' : '#e6e8dc',
        17,
        [
          [0, 0],
          [9.8, 0],
          [9.8, 6.2],
          [0, 6.2],
        ],
      );
    for (const v of [-13.9, -10.9, -7.9]) {
      F.box(-16.5, v, y + 2.56, 9.8, 0.09, 0.06, '#e4e6e2', { k: 5 });
      for (const u of [-21.3, -11.7]) F.box(u, v, -0.4, 0.08, 3.4, 0.08, '#e9e9e2', { k: 5, solid: true, no: 'ud' });
    }
    for (const s of [1, -1])
      F.quad(
        [
          [-26.6, y + 3.15 + s * 0.02, -5.62],
          [-12.4, y + 3.15 + s * 0.02, -5.62],
          [-12.4, y + 2.75 + s * 0.02, -7.3],
          [-26.6, y + 2.75 + s * 0.02, -7.3],
        ],
        [0, s * 0.97, s * -0.24],
        s > 0 ? TEAL : TEALU,
        17,
        [
          [0, 0],
          [14.2, 0],
          [14.2, 1.7],
          [0, 1.7],
        ],
      );
    for (const u of [-26.4, -22.9]) F.box(u, -7.25, -0.4, 0.07, 3.5, 0.07, '#e9e9e2', { k: 5, solid: true, no: 'ud' });
    F.unsure('Flat sheet and lean-to of 2026: seen; their size and exact place are a guess', -12.2, -12.2, 1.7);
    // east side of the walk: a sky-blue block with lockers and a door, a straight stair in front of it up to the first floor, a glazed office
    solid(F, 1, -12, 6.8, -2.4, -1, 3.6, '#a9d0ea', { fine: 1 });
    F.slab(0.8, -12.2, 7, -2.2, 3.72, { t: 0.16, k: 'concrete', c: '#9c978a', edge: '#dfe3e0', walk: false });
    pan(F, 'W', 0.988, -12, -2.4, y, y + 1, '#6d9fc4');
    pan(F, 'W', 0.98, -9.9, -8.9, y, y + 2.2, '#dfe3e0');
    pan(F, 'W', 0.97, -9.8, -9, y, y + 2.1, '#3a2f2a', 4);
    for (let i = 0; i < 3; i++) {
      F.box(0.72, -11.5 + i * 0.52, y, 0.45, 1.5, 0.5, '#7d868a', { k: 5, solid: true, no: 'd' });
    }
    F.stair(0.2, -7.4, 'S', 1.4, 5.8, y, fy(1), { rail: 'both', c: '#a39a8b', rc: '#d9d6cc', solid: false });
    F.slab(-0.5, -1.6, 0.9, 0.45, fy(1), { t: 0.18, k: 'concrete', c: '#7d4438', edge: '#d99a72', under: '#dfe6e8' });
    F.rail(
      [
        [-0.46, -1.6],
        [-0.46, 0.41],
        [0.9, 0.41],
      ],
      fy(1),
      { style: 'pipe', c: '#d9d6cc' },
    );
    F.box(-0.36, 0.3, y, 0.2, 3.12, 0.2, '#d99a72', { solid: true, no: 'ud' });
    pan(F, 'W', 0.87, 0.7, 6, y, y + 2.9, '#20272b', 5);
    F.detail(() => {
      for (let i = 0; i <= 4; i++) F.box(0.85, 0.7 + i * 1.325, y, 0.06, 2.9, 0.07, '#e4e6e2', { k: 5 });
      for (const e of [0, 2.1, 2.86]) F.box(0.85, 3.35, y + e, 0.06, 0.06, 5.3, '#e4e6e2', { k: 5 });
    });
    F.unsure('Outside stair: seen; that it ends on this verandah is worked out from the video', -0.2, -7.8, 1.5);
    F.unsure('Blue block, size from the satellite picture, and the glazed office: inside not seen', 0.8, -9.4, 2.4);
    F.rail(
      [
        [-27.5, -14.1],
        [-15, -14.1],
      ],
      y,
      { style: 'pipe', c: '#d9d6cc' },
    );
    F.rail(
      [
        [-12.4, -14.1],
        [-4.5, -14.1],
      ],
      y,
      { style: 'pipe', c: '#d9d6cc' },
    );
    F.slab(-15, -14.8, -12.4, -14.2, 0.18, { t: 0.6, k: 'concrete', c: '#aaa392' });
    F.rail(
      [
        [-27.5, -14.1],
        [-27.5, -11.3],
      ],
      y,
      { style: 'pipe', c: '#d9d6cc' },
    );
    // benches and the round stone planter
    for (const [u, v, d, c] of [
      [-24, -12.6, 'S', '#b3262a'],
      [-19.6, -12.6, 'S', '#e0b22a'],
      [-24, -7.6, 'N', '#2f62ae'],
      [-13.4, -8.4, 'N', '#b3262a'],
      [-13.4, -12.6, 'S', '#2f62ae'],
    ]) {
      F.bench(u, v, y, 1.7, d, { c, k: 'bars', cl: '#2b2b2b' });
      F.detail(() => F.box(u, v + (d === 'S' ? -0.2 : 0.2), y + 0.55, 1.7, 0.4, 0.04, c, { k: 12 }));
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 2 * PI;
      F.box(-16.6 + cos(a) * 1.3, -10.4 + sin(a) * 1.3, y, 0.86, 0.55, 0.25, '#a59d88', {
        k: 'rock',
        rot: -a * DEG + 90,
        solid: true,
        no: 'd',
      });
    }
    F.plant(-16.6, -10.4, y + 0.3, { h: 1.4, r: 0.8, pot: false });
    // the block: mint towards the forecourt, cream with a terracotta band outside
    const W = (a, b, c, d, o) => F.wall(a, b, c, d, { y: -1, h: T + 1, t: 0.2, c: C, ...o });
    F.slab(-43.7, -10.8, -7.2, 27, y, { t: 1.4, k: 'mosaic', c: '#8b9a90', edge: '#8f877a', no: 'u' });
    for (const q of [
      [-44.4, -5.9, -6.7, 27.6],
      [-44.4, -11.2, -27.3, -5.9],
    ])
      F.slab(...q, T + 0.35, { t: 0.35, k: 'concrete', c: '#9c978a', edge: P, under: '#efece0', walk: false });
    for (const [a, b, c, d] of [
      [-44.45, 27.6, -6.65, 27.6],
      [-6.65, -5.9, -6.65, 27.6],
      [-44.45, -11.2, -44.45, 27.6],
    ])
      F.box((a + c) / 2, (b + d) / 2, T - 0.55, 0.14, 1.1, hypot(c - a, d - b), P, { rot: atan2(c - a, d - b) * DEG });
    // mess hall in the west part, everything else closed
    const a = -43.6,
      b = -18,
      p = 3.2,
      q = 26.9,
      wh = (L, n) => Array.from({ length: n }, (_, i) => ({ at: ((i + 0.5) * L) / n, w: 2.4, y0: 1 + y + 1, h: 1.7 }));
    W(a, q, a, p, { c1: PK, c2: C, holes: wh(q - p, 6) });
    W(a, q, b, q, { c1: C, c2: PK, holes: wh(b - a, 6) });
    F.wall(b, q, b, p, { y, h, t: 0.2, c1: C, c2: PK, c: PK });
    F.wall(a, p, b, p, { y, h, t: 0.2, c1: PK, c2: MT, c: PK, holes: [{ at: b - a - 2.4, w: 2, y0: 0, h: 2.4 }] });
    for (let i = 0; i < 6; i++) {
      const v = q - ((i + 0.5) * (q - p)) / 6,
        u = a + ((i + 0.5) * (b - a)) / 6;
      F.sheer([a, v - 1.2], [a, v + 1.2], y + 1, 1.7, '#3a3d3e', 'bars', { solid: true });
      F.sheer([u - 1.2, q], [u + 1.2, q], y + 1, 1.7, '#3a3d3e', 'bars', { solid: true });
    }
    lay(F, a, p, b, q, y + 0.012, '#74867c', 8);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 7; j++)
        lay(F, a + 1.7 + i * 3.2 - 0.1, p + 2 + j * 3.4 - 0.1, a + 1.7 + i * 3.2 + 0.1, p + 2 + j * 3.4 + 0.1, y + 0.024, '#4a1f1c');
    // tapered orange columns with a white and blue foot
    for (const u of [-37, -30.6, -24.2])
      for (const v of [9, 15, 21]) {
        F.col(u, v, y, 1.05, { w: 0.46, c: '#dfe6ea' });
        for (const [d, s] of [
          ['N', -1],
          ['S', 1],
        ])
          F.quad(
            [
              [u - 0.23, y + 1.05, v + s * 0.23],
              [u + 0.23, y + 1.05, v + s * 0.23],
              [u + 0.5, T, v + s * 0.23],
              [u - 0.5, T, v + s * 0.23],
            ],
            NN[d],
            OR,
            0,
            [
              [0, 2],
              [0.5, 2],
              [1, 5],
              [0, 5],
            ],
          );
        for (const s of [-1, 1])
          F.quad(
            [
              [u + s * 0.23, y + 1.05, v - 0.23],
              [u + s * 0.23, y + 1.05, v + 0.23],
              [u + s * 0.5, T, v + 0.23],
              [u + s * 0.5, T, v - 0.23],
            ],
            [s, -0.1, 0],
            OR,
            0,
            [
              [0, 2],
              [0.5, 2],
              [0.5, 5],
              [0, 5],
            ],
          );
        stop(F, u, v, y, 0.46, h, 0.46);
      }
    for (const v of [9, 15, 21]) F.box((a + b) / 2, v, T - 0.5, b - a - 0.2, 0.5, 0.44, OR, { no: 'u' });
    for (const v of [6.4, 12, 18, 24])
      for (let i = 0; i < 5; i++) {
        const u = -41 + i * 4;
        F.table(u, v, y, 2.4, 0.8, { c: '#8f3a2c', cl: '#1f7f78' });
        for (const e of [-0.6, 0.6])
          for (const s of [-1, 1]) chair(F, u + e, v + s * 0.75, y, s > 0 ? 'N' : 'S', { c: '#1f7f78', cl: '#1f7f78' });
      }
    F.box(-19.4, 16, y, 0.9, 0.9, 7, '#b9bec0', { k: 5, solid: true, no: 'd' });
    F.box(-18.6, 9.4, y, 0.7, 1.7, 1.6, '#aab0b2', { k: 5, solid: true, no: 'd' });
    for (const u of [-39, -32.5, -26, -20.5])
      for (const v of [6.4, 12, 18, 24]) {
        F.tube(u, v, T, 'E');
        if (v === 12 || v === 24) F.fan(u + 1.6, v, T);
      }
    // closed parts and the passage from the forecourt to the mess
    const cl = { fine: 1, top: false };
    solid(F, b + 0.1, p + 0.2, -7.2, q, -1, T, C, cl);
    solid(F, -39.4, -10.8, -27.7, 0.4, -1, T, MT, cl);
    solid(F, a, -0.6, -39.5, 0.4, -1, T, MT, cl);
    solid(F, -27.6, -5.6, -7.2, 0.4, -1, T, MT, cl);
    plainly(F, () => {
      for (const v of [5, 10.2, 15.4, 20.6, 25.8]) F.box(-7.14, v, -1, 0.14, T + 0.5, 0.7, '#c08a7c', { no: 'udw' });
    });
    lay(F, a, 0.4, -7.2, p, y + 0.012, '#9da39c', 2);
    W(a, 0.4, a, p, { c1: MT, c2: C });
    for (const u of [-34, -26, -18, -11]) F.tube(u, 1.8, T, 'E');
    for (const u of [-24.6, -19.4, -14.2, -9.4]) {
      pan(F, 'N', -5.62, u - 1.5, u + 1.5, y + 1, y + 2.4, '#26302e', 5);
      F.detail(() => pan(F, 'N', -5.65, u - 1.5, u + 1.5, y + 1, y + 2.4, '#2f7a52', 19));
    }
    pan(F, 'E', -27.58, -10.6, -5.8, y, y + 2.9, '#26302e', 5);
    F.detail(() => pan(F, 'E', -27.55, -10.6, -5.8, y + 0.9, y + 2.9, '#2f7a52', 19));
    for (const [d, P, A] of [
      ['E', -7.18, -2.6],
      ['E', -7.18, 12],
      ['S', 0.42, -20],
      ['N', p + 0.18, -11],
    ])
      F.detail(() => {
        pan(F, d, P + (d === 'N' ? -0.01 : 0.01), A - 0.6, A + 0.6, y, y + 2.2, '#7d8a86');
        pan(F, d, P + (d === 'N' ? -0.02 : 0.02), A - 0.52, A + 0.52, y, y + 2.1, '#4b5a58', 5);
      });
    // canteen corner: glass counter, fridges, a rail in white and orange
    F.box(-8, -7.8, y, 3.4, 1.05, 0.8, '#e9ecea', { solid: true, no: 'd' });
    F.box(-8, -7.8, y + 1.05, 3.4, 0.35, 0.7, '#9fb8bd', { k: 5 });
    for (const u of [-10.8, -10]) fridge(F, u, -6.05, y, 'N', '#b3201e');
    F.sheer([-10.8, -9.4], [-6.4, -9.4], y, 1.25, '#1f2325', 'mesh', { solid: true });
    for (const e of [0, 1.2]) F.box(-8.6, -9.4, y + e, 4.4, 0.06, 0.06, '#e0b22a', { k: 5 });
    for (const u of [-10.8, -8.6, -6.4]) F.box(u, -9.4, y, 0.06, 1.25, 0.06, '#e0b22a', { k: 5, no: 'd' });
    pan(F, 'N', -5.612, -27.5, -7.3, y, y + 1, '#5a8fc0');
    F.unsure('Which wall of the forecourt carries what is worked out from a video walk', -14, -9, 1.6);
    F.unsure('Rooms between forecourt and mess, kitchen: not seen, doors stay closed', -13, 1.8, 1.6);
    F.unsure('The hall itself was seen, its size and place in the block are a guess', -20.4, 1.8, 2.7);
    // drive: asphalt, zigzag kerb in red and yellow with round bushes, palms, mesh with creepers
    for (let i = 0; i < 9; i++) {
      const v = 9.4 + i * 2,
        g = G(F, 1.2, v);
      for (const [s, r] of [
        [0, 26],
        [1, -26],
      ])
        F.box(1.2, v + s, g - 0.4, 0.22, 0.8, 1.15, '#b9b08c', { k: 3, rot: r, solid: true, no: 'd' });
      for (const [s, r] of [
        [0, 26],
        [1, -26],
      ])
        F.box(1.2, v + s, g + 0.4, 0.26, 0.1, 1.15, i % 2 ? '#b5382e' : '#d8b23a', { rot: r });
      if (i % 2) F.box(2.3, v + 0.5, g - 0.1, 1.4, 1.1, 1.4, '#3f6b2b', { k: 'leaf', solid: true, no: 'd' });
    }
    for (const v of [10, 15, 20]) F.plant(3.6, v, G(F, 3.6, v), { h: 2, r: 1.1, pot: false, c: '#5d7f35' });
    bush(F, 3.9, 8.6, 3.9, 26.6, 2.3, 1.5);
    bush(F, -6.3, 23.4, -6.3, 28, 2.2, 0.9);
    F.plant(-6, 9.2, -0.3, { h: 2.2, r: 1.1, pot: false, c: '#6b8a3c' });
    cycles(F, -6.2, 11, -6.2, 22, 10);
    F.entrance(-3.3, 6.6, 'S', 6);
    F.person(-6.4, 5.8, y, 'S', 'guard', {
      say: ['Aho, cycle side mein laga do. Raasta khula rakhna. || Hey, put the cycle to the side. Keep the way clear.'],
    });
    F.person(-23.6, -7.7, y, 'N', 'b', {
      seat: 0.45,
      hub: [-23, -9],
      say: ['@23-24 Paanch minute ke liye baithe the, gyarah baj gaye. || We sat down for five minutes and now it is eleven.'],
    });
    F.person(-22.2, -10, y, 'S', 'b', {
      hub: [-23, -9],
      say: ['Canteen se kuch laana hai kya? Main ja {raha|rahi} hoon. || Do you want anything from the canteen? I am going.'],
    });
    F.person(-37, 12.75, y, 'N', 'b', {
      seat: 0.45,
      say: ['Mess ki line aaj chhoti hai. || The mess queue is short today.'],
    });
    F.arrive('Hostel 3', -3.3, 12, G(F, -3.3, 12), 'N');
    F.arrive('Hostel 3 mess', -21, 5, y, 'W');
    F.back();
  },
});
// gate: brown-red frame, white bars; dark name board on posts, planting up to the pier on the right
const h3g = (() => {
  const [x, z] = H3.at(-3.5, 28.6);
  const f = frame(x, z, -6.7, 46.7);
  return f.part(0, 0, {
    id: 'h3g',
    name: 'Hostel 3',
    size: 16,
    build(F) {
      F.y = ground(F.x, F.z);
      gate(F, 5.4, { pier: '#a59d92', pk: 'rock', pw: 1, ph: 1.1, cap: '#a8707a', lc: '#eeeae2', fc: '#8a3a2a', lh: 1.95 });
      const g = G(F, -5.4, 0.9);
      for (const e of [-0.8, 0.8]) F.box(-5.4 + e, 0.9, g - 0.4, 0.08, 2.6, 0.08, '#3a3f42', { k: 5, solid: true, no: 'd' });
      F.sign('HOSTEL 3', -5.4, 0.97, g + 1.1, 1.6, 0.8, 'S', { bg: '#23272a', fg: '#e9e7df' });
      F.unsure('Dark name board of 2026: its place was seen, its wording was not readable', -5.4, 1.2, 1.6);
      bush(F, 3.9, 0.2, 9.8, -0.8, 2.2, 1.2);
      F.person(1.6, -3, G(F, 1.6, -3), 200, 'b', {
        say: ['Andar aao, garden ke baad teal chhat dikhegi. Wahi H3. || Come in, after the garden you will see a teal roof. That is H3.'],
      });
    },
  });
})();

// ==================== Hostel 4: ground + 9, charcoal and white ====================
const GR = '#55585c',
  GR2 = '#63666a',
  WH = '#ecebe6',
  GF = 4.6,
  F4 = 3.15,
  T4 = GF + 9 * F4,
  DK = '#262a2d';
// a long face: tall charcoal bays that stick out between white strips, an opening with white bars on every floor.
// d: the way it looks, p: its place, a..b along it, ac: colour of the inner wall that shows here and there
function bays(F, d, p, a, b, o = {}) {
  const s = d === 'S' || d === 'E' ? 1 : -1,
    ns = d === 'N' || d === 'S',
    n = max(1, round((b - a) / 5.5)),
    w = (b - a) / n,
    D = 0.95,
    y0 = o.y0 ?? GF + 0.1,
    f0 = o.f0 ?? 1,
    bw = w - 1.25;
  plainly(F, () => {
    for (let i = 0; i < n; i++) {
      const m = a + (i + 0.5) * w,
        q = p + (s * D) / 2;
      ns
        ? F.box(m, q, y0, bw, T4 - 0.5 - y0, D, GR, { no: s > 0 ? 'n' : 's', block: true })
        : F.box(q, m, y0, D, T4 - 0.5 - y0, bw, GR, { no: s > 0 ? 'w' : 'e', block: true });
      for (let f = f0; f <= 9; f++) {
        const y = GF + (f - 1) * F4 + 1.0,
          h = F4 - 1.15;
        pan(F, d, p + s * (D + 0.012), m - bw / 2 + 0.12, m + bw / 2 - 0.12, y, y + h, DK);
        for (const e of [-1, 1])
          pan(
            F,
            ns ? (e > 0 ? 'E' : 'W') : e > 0 ? 'S' : 'N',
            m + e * (bw / 2 + 0.012),
            min(p + s * 0.1, p + s * (D - 0.08)),
            max(p + s * 0.1, p + s * (D - 0.08)),
            y,
            y + h,
            DK,
          );
      }
    }
  });
  for (let i = 0; i < n; i++) {
    const m = a + (i + 0.5) * w;
    for (let f = f0; f <= 9; f++) {
      const y = GF + (f - 1) * F4 + 1.0,
        h = F4 - 1.15;
      F.detail(() => {
        pan(F, d, p + s * (D + 0.03), m - bw / 2 + 0.1, m + bw / 2 - 0.1, y - 0.02, y + h, '#d3d3ce', 12);
        if ((i * 5 + f * 3) % 4 < 2)
          pan(F, d, p + s * (D + 0.02), m + ((i + f) % 2 ? -0.9 : 0.35), m + ((i + f) % 2 ? -0.35 : 0.9), y, y + h, o.ac || '#d4703a');
      });
    }
  }
}
// the end of a wing: jaali between white fins, a coloured band under every floor. a..b along the wall
const lace = (F, ...q) => plainly(F, () => lace_(F, ...q));
function lace_(F, d, p, a, b, c, o = {}) {
  const s = d === 'S' || d === 'E' ? 1 : -1,
    y0 = o.y0 ?? GF,
    n = o.n || round((b - a) / 1.5),
    P = (q, e) => (d === 'E' || d === 'W' ? [p + s * e, q] : [q, p + s * e]);
  pan(F, d, p + s * 0.02, a, b, y0, T4, '#77756e');
  for (let f = 0; f < 9; f++) {
    const y = GF + f * F4;
    pan(F, d, p + s * 0.1, a, b, y + 0.55, y + F4, '#f0efe9', 11);
    pan(F, d, p + s * 0.13, a, b, y, y + 0.55, c);
  }
  if (o.crown) pan(F, d, p + s * 0.13, a, b, T4 - o.crown, T4, c);
  for (let i = 0; i <= n; i++) {
    const q = a + ((b - a) * i) / n,
      [u, v] = P(q, 0.12);
    F.box(u, v, y0, d === 'E' || d === 'W' ? 0.26 : 0.16, T4 - y0, d === 'E' || d === 'W' ? 0.16 : 0.26, WH, { no: 'ud' });
  }
}
// small windows with grey shades on a plain end
const small = (F, ...q) => plainly(F, () => small_(F, ...q)),
  small_ = (F, d, p, L, o = {}) => {
    const s = d === 'S' || d === 'E' ? 1 : -1;
    for (let f = 1; f <= 9; f++) {
      const y = GF + (f - 1) * F4;
      for (const q of L) {
        pan(F, d, p + s * 0.012, q - 0.55, q + 0.55, y + 1.5, y + 2.1, DK, 5);
        const e = 0.22;
        d === 'E' || d === 'W'
          ? F.box(p + s * e, q, y + 2.18, 0.44, 0.07, 1.4, '#3c3f43', { no: 'n' })
          : F.box(q, p + s * e, y + 2.18, 1.4, 0.07, 0.44, '#3c3f43');
      }
    }
  };
const panels = (F, ...q) => plainly(F, () => panels_(F, ...q)),
  panels_ = (F, u0, v0, u1, v1) => {
    for (let v = v0 + 2; v < v1 - 1.4; v += 3.1) {
      F.box((u0 + u1) / 2, v, T4 + 1, u1 - u0 - 3, 0.07, 2, '#1c2a48', { k: 5, cb: '#8b9294' });
      for (const u of [u0 + 2.5, (u0 + u1) / 2, u1 - 2.5]) F.box(u, v, T4, 0.08, 1, 0.08, '#8b9294', { k: 5, no: 'ud' });
    }
  };
const low = (F, d, p, a, b, o = {}) => {
  const n = max(1, round((b - a) / 4.2)),
    w = (b - a) / n,
    s = d === 'S' || d === 'E' ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const m = a + (i + 0.5) * w;
    pan(F, d, p + s * 0.012, m - 1, m + 1, 0.9, 3.9, DK, 5);
    F.detail(() => {
      pan(F, d, p + s * 0.03, m - 0.04, m + 0.04, 0.9, 3.9, '#8b9294', 5);
      pan(F, d, p + s * 0.03, m - 1, m + 1, 2.4, 2.48, '#8b9294', 5);
    });
  }
};
// two white blocks in front of the east wings, one storey, with a railed terrace on top; the southern one with a wide roof edge, black
// glass at its east end, steps and a ramp
const podium = (F) => {
  const ST = '#a9aeb0',
    top = (a, b, c, d, ov) => {
      plainly(F, () =>
        F.slab(a - 0.3, b, c + 0.3, d + ov, GF + 0.05, { t: 0.5, k: 'concrete', c: '#cfccc2', edge: WH, under: '#e9e8e2', walk: false }),
      );
    };
  solid(F, 0.1, -54.1, 32.3, -41.1, -1, GF - 0.4, '#e4e3de', { top: false });
  top(0.2, -54.1, 32.3, -41.1, 0);
  F.rail(
    [
      [32.3, -54],
      [32.3, -41.2],
    ],
    GF + 0.05,
    { style: 'pipe', c: ST, h: 1 },
  );
  F.unsure('White block between the two wings: seen from the road; height and depth guessed', 33.4, -47.5, 1.6);
  solid(F, 8, -27, 32, -19.5, -1, GF - 0.4, WH, { top: false });
  top(8, -27, 32, -19.5, 1.3);
  F.rail(
    [
      [8, -18.5],
      [32, -18.5],
      [32, -26.8],
    ],
    GF + 0.05,
    { style: 'pipe', c: ST, h: 1 },
  );
  for (const u of [10, 14.2, 18.4, 31.8]) F.col(u, -18.6, -0.1, GF - 0.3, { w: 0.4, c: WH });
  pan(F, 'S', -19.48, 22.4, 31.6, 0.4, 3.7, DK, 5);
  F.detail(() => {
    for (let i = 0; i <= 8; i++) F.box(22.4 + i * 1.15, -19.45, 0.4, 0.07, 3.3, 0.07, '#17191a', { k: 5 });
    for (const e of [0.4, 2.7, 3.66]) F.box(27, -19.45, e, 9.2, 0.06, 0.07, '#17191a', { k: 5 });
  });
  for (const u of [11, 15, 19]) {
    pan(F, 'S', -19.48, u - 1.1, u + 1.1, 1.3, 3, DK, 5);
    F.detail(() => pan(F, 'S', -19.46, u - 0.03, u + 0.03, 1.3, 3, '#8b9294', 5));
  }
  F.slab(20.6, -19.5, 31.8, -18.2, 0.4, { t: 1, k: 'stone', c: '#cfccc2', edge: WH });
  F.stair(27.6, -17.3, 'N', 7.4, 0.9, 0.08, 0.4, { foot: 0.6, c: '#cfccc2' });
  F.stair(22, -15, 'N', 1.7, 3.2, 0.08, 0.4, { rise: 0.03, k: 'paver', c: '#b9b6ac', foot: 0.6 });
  for (const u of [21.1, 22.9])
    F.rail(
      [
        [u, -18.2],
        [u, -15],
      ],
      0.25,
      { style: 'pipe', c: ST },
    );
  F.unsure('Front block: outline from the satellite picture, rooms behind the glass not seen', 30, -17.9, 1.7);
};
const h4 = H4.part(-5, -27, {
  id: 'h4',
  name: 'Hostel 4',
  b: 254,
  size: 58,
  build(F) {
    home(F, H4);
    const roof = (...q) => plainly(F, () => roof_(...q)),
      roof_ = (a, b, c, d) => {
        for (const [u, v, s, t] of [
          [a, b, c, b],
          [c, b, c, d],
          [c, d, a, d],
          [a, d, a, b],
        ])
          F.box((u + s) / 2, (v + t) / 2, T4, 0.2, 1.1, hypot(s - u, t - v), WH, { rot: atan2(s - u, t - v) * DEG, no: 'd' });
      };
    // closed volumes. Only the lobby and the lift hall behind it are open, two storeys high
    const S1 = GF + F4;
    solid(F, -44.6, 5.1, -10.8, 19.3, -1, T4, WH);
    solid(F, -10.8, 5.4, 0, 19.3, S1, T4, WH);
    solid(F, 0, 5.5, 31.7, 19.3, -1, T4, WH);
    solid(F, -10.8, -27.4, 0, 5.4, S1, T4, WH);
    solid(F, -10.8, -73.1, 0, -27.4, -1, T4, WH);
    for (const [a, b, c, d] of [
      [-44.1, -20.3, -10.8, -10],
      [-43, -44.9, -10.8, -36.2],
      [-44.6, -73.1, -10.8, -63.5],
      [0, -41, 32.6, -27],
      [0, -66.6, 33.1, -54.2],
    ]) {
      solid(F, a, b, c, d, -1, T4, WH);
      panels(F, a, b, c, d);
    }
    panels(F, -44.6, 5.1, 31.7, 19.3);
    panels(F, -10.8, -72, 0, 4);
    for (const q of [
      [-44.6, 5.1, 31.7, 19.3],
      [-44.1, -20.3, -10.8, -10],
      [-43, -44.9, -10.8, -36.2],
      [-44.6, -73.1, -10.8, -63.5],
      [0, -41, 32.6, -27],
      [0, -66.6, 33.1, -54.2],
    ])
      roof(...q);
    // long faces
    const O = '#d4703a',
      Y = '#a9b63a',
      B = '#4a7fb5';
    bays(F, 'S', 19.3, -44.6, 31.2, { ac: O });
    bays(F, 'N', 5.1, -44.6, -11.4, { ac: O });
    bays(F, 'N', 5.5, 3, 31.7, { ac: O });
    bays(F, 'S', -10, -44.1, -11.4, { ac: O });
    bays(F, 'N', -20.3, -44.1, -11.4, { ac: O });
    bays(F, 'S', -36.2, -43, -11.4, { ac: O });
    bays(F, 'N', -44.9, -43, -11.4, { ac: O });
    bays(F, 'S', -63.5, -44.6, -11.4, { ac: O });
    bays(F, 'N', -73.1, -44.6, -0.6, { ac: O });
    bays(F, 'S', -27, 3, 32.6, { ac: Y });
    bays(F, 'N', -41, 3, 32.6, { ac: Y });
    bays(F, 'S', -54.2, 3, 33.1, { ac: B });
    bays(F, 'N', -66.6, 3, 33.1, { ac: B });
    // the spine: regular grey bays between white strips towards the road; between the two east wings one column of double openings beside small windows
    pan(F, 'E', 0.02, -24.8, 3.4, S1, T4, WH);
    bays(F, 'E', 0.02, -24.6, 3.2, { y0: S1 + 0.1, f0: 2, ac: O });
    pan(F, 'E', 0.02, -54.2, -41, -1, T4, GR2);
    bays(F, 'E', 0.02, -46.4, -41.6, { ac: O });
    small(F, 'E', 0.03, [-49.2, -52.2]);
    for (const [a, b] of [
      [-10, 5.1],
      [-36.2, -20.3],
      [-63.5, -44.9],
    ]) {
      pan(F, 'W', -10.82, a, b, GF, T4, GR2);
      small(F, 'W', -10.83, [a + 2.4, (a + b) / 2, b - 2.4]);
    }
    // ends of the wings
    lace(F, 'E', 31.72, 5.5, 12.5, '#d9662c', { n: 4, crown: 1.7 });
    // the tall grey wall with the name rises above the roof and has a square opening to the sky near its top
    {
      const X = 31.9,
        a = 12.7,
        b = 19.4,
        Q = T4 + 4.2,
        m = (a + b) / 2,
        w = 1.55,
        B = (p, q, y0, y1) => F.box(X, (p + q) / 2, y0, 0.9, y1 - y0, q - p, GR, { no: y0 < 0 ? 'd' : '' });
      plainly(F, () => {
        B(a, b, -1, Q - 3.8);
        B(a, m - w, Q - 3.8, Q - 1);
        B(m + w, b, Q - 3.8, Q - 1);
        B(a, b, Q - 1, Q);
      });
      stop(F, X, m, -1, 0.9, T4 + 1, b - a);
    }
    F.sign('छात्रावास - ०४\nHOSTEL 04', 32.38, 15.3, 7.2, 4.2, 1.7, 'E', { bg: '#424548', fg: '#f0efe9', board: false });
    pan(F, 'E', 31.74, 6.4, 8.6, 0.7, 3.6, DK, 5);
    lace(F, 'E', 32.62, -40.6, -27.4, '#d9cc4b');
    lace(F, 'E', 33.12, -66.2, -54.6, B);
    for (const [p, a, b] of [
      [-44.1, -20, -10.4],
      [-43, -44.6, -36.6],
      [-44.6, -72.8, -63.8],
      [-44.6, 5.5, 19],
    ])
      lace(F, 'W', p - 0.02, a, b, '#62b58f');
    F.unsure('West ends of the wings: continued from the east ends, no picture', -45.4, -15, 1.8);
    F.unsure('Which wing has which colour is read from three short clips', 34, -34, 1.8);
    // ground floor faces with tall black windows
    for (const [d, p, a, b] of [
      ['S', -10, -44, -11.4],
      ['S', -36.2, -43, -11.4],
      ['N', -20.3, -44, -11.4],
      ['N', -44.9, -43, -11.4],
      ['S', -63.5, -44, -11.4],
      ['N', -73.1, -44, -1],
      ['N', -66.6, 2, 32.6],
      ['S', 19.3, -44, 31],
      ['N', 5.1, -44, -11.4],
    ])
      low(F, d, p, a, b);
    podium(F);
    // paved court between two west wings: white stone with dark stripes, raised beds, orange-brown benches, glass front on the spine
    const c0 = -36.2,
      c1 = -20.3,
      PY = 0.12;
    F.slab(-43, c0, -10.9, c1, PY, { t: 1, k: 'stone', c: '#d9d7cf', edge: '#8f8b82' });
    for (const v of [-33.4, -30.6, -27.8, -25, -22.6]) lay(F, -42.6, v - 0.35, -11.2, v + 0.35, PY + 0.012, '#4b4d50', 2);
    for (const [a, b, c, d] of [
      [-38, -34.6, -20, -32.4],
      [-38, -24, -20, -21.8],
    ]) {
      for (const [u, v, s, t] of [
        [a, b, c, b],
        [c, b, c, d],
        [c, d, a, d],
        [a, d, a, b],
      ])
        F.box((u + s) / 2, (v + t) / 2, PY, 0.24, 0.62, hypot(s - u, t - v), '#c4bfb2', { rot: atan2(s - u, t - v) * DEG, no: 'd', k: 3 });
      stop(F, (a + c) / 2, (b + d) / 2, PY, c - a, 0.7, d - b);
      lay(F, a, b, c, d, PY + 0.5, '#6b4f38', 14);
      for (let u = a + 2; u < c; u += 3.6) F.plant(u, (b + d) / 2, PY + 0.45, { h: 0.9, r: 0.6, pot: false });
    }
    for (const u of [-36, -30, -24])
      for (const [v, d] of [
        [-31.6, 'S'],
        [-24.8, 'N'],
      ]) {
        F.bench(u, v, PY, 1.6, d, { c: '#b5532a', k: 'wood', cl: '#2b2b2b' });
        F.detail(() => F.box(u, v + (d === 'S' ? -0.2 : 0.2), PY + 0.55, 1.6, 0.36, 0.05, '#b5532a', { k: 'wood' }));
      }
    pan(F, 'W', -10.84, c0 + 0.3, c1 - 0.3, 0.3, 4.2, DK, 5);
    F.detail(() => {
      for (let v = c0 + 0.3; v <= c1; v += 1.94) pan(F, 'W', -10.87, v - 0.05, v + 0.05, 0.3, 4.2, '#8b9294', 5);
    });
    F.box(-11.5, (c0 + c1) / 2, 4.4, 1.4, 0.25, c1 - c0 - 1.8, WH);
    F.unsure('Which of the west courts is the paved one is a guess', -12.4, -28, 1.8);
    F.unsure('Floors 2 to 9 and most of the ground floor: closed, not mapped', -12.2, -15, 1.8);
    F.back();
  },
});
// ground: drive and forecourt, canopy, lobby with the shut doors of the dining hall, lift hall and stair
const h4i = H4.part(-6, 2, {
  id: 'h4i',
  name: 'Hostel 4',
  b: 254,
  size: 40,
  build(F) {
    home(F, H4);
    const y = 0.4,
      h = GF - 0.1 - y,
      S1 = GF + F4,
      CR = '#d8d2c4',
      IN = '#f1f0ec',
      BR = '#5a4338',
      ST = '#a9aeb0';
    // forecourt: wet-look paving, a drive of six metres between white-walled beds under tall trees, rails, bollards
    F.slab(0, -26.6, 36, 5.2, 0.08, { t: 1.2, k: 'paver', c: '#7d7a74', edge: '#6b6862' });
    for (const [a, b, c, d] of [
      [11, -17.9, 20.3, -15.1],
      [9.8, -9, 33.6, 2.6],
    ]) {
      for (const [u, v, s, t] of [
        [a, b, c, b],
        [c, b, c, d],
        [c, d, a, d],
        [a, d, a, b],
      ])
        F.box((u + s) / 2, (v + t) / 2, -0.4, 0.3, 1.35, hypot(s - u, t - v), WH, { rot: atan2(s - u, t - v) * DEG, no: 'd' });
      stop(F, (a + c) / 2, (b + d) / 2, -0.2, c - a, 1.2, d - b);
      lay(F, a, b, c, d, 0.8, '#5d6b3a', 14);
      for (let i = 0; i < (d - b > 5 ? 22 : 7); i++)
        F.plant(a + 1 + ((i * 4.7) % (c - a - 2)), b + 0.7 + ((i * 2.9) % (d - b - 1.4)), 0.75, {
          h: 0.8 + (i % 3) * 0.4,
          r: 0.7,
          pot: false,
          c: ['#4d7a33', '#5d7f35', '#3f6b2b'][i % 3],
        });
    }
    for (let i = 0; i < 6; i++)
      for (const v of [-14.5, -9.4]) {
        F.box(12 + i * 4, v, 0, 0.14, 0.8, 0.14, '#33373a', { k: 5, solid: true });
        F.box(12 + i * 4, v, 0.8, 0.16, 0.08, 0.16, '#fff2d0', { k: 9 });
        F.glow(12 + i * 4, v, 0.9, 3, 0.35);
      }
    F.sign('NO PARKING', 11.6, -14.92, 1, 0.9, 0.5, 'S', { bg: '#f2f1ec', fg: '#b3221e' });
    F.rail(
      [
        [31.9, 5.4],
        [31.9, 2.8],
      ],
      0,
      { style: 'pipe', c: ST },
    );
    // platform and canopy, steps and a ramp with steel rails
    F.slab(0, -20, 6.4, -3, y, { t: 1.4, k: 'tile', c: CR, edge: '#8f8b82' });
    F.stair(7.3, -11.5, 'W', 8, 0.9, -0.02, y, { foot: 0.6, c: '#b9b2a4' });
    F.stair(9.6, -17.4, 'W', 2.2, 3.2, -0.02, y, { rise: 0.03, k: 'paver', c: '#8d8a84', foot: 0.6 });
    for (const v of [-16.2, -18.6])
      F.rail(
        [
          [6.4, v],
          [9.5, v],
        ],
        0.2,
        { style: 'pipe', c: ST },
      );
    F.rail(
      [
        [6.35, -7.4],
        [6.35, -3.05],
        [0.2, -3.05],
      ],
      y,
      { style: 'pipe', c: ST },
    );
    F.rail(
      [
        [0.2, -19.95],
        [6.35, -19.95],
        [6.35, -18.6],
      ],
      y,
      { style: 'pipe', c: ST },
    );
    F.rail(
      [
        [6.35, -16.2],
        [6.35, -15.6],
      ],
      y,
      { style: 'pipe', c: ST },
    );
    F.slab(0, -21, 8, -2, GF + 0.35, { t: 0.6, k: 'concrete', c: '#9c978a', edge: WH, under: '#e9e8e2', walk: false });
    for (const v of [-19.4, -3.6]) F.col(6, v, y, GF - 0.6, { w: 0.55, c: WH });
    for (const v of [-18, -14.5, -11, -7.5, -4.4])
      for (const u of [2, 5]) {
        F.detail(() => F.box(u, v, GF - 0.29, 0.24, 0.04, 0.24, '#fff6df', { k: 9 }));
        F.glow(u, v, GF - 0.4, 5, 0.55);
      }
    // two-storey glass front in black frames, white jaali at both sides of the doors
    const g0 = -19.6,
      g1 = -3.4,
      dv = -11.5;
    for (const [a, b] of [
      [g0, dv - 1.5],
      [dv + 1.5, g1],
    ]) {
      F.pane(-0.1, a, -0.1, b, y, S1 - y - 0.2);
    }
    F.pane(-0.1, dv - 1.5, -0.1, dv + 1.5, y + 2.7, S1 - y - 2.9, { thru: true });
    F.detail(() => {
      for (let v = g0; v <= g1 + 0.01; v += (g1 - g0) / 9) if (abs(v - dv) > 1) F.box(-0.1, v, y, 0.12, S1 - y, 0.08, '#1f2224', { k: 5 });
      for (const e of [2.7, 4.2, S1 - y - 0.2]) F.box(-0.1, (g0 + g1) / 2, y + e - 0.04, 0.12, 0.09, g1 - g0, '#1f2224', { k: 5 });
      for (const e of [-1.5, 1.5]) F.box(-0.1, dv + e, y, 0.12, 2.7, 0.1, '#1f2224', { k: 5 });
    });
    for (const [a, b] of [
      [-27.3, g0],
      [g1, 5.4],
    ]) {
      F.wall(-0.1, a, -0.1, b, { y: -1, h: S1 + 1, t: 0.2, c: WH });
      lace2(F, a + 0.4, b - 0.4);
    }
    function lace2(F, a, b) {
      pan(F, 'E', 0.06, a, b, y, S1, '#f0efe9', 11);
    }
    // lobby, two storeys high: white walls, a cream field in a broad dark brown border, one row of square columns, windows high up in the back wall, directory board, guard desk
    F.slab(-10.8, -27.3, 0, 5.4, y, { t: 1.4, k: 'tile', c: CR });
    for (const [a, b, c, d] of [
      [-10.6, -27.1, -8.7, 5.3],
      [-2.3, -27.1, -0.2, 5.3],
      [-8.7, -27.1, -2.3, -24.8],
      [-8.7, 3, -2.3, 5.3],
    ])
      lay(F, a, b, c, d, y + 0.012, BR, 1);
    F.wall(-10.7, -27.3, -10.7, 5.4, { y, h: S1 - y, t: 0.2, c1: IN, c2: IN, c: IN });
    for (let i = 0; i < 6; i++) {
      const v = -23.6 + i * 4.4;
      pan(F, 'E', -10.59, v - 1.5, v + 1.5, GF + 0.7, GF + 2.3, '#b9ccd2', 5);
      F.detail(() => {
        for (const e of [-1.5, -0.5, 0.5, 1.5]) pan(F, 'E', -10.57, v + e - 0.035, v + e + 0.035, GF + 0.7, GF + 2.3, '#1f2224', 5);
      });
    }
    F.wall(-10.8, -27.2, 0, -27.2, { y, h: S1 - y, t: 0.2, c: IN });
    for (const v of [-22, -15.6, -9.2, -2.8]) F.col(-5.2, v, y, S1 - y, { w: 0.55, c: IN });
    for (const v of [-21.4, -14, -6.6, 0.6])
      for (const u of [-8, -2.6]) {
        F.detail(() => {
          F.box(u, v, S1 - 1.5, 0.03, 1.5, 0.03, '#d9d9d4', { k: 5, no: 'ud' });
          F.box(u, v, S1 - 1.72, 0.62, 0.16, 0.62, '#f2f1ec');
          F.box(u, v, S1 - 1.62, 0.4, 0.2, 0.4, '#f2f1ec');
          F.box(u, v, S1 - 1.74, 0.4, 0.03, 0.4, '#fff6df', { k: 9 });
        });
        F.glow(u, v, S1 - 1.8, 8, 0.75);
      }
    // the doors of the dining hall close the north end: six glazed leaves, the name above them, windows high up
    {
      const v = -27.08;
      pan(F, 'S', v, -8.6, -1.8, y, y + 2.6, '#2a3236', 5);
      F.detail(() => {
        for (let i = 0; i <= 6; i++) F.box(-8.6 + (i * 6.8) / 6, v + 0.03, y, 0.08, 2.6, 0.06, '#1f2224', { k: 5 });
        for (const e of [0, 1, 2.54]) F.box(-5.2, v + 0.03, y + e, 6.8, 0.07, 0.06, '#1f2224', { k: 5 });
        for (let i = 0; i < 6; i += 2)
          for (const e of [-0.09, 0.09]) F.box(-8.6 + ((i + 1) * 6.8) / 6 + e, v + 0.08, y + 0.95, 0.03, 0.4, 0.04, '#c9ccce', { k: 5 });
      });
      F.sign('Pramod Chaudhari Dining Hall\nप्रमोद चौधरी भोजन कक्ष', -5.2, v + 0.03, y + 2.8, 5, 0.95, 'S', {
        bg: '#f1f0ec',
        fg: '#23272a',
        board: false,
      });
      for (let i = 0; i < 3; i++) {
        const u = -8 + i * 2.8;
        pan(F, 'S', v, u - 1.1, u + 1.1, GF + 0.7, GF + 2.3, '#b9ccd2', 5);
        F.detail(() => {
          for (const e of [-1.1, 0, 1.1]) pan(F, 'S', v + 0.02, u + e - 0.035, u + e + 0.035, GF + 0.7, GF + 2.3, '#1f2224', 5);
        });
      }
      F.unsure('Dining hall: filmed inside, but its block and size are unknown, so it stays shut', -5.2, -26.8, 1.7);
      F.unsure('That these doors are at the north end is read from the windows in the video', -9.6, -26.6, 1.7);
    }
    F.box(-3.6, -6.2, y, 2.6, 1.05, 0.75, '#8d9092', { solid: true, no: 'd', k: 5 });
    chair(F, -3.6, -5.4, y, 'N', { c: '#33373a' });
    F.sign('DIRECTORY', -10.58, -9, y + 1.1, 2, 1.3, 'E', { bg: '#17191b', fg: '#e9e7df' });
    F.box(-10.45, -14, y + 0.7, 0.24, 0.9, 0.7, '#b3221e', { k: 5 });
    F.plant(-1, -20.6, y, { h: 1.5, r: 0.6, pot: '#d8d4c8' });
    F.plant(-1, -2.4, y, { h: 1.5, r: 0.6, pot: '#d8d4c8' });
    F.entrance(0, dv, 'E', 3);
    for (const v of [-22, -17.6, -1])
      F.detail(() => {
        pan(F, 'E', -10.59, v - 0.95, v + 0.95, y, y + 2.4, '#1f2224', 5);
        pan(F, 'E', -10.58, v - 0.88, v - 0.03, y, y + 2.3, '#33393c', 5);
        pan(F, 'E', -10.58, v + 0.03, v + 0.88, y, y + 2.3, '#33393c', 5);
      });
    F.unsure('Gym, laundry, games and reading room: seen, but not where they are', -10.4, -19.8, 1.8);
    // lift hall behind it, at the root of the south wing
    F.slab(-10.8, 5.4, 0, 19.2, y, { t: 1.4, k: 'tile', c: '#b9774c' });
    F.wall(-10.8, 5.4, -6.6, 5.4, { y, h: GF - y, t: 0.2, c: IN });
    F.wall(-2.4, 5.4, 0, 5.4, { y, h: S1 - y, t: 0.2, c: IN });
    F.wall(-6.6, 5.4, -2.4, 5.4, { y: GF - 0.5, h: S1 - GF + 0.5, t: 0.2, c: IN });
    F.wall(-10.8, 19.15, 0, 19.15, {
      y: -1,
      h: S1 + 1,
      t: 0.2,
      c: WH,
      c1: WH,
      c2: IN,
      holes: [
        { at: 2.6, w: 2.4, y0: GF + 2, h: 1.6 },
        { at: 8.2, w: 2.4, y0: GF + 2, h: 1.6 },
      ],
    });
    for (const u of [-8.2, -2.6]) F.pane(u - 1.2, 19.15, u + 1.2, 19.15, GF + 1, 1.6, { thru: true });
    F.wall(-10.7, 5.4, -10.7, 19.2, { y, h: S1 - y, t: 0.2, c: IN });
    F.wall(-0.1, 5.4, -0.1, 19.2, { y, h: S1 - y, t: 0.2, c1: IN, c2: IN, c: IN });
    for (const [d, p, v, Y] of [
      ['W', -0.21, 12.2, GF],
      ['E', -10.59, 8.4, y],
    ])
      F.detail(() => {
        pan(F, d, p, v - 1.1, v + 1.1, Y, Y + 2.4, '#efeee9');
        for (const e of [-0.51, 0.51]) pan(F, d, p + (d === 'W' ? -0.01 : 0.01), v + e - 0.49, v + e + 0.49, Y, Y + 2.3, '#7a4a30', 4);
      });
    F.unsure('Corridor and room were filmed on the 9th floor, wing unknown: shut, no lift ride here', -0.5, 12.2, GF + 1.7);
    // lifts: granite around two steel doors
    pan(F, 'W', -0.21, 6.2, 11, y, y + 3, '#5b5f60', 2);
    for (const v of [7.3, 9.9])
      F.detail(() => {
        pan(F, 'W', -0.23, v - 0.6, v + 0.6, y, y + 2.2, '#b9bfc1', 5);
        pan(F, 'W', -0.24, v - 0.01, v + 0.01, y, y + 2.2, '#3a3d3e');
      });
    F.sign('LIFT', -0.23, 8.6, y + 2.3, 0.6, 0.22, 'W', { bg: '#1f7a4a' });
    // stair to the first floor, steel rails
    F.stair(-3.2, 14.14, 'W', 1.92, 3.7, y, y + 2.1, { rail: 'both', c: '#a8abab', rc: ST });
    F.slab(-10.6, 13.2, -6.88, 19.05, y + 2.1, { t: 0.2, k: 'tile', c: CR });
    F.stair(-6.9, 18.06, 'E', 2.02, 3.7, y + 2.1, GF, { rail: 'both', foot: 2.1, c: '#a8abab', rc: ST });
    solid(F, -10.58, 13.25, -6.95, 19, -0.5, y + 1.85, IN);
    F.deck(
      [
        [-10.6, 5.5],
        [-0.2, 5.5],
        [-0.2, 19.05],
        [-3.2, 19.05],
        [-3.2, 13.2],
        [-10.6, 13.2],
      ],
      GF,
      { t: 0.2, k: 'tile', c: CR, under: '#f3f2ee' },
    );
    F.rail(
      [
        [-10.6, 13.15],
        [-3.2, 13.15],
        [-3.2, 16.95],
      ],
      GF,
      { style: 'pipe', c: ST },
    );
    F.rail(
      [
        [-6.92, 15.15],
        [-6.92, 17],
      ],
      y + 2.1,
      { style: 'pipe', c: ST },
    );
    for (const q of [GF - 0.2, S1])
      for (const [u, v] of [
        [-7, 8],
        [-2, 8],
        [-1.6, 16],
      ])
        F.tube(u, v, q, 'E');
    F.tube(-8.6, 16, S1, 'S');
    // the low white wall with steel rails in front of the tower, cycles by the road
    F.wall(34.4, 5.6, 34.4, 20.4, { y: -1.4, h: 2.3, t: 0.24, c: WH });
    F.rail(
      [
        [34.4, 5.6],
        [34.4, 20.4],
      ],
      0.9,
      { style: 'pipe', c: ST, h: 0.95 },
    );
    F.wall(31.8, 20.4, 34.4, 20.4, { y: -1.4, h: 2.3, t: 0.24, c: WH });
    cycles(F, 36, 8, 36, 17, 10);
    F.person(-3.6, -5.35, y, 'N', 'guard', {
      seat: 0.45,
      say: ['Namaskar. ID card dikhaiye, phir andar jaiye. || Hello. Show your ID card, then go in.'],
    });
    F.person(3.4, -8.6, y, 60, 'b', {
      hub: [4.2, -8.2],
      say: ['Lift hai yahan, achha hai. || There is a lift here, which is nice.'],
    });
    F.person(5, -7.8, y, 240, 'b', {
      hub: [4.2, -8.2],
      say: ['Nau manzil hai. Upar se view achha hai. || It has nine floors. The view from the top is good.'],
    });
    F.person(-7.2, -24.6, y, 'N', 'b', {
      hub: [-6.6, -25.2],
      say: [
        '@!meal Mess abhi band hai. Khulne ka wait kar {raha|rahi} hoon. || The mess is closed right now. I am waiting for it to open.',
      ],
    });
    F.arrive('Hostel 4', 27, -11.5, G(F, 27, -11.5), 'W');
    F.arrive('Hostel 4 dining hall', -5.2, -22.6, y, 'N');
    F.back();
  },
});
export default {
  pads: [
    { b: 231, y: 53 },
    { b: 232, y: 53 },
    { ring: H1.rect(-46, -103, 49, -5), y: 53 },
    { ring: H1.rect(-44, 17, 26, 27), y: 52.7, tight: true },
    { b: 250, y: 49.9 },
    { ring: H2.rect(-49, -101, 46, 2), y: 49.9 },
    { ring: H2.rect(-9, 2, 7, 17), y: 49.9 },
    { b: 294, y: 50.1 },
    { b: 251, y: 47.7 },
    { b: 253, y: 48.1 },
    { ring: H3.rect(-51, -96, 46, 6), y: 48.1 },
    { ring: [-214, -334, -150, -334, -150, -326, -214, -326], y: 47.4, tight: true },
    { ring: [-214, -324, -140, -324, -140, -316, -214, -316], y: 46.6, tight: true },
    { b: 254, y: 47.4 },
    { ring: H4.rect(0, -27, 36, 5), y: 47.4 },
  ],
  looks: {},
  clear: [
    holed(H1, -21, 15, 15, 34, [
      [-17.3, 28.4],
      [-8.6, 21.1],
      [-4, 31.1],
      [5.6, 25.9],
      [13.8, 29.6],
    ]),
    H1.rect(10, -57, 48, -42),
    H1.rect(28, -33, 46, -26),
    H1.rect(-4.1, -27.4, -1, -13),
    H2.rect(-8, 1, 8, 23),
    H2.rect(-3.1, 23, 3, 60),
    H2.rect(9, -58, 46, -41),
    H2.rect(12, -85, 42, -69),
    H2.rect(-46, -54, -12, -37),
    H3.rect(-29, -15, 1, 8),
    H3.rect(1, -12.5, 7.5, -2),
    H3.rect(-8, 5, 1.4, 33),
    H3.rect(5, -50, 45, -35),
    H3.rect(-47, -50.5, -6, -31.5),
    H3.rect(-46, -78, -16, -62),
    holed(H3, -28, -21.5, -4.4, -15, [
      [-20.9, -16.7],
      [-13.2, -18.6],
    ]),
    H4.rect(0, -27, 9.6, 3.5),
    H4.rect(9.6, -14.9, 38, -9.1),
    H4.rect(9.6, -27, 33, -18.2),
    H4.rect(0, -54.2, 33, -41),
    H4.rect(-43, -36, -11, -20.5),
  ],
  cuts: [H1.rect(-2, 28, 5.4, 38), H2.rect(-5, 50, 4.5, 60), H3.rect(-7, 24, 1, 36), H4.rect(30, -27, 60, 6)],
  parts: [h1f, h1w, h1c, h1g, h2w, h2p, h2g, h2m, h2c, h3w, h3f, h3g, h4, h4i],
};
