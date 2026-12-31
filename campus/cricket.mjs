// Cricket on the four grounds: who plays with whom, whose turn it is, and what every ball leads to. world.mjs passes on what people send.
// The ball itself is worked out in js/ball.mjs, here and on every page alike. A page says what its player did and when, on the clock of
// the ball (0: it leaves the bowler's hand); this file checks that it can be true and decides. It trusts the moment a page gives for a
// shot, because only that page knows what its player saw: somebody who cheats bats too well, but cannot be where they never ran.
import { clean, named, stars } from '../api/_chat.mjs';
import {
  GROUNDS,
  STYLES,
  SHOTS,
  POWERS,
  NPC,
  S,
  C,
  RUNUP,
  LAG,
  RUN,
  HOLD,
  at,
  when,
  meet,
  delivery,
  shot,
  rope,
  men,
  chase,
  spot,
  keeperAt,
  flight,
  toLocal,
} from '../js/ball.mjs';

export const BREAK = 60e3, // between two matches
  OVERS = [1, 2, 3, 5, 8, 10],
  AWAY = 60e3, // that long your place waits when the line drops
  STINT = 6; // balls you bat before the next one in line has a go
const GAMES = 8, // on one ground
  GRACE = 0.45, // seconds the shot of a slow line may come late
  PICK = 25e3,
  MIN = { normal: 1800, special: 4000 }, // ms before a ball in which everybody finds their place, and powers are switched on
  SLOW = 15e3, // then the ball is bowled for you
  DEAL = 7,
  CHOOSE = 3,
  CHARGE = 5, // points of right guesses that give a team one of its powers back
  IDLE = 300e3; // that long somebody may wait alone for the others when the ground is full
const num = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null),
  r3 = (v) => Math.round(v * 1000) / 1000;

