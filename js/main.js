import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { D, U, load, ground, farGround, buildingAt, slug, mobile, lite, weak, calm, Geo, col, X0, Z0, X1, Z1, WX, WZ } from './core.js';
import { makeWorld, ribbon, shadeAt, onRoad } from './world.js';
import { makeBuildings } from './buildings.js';
import { makeTrees, makeGrass } from './trees.js';
import { makeProps } from './props.js';
import { makePost } from './post.js';
import { makeViews, roofAt } from './views.js';
import { makeGraph, makeLife, WILD } from './life.js';
import { makePlayer } from './player.js';
import { circle } from './solid.js';
import { PLACES, ARRIVE, blockAt, inPlace, daylight, floorAt } from './inside.js';
let sky_ = null;
import { tickPlaces } from './kit.js';
import * as doubt from './unsure.js';
import { prepare, raise, tickCells } from './places/index.js';
import { makeStreets } from './streets.js';
import { makeLake, poolAt } from './lake.js';
import { makeCrew } from './crew.js';
import { makeFight } from './fight.js';
import { makeFolk } from './folk.js';
import { makeProfs } from './profs.js';
import { makeTalk } from './talk.js';
import { makeTour, toured } from './tour.js';
import { makeMissions } from './missions.js';
import { makeSound } from './sound.js';
import { makeReport } from './report.js';
import { makeChat } from './chat.js';
import { makePeople } from './people.js';
import { makeAlong } from './along.js';
import { makeCricket } from './cricket.js';
import { timeline } from './timeline.js';
import { stats } from './stats.js';
import { makeCodes } from './codes.js';
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const CAT = {
  hostel: ['Hostels', '#a8442a', 'Hostel'],
  academic: ['Academics', '#1c5a9c', 'Academic'],
  food: ['Food', '#b06a00', 'Food and tea'],
  sport: ['Sports', '#2c7a4b', 'Sports'],
  sight: ['Sights', '#7a3f7d', 'Sight'],
  bus: ['Tum-tum stops', '#33706f', 'Shuttle stop'],
  home: ['Residences', '#6d5f4d', 'Residence'],
  service: ['Services', '#4d5a63', 'Campus service'],
};
const KIND = {
  art: 'sight',
  view: 'sight',
  culture: 'sight',
  park: 'sight',
  gate: 'sight',
  food: 'food',
  bus: 'bus',
  library: 'academic',
  sport: 'sport',
  shop: 'service',
  service: 'service',
  bench: 'sight',
  guest: 'home',
};
const TOP = {
  'Nandan Nilekani Main Building': 99,
  'Lecture Hall Complex 1 & 2': 92,
  'Convocation Hall': 95,
  'Central Library': 94,
  'IIT Main Gate': 90,
  'New SAC (New Gymkhana)': 84,
  'Old SAC (Students’ Activity Centre)': 83,
  'Victor Menezes Convention Centre': 86,
  KReSIT: 85,
  'Sameer Hill': 88,
  'IIT Hospital': 80,
  'Open Air Theatre (OAT)': 70,
  'Powai Lake Viewpoint': 72,
  'ASPIRE Research Park': 78,
  'IDC School of Design': 66,
  'Shailesh J. Mehta School of Management': 74,
  'Gymkhana Indoor Courts': 60,
  'Kendriya Vidyalaya': 58,
};
const NOTE = {
  'Nandan Nilekani Main Building': 'The long white block at the head of the lawns. Named after alumnus Nandan Nilekani.',
  'Convocation Hall': 'दीक्षांत सभागृह. Look for the folded, zigzag canopy that runs around it.',
  'Central Library': 'Known by its patterned concrete screens, which keep the sun off the books.',
  'Lecture Hall Complex 1 & 2': 'Five big halls round a food court.',
  'Victor Menezes Convention Centre': 'Auditorium, seminar room and lecture halls under one roof.',
  'Sameer Hill': 'The classic view: the whole campus, Powai Lake and the Hiranandani skyline.',
  'Powai Lake': 'The campus runs along its northern and eastern shore. Watch for mugger crocodiles.',
  'Vihar Lake': 'On the edge of Sanjay Gandhi National Park, just past the northern boundary.',
  'IIT Main Gate': 'The way in from Adi Shankaracharya Marg.',
  KReSIT: 'The Kanwal Rekhi School of Information Technology building.',
  'Infinity Corridor': 'The covered walkway that stitches the departments together.',
};
const items = [];
let sel = null,
  mode = 'map',
  W,
  B,
  T,
  streets,
  life,
  graph,
  P,
  V,
  post,
  grass,
  props,
  lake,
  crew,
  fight,
  talk,
  boards,
  route = null,
  q = lite ? 0 : 2,
  sound = null,
  report = null,
  people = null, // everybody else who is on campus right now
  along = null,
  cricket = null, // null too where there is no campus server: the match runs there
  chat = null,
  codes = null,
  quest = null, // the missions: js/missions.js
  drag = null;
const lens = { map: 0, walk: 1, cycle: 1, ride: 0 },
  D3 = { p: new THREE.Vector3(), yaw: 0, pitch: 0.3 }; // which of its two views each mode is in
const low = () => mode === 'walk' || mode === 'cycle' || mode === 'ride',
  foot = () => mode === 'walk' || mode === 'cycle';
const st = { hour: 8.5, rain: false };
function index() {
  const gr = new Map();
  for (const b of D.buildings) {
    b.gid = b.i;
    if (b.c === 'out' || !b.n || /^(Staff quarters|Faculty bungalow)/.test(b.n)) continue;
    const k = b.hn ? 'h' + b.hn : b.n.replace(/ [ABC] Wing$/, '');
    (gr.get(k) || gr.set(k, []).get(k)).push(b);
  }
  for (const [k, a] of gr) {
    let A = 0,
      x = 0,
      z = 0;
    a.forEach((b) => {
      A += b.a;
      x += b.x * b.a;
      z += b.z * b.a;
      b.gid = a[0].i;
    });
    x /= A;
    z /= A;
    const big = a.reduce((p, b) => (b.a > p.a ? b : p)),
      n = a[0].hn ? 'Hostel ' + a[0].hn : k,
      c = big.c === 'guest' ? 'home' : big.c;
    if (a.length === 1 || Math.hypot(big.x - x, big.z - z) > 120) {
      x = big.x;
      z = big.z;
    }
    const it = {
      n,
      c,
      x,
      z,
      h: Math.max(...a.map((b) => b.h)),
      b: big,
      all: a,
      gid: a[0].i,
      pr:
        TOP[n] ||
        (/^Hostel \d+$/.test(n)
          ? 76
          : c === 'hostel'
            ? 24
            : c === 'academic'
              ? 30 + Math.min(20, A / 200)
              : c === 'home'
                ? 18 + big.h / 6
                : 22),
    };
    items.push(it);
    a.forEach((b) => (b.it = it));
  }
  for (const p of D.places) {
    if (p.k === 'area' || p.k === 'temple') continue;
    const n = p.n;
    if (items.some((i) => i.n === n && Math.hypot(i.x - p.x, i.z - p.z) < 150)) continue;
    items.push({
      n,
      c: KIND[p.k] || 'service',
      k: p.k,
      x: p.x,
      z: p.z,
      pr: TOP[n] || { view: 60, culture: 40, art: 24, food: 20, sport: 26, bus: 10, gate: 50, park: 12, bench: 2 }[p.k] || 8,
    });
  }
  const cor = D.roads.ways.find((w) => /Infinit/.test(w.name) && w.n.length > 3) || D.roads.ways.find((w) => /Infinit/.test(w.name));
  if (cor) {
    const c = D.roads.nodes[cor.n[cor.n.length >> 1]];
    items.push({ n: 'Infinity Corridor', c: 'academic', x: c[0], z: c[1], pr: 68 });
  }
  items.push(
    { n: 'Powai Lake', c: 'sight', lake: 1, x: -560, z: 640, pr: 89 },
    { n: 'Vihar Lake', c: 'sight', lake: 1, x: -560, z: -1180, pr: 82 },
  );
  const used = {};
  for (const i of items) {
    let s = slug(i.n) || 'place';
    used[s] = (used[s] || 0) + 1;
    i.id = used[s] > 1 ? s + '-' + used[s] : s;
    i.y = i.b ? i.b.y + i.h + 1.5 : ground(i.x, i.z) + (i.lake ? 2 : i.k === 'bus' ? 4 : 5);
  }
}
const find = (n) => items.find((i) => i.n === n) || items.find((i) => i.n.includes(n));
let R, scene, cam, ctl;
stats.start();
addEventListener('click', (e) => {
  const h = e.target.closest?.('a[href^="http"]')?.hostname;
  if (/linkedin|github/.test(h)) stats.hit('click/' + (h.includes('github') ? 'github' : 'linkedin'), true);
});
function boot3d() {
  R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.BasicShadowMap;
  R.shadowMap.autoUpdate = false;
  R.toneMapping = THREE.NoToneMapping;
  R.info.autoReset = false;
  post = makePost(R);
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(42, 1, 4, 16000);
  cam.layers.enable(1);
  ctl = new MapControls(cam, $('view'));
  ctl.enableDamping = !calm;
  ctl.dampingFactor = 0.09;
  ctl.maxPolarAngle = 1.46;
  ctl.minDistance = 35;
  ctl.maxDistance = 3400;
  ctl.zoomToCursor = true;
  cam.position.set(-520, 1080, 2050);
  ctl.target.set(-60, 45, -40);
}
const FOV = () =>
  ({
    map: innerWidth < innerHeight ? 58 : 42,
    drone: 62,
    walk: lens.walk ? 58 : 68,
    cycle: lens.cycle ? 58 : 70,
    ride: lens.ride ? 56 : 72,
  })[mode];
// How much is drawn: [detail, sharpness]. It starts at the level that ran well last time and moves with the speed measured in pace()
const LEVELS = lite
  ? [
      [0, 1],
      [0, 0.84],
      [0, 0.7],
      [0, 0.58],
    ]
  : [
      [2, 1],
      [1, 1],
      [1, 0.82],
      [0, 0.82],
      [0, 0.68],
      [0, 0.55],
    ];
