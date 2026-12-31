// The rules of the cricket games without a browser, on a clock of our own: node tests/cricket.mjs
import { World } from '../campus/world.mjs';
import { GROUNDS, NPC, C, S, LAG, RUN, HOLD, at, delivery, meet, when, shot, rope, toWorld, spot } from '../js/ball.mjs';

let clock = 1e6,
  seed = 11,
  n = 0;
const bad = [],
  is = (what, ok) => (n++, ok || bad.push(what)),
  random = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  key = (k) => k.repeat(20).slice(0, 20),
  G = GROUNDS[0];
let W;
const fresh = (s = 11) => {
  seed = s;
  W = new World({ now: () => clock, random });
};
const person = (k, name = k.toUpperCase() + 'a') => {
  const got = [],
    p = W.join((s) => got.push(JSON.parse(s)));
  W.hear(p, JSON.stringify({ t: 'hi', key: key(k), look: 1, name }));
  const q = Object.assign(p, {
    got,
    go: (x, z) => ((p.at = -1e9), W.hear(p, JSON.stringify([1, Math.round(x * 100), 0, Math.round(z * 100), 0, 0, 0, 0, '', []])), p),
    cr1: (what, o = {}) => ((p.at = -1e9), W.hear(p, JSON.stringify({ t: 'cr', do: what, ...o })), p),
    of: (k) => got.filter((m) => m.t === 'cr' && m.k === k),
    last: (k) => got.filter((m) => m.t === 'cr' && m.k === k).at(-1),
    why: () => got.filter((m) => m.t === 'cr' && m.k === 'no').at(-1)?.why,
  });
  q.go(G.x + 70, G.z).cr1('near', { g: 0 });
  return q;
};
const run = (ms) => {
  for (let i = 0; i < ms; i += 100) {
    clock += 100;
    W.tick();
  }
};
const until = (f, ms = 60e3) => {
  for (let i = 0; i < ms; i += 100) {
    if (f()) return true;
    clock += 100;
    W.tick();
  }
  return !!f();
};
const T = (g) => (clock - g.b.t0) / 1000 - LAG,
  inPlay = (g) => g.st === 'play' && g.ph === 'ready',
  who = (g, n) => g.m.get(n)?.p;
// two people in a game that has begun, ready for its first ball
const two = (o = {}) => {
  fresh(o.seed);
  const a = person('a'),
    b = person('b');
  a.cr1('make', { g: 0, name: 'Hostel 5', ...(o.pin && { pin: o.pin }) });
  const g = a.cr;
  b.cr1('join', { id: g.id, name: 'Hostel 9', pin: o.pin });
  a.cr1('set', { overs: o.overs || 1, mode: o.mode || 'normal' }).cr1('start');
  if (o.mode !== 'special') until(() => inPlay(g));
  return { a, b, g };
};
const straight = { L: 4, v: 0, turn: 0, pace: 0.5 };
// the bowler bowls, and time goes on until the ball is out of the hand
const bowl = (g, d = straight) => {
  run(2000);
  who(g, g.r.b).cr1('bowl', d);
  return g.b;
};
const bat = (g, o = {}) => {
  const u = o.u ?? C + 0.3,
    t = meet(g.b.D, u) + (o.late || 0);
  until(() => clock - g.b.t0 > t * 1000 + 50);
  who(g, g.r.s).cr1('bat', { at: t, s: 'hit', a: 0, u, v: at(g.b.D, when(g.b.D, u - 0.6)).v, ...o });
};
// a fielder who stood there all along
const stand = (g, f, x, z) => (f.go(x, z), g.b.from.set(f.n, [x, z]));
const jobs = (g) => [g.r.s, g.r.o, g.r.b, g.r.w, ...g.r.out, ...g.q];
const over = (g) => until(() => g.ph !== 'ball', 40e3);