export class Cricket {
  constructor(world) {
    this.w = world;
    this.games = new Map();
    this.keys = new Map(); // key of a person: the game they are in
    this.at = GROUNDS.map(() => new Set()); // who stands near which ground
    this.front = GROUNDS.map(() => null); // the game that passers-by see
    this.stale = new Set(); // grounds whose list has changed
    this.id = 1;
  }
  get now() {
    return this.w.now();
  }
  rnd(n) {
    return (this.w.random() * n) | 0;
  }
  // ---- who sees whom. Games on one ground are copies of it: you see the one you play in or look at
  sees(p, o) {
    const g = o.cr;
    return !g || !this.busy(o) || g === (p.cr || this.games.get(p.look_) || this.front[g.ground]);
  }
  busy(p) {
    const g = p.cr;
    return !!g && g.st !== 'lobby' && g.st !== 'break' && !g.m.get(p.n)?.wait;
  }
  to(p, m) {
    this.w.to(p, { t: 'cr', ...m });
  }
  *folk(g) {
    for (const m of g.m.values()) if (m.p) yield m.p;
    yield* g.eyes;
  }
  tell(g, m) {
    if (g.ph === 'ball' && m.k !== 'bowl') g.b?.log.push(m);
    const s = JSON.stringify({ t: 'cr', ...m });
    for (const p of this.folk(g)) p.send(s);
  }
  no(p, why) {
    this.to(p, { k: 'no', why });
  }
  // ---- coming and going
  hear(p, m, now) {
    if (typeof m.do !== 'string' || !Object.hasOwn(DO, m.do)) return;
    const g = p.cr;
    try {
      DO[m.do].call(this, p, m, now, g, g?.m.get(p.n));
    } catch (e) {
      if (!g) throw e;
      this.broke(g, e);
    }
  }
  // something went wrong in one game: that one ends, whatever state it is in, and nobody else notices
  broke(g, e) {
    console.error('cricket game', g.id, e?.stack || e);
    this.games.delete(g.id);
    this.stale.add(g.ground);
    for (const m of g.m.values()) {
      if (this.keys.get(m.key) === g) this.keys.delete(m.key);
      if (m.p?.cr !== g) continue;
      m.p.cr = null;
      this.to(m.p, { k: 'out', why: 'broke' });
    }
    for (const p of g.eyes) {
      p.look_ = 0;
      this.to(p, { k: 'out', why: 'closed' });
    }
  }
  drop(p) {
    this.at.forEach((s) => s.delete(p));
    this.games.get(p.look_)?.eyes.delete(p);
    p.look_ = 0;
    const g = p.cr,
      m = g?.m.get(p.n);
    p.cr = null;
    if (!m) return;
    m.p = null;
    m.off = this.now + AWAY;
    this.news(g);
  }
  back(p) {
    const g = this.keys.get(p.key),
      m = g && [...g.m.values()].find((m) => m.key === p.key);
    if (!m) return;
    m.p = p;
    m.off = 0;
    m.name = p.name;
    p.cr = g;
    p.n = m.n;
    this.stale.add(g.ground);
    this.flush(g); // first the game, or the page does not know what the ball is about
    this.catchUp(g, p);
  }
  renamed(p) {
    const m = p.cr?.m.get(p.n);
    if (m) ((m.name = p.name), this.news(p.cr));
  }
  enter(g, p, team) {
    const n = g.nn++;
    this.games.get(p.look_)?.eyes.delete(p);
    p.look_ = 0;
    g.m.set(n, {
      n,
      key: p.key,
      p,
      off: 0,
      name: p.name,
      team,
      wait: this.on(g), // until the ball that is being played is over
      style: 'medium',
      round: 0, // over the wicket
      ...blank(),
      pts: 0,
    });
    if (!g.T[team].cap) g.T[team].cap = n;
    this.keys.set(p.key, g);
    p.cr = g;
    p.n = n;
    if (g.ph === 'ready') this.comeIn(g);
    this.news(g);
  }
  // somebody is out of the game for good
  gone(g, m, why) {
    if (!g.m.delete(m.n)) return;
    this.keys.delete(m.key);
    if (m.p) {
      m.p.cr = null;
      this.to(m.p, { k: 'out', why });
    }
    this.relieve(g, m.n);
    const T = g.T[m.team];
    if (T.cap === m.n) {
      const L = this.team(g, m.team);
      T.cap = (L.find((o) => o.p) || L[0])?.n || 0;
    }
    if (!g.m.size) return this.close(g);
    if (!T.cap) {
      T.picked = 1;
      g.lead = 1 - m.team;
      if (!this.on(g)) T.name = '';
    }
    this.news(g);
  }
  // the computer does the job of somebody who has left, from this moment on. In the outfield it is there for the next ball
  relieve(g, n) {
    if (g.st !== 'play' || !g.r) return;
    for (const k of ['s', 'o', 'b', 'w'])
      if (g.r[k] === n) {
        g.r[k] = 0;
        if (k === 'b' && g.ph === 'ready') g.dl = Math.min(g.dl, this.now + MIN[g.mode]);
      }
    const h = g.ph === 'ball' && g.b.held;
    if (h && h.n === n) h.free = Math.min(h.free, (this.now - g.b.t0) / 1000 - LAG + 0.5);
  }
  close(g) {
    this.tell(g, { k: 'out', why: 'closed' });
    for (const p of g.eyes) p.look_ = 0;
    this.games.delete(g.id);
    this.stale.add(g.ground);
  }
  on(g) {
    return g.st === 'pick' || g.st === 'play' || g.st === 'mid';
  }
  team(g, t) {
    return [...g.m.values()].filter((m) => m.team === t);
  }
  // those of a team who can do something right now
  live(g, t) {
    return this.team(g, t).filter((m) => m.p && !m.wait);
  }
  // ---- what the pages are told
  card(g) {
    return {
      id: g.id,
      T: g.T.map((T, i) => [T.name, this.team(g, i).length]),
      st: g.st,
      pin: g.pin ? 1 : 0,
      overs: g.overs,
      mode: g.mode,
      ...(g.I && this.on(g) && { S: g.I.map((I) => [I.bat, I.r, I.w, I.b]) }),
      ...(g.till && { till: Math.max(0, g.till - this.now) }),
    };
  }
  list(ground) {
    return {
      k: 'list',
      g: ground,
      cap: GROUNDS[ground].cap,
      L: [...this.games.values()].filter((g) => g.ground === ground).map((g) => this.card(g)),
    };
  }
  // team: whose eyes it is for. Nobody sees what the other captain picks before both have picked
  view(g, team = -1) {
    return {
      k: 'game',
      id: g.id,
      g: g.ground,
      st: g.st,
      lead: g.lead,
      overs: g.overs,
      mode: g.mode,
      nr: g.nr,
      ...(g.till && { till: Math.max(0, g.till - this.now) }),
      now: this.now,
      T: g.T.map((T, t) => ({
        name: T.name,
        cap: T.cap,
        ...(g.mode === 'special' && {
          pw: g.st === 'pick' && t !== team ? { bat: [], bowl: [] } : T.pw,
          picked: T.picked,
          charge: T.charge,
        }),
      })),
      M: [...g.m.values()].map((m) => [
        m.n,
        m.p?.id || 0,
        m.name,
        m.team,
        m.wait ? 1 : 0,
        m.style,
        m.r,
        m.bf,
        m.wk,
        m.co,
        m.bb,
        m.ct,
        m.pts,
        m.round,
      ]),
      ...(g.I && { inn: g.inn, I: g.I.map((I) => ({ bat: I.bat, r: I.r, w: I.w, b: I.b, x: I.x, max: I.max, over: I.over })) }),
      ...(g.st === 'pick' && { deal: g.deal }),
      ...(g.st === 'play' && g.r && { ph: g.ph, r: g.r, on: g.on, dl: Math.max(0, g.dl - this.now), life: g.life }),
      ...(g.res && { res: g.res }),
    };
  }
  news(g) {
    if (!this.games.has(g.id)) return;
    g.dirty = true;
    this.stale.add(g.ground);
  }
  flush(g) {
    g.dirty = false;
    const v = [0, 1].map((t) => this.view(g, t));
    for (const m of g.m.values()) if (m.p) this.to(m.p, { ...v[m.team], me: m.n, ...(g.pin && { pin: g.pin }) });
    if (!g.eyes.size) return;
    const out = JSON.stringify({ t: 'cr', ...this.view(g) });
    for (const p of g.eyes) p.send(out);
  }
  ballNews(g) {
    return { k: 'bowl', d: g.b.d, on: g.b.on, now: this.now, in: (g.b.t0 - this.now) / 1000, seed: g.b.seed };
  }
  // for somebody who comes in the middle of a ball: the ball, and all that has happened to it
  catchUp(g, p) {
    if (g.ph === 'ball') for (const m of [this.ballNews(g), ...g.b.log]) this.to(p, m);
  }
  // ---- once in a round
  round(g, now) {
    for (const m of [...g.m.values()]) if (!m.p && m.off < now) this.gone(g, m, 'away');
    if (!this.games.has(g.id)) return;
    if (g.st === 'pick' && (now > g.till || g.T.every((T) => T.picked))) this.innings(g, 0);
    else if (g.st === 'mid' && now > g.till) this.innings(g, 1);
    // against the computer the next match starts when somebody asks for it
    else if (g.st === 'break' && now > g.till) (g.T.every((T) => T.cap) && this.start(g)) || this.lobby(g);
    else if (g.st === 'play') {
      if (g.ph === 'ready') this.waiting(g, now);
      else if (g.ph === 'ball') this.play(g, (now - g.b.t0) / 1000 - LAG);
      else if (now > g.till) this.next(g);
    }
    if (g.dirty) this.flush(g);
  }
  tick() {
    const now = this.now;
    for (const g of [...this.games.values()])
      try {
        this.round(g, now);
      } catch (e) {
        this.broke(g, e);
      }
    this.front = GROUNDS.map((G) => [...this.games.values()].find((g) => g.ground === G.id && this.on(g)) || null);
    if (this.w.beat % 5 === 0)
      for (const i of this.stale) {
        this.stale.delete(i);
        const s = JSON.stringify({ t: 'cr', ...this.list(i) });
        for (const p of this.at[i]) if (!p.cr) p.send(s);
      }
  }
  // ---- a match
  lobby(g) {
    g.st = 'lobby';
    g.ph = '';
    g.b = g.r = null;
    g.till = 0;
    this.fresh(g);
    this.news(g);
  }
  fresh(g) {
    for (const m of g.m.values()) m.wait = false;
    for (const T of g.T) if (!T.cap) T.name = '';
  }
  start(g) {
    this.fresh(g);
    if (![0, 1].some((t) => this.live(g, t).length)) return false;
    for (const T of g.T) if (!T.cap) T.name = 'Computer XI'; // one person is enough
    for (const m of g.m.values()) Object.assign(m, blank());
    g.first = g.nr++ ? 1 - g.first : this.rnd(2); // heads or tails, and the other way round next time
    g.I = [];
    g.res = null;
    g.b = g.r = null;
    g.life = [0, 0];
    if (g.mode === 'special') {
      const some = (k) => {
        const L = Object.keys(POWERS[k]);
        while (L.length > DEAL) L.splice(this.rnd(L.length), 1);
        return L;
      };
      g.deal = { bat: some('bat'), bowl: some('bowl') };
      for (const T of g.T) Object.assign(T, { pw: { bat: [], bowl: [] }, picked: T.cap ? 0 : 1, charge: 0 });
      g.st = 'pick';
      g.till = this.now + PICK;
    } else this.innings(g, 0);
    this.news(g);
    return true;
  }
  innings(g, inn) {
    this.admit(g);
    if (!inn && g.mode === 'special')
      for (const T of g.T)
        for (const k of ['bat', 'bowl']) {
          const rest = g.deal[k].filter((x) => !T.pw[k].some(([y]) => y === x));
          while (T.pw[k].length < CHOOSE) T.pw[k].push([rest.splice(this.rnd(rest.length), 1)[0], 1]);
        }
    const bat = inn ? 1 - g.I[0].bat : g.first,
      L = this.live(g, bat).map((m) => m.n);
    g.inn = inn;
    // a small team is not all out after one mistake, and both may make as many
    g.I[inn] = {
      bat,
      r: 0,
      w: 0,
      b: 0,
      x: 0,
      max: inn ? g.I[0].max : Math.max(3, Math.min(10, Math.max(...[0, 1].map((t) => this.team(g, t).filter((m) => !m.wait).length)) - 1)),
      over: [],
    };
    g.q = L.slice(2); // who bats next; those who are out go to the end
    g.bat = [L[0] || 0, L[1] || 0];
    g.stint = {};
    g.bowler = 0;
    g.st = 'play';
    this.ready(g, true);
  }
  // whoever came in the middle of a match plays from now on
  admit(g) {
    for (const m of g.m.values()) m.wait = false;
  }
  // somebody comes while the bowler still thinks about the ball: they take over from the computer at once
  comeIn(g) {
    const { s, b } = g.r;
    this.admit(g);
    this.roles(g);
    if (g.r.s === s && g.r.b === b) return;
    // somebody new bats or bowls: time to look around, but coming and going does not hold up the match for ever
    g.since = this.now;
    g.dl = Math.min(g.open + 2 * SLOW, this.now + (g.r.b ? SLOW : MIN[g.mode] + 1200));
  }
  // the next ball
  ready(g, over) {
    this.admit(g);
    this.roles(g, true, over);
    g.ph = 'ready';
    g.since = g.open = this.now;
    g.dl = this.now + (g.bowler ? SLOW : MIN[g.mode] + 1200);
    g.on = { bat: null, bowl: null };
    g.guess = new Map();
    g.b = null;
    const left = g.overs * 6 - g.I[g.inn].b;
    if (g.mode === 'special' && g.I[g.inn].b) for (const k of ['bat', 'bowl']) this.tryPower(g, k, left);
    this.news(g);
  }
  // who does what. Whoever has left is replaced, by the computer if nobody else is there
  roles(g, turn, over) {
    const I = g.I[g.inn],
      bats = this.live(g, I.bat).map((m) => m.n),
      field = this.live(g, 1 - I.bat).map((m) => m.n),
      G = GROUNDS[g.ground];
    g.q = g.q.filter((n) => bats.includes(n));
    for (const n of bats) if (!g.q.includes(n) && !g.bat.includes(n)) g.q.push(n);
    g.bat = g.bat.map((n) => (bats.includes(n) ? n : g.q.shift() || 0));
    // your turn is over after some balls, if somebody is waiting for theirs
    if (turn && g.stint[g.bat[0]] >= STINT && g.q.length) {
      g.stint[g.bat[0]] = 0;
      g.q.push(g.bat[0]);
      g.bat[0] = g.q.shift();
    }
    if (!g.bat[0]) g.bat.reverse(); // the computer runs, but does not take the strike from you
    if (over || !field.includes(g.bowler)) {
      const last = field.indexOf(g.bowler);
      g.bowler = field.length ? field[(last + 1) % field.length] : 0;
    }
    const i = field.indexOf(g.bowler),
      keeper = field.length > 1 ? field[(i + 1) % field.length] : 0,
      out = field.filter((n) => n !== g.bowler && n !== keeper);
    g.r = { s: g.bat[0], o: g.bat[1], b: g.bowler, w: keeper, out, np: Math.max(0, G.men - 2 - out.length), q: g.q };
  }
  // a team that is all computer uses its powers too, spread over the balls that are left but rather early: it may be out soon
  tryPower(g, k, balls) {
    const t = k === 'bat' ? g.I[g.inn].bat : 1 - g.I[g.inn].bat,
      L = g.T[t].pw[k].filter((x) => x[1]);
    if (!this.live(g, t).length && this.w.random() * balls < L.length * 2)
      this.power(g, k, t, L[this.rnd(L.length)], k === 'bat' ? NPC.bat : NPC.bowl);
  }
  power(g, k, t, x, by) {
    x[1] = 0;
    g.on = { ...g.on, [k]: x[0] };
    if (x[0] === 'life') g.life[t] = 1;
    this.tell(g, { k: 'pow', side: k, x: x[0], by });
    this.news(g);
  }
  waiting(g, now) {
    if (now < g.dl) return;
    const r = () => this.w.random(),
      m = g.m.get(g.r.b),
      st = m?.style || Object.keys(STYLES)[this.rnd(3)];
    this.bowl(g, { st, round: m?.round, L: 2.5 + r() * 4.5, v: (r() + r() - 1) * 0.6, turn: this.rnd(3) - 1, pace: r() });
  }
  bowl(g, d) {
    d = { st: d.st, round: d.round ? 1 : 0, L: r3(d.L), v: r3(d.v), turn: d.turn, pace: r3(d.pace) };
    const P = delivery(d, g.on),
      b = (g.b = {
        d,
        on: g.on,
        P,
        D: P,
        t0: this.now + RUNUP * 1000,
        seed: this.rnd(1e6),
        runs: 0,
        legs: 0,
        run: null,
        dive: {},
        log: [],
      });
    g.ph = 'ball';
    // what the computer would do, should nobody be there to bat when the ball comes
    const u = C + 0.3,
      q = at(P, when(P, u - 0.6)),
      r = () => this.w.random() - 0.5;
    b.bot = {
      t: r3(meet(P, u) + r() * 0.65), // it is not too good: 30 to 40 in five overs
      k: ['hit', 'hit', 'loft', 'fancy'][this.rnd(4)],
      a: r3(r() * 2.4),
      u,
      v: r3(q.v + r() * 1.2),
      dare: r3(0.1 - r() * 0.8), // seconds it wants to have in hand for a run. Less than none: now and then it is run out
    };
    this.tell(g, this.ballNews(g));
  }
  swing(g, b, s) {
    const G = GROUNDS[g.ground],
      h = shot(G, b.D, s, b.on);
    b.bat = s;
    if (h) {
      b.hit = h;
      b.P = h.P;
      b.rope = rope(G, h.P, b.on.bat === 'short' ? 0.7 : 1);
      b.from = new Map(this.live(g, 1 - g.I[g.inn].bat).flatMap((m) => (m.p.s ? [[m.n, [m.p.s[1] / 100, m.p.s[3] / 100]]] : [])));
      this.send(g, h.t);
    }
    this.tell(g, { k: 'bat', s, by: g.r.s, ...(b.npc && { npc: b.npc }) });
  }
  // the computer's fielders set off; the first of them to get there is known at once, but anybody may be quicker
  send(g, from) {
    const G = GROUNDS[g.ground],
      b = g.b,
      M = men(G, b.on),
      L = Array.from({ length: g.r.np }, (_, i) => {
        const [u, v] = spot(G, g.r.out.length + i);
        return { n: NPC.out - i, u, v };
      });
    if (!g.r.w && !b.past) {
      const [u, v] = keeperAt(G, b.d.st);
      L.push({ n: NPC.keep, u, v });
    }
    if (!g.r.b) L.push({ n: NPC.bowl, u: -C + 2.5, v: 0 });
    const c = chase(G, b.P, L, { ...M, from, until: b.rope?.t })[0];
    b.npc = c && { n: c.n, t: r3(c.t), to: c.to.map(r3) };
    // they are not as good as you: one catch in three goes down
    if (c && b.hit && c.t < b.P.first && this.w.random() > 0.65) b.npc.miss = 1;
  }
  // ---- the ball is on its way. T: how old it is, as the pages show it
  play(g, T) {
    const b = g.b,
      G = GROUNDS[g.ground];
    const alone = !g.m.get(g.r.s)?.p;
    // told ahead of time, like the shot of a person: the pages are LAG behind, and a slow line needs a bit more
    if (alone && !b.bat && !b.past && T + LAG + 0.3 >= b.bot.t) this.swing(g, b, b.bot);
    if (!b.hit && !b.past && T > b.D.tS + GRACE) {
      if (b.D.bowled) return this.dead(g, T, { why: 'bowled', out: g.r.s || NPC.bat, by: g.r.b });
      b.past = true;
      b.rope = rope(G, b.D, b.on.bat === 'short' ? 0.7 : 1);
      if (!b.held) {
        // the keeper takes it, or it runs on and somebody has to fetch it
        const [u] = keeperAt(G, b.d.st),
          t = when(b.D, u),
          q = at(b.D, t);
        if (!g.r.w && Math.abs(q.v) < 2.4) this.hold(g, { n: NPC.keep, t: r3(t), u, v: r3(q.v) });
        else this.send(g, t + (g.r.w ? 0.4 : 0));
        this.tell(g, { k: 'past', ...(b.npc && { npc: b.npc }) });
      }
    }
    if (!b.hit && !b.past) return;
    if (b.npc && !b.held && T >= b.npc.t) {
      const { n, t, to, miss } = b.npc;
      this.hold(g, { n, t, u: to[0], v: to[1], miss });
    }
    if (b.rope && T >= b.rope.t + GRACE && !(b.held && b.held.t < b.rope.t)) return this.dead(g, T, { why: b.rope.six ? 'six' : 'four' });
    if (b.caught && T >= b.held.t + 0.6) return this.dead(g, T, { why: 'caught', out: g.r.s || NPC.bat, by: b.held.n });
    if (b.held && !b.home && !b.caught && T >= b.held.free) {
      const h = b.held;
      // the computer has looked up, or somebody's five seconds are over
      this.throw(g, h.free, near(h));
    }
    if (!b.held && T > b.P.end + 6 && !b.rope) this.hold(g, { n: g.r.w || NPC.keep, t: T, u: S, v: 0 }); // nobody wants it
    // a run is made when both are there
    if (b.run && T >= ends(b) && !(b.home && b.home.t < ends(b))) this.ran(b);
    if (alone) this.call(g, T);
    if (b.home && T >= b.home.t + GRACE) this.home(g, T);
  }
  // the computer's striker: is there time for a run, or one more?
  call(g, T) {
    const b = g.b;
    if (b.run || b.held || b.home || T < (b.think ?? (b.hit ? b.hit.t : b.D.tS) + 0.3)) return;
    b.think = T + 0.4;
    if (b.rope && !b.npc) return; // it goes for four, no need to run
    const G = GROUNDS[g.ground],
      L = this.live(g, 1 - g.I[g.inn].bat).flatMap((m) => (m.p.s ? [toLocal(G, m.p.s[1] / 100, m.p.s[3] / 100)] : [])),
      you = chase(
        G,
        b.P,
        L.map(([u, v]) => ({ u, v })),
        { from: T, speed: 5.5, reach: 1.5, react: 0.3 },
      )[0],
      back = (t, [u, v], k) => t + 0.8 + flight(u, v, near({ u, v }), k),
      home = Math.min(b.npc ? back(b.npc.t, b.npc.to, 0.85) : Infinity, you ? back(you.t, you.to, 1) : Infinity);
    if (home - T - RUN * (b.on.bat === 'quick' ? 0.6 : 1) > b.bot.dare) this.setOff(g, T);
  }
  setOff(g, t) {
    const b = g.b;
    b.run = { a: r3(t), b: r3(t + RUN * (b.on.bat === 'quick' ? 0.6 : 1)), dir: 1, from: 0, to: 1 };
    this.tell(g, { k: 'run', r: b.run, legs: b.legs });
  }
  ran(b) {
    if (b.run.dir > 0) {
      b.runs++;
      b.legs++;
    }
    b.free = ends(b); // the next one starts no sooner
    b.run = null;
    b.dive = {};
  }
  hold(g, h) {
    const b = g.b,
      air = b.hit && h.t < b.P.first,
      slip = b.on.bat === 'slip' ? 1.5 : 0;
    b.held = h;
    b.caught = false;
    if (air && b.on.bat === 'butter') h.miss = 1;
    if (air && !h.miss) b.caught = true;
    h.free = h.t + (h.n < 0 ? 0.8 + slip + (h.miss ? 0.8 : 0) : HOLD);
    h.lock = h.t + slip + (h.miss ? 0.8 : 0);
    this.tell(g, {
      k: 'held',
      n: h.n,
      at: h.t,
      u: h.u,
      v: h.v,
      ...(b.caught && { c: 1 }),
      ...(h.miss && { miss: 1 }),
      ...(slip && { slip }),
    });
    // at the stumps already: no need to throw
    if (!b.caught)
      for (const e of [-1, 1])
        if (Math.hypot(h.u - e * S, h.v) < 1.6 || (!b.hit && h.n === (g.r.w || NPC.keep) && e > 0))
          return this.throw(g, h.t + slip + 0.1, e);
  }
  throw(g, t, e) {
    const b = g.b,
      h = b.held;
    b.home = { e, t: r3(t + flight(h.u, h.v, e, h.n < 0 ? 0.85 : 1)) };
    this.tell(g, { k: 'throw', at: r3(t), e, to: b.home.t, u: h.u, v: h.v, n: h.n });
  }
  // the ball is back at the stumps of end e: is anybody short of the crease?
  home(g, T) {
    const b = g.b,
      { e, t } = b.home,
      r = b.run,
      who = (i) => g.r[i ? 'o' : 's'] || (i ? NPC.non : NPC.bat);
    if (r) {
      // the striker starts at the keeper's end. After an odd number of runs they have changed places
      const i = r.dir > 0 === (b.legs % 2 === 0) ? (e < 0 ? 0 : 1) : e < 0 ? 1 : 0,
        arr = b.dive[who(i)] ?? r.b,
        close = Math.abs(arr - t) < 0.3 ? 1 : 0;
      if (arr > t) return this.dead(g, T, { why: 'runout', out: who(i), by: b.held.n, close });
      this.ran(b);
      return this.dead(g, T, { close });
    }
    if (!b.hit && e > 0 && !b.runs && b.bat && b.bat.u < C - 0.35 && !b.D.wide)
      return this.dead(g, T, { why: 'stumped', out: g.r.s || NPC.bat, by: b.held.n });
    this.dead(g, T, {});
  }
  dead(g, T, { why = '', out = 0, by = 0, close = 0 }) {
    const b = g.b,
      I = g.I[g.inn],
      M = (n) => g.m.get(n),
      wide = !b.hit && b.D.wide,
      four = why === 'four' || why === 'six';
    let runs = four ? Math.max(why === 'six' ? 6 : 4, b.runs) : why === 'caught' || why === 'bowled' ? 0 : b.runs,
      saved = 0;
    if (b.on.bat === 'double') runs *= 2;
    // the match was won before they got out
    if (out && g.inn && I.r + runs + (wide ? 1 : 0) > g.I[0].r) [why, out, close] = ['', 0, 0];
    if (out && g.life[I.bat]) {
      saved = 1;
      g.life[I.bat] = 0;
    }
    const s = M(g.r.s),
      bw = M(g.r.b);
    I.r += runs + (wide ? 1 : 0);
    if (!b.hit) I.x += runs + (wide ? 1 : 0);
    else if (s) s.r += runs;
    if (!wide) {
      I.b++;
      if (s) s.bf++;
      if (bw) bw.bb++;
      if (g.r.s) g.stint[g.r.s] = (g.stint[g.r.s] || 0) + 1;
    }
    if (bw) bw.co += (b.hit ? runs : 0) + (wide ? 1 : 0);
    const wicket = out && !saved;
    if (wicket) {
      I.w++;
      if (bw && why !== 'runout') bw.wk++;
      const f = M(by);
      if (f && why !== 'bowled') f.ct++;
      const i = g.bat.indexOf(out);
      if (i >= 0) {
        g.q.push(out);
        g.stint[out] = 0;
        g.bat[i] = g.q.shift();
      }
    }
    const sign = wicket ? 'W' : wide ? (runs ? `${runs + 1}wd` : 'wd') : runs ? String(runs) + (b.hit ? '' : 'b') : '0';
    I.over.push(sign);
    if (I.over.length > 14) I.over.shift();
    // right guesses: points for you, and your team gets its powers back
    const kind = wicket ? 3 : four ? 2 : runs ? 1 : 0,
      won = [];
    for (const [p, k] of g.guess)
      if (k === kind) {
        const n = [1, 1, 3, 4][k],
          m = p.cr === g ? M(p.n) : null;
        won.push(p.id);
        if (m) {
          m.pts += n;
          const L = g.T[m.team].pw?.[m.team === I.bat ? 'bat' : 'bowl'];
          if (g.mode === 'special' && (g.T[m.team].charge += n) >= CHARGE) {
            const used = L.find((x) => !x[1]);
            g.T[m.team].charge = used ? 0 : CHARGE;
            if (used) used[1] = 1;
          }
        }
      }
    const over = !wide && I.b % 6 === 0;
    // who is on strike now: they have run across, and the ends change after an over
    if ((!four && b.legs % 2 === 1) !== over) g.bat.reverse();
    g.ph = 'after';
    g.wasOver = over;
    g.till = this.now + (wicket || saved ? 3600 : four ? 3000 : 2200) + (close ? 2600 : 0);
    const target = g.inn ? g.I[0].r : Infinity;
    g.done = I.r > target || I.b >= g.overs * 6 || I.w >= I.max;
    this.tell(g, {
      k: 'dead',
      why: why || (wide ? 'wide' : runs ? (b.hit ? 'runs' : 'bye') : 'dot'),
      runs,
      at: r3(Math.max(0, T)),
      out,
      by,
      won,
      kind,
      sign,
      ...(wide && { wide: 1 }),
      ...(saved && { saved: 1 }),
      ...(close && { close: 1 }),
      ...(over && { over: 1 }),
      ...(b.home && { e: b.home.e }),
    });
    this.news(g);
  }
  next(g) {
    if (!g.done) {
      if (g.wasOver) g.I[g.inn].over = [];
      return this.ready(g, g.wasOver);
    }
    if (g.inn) {
      const [a, z] = g.I,
        // level: nobody wins
        won = a.r === z.r ? -1 : z.r > a.r ? z.bat : a.bat;
      return this.over(g, won, won === z.bat ? 'wickets' : 'runs', won < 0 ? 0 : won === z.bat ? z.max - z.w : a.r - z.r);
    }
    g.st = 'mid';
    g.b = g.r = null;
    g.till = this.now + 8000;
    this.news(g);
  }
  over(g, won, how, by = 0) {
    const score = (m) => m.r + m.wk * 15 + m.ct * 8 + m.pts,
      best = [...g.m.values()].filter((m) => !m.wait).sort((a, b) => score(b) - score(a))[0];
    g.res = {
      won,
      how,
      by,
      ...(best && { best: best.n, name: best.name }),
      I: (g.I || []).map((I) => [I.bat, I.r, I.w, I.b]),
      T: g.T.map((T) => T.name),
    };
    g.st = 'break';
    g.b = g.r = null;
    g.ph = ''; // it may have ended in the middle of a ball
    g.till = this.now + BREAK;
    g.made = this.now;
    this.fresh(g); // whoever waited is in now
    for (const m of g.m.values()) m.pts = 0;
    this.news(g);
  }
}
const blank = () => ({ r: 0, bf: 0, wk: 0, co: 0, bb: 0, ct: 0 }), // runs, balls faced, wickets, runs given away, balls bowled, catches and throws
  // when both are in: a dive from too far away takes longer than running on
  ends = (b) => Math.max(b.run.b, ...Object.values(b.dive)),
  near = (h) => (flight(h.u, h.v, -1) < flight(h.u, h.v, 1) ? -1 : 1);

