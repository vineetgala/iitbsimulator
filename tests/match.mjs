// Cricket with real browsers: node tests/match.mjs [bat|field|teams|power|solo] [folder for pictures]
// Under a minute for each part, and the parts do not need each other. The rules themselves are checked by cricket.mjs, without a browser.
import path from 'node:path';
import { start } from '../campus/local.mjs';
import { open } from '../tools/browser.mjs';

const args = process.argv.slice(2),
  PARTS = ['bat', 'field', 'teams', 'power', 'solo'],
  only = PARTS.find((h) => args.includes(h)),
  dir = args.find((a) => a !== only),
  bad = [],
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  KIT = `
const C = campus, P = C.P, K = C.cricket, X = K.state, $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise(requestAnimationFrame);
const until = async (f, ms = 8000) => { for (const t = performance.now(); performance.now() - t < ms; await frame()) if (f()) return true; return false; };
const btn = (t) => [...$('crp').querySelectorAll('button')].find((b) => b.textContent.includes(t));
const put = (v) => { const i = $('crp').querySelector('input[name=' + (v.pin ? 'pin' : 'team') + ']'); i.value = v.pin || v.team; i.dispatchEvent(new Event('input')); };
const key = (code, k = '') => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, bubbles: true, cancelable: true }));
const { meet, delivery, at, toWorld, GROUNDS } = await import('./js/ball.mjs');
`;
let n = 0;
const is = (what, ok) => {
  n++;
  if (ok !== true) bad.push(`${what}${ok ? ': ' + JSON.stringify(ok) : ''}`);
};
async function part(name, body) {
  const s = await start({ port: 0 }),
    all = [],
    page = async (who, look, ground, o = {}) => {
      const b = await open(s.url, {
        width: 1100,
        height: 700,
        before: `localStorage.setItem('campus-look','${look}');localStorage.setItem('campus-chat-name','${who}');`,
        ...o,
      });
      const p = { ...b, who, do: (code) => b.run(KIT + code), pic: async (f) => dir && b.shot(path.join(dir, `${name}-${f}.jpg`)) };
      all.push(p);
      is(
        `${who} comes to the ground`,
        await p.do(
          `C.along.shut(); C.tour?.end?.(); C.lens.walk = 1; C.setHour(10); if (C.mode !== 'walk') C.setMode('walk'); await until(() => C.people.on, 20000); K.visit(${ground}); return until(() => X.list?.g === ${ground}, 20000)`,
        ),
      );
      return p;
    };
  const G = () => s.world.cricket.games.values().next().value,
    // two teams, and the first of them bats
    meetUp = async (a, others) => {
      is(
        'a new game',
        await a.do(
          `btn('New game').click(); put({ team: 'Hostel 5' }); $('crp').querySelector('form').requestSubmit(); return until(() => X.G?.me)`,
        ),
      );
      for (const [i, b] of others.entries())
        is(
          `${b.who} joins the others`,
          await b.do(
            i
              ? `await until(() => btn('Join Tansa')); btn('Join Tansa').click(); return until(() => X.G?.me)`
              : `await until(() => btn('Bring')); btn('Bring').click(); put({ team: 'Tansa' }); $('crp').querySelector('form').requestSubmit(); return until(() => X.G?.me)`,
          ),
        );
      Object.assign(G(), { nr: 1, first: 1 }); // the toss: whoever bowled first last time bats now
    },
    go = `btn('Start the match').click(); return until(() => X.G.st !== 'lobby')`,
    bowl = (p, o = {}) =>
      p.do(
        `await until(() => X.G.ph === 'ready' && !K.ball, 12000); Object.assign(K.aim, ${JSON.stringify({ L: 4, v: 0, turn: 0, ...o })}); K.press('bowl'); K.letGo(); return until(() => K.ball)`,
      ),
    hit = (p, k, a, more = '') =>
      p.do(
        `if (!(await until(() => K.ball && !K.ball.dead, 15000))) return 'no ball'; K.bt.v = 0; K.aim.a = ${a}; while (K.T < meet(K.ball.D, K.bt.u) - 0.01) await frame(); K.press('${k}'); ${more} return !!K.ball.hit`,
      );
  try {
    await body({ s, page, G, meetUp, go, bowl, hit });
  } catch (e) {
    bad.push(`${name}: ${e.stack}`);
  } finally {
    for (const q of all) is(`${name}: no errors at ${q.who}: ${q.errors.slice(0, 2).join(' | ')}`, !q.errors.length);
    await Promise.all(all.map((b) => b.close().catch(() => {}))); // a slow browser may still hold its folder
    s.close();
  }
}
const DO = {
  async bat({ page, G, meetUp, go, bowl, hit }) {
    const [a, b] = await Promise.all([page('Rohan', 2, 0), page('Asha', 11, 0)]);
    await a.pic('1-nobody');
    await meetUp(a, [b]);
    await a.pic('2-teams');
    is('starts', await a.do(go));
    is('batter', await a.do(`return until(() => K.role === 'bat')`));
    is('bowler', await b.do(`return until(() => K.role === 'bowl')`));
    is('no cycling off', await a.do(`C.setMode('cycle'); key('Digit4'); return C.mode === 'walk'`));
    is('the students make room', await a.do(`return C.life.folk.match === true`));
    G().dl += 60e3; // pictures take a while, and the ball would be bowled for her
    await wait(1300);
    await Promise.all([a.pic('3-batter'), b.pic('3-bowler')]);
    const side = `(P.x - GROUNDS[0].x) * -GROUNDS[0].s + (P.z - GROUNDS[0].z) * GROUNDS[0].c`;
    is('over the wicket', await b.do(`return ${side} < -0.5`));
    is(
      'round the wicket',
      await b.do(`key('KeyF', 'f'); return until(() => ${side} > 0.15 && document.querySelector('#crk [aria-pressed=true]'), 3000)`),
    );
    await wait(400);
    await Promise.all([a.pic('3-round-batter'), b.pic('3-round')]);
    is('and back', await b.do(`key('KeyF', 'f'); return until(() => ${side} < -0.55, 3000)`));
    // a shot along the ground with a run
    bowl(b);
    const run = hit(a, 'hit', 0.9, `await wait(300); K.press('run');`);
    is('the bowler runs in', await b.do(`return until(() => K.ball && K.T > -0.1, 9000)`));
    await b.pic('4-release');
    is('hit', await run);
    is('b sees the shot', await b.do(`return until(() => K.ball?.hit && K.T > K.ball.hit.t)`));
    // the same ball on both screens, once the clocks agree
    await wait(1500);
    const [p, q] = await Promise.all([a, b].map((x) => x.do(`return [K.T, K.at.u, K.at.v]`)));
    is('same ball', Math.hypot(p[1] - q[1], p[2] - q[2]) < 4 || [p, q]);
    is('the batter runs', await b.do(`return until(() => K.ball?.run || K.ball?.legs || K.ball?.dead)`));
    await Promise.all([a.pic('5-running'), b.pic('5-running-b')]);
    is('it ends', await a.do(`return until(() => K.ball?.dead, 14000)`));
    const I = `await wait(300); return JSON.stringify(X.G.I)`;
    is('same score', (await a.do(I)) === (await b.do(I)));
    // straight through
    const L = await b.do(`return [2, 2.5, 3, 3.5, 4].find((L) => delivery({ st: 'medium', L, v: 0, turn: 0, pace: 0 }, {}).bowled)`);
    bowl(b, { L, v: 0 });
    is('bowled', await a.do(`return until(() => K.ball?.dead?.why === 'bowled', 15000)`));
    is('says so', /Bowled/.test(await a.do(`await wait(250); return $('crm').textContent`)));
    await a.pic('6-bowled');
    is('one down', await b.do(`return until(() => X.G.I[0].w === 1)`));
  },
  async field({ page, meetUp, go, bowl, hit }) {
    const [a, b, c] = await Promise.all([page('Rohan', 2, 3), page('Asha', 11, 3), page('Zoya', 7, 3)]);
    await meetUp(a, [b, c]);
    is('starts', await a.do(go));
    is('keeper', await c.do(`return until(() => K.role === 'keep')`));
    // the keeper alone sees the light line, and takes what is let through
    bowl(b, { L: 5, v: 0.6 });
    is('a line for the keeper', await c.do(`return until(() => K.ball && K.T > 0.25 && K.pitch.line > 5, 12000)`));
    is('not for the batter', await a.do(`return K.pitch.line === 0`));
    await Promise.all([c.pic('1-keeper'), a.pic('1-batter')]);
    is('takes it', await c.do(`return (await until(() => K.ball?.held, 5000)) && (K.ball.held.n === X.G.me || [K.ball.held, X.G.me])`));
    is('the next ball', (await Promise.all([a, b, c].map((x) => x.do(`return until(() => !K.ball, 14000)`)))).every(Boolean));
    // a shot: the keeper stands out in the field this time, gets it and throws. From behind the stumps nobody could be there in time
    bowl(b);
    const h = hit(a, 'hit', 0.2);
    is(
      'fields',
      await c.do(
        `[P.x, P.z] = toWorld(GROUNDS[3], -12, -4); await until(() => K.ball && !K.ball.dead && K.ball.hit, 16000); const q = at(K.ball.hit.P, K.ball.hit.t + 1); [P.x, P.z] = toWorld(GROUNDS[3], q.u, q.v); return until(() => K.ball?.held?.n === X.G.me, 4000)`,
      ),
    );
    is('hit', await h);
    await c.pic('2-has-it');
    is('throws', await c.do(`return (await until(() => K.press('t+'), 2000)) && until(() => K.ball?.home?.n === X.G.me)`));
    is('ends', await a.do(`return until(() => K.ball?.dead, 9000)`));
    // the bowler is a fielder once the ball is gone, and can dive
    bowl(b);
    is(
      'free again',
      await b.do(
        `await until(() => K.ball && !K.ball.dead && K.T > 0.6, 12000); const x = P.x, z = P.z; key('Space', ' '); await wait(500); return Math.hypot(P.x - x, P.z - z) > 0.8`,
      ),
    );
    await b.pic('3-dive');
  },
  async teams({ s, page, G, meetUp, go }) {
    const [a, b, c, d] = await Promise.all([page('Rohan', 2, 2), page('Asha', 11, 2), page('Zoya', 7, 2), page('Dev', 4, 2)]);
    await meetUp(a, [b]);
    is('starts', await a.do(go));
    is('who stands there sees it', await d.do(`return until(() => X.G && !X.G.me && X.G.st === 'play')`));
    is(
      'the net is down',
      await d.do(
        `const { PLACES } = await import('./js/inside.js'); const L = PLACES.filter((p) => p.away); return L.length === 1 && !L[0].away.visible`,
      ),
    );
    is(
      'a passer-by keeps the keys, and leaves the game behind',
      await d.do(
        `K.teams.close(); await until(() => document.querySelector('#crk button')); const own = !K.key({ code: 'Digit2', key: '2' }); C.setMode('drone'); const gone = await until(() => !X.G && X.near < 0 && $('crb').hidden); K.visit(2); return own && gone && until(() => btn('Watch on TV'))`,
      ),
    );
    await c.pic('1-list');
    is(
      'comes in between two balls',
      await c.do(
        `btn('Join Tansa').click(); return until(() => X.G?.me && K.lock && /keep|field|bowl/.test(K.role) && $('crp').hidden, 25000)`,
      ),
    );
    is('TV', await d.do(`btn('Watch on TV').click(); return until(() => document.body.classList.contains('cricket'))`));
    is('guesses', await d.do(`return until(() => K.press('g0'), 12000)`));
    await wait(700);
    await d.pic('2-tv');
    // the line drops: your place waits
    await b.do(`window.me_ = X.G.me`);
    s.cut();
    is('back in the same place', await b.do(`await until(() => !C.people.on); return until(() => X.G?.me === me_ && K.lock, 14000)`));
    is('a is back too', await a.do(`return until(() => X.G?.me && K.lock, 14000)`));
    is('d is back', await d.do(`return until(() => X.list, 14000)`));
    // to the end of the match at once
    const I = (bat) => ({ bat, r: 9 - bat, w: 1, b: 30, x: 0, max: 3, over: [] });
    Object.assign(G(), { inn: 1, done: true, ph: 'after', till: 0, wasOver: false, I: [I(0), I(1)] });
    is(
      'a result',
      await a.do(`return until(() => X.G.st === 'break' && /Hostel 5 win by 1 run/.test($('crm').textContent + $('crp').textContent))`),
    );
    is('Zoya is in now', await c.do(`return until(() => X.G?.M.length === 3 && X.G.M.every((m) => !m[4]))`));
    is('the panel comes up', await a.do(`return until(() => !$('crp').hidden, 5000)`));
    await a.pic('3-break');
    is(
      'the leader sets the overs',
      await a.do(
        `[...$('crp').querySelectorAll('.seg button')].find((b) => b.textContent === '2').click(); return until(() => X.G.overs === 2)`,
      ),
    );
    is(
      'nobody else does',
      await b.do(
        `await until(() => !$('crp').hidden, 5000); return [...$('crp').querySelectorAll('.seg button')].every((b) => b.disabled)`,
      ),
    );
    is('hands over', await b.do(`btn('Captain').click(); return until(() => X.G.T[1].cap === X.G.M.find((m) => m[2] === 'Zoya')[0])`));
    is(
      'kicks',
      await a.do(
        `const k = () => $('crp').querySelector('[data-k=k' + X.G.M.find((m) => m[2] === 'Asha')[0] + ']'); k().click(); const sure = k().textContent === 'Sure?'; k().click(); return sure && until(() => X.G.M.length === 2)`,
      ),
    );
    is('Asha is out', await b.do(`return (await until(() => !X.G?.me)) && !K.lock && !document.body.classList.contains('cricket')`));
    // a private one
    is(
      'a game with a PIN',
      await b.do(
        `K.ask(); await until(() => btn('New game')); btn('New game').click(); put({ team: 'Secret' }); btn('With a PIN').click(); put({ pin: '4821' }); $('crp').querySelector('form').requestSubmit(); return until(() => X.G?.pin === '4821')`,
      ),
    );
    is('starts it alone', await b.do(`btn('Start the match').click(); return until(() => K.lock)`));
    const join = (pin) =>
      `K.ask(); await until(() => btn('Join Secret') || $('crp').querySelector('[name=pin]')); btn('Join Secret')?.click(); put({ pin: '${pin}' }); $('crp').querySelector('form').requestSubmit();`;
    is('the wrong one', await d.do(join('1111') + `return until(() => /PIN is not right/.test($('crp').textContent))`));
    is('the right one, and in the match', await d.do(join('4821') + `return until(() => X.G?.me && X.G.pin === '4821' && K.lock, 25000)`));
  },
  async power({ page, G, meetUp, go, bowl, hit }) {
    const [a, b] = await Promise.all([page('Rohan', 2, 1, { width: 844, height: 390, phone: true }), page('Asha', 11, 1)]);
    await meetUp(a, [b]);
    is('power-ups on', await a.do(`btn('Power-ups').click(); return until(() => X.G.mode === 'special')`));
    await a.pic('1-teams');
    is('starts', await a.do(go));
    is('seven of each', await a.do(`return until(() => $('crp').querySelectorAll('.deal button').length === 14)`));
    await a.pic('2-pick');
    const pick = `await until(() => btn('Take these')); for (const i of [0, 1]) for (const j of [0, 1, 2]) $('crp').querySelectorAll('.deal')[i].children[j].click(); btn('Take these').click(); return until(() => X.G.st === 'play', 9000)`;
    is('both pick', (await Promise.all([a.do(pick), b.do(pick)])).every(Boolean));
    is('three for the batter', await a.do(`return until(() => K.role === 'bat' && document.querySelectorAll('#crk .pw').length === 3)`));
    is(
      'switched on',
      await a.do(
        `document.querySelector('#crk .pw').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return until(() => X.G.on.bat)`,
      ),
    );
    is(
      'and by the bowler',
      await b.do(
        `await until(() => document.querySelector('#crk .pw')); key('Digit4', '4'); return until(() => X.G.on.bowl && X.G.on.bat)`,
      ),
    );
    await Promise.all([a.pic('3-batter'), b.pic('3-bowler')]);
    // real touches: a finger anywhere on the picture aims and does not move the batter, only the stick does. A second thumb changes nothing
    G().dl += 30e3;
    const touch = (type, L) => a.send('Input.dispatchTouchEvent', { type, touchPoints: L.map(([x, y], id) => ({ x, y, id })) }),
      [x0, y0] = await a.do(`const r = $('stick').getBoundingClientRect(); return [r.left + 62, r.top + 62]`),
      slide = async (x, y, ...rest) => {
        await a.do(`K.aim.a = K.bt.v = 0`);
        if (rest.length) await touch('touchStart', rest);
        for (let i = 0; i <= 5; i++) await touch(i ? 'touchMove' : 'touchStart', [...rest, [x + i * 10, y]]);
        await wait(200);
        const r = await a.do(`const r = [Math.abs(K.aim.a) > 0.4, Math.abs(K.bt.v) > 0.05].join(); K.aim.a = K.bt.v = 0; return r`);
        await touch('touchEnd', []);
        return r;
      };
    is('aims next to the batter', (await slide(355, 270)) === 'true,false');
    is('aims on the right', (await slide(560, 130)) === 'true,false');
    is('aims with a thumb on the stick', (await slide(560, 130, [x0, y0])) === 'true,false');
    is('aims with a thumb next to the stick', (await slide(560, 130, [x0 + 20, y0 - 95])) === 'true,false');
    is('the stick moves', (await slide(x0, y0)) === 'false,true');
    // the thumbs find everything, and nothing is under something else
    is(
      'buttons in the picture',
      await a.do(
        `const R = [...document.querySelectorAll('#crk button'), $('stick'), $('crb')].map((e) => e.getBoundingClientRect()); return R.every((r) => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight) && R.every((r, i) => R.every((q, j) => j <= i || r.right <= q.left || q.right <= r.left || r.bottom <= q.top || q.bottom <= r.top))`,
      ),
    );
    bowl(b);
    await hit(a, 'loft', 0.3);
    await a.pic('4-hit');
    is('both know which', await b.do(`return (await until(() => K.ball?.dead, 14000)) && !!K.ball.on.bat && !!K.ball.on.bowl`));
    is('used up', await a.do(`return until(() => X.G.T[0].pw.bat.filter((x) => !x[1]).length === 1)`));
  },
  // alone against the computer; and whoever leaves is replaced
  async solo({ page, G, meetUp, go, bowl, hit }) {
    const [a, b] = await Promise.all([page('Rohan', 2, 0), page('Asha', 11, 0)]),
      leave = `K.ask(); await until(() => btn('Leave')); btn('Leave').click(); const sure = btn('Sure?'); await frame(); sure && btn('Sure?').click(); return !!sure && until(() => !X.G?.me && !K.lock)`;
    await meetUp(a, []);
    is(
      'told that one is enough',
      await a.do(`return /Start now and the computer/.test($('crp').textContent) && !btn('Start the match').disabled`),
    );
    await a.pic('1-alone');
    is('starts alone', await a.do(go));
    is('bats', await a.do(`return until(() => K.role === 'bat' && /Rohan/.test($('crb').textContent))`));
    await hit(a, 'hit', 0.9);
    is('the ball is played', await a.do(`return until(() => K.ball?.dead, 14000)`));
    // the other innings: the computer bats
    Object.assign(G(), { done: true, ph: 'after', till: 0 });
    is('then bowls', await a.do(`return until(() => X.G.inn === 1 && K.role === 'bowl', 14000)`));
    is('the board says who bats', await a.do(`return /Computer XI/.test($('crb').textContent)`));
    G().I[0].r = 99;
    await bowl(a);
    is(
      'its shot is known before you see it',
      await a.do(`await until(() => K.ball?.s, 6000); return K.T < K.ball.s.t || [K.T, K.ball.s.t]`),
    );
    await wait(700);
    await a.pic('2-computer-bats');
    is(
      'Asha takes over from the computer',
      await b.do(
        `K.ask(); await until(() => btn('Bring')); btn('Bring').click(); put({ team: 'Tansa' }); $('crp').querySelector('form').requestSubmit(); return until(() => X.G?.me && K.lock && K.role === 'bat' && X.G.ph === 'ready', 25000)`,
      ),
    );
    await b.pic('3-comes-in');
    await a.do(`K.ask(); return true`);
    await wait(200);
    await a.pic('4-leaving');
    is('leaves in the middle', await a.do(leave));
    is(
      'walks away',
      await a.do(`const x = P.x, z = P.z; key('KeyW', 'w'); await wait(900); C.keys.clear(); return Math.hypot(P.x - x, P.z - z) > 0.5`),
    );
    is('Asha plays on against the computer', await b.do(`return K.lock && X.G.st === 'play' && X.G.r.b === 0`));
    is(
      'Rohan is back',
      await a.do(
        `K.ask(); await until(() => btn('Bring')); btn('Bring').click(); put({ team: 'Hostel 5' }); $('crp').querySelector('form').requestSubmit(); return until(() => X.G?.me)`,
      ),
    );
    is('Rohan bowls', await a.do(`return until(() => K.role === 'bowl' && X.G.ph === 'ready', 25000)`));
    await bowl(a);
    await a.do(`return until(() => K.T > -0.5)`);
    is('and leaves with the ball on its way', await a.do(leave));
    is(
      'the match goes on',
      await b.do(`return (await until(() => X.G.r?.b === 0 && K.pitch.men.get(-1)?.u != null)) && K.lock && X.G.st === 'play'`),
    );
    await b.pic('5-replaced');
    is(
      'the computer bowls the next',
      await b.do(`await until(() => X.G.ph === 'ready', 16000); return until(() => K.ball && K.T > 0, 14000)`),
    );
    is('Rohan sees them play', await a.do(`return until(() => X.G && !X.G.me && X.G.st === 'play')`));
    // an error in the match ends cricket on that page, and nothing else
    is(
      'cricket breaks, the campus does not',
      await b.do(
        `K.pitch.begin = () => { throw new Error('on purpose'); }; await until(() => !K.lock); await wait(600); const x = P.x, z = P.z; key('KeyW', 'w'); await wait(900); C.keys.clear(); return C.people.on && !K.lock && !document.body.classList.contains('cricket') && $('crb').hidden && $('crk').hidden && Math.hypot(P.x - x, P.z - z) > 0.5`,
      ),
    );
  },
};
for (const k of only ? [only] : PARTS) await part(k, DO[k]);
for (const w of bad) console.log('WRONG ' + w);
console.log(bad.length ? `${bad.length} of ${n} wrong` : `Match fine: ${n} checks`);
process.exit(bad.length ? 1 : 0);