// ---- making a game, joining it, and who may do what
{
  fresh();
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((k) => person(k));
  is('an empty ground', a.last('list')?.L.length === 0 && a.last('list').cap === 11);
  person('z').cr1('near', { g: -1 }).cr1('make', { g: 0, name: 'Far' });
  is('only at the ground', !W.cricket.games.size);
  a.cr1('make', { g: 0, name: 'http://x.com' });
  is('no link as a team', a.why() === 'link' && !a.cr);
  a.cr1('make', { g: 0, name: 'Hostel 5' });
  const g = a.cr;
  run(600);
  is('a leads', g && g.lead === 0 && g.T[0].cap === a.n && a.last('game').T[0].name === 'Hostel 5');
  is('others hear of it', b.last('list').L[0]?.T[0][0] === 'Hostel 5');
  b.cr1('join', { id: g.id, name: 'Hostel 9' });
  is('b captains the other team', b.cr === g && g.m.get(b.n).team === 1 && g.T[1].cap === b.n && g.T[1].name === 'Hostel 9');
  c.cr1('join', { id: g.id, team: 1 });
  d.cr1('join', { id: g.id });
  is('teams fill up evenly', g.m.get(c.n).team === 1 && g.m.get(d.n).team === 0);
  b.cr1('set', { overs: 1 });
  is('only the leader sets', g.overs === 5);
  a.cr1('set', { overs: 7, mode: 'x' });
  is('only what there is', g.overs === 5 && g.mode === 'normal');
  a.cr1('set', { overs: 2, mode: 'special' });
  is('the leader sets', g.overs === 2 && g.mode === 'special');
  c.cr1('kick', { n: b.n });
  b.cr1('kick', { n: d.n });
  is('no kicking by others', g.m.size === 4);
  b.cr1('kick', { n: c.n });
  is('a captain kicks from the own team', g.m.size === 3 && c.last('out').why === 'kick' && !c.cr);
  c.cr1('join', { id: g.id });
  is('kicked is kicked', c.why() === 'ban');
  a.cr1('cap', { n: b.n });
  is('not to the other team', g.T[0].cap === a.n);
  a.cr1('cap', { n: d.n });
  is(
    'captaincy goes on, and leading with it',
    g.T[0].cap === d.n && (a.cr1('set', { overs: 3 }), g.overs === 2) && (d.cr1('set', { overs: 3 }), g.overs === 3),
  );
  d.cr1('lead');
  is('the other captain leads', g.lead === 1 && (b.cr1('set', { overs: 1 }), g.overs === 1));
  b.cr1('kick', { n: a.n });
  is('the leader kicks anybody', !a.cr && g.m.size === 2);
  d.cr1('leave');
  is('an empty team', g.m.size === 1 && !g.T[0].cap && g.lead === 1);
  b.cr1('leave');
  is('an empty game is gone', !W.cricket.games.size && !b.cr);
}
// ---- full teams, and several games on one ground
{
  fresh();
  const L = 'abcdefghijklmnopqrstuvwx'.split('').map((k) => person(k)),
    [a] = L;
  a.cr1('make', { g: 0, name: 'One' });
  for (const p of L.slice(1)) p.cr1('join', { id: a.cr.id, name: 'Two' });
  is('eleven a side', a.cr.m.size === 22 && L[22].why() === 'full' && !L[23].cr);
  L[22].cr1('make', { g: 0, name: 'Three' });
  L[23].cr1('join', { id: L[22].cr.id, name: 'Four' });
  for (const p of L) p.go(G.x + 5, G.z);
  a.cr1('start');
  L[22].cr1('start');
  run(500);
  is('both are on', W.cricket.games.size === 2 && [...W.cricket.games.values()].every((g) => g.st === 'play'));
  const seen = (p) => new Set(p.near.keys());
  is('you only see your own game', !seen(a).has(L[22].id) && seen(a).size === 21 && [...seen(L[22])].join() === String(L[23].id));
  const w = person('y').go(G.x + 8, G.z);
  run(300);
  is('passers-by see the first', seen(w).has(a.id) && !seen(w).has(L[22].id));
  w.cr1('look', { id: L[22].cr.id });
  run(300);
  is('or the one they watch', !seen(w).has(a.id) && seen(w).has(L[22].id) && w.last('game').id === L[22].cr.id);
  W.hear(a, JSON.stringify({ t: 'hit', id: L[1].id, n: 1, dx: 1, dz: 0 }));
  is('no fists in a match', L[1].hp === 5);
  L[1].cr1('swap');
  is('no changing sides in a match', a.cr.m.get(L[1].n).team === 1);
}
// ---- a private game
{
  fresh();
  const [a, b, c] = ['a', 'b', 'c'].map((k) => person(k));
  a.cr1('make', { g: 0, name: 'Us', pin: '12a4' });
  is('four digits', a.why() === 'pin' && !a.cr);
  a.cr1('make', { g: 0, name: 'Us', pin: '0042' });
  run(600);
  is('the list says private, not the number', b.last('list').L[0].pin === 1 && !JSON.stringify(b.got).includes('0042'));
  is('members know the number', a.last('game').pin === '0042');
  b.cr1('join', { id: a.cr.id, pin: '1111' });
  is('wrong number', b.why() === 'pin' && !b.cr);
  b.cr1('join', { id: a.cr.id, pin: '0042', name: 'Them' });
  is('right number', b.cr === a.cr);
  c.cr1('look', { id: a.cr.id });
  is('nobody else looks in', !c.look_);
  for (let i = 0; i < 6; i++) c.cr1('join', { id: a.cr.id, pin: String(2000 + i) });
  c.cr1('join', { id: a.cr.id, pin: '0042' });
  is('after five wrong ones not even the right one', c.why() === 'tries' && !c.cr);
  for (let i = 0; i < 40; i++) person('q' + i, 'Qq').cr1('join', { id: a.cr.id, pin: '9999' });
  const d = Object.assign(person('d'), { from: 'home' });
  d.cr1('join', { id: a.cr.id, pin: '0042' });
  is('a stranger who guesses does not keep friends out', d.cr === a.cr);
}
// ---- balls
{
  const { g } = two();
  is('one bowls, one bats, the rest is the computer', g.r.b && g.r.s && g.r.b !== g.r.s && !g.r.o && !g.r.w && g.r.np === G.men - 2);
  who(g, g.r.s).cr1('bowl', straight);
  is('the batter does not bowl', g.ph === 'ready');
  const b = bowl(g);
  is('on its way', g.ph === 'ball' && b.D.bowled);
  over(g);
  is('left alone: bowled', g.I[0].w === 1 && g.I[0].b === 1 && who(g, g.r.b).last('dead').why === 'bowled');
  until(() => inPlay(g));
  is('the only batter bats on', who(g, g.r.s) && g.I[0].max === 3);
  bowl(g, { L: 6, v: 1.6, turn: 1, pace: 0.5 });
  is('a wide one', g.b.D.wide);
  over(g);
  is('one run, and again', g.I[0].r === 1 && g.I[0].b === 1 && g.I[0].x === 1);
  until(() => inPlay(g));
  bowl(g);
  bat(g, { late: 0.6 });
  is('too late is a miss', g.b.bat && !g.b.hit);
  over(g);
  is('and bowled', g.I[0].w === 2);
  until(() => inPlay(g));
  bowl(g);
  bat(g, { s: 'loft' });
  is('well hit', g.b.hit?.q > 0.95 && g.b.rope?.six);
  over(g);
  is('six', g.I[0].r === 7 && who(g, g.r.s).last('dead').why === 'six' && g.m.get(g.r.s).r === 6);
}
// ---- over and round the wicket
{
  const { g } = two(),
    f = who(g, g.r.b),
    s = who(g, g.r.s);
  bowl(g);
  is('over the wicket to begin with', g.b.d.round === 0 && at(g.b.D, 0).v < 0);
  over(g);
  until(() => inPlay(g));
  s.cr1('round', { on: 1 });
  f.cr1('round', { on: 1 });
  run(200);
  is('everybody is told who bowls round it', s.last('game').M.find((m) => m[0] === f.n)[13] === 1);
  bowl(g);
  is('round the wicket', g.b.d.round === 1 && at(g.b.D, 0).v > 0 && f.last('bowl').d.round === 1);
  is('and it lands on the marker all the same', Math.abs(at(g.b.D, g.b.D.tb).v - straight.v) < 0.01);
  over(g);
  until(() => g.ph === 'ball');
  is('also when it is bowled for you', g.b.d.round === 1);
}
// ---- running
const early = (g, f) => {
  // a soft one that nobody of the computer's gets to in a hurry
  g.b.npc = null;
  g.b.rope = null;
  f?.();
};
{
  const { g } = two();
  bowl(g);
  bat(g);
  early(g);
  const s = who(g, g.r.s),
    f = who(g, g.r.b);
  f.cr1('run', { at: T(g) });
  is('only the striker calls', !g.b.run);
  s.cr1('run', { at: T(g) });
  is('running', g.b.run?.dir === 1);
  s.cr1('run', { at: T(g) });
  is('one at a time', g.b.legs === 0);
  run(RUN * 1000 + 600); // it cannot start before the shot
  is('one run', g.b.runs === 1 && !g.b.run);
  s.cr1('run', { at: T(g) });
  run(800);
  s.cr1('back', { at: T(g) });
  is('back again', g.b.run?.dir === -1);
  run(1500);
  is('no run for that', g.b.runs === 1 && !g.b.run);
  s.cr1('run', { at: T(g) });
  run(400);
  // the fielder has it and throws to the bowler's end
  const [x, z] = toWorld(G, 0, 3);
  stand(g, f, x, z);
  g.b.P = { L: [{ t: 0, u: 0, v: 3, y: 0.04, du: 0, dv: 0, dy: 0, au: 0, av: 0, g: 0 }], end: 1e9, first: 0 };
  s.cr1('take', { at: T(g), x, z });
  is('the batter does not field', !g.b.held);
  f.cr1('take', { at: T(g), x: x + 9, z });
  is('not from over there', !g.b.held);
  f.cr1('take', { at: T(g), x, z });
  is('stopped', g.b.held?.n === f.n);
  f.cr1('throw', { at: T(g), e: 1 });
  is('thrown', g.b.home?.e === 1 && g.b.home.t > T(g));
  over(g);
  const d = f.last('dead');
  is('run out, the first run counts', d.why === 'runout' && d.runs === 1 && g.I[0].r === 1 && g.I[0].w === 1);
  is('the striker, who had crossed once', d.out === s.n);
}
for (const [dive, out] of [
  [0, true],
  [1, false],
]) {
  const { g } = two();
  bowl(g);
  bat(g);
  early(g);
  const s = who(g, g.r.s);
  s.cr1('run', { at: T(g) });
  g.b.run.a = g.b.run.b - RUN;
  g.b.held = { n: -10, t: 0, u: 0, v: 9, free: 1e9 };
  g.b.home = { e: -1, t: g.b.run.b - 0.2 };
  until(() => g.b.run.b - T(g) < 0.55);
  if (dive) s.cr1('dive', { at: T(g) });
  over(g);
  is(dive ? 'a dive saves you' : 'just short', (s.last('dead').why === 'runout') === out && s.last('dead').close === 1);
}
{
  // five seconds with the ball, no more
  const { g } = two();
  bowl(g);
  bat(g);
  early(g);
  const f = who(g, g.r.b),
    [x, z] = toWorld(G, -5, 12);
  stand(g, f, x, z);
  g.b.P = { L: [{ t: 0, u: -5, v: 12, y: 0.04, du: 0, dv: 0, dy: 0, au: 0, av: 0, g: 0 }], end: 1e9, first: 0 };
  run(1000);
  f.cr1('take', { at: T(g), x, z });
  run(HOLD * 1000 - 400);
  is('still holding it', !g.b.home);
  run(800);
  is('thrown for you, to the nearer end', g.b.home?.e === -1);
  over(g);
  is('no run', g.I[0].r === 0 && g.I[0].b === 1);
}
{
  // the computer was going to get there, but a person is quicker; and a catch
  const { g } = two();
  bowl(g);
  bat(g, { s: 'loft', late: -0.17 });
  const P = g.b.P,
    t = P.first - 0.15,
    q = at(P, t),
    [x, z] = toWorld(G, q.u, q.v),
    f = who(g, g.r.b);
  g.b.npc = { n: -10, t: t + 0.05, to: [q.u, q.v], miss: 1 };
  g.b.rope = null;
  stand(g, f, x, z);
  until(() => T(g) > t + 0.15);
  is('the computer has it first', g.b.held?.n === -10);
  f.cr1('take', { at: t, x, z });
  is('but you were quicker', g.b.held?.n === f.n && g.b.caught);
  over(g);
  is('caught', f.last('dead').why === 'caught' && g.I[0].w === 1 && g.m.get(f.n).wk === 1 && g.m.get(f.n).ct === 1);
}
{
  // out of the crease and past the ball
  const { g } = two();
  bowl(g, { L: 5, v: 0.75, turn: 0, pace: 0.5 });
  bat(g, { u: 6, late: 0.5 });
  over(g);
  is('stumped', who(g, g.r.b).last('dead').why === 'stumped');
}
// ---- a whole match by itself: nobody touches anything, and it still ends; then the break, and the next one
{
  const { a, b, g } = two({ overs: 1 });
  const first = g.I[0].bat;
  is(
    'it ends',
    until(() => g.st === 'break', 900e3),
  );
  is('both have batted', g.I.length === 2 && g.I[1].bat === 1 - first && g.res && a.last('game').res);
  const c = person('c');
  c.cr1('join', { id: g.id });
  is('in during the break', c.cr === g && !g.m.get(c.n).wait);
  a.cr1('set', { overs: 2 });
  is('settings in the break', g.overs === 2);
  run(61e3);
  is('the next one starts by itself', g.st === 'play' && g.I[0].bat === 1 - first && g.nr === 2);
  const d = person('d');
  d.cr1('join', { id: g.id });
  is('while the bowler thinks you come in at once', d.cr === g && !g.m.get(d.n).wait && jobs(g).includes(d.n));
  // the line drops
  W.leave(b);
  is('the place waits', g.m.size === 4);
  run(3000);
  const b2 = person('b');
  run(200);
  is('back in the team', b2.cr === g && b2.last('game').me === b2.n && b2.last('game').T[1].cap === b2.n);
  W.leave(b2);
  run(62e3);
  is('not for ever', g.m.size === 3);
}
{
  const { a, b, g } = two();
  bowl(g);
  a.cr1('kick', { n: b.n });
  is('nobody is thrown out by the others in a match', g.st === 'play' && b.cr === g && a.why() === 'match');
  const m = g.m.get(b.n);
  W.leave(b);
  until(() => g.ph === 'ready');
  until(() => g.ph === 'ball');
  m.off = 0; // the minute is over in the middle of a ball
  run(100);
  for (const m of [
    { do: 'run', at: 1 },
    { do: 'back', at: 1 },
    { do: 'bat', s: 'hit', at: 1 },
    { do: 'take', at: 1, x: 0, z: 0 },
  ])
    a.cr1(m.do, m);
  is('nobody left on the other side: the computer plays on', g.st === 'play' && g.m.size === 1 && g.T[1].name === 'Hostel 9');
  until(() => g.st === 'break', 900e3);
  is('to the end', g.res?.T[1] === 'Hostel 9' && g.I.length === 2 && !g.T[1].name);
  run(61e3);
  is('against the computer the next one waits for you', g.st === 'lobby' && a.cr === g);
}
// ---- leaving at any time, in any job: the computer is there at once
for (const job of ['s', 'b'])
  for (const when of ['ready', 'ball', 'hit', 'held']) {
    const { a, b, g } = two({ overs: 1, seed: 21 }),
      p = who(g, g.r[job]),
      o = p === a ? b : a,
      was = g.r[job],
      name = g.T[g.m.get(p.n).team].name;
    if (when !== 'ready') bowl(g);
    if (when === 'hit' || when === 'held') bat(g);
    if (when === 'held') W.cricket.hold(g, { n: was, t: T(g), u: 0, v: 9 });
    p.cr1('leave');
    const now = !p.cr && p.last('out').why === 'left' && g.r[job] === 0 && g.lead === g.m.get(o.n).team && o.cr === g;
    is(`${job} leaves (${when}): replaced`, now && g.st === 'play' && g.T.some((T) => T.name === name));
    if (when === 'held')
      is(
        'and does not keep the ball',
        until(() => g.b?.home || g.ph !== 'ball', 1500),
      );
    is(`${job} leaves (${when}): played to the end`, until(() => g.st === 'break', 900e3) && g.I.length === 2);
    p.cr1('join', { id: g.id, name: 'Back' });
    is('and may come back', p.cr === g && g.T.every((T) => T.cap));
  }