const real = (g) => Number.isInteger(g) && !!GROUNDS[g];
// a team's name goes through the same filter as everything people write
const title = (s, or) => {
  const n = clean(s, 18);
  if (!n) return [or];
  return named(n, true) ? [or, named(n, true)] : [stars(n)];
};
const DO = {
  // near a ground: g is its number, or -1 when you walk away
  near(p, m) {
    this.at.forEach((s) => s.delete(p));
    if (!real(m.g)) return DO.look.call(this, p, {});
    this.at[m.g].add(p);
    if (!p.cr) this.to(p, this.list(m.g));
  },
  // watch one of the games
  look(p, m) {
    if (p.cr) return;
    this.games.get(p.look_)?.eyes.delete(p);
    const g = this.games.get(m.id);
    p.look_ = g && !g.pin ? g.id : 0;
    if (!p.look_) return;
    g.eyes.add(p);
    this.to(p, this.view(g));
    this.catchUp(g, p);
  },
  make(p, m) {
    if (p.cr || !real(m.g) || !this.at[m.g].has(p)) return;
    const here = [...this.games.values()].filter((g) => g.ground === m.g);
    if (here.length >= GAMES) {
      // one that nobody is in makes room, or one where somebody has waited alone for long
      const g = here.find((g) => {
        const L = [...g.m.values()];
        return !this.on(g) && (L.every((m) => !m.p) || (L.length === 1 && this.now - g.made > IDLE));
      });
      if (!g) return this.no(p, 'many');
      for (const m of [...g.m.values()]) this.gone(g, m, 'idle');
    }
    const pin = m.pin ? String(m.pin) : '';
    if (pin && !/^\d{4}$/.test(pin)) return this.no(p, 'pin');
    const [name, why] = title(m.name, 'Team A');
    if (why) return this.no(p, why);
    const g = {
      id: this.id++,
      ground: m.g,
      pin,
      made: this.now, // or since when it waits, after a match
      m: new Map(),
      nn: 1,
      nr: 0,
      T: [name, ''].map((name) => ({ name, cap: 0 })),
      lead: 0, // the team whose captain leads the game
      overs: 5,
      mode: 'normal',
      st: 'lobby',
      till: 0,
      ban: new Set(),
      eyes: new Set(),
      life: [0, 0],
    };
    this.games.set(g.id, g);
    this.enter(g, p, 0);
  },
  join(p, m, now) {
    const g = this.games.get(m.id);
    if (p.cr || !g || !this.at[g.ground].has(p)) return g || this.no(p, 'over');
    if (g.ban.has(p.key)) return this.no(p, 'ban');
    if (g.pin) {
      // ten thousand numbers are quickly tried: five wrong ones a minute from one address, then not even the right one counts.
      // Together far more, or a stranger could keep your friends out
      g.pins = (g.pins || []).filter(([t]) => now - t < 6e4);
      if (g.pins.length >= 100 || g.pins.filter(([, from]) => from === p.from).length >= 5) return this.no(p, 'tries');
      if (g.pin !== String(m.pin ?? '')) {
        g.pins.push([now, p.from]);
        return this.no(p, 'pin');
      }
    }
    const n = [0, 1].map((t) => this.team(g, t).length),
      cap = GROUNDS[g.ground].cap,
      t = m.team === 0 || m.team === 1 ? m.team : n[1] < n[0] ? 1 : 0;
    if (n[t] >= cap) return this.no(p, 'full');
    if (!g.T[t].cap) {
      // the first of a team gives it a name and is its captain
      const [name, why] = title(m.name, t ? 'Team B' : 'Team A');
      if (why) return this.no(p, why);
      g.T[t].name = name;
    }
    this.enter(g, p, t);
  },
  // at any time: the computer plays on for you
  leave(p, m, now, g, me) {
    if (me) this.gone(g, me, 'left');
  },
  // only between matches, or the sides would change in the middle
  swap(p, m, now, g, me) {
    if (!me || this.on(g) || this.team(g, 1 - me.team).length >= GROUNDS[g.ground].cap) return;
    if (g.T[me.team].cap === me.n) return this.no(p, 'cap');
    me.team = 1 - me.team;
    if (!g.T[me.team].cap) Object.assign(g.T[me.team], { cap: me.n, name: g.T[me.team].name || `Team ${'AB'[me.team]}` });
    this.news(g);
  },
  name(p, m, now, g, me) {
    if (!me || g.T[me.team].cap !== me.n) return;
    const [name, why] = title(m.name, g.T[me.team].name);
    if (why) return this.no(p, why);
    g.T[me.team].name = name;
    this.news(g);
  },
  // the captain hands over. Whoever leads the game hands that over too
  cap(p, m, now, g, me) {
    const o = g?.m.get(m.n);
    if (!me || !o || o.team !== me.team || g.T[me.team].cap !== me.n) return;
    g.T[me.team].cap = o.n;
    this.news(g);
  },
  lead(p, m, now, g, me) {
    if (!me || g.lead !== me.team || g.T[me.team].cap !== me.n || !g.T[1 - me.team].cap) return;
    g.lead = 1 - g.lead;
    this.news(g);
  },
  kick(p, m, now, g, me) {
    const o = g?.m.get(m.n);
    if (!me || !o || o === me || g.T[me.team].cap !== me.n || (o.team !== me.team && g.lead !== me.team)) return;
    if (o.team !== me.team && this.on(g) && !o.wait) return this.no(p, 'match'); // no playing on against the computer because the others were too good
    g.ban.add(o.key);
    this.gone(g, o, 'kick');
  },
  set(p, m, now, g, me) {
    if (!me || this.on(g) || g.lead !== me.team || g.T[me.team].cap !== me.n) return;
    if (OVERS.includes(m.overs)) g.overs = m.overs;
    if (m.mode === 'normal' || m.mode === 'special') g.mode = m.mode;
    this.news(g);
  },
  start(p, m, now, g, me) {
    if (!me || this.on(g) || g.lead !== me.team || g.T[me.team].cap !== me.n) return;
    this.start(g);
  },
  style(p, m, now, g, me) {
    if (!me || !Object.hasOwn(STYLES, m.st)) return;
    me.style = m.st;
    this.news(g);
  },
  picks(p, m, now, g, me) {
    if (!me || g.st !== 'pick' || g.T[me.team].cap !== me.n) return;
    const T = g.T[me.team];
    for (const k of ['bat', 'bowl'])
      T.pw[k] = [...new Set(Array.isArray(m[k]) ? m[k] : [])]
        .filter((x) => g.deal[k].includes(x))
        .slice(0, CHOOSE)
        .map((x) => [x, 1]);
    T.picked = 1;
    this.news(g);
  },
  // the batter or the bowler switches on one of the team's powers, before the ball
  pow(p, m, now, g, me) {
    if (!me || g.st !== 'play' || g.ph !== 'ready' || g.mode !== 'special') return;
    const k = me.n === g.r.s ? 'bat' : me.n === g.r.b ? 'bowl' : '',
      x = k && g.T[me.team].pw[k].find((x) => x[0] === m.x && x[1]);
    if (!x || g.on[k]) return;
    this.power(g, k, me.team, x, me.n);
  },
  guess(p, m, now, g, me) {
    g ||= this.games.get(p.look_);
    if (!g || g.st !== 'play' || ![0, 1, 2, 3].includes(m.g) || !(g.ph === 'ready' || (g.ph === 'ball' && now < g.b.t0))) return;
    // those with a job in this ball have enough to do
    if (me && !me.wait && [g.r.s, g.r.o, g.r.b, g.r.w, ...g.r.out].includes(me.n)) return;
    g.guess.set(p, m.g);
    this.to(p, { k: 'guess', g: m.g });
  },
  bowl(p, m, now, g, me) {
    if (!me || g.st !== 'play' || g.ph !== 'ready' || g.r.b !== me.n || now - g.since < MIN[g.mode] - 300) return;
    const d = { st: me.style, L: num(m.L, 1.5, 9), v: num(m.v, -1.6, 1.6), turn: Math.sign(num(m.turn, -1, 1)), pace: num(m.pace, 0, 1) };
    if (Object.values(d).includes(null)) return;
    this.bowl(g, { ...d, round: me.round });
  },
  // over or round the wicket: it stays like that until you change it
  round(p, m, now, g, me) {
    if (!me) return;
    me.round = m.on ? 1 : 0;
    this.news(g);
  },
  bat(p, m, now, g, me) {
    const b = g?.b;
    if (!me || g.ph !== 'ball' || g.r.s !== me.n || b.bat || b.past || !Object.hasOwn(SHOTS, m.s)) return;
    const s = { t: num(m.at, -1, 6), k: m.s, a: num(m.a, -3.15, 3.15), u: num(m.u, 4.5, S - 0.4), v: num(m.v, -1.6, 1.6) };
    // not for a moment that is still to come
    if (Object.values(s).includes(null) || s.t > (now - b.t0) / 1000 + 0.2) return;
    this.swing(g, b, s);
  },
  // the striker calls: run, or back again
  run(p, m, now, g, me) {
    const b = g?.b,
      T = b && (now - b.t0) / 1000 - LAG;
    if (!me || g.ph !== 'ball' || g.r.s !== me.n || (!b.hit && !b.past) || b.caught || (b.home && T >= b.home.t)) return;
    let t = num(m.at, T - 0.8, T + 0.1);
    if (t === null) return;
    if (b.run && t >= ends(b) - 0.15 && !(b.home && b.home.t < ends(b))) this.ran(b); // the last one was as good as done
    if (b.run) return;
    this.setOff(g, Math.max(t, b.free ?? (b.hit ? b.hit.t : b.D.tS)));
  },
  back(p, m, now, g, me) {
    const b = g?.b,
      T = b && (now - b.t0) / 1000 - LAG,
      r = b?.run;
    if (!me || g.ph !== 'ball' || g.r.s !== me.n || !r || r.dir < 0 || (b.home && T >= b.home.t)) return;
    const t = num(m.at, T - 0.8, T + 0.1);
    if (t === null || t >= r.b) return;
    const k = Math.max(0, (t - r.a) / (r.b - r.a));
    b.run = { a: r3(t), b: r3(t + k * (r.b - r.a) + 0.25), dir: -1, from: r3(k), to: 0 };
    b.dive = {};
    this.tell(g, { k: 'run', r: b.run, legs: b.legs });
  },
  // the last steps in one leap: quicker from close by, slower from too far away
  dive(p, m, now, g, me) {
    const b = g?.b,
      r = b?.run,
      T = b && (now - b.t0) / 1000 - LAG;
    if (!me || g.ph !== 'ball' || !r || (me.n !== g.r.s && me.n !== g.r.o) || b.dive[me.n]) return;
    const t = num(m.at, T - GRACE, T + 0.1),
      left = r.b - t;
    if (t === null || left <= 0) return;
    b.dive[me.n] = r3(left < 0.85 ? t + left * 0.5 : r.b + 0.3);
    this.tell(g, { k: 'dive', n: me.n, at: r3(t), to: b.dive[me.n] });
  },
  // a fielder has the ball
  take(p, m, now, g, me) {
    const b = g?.b;
    if (!me || me.wait || g.ph !== 'ball' || !p.s || me.team === g.I[g.inn].bat) return;
    const T = (now - b.t0) / 1000 - LAG,
      G = GROUNDS[g.ground],
      t = num(m.at, T - 0.8, T + 0.3),
      h = b.held;
    if (t === null || ![m.x, m.z].every(Number.isFinite) || (b.rope && t > b.rope.t) || (b.D.bowled && !b.hit)) return;
    // the computer had it, but you were there first
    if (h && !(h.n < 0 && t < h.t && !b.home)) return;
    if (t < (b.hit ? b.hit.t + 0.12 : b.D.tS)) return;
    const q = at(b.P, t),
      [u, v] = toLocal(G, m.x, m.z),
      far = (m.dive ? 2.9 : 1.7) * (b.on.bowl === 'hands' ? 2 : 1);
    if (Math.hypot(q.u - u, q.v - v) > far || q.y > (m.dive ? 2.9 : 2.5)) return;
    if (Math.hypot(p.s[1] / 100 - m.x, p.s[3] / 100 - m.z) > 7) return; // they were somewhere else a moment ago
    if (b.hit) {
      // nor can they have run there since the shot: 6 metres a second, 8.4 with a power, and what the line adds
      const o = b.from.get(me.n);
      if (!o || Math.hypot(o[0] - m.x, o[1] - m.z) > 9 * (t - b.hit.t + 1) + 2) return;
    }
    b.past ||= !b.hit;
    this.hold(g, { n: me.n, t: r3(t), u: r3(u), v: r3(v) });
  },
  throw(p, m, now, g, me) {
    const h = g?.b?.held,
      T = h && (now - g.b.t0) / 1000 - LAG;
    if (!me || g.ph !== 'ball' || h?.n !== me.n || g.b.home || g.b.caught) return;
    const t = num(m.at, Math.max(h.lock, T - 0.8), Math.max(h.lock, T + 0.1));
    // where they are by now: a few steps with the ball are fine
    if (p.s && t !== null) {
      const [u, v] = toLocal(GROUNDS[g.ground], p.s[1] / 100, p.s[3] / 100);
      if (Math.hypot(u - h.u, v - h.v) < 9 * (t - h.t + 0.5) + 2) [h.u, h.v] = [r3(u), r3(v)];
    }
    if (t !== null) this.throw(g, t, m.e < 0 ? -1 : 1);
  },
};