const KEEP = 'iitb-speed-' + (lite ? 'lite' : 'full');
let level = (() => {
  try {
    return Math.min(LEVELS.length - 1, Math.max(0, localStorage.getItem(KEEP) | 0));
  } catch {
    return 0;
  }
})();
const budget = mobile ? 1.1e6 : weak ? 1.3e6 : 2.5e6; // most pixels per frame
function setLevel(n) {
  level = n;
  q = LEVELS[n][0];
  grass.userData.thin(lite ? [1, 1, 0.8, 0.6][n] : [1, 0.75, 0.75, 0.5, 0.5, 0.4][n]);
  size();
  try {
    localStorage.setItem(KEEP, n);
  } catch {}
}
const size = () => {
  const w = innerWidth,
    h = innerHeight;
  R.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(budget / (w * h))) * LEVELS[level][1]);
  const k = R.getPixelRatio();
  R.setSize(w, h, false);
  post.resize(Math.round(w * k), Math.round(h * k));
  cam.aspect = w / h;
  cam.fov = FOV();
  cam.updateProjectionMatrix();
  W && (W.dirty = true);
};
// ---- camera flights
let fly = null;
function flyTo(t, p, ms = 1500) {
  if (calm || document.hidden) {
    ctl.target.copy(t);
    cam.position.copy(p);
    fly = null;
    return;
  }
  fly = { a: ctl.target.clone(), b: t, c: cam.position.clone(), d: p, t: 0, ms };
}
function focus(it) {
  if (lens.map) {
    const y = ground(it.x, it.z),
      t = new THREE.Vector3(it.x, y, it.z);
    return flyTo(t, new THREE.Vector3(t.x, y + (it.lake ? 1500 : Math.max(260, (it.h || 20) * 4)), t.z + 1));
  }
  const y = ground(it.x, it.z),
    r = it.lake ? 900 : it.b ? Math.max(150, Math.sqrt(it.all.reduce((s, b) => s + b.a, 0)) * 2.6 + it.h * 2.2) : 150,
    t = new THREE.Vector3(it.x, y + (it.h || 0) * 0.35, it.z),
    d = new THREE.Vector3().subVectors(cam.position, ctl.target);
  d.y = 0;
  d.normalize();
  const R_ = innerWidth > 640 ? r : r * 1.35;
  if (innerWidth <= 640) t.addScaledVector(d, r * 0.42); // keep it above the card on phones
  flyTo(t, new THREE.Vector3(t.x + d.x * R_ * 0.82, t.y + R_ * 0.66, t.z + d.z * R_ * 0.82));
}
// ---- selection
function select(it, b, quiet) {
  if (route && !quest?.on && mode === 'map') clearRoute();
  sel = it || null;
  const gid = it?.gid ?? b?.gid ?? -1;
  U.uSel.value = gid;
  const o = it?.b || b;
  if (o) {
    const a = it?.all || [o];
    let r = 0;
    const x = it ? it.x : o.x,
      z = it ? it.z : o.z;
    for (const c of a) {
      const e = c.bb;
      r = Math.max(r, Math.hypot(e[0] - x, e[1] - z), Math.hypot(e[2] - x, e[3] - z));
    }
    U.uSelP.value.set(x, z, r * 0.8, U.uSelP.value.w);
    selW = 1;
  } else selW = 0;
  if (!it && !b) {
    $('card').hidden = true;
    $('card').innerHTML = '';
    if (location.hash)
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch {}
    return;
  }
  card(
    it || {
      n:
        b.n ||
        { home: 'Residence', service: 'Campus building', academic: 'Academic building', hostel: 'Hostel building' }[b.c] ||
        'Building',
      c: b.c === 'guest' ? 'home' : b.c,
      x: b.x,
      z: b.z,
      b,
      all: [b],
      h: b.h,
      anon: 1,
    },
  );
  if (it && !quiet) {
    try {
      history.replaceState(null, '', '#' + it.id);
    } catch {}
  }
}
let selW = 0;
function card(it) {
  const c = CAT[it.c] || CAT.service,
    b = it.b,
    rows = [];
  if (b) {
    const s = {
      sat: 'measured from satellite, 2023',
      levels: 'from its floor count',
      est: 'estimated',
      photo: 'judged from photos',
      adj: 'satellite reading, trimmed to match photos',
    }[b.s];
    rows.push(['Height', `${Math.round(it.h)} m, ${s}`]);
    if (b.lv) rows.push(['Floors', `${b.lv} on OpenStreetMap`]);
    const A = it.all.reduce((s, q) => s + q.a, 0);
    rows.push(['Footprint', `${A.toLocaleString('en-IN')} m²${it.all.length > 1 ? ` in ${it.all.length} blocks` : ''}`]);
  }
  if (it.n === 'Sameer Hill' || it.k === 'view') rows.push(['Elevation', `${Math.round(ground(it.x, it.z))} m`]);
  if (graph && !it.lake) {
    const g = find('IIT Main Gate'),
      r = g && g !== it && graph.route(graph.near(g.x, g.z), graph.near(it.x, it.z));
    if (r) rows.push(['Main Gate', `${dist(r.len)}, ${mins(r.len)} min on foot`]);
  }
  $('card').style.setProperty('--c', c[1]);
  $('card').innerHTML =
    `<button class="x" aria-label="Close">×</button><p class="k">${c[2]}</p><h2>${esc(it.n)}</h2>${NOTE[it.n] ? `<p>${NOTE[it.n]}</p>` : ''}${rows.length ? `<dl>${rows.map((r) => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>` : ''}${it.lake ? '' : `<div class="row"><button class="btn go" data-a="go">Go there</button><button class="btn" data-a="dir">Directions</button></div>`}`;
  $('card').hidden = false;
  $('card').onclick = (e) => {
    const a = e.target.dataset.a;
    if (e.target.className === 'x') select(null);
    else if (a === 'go') {
      goTo(it);
    } else if (a === 'dir') dirs(it);
  };
}
function vantage(it) {
  // an open spot outside with a clear view of the building's front
  if (!it.b) {
    const d = it.k === 'gate' ? 26 : it.k === 'art' ? 5.5 : 0;
    if (d) {
      let b = -1e9,
        o = null;
      for (let q = 0.7; q < 1.4; q += 0.15)
        for (let a = 0; a < 6.28; a += 0.13) {
          const x = it.x + Math.cos(a) * d * q,
            z = it.z + Math.sin(a) * d * q;
          if (P.room(x, z, 1.2) < 11 || P.near(x, z, 1)) continue;
          let ob = 0;
          for (let t = 0.1; t < 1; t += 0.08) {
            const X = it.x + (x - it.x) * t,
              Z = it.z + (z - it.z) * t;
            if (buildingAt(X, Z)) ob += 9;
            if (P.near(X, Z, 0.5)) ob += 1;
          }
          const s =
            -ob * 6 +
            (Math.cos(a) * U.uSun.value.x + Math.sin(a) * U.uSun.value.z) * 4 -
            Math.abs(q - 1) * 6 +
            (d > 9 && onRoad(x, z, -1, -1) ? 9 : 0);
          if (s > b) {
            b = s;
            o = { x, z, to: it };
          }
        }
      if (o) return o;
    }
    const n = graph.N[graph.near(it.x, it.z)];
    return Math.hypot(n[0] - it.x, n[1] - it.z) < 75 ? { x: n[0], z: n[1] } : it;
  }
  const all = new Set(it.all),
    D_ = Math.max(16, Math.min(46, it.h * 1.15 + 11)),
    sx = U.uSun.value.x,
    sz = U.uSun.value.z;
  let best = -1e9,
    o = it;
  for (const b of it.all)
    for (let r = 12; r < 130; r += 6)
      for (let a = 0; a < 6.28; a += 0.2618) {
        const x = b.x + Math.cos(a) * r,
          z = b.z + Math.sin(a) * r;
        if (P.room(x, z, 1.7) < 11 || P.near(x, z, 1.5)) continue;
        let d = 1;
        for (; d < r; d += 1.5) {
          const h = buildingAt(x - Math.cos(a) * d, z - Math.sin(a) * d);
          if (h) {
            if (!all.has(h)) d = 1e9;
            break;
          }
        }
        if (d >= r && d < 1e8) d = r;
        const ob = [3, 6, 9, 13].reduce((q, t) => q + (P.near(x - Math.cos(a) * t, z - Math.sin(a) * t, 0.8) ? 12 / t : 0), 0),
          s = -Math.abs(d - D_) - ob * 3 - shadeAt(x, z) * 9 + (Math.cos(a) * sx + Math.sin(a) * sz) * 7 - r * 0.02 - (it.b === b ? 0 : 8);
        if (s > best) {
          best = s;
          o = { x, z, to: b };
        }
      }
  return o;
}
function goTo(it) {
  const v = vantage(it);
  setMode('walk', v, v.to || (it.b ? it : null));
}
const dist = (m) => (m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km'),
  mins = (m, k = 4.8) => Math.max(1, Math.round(m / ((k * 1000) / 60)));
// ---- directions
let rline = null;
function clearRoute() {
  if (rline) {
    scene.remove(rline);
    rline.geometry.dispose();
    rline = null;
  }
  route = null;
  document.body.classList.remove('routed');
}
function draw(r) {
  clearRoute();
  route = r;
  document.body.classList.add('routed');
  const G = new Geo(['uv', 2]),
    pts = [];
  for (let i = 0; i < r.P.length - 1; i++) {
    const a = r.P[i],
      b = r.P[i + 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      k = Math.max(1, Math.ceil(l / 6));
    for (let j = 0; j < k; j++) pts.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  pts.push(r.P[r.P.length - 1]);
  if (pts.length < 2) return;
  ribbon(pts, mode === 'map' ? 7 : foot() && !lens[mode] ? 0.9 : 1.5, mode === 'map' ? 1.4 : 0.28, G, col('#fff'));
  rline = new THREE.Mesh(G.build(), routeMat);
  routeMat.depthTest = mode !== 'map';
  rline.renderOrder = 5;
  scene.add(rline);
}
const routeMat = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ff7a1a';
  g.fillRect(0, 0, 64, 128);
  g.strokeStyle = '#fff';
  g.lineWidth = 9;
  g.lineJoin = 'round';
  for (const y of [30, 94]) {
    g.beginPath();
    g.moveTo(14, y - 12);
    g.lineTo(32, y + 10);
    g.lineTo(50, y - 12);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.repeat.y = 0.8;
  return new THREE.MeshBasicMaterial({
    map: t,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
})();
function dirs(to) {
  $('card').style.setProperty('--c', '#1c5a9c');
  $('card').innerHTML =
    `<button class="x" aria-label="Close">×</button><h2>Directions</h2><form id="route"><label for="ra">From</label><input id="ra" list="all" autocomplete="off"><label for="rb">To</label><input id="rb" list="all" autocomplete="off"><datalist id="all">${items
      .filter((i) => !i.lake)
      .map((i) => `<option value="${esc(i.n)}">`)
      .join(
        '',
      )}</datalist><p id="rmsg"></p><div class="row"><button class="btn" type="button" id="swap">Swap</button><button class="btn go" type="button" id="rgo">Cycle it</button></div></form>`;
  $('card').hidden = false;
  const a = $('ra'),
    b = $('rb'),
    here = foot();
  a.value = here ? 'Where I am' : to.n === 'IIT Main Gate' ? 'Central Library' : 'IIT Main Gate';
  b.value = to.n;
  const look = (v) =>
    v === 'Where I am' ? { n: v, x: P.x, z: P.z } : v === to.n ? to : items.find((i) => i.n.toLowerCase() === v.trim().toLowerCase());
  const go = () => {
    const f = look(a.value),
      t = look(b.value);
    if (!f || !t) {
      $('rmsg').textContent = 'Pick both places from the list.';
      clearRoute();
      return;
    }
    const r = graph.route(graph.near(f.x, f.z), graph.near(t.x, t.z));
    if (!r || f === t || r.len < 5) {
      $('rmsg').textContent = f === t || r ? 'You are already there.' : 'No mapped path joins these two.';
      clearRoute();
      return;
    }
    draw(r);
    $('rmsg').innerHTML = `<strong>${dist(r.len)}</strong>, ${mins(r.len)} min on foot or ${mins(r.len, 14)} min by cycle`;
    if (mode === 'map') {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (const p of r.P) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        z0 = Math.min(z0, p[1]);
        z1 = Math.max(z1, p[1]);
      }
      const m = Math.max(x1 - x0, z1 - z0, 220),
        c = new THREE.Vector3((x0 + x1) / 2, ground((x0 + x1) / 2, (z0 + z1) / 2), (z0 + z1) / 2);
      flyTo(c, new THREE.Vector3(c.x, c.y + m * 1.35, c.z + m * 0.95));
    }
  };
  a.onchange = b.onchange = go;
  $('swap').onclick = () => {
    [a.value, b.value] = [b.value, a.value];
    go();
  };
  $('rgo').onclick = () => {
    const f = look(a.value),
      t = look(b.value);
    if (f && t) {
      const r = route;
      setMode('cycle', f, t);
      if (r) draw(r);
    }
  };
  $('route').onsubmit = (e) => {
    e.preventDefault();
    go();
  };
  $('card').onclick = (e) => {
    if (e.target.className === 'x') {
      clearRoute();
      select(null);
    }
  };
  go();
}
// ---- modes. Each has its own camera; most have two views, switched with V or the pair of buttons in the dock.
let bus = null,
  savedCam = null;
const LENS = {
  map: ['Tilted', 'From above'],
  walk: ['My eyes', 'Behind me'],
  cycle: ['My eyes', 'Behind me'],
  ride: ['My seat', 'Outside'],
};
const SAY = {
  map: [
    ['Map', 'The whole campus as a model. Drag to move, right-drag to turn, scroll to zoom.', 'One finger to move, two to turn and zoom.'],
    ['Map, from above', 'A flat plan with north up. Drag to move, scroll to zoom.', 'Drag to move, pinch to zoom.'],
  ],
  drone: [['Drone', 'W A S D to fly, E and Q for up and down, Shift for speed.', 'Stick to fly, arrows for up and down.']],
  walk: [
    ['Through your eyes', 'V takes you back behind yourself.', 'Slide to look around.'],
    ['From behind', 'V looks through your own eyes.', 'Slide to look around.'],
  ],
  cycle: [
    ['Cycle, through your eyes', 'W to pedal, the mouse or A and D to steer, Shift to sprint.', 'Stick to pedal, slide to steer.'],
    ['Cycle', 'W to pedal, A and D to steer, Shift to sprint.', 'Stick to pedal and steer.'],
  ],
  ride: [
    ['Tum-tum', 'Sit back, it does its round by itself. E to get off.', 'Sit back, it does its round by itself.'],
    ['Tum-tum, from outside', 'Scroll to move closer. E to get off.', 'Slide to look around.'],
  ],
};
const RIDE = {
  car: ['Car', 'W to go, S brakes and then reverses, A and D steer, Space is the hand brake, Shift for full throttle.'],
  scooter: ['Scooter', 'W is the throttle, S brakes, A and D or the mouse to steer, Shift for full speed.'],
  cow: ['Cow', 'W to amble, Shift to make it gallop, A and D or the mouse to steer.'],
  dog: ['Dog', 'W to go, Shift to run, A and D or the mouse to steer. Mind your feet.'],
  leopard: ['Leopard', 'W to go, Shift for the fastest legs on campus, A and D or the mouse to steer.'],
  croc: ['Crocodile', 'W to swim, Shift to go faster, A and D or the mouse to steer. It stays in the lake.'],
};
function dock() {
  for (const b of [...$('modes').children, ...$('barmodes').children]) {
    b.setAttribute('aria-pressed', b.dataset.m === mode);
    if (b.dataset.m === 'cycle') b.querySelector('span').textContent = RIDE[P?.on?.k]?.[0] || 'Cycle';
  }
  const L = LENS[mode];
  $('lens').parentNode.hidden = !L;
  if (L)
    [...$('lens').children].forEach((b, i) => {
      b.textContent = L[i];
      b.setAttribute('aria-pressed', i === lens[mode]);
    });
  const c = document.body.classList;
  c.toggle('moving', mode !== 'map');
  c.toggle('ride', mode === 'ride');
  c.toggle('drone', mode === 'drone');
  $('mini').hidden = mode === 'map';
  $('stick').hidden = !(mobile && (foot() || mode === 'drone'));
  $('alt').hidden = !(mobile && mode === 'drone');
  thumbs();
}
// the round buttons under the right thumb: only those that would do something right now
function thumbs() {
  const k = P?.on?.k;
  hints();
  if (!mobile) return;
  $('fist').hidden = !(mode === 'walk' && !P.wet && !P.tree && (fight.close() || fight.busy));
  $('jump').hidden = !(foot() && !P.wet && !P.tree && k !== 'car' && k !== 'croc');
}
// ---- the see-through controls on a computer: ways to get around, and the keys that do something right now. H hides them
const BAR = 'iitb-campus-bar';
let barOn = true,
  hinted = '';
try {
  barOn = localStorage.getItem(BAR) !== '0';
} catch {}
function hints() {
  if (mobile) return;
  const k = P?.on?.k,
    L = [],
    go = P?.on ? 'Steer' : 'Move';
  if (mode === 'map') L.push(['Drag', 'Move'], ['Right-drag', 'Turn'], ['Scroll', 'Zoom']);
  else if (mode === 'drone') L.push(['W A S D', 'Fly'], ['E Q', 'Up, down'], ['Shift', 'Faster']);
  else if (foot()) {
    if (P.tree) L.push(['W S', 'Climb']);
    else {
      L.push(['W A S D', P.wet ? 'Swim' : go], ['Shift', P.wet || P.on ? 'Faster' : 'Run']);
      if (k === 'car') L.push(['Space', 'Hand brake']);
      else if (!P.wet && k !== 'croc') L.push(['Space', 'Jump', 'jump']);
      if (!P.on && !P.wet) L.push(['F', 'Punch']);
    }
  }
  if (LENS[mode]) L.push(['V', LENS[mode][1 - lens[mode]], 'view']);
  L.push(['/', 'Find a place', 'find'], ['M', sound?.on ? 'Sound off' : 'Sound on', 'sound'], ['H', 'Hide these', 'hide']);
  const h = L.map(([a, b, c]) => (c ? `<button data-h="${c}"><kbd>${a}</kbd>${b}</button>` : `<span><kbd>${a}</kbd>${b}</span>`)).join('');
  if (h !== hinted) $('barkeys').innerHTML = hinted = h;
}
function bar(on) {
  barOn = on;
  $('dockbar').classList.toggle('off', !on);
  document.body.classList.toggle('bar', on && !mobile);
  try {
    localStorage.setItem(BAR, on ? '1' : '0');
  } catch {}
}
// ---- the menu, and who has the mouse. Click once and the mouse turns your head; Esc gives it back
const menuOpen = () => !$('menu').hidden,
  did = { turned: 0, walked: 0, jumped: 0, acted: 0, menu: 0 };
let tour = null,
  back = null, // where you stood before you opened the map
  noLock = false,
  letGo_ = false, // we released the mouse ourselves, so no menu
  shutAt = -1e9,
  edgeX = 0;
const locked = () => document.pointerLockElement === $('view');
function grab() {
  if (mobile || mode === 'map' || menuOpen() || talk?.on || locked() || !$('view').requestPointerLock) return;
  try {
    $('view')
      .requestPointerLock()
      ?.catch?.((e) => (noLock = noLock || e.name === 'SecurityError' || e.name === 'NotSupportedError'));
  } catch {
    noLock = true;
  }
}
function release() {
  if (!locked()) return;
  letGo_ = true;
  document.exitPointerLock();
}
function menu(on) {
  if (on === menuOpen()) return;
  $('menu').hidden = !on;
  $('menub').setAttribute('aria-expanded', on);
  if (on) {
    did.menu++;
    keys.clear();
    release();
    $('menu').scrollTop = 0;
    for (const b of $('cheats').children) b.setAttribute('aria-pressed', codes.on(b.dataset.c));
  } else shutAt = performance.now();
}
function turn(dx, dy, k) {
  if (cricket?.turn(dx * k, dy * k)) return void (P.free = performance.now()); // aiming, not looking
  if (mode === 'drone') {
    D3.yaw -= dx * k;
    D3.pitch = Math.max(-0.9, Math.min(1.5, D3.pitch + dy * k * 0.85));
  } else {
    const e = low() && !lens[mode];
    P.cy -= dx * k;
    P.cp = Math.max(e ? -1.25 : -0.25, Math.min(e ? 1.3 : 1.15, P.cp + dy * k * 0.85));
  }
  did.turned += Math.abs(dx * k) + Math.abs(dy * k);
  P.free = performance.now();
}
function jump() {
  if (!foot() || talk?.on) return;
  if (P.tree) return act();
  if (P.hop()) did.jumped++;
}
function say() {
  if (tour?.on && foot()) return;
  const r = foot() && RIDE[P.on?.k];
  if (r) {
    toast(
      `<strong>${r[0]}</strong>${mobile ? 'Stick to go and steer. Push it to the edge for speed.' : r[1] + (P.on.k === 'car' ? ' E to get out.' : ' E to get off.')}`,
      5200,
    );
    return;
  }
  const a = SAY[mode][lens[mode] || 0];
  toast(`<strong>${a[0]}</strong>${a[mobile ? 2 : 1]}`, 5200);
}
function pose() {
  // near plane, avatar and head angle for the current mode and view
  if (mode === 'cycle') {
    if (!P.on) P.mount('cycle');
  } else if (P.on) P.leave();
  if (mode !== 'walk' && mode !== 'cycle') P.sw = null;
  const eyes = foot() && !lens[mode];
  cam.near = mode === 'map' ? 4 : mode === 'drone' ? 0.6 : mode === 'ride' && !lens.ride ? 0.12 : 0.2;
  cam.far = mode === 'map' ? 16000 : 11000;
  cam.updateProjectionMatrix();
  P.g.visible = foot();
  P.fp = eyes;
  P.dist = P.on ? P.on.K.zoom : 4.2;
  P.cp = mode === 'ride' ? (lens.ride ? 0.22 : 0.04) : eyes ? (mode === 'cycle' ? 0.1 : 0.03) - (P.tilt || 0) : 0.2;
  P.tilt = 0;
  V.reset(mode === 'ride' ? 10 : P.dist);
  U.uCut.value = 0;
  grass.visible = mode !== 'map';
  if (!foot()) {
    show(null);
    talk?.quiet();
  }
  cam.up.set(0, 1, 0);
}
function setLens(i) {
  if (!LENS[mode] || lens[mode] === i) return;
  lens[mode] = i;
  if (mode === 'map') {
    above(i);
  } else {
    V.from(550);
    pose();
  }
  dock();
  say();
}
function above(on) {
  const t = (fly?.b || ctl.target).clone(),
    d = Math.max(120, (fly?.d || cam.position).distanceTo(t));
  ctl.enableRotate = !on;
  ctl.maxPolarAngle = 1.46;
  flyTo(
    t,
    on ? new THREE.Vector3(t.x, t.y + Math.max(300, d), t.z + 1) : new THREE.Vector3(t.x - d * 0.3, t.y + d * 0.55, t.z + d * 0.75),
    900,
  );
}
function setMode(m, at, face) {
  if (cricket?.lock && (m !== 'walk' || at)) return toast('<strong>You are in a match</strong>Press the scoreboard to leave it.');
  if (m === 'cycle' && !at && foot() && (P.wet || P.tree || P.air)) {
    toast(
      P.wet ? '<strong>Not in the water</strong>Get out first, then cycle.' : '<strong>Not up here</strong>Climb down first, then cycle.',
    );
    return;
  }
  if (P.on && (at || m !== 'cycle')) P.leave();
  if (m === 'map' && foot()) back = P.tree || P.wet || P.ko || P.air ? null : { x: P.x, z: P.z, y: P.y, yaw: P.cy };
  const was = mode,
    a = ctl.target;
  if (was === 'map' && m !== 'map') savedCam = [a.clone(), cam.position.clone()];
  if (quest?.on && m !== 'cycle' && m !== 'walk' && !(m === 'map' && quest.on.k === 'cow')) quest.end(); // the cow can wait while you look at the map
  const from = was === 'ride' ? bus.g.position : was === 'drone' ? D3.p : was === 'map' ? a : P.g.position,
    yaw = was === 'map' ? Math.atan2(a.x - cam.position.x, a.z - cam.position.z) : was === 'drone' ? D3.yaw : P.cy;
  mode = m;
  fly = null;
  ctl.enabled = m === 'map';
  if (m !== was) V.from(was === 'map' ? 1100 : 700);
  if (m === 'map') release();
  const door = at && m === 'walk' && face !== null && ARRIVE.find((q) => q.name === at.n);
  if (door) {
    P.place(door.x, door.z, null, door);
  } else if (was === 'map' && foot() && !at && back && Math.hypot(back.x - a.x, back.z - a.z) < 60) {
    P.place(back.x, back.z, null, back); // the map was only a glance: carry on where you stood
  } else if (foot() && (at || !(was === 'walk' || was === 'cycle'))) {
    if (at) P.place(at.x, at.z, face === null ? null : face || at);
    else {
      const n = graph.N[graph.near(from.x, from.z, true)];
      P.cy = P.yaw = yaw;
      P.place(n[0], n[1]);
      P.look();
    }
    if (at && !(face && Math.hypot(face.x - P.x, face.z - P.z) < 220)) P.look();
    else if (at && lens[m] === 0) {
      const h = (face.top || P.y) - P.y - 1.6;
      P.tilt = h > 0 ? Math.min(0.32, Math.atan2(h * 0.45, Math.hypot(face.x - P.x, face.z - P.z)) * 0.8) : 0;
    }
  }
  if (m === 'ride') {
    bus = life.buses.reduce((b, c) => (c.g.position.distanceTo(from) < b.g.position.distanceTo(from) ? c : b));
    seat = 0;
    P.cy = bus.g.rotation.y;
    P.free = 0;
  }
  if (m === 'drone') {
    D3.yaw = yaw;
    D3.pitch = 0.32;
    if (was === 'map') {
      D3.p.copy(cam.position);
      const g = farGround(D3.p.x, D3.p.z),
        h = D3.p.y - g;
      if (h > 240) {
        D3.p.set(a.x - Math.sin(yaw) * 260, 0, a.z - Math.cos(yaw) * 260);
        D3.p.y = farGround(D3.p.x, D3.p.z) + 170;
      }
    } else D3.p.set(from.x - Math.sin(yaw) * 30, from.y + 36, from.z - Math.cos(yaw) * 30);
    D3.p.y = Math.max(D3.p.y, roofAt(D3.p.x, D3.p.z, 2) + 6);
  }
  if (m === 'map') {
    V.S.blend = null;
    if (!at && savedCam && Math.hypot(savedCam[0].x - from.x, savedCam[0].z - from.z) < 260) {
      ctl.target.copy(savedCam[0]);
      flyTo(savedCam[0], savedCam[1]);
    } else {
      const t = new THREE.Vector3(from.x, ground(from.x, from.z), from.z);
      ctl.target.copy(t);
      flyTo(
        t,
        lens.map
          ? new THREE.Vector3(t.x, t.y + 420, t.z + 1)
          : new THREE.Vector3(t.x - Math.sin(yaw) * 330, t.y + 430, t.z - Math.cos(yaw) * 330),
        1200,
      );
    }
  }
  pose();
  W.dirty = true;
  dock();
  if (m !== 'map') {
    selW = 0;
    U.uSel.value = -1;
    if (!at || innerWidth <= 640 || !face) $('card').hidden = true;
  }
  if (m !== 'map' || was !== 'map') say();
  if (route) draw(route);
  if (document.activeElement && document.activeElement !== document.body && m !== 'map') document.activeElement.blur();
  if (m !== 'map') menu(false);
}
let tt;
function toast(h, ms = 4200) {
  const t = $('toast');
  t.innerHTML = h;
  t.hidden = !h;
  clearTimeout(tt);
  tt = setTimeout(() => (t.hidden = true), ms);
}
const clock = (h) => {
  const m = Math.round(h * 60) % 1440,
    H = Math.floor(m / 60);
  return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`;
};
// The time is the real one in Mumbai until you move the slider (or a mission needs its own); "Live" goes back to it
const mumbai = () => {
  const n = new Date(Date.now() + 5.5 * 36e5);
  return n.getUTCHours() + n.getUTCMinutes() / 60;
};
let live = false,
  liveT = 0;
function showHour(h) {
  st.hour = D.hour = h;
  $('hour').value = h;
  $('clock').textContent = clock(h);
}
function setHour(h) {
  live = false;
  clearTimeout(liveT);
  $('now').setAttribute('aria-pressed', false);
  showHour(h);
  W.setHour(h);
}
function goLive() {
  setHour(mumbai());
  live = true;
  $('now').setAttribute('aria-pressed', true);
}
// the clock moves every minute, the sun and its shadows every other minute (they cost a frame)
setInterval(() => {
  if (!live) return;
  const h = mumbai();
  showHour(h);
  if (Math.abs(h - W.hour) > 0.03) W.setHour(h);
}, 5000);
function setRain(v) {
  st.rain = W.rainOn = v;
  $('rain').setAttribute('aria-checked', v);
  W.setHour(st.hour);
}
function setSound(v) {
  sound.set(v);
  $('sound').setAttribute('aria-checked', v);
  hints();
}
// ---- labels
const LB = [];
let filt = null;
function makeLabels() {
  for (const i of items) {
    const b = document.createElement('button');
    b.textContent = i.n
      .replace('Nandan Nilekani ', '')
      .replace('Tum-tum stop: ', '')
      .replace(/ \(.*\)$/, '')
      .replace('Bench: ', '')
      .replace(/^(.{27}).{3,}$/, '$1…');
    b.style.setProperty('--c', CAT[i.c][1]);
    b.className = i.lake ? 'lake' : i.pr > 83 ? 'big' : '';
    b.style.display = 'none';
    b.tabIndex = -1;
    b.onclick = () => {
      select(i);
      if (mode === 'map') focus(i);
    };
    $('labels').append(b);
    LB.push({ i, b, w: 0, on: false });
  }
}
const v = new THREE.Vector3();
function hidden(i, d) {
  const c = cam.position,
    n = Math.ceil(d / 3);
  for (let k = 1; k < n; k++) {
    const t = k / n,
      x = c.x + (i.x - c.x) * t,
      z = c.z + (i.z - c.z) * t,
      y = c.y + (i.y - c.y) * t,
      b = buildingAt(x, z);
    if (b && b.it !== i && (b.open ? blockAt(x, y, z) : b.top > y)) return true;
  }
  return false;
} // no labels through walls
function labels() {
  const w = innerWidth,
    h = innerHeight,
    C = [],
    max = mobile ? 13 : mode === 'map' ? 30 : 16,
    moving = low(),
    dr = mode === 'drone',
    cd = dr ? (cam.position.y - farGround(cam.position.x, cam.position.z)) * 2.4 + 90 : cam.position.distanceTo(ctl.target);
  for (const l of LB) {
    const i = l.i;
    l.sc = -1;
    if (filt && i.c !== filt && i !== sel) continue;
    if (!filt && (i.k === 'bench' || i.k === 'bus') && i !== sel && !moving) continue;
    const d = cam.position.distanceTo(v.set(i.x, i.y, i.z));
    if ((moving && d > (i.lake ? 0 : i.pr > 80 ? 420 : 150)) || (dr && d > 1500)) continue;
    if (moving && i.k === 'bench') continue;
    if (!moving && !filt && i !== sel && i.pr < 58 && cd > i.pr * 17 + 40) continue;
    v.project(cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
    if (moving && hidden(i, d)) continue;
    l.x = (v.x * 0.5 + 0.5) * w;
    l.y = (-v.y * 0.5 + 0.5) * h;
    l.sc = (i === sel ? 1e4 : 0) + i.pr * (moving ? 2 : 14) - d * (moving ? 1 : 0.35);
    C.push(l);
  }
  C.sort((a, b) => b.sc - a.sc);
  const box = [];
  let n = 0;
  const show = new Set();
  for (const l of C) {
    if (n >= max) break;
    if (!l.w) {
      l.b.style.display = '';
      l.w = l.b.offsetWidth;
      l.h = l.b.offsetHeight;
    }
    const x = l.x - l.w / 2,
      y = l.y - l.h - 10;
    if (box.some((q) => x < q[0] + q[2] + 5 && x + l.w + 5 > q[0] && y < q[1] + q[3] + 4 && y + l.h + 4 > q[1])) continue;
    box.push([x, y, l.w, l.h]);
    show.add(l);
    n++;
    l.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  for (const l of LB) {
    const o = show.has(l);
    if (o !== l.on || l.b.style.display === (o ? 'none' : '')) {
      l.on = o;
      l.b.style.display = o ? '' : 'none';
    }
  }
}
// ---- search
function hits() {
  const s = $('q').value.trim().toLowerCase(),
    u = $('hits');
  if (!s && !filt) {
    u.hidden = true;
    return;
  }
  const alt = {
      mb: 'main building',
      lhc: 'lecture hall',
      sac: 'activity centre',
      som: 'mehta school',
      vmcc: 'victor menezes',
      oat: 'open air',
      cse: 'cse',
      ee: 'electrical',
      mech: 'mechanical',
      convo: 'convocation',
      lib: 'library',
      insti: '',
      tumtum: 'tum-tum',
    },
    m = s.match(/^h\s*-?(\d+)$/),
    k = m ? 'hostel ' + m[1] : (alt[s] ?? s);
  const r = items
    .filter((i) => (!filt || i.c === filt) && (!k || i.n.toLowerCase().includes(k)))
    .sort(
      (a, b) =>
        b.n.toLowerCase().startsWith(k) - a.n.toLowerCase().startsWith(k) ||
        (m ? (b.n.toLowerCase() === k) - (a.n.toLowerCase() === k) : 0) ||
        (filt === 'hostel' && !s ? a.n.localeCompare(b.n, 'en', { numeric: true }) : b.pr - a.pr),
    )
    .slice(0, 60);
  u.hidden = false;
  u.innerHTML = r.length
    ? r
        .map(
          (i) =>
            `<li><button data-id="${i.id}" style="--c:${CAT[i.c][1]}"><i></i><span>${esc(i.n)}</span><em>${CAT[i.c][2]}</em></button></li>`,
        )
        .join('')
    : '<li style="padding:8px 14px">Nothing by that name. Try a hostel number, like H12.</li>';
}
function pickItem(i) {
  $('q').value = '';
  if (innerWidth <= 640 || !filt) $('hits').hidden = true;
  $('q').blur();
  if (mode !== 'map') setMode('map', i);
  select(i);
  focus(i);
}
// ---- minimap
let mm = null;
function miniBase() {
  const c = document.createElement('canvas'),
    k = 0.5;
  c.width = WX * k;
  c.height = WZ * k;
  const g = c.getContext('2d'),
    p = (r) => {
      g.beginPath();
      for (const q of r) {
        for (let i = 0; i < q.length; i += 2) g[i ? 'lineTo' : 'moveTo']((q[i] - X0) * k, (q[i + 1] - Z0) * k);
        g.closePath();
      }
    };
  g.fillStyle = '#8fa766';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#4d8594';
  for (const w of D.land.water) {
    p(w.r);
    g.fill('evenodd');
  }
  for (const w of D.roads.ways) {
    g.strokeStyle = '#f3eedd';
    g.lineWidth = Math.max(1, w.w * k * 1.1);
    g.beginPath();
    w.n.forEach((n, i) => {
      const q = D.roads.nodes[n];
      g[i ? 'lineTo' : 'moveTo']((q[0] - X0) * k, (q[1] - Z0) * k);
    });
    g.stroke();
  }
  for (const b of D.buildings) {
    g.fillStyle = b.c === 'out' ? '#b9b39f' : (CAT[b.c] || CAT.home)[1];
    p(b.r);
    g.fill('evenodd');
  }
  mm = { c, k };
}
function mini() {
  const g = $('mini').getContext('2d'),
    s = 352,
    z = 0.95,
    p = mode === 'ride' ? bus.g.position : mode === 'drone' ? D3.p : P,
    hy = mode === 'drone' ? D3.yaw : P.cy,
    ay = mode === 'ride' ? bus.g.rotation.y : mode === 'drone' ? D3.yaw : P.yaw;
  g.save();
  g.clearRect(0, 0, s, s);
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2, 0, 7);
  g.clip();
  g.fillStyle = '#8fa766';
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  g.rotate(hy + Math.PI);
  g.scale(z / mm.k, z / mm.k);
  g.translate(-(p.x - X0) * mm.k, -(p.z - Z0) * mm.k);
  g.drawImage(mm.c, 0, 0);
  if (route) {
    g.strokeStyle = '#ff7a1a';
    g.lineWidth = 3.4;
    g.lineJoin = 'round';
    g.beginPath();
    route.P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - X0) * mm.k, (q[1] - Z0) * mm.k));
    g.stroke();
  }
  people?.on && people.mini(g, mm.k, z / mm.k);
  g.restore();
  g.save();
  g.translate(s / 2, s / 2);
  g.rotate(hy - ay);
  g.fillStyle = '#fff';
  g.strokeStyle = '#a8301a';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(12, 13);
  g.lineTo(0, 6);
  g.lineTo(-12, 13);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}
// ---- input
const keys = new Set(),
  stick = { x: 0, y: 0 };
let altK = 0,
  seat = 0,
  rideL = 9;
function inputs() {
  const cv = $('view'),
    ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  const idle = new Map(); // more fingers on the picture, each as in drag
  let dn = null,
    hv = 0;
  const hit = (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects([B.walls, B.roofs, ...PLACES.flatMap((p) => p.meshes)], false)[0];
    if (!h) return null;
    if (h.object.userData.b != null) return D.buildings[h.object.userData.b] || null;
    const a = h.object === B.walls ? h.object.geometry.attributes.aG.getW(h.face.a) : h.object.geometry.attributes.aId.getX(h.face.a);
    return a < 0 ? null : D.buildings[Math.round(a)];
  };
  const s = $('stick'),
    n = s.firstElementChild,
    mv = (e) => {
      const r = s.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / 46,
        y = (e.clientY - r.top - r.height / 2) / 46;
      const l = Math.hypot(x, y);
      if (l > 1) {
        x /= l;
        y /= l;
      }
      stick.x = x;
      stick.y = -y;
      stick.run = l > 1.35;
      n.style.transform = `translate(${x * 36}px,${y * 36}px)`;
    },
    rest = () => {
      stick.x = stick.y = 0;
      stick.run = false;
      stick.id = null;
      n.style.transform = s.style.transform = '';
    };
  stick.rest = rest;
  cv.addEventListener('pointerdown', (e) => {
    fly = null;
    if (document.activeElement !== document.body) document.activeElement.blur();
    if (menuOpen()) {
      menu(false);
      if (e.pointerType !== 'mouse') return;
    }
    if (e.pointerType === 'mouse' && mode !== 'map') {
      if (!locked()) grab();
      else if (e.button === 0 && mode === 'walk') swing();
      return;
    }
    // the stick comes to the thumb: it can start anywhere in the lower left. Not while you aim at cricket: there it is only the stick itself
    const r = s.getBoundingClientRect(),
      left = cricket?.aiming
        ? Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width / 2 + 10
        : e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.45;
    if (mobile && !s.hidden && stick.id == null && left) {
      const w = r.width / 2 + 6,
        x = Math.max(w, e.clientX),
        y = Math.min(innerHeight - w, e.clientY);
      s.style.transform = `translate(${x - r.left - r.width / 2}px,${y - r.top - r.height / 2}px)`;
      stick.id = e.pointerId;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
      mv(e);
      return;
    }
    dn = [e.clientX, e.clientY];
    // a thumb that rests somewhere must not keep the other one from aiming
    if (mode !== 'map' && (!drag || cricket?.aiming)) {
      if (drag) idle.set(drag[2], drag);
      drag = [e.clientX, e.clientY, e.pointerId];
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
    }
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) return mv(e);
    if (idle.has(e.pointerId)) {
      const d = idle.get(e.pointerId);
      if (drag) idle.set(drag[2], drag);
      idle.delete(e.pointerId);
      drag = d;
    }
    if (drag && e.pointerId === drag[2]) {
      turn(e.clientX - drag[0], e.clientY - drag[1], 0.0052 * (cam.fov / 62));
      drag[0] = e.clientX;
      drag[1] = e.clientY;
    } else if (e.pointerType === 'mouse' && mode !== 'map') {
      edgeX = noLock ? (e.clientX < innerWidth * 0.07 ? -1 : e.clientX > innerWidth * 0.93 ? 1 : 0) : 0;
      // some browsers report one wild jump when they take the mouse
      if (!menuOpen() && !talk?.on && $('about').hidden && !timeline.on && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400)
        turn(e.movementX, e.movementY, 0.0027);
      cv.style.cursor = '';
    } else if (mode === 'map' && !e.buttons && e.pointerType === 'mouse' && performance.now() - hv > 70) {
      hv = performance.now();
      const b = hit(e);
      U.uHov.value = b ? b.gid : -1;
      cv.style.cursor = b ? 'pointer' : 'grab';
    }
  });
  cv.addEventListener('pointerleave', () => (edgeX = 0));
  document.addEventListener('pointerlockchange', () => {
    if (locked()) return;
    if (!letGo_ && mode !== 'map' && !talk?.on) menu(true);
    letGo_ = false;
  });
  const up = (e) => {
    if (e.pointerId === stick.id) return rest();
    if (mode === 'map' && dn && e.type === 'pointerup' && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6 && e.button === 0) {
      const b = hit(e);
      if (b) select(b.it || null, b);
      else select(null);
    }
    dn = null;
    idle.delete(e.pointerId);
    if (!drag || e.pointerId === drag[2]) drag = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener(
    'wheel',
    (e) => {
      if (mode === 'drone') V.S.v.y -= Math.max(-14, Math.min(14, e.deltaY * 0.12));
      else if (mode === 'ride') rideL = Math.max(5, Math.min(30, rideL * Math.exp(e.deltaY * 0.001)));
      else if (foot() && lens[mode]) P.dist = Math.max(2.4, Math.min(16, P.dist * Math.exp(e.deltaY * 0.001)));
      fly = null;
    },
    { passive: true },
  );
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range';
  addEventListener('keydown', (e) => {
    if (along?.on && !(typing() && e.key !== 'Escape') && along.key(e)) return void e.preventDefault();
    if (cricket && $('ask').hidden && !(typing() && e.key !== 'Escape') && !menuOpen() && cricket.key(e)) return void e.preventDefault();
    if (e.key === 'Escape') {
      if (report.on) report.close();
      else if (chat?.on) chat.close();
      else if (talk?.on) talk.close();
      else if (!$('about').hidden) $('about').hidden = true;
      else if (timeline.on) timeline.close();
      else if (locked()) (release(), menu(true));
      else if (menuOpen()) menu(false);
      else if (mode === 'map' && sel) select(null);
      else if (performance.now() - shutAt > 300) menu(true);
      return;
    }
    if (typing() || report.on || e.metaKey || e.ctrlKey) return;
    if (e.key === '/') {
      e.preventDefault();
      search();
      return;
    }
    if (talk?.on && foot() && /^Digit[1-9]$/.test(e.code)) {
      talk.key(+e.code[5]);
      return;
    }
    if (e.key.length === 1) {
      if (!e.repeat && spell(e.key)) {
        e.preventDefault();
        return;
      }
    }
    const free = !talk?.on && !e.repeat;
    if (tour?.on && free && (e.code === 'Enter' || e.code === 'KeyX') && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      e.code === 'Enter' ? tour.next() : tour.end();
      return;
    }
    const m = free && { Digit1: 'walk', Digit2: 'cycle', Digit3: 'ride', Digit4: 'drone', Digit5: 'map' }[e.code];
    if (m) {
      if (m !== mode) setMode(m);
      grab();
      return;
    }
    if ((foot() || mode === 'ride') && !e.repeat && e.code === 'KeyE') {
      e.preventDefault();
      act();
      return;
    }
    if (foot() && e.code === 'Space' && P.on?.k !== 'car' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      if (!e.repeat) jump();
      return;
    }
    if (foot() && e.code === 'KeyF') {
      e.preventDefault();
      if (!e.repeat) swing();
      return;
    }
    if (along?.on && mode === 'walk' && e.code === 'KeyQ' && !e.repeat) {
      P.hi = 2.4;
      return;
    }
    if (e.code === 'KeyH' && !mobile && !e.repeat) {
      bar(!barOn);
      return;
    }
    if (e.code === 'KeyY' && !e.repeat && chat?.ready && $('about').hidden) {
      e.preventDefault();
      chat.open();
      return;
    }
    if (e.code === 'KeyB' && !e.repeat) {
      e.preventDefault(); // or the letter lands in the form
      report.open();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat) {
      setSound(!sound.on);
      return;
    }
    if (e.code === 'KeyV' && !e.repeat) {
      if (LENS[mode]) setLens(1 - lens[mode]);
      return;
    }
    if (/^(Arrow|Key[WASDCEQ]|Shift|Space)/.test(e.code)) {
      if (/BUTTON|INPUT/.test(e.target.tagName) && /Space|Arrow/.test(e.code)) return;
      if (e.code === 'KeyC' && !e.repeat && (mode === 'walk' || mode === 'cycle')) setMode(mode === 'walk' ? 'cycle' : 'walk');
      keys.add(e.code);
      if (!/Shift/.test(e.code)) e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    rest();
  });
  // a button that was clicked must not keep the arrow keys and the space bar to itself
  addEventListener('click', (e) => e.detail && e.target.closest?.('button') && document.activeElement?.blur());
  s.onpointerdown = (e) => {
    s.setPointerCapture(e.pointerId);
    mv(e);
  };
  s.onpointermove = (e) => {
    if (s.hasPointerCapture(e.pointerId)) mv(e);
  };
  s.onpointerup = s.onpointercancel = rest;
  $('lens').onclick = (e) => {
    const i = [...$('lens').children].indexOf(e.target);
    if (i >= 0) setLens(i);
  };
  for (const b of $('alt').children) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      altK = +b.dataset.k;
    };
    b.onpointerup = b.onpointercancel = () => (altK = 0);
  }
  $('barmodes').innerHTML = $('modes').innerHTML;
  bar(barOn);
  $('modes').onclick = $('barmodes').onclick = (e) => {
    const m = e.target.closest('button')?.dataset.m;
    if (m && m !== mode) setMode(m);
    menu(false);
    grab();
  };
  $('hour').oninput = (e) => setHour(+e.target.value);
  $('now').onclick = goLive;
  const search = () => {
    if (mode !== 'map') setMode('map');
    menu(false);
    $('q').focus();
  };
  $('barkeys').onclick = (e) => {
    const h = e.target.closest('button')?.dataset.h;
    if (!h) return;
    if (h === 'find') return search();
    if (h === 'sound') return setSound(!sound.on);
    h === 'jump' ? jump() : h === 'view' ? setLens(1 - lens[mode]) : bar(false);
    grab();
  };
  $('barshow').onclick = () => {
    bar(true);
    grab();
  };
  $('menub').onclick = () => menu(true);
  $('menux').onclick = () => {
    menu(false);
    grab();
  };
  $('search').onclick = search;
  $('again').onclick = () => {
    menu(false);
    if (!foot()) setMode('walk');
    toast('', 0);
    tour.start();
    grab();
  };
  $('jump').onpointerdown = (e) => {
    e.preventDefault();
    jump();
  };
  $('rain').onclick = () => setRain(!st.rain);
  $('sound').onclick = () => setSound(!sound.on);
  $('sound').setAttribute('aria-checked', sound.on);
  $('dash').onclick = () => {
    menu(false);
    quest.on?.k === 'dash' ? quest.end() : quest.dash();
    grab();
  };
  $('play').onclick = () => {
    menu(false);
    cricket?.visit();
  };
  $('gau').onclick = () => {
    menu(false);
    quest.on?.k === 'cow' ? quest.end() : quest.cow();
    grab();
  };
  $('cheats').onclick = (e) => {
    const c = e.target.closest('button')?.dataset.c;
    if (c && code(c)) grab();
  };
  $('info').onclick = () => {
    menu(false);
    $('about').hidden = false;
    $('wild').textContent = `Spotted so far: ${
      WILD.filter((w) => w.seen)
        .map((w) => w.n.toLowerCase())
        .join(', ') || 'none'
    }.`;
    $('aboutx').focus();
  };
  $('bug').onclick = $('bug2').onclick = () => {
    menu(false);
    $('about').hidden = true;
    report.open();
  };
  $('past').onclick = () => {
    menu(false);
    timeline.open();
  };
  $('storyx').onclick = timeline.close;
  $('aboutx').onclick = () => ($('about').hidden = true);
  $('act').onclick = act;
  $('fist').onpointerdown = (e) => {
    e.preventDefault();
    swing();
  };
  $('fist').onkeydown = (e) => {
    if (!e.repeat && /Enter|Space/.test(e.code)) {
      e.preventDefault();
      swing();
    }
  };
  $('q').oninput = () => {
    if (code($('q').value)) {
      $('q').value = '';
      $('q').blur();
      $('hits').hidden = true;
    } else hits();
  };
  $('q').onfocus = hits;
  $('q').onkeydown = (e) => {
    if (e.key === 'Enter') {
      const b = $('hits').querySelector('button');
      b && b.click();
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      $('hits').querySelector('button')?.focus();
    }
  };
  $('hits').onclick = (e) => {
    const b = e.target.closest('button');
    b && pickItem(items.find((i) => i.id === b.dataset.id));
  };
  $('cats').innerHTML = Object.entries(CAT)
    .map(([k, c]) => `<button data-c="${k}" aria-pressed="false" style="--c:${c[1]}">${c[0]}</button>`)
    .join('');
  $('cats').onclick = (e) => {
    const c = e.target.dataset.c;
    if (!c) return;
    filt = filt === c ? null : c;
    for (const b of $('cats').children) b.setAttribute('aria-pressed', b.dataset.c === filt);
    if (mode !== 'map') setMode('map');
    hits();
    if (innerWidth <= 640) $('hits').hidden = true;
  };
  $('mini').onclick = () => quest.on?.k !== 'dash' && setMode('map');
  addEventListener('resize', () => {
    size();
    render();
  });
  addEventListener('hashchange', fromHash);
}
function fromHash() {
  const i = items.find((i) => '#' + i.id === location.hash);
  if (i) {
    if (mode !== 'map') setMode('map', i);
    select(i, null, true);
    focus(i);
  }
  return !!i;
}
// ---- things to do: ride, climb, swim. What is in reach shows up as a button, E presses it
const told = new Set(),
  once = (k, h, ms = 5600) => {
    if (told.has(k)) return;
    told.add(k);
    toast(h, ms);
  };
let offer = null,
  offT = 0,
  typed = '',
  typedAt = 0;
function show(o) {
  const b = $('act');
  offer = o;
  b.hidden = !o;
  if (o && b.dataset.t !== o.t) {
    b.dataset.t = o.t;
    b.innerHTML = (mobile ? '' : `<kbd>${o.key || 'E'}</kbd>`) + esc(o.t);
  }
}
function reach(dt) {
  if ((offT -= dt) > 0) return;
  offT = 0.12;
  const tk = talk.offer(),
    pe = talk.on || !along ? null : along.offer(),
    of = talk.on || cricket?.lock ? null : quest.offer() || (pe && !pe.mate ? pe : P.offer(life) || pe) || cricket?.offer();
  show(talk.on ? tk : tk && !(of && /^(Ride the|Get off|Get out|Jump|Mark |Tag along|Follow|Stop following)/.test(of.t)) ? tk : of);
  thumbs();
  if (P.wet && poolAt(P.x, P.z))
    once(
      'pool',
      `<strong>You are in the pool</strong>${mobile ? 'Stick to swim, push it to the edge for front crawl.' : 'W to swim, Shift for front crawl.'} To get out, go to the edge or a ladder and press ${mobile ? 'the blue button' : 'E'}.`,
    );
  else if (P.wet)
    once(
      'swim',
      `<strong>You are in the lake</strong>${mobile ? 'Stick to swim, push it to the edge for front crawl.' : 'W to swim, Shift for front crawl.'} To get out, swim to the bank.`,
    );
  if (P.wet && P.weed > 0.6)
    once('weed', '<strong>Water hyacinth</strong>It floats, so you can push straight through. It closes again behind you.');
  if (P.tree?.sit)
    once(
      'sit',
      `<strong>Nice spot</strong>${mobile ? 'Drag to look around. Stick down to climb down.' : 'Drag to look around. S to climb down, E to jump.'}`,
    );
}
function sync() {
  const m = P.on ? 'cycle' : 'walk';
  if (m !== mode) mode = m;
  pose();
  dock();
  W.dirty = true;
} // keeps the dock in step with what you are on
// off the ground there is one thing to do: get down
const DOWN = {
  map: { t: 'Walk here', key: '1' },
  drone: { t: 'Land here', key: '1' },
  ride: { t: 'Get off the tum-tum' },
};
function act() {
  if (!foot()) {
    setMode('walk');
    grab();
    return;
  }
  if (!offer) return;
  did.acted++;
  const o = offer,
    on = P.on;
  show(null);
  offT = 0.25;
  if (o.quiet || /^(Talk to|Bye,)/.test(o.t)) {
    o.go();
    return;
  }
  if (o.bus) {
    setMode('ride');
    return;
  }
  V.from(P.tree ? 250 : 480);
  o.go();
  if (P.on !== on) {
    sync();
    if (P.on) say();
  } else if (P.tree)
    once(
      'climb',
      `<strong>Up you go</strong>${mobile ? 'Stick up to climb, down to come back.' : 'W to climb, S to come back down, E to let go.'}`,
    );
}
function swing() {
  if (cricket?.click()) return;
  if (talk.on) talk.close();
  if (fight.punch()) return;
  const w = P.on ? 'Get off first' : P.wet ? 'Not in the water' : P.tree ? 'Not up here' : '';
  if (w && !P.ko) toast(`<strong>${w}</strong>You need both feet on the ground to throw a punch.`, 3200);
}
// typed on the keyboard: true if the letter belongs to a cheat code, so that it does nothing else
function spell(k) {
  const n = performance.now();
  typed = (n - typedAt < 1200 ? typed : '') + k.toLowerCase();
  typedAt = n;
  while (typed && !codes.begins(typed)) typed = typed.slice(1);
  if (typed.length < 2) return false;
  const m = typed[0] === 'm'; // the first letter had already switched the sound
  if (codes.run(typed)) {
    stats.hit('cheat/' + typed);
    typed = '';
    if (m) setSound(!sound.on);
  }
  return true;
}
function code(s) {
  if (!codes.run(s)) return false;
  stats.hit('cheat/' + s.trim().toLowerCase());
  menu(false);
  return true;
}
// ---- loop
let last = performance.now(),
  t = 0,
  lodT = 0;
const pv = new THREE.Vector3(),
  fw = new THREE.Vector3(),
  kk = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0);
let held = 0,
  idle = 1;
function aside(dt, go) {
  const o = V.S.off;
  if (!go) {
    idle += dt;
    if (idle > 0.15) held = o;
  } else {
    idle = 0;
    held = held * o <= 0 ? 0 : Math.sign(o) * Math.min(Math.abs(held), Math.abs(o));
  }
  return held;
}
function step(dt) {
  t += dt;
  U.uTime.value = t;
  U.uSelP.value.w += ((mode === 'map' ? selW : 0) - U.uSelP.value.w) * Math.min(1, dt * 5);
  if (!foot() && offer !== DOWN[mode]) show(DOWN[mode]);
  if (talk.on !== step.talk) {
    step.talk = talk.on; // while you talk the mouse is free to pick an answer
    if (talk.on) {
      step.had = locked();
      release();
      stick.rest();
    } else if (step.had) grab();
  }
  if (edgeX && !menuOpen() && !talk.on && mode !== 'map') turn(edgeX * dt * 700, 0, 0.0027);
  tour.tick(dt);
  const run = kk('ShiftLeft', 'ShiftRight') || stick.run,
    lr = kk('ArrowRight') - kk('ArrowLeft'),
    ud = kk('ArrowUp') - kk('ArrowDown');
  let cut = 0,
    ex = 1;
  life.tick(dt, t, cam, mode === 'ride' ? bus : null, foot());
  cricket?.begin(dt);
  people?.tick(dt, t);
  along?.tick(dt);
  codes?.tick(dt);
  fight.fx(dt, cam);
  props.tick(cam.position);
  tickPlaces(cam.position);
  tickCells(cam.position);
  streets.tick(cam, mode === 'map');
  lake.tick(dt, cam, foot() ? P.sw : null);
  if (mode === 'map') {
    if (fly) {
      fly.t = Math.min(1, fly.t + (dt * 1000) / fly.ms);
      const e = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      ctl.target.lerpVectors(fly.a, fly.b, e);
      cam.position.lerpVectors(fly.c, fly.d, e);
      if (fly.t >= 1) fly = null;
    }
    const g = ctl.target,
      d = cam.position.distanceTo(g),
      ix = kk('KeyD') - kk('KeyA') + lr,
      iz = kk('KeyW') - kk('KeyS') + ud,
      tq = lens.map ? 0 : kk('KeyE') - kk('KeyQ');
    if (ix || iz) {
      fly = null;
      const a = lens.map ? Math.PI : Math.atan2(g.x - cam.position.x, g.z - cam.position.z),
        s = d * dt * (run ? 1.5 : 0.75),
        x = (Math.sin(a) * iz - Math.cos(a) * ix) * s,
        z = (Math.cos(a) * iz + Math.sin(a) * ix) * s;
      g.x += x;
      g.z += z;
      cam.position.x += x;
      cam.position.z += z;
    }
    if (tq) {
      fly = null;
      cam.position
        .sub(g)
        .applyAxisAngle(cam.up, tq * dt * 1.1)
        .add(g);
    }
    const cx = Math.max(X0 + 100, Math.min(X1 - 100, g.x)) - g.x,
      cz = Math.max(Z0 + 100, Math.min(Z1 - 100, g.z)) - g.z;
    g.x += cx;
    g.z += cz;
    cam.position.x += cx;
    cam.position.z += cz;
    if (!fly) g.y += (ground(g.x, g.z) + (sel?.h || 0) * 0.3 - g.y) * Math.min(1, dt * 4);
    ctl.update();
    const c = cam.position,
      lo = Math.max(farGround(c.x, c.z) + 12, roofAt(c.x, c.z, 2) + 5);
    if (c.y < lo) {
      c.y = lo;
      cam.lookAt(g);
    }
  } else if (mode === 'drone') {
    D3.yaw -= lr * dt * 1.3;
    V.drone(D3, dt, {
      x: kk('KeyD') - kk('KeyA') + stick.x,
      z: Math.max(-1, Math.min(1, kk('KeyW') - kk('KeyS') + ud + stick.y)),
      y: kk('KeyE', 'Space') - kk('KeyQ') + altK,
      run,
      turn: lr,
    });
  } else if (mode === 'ride') {
    const o = bus.g,
      a = o.rotation.y;
    seat += (performance.now() - P.free < 3500 || drag ? 0 : 1 - seat) * Math.min(1, dt);
    if (!drag && performance.now() - P.free > 3500) {
      P.cy += V.wrap(a + (lens.ride ? 0 : -0.16) - P.cy) * Math.min(1, dt * 1.3);
      if (!lens.ride) P.cp += (0.05 - P.cp) * Math.min(1, dt);
    } else if (bus.lastA != null) P.cy += V.wrap(a - bus.lastA);
    bus.lastA = a;
    o.updateMatrixWorld(true);
    if (lens.ride) {
      pv.set(o.position.x, o.position.y + 2, o.position.z);
      if (V.chase(pv, P.cy, P.cp, rideL, dt, 0.2)) cam.position.set(o.position.x, o.position.y + 3.2, o.position.z);
      else cut = 1;
    } else {
      o.children[0].localToWorld(pv.set(-0.46, 1.93, -0.02));
      V.eyes(pv.x, pv.y, pv.z, P.cy, P.cp, t * 9, bus.wait > 0 ? 0 : 0.35);
    }
  } else if (cricket?.frame(dt, kk('KeyD') - kk('KeyA') + stick.x, Math.max(-1, Math.min(1, kk('KeyW') - kk('KeyS') + ud + stick.y)), lr)) {
    P.focus(U.uWho.value);
    show(null);
    talk.tick(dt);
  } else {
    const eyes = !lens[mode],
      car = P.on?.k === 'car',
      tn = eyes && !car ? kk('KeyA') - kk('KeyD') : 0,
      cyF = eyes && mode === 'cycle' && !car;
    P.hb = !!kk('Space');
    if (eyes && !car) {
      P.cy -= lr * dt * 1.9;
      if (cyF) P.cy += tn * dt * 1.5;
    }
    const ix = cyF ? 0 : kk('KeyD') - kk('KeyA') + (eyes && !car ? 0 : lr) + stick.x,
      iz = kk('KeyW') - kk('KeyS') + ud + stick.y;
    if (cyF && stick.x) P.cy -= stick.x * dt * 1.5;
    const x0 = P.x,
      z0 = P.z;
    const go = cricket?.lead() || along?.lead(dt, Math.hypot(ix, iz) > 0.1);
    if (go) {
      P.step(dt, 0, go.stop ? 0 : 1, go.run, st.rain, go.view ?? P.yaw);
      if (eyes && !go.stop && performance.now() - P.free > 1200) P.cy += V.wrap(P.yaw - P.cy) * Math.min(1, dt * 2.5);
    } else P.step(dt, ix, cyF ? Math.max(iz, -0.25) : iz, run, st.rain, P.cy + (eyes ? 0 : aside(dt, ix || iz)));
    did.walked += Math.min(1, Math.hypot(P.x - x0, P.z - z0));
    if (P.out) {
      P.out = 0;
      V.from(480);
      sync();
    }
    reach(dt);
    talk.tick(dt);
    if (eyes && mode === 'walk' && P.v < 0.3 && !P.tree) P.yaw += V.wrap(P.cy - P.yaw) * Math.min(1, dt * 6);
    let inside = eyes;
    if (!eyes) {
      P.focus(pv);
      inside = V.chase(pv, P.cy + P.kick.y * 0.4, P.cp + P.kick.p * 0.5, P.dist, dt);
    }
    if (inside) {
      P.eye(pv);
      const K = P.kick,
        dn = P.ko ? (calm ? 0.25 : 0.95) * P.ko.low : 0;
      V.eyes(
        pv.x,
        pv.y,
        pv.z,
        P.cy + (eyes ? 0 : V.S.off) + K.y,
        (eyes ? P.cp : Math.min(P.cp, 0.25)) * (1 - (P.ko?.low || 0)) + K.p - dn,
        P.ph,
        P.amp || 0,
        (P.on?.m && !calm ? (P.lean || 0) * -0.35 * Math.min(1, P.v / 6) : 0) + K.r,
      );
    } else {
      cut = 1;
      P.focus(U.uWho.value);
      U.uWho.value.y -= 0.35;
    }
    P.hide((inside && !V.gliding) || cam.position.distanceTo(P.eye(fw)) < 1.3);
    quest.tick(dt);
    for (const w of WILD)
      if (!w.seen && w.g.some((g) => Math.hypot(P.x - g.position.x, P.z - g.position.z) < (w.lake ? 30 : 15))) {
        w.seen = 1;
        toast(`<strong>Spotted: ${w.n}</strong>${w.t} (${WILD.filter((q) => q.seen).length} of ${WILD.length})`, 6500);
      }
  }
  cricket?.tick(dt, t);
  if (mode !== 'map') V.settle(dt, FOV());
  U.uCut.value += ((cut && !V.gliding ? 1 : 0) - U.uCut.value) * Math.min(1, dt * 6);
  if (mode === 'ride') {
    fw.copy(cam.position).sub(pv).normalize();
    U.uWho.value.copy(pv).addScaledVector(fw, Math.min(4.6, cam.position.distanceTo(pv) * 0.6));
  }
  U.uEye.value.copy(cam.position);
  U.uFog.value.x = W.fog * (mode === 'map' ? 0.5 : 1);
  U.uNear.value = mode === 'drone' ? 9 : lens[mode] && mode !== 'map' ? (P.tree && foot() ? 4.8 : 3.2) : 2;
  {
    const Q = foot() && P.tree,
      s = Q && Q.sit ? 1 : 0,
      p = U.uPeek.value;
    if (s) p.set(Math.sin(Q.yaw) * 0.985, -0.17, Math.cos(Q.yaw) * 0.985, Math.min(17 + (lens[mode] ? P.dist : 0), p.w + dt * 14));
    else p.w = Math.max(0, p.w - dt * 30);
  }
  if (mode !== 'map') {
    const c = cam.position,
      h = c.y - farGround(c.x, c.z);
    ex += shadeAt(c.x, c.z) * 1.6 * Math.max(0, 1 - h / 18) * (1 - U.uNight.value);
    if (inPlace(c.x, c.z) && mode !== 'drone') {
      sky_ = sky_ || daylight();
      const v = Math.max(0, 1 - sky_(c.x, c.y, c.z) * 1.5);
      ex = Math.min(2.2, ex * (1 + 0.55 * v * (1 - U.uNight.value)));
    }
  }
  step.ex = ex;
  W.tick(dt, cam);
  sound.tick(dt);
  routeMat.map.offset.y = (-t * 0.9) % 1;
}
function render(first) {
  lodT++;
  cam.updateMatrixWorld();
  const tr = T.lod(cam, q),
    m = mode === 'map',
    c = m ? ctl.target : cam.position,
    d = m ? cam.position.distanceTo(ctl.target) : 0,
    h = m ? 0 : cam.position.y - farGround(c.x, c.z);
  cam.getWorldDirection(fw);
  const r = m ? Math.max(130, Math.min(1700, d * 0.85)) : Math.max(95, Math.min(700, 95 + h * 1.9));
  pv.copy(c);
  if (!m) pv.addScaledVector(fw, r * 0.38);
  R.info.reset();
  W.bakeSky(R, first);
  W.reflect(R, cam, q > 0);
  if (low() && !first && lodT % (q > 1 ? 2 : 4) === 0) W.dirty = true;
  if (W.shadow(pv, r) || first) R.shadowMap.needsUpdate = true;
  post.render(scene, cam, q, first ? 9 : 0.016, step.ex || 1);
  if (lodT % 2 === 0 || low()) {
    labels();
    doubt.draw(cam, mode !== 'map' && mode !== 'drone');
  }
  if (along?.on) {
    along.names(0.016);
    along.map(m);
  }
  if (!m && lodT % 2 && (!mobile || route)) mini();
}
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000;
  last = now;
  if (raw > 1) return;
  const dt = Math.min(0.05, raw);
  step(dt);
  pace(raw); // before the picture: another size empties the canvas, and that would flash
  render();
}
// Every 45 frames: too slow, one level down; smooth for a while, one level up again
const PACE = { sum: 0, n: 0, slow: 0, fast: 0, from: null, idle: 0, stuck: false, wait: 2, bad: LEVELS.length, cool: 20 };
function pace(raw) {
  const p = PACE;
  if (document.hidden) return void (p.sum = p.n = 0);
  p.sum += Math.min(raw, 0.25);
  if (++p.n < 45) return;
  const f = p.n / p.sum;
  p.sum = p.n = 0;
  if (p.wait > 0) return void p.wait--; // the first moments, and those after a change, say nothing
  if (p.from) {
    // did the last step down help? Some phones hold every page at 30 pictures a second to save power: then give the sharpness back
    if (f < p.from.f * 1.07) p.idle++;
    else p.idle = 0;
    const back = p.idle >= 2 && f > 25 ? p.from.top : null;
    p.from = null;
    if (back !== null) {
      p.stuck = true;
      p.wait = 1;
      return setLevel(back);
    }
  }
  if (f < (p.stuck ? 25 : 46)) {
    p.fast = 0;
    if (++p.slow > 1 && level < LEVELS.length - 1) {
      p.slow = 0;
      p.from = { f, top: p.idle ? p.top : level };
      p.top = p.from.top;
      p.bad = level;
      p.stuck = false;
      p.wait = 1;
      setLevel(Math.min(LEVELS.length - 1, level + (f < 28 ? 2 : 1))); // far too slow: two at once
    }
  } else {
    p.slow = 0;
    // a level that was too slow before gets another chance only after a long smooth stretch, longer every time
    if (f > 56 && level > 0 && ++p.fast > (level - 1 === p.bad ? p.cool : 6)) {
      if (level - 1 === p.bad) p.cool *= 2;
      p.fast = 0;
      p.wait = 1;
      setLevel(level - 1);
    }
  }
}
// you begin on your own feet, where something is going on, and can walk off at once
const START = { x: 181.4, z: 107.2, yaw: -1.12 }; // the lawn before Convocation Hall, on graduation day
function begin() {
  const y = floorAt(START.x, START.z);
  ctl.target.set(START.x, y, START.z);
  cam.position.set(START.x - Math.sin(START.yaw) * 5, y + 2.6, START.z - Math.cos(START.yaw) * 5);
  back = { ...START, y };
  if (people.at)
    // with others about, not everybody on the very same spot
    for (let i = 0; i < 40; i++) {
      const x = START.x + (Math.random() - 0.5) * 9,
        z = START.z + (Math.random() - 0.5) * 9;
      if (P.room(x, z, 1.2) < 11 || P.near(x, z, 0.9)) continue;
      Object.assign(back, { x, z, y: floorAt(x, z) });
      break;
    }
  setMode('walk');
  V.S.blend = null; // no flight in: the first picture is already the right one
  savedCam = [ctl.target.clone(), new THREE.Vector3(START.x + 150, y + 430, START.z + 290)]; // how high the map opens the first time
  if (!toured()) {
    toast('', 0);
    tour.start();
  }
}
async function start(prev) {
  try {
    boot3d();
    // a breath between two jobs, so that the loading screen keeps moving
    let busy = performance.now();
    const nap = async (p, m) => {
      boot.to(p, m);
      if (!m && performance.now() - busy < 40) return;
      if (!document.hidden) await new Promise((r) => (requestAnimationFrame(() => setTimeout(r)), setTimeout(r, 120)));
      busy = performance.now();
    };
    await load((f) => boot.to(f * 0.5));
    await nap(0.51, 'Shaping the ground');
    prepare();
    await nap(0.53);
    index();
    W = makeWorld(scene);
    await nap(0.57, 'Putting up the buildings');
    B = makeBuildings(scene);
    await nap(0.61);
    await raise(scene, (k) => nap(0.61 + k * 0.19));
    await nap(0.8, 'Laying out the streets');
    streets = makeStreets(scene);
    await nap(0.82);
    props = makeProps(scene);
    await nap(0.84, 'Planting the trees');
    T = makeTrees(scene, R);
    grass = makeGrass(scene);
    await nap(0.87, 'Bringing people in');
    graph = makeGraph();
    for (const p of W.posts) circle(...p);
    lake = makeLake(scene);
    P = makePlayer(scene, { trees: T, parked: props.parked, lake });
    await nap(0.88);
    life = makeLife(scene, graph, find, P);
    crew = life.crew = makeCrew(scene, P);
    await nap(0.91);
    boards = makeProfs(scene, items);
    life.folk = makeFolk(scene, P, items, graph);
    life.folk.onSalute = () =>
      once('guard', '<strong>Watchman</strong>“Beta, ID card?” Never mind, he waved you through. Do not start a fight in front of him.');
    {
      let at = -9;
      const CRY = {
        leopard: [
          'Leopard! Bhaago! | Leopard! Run!',
          'Arre baap re, tendua! | Good lord, a leopard!',
          'Andar chalo, jaldi! | Get inside, quick!',
        ],
        croc: ['Magarmachh! | Crocodile!', 'Paani se door! | Away from the water!', 'Peeche hato! | Get back!'],
      };
      life.folk.onScare = (a, k) => {
        if (t - at < 1.6 || a.g.position.distanceTo(cam.position) > 26) return;
        at = t;
        const [s, g] = CRY[k][(Math.random() * 3) | 0].split(' | ');
        talk.pop(a, { t: s, g }, 2.4);
      };
    }
    await nap(0.94);
    fight = P.fight = life.fight = makeFight(scene, P, life, props.parked);
    fight.onHit = (o, big) => {
      sound.hit(big);
      if (o.online) return;
      talk.hurt(o);
      once(
        'hit',
        `<strong>Dhishoom!</strong>${mobile ? 'Keep tapping' : 'Keep pressing F'} for a combo: three good ones floor anybody. Some people run, some hit back.`,
        6200,
      );
    };
    fight.onDown = () => {
      sound.hit(true);
      once('down', '<strong>You have been floored</strong>Give it a moment, you will get up again.');
    };
    V = makeViews(cam);
    talk = makeTalk({ P, cam, life, items, graph, draw, clearRoute, say: (h) => toast(h), now: () => st, box: $('talk'), boards });
    quest = makeMissions({
      scene,
      P,
      life,
      graph,
      find,
      items,
      draw,
      clearRoute,
      routeMat,
      toast,
      talk: () => talk,
      setMode: (...a) => (tour?.end(), select(null), setMode(...a)),
      won: (k) => stats.hit(`mission/${k}-done`, true),
      setHour,
      goLive: () => {
        clearTimeout(liveT);
        liveT = setTimeout(goLive, 15000);
      },
      hud: $('hud'),
      changed: () => {
        $('dash').textContent = quest.on?.k === 'dash' ? 'Give up the dash' : '8:30 dash';
        $('gau').textContent = quest.on?.k === 'cow' ? 'Leave the cow be' : 'Proxy for Gau Mata';
      },
      dist,
      esc,
    });
    await nap(0.96);
    sound = makeSound({ P, cam, now: () => st, mode: () => mode });
    chat = makeChat({
      opened: () => {
        menu(false);
        talk?.on && talk.close();
        keys.clear();
        release();
      },
      sent: () => stats.hit('chat/sent'),
      say: (m) => people.send({ t: 'say', m }),
      rename: (name, dept) => people.send({ t: 'me', name, dept }),
    });
    people = makePeople({
      scene,
      P,
      life,
      parked: props.parked,
      cam,
      foot,
      mode: () => mode,
      busAt: () => bus.g.position,
      heard: (m) => (cricket?.heard(m), along.heard(m)),
      extra: () => cricket,
    });
    along = makeAlong({
      people,
      P,
      cam,
      chat: () => chat,
      toast,
      setMode: (...a) => (select(null), setMode(...a)),
      mode: () => mode,
      foot,
      crewUp: () => {
        keys.clear();
        release();
      },
    });
    cricket = makeCricket({
      scene,
      people,
      P,
      V,
      cam,
      life,
      along,
      sound: () => sound,
      toast,
      setMode: (...a) => (select(null), setMode(...a)),
      foot,
      grab,
      release,
      clearKeys: () => keys.clear(),
    });
    cricket?.count((k) => stats.hit('cricket/' + k));
    report = makeReport({
      view: () => (render(), [$('view'), $('view').width, $('view').height]),
      facts: () => {
        const p = foot() ? P : mode === 'map' ? ctl.target : cam.position;
        let n = null,
          d = 1e9;
        for (const i of items) {
          const k = Math.hypot(i.x - p.x, i.z - p.z);
          if (k < d) [n, d] = [i, k];
        }
        return [
          `Near: ${n?.n} (${Math.round(d)} m), x ${p.x.toFixed(1)}, z ${p.z.toFixed(1)}`,
          `Doing: ${mode}${P.on ? ' on ' + P.on.k : ''}, ${$('clock').textContent.trim()}${st.rain ? ', rain' : ''}, detail level ${level}`,
        ];
      },
      opened: () => {
        keys.clear();
        release();
      },
      toast,
    });
    codes = makeCodes({
      P,
      life,
      crew,
      toast,
      foot,
      sound: () => sound,
      walk() {
        lens.walk = 1;
        select(null);
        setMode('walk');
      },
    });
    $('cheats').innerHTML = codes.list
      .map(([c, t]) => `<button data-c="${c}" aria-pressed="false">${c}<small>${t}</small></button>`)
      .join('');
    makeLabels();
    doubt.setup((q) => {
      $('about').hidden = true;
      const n = graph.N[graph.near(q.x, q.z)];
      setMode('walk', { x: n[0], z: n[1] }, { x: q.x, z: q.z });
    });
    miniBase();
    document.body.classList.toggle('touch', mobile);
    tour = makeTour({ box: $('tour'), touch: mobile, did });
    inputs();
    dock();
    setLevel(level);
    stats.hit('loaded', true);
    stats.watch(() => {
      const b = foot() && buildingAt(P.x, P.z);
      return {
        mode: mode === 'ride' ? 'tum-tum' : mode,
        at: b ? items.find((i) => i.gid === b.gid)?.n : sel?.n,
        doing: [
          foot() && P.on && P.on.k !== 'cycle' && 'ride/' + P.on.k,
          foot() && P.wet && 'swim',
          foot() && P.tree && 'climb',
          talk?.on && 'talk',
          fight?.busy && 'punch',
          quest?.on && 'mission/' + quest.on.k,
          cricket?.lock && 'cricket',
          chat.on && 'open/chat',
          report.on && 'open/report',
          timeline.on && 'open/timeline',
          !$('about').hidden && 'open/about',
          level === LEVELS.length - 1 && 'slow-device',
        ],
      };
    });
    st.rain = !!prev?.rain;
    W.rainOn = st.rain;
    $('rain').setAttribute('aria-checked', st.rain);
    prev?.hour == null ? goLive() : setHour(prev.hour);
    (prev?.seen || []).forEach((k) => {
      const w = WILD.find((w) => w.k === k);
      if (w) w.seen = 1;
    });
    if (prev?.cam) {
      cam.position.fromArray(prev.cam);
      ctl.target.fromArray(prev.tgt);
    } else if (!fromHash()) {
      begin();
    }
    step(0.001);
    // the graphics card prepares its programs in the background; doing it here also means no jerk when something new comes into view
    await nap(0.97, 'Almost there');
    R.setRenderTarget(post.hdr);
    await Promise.race([R.compileAsync(scene, cam).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
    R.setRenderTarget(null);
    await nap(0.99);
    render(true);
    requestAnimationFrame((n) => {
      last = n;
      loop(n);
      requestAnimationFrame(() => boot.done()); // the picture is really there
      along.start?.();
    });
    // a phone may take the graphics memory away while you are in another app
    $('view').addEventListener('webglcontextlost', (e) => e.preventDefault());
    $('view').addEventListener('webglcontextrestored', () => location.reload());
    window.claude?.hot?.snapshot?.(() => ({
      hour: live ? null : st.hour,
      rain: st.rain,
      cam: (mode === 'map' ? cam.position : savedCam?.[1] || cam.position).toArray(),
      tgt: (mode === 'map' ? ctl.target : savedCam?.[0] || ctl.target).toArray(),
      seen: WILD.filter((w) => w.seen).map((w) => w.k),
    }));
    if (/^try\d$/.test(window.name)) window.name = ''; // the page is up: forget the retries (see index.html)
    window.campus = {
      THREE,
      scene,
      cam,
      ctl,
      D,
      U,
      W,
      B,
      T,
      V,
      D3,
      lens,
      post,
      life,
      graph,
      props,
      lake,
      crew,
      fight,
      talk,
      act,
      jump,
      menu,
      did,
      stick,
      get tour() {
        return tour;
      },
      code,
      get codes() {
        return codes;
      },
      items,
      get offer() {
        return offer;
      },
      find,
      select,
      focus,
      setMode,
      setLens,
      setHour,
      goLive,
      get live() {
        return live;
      },
      setRain,
      step,
      render,
      quest,
      R,
      roofAt,
      keys,
      get level() {
        return level;
      },
      setLevel,
      pace,
      get sound() {
        return sound;
      },
      setSound,
      get chat() {
        return chat;
      },
      get report() {
        return report;
      },
      get people() {
        return people;
      },
      get along() {
        return along;
      },
      get cricket() {
        return cricket;
      },
      set q(v) {
        q = v;
      },
      get P() {
        return P;
      },
      get mode() {
        return mode;
      },
      get route() {
        return route;
      },
      get q() {
        return q;
      },
    };
  } catch (e) {
    console.error(e);
    boot.fail(
      /WebGL/i.test(e.message)
        ? 'This map needs WebGL, which this browser has switched off.'
        : 'The map did not load. Try again. (' + e.message + ')',
    );
  }
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