// ---- coming in the middle of a match: between two balls, never while one is on its way
for (const pin of ['', '4321'])
  for (const [when, team] of [
    ['ready', 0],
    ['ready', 1],
    ['ball', 0],
    ['ball', 1],
    ['after', 1],
  ]) {
    fresh(4);
    const a = person('a').cr1('make', { g: 0, name: 'Solo', ...(pin && { pin }) }),
      g = a.cr;
    a.cr1('set', { overs: 2 }).cr1('start');
    if (when !== 'ready') until(() => g.ph === when);
    const b = person('b'),
      was = { ...g.r };
    if (pin) {
      b.cr1('join', { id: g.id, team, name: 'New', pin: '9999' });
      is('not without the PIN', !b.cr && b.why() === 'pin');
    }
    b.cr1('join', { id: g.id, team, name: 'New', pin });
    const m = g.m.get(b.n),
      what = `${pin ? 'private, ' : ''}${when}, team ${team}`;
    if (when === 'ready') is(`in at once (${what})`, !m.wait && jobs(g).includes(b.n));
    else {
      is(`waits for the ball (${what})`, m.wait && !jobs(g).includes(b.n) && g.r.s === was.s && g.r.b === was.b);
      b.cr1('take', { at: 1, x: G.x, z: G.z }).cr1('run', { at: 1 });
      until(() => g.ph === 'ready' || g.st !== 'play');
      is(`then in (${what})`, g.st !== 'play' || (!m.wait && jobs(g).includes(b.n)));
    }
    is(`nobody loses their job (${what})`, g.st !== 'play' || jobs(g).includes(a.n));
    // whoever comes to bowl has all the time for it
    if (g.r?.b === b.n) is(`time to bowl (${what})`, g.dl - clock > 14e3);
    is(`to the end (${what})`, until(() => g.st === 'break', 900e3) && g.I.length === 2);
  }
{
  // coming and going does not hold up the match
  const { a, g } = two();
  for (const p of [...g.m.values()].map((m) => m.p)) if (p !== a) p.cr1('leave');
  const t = clock;
  until(() => {
    if (g.ph === 'ready')
      person('x')
        .cr1('join', { id: g.id, team: 1 - g.m.get(a.n).team, name: 'New' })
        .cr1('leave');
    return g.ph !== 'ready';
  }, 90e3);
  is('coming and going does not stop the bowling', clock - t <= 31e3);
}
// ---- alone against the computer
{
  fresh(3);
  const a = person('a').cr1('make', { g: 0, name: 'Solo' }),
    g = a.cr;
  a.cr1('set', { overs: 2 }).cr1('start');
  is('one is enough', g.st === 'play' && g.T[1].name === 'Computer XI');
  const did = new Set();
  let ran = 0;
  until(() => {
    if (g.r) did.add(a.n === g.r.s ? 'bat' : a.n === g.r.b ? 'bowl' : 'none');
    if (g.b?.run && !g.r?.s) ran++;
    return g.st === 'break';
  }, 900e3);
  is('you bat and bowl every ball', [...did].sort().join() === 'bat,bowl');
  is('the computer runs', ran > 0);
  is('both may lose as many', g.res && g.I[0].max === 3 && g.I[1].max === 3);
  a.cr1('start');
  const b = person('b').cr1('join', { id: g.id, name: 'Friends' });
  is('a friend comes in, with a team name', b.cr === g && !g.m.get(b.n).wait && g.T[1].name === 'Friends' && jobs(g).includes(b.n));
  a.cr1('leave');
  run(100);
  is('and plays on alone', g.st === 'play' && g.lead === 1 && jobs(g).includes(b.n) && !jobs(g).includes(a.n));
  b.cr1('leave');
  run(100);
  is('the last one closes the game', !W.cricket.games.size);
}
{
  fresh(9);
  const a = person('a').cr1('make', { g: 0, name: 'Solo' }),
    g = a.cr;
  a.cr1('set', { overs: 5, mode: 'special' }).cr1('start');
  a.cr1('picks', { bat: g.deal.bat.slice(0, 3), bowl: g.deal.bowl.slice(0, 3) });
  run(100);
  is('no waiting for the computer to pick', g.st === 'play');
  until(() => g.st === 'break', 1800e3);
  is('it uses its powers', a.of('pow').length > 1 && a.of('pow').every((m) => m.by < 0));
}
{
  // both leave while the captains pick: one after the other
  const { a, b, g } = two({ mode: 'special' });
  b.cr1('leave');
  a.cr1('picks', { bat: [], bowl: [] });
  run(100);
  is('leaving while they pick', g.st === 'play' && g.T[1].pw.bat.length === 3);
}
// ---- somebody's line drops, and what a page is told when it is back
{
  const { a, b, g } = two();
  const s = who(g, g.r.s),
    k = s === a ? 'a' : 'b';
  W.leave(s);
  bowl(g);
  over(g);
  is('the computer bats for whoever is away', g.b.bat === g.b.bot);
}
{
  const { a, g } = two(),
    s = who(g, g.r.s),
    k = s === a ? 'a' : 'b';
  bowl(g);
  bat(g);
  W.leave(s);
  const s2 = person(k);
  run(300);
  is(
    'first the game, then the ball, then what became of it',
    s2.got
      .filter((m) => m.t === 'cr')
      .slice(0, 3)
      .map((m) => m.k)
      .join() === 'game,bowl,bat',
  );
}
// ---- those who cheat
{
  const { g } = two();
  bowl(g);
  bat(g, { s: 'loft' });
  const f = who(g, g.r.b),
    t = g.b.hit.t + 0.6,
    q = at(g.b.P, t),
    [x, z] = toWorld(G, q.u, q.v);
  g.b.from.set(f.n, [x + 70, z]);
  until(() => T(g) > t);
  f.go(x, z).cr1('take', { at: t, x, z, dive: 1 });
  is('nobody flies to the ball', !g.b.held && q.y > 0);
}
{
  const { g } = two();
  bowl(g);
  bat(g);
  early(g);
  const s = who(g, g.r.s),
    t0 = T(g);
  for (let i = 0; i < 100 && g.ph === 'ball'; i++) {
    s.cr1('run', { at: T(g) - 0.8 });
    if (g.b.runs === 2) break;
    run(100);
  }
  is('two runs take the time of two', T(g) - g.b.hit.t >= 2 * RUN - 0.3 && t0 > 0);
}
{
  // the dive came much too early: it takes longer than running
  const { g } = two();
  bowl(g);
  bat(g);
  early(g);
  const s = who(g, g.r.s);
  s.cr1('run', { at: T(g) });
  run(300);
  s.cr1('dive', { at: T(g) });
  g.b.held = { n: -10, t: 0, u: 0, v: 9, free: 1e9 };
  g.b.home = { e: -1, t: g.b.run.b + 0.15 };
  over(g);
  is('a dive from too far away', s.last('dead').why === 'runout');
}
{
  // the winning run is made, and then they are run out
  const { g } = two();
  g.inn = 1;
  g.I = [
    { ...g.I[0], bat: 1 - g.I[0].bat, r: 5 },
    { ...g.I[0], r: 5, w: 2, over: [] },
  ];
  bowl(g);
  bat(g);
  g.b.runs = 1;
  W.cricket.dead(g, T(g), { why: 'runout', out: g.r.s });
  const d = who(g, g.r.s).last('dead');
  until(() => g.st === 'break');
  is('a wicket after the end is none', g.res.how === 'wickets' && g.res.by === 1 && !d.out);
}
{
  // wides at the start of an over belong to that one
  const { g } = two({ overs: 2 });
  g.I[0].b = 5;
  g.I[0].over = ['1', '1', '1', '1', '1'];
  bowl(g, { L: 5, v: 0.8, turn: 0, pace: 0.5 });
  over(g);
  until(() => inPlay(g));
  bowl(g, { L: 6, v: 1.6, turn: 1, pace: 0.5 });
  over(g);
  is('a new over, a new list', g.I[0].over.join() === 'wd');
}
{
  // a ground full of games that nobody is in
  fresh();
  for (const k of 'abcdefgh') W.leave(person(k).cr1('make', { g: 0, name: 'Us', pin: '1234' }));
  const p = person('p').cr1('make', { g: 0, name: 'Us' });
  is('an empty game makes room', !!p.cr && W.cricket.games.size === 8);
  const L = [...'ijklmno'].map((k) => person(k).cr1('make', { g: 0, name: 'Us' }));
  const q = person('r').cr1('make', { g: 0, name: 'Late' });
  is('people who wait are left alone', L.every((o) => o.cr) && !q.cr && q.why() === 'many');
  run(301e3);
  q.cr1('make', { g: 0, name: 'Late' });
  is('but not for ever', !!q.cr && !p.cr && p.last('out').why === 'idle');
}
// ---- more people: turns at bat, a new bowler every over, a keeper, guesses
{
  fresh();
  const L = 'abcdefgh'.split('').map((k) => person(k));
  L[0].cr1('make', { g: 0, name: 'One' });
  const g = L[0].cr;
  L.slice(1).forEach((p) => p.cr1('join', { id: g.id, name: 'Two' }));
  L[0].cr1('set', { overs: 3 }).cr1('start');
  until(() => inPlay(g));
  is('everybody has a job', g.r.s && g.r.o && g.r.b && g.r.w && g.r.out.length === 2 && g.q.length === 2);
  const w = who(g, g.q[0]);
  who(g, g.r.o).cr1('guess', { g: 3 });
  w.cr1('guess', { g: 3 });
  is('those who wait may guess, others not', g.guess.size === 1);
  bowl(g);
  over(g);
  is('right guess', g.I[0].w === 1 && g.m.get(w.n).pts === 4 && w.last('dead').won.includes(w.id));
  is('the next batter comes in', (until(() => inPlay(g)), g.r.s === w.n));
  const seen = new Set([w.n]);
  until(() => {
    if (g.r) seen.add(g.r.s);
    return g.st !== 'play';
  }, 900e3);
  is('others come in until all are out', seen.size >= 2 && g.I[0].w === 3 && g.I[0].b <= 18);
}
{
  // turns: six balls each when others wait
  fresh(5);
  const L = 'abcdef'.split('').map((k) => person(k));
  L[0].cr1('make', { g: 0, name: 'One' });
  const g = L[0].cr;
  L.slice(1).forEach((p) => p.cr1('join', { id: g.id, name: 'Two' }));
  L[0].cr1('set', { overs: 5 }).cr1('start');
  const faced = {},
    b = new Set();
  let last = 0;
  until(() => {
    if (g.st !== 'play' || g.inn) return true;
    if (inPlay(g) && g.since !== last && clock - g.since > 1800) {
      last = g.since;
      faced[g.r.s] = (faced[g.r.s] || 0) + 1;
      b.add(g.r.b);
      who(g, g.r.b).cr1('bowl', { L: 5, v: 0.8, turn: 0, pace: 0.5 }); // outside, not wide: nobody gets out
    }
    return false;
  }, 900e3);
  is('three batters share the balls', Object.keys(faced).length === 3 && Math.max(...Object.values(faced)) <= 14);
  is('three bowlers too', b.size === 3 && g.I[0].b === 30 && g.I[0].w === 0);
}
// ---- the special mode
{
  const { a, b, g } = two({ mode: 'special', overs: 2 });
  is('seven on offer', g.st === 'pick' && g.deal.bat.length === 7 && g.deal.bowl.length === 7);
  a.cr1('picks', { bat: [...g.deal.bat.slice(0, 5), 'nonsense'], bowl: g.deal.bowl.slice(0, 3) });
  is('three at most', g.T[0].pw.bat.length === 3);
  run(100);
  is(
    'nobody sees them before they have picked',
    !b.last('game').T[0].pw.bat.length && b.last('game').T[0].picked && a.last('game').T[0].pw.bat.length === 3,
  );
  b.cr1('picks', { bat: ['nonsense'], bowl: 'x' });
  run(300);
  is(
    'the rest is filled up',
    g.st === 'play' && g.T.every((T) => T.pw.bat.length === 3 && T.pw.bowl.length === 3 && T.pw.bat.every(([x]) => x)),
  );
  g.T[g.I[0].bat].pw.bat = [
    ['monster', 1],
    ['life', 1],
    ['double', 1],
  ];
  g.T[1 - g.I[0].bat].pw.bowl = [
    ['tiny', 1],
    ['fire', 1],
    ['giant', 1],
  ];
  const s = who(g, g.r.s),
    f = who(g, g.r.b);
  f.cr1('pow', { x: 'monster' });
  is('not the other side', !g.on.bat && !g.on.bowl);
  s.cr1('pow', { x: 'monster' }).cr1('pow', { x: 'double' });
  f.cr1('pow', { x: 'tiny' });
  is('one each', g.on.bat === 'monster' && g.on.bowl === 'tiny' && g.T[g.I[0].bat].pw.bat[2][1] === 1);
  run(2500);
  bowl(g);
  bat(g, { late: 0.15 });
  over(g);
  is('monster bat', g.I[0].r === 6);
  until(() => inPlay(g));
  s.cr1('pow', { x: 'monster' });
  is('once only', !g.on.bat);
  s.cr1('pow', { x: 'life' });
  run(2500);
  bowl(g);
  over(g);
  is('second life', g.I[0].w === 0 && s.last('dead').saved === 1 && !g.life[g.I[0].bat]);
}
// ---- nonsense from outside must not hurt
{
  const { a, g } = two();
  for (const m of [
    {},
    { do: '__proto__' },
    { do: 'constructor' },
    { do: 'bowl', L: 'x' },
    { do: 'bat', s: '__proto__', at: 1 },
    { do: 'take' },
    { do: 'throw' },
    { do: 'join', id: {} },
    { do: 'near', g: '__proto__' },
    { do: 'near', g: 99 },
    { do: 'cap', n: null },
    { do: 'picks', bat: 5 },
    { do: 'guess', g: 'x' },
    { do: 'run', at: null },
  ])
    for (let i = 0; i < 2; i++) (W.hear(a, JSON.stringify({ t: 'cr', ...m })), (a.at = -1e9));
  run(3000);
  is('still playing', g.st === 'play');
}
// ---- one broken game must not stop the others, or anybody who only walks
{
  const { a, b, g } = two(),
    c = person('c'),
    d = person('d'),
    walker = person('w'),
    say = console.error;
  c.cr1('make', { g: 0, name: 'Hostel 3' });
  const h = c.cr;
  c.cr1('set', { overs: 1 }).cr1('start');
  until(() => inPlay(h));
  d.cr1('look', { id: g.id });
  console.error = () => {};
  g.r = { get s() { throw new Error('on purpose'); } }; // prettier-ignore
  walker.got.length = 0;
  g.ph = 'ready';
  g.dl = 0;
  g.dirty = true;
  a.go(G.x + 60, G.z);
  run(300);
  is('a broken game is closed', !W.cricket.games.has(g.id));
  is('its players are told and free', a.last('out')?.why === 'broke' && b.last('out')?.why === 'broke' && !a.cr && !b.cr);
  is('those who watched are told too', d.last('out')?.why === 'closed' && !d.look_);
  is('the game next to it goes on', W.cricket.games.has(h.id) && h.st === 'play' && c.cr === h);
  is('others still see who moves', walker.got.some((m) => Array.isArray(m) || m.t === 'at' || m.t === 'n' || m.n));
  is('its players can start again', (a.cr1('make', { g: 0, name: 'Once more' }), !!a.cr && a.cr !== g));
  // a message that breaks a game ends that one only
  const k = a.cr;
  k.m.get(a.n).style = '';
  Object.defineProperty(k, 'lead', { get() { throw new Error('on purpose'); } }); // prettier-ignore
  a.cr1('start');
  is('a message that breaks a game closes it', !W.cricket.games.has(k.id) && !a.cr && a.last('out').why === 'broke');
  // and even if all of cricket is broken, people come, walk and go
  W.cricket.tick = W.cricket.drop = W.cricket.back = () => {
    throw new Error('on purpose');
  };
  walker.got.length = 0;
  const e = person('e');
  run(300);
  a.go(G.x + 50, G.z);
  run(300);
  W.leave(e);
  run(300);
  is('without cricket the campus works', walker.got.some((m) => m.t === 'who') && walker.got.some((m) => m.t === 'bye' && m.ids.includes(5 + 1)));
  is('and nobody is left behind', ![...W.all.values()].includes(e));
  console.error = say;
}
// ---- the ball: the same for everybody, and never lost in thin air
{
  let wrong = 0;
  for (let i = 0; i < 600; i++) {
    const g = GROUNDS[i % 4],
      d = {
        st: ['fast', 'medium', 'spin'][i % 3],
        L: 1.5 + random() * 7.5,
        v: random() * 3.2 - 1.6,
        turn: (i % 3) - 1,
        pace: random(),
        round: i & 1,
      },
      on = [{}, { bowl: 'fire' }, { bat: 'slow' }, { bowl: 'zigzag' }][i % 4],
      D = delivery(d, on),
      u = C + 0.3,
      h = shot(g, D, { t: meet(D, u), k: ['hit', 'loft', 'fancy'][i % 3], a: random() * 6 - 3, u, v: at(D, when(D, u - 0.6)).v }, on);
    const q = at(D, D.tb);
    if (Math.abs(q.u - (S - d.L)) > 0.02 || q.y > 0.05) wrong++;
    if (Math.abs(at(D, D.tS).u - S) > 0.05 || !(D.tS > D.tb)) wrong++;
    if (!h ? at(D, when(D, u - 0.6)).y <= 2.1 : !(h.q > 0.9 && h.P.end < 60)) wrong++;
    const x = h && rope(g, h.P);
    if (x && !(x.t > h.t)) wrong++;
  }
  is(`the ball flies as it should (${wrong} wrong)`, !wrong);
  is(
    'spots are inside the rope',
    GROUNDS.every((g) => Array.from({ length: 10 }, (_, i) => spot(g, i)).every(([u, v]) => Math.hypot(u / g.ru, v / g.rv) < 1)),
  );
  is(
    'the computer has numbers of its own',
    Object.values(NPC).every((v) => v < 0),
  );
}
for (const w of bad) console.log('WRONG ' + w);
console.log(bad.length ? `${bad.length} of ${n} wrong` : `Cricket fine: ${n} checks`);
process.exit(bad.length ? 1 : 0);
