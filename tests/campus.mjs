// The campus server without a browser: node tests/campus.mjs
import { World, CAP } from '../campus/world.mjs';
import { start } from '../campus/local.mjs';

let clock = 1e6,
  n = 0;
const bad = [],
  is = (what, ok) => (n++, ok || bad.push(what)),
  W = new World({ now: () => clock }),
  key = (k) => k.repeat(20).slice(0, 20);
const person = (k, o = {}, w = W) => {
  const got = [],
    p = w.join((s) => got.push(JSON.parse(s)));
  return Object.assign(p, {
    got,
    say: (m) => (w.hear(p, JSON.stringify(m)), p),
    all: (t) => got.filter((m) => m.t === t),
    last: (t) => got.filter((m) => m.t === t).at(-1),
    at: clock,
    go: (x, z, what = 0, y = 0) => (w.hear(p, JSON.stringify([1, x * 100, y * 100, z * 100, 0, 0, 0, what, '', []])), p),
    news: () => got.filter((m) => m[0] === 'n').at(-1),
    ...(w.hear(p, JSON.stringify({ t: 'hi', key: key(k), look: 1, ...o })), {}),
  });
};
const later = (ms) => (clock += ms);
const a = person('a').go(0, 0),
  b = person('b', { name: 'Asha', dept: 'CSE 27' }).go(3, 0),
  c = person('c', { name: 'http://x.com' }).go(900, 0);
is('guest name', /^Guest \d+$/.test(a.name));
is('own name', b.name === 'Asha' && b.dept === 'CSE 27');
is('no link as a name', /^Guest/.test(c.name));
is('b hears who is here', b.last('hi').who.length === 2);
is(
  'a hears b come',
  (W.flush(), a.all('who')).some((m) => m.who.some((w) => w[1] === 'Asha')),
);
W.tick();
is('a sees b', a.news()?.[1][0][0] === b.id && a.news()[1].length === 1);
const had = a.got.length;
W.tick();
is('no news when nobody moves', a.got.length === had);
for (let i = 0; i < 20; i++) W.tick();
is('everybody on the map', a.last('dots').d.length === 3 && a.last('dots').d.every((x) => x.length === 3));
b.go(800, 0);
W.tick();
is('gone from sight', a.news()[2]?.[0] === b.id);
b.go(3, 0);
// broken and hostile messages
for (const m of [
  '',
  '{',
  'null',
  '[]',
  '[1,2]',
  '{"t":"__proto__"}',
  '{"t":"constructor"}',
  '{"t":"hit"}',
  '["a","b","c",1,1,1,1,1,1]',
  'x'.repeat(3000),
])
  W.hear(a, m);
later(5000);
is('still standing', a.s[1] === 0);
// tag along
b.say({ t: 'ask', to: a.id });
is('a is asked', a.last('ask')?.id === b.id);
c.say({ t: 'ask', to: a.id });
is('not from far away', c.last('no').why === 'far');
c.say({ t: 'answer', id: b.id, yes: 1 });
is('only a can say yes', !b.crew);
a.say({ t: 'answer', id: b.id, yes: 1 });
is('one crew', a.crew && a.crew === b.crew && b.last('crew').m.length === 2 && !!b.last('yes'));
a.say({ t: 'say', m: 'chalo' });
is('crew chat', b.last('say')?.m === 'chalo' && a.last('say') && !c.last('say'));
a.say({ t: 'say', m: 'call 9876543210' });
is('no phone numbers', a.last('no').why === 'private' && b.all('say').length === 1);
const d = person('d').go(1, 1);
d.say({ t: 'ask', to: b.id });
b.say({ t: 'answer', id: d.id });
is('a no', d.last('no').why === 'no' && !d.crew);
d.say({ t: 'ask', to: b.id });
is('no second time', d.last('no').why === 'later');
later(301e3);
d.say({ t: 'ask', to: b.id });
is('five minutes later, yes', b.last('ask').id === d.id);
later(31e3);
b.say({ t: 'answer', id: d.id, yes: 1 });
is('too late to answer', !d.crew);
// a link, and a line that drops
a.say({ t: 'link' });
const code = a.last('link').code,
  e = person('e', { crew: code });
is('the link works', e.crew === a.crew && b.last('crew').came === e.id);
W.leave(b);
is('crew stays', a.crew.m.size === 2 && a.crew.gone.size === 1 && (W.flush(), a.last('bye').ids.length === 1));
const b2 = person('b', { name: 'Asha', crew: code });
is('back in the crew', b2.crew === a.crew && !a.crew.gone.size);
for (let i = 0; i < 12; i++) person('q' + i + 'z', { crew: code });
is('twelve at most', a.crew.m.size === 12);
for (const p of [...W.all.values()]) if (p.crew && p !== a && p !== b2) W.leave(p);
later(61e3);
W.sweep(clock);
is('places free again', !a.crew.gone.size);
b2.say({ t: 'quit' });
is('left', !b2.crew && b2.last('crew').code === '');
W.leave(c);
// punches
b2.go(1, 0);
const hit = (p, o, k = 0) => (later(500), p.say({ t: 'hit', id: o.id, n: k, dx: 1, dz: 0 }));
for (let i = 0; i < 4; i++) hit(a, b2);
is('four hits', b2.all('hit').length === 4 && !b2.last('hit').big && a.last('hit').id === b2.id);
hit(b2, a);
is('hits back', a.last('hit').id === a.id);
hit(a, b2);
is('five floor', b2.last('hit').big === 1);
hit(a, b2);
hit(b2, a);
is('nothing while down', b2.all('hit').length === 6);
later(5000);
hit(a, b2);
is('safe after getting up', b2.all('hit').length === 6);
later(6000);
hit(a, b2);
is('and then not', b2.all('hit').length === 7);
b2.go(9, 0);
hit(a, b2);
b2.go(1, 0, 5);
hit(a, b2);
b2.go(1, 0, 0, 4);
hit(a, b2);
is('not from afar, not on a cycle, not upstairs', b2.all('hit').length === 7);
b2.go(1, 0);
later(500);
a.say({ t: 'hit', id: b2.id, n: 0, dx: 1, dz: 0 });
a.say({ t: 'hit', id: b2.id, n: 0, dx: 1, dz: 0 });
is('one fist at a time', b2.all('hit').length === 8);
// cycles
a.say({ t: 'take', id: 'c5', k: 'c', c: '#ff0000' });
is('gone for all', b2.last('bike').id === 'c5' && b2.last('bike').b === null);
b2.say({ t: 'take', id: 'c5', k: 'c', c: '#ff0000' });
is('taken', b2.last('taken')?.id === 'c5');
a.say({ t: 'park', k: 'c', x: 5, z: 6, yaw: 1, c: '#ff0000' });
is('left there', b2.last('bike').b[1] === 5 && a.last('mine').id === b2.last('bike').id);
b2.say({ t: 'take', id: a.last('mine').id, k: 'c', c: '#ff0000' });
b2.go(20, 21, 5);
W.leave(b2);
is('stays where the line dropped', a.last('bike').b[1] === 20 && a.last('bike').b[2] === 21);
later(5000);
is('newcomers know', person('f').last('hi').bikes.length === 2);
// hiding
const g = person('g').go(0, 1);
a.say({ t: 'hide', id: g.id });
is('told', g.last('gone').id === a.id);
a.got.length = g.got.length = 0;
W.tick();
g.say({ t: 'ask', to: a.id });
hit(g, a);
is(
  'hidden both ways',
  !(a.news()?.[1] || []).some((x) => x[0] === g.id) &&
    !(g.news()?.[1] || []).some((x) => x[0] === a.id) &&
    !a.last('ask') &&
    !a.last('hit'),
);
// the same tab twice, and a full campus
const g2 = person('g');
is('one of each', ![...W.all.values()].includes(g) && g2.id);
{
  const F = new World({ now: () => clock });
  for (let i = 0; i < CAP; i++) person('p' + i + '-', {}, F).go(i % 40, (i / 40) | 0);
  let shut = 0;
  const y = F.join(() => {});
  y.shut = () => shut++;
  F.hear(y, JSON.stringify({ t: 'hi', key: key('late') }));
  is('sent away, so that the page tries again', shut === 1 && !y.id);
  const x = person('late', {}, F);
  is('full', x.last('full') && !x.id && F.all.size === CAP);
  F.tick(); // everybody hears of everybody once; after that it is only news
  const T = [];
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    let k = 0;
    for (const p of F.all.values()) F.hear(p, `[1,${(k++ % 40) * 100 + i},0,${((k / 40) | 0) * 100},0,0,0,0,""]`);
    F.tick();
    T.push(performance.now() - t0);
  }
  const ms = T.sort((a, b) => a - b)[10];
  is(
    'at most 24 near you',
    [...F.all.values()].every((p) => p.near.size <= 24),
  );
  is(`${CAP} in one crowd in time (${ms.toFixed(0)} ms)`, ms < 60);
}
// a big crowd is asked to talk less, and hears the same in two halves
{
  const F = new World({ now: () => clock }),
    L = Array.from({ length: 400 }, (_, i) => person('r' + i + '-', {}, F).go(i % 20, (i / 20) | 0));
  is(
    'coming is one message for all',
    L[0].all('who').length === 0 && (F.tick(), L[0].all('who').length === 1 && L[0].last('who').who.length === 400),
  );
  for (let i = 0; i < 50; i++) (L.forEach((p, k) => p.go(k % 20, i % 7)), F.tick());
  is('talks less', L[0].all('beat').some((m) => m.pace === 500) && F.pace === 500);
  is(
    'everybody still hears',
    L.every((p) => p.near.size === 24),
  );
  for (const p of L.slice(3)) F.leave(p);
  for (let i = 0; i < 50; i++) F.tick();
  is('and more again', F.pace === 200 && L[0].last('bye').ids.length === 397);
}
// a day's budget
{
  const F = new World({ now: () => clock, most: 10 }),
    L = ['A', 'B', 'C'].map((k) => person(k, {}, F).go(0, 0));
  let shut = 0;
  L[0].shut = () => shut++;
  for (let i = 0; i < 200; i++) (later(50), L[0].go(i % 5, 0));
  for (let i = 0; i < 50; i++) F.tick();
  is('closed for today', !F.all.size && shut === 1 && L.every((p) => p.last('rest')?.till > 0 && p.last('rest').till <= 864e5));
  is('and for newcomers', person('D', {}, F).last('rest') && !F.all.size);
  later(864e5);
  is('open tomorrow', person('D', {}, F).last('hi') && F.all.size === 1);
}
// over a real line
const s = await start();
try {
  const open = (from) =>
      new Promise((r) => {
        const w = new WebSocket(s.url.replace('http', 'ws') + 'campus', { headers: { origin: from } });
        w.got = [];
        w.onmessage = (e) => w.got.push(JSON.parse(e.data));
        w.onopen = () => r(w);
        w.onerror = () => r(null);
      }),
    wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const u = await open(s.url.slice(0, -1)),
    v = await open(s.url.slice(0, -1));
  is('strangers stay out', !(await open('https://example.com')));
  u.send(JSON.stringify({ t: 'hi', key: key('u') }));
  v.send(JSON.stringify({ t: 'hi', key: key('v'), name: 'आशा' }));
  u.send('[1,0,0,0,0,0,0,0,""]');
  v.send('[1,100,0,0,0,0,0,0,""]');
  await wait(450);
  is(
    'over the line',
    u.got.some((m) => m[0] === 'n' && m[1][0][1] === 1) && u.got.some((m) => m.t === 'who' && m.who.some((w) => w[1] === 'आशा')),
  );
  const say = console.error;
  console.error = () => {}; // it is written down, and that is all
  u.send('{"t":{"toString":1,"valueOf":1}}');
  u.send('{"t":"cr","do":"near","g":0}');
  u.send('{"t":"cr","do":"make","g":0,"pin":{"toString":1,"valueOf":1}}');
  await wait(150);
  console.error = say;
  is('a bad message ends nothing', (await fetch(s.url)).ok && u.readyState === 1);
  v.close();
  await wait(150);
  is(
    'hears them go',
    u.got.some((m) => m.t === 'bye'),
  );
  const page = await (await fetch(s.url)).text();
  is('the page knows its server', page.includes('name="campus" content="/campus"'));
  is('nothing private is served', (await fetch(s.url + '.git/config')).status === 403);
} finally {
  s.close();
}
for (const w of bad) console.log('WRONG ' + w);
console.log(bad.length ? `${bad.length} of ${n} wrong` : `Campus server fine: ${n} checks`);
process.exit(bad.length ? 1 : 0);
