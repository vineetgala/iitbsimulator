// Playing cricket with the others. The server (campus/cricket.mjs) decides; this file turns what it says into a match you can see, and your
// keys and thumbs into what it wants to know. pitch.js draws, teams.js is the panel with the teams, ball.mjs knows where the ball is.
//
// Time runs on the clock of the ball: 0 is when it leaves the hand. The striker sees it as it comes, everybody else LAG seconds later, so
// that a shot is always there before they have to draw it. Once the ball is hit the striker's clock falls back to that of the others.
import * as THREE from 'three';
import { ground, mobile } from './core.js';
import { sightAt, PLACES } from './inside.js';
import { GROUNDS, S, C, RUNUP, LAG, HOLD, NPC, STYLES, SHOTS, POWERS, at, when, meet, delivery, shot, rope, rim, men } from './ball.mjs';
import { keeperAt, spot, toWorld, toLocal, yawOf, fakes, ghosts, along as part, hand } from './ball.mjs';
import { makePitch, MARK, TEAM } from './pitch.js';
import { makeTeams, h, ov, clock, result } from './teams.js';
const { sin, cos, min, max, abs, hypot, PI } = Math,
  $ = (i) => document.getElementById(i),
  clamp = (v, a, b) => max(a, min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
const WAIT = { normal: 1500, special: 3700 }, // ms before the bowler may start
  SLOW = 15000,
  SWING = 0.5, // seconds a shot takes to look at
  END = C + 0.15,
  LANE = [1.15, -1.25]; // on which side the striker and the other one run
export function makeCricket({ scene, people, P, V, cam, life, along, sound, toast, setMode, foot, grab, release, clearKeys }) {
  if (!people.at) return null;
  const pitch = makePitch(scene, P),
    X = { G: null, list: null, near: -1, watching: 0 }, // what the panel shows
    send = (m) => people.send({ t: 'cr', ...m }),
    now = () => performance.now(),
    ids = new Map(); // number of somebody on campus: their number in the game
  let b = null, // the ball that is being played
    role = '',
    T = 0, // the clock of the ball
    Q = { u: 0, v: 0, y: 0, on: false }, // where it is
    inn = '',
    openAt = 0,
    tv = false,
    lunge = 0,
    guess = -1,
    power = null, // since when the bowler holds the button
    finger = null, // ... and with which finger
    off = null, // our clock minus that of the server, by the quickest message so far
    queued = null,
    showAt = 0, // the score waits for the third umpire
    sign = '',
    signT = 0,
    fell = null, // {e, t}: which stumps were hit
    triedAt = 0,
    checkT = 0,
    walked = false,
    lane = hand(0) - 0.25; // on which side of the stumps the bowler runs in, the ball is in the right hand
  const o_ = {}, // a place on the way of a ball, for a moment
    aim = { a: 0, L: 4, v: 0, turn: 0 }, // where the shot goes; where the ball lands
    bt = { u: C + 0.3, v: 0 }; // the bat
  const mine = () => X.G?.me && X.G.M.find((m) => m[0] === X.G.me),
    locked = () => {
      const m = mine();
      return !!m && !m[4] && /pick|play|mid/.test(X.G.st);
    },
    name = (n) =>
      X.G?.M.find((m) => m[0] === n)?.[2] || (n === NPC.keep ? 'the keeper' : n === NPC.bat || n === NPC.non ? 'The batter' : 'a fielder'),
    ground_ = () => GROUNDS[X.G.g],
    I = () => X.G?.I?.[X.G.inn],
    teamOf = (n) => X.G.M.find((m) => m[0] === n)?.[3] ?? (n === NPC.bat || n === NPC.non ? I().bat : 1 - I().bat);

  // ---- the panel
  const teams = makeTeams({
    box: $('crp'),
    state: X,
    send,
    opened() {
      clearKeys();
      release();
    },
    closed: () => foot() && grab(),
    watch(id) {
      look(id);
      tv = true;
    },
  });
  function look(id) {
    if (X.watching === id) return;
    X.watching = id;
    send({ do: 'look', id });
  }

  // ---- news from the server
  // a message that was held up on its way must not make the ball late
  const tune = (m) => {
    const d = now() - m.now;
    off = off == null || abs(d - off) > 3000 ? d : min(d, off + 1.5);
  };
  const HEAR = {
    list(m) {
      X.list = m;
      if (X.G?.me) X.G = null;
      // whoever stands at the ground sees the game that is on
      if (!m.L.some((g) => g.id === X.watching)) {
        X.watching = 0;
        clear();
        const g = m.L.find((g) => !g.pin && /pick|play|mid/.test(g.st));
        if (g) look(g.id);
      }
      teams.draw();
    },
    game(m) {
      if (!m.me && m.id !== X.watching) return; // it was on its way when we walked off
      tune(m);
      const was = X.G,
        t = now();
      if (m.till != null) m.tillAt = t + m.till;
      if (m.dl != null) m.dlAt = t + m.dl;
      X.G = m;
      if (m.me) X.watching = 0;
      ids.clear();
      for (const q of m.M) if (q[1]) ids.set(q[1], q[0]);
      if (m.ph === 'ready' || m.st !== 'play') b = null;
      if (m.ph === 'ready' && (was?.ph !== 'ready' || was.id !== m.id)) {
        openAt = t + max(0, WAIT[m.mode] - (SLOW - m.dl));
        guess = -1;
        fell = null;
        queued = null;
      }
      stage();
      if (was?.id !== m.id || was.st !== m.st || was.inn !== m.inn || (locked() && !walked)) turnOf(was, m);
      station();
      teams.draw();
    },
    bowl(m) {
      if (!X.G) return;
      tune(m);
      const D = delivery(m.d, m.on);
      b = {
        d: m.d,
        on: m.on,
        D,
        seed: m.seed,
        t0: m.now + m.in * 1000 + off,
        lag: role === 'bat' ? 0 : LAG,
        legs: 0,
        run: null,
        dive: {},
        thrown: [],
      };
      if (m.on.bowl === 'multi') b.fakes = fakes(m.d, m.on);
      T = -RUNUP - 1; // not the time of the last ball
      fell = null;
      power = queued = finger = null;
      Q.on = false;
      if (role === 'bowl') say_('');
    },
    bat({ s, npc }) {
      if (!b) return;
      strike(s);
      if (npc) b.npc = npc;
    },
    past({ npc }) {
      if (!b) return;
      b.hit = null;
      b.past = true;
      b.rope = rope(ground_(), b.D, short());
      if (npc) b.npc = npc;
    },
    held(m) {
      if (!b) return;
      b.held = m;
      b.home = b.got = null;
      if (m.n === X.G.me) {
        sound().hit(false);
        if (m.miss) banner('Dropped!', 'Butterfingers');
      }
    },
    throw(m) {
      if (b) b.home = m;
    },
    run(m) {
      if (!b) return;
      b.legs = m.legs;
      b.run = m.r;
      b.dive = {};
    },
    dive(m) {
      if (b) b.dive[m.n] = { ...m, k: b.run ? part(b.run, m.at) : 1 };
    },
    dead(m) {
      if (!b) return;
      b.dead = m;
      if (m.close) {
        showAt = now() + 2300;
        sign = 'third';
        signT = 2.3;
        banner('Third umpire', 'Was the bat in?', 2300);
        setTimeout(() => b?.dead === m && over(m), 2300);
      } else over(m);
    },
    pow({ side, x, by }) {
      const [n, t] = POWERS[side][x];
      banner(n, `${by < 0 ? 'Computer' : name(by)}: ${t}`, 2600);
    },
    guess(m) {
      guess = m.g;
    },
    no({ why }) {
      const t = teams.no(why);
      if (!teams.on) toast(`<strong>${t}</strong>`);
    },
    out({ why }) {
      const was = X.G?.me;
      X.G = null;
      X.watching = 0;
      clear();
      free();
      teams.draw();
      if (was && why !== 'closed')
        toast(
          {
            kick: '<strong>The captain took you out of the game</strong>There is room in others.',
            left: '<strong>You have left the game</strong>',
            away: '<strong>You were away too long</strong>The computer took your place. You can join again.',
            broke: '<strong>Something went wrong in your game</strong>It is closed. You can start a new one.',
            idle: '<strong>Your game is closed</strong>Nobody came for a while, and the ground was full.',
          }[why] || '',
        );
    },
  };
  function heard(m) {
    if (m.t === 'cr') HEAR[m.k]?.(m);
    else if (m.t === 'hi') {
      X.near = -1;
      X.watching = 0;
      X.list = off = null;
      checkT = 0;
    } else if (m.t === 'off') {
      if (locked()) toast('<strong>The line dropped</strong>Your place is kept for a minute.');
      X.G = X.list = null;
      X.near = -1;
      clear();
      free();
      teams.close();
    }
  }
  const short = () => ((b?.on || X.G?.on)?.bat === 'short' ? 0.7 : 1);
  // the shot, worked out here in the same way as on the server
  function strike(s) {
    b.s = s;
    b.hit = shot(ground_(), b.D, s, b.on);
    if (!b.hit) return;
    b.rope = rope(ground_(), b.hit.P, short());
    if (b.on.bat === 'holo') b.ghosts = ghosts(ground_(), b.hit);
  }
  function clear() {
    if (X.G && !X.G.me) X.G = null;
    b = null;
    stage();
  }
  function stage() {
    const g = X.G ? X.G.g : null;
    pitch.stage(g);
    if (life.folk) life.folk.match = g === 0; // the students who play there on other days make room
    for (const p of PLACES) if (p.away) p.away.visible = g !== 2; // and the volleyball net on the lawn of Hostel 2 comes down
  }
  // the ball is dead: what it was worth
  function over(m) {
    const by = m.by ? name(m.by) : '',
      bat = m.out ? name(m.out) : '';
    const [a, z] = {
      bowled: ['Bowled!', `${bat}, by ${by || 'the bowler'}`],
      caught: ['Caught!', `${bat}, by ${by}`],
      runout: ['Run out!', bat],
      stumped: ['Stumped!', bat],
      six: ['SIX!', 'Over the rope'],
      four: ['FOUR!', 'To the rope'],
      wide: ['Wide', ''],
      runs: [`${m.runs} run${m.runs > 1 ? 's' : ''}`, ''],
      bye: [`${m.runs} bye${m.runs > 1 ? 's' : ''}`, ''],
      dot: m.close ? ['Not out!', 'Just in time'] : ['No run', ''],
    }[m.why] || ['', ''];
    if (m.saved) banner('Not out!', `${a} But this team had a second life.`);
    else if (m.close && !m.out) banner('Not out!', m.runs ? `${m.runs} run${m.runs > 1 ? 's' : ''}` : 'Just in time');
    else banner(a, z, m.out || m.why === 'six' || m.why === 'four' ? 2600 : 1500);
    sign = { six: 'six', four: 'four', wide: 'wide', bye: 'bye' }[m.why] || (m.out ? (m.saved ? 'safe' : 'out') : m.close ? 'safe' : '');
    signT = 2.6;
    if (m.why === 'bowled') fell = { e: 1, t: b.D.tS };
    else if (m.why === 'runout' || m.why === 'stumped') fell = { e: m.e, t: b.home?.to ?? T };
    if (m.out || m.why === 'six' || m.why === 'four') sound().hit(true);
    if (guess >= 0) {
      const ok = m.won.includes(people.me.id);
      toast(
        ok
          ? `<strong>You called it!</strong>+${[1, 1, 3, 4][m.kind]} for you${X.G.mode === 'special' ? ' and your team' : ''}`
          : '<strong>Not this time</strong>',
        1700,
      );
    }
  }
  // a new stage of the match
  function turnOf(was, m) {
    const on = locked();
    if (on && !walked) {
      walked = true;
      teams.close();
      along.stop();
      if (!$('ask').hidden) along.shut(); // a card that would cover the buttons
      if (!foot() || P.on) setMode('walk');
      stats('start');
    } else if (!on && walked) free();
    if (m.st === 'pick') {
      if (on) teams.open();
    } else if (was?.st === 'pick') teams.close();
    if (m.st === 'play' && (was?.st !== 'play' || was.inn !== m.inn)) {
      const t = m.T[m.I[m.inn].bat].name;
      banner(
        m.inn ? `${t} need ${m.I[0].r + 1}` : `${t} bat first`,
        m.inn ? `in ${m.overs * 6} balls` : `${m.overs} over${m.overs > 1 ? 's' : ''} each`,
        3000,
      );
    }
    if (m.st === 'break' && was && was.st !== 'break') {
      banner(result(m), m.res?.name ? `Best player: ${m.res.name}` : '', 5000);
      tv = false;
      if (m.me) setTimeout(() => X.G?.st === 'break' && X.G.me && teams.open(), 3500);
    }
  }
  let stats = () => {};
  function free() {
    walked = false;
    tv = false;
    role = inn = '';
    lunge = 0;
    power = queued = finger = null;
    P.boost = 0;
    eye.on && V.from(450);
    eye.on = false;
  }

  // ---- your job, and where it is done
  const jobOf = (n) => {
    const r = X.G?.st === 'play' && X.G.r;
    if (!r) return '';
    return n === r.s ? 'bat' : n === r.o ? 'non' : n === r.b ? 'bowl' : n === r.w ? 'keep' : r.out.includes(n) ? 'field' : 'wait';
  };
  function station() {
    const G = X.G,
      j = locked() ? jobOf(G.me) : '',
      i = `${G.id}/${G.nr}/${G.inn}`;
    if (!j || (j === role && i === inn)) return void (role = j && role);
    const was = role;
    role = j;
    inn = i;
    lunge = 0;
    tv = j === 'wait';
    const g = ground_(),
      st = G.M.find((m) => m[0] === G.r.b)?.[5] || 'medium',
      [u, v] = {
        bat: () => [C + 0.3, 0.45],
        non: () => [-END, LANE[1]],
        bowl: () => [-MARK, lane],
        keep: () => keeperAt(g, st),
        field: () => spot(g, G.r.out.indexOf(G.me)),
        wait: () => outside(g),
      }[j]();
    if (!foot() || P.on) setMode('walk'); // on a cycle again since the match began
    go(g, u, v, 0, 0);
    if (j === 'bat') Object.assign(bt, { u: C + 0.3, v: 0 });
    if (was !== j) hint();
  }
  // how many metres you are beyond the rope
  const beyond = (g) => (rim(g, ...toLocal(g, P.x, P.z)) - 1) * min(g.ru, g.rv);
  // a place out there where nothing is in the way
  function outside(g) {
    for (let i = 0; i < 24; i++) {
      const a = PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.26,
        u = cos(a) * (g.ru + 4),
        v = sin(a) * (g.rv + 4),
        [x, z] = toWorld(g, u, v);
      if (P.room(x, z, 1) === 11 && !P.near(x, z, 0.6)) return [u, v];
    }
    return [0, g.rv * 0.95];
  }
  function go(g, u, v, lu, lv) {
    const [x, z] = toWorld(g, u, v);
    if (!eye.on) V.from(450);
    P.place(x, z, null, { x, z, y: ground(x, z) + 0.03, yaw: yawOf(g, lu - u, lv - v) });
    P.cp = 0.2;
  }
  // the menu: over to a ground
  function visit(i = X.G?.me ? X.G.g : max(0, X.near)) {
    if (!foot() || P.on) setMode('walk');
    if (locked()) return;
    const g = GROUNDS[i];
    if (beyond(g) > 16) go(g, ...outside(g), 0, 0);
    checkT = 0;
    ask();
  }
  function ask() {
    if (!people.on) return void toast('<strong>Cricket needs the campus server</strong>You are not connected to it right now.');
    teams.open();
  }

  // ---- what happens to the ball
  const path = () => (b.hit && T >= b.hit.t ? b.hit.P : b.D),
    live = () => b && !b.dead && T > -RUNUP - 1,
    loose = () => !!b && ((b.hit && T >= b.hit.t) || b.past), // off the bat or past it
    // both are in: a dive from too far away takes longer than running on
    ends = () => max(b.run.b, ...Object.values(b.dive).map((d) => d.to)),
    // when a player of the computer gets the ball. The server says so a moment later, and until then it must not fly on through them
    stop = () => {
      if (b.npc && loose()) return b.npc.t;
      if (b.hit) return Infinity;
      if (b.D.bowled) return b.D.tS + 0.03;
      if (X.G.r?.w !== 0) return Infinity;
      const t = when(b.D, keeperAt(ground_(), b.d.st)[0]);
      return abs(at(b.D, t, o_).v) < 2.4 ? t : Infinity;
    },
    sprint = () => ((b?.on || X.G?.on)?.bowl === 'sprint' ? 1.4 : 1);
  const round = () => (b ? b.d.round : X.G?.r && X.G.M.find((m) => m[0] === X.G.r.b)?.[13]);
  function clockwork(dt) {
    lane = mix(lane, hand(round()) - 0.25, min(1, dt * 7));
    if (!b) return;
    if (loose() && b.lag < LAG) b.lag = min(LAG, b.lag + dt * 0.25);
    T = (now() - b.t0) / 1000 - b.lag;
    const r = b.run;
    if (r && T >= ends() && !(b.home && b.home.to < ends())) {
      if (r.dir > 0) b.legs++;
      b.run = null;
      b.dive = {};
    }
    if (b.hit && T >= b.hit.t && !b.heard) {
      b.heard = 1;
      sound().hit(b.hit.q > 0.6);
    }
  }
  const who = (n) => {
    if (n === X.G.me) return [P.x, P.z];
    if (n < 0) {
      const m = pitch.men.get(n);
      return m?.u != null ? toWorld(ground_(), m.u, m.v) : null;
    }
    for (const [id, k] of ids)
      if (k === n) {
        const o = people.get(id);
        return o?.g?.visible ? [o.g.position.x, o.g.position.z] : null;
      }
    return null;
  };
  function follow() {
    Q.on = false;
    if (!b || T < -RUNUP) return;
    const g = ground_(),
      hd = b.held,
      hm = b.home;
    Q.on = true;
    if (T < 0) {
      const [u, v] = runup();
      Q.u = u + 0.25;
      Q.v = v + 0.25;
      Q.y = mix(1.05, 2.05, ss(-0.25, 0, T));
    } else if (hd && T >= hd.at) {
      if (hm && T >= hm.at) {
        const k = clamp((T - hm.at) / max(0.05, hm.to - hm.at), 0, 1),
          d = hypot(hm.u - hm.e * S, hm.v);
        Q.u = mix(hm.u, hm.e * S, k);
        Q.v = mix(hm.v, 0, k);
        Q.y = mix(1.5, 0.45, k) + min(4, d * 0.07) * 4 * k * (1 - k) * 0.6;
      } else {
        const w = who(hd.n),
          q = w ? toLocal(g, ...w) : [hd.u, hd.v];
        [Q.u, Q.v] = hd.miss && T < hd.at + 0.8 ? [hd.u, hd.v] : q;
        Q.y = hd.miss ? max(0.05, 1.3 - 4.9 * (T - hd.at) ** 2) : 1.15;
      }
    } else at(path(), min(T, stop(), b.got != null && T < b.got + 0.6 ? b.got : Infinity), Q);
  }
  function runup() {
    const k = b ? clamp((T + RUNUP) / RUNUP, 0, 1) ** 1.2 : 0;
    return [mix(-MARK, -C - 0.1, k) + (b ? 1.7 * ss(0, 0.7, T) : 0), lane];
  }
  // the two between the wickets. i: 0 the striker, 1 the other one. Null until they have started
  function runner(i) {
    if (!b || (!b.run && !b.legs)) return i ? { u: -END, v: LANE[1], to: 1, k: 0 } : null;
    const r = b.run,
      e = (i ? -1 : 1) * (b.legs % 2 ? -1 : 1),
      n = i ? X.G.r.o || NPC.non : X.G.r.s || NPC.bat,
      d = b.dive[n],
      u0 = !i && !b.legs ? bt0() : e * END;
    let k = r ? part(r, T) : 0;
    if (r && d && T > d.at) k = mix(d.k, 1, clamp((T - d.at) / max(0.05, d.to - d.at), 0, 1));
    return {
      u: mix(u0, -e * END, k),
      v: !i && !b.legs ? mix(0.45, LANE[0], min(1, k * 5)) : LANE[i],
      to: r ? -e * r.dir : -e,
      k,
      go: !!r && k < 1,
      dive: d,
    };
  }
  const bt0 = () => b.s?.u ?? END;

  // ---- people: the same poses for you, for the others and for those of the computer
  const POSE = pitch.POSE;
  const nr = (n) => (n === (X.G.r.s || NPC.bat) ? 0 : n === (X.G.r.o || NPC.non) ? 1 : -1);
  function pose(n, p, u, v, t) {
    const r = X.G.r,
      i = nr(n),
      on = b?.on || X.G.on || {};
    if (i >= 0) {
      pitch.bats[i].k = i ? 1 : on.bat === 'monster' ? 1.8 : on.bowl === 'tiny' ? 0.55 : 1;
      const w = runner(i);
      if (w?.dive && T > w.dive.at && T < w.dive.at + 1.1) return POSE.dive(p, (T - w.dive.at) / 1.1);
      const s = b?.s && T >= b.s.t ? (T - b.s.t) / SWING : null;
      if (i === 0 && !b?.legs && !b?.run && (s != null ? s < 1 : !loose())) return POSE.bat(p, 0, t, s, b?.s?.k);
      return POSE.carry(p, i);
    }
    if (n === (r.b || NPC.bowl) && b && T < 0.4) return POSE.bowl(p, (T + 0.5) / 0.9);
    if (!b) return n === (r.w || NPC.keep) ? POSE.ready(p, 0.9) : undefined;
    const hd = b.held;
    if (hd && T >= hd.at && hd.n === n) {
      if (b.home && T > b.home.at - 0.2) return POSE.bowl(p, (T - b.home.at + 0.3) / 0.6);
      return POSE.hands(p, 1, 1.15);
    }
    if (Q.on && T > 0 && !hd) {
      const d = hypot(Q.u - u, Q.v - v);
      if (d < 4 && (loose() || n === (r.w || NPC.keep))) return POSE.hands(p, 1.3 - d / 4, Q.y);
    }
    if (n === (r.w || NPC.keep) && !loose()) POSE.ready(p, 0.9);
  }
  // people.js asks before it draws somebody: where they are while they run in or between the wickets
  function bend(o, s) {
    const n = ids.get(o.id);
    if (!n || !b || X.G.st !== 'play' || !X.G.r) return;
    const g = ground_(),
      i = nr(n);
    let q = null,
      w = 1;
    if (n === X.G.r.b && T < 1) {
      q = { u: runup()[0], v: runup()[1], to: 1, go: T > -RUNUP && T < 0.4 };
      w = 1 - ss(0.35, 1, T);
    } else if (i >= 0 && (b.run || b.legs)) q = runner(i);
    if (!q) return;
    const [x, z] = toWorld(g, q.u, q.v);
    if (hypot(x - s.x, z - s.z) > 25) return;
    s.x = mix(s.x, x, w);
    s.z = mix(s.z, z, w);
    if (w === 1) {
      s.yaw = yawOf(g, q.to, 0);
      s.v = q.go ? 5.5 : 0;
    }
  }
  // ... and after, for what their arms do
  function dress(o, s, t) {
    const n = ids.get(o.id);
    if (!n || !X.G) return;
    const m = X.G.M.find((m) => m[0] === n);
    if (m[4] || !/play|mid|pick/.test(X.G.st)) return;
    pitch.ring(s.x, s.y, s.z, m[3], false);
    POSE.level(o.p);
    if (X.G.r) pose(n, o.p, ...toLocal(ground_(), s.x, s.z), t);
  }

  // ---- you
  const eye = { on: false, e: new THREE.Vector3(), k: new THREE.Vector3() },
    E = new THREE.Vector3(),
    K = new THREE.Vector3(),
    V3 = new THREE.Vector3();
  function shoot(dt, eu, ev, ey, lu, lv, ly, rate = 6) {
    const g = ground_(),
      [ex, ez] = toWorld(g, eu, ev),
      [kx, kz] = toWorld(g, lu, lv);
    E.set(ex, ground(ex, ez) + ey, ez);
    K.set(kx, ground(kx, kz) + ly, kz);
    // not into a hostel: as far from the picture's middle as nothing is in between
    const n = Math.ceil(E.distanceTo(K) / 0.4);
    for (let i = Math.ceil(n * 0.3); i <= n; i++) {
      V3.lerpVectors(K, E, i / n);
      if (!sightAt(V3.x, V3.y, V3.z)) continue;
      E.lerpVectors(K, E, (i - 2) / n);
      break;
    }
    if (!eye.on) {
      V.from(500);
      eye.on = true;
      eye.e.copy(E);
      eye.k.copy(K);
    }
    eye.e.lerp(E, min(1, dt * rate));
    eye.k.lerp(K, min(1, dt * rate));
    cam.position.copy(eye.e);
    cam.up.set(0, 1, 0);
    cam.lookAt(eye.k);
  }
  const fixed = () => role === 'bat' || role === 'non' || (role === 'bowl' && (!b || T < 0.35));
  // one step for you, if the game has you at a fixed place or shows you the TV picture. ix right, iz ahead, lr the arrow keys
  function frame(dt, ix, iz, lr) {
    const G = X.G;
    if (G?.st !== 'play' || !G.r) return drop();
    const g = ground_(),
      kick = b && (b.dead || loose()) && Q.on;
    if (role && fixed()) {
      let u, v, lu, lv;
      if (role === 'bowl') {
        if (!b) {
          aim.L = clamp(aim.L - iz * dt * 3.4, 1.5, 9);
          aim.v = clamp(aim.v + (ix + lr) * dt * 1.5, -1.6, 1.6);
        }
        [u, v] = runup();
        [lu, lv] = [u + 1, v];
      } else {
        const i = role === 'bat' ? 0 : 1,
          r = runner(i);
        if (!i && !r) {
          if (!loose()) {
            const calm = (x) => (abs(x) < 0.25 ? 0 : x); // a thumb that only rests on the stick
            bt.v = clamp(bt.v - calm(ix) * dt * 1.8, -1.6, 1.6);
            bt.u = clamp(bt.u - calm(iz) * dt * 1.8, 4.9, S - 0.4);
          }
          aim.a = clamp(aim.a + lr * dt * 1.9, -3.1, 3.1);
          [u, v] = [bt.u, bt.v + 0.45];
          [lu, lv] = loose() && !(b.s && T < b.s.t + SWING) ? [-S, 0] : [u, v - 1];
        } else {
          [u, v] = [r.u, r.v];
          [lu, lv] = [u + r.to, v];
        }
      }
      const [x, z] = toWorld(g, u, v),
        sp = hypot(x - P.x, z - P.z) / max(dt, 1e-3);
      P.x = x;
      P.z = z;
      const to = yawOf(g, lu - u, lv - v);
      P.yaw += V.wrap(to - P.yaw) * min(1, dt * 12);
      P.v = 0;
      P.step(dt, 0, 0, false, false, P.cy);
      P.v = min(8, sp); // what the others are told
      P.hide(false);
      if (role === 'bowl') shoot(dt, max(u - 4.6, 0.6 - g.ru), v + (round() ? -1 : 1), 3.4, 0, 0, -0.9);
      else if (role === 'bat') {
        if (kick) shoot(dt, S + 5, -0.8, 4.6, Q.u, Q.v, Q.y * 0.7 + 0.4, 4);
        else shoot(dt, S + 4.1, bt.v * 0.5 - 0.75, 2.8, 1, -0.1, -0.35);
      } else if (kick) shoot(dt, -S - 6, -2.2, 4.4, Q.u, Q.v, Q.y * 0.7 + 0.4, 4);
      else shoot(dt, -S - 4.5, -2.6, 2.8, S, 0, 0.8);
      P.cy = P.yaw; // so that you look the right way when you are free again
      return true;
    }
    if (tv && (role === 'wait' || !role)) {
      P.step(dt, 0, 0, false, false, P.cy);
      const far = -min(30, g.ru + 1);
      shoot(dt, far, g.ru < 30 ? 3 : 2, 3.4 - far * 0.24, kick ? Q.u : 1, kick ? Q.v : 0, 0.6, 3.5);
      P.hide(false);
      return true;
    }
    return drop();
  }
  function drop() {
    if (eye.on) {
      eye.on = false;
      V.from(500);
      if (locked() && role === 'bowl') P.cp = 0.2;
    }
    return false;
  }
  // a dive in the field: forward, then a moment on the grass. main.js walks you like this
  function lead() {
    if (lunge <= 0) return null;
    return lunge > 0.65 ? { view: P.yaw, run: 1 } : { stop: 1 };
  }
  const fielding = () => role === 'keep' || role === 'field' || (role === 'bowl' && !fixed());
  // the ball is in reach: it is yours. Catching and stopping is a matter of being there
  function reach() {
    if (!fielding() || !live() || b.home || (b.held && !(b.held.n < 0 && T < b.held.at)) || now() - triedAt < 120) return;
    if ((b.rope && T > b.rope.t) || T > stop()) return;
    if (b.hit ? T < b.hit.t + 0.13 : T < b.D.tS || b.D.bowled) return;
    const [u, v] = toLocal(ground_(), P.x, P.z),
      dv = lunge > 0.3,
      far = (dv ? 2.7 : 1.5) * (b.on.bowl === 'hands' ? 1.9 : 1),
      q = at(path(), T, o_);
    if (hypot(q.u - u, q.v - v) > far || q.y > (dv ? 2.7 : 2.35)) return;
    triedAt = now();
    b.got ??= T; // it stays in your hands while the server looks at it
    send({ do: 'take', at: T, x: P.x, z: P.z, ...(dv && { dive: 1 }) });
  }

  // ---- buttons: the same ones for thumbs and for keys
  const holding = () => live() && b.held?.n === X.G.me && T >= b.held.at && !b.home && !b.held.c,
    canRun = () => live() && loose() && !b.held?.c && !(b.home && T >= b.home.to);
  function buttons() {
    const G = X.G,
      L = [];
    if (G?.st !== 'play' || !G.r) return L;
    const add = (id, key, t, go, o = {}) => L.push({ id, key, t, go, ...o }),
      pows = (k) => {
        const T_ = G.T[mine()[3]];
        if (!T_.pw || b) return;
        T_.pw[k].forEach(([x, left], i) =>
          add('p' + x, 'Digit' + (i + 4), POWERS[k][x][0], () => send({ do: 'pow', x }), {
            cls: 'pw',
            off: !left || !!G.on[k],
            on: G.on[k] === x,
            title: POWERS[k][x][1],
          }),
        );
      };
    if (role === 'bat') {
      pows('bat');
      if (!loose()) {
        const swing = (k) => () => {
          if (!b || b.s || b.past || T < -0.5 || T > b.D.tS + 0.25) return;
          const s = { t: T, k, a: clamp(aim.a, -SHOTS[k].far, SHOTS[k].far), u: bt.u, v: bt.v };
          strike(s);
          send({ do: 'bat', at: s.t, s: k, a: s.a, u: s.u, v: s.v });
        };
        const off = !b || !!b.s;
        add('fancy', 'KeyQ', 'Fancy', swing('fancy'), { off });
        add('loft', 'KeyE', 'Loft', swing('loft'), { off });
        add('hit', 'Space', 'Hit', swing('hit'), { off, cls: 'big', click: 1 });
      } else if (canRun()) {
        if (b.run?.dir > 0) {
          add('back', 'KeyQ', 'Go back', () => send({ do: 'back', at: T }));
          add('dive', 'KeyE', 'Dive', () => send({ do: 'dive', at: T }), { off: !!b.dive[G.me] });
        }
        add('run', 'Space', b.legs ? 'Run again' : 'Run', () => send({ do: 'run', at: T }), {
          cls: 'big',
          click: 1,
          off: !!b.run && ends() - T > 0.15,
        });
      }
    } else if (role === 'non') {
      if (b?.run && canRun()) add('dive', 'KeyE', 'Dive', () => send({ do: 'dive', at: T }), { cls: 'big', off: !!b.dive[G.me] });
    } else if (role === 'bowl' && !b) {
      const st = mine()[5];
      Object.entries(STYLES).forEach(([k, s], i) =>
        add('s' + k, 'Digit' + (i + 1), s.n, () => send({ do: 'style', st: k }), { cls: 'st', on: st === k }),
      );
      add('round', 'KeyF', 'Round the wicket', () => send({ do: 'round', on: mine()[13] ? 0 : 1 }), {
        cls: 'st',
        on: !!mine()[13],
        title: 'From the other side of the stumps',
      });
      pows('bowl');
      add('left', 'KeyQ', STYLES[st].turns[0], () => (aim.turn = aim.turn === -1 ? 0 : -1), { on: aim.turn === -1 });
      add('right', 'KeyE', STYLES[st].turns[2], () => (aim.turn = aim.turn === 1 ? 0 : 1), { on: aim.turn === 1 });
      add('bowl', 'Space', mobile ? 'Hold to bowl' : 'Hold for pace', () => (power ??= now()), { cls: 'big', click: 1, off: !!queued });
    } else if (fielding()) {
      if (holding()) {
        add('t-', 'KeyQ', 'To the bowler', () => send({ do: 'throw', at: T, e: -1 }), { cls: 'big' });
        add('t+', 'KeyE', 'To the keeper', () => send({ do: 'throw', at: T, e: 1 }), { cls: 'big' });
      } else if (live() && T > 0 && !b.held) add('lunge', 'Space', 'Dive', () => lunge <= 0 && (lunge = 1), { cls: 'big', click: 1 });
    } else if (role !== 'bowl') {
      if (!b || T < 0)
        ['Dot ball', 'Runs', '4 or 6', 'Wicket'].forEach((t, i) =>
          add('g' + i, 'Digit' + (i + 1), t, () => send({ do: 'guess', g: i }), { on: guess === i }),
        );
      add('tv', 'KeyC', tv ? 'Walk around' : 'TV view', () => (tv = !tv), { cls: 'st' });
    }
    return L;
  }
  // the bowler lets go
  function letGo(e) {
    if (power == null || (finger != null && e?.pointerId != null && e.pointerId !== finger)) return; // the other thumb, which aims
    finger = null;
    queued = { L: aim.L, v: aim.v, turn: aim.turn, pace: pace() };
    power = null;
  }
  const pace = () => {
    const k = ((now() - power) / 900) % 2;
    return k > 1 ? 2 - k : k;
  };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  addEventListener('blur', letGo);
  addEventListener('keyup', (e) => e.code === 'Space' && letGo());
  let shown = [];
  const label = { Space: 'Space', Digit: '' },
    keyName = (k) => label[k] || k.replace(/Key|Digit/, '');
  function press(f) {
    const q = shown.find(f);
    if (!q) return false;
    if (!q.off) q.go();
    return true;
  }
  // whoever only passes by has their keys for walking; the buttons are there to be clicked
  const keyed = () => locked() || tv;
  const playing = () => locked() && X.G.st === 'play';
  // true: that key belongs to the game
  function key(e) {
    if (teams.on) {
      if (e.key !== 'Escape') return false;
      teams.close();
      return true;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Escape') return false;
    if (e.code === 'KeyT' && (X.near >= 0 || X.G?.me)) return (e.repeat || ask(), true);
    const hit = keyed() && shown.some((q) => q.key === e.code);
    if (hit) return (e.repeat || press((q) => q.key === e.code), true);
    // those that would take you off the pitch, and those that are ready again in a moment
    return locked() && /^(Digit\d|KeyC|KeyE|KeyQ|KeyF|Space)$/.test(e.code);
  }
  // a click into the picture is the big button
  const click = () => playing() && !teams.on && (press((q) => q.click), true);
  // the mouse or a finger: the bowler and the batter aim with it. True: it was used up
  function turn(dx, dy) {
    if (!playing() || teams.on || !fixed() || role === 'non') return false;
    if (role === 'bowl') {
      if (!b) {
        aim.v = clamp(aim.v + dx * 1.1, -1.6, 1.6);
        aim.L = clamp(aim.L + dy * 3, 1.5, 9);
      }
    } else aim.a = clamp(aim.a + dx * (mobile ? 2.6 : 1.15), -3.1, 3.1); // a thumb has little room
    return true;
  }

  // ---- what stands on the screen
  const bar = $('crb'),
    row = $('crk'),
    big = $('crm'),
    tip = $('crh');
  let bigT = 0,
    barWas = '',
    rowWas = '',
    tipWas = '',
    tipT = 0;
  function banner(a, z = '', ms = 1900) {
    if (!a) return;
    big.replaceChildren(h('b', { text: a }), ...(z ? [h('span', { text: z })] : []));
    big.hidden = false;
    big.classList.remove('in');
    void big.offsetWidth; // so that it pops up again
    big.classList.add('in');
    bigT = now() + ms;
  }
  const say_ = (t) => {
    if (t === tipWas) return;
    tipWas = tip.textContent = t;
    tip.hidden = !t;
  };
  function hint() {
    tipT = now() + 14000;
  }
  function tips() {
    const G = X.G;
    if (!playing()) return !G?.me && tv ? 'Watching. Press the scoreboard to join a game.' : '';
    if (role === 'bat' && !b)
      return mobile
        ? 'You bat. Stick to move, slide anywhere else to aim.'
        : 'You bat. A and D to move, the mouse to aim, then press as the ring closes.';
    if (role === 'bat' && !loose()) return `${STYLES[b.d.st].n}. ${STYLES[b.d.st].turns[b.d.turn + 1]}`;
    if (role === 'bowl' && !b) {
      const s = Math.ceil((G.dlAt - now()) / 1000);
      return s < 6
        ? `Bowl! ${max(0, s)}`
        : mobile
          ? 'Slide to say where it lands. Hold the button for pace.'
          : 'Mouse or W A S D: where it lands. Hold for pace, let go to bowl.';
    }
    if (holding()) return `Throw it! ${max(0, Math.ceil(b.held.at + HOLD - T))}`;
    if (now() > tipT) return '';
    return (
      {
        non: 'You run when the striker calls.',
        keep: 'You keep. The light line shows where the ball goes: stand in its way.',
        field: mobile
          ? 'You field. Stand where you like, run to the ball.'
          : 'You field. Stand where you like. Shift to run, Space to dive.',
        wait: 'Your turn to bat comes. Until then guess the next ball.',
      }[role] || ''
    );
  }
  function board() {
    const G = X.G;
    if (!G || G.st === 'lobby') {
      const L = X.list?.L || [];
      if (G?.me) return [['Cricket'], [G.T.map((T) => T.name || '?').join(' v ')], ['Ready to start']];
      if (X.near < 0) return null;
      const on = L.filter((g) => g.S);
      return [
        ['Cricket'],
        [
          on.length
            ? on
                .map((g) => `${g.T[g.S.at(-1)[0]][0]} ${g.S.at(-1)[1]}/${g.S.at(-1)[2]}`)
                .slice(0, 2)
                .join(', ')
            : L.length
              ? L.map((g) => g.T[0][0] || g.T[1][0])
                  .slice(0, 2)
                  .join(', ')
              : GROUNDS[X.near].n,
        ],
        [L.length ? (L.length > 1 ? `${L.length} games. Join one` : 'Join or watch') : 'Start a game'],
      ];
    }
    if (G.st === 'break')
      return [
        ['Break'],
        [G.T.map((T) => T.name || '?').join(' v ')],
        [G.T.every((T) => T.cap) ? `Next match in ${clock(max(0, G.tillAt - now()))}` : 'Play again?'],
      ];
    if (G.st === 'pick') return [['Cricket'], [G.T.map((T) => T.name).join(' v ')], ['Picking powers']];
    const J = I(),
      need = G.inn ? G.I[0].r + 1 - J.r : 0,
      left = G.overs * 6 - J.b,
      r = G.r,
      two =
        r &&
        [r.s, r.o]
          .map((n, i) => G.M.find((m) => m[0] === n && n))
          .map((m, i) => (m ? `${m[2]}${i ? '' : '*'} ${m[6]} (${m[7]})` : i ? '' : 'Computer*'));
    return [
      [`${G.T[J.bat].name} ${J.r}/${J.w}`, 't' + J.bat],
      [`${ov(J.b)} of ${G.overs}${G.inn ? (need > 0 ? ` · ${need} to win off ${left}` : ' · won') : ''}`],
      G.st === 'mid' ? [`Innings over. ${G.T[1 - J.bat].name} need ${J.r + 1}`] : [two?.filter(Boolean).join(' · ') || ''],
      ['', '', J.over.slice(-8)],
    ];
  }
  function screen() {
    if (now() > showAt || !X.G) {
      const L = teams.on ? null : board(),
        k = JSON.stringify(L);
      if (k !== barWas) {
        barWas = k;
        bar.hidden = !L;
        if (L)
          bar.replaceChildren(
            ...L.map(([t, c, balls], i) =>
              balls
                ? h(
                    'span',
                    { cls: 'balls' },
                    balls.map((x) => h('i', { text: x, cls: x === 'W' ? 'w' : /[46]/.test(x) ? 'f' : '' })),
                  )
                : h(i ? 'span' : 'b', { text: t, cls: c || '' }),
            ),
          );
      }
    }
    if (bigT && now() > bigT) ((bigT = 0), (big.hidden = true));
    shown = teams.on || (!locked() && X.near < 0) ? [] : buttons();
    const k = JSON.stringify([keyed(), ...shown.map((q) => [q.id, q.t, !!q.off, !!q.on])]);
    if (k !== rowWas) {
      rowWas = k;
      row.hidden = !shown.length;
      row.replaceChildren(
        ...['pw', 'st', ''].map((c) =>
          h(
            'div',
            { cls: 'r' + c },
            shown
              .filter((q) => (c ? q.cls === c : q.cls !== 'pw' && q.cls !== 'st'))
              .map((q) =>
                h(
                  'button',
                  {
                    type: 'button',
                    cls: q.cls || '',
                    title: q.title || '',
                    'aria-disabled': !!q.off,
                    'aria-pressed': !!q.on,
                    onpointerdown: (e) => {
                      e.preventDefault();
                      const held = power;
                      press((x) => x.id === q.id);
                      if (held == null && power != null) finger = e.pointerId;
                    },
                    // from a keyboard or a screen reader, where no pointer comes first
                    onclick: (e) => e.detail || press((x) => x.id === q.id),
                  },
                  keyed() && h('kbd', { text: keyName(q.key) }),
                  q.t,
                ),
              ),
          ),
        ),
      );
    }
    const m = $('crq');
    m.hidden = power == null && !queued;
    if (!m.hidden) m.firstElementChild.style.width = `${(queued ? queued.pace : pace()) * 100}%`;
    say_(teams.on ? '' : tips());
    document.body.classList.toggle('cricket', playing() || (tv && !!X.G));
    document.body.classList.toggle('ground', !bar.hidden);
  }
  bar.onclick = () => {
    if (teams.on) teams.close();
    else ask();
  };

  // ---- before the others are drawn: the clock, and where the ball is
  function begin(dt) {
    pitch.begin();
    clockwork(dt);
    if (X.G) follow();
    lunge = max(0, lunge - dt);
    if ((checkT -= dt) < 0 && people.on) {
      checkT = 0.5;
      // in the air, on the bus or over the map you are at no ground
      const i = locked() ? X.G.g : foot() ? GROUNDS.findIndex((g) => beyond(g) < (g.id === X.near ? 26 : 16)) : -1;
      if (i !== X.near) {
        X.near = i;
        send({ do: 'near', g: i });
        if (i < 0) {
          X.list = null;
          X.watching = 0;
          tv = false;
          drop();
          if (!X.G?.me) clear();
        }
        teams.draw();
      }
    }
    if (queued && now() > openAt && !b) {
      send({ do: 'bowl', ...queued });
      openAt = now() + 1500; // once more, should it get lost
    }
  }
  // ---- and after you have moved
  function tick(dt, t) {
    const G = X.G;
    teams.tick();
    P.boost = lunge > 0.65 ? 1.25 : fielding() ? sprint() : 0;
    if (G?.st === 'play' && G.r) {
      const g = ground_(),
        me = mine();
      if (locked() && foot()) {
        const [u, v] = toLocal(g, P.x, P.z),
          k = rim(g, u, v);
        if (fielding() && k > 1.35) [P.x, P.z] = toWorld(g, (u * 1.35) / k, (v * 1.35) / k); // no further than that
        reach();
        pitch.ring(P.x, P.y, P.z, me[3], true);
        if (lunge > 0) POSE.dive(P.pp, 1 - lunge);
        else pose(G.me, P.pp, u, v, t);
      }
      // nobody needs them drawn from the other end of the campus
      if (hypot(cam.position.x - g.x, cam.position.z - g.z) < 200) {
        npcs(g, dt, t);
        draw(g, dt, t);
      } else hideBalls();
    } else hideBalls();
    if (signT > 0 && (signT -= dt) <= 0) sign = '';
    screen();
    pitch.end();
  }
  function hideBalls() {
    for (let i = 0; i < 5; i++) pitch.ball(i, 0, 0, 0, cam, false);
    pitch.path(null);
    pitch.fire.visible = pitch.land.visible = pitch.timing.visible = pitch.aim.visible = false;
    for (const m of pitch.marks) m.visible = false;
    if (pitch.G) (pitch.stumps(false, 0, null), pitch.short(1));
  }
  function npcs(g, dt, t) {
    const r = X.G.r,
      on = b?.on || X.G.on || {},
      M = men(g, on),
      st = X.G.M.find((m) => m[0] === r.b)?.[5] || b?.d.st || 'medium',
      put = (n, hu, hv, lu, lv, exact) => {
        const m = pitch.men.get(n);
        let u = hu,
          v = hv;
        if (!exact && m?.u != null) {
          const d = hypot(hu - m.u, hv - m.v),
            s = min(1, (5 * dt) / max(d, 1e-6));
          u = m.u + (hu - m.u) * s;
          v = m.v + (hv - m.v) * s;
        }
        const w = pitch.stand(n, u, v, lu, lv, dt, t, cam, (p) => (n === 'ump' ? sign && POSE.umpire(p, sign, t) : pose(n, p, u, v, t)));
        if (w && n !== 'ump' && w.g.position.distanceTo(cam.position) < 80)
          pitch.ring(w.g.position.x, w.g.position.y, w.g.position.z, teamOf(n), false);
      },
      field = (n, hu, hv) => {
        const c = b?.npc,
          lu = Q.on ? Q.u : S,
          lv = Q.on ? Q.v : 0;
        if (c?.n === n && loose()) {
          const t0 = (b.hit ? b.hit.t : b.D.tS) + M.react,
            k = clamp((T - t0) / max(0.05, c.t - t0), 0, 1);
          return put(n, mix(hu, c.to[0], k), mix(hv, c.to[1], k), lu, lv, k < 1);
        }
        if (b?.held?.n === n && T >= b.held.at - 0.4) return put(n, b.held.u, b.held.v, lu, lv);
        put(n, hu, hv, lu, lv);
      };
    if (!r.b) {
      if (b && T < 0.7) put(NPC.bowl, ...runup(), S, 0, true);
      else if (b) field(NPC.bowl, -C + 2.5, 0);
      else put(NPC.bowl, -MARK, lane, S, 0);
    }
    if (!r.w) field(NPC.keep, ...keeperAt(g, st));
    for (let i = 0; i < r.np; i++) field(NPC.out - i, ...spot(g, r.out.length + i));
    for (const i of [0, 1]) {
      if (i ? r.o : r.s) continue;
      const w = runner(i),
        n = i ? NPC.non : NPC.bat;
      if (w) put(n, w.u, w.v, w.u + w.to, w.v, w.go);
      else put(n, C + 0.3, (b?.s?.v ?? 0) + 0.45, C + 0.3, -5);
    }
    put('ump', -S - 2.2, round() ? -0.75 : 0.9, S, 0); // out of the bowler's way
  }
  function draw(g, dt, t) {
    const on = b?.on || X.G.on || {},
      e = role === 'bat';
    pitch.short(short());
    pitch.stumps(on.bowl === 'giant', fell?.e, fell ? T - fell.t : null);
    // ---- the ball. Those that are not real look just the same
    const gone = e && on.bowl === 'vanish' && b && !b.hit && T > b.D.tb * 0.7 && T < b.D.tS;
    pitch.ball(0, Q.u, Q.v, Q.y, cam, Q.on && !gone);
    for (let i = 1; i < 5; i++) {
      const f = b?.fakes?.[i - 1],
        G_ = b?.ghosts?.[i - 1];
      if (f && T > 0 && T < b.D.tb + 0.1) (at(f, T, o_), pitch.ball(i, o_.u, o_.v, o_.y, cam));
      else if (G_ && T > b.hit.t && !b.held && !b.dead) (at(G_, T, o_), pitch.ball(i, o_.u, o_.v, o_.y, cam));
      else pitch.ball(i, 0, 0, 0, cam, false);
    }
    pitch.fire.visible = Q.on && !gone && on.bowl === 'fire' && !loose();
    if (pitch.fire.visible) pitch.set(pitch.fire, Q.u, Q.v, Q.y).scale.setScalar(1 + 0.25 * sin(t * 30));
    // ---- its way: for everybody once it is hit, before that only for the keeper
    const up = b?.hit && T >= b.hit.t && !b.ghosts && !b.dead && !b.held;
    if (up) pitch.path(b.hit.P, { from: b.hit.t, to: b.rope?.t });
    else if (b?.past && !b.held && !b.dead) pitch.path(b.D, { from: b.D.tS, to: b.rope?.t });
    else if (role === 'keep' && b && T > 0 && !loose())
      pitch.path(b.D, { from: 0, to: when(b.D, min(g.ru, keeperAt(g, b.d.st)[0] + 1.5)), a: 0.4, c: '#dff6ff', step: 0.03 });
    else pitch.path(null);
    pitch.land.visible = !!up && b.hit.P.first - b.hit.t > 0.7 && T < b.hit.P.first && !b.rope?.six;
    if (pitch.land.visible) {
      at(b.hit.P, b.hit.P.first, o_);
      pitch.set(pitch.land, o_.u, o_.v, 0.05).scale.setScalar(1.1 + 0.15 * sin(t * 8));
    }
    // ---- where it will land
    const mark = (i, u, v, turn, c) => {
      const m = pitch.marks[i];
      m.visible = true;
      pitch.set(m, u, v, 0.04);
      m.a.rotation.y = yawOf(g, 1, turn * 0.7);
      pitch.tone(m, c);
      pitch.tone(m.a, c);
    };
    for (const m of pitch.marks) m.visible = false;
    if (role === 'bowl' && !b) mark(0, S - aim.L, aim.v, aim.turn, '#7fe0ff');
    else if (e && b && !loose() && !b.s && T > -0.9 && on.bowl !== 'nomark') {
      mark(0, b.D.u, b.D.v, b.d.turn, '#ffe14d');
      b.fakes?.forEach((f, i) => mark(i + 1, f.u, f.v, -b.d.turn, '#ffe14d'));
    }
    pitch.aim.visible = e && !loose() && !b?.s;
    if (pitch.aim.visible) {
      pitch.set(pitch.aim, bt.u - 0.35, bt.v, 0.05);
      pitch.aim.rotation.y = yawOf(g, -cos(aim.a), -sin(aim.a));
    }
    // a ring that closes round the bat: press when it is smallest
    pitch.timing.visible = e && !!b && !b.s && !loose() && T > 0 && meet(b.D, bt.u) - T < 0.9;
    if (pitch.timing.visible) {
      const m = meet(b.D, bt.u) - T;
      pitch.set(pitch.timing, bt.u - 0.3, bt.v, 0.05).scale.setScalar(0.45 + clamp(m, 0, 0.9) * 2.2);
      pitch.tone(pitch.timing, abs(m) < 0.09 ? '#4dff88' : m < 0 ? '#ff6a4d' : '#ffffff');
    }
  }
  const A = {
    heard,
    begin,
    tick,
    frame,
    lead,
    bend,
    dress,
    // for people.js: who is in the game, and who must be drawn even if a phone draws only a few
    has: (id) => ids.has(id),
    first(id) {
      const r = X.G?.st === 'play' && X.G.r,
        n = ids.get(id);
      return !!r && !!n && [r.s, r.o, r.b, r.w].includes(n);
    },
    key,
    click,
    turn,
    visit,
    ask,
    state: X,
    teams,
    count: (f) => (stats = f),
    get lock() {
      return locked();
    },
    // the batter and the bowler aim with a finger
    get aiming() {
      return playing() && fixed() && role !== 'non';
    },
    get role() {
      return role;
    },
    get ball() {
      return b;
    },
    get T() {
      return T;
    },
    get at() {
      return Q;
    },
    aim,
    bt,
    pitch,
    TEAM,
    press: (id) => press((q) => q.id === id),
    letGo,
    // what the blue button says near a ground
    offer: () =>
      people.on && X.near >= 0 && !locked() && !teams.on ? { t: X.G?.me ? 'Cricket: your game' : 'Play cricket', quiet: 1, go: ask } : null,
  };
  // an error in here ends cricket on this page, not the walk around campus with everybody else
  let broken = false;
  function broke(e) {
    broken = true;
    console.error('cricket', e);
    for (const f of [
      () => send({ do: 'leave' }),
      () => send({ do: 'near', g: -1 }),
      () => ((X.G = X.list = null), (X.near = -1), (X.watching = 0)),
      clear,
      free,
      () => teams.close(),
      hideBalls,
      () => pitch.end(),
      () => ['crb', 'crk', 'crm', 'crh', 'crq', 'crp'].forEach((i) => ($(i).hidden = true)),
      () => document.body.classList.remove('cricket', 'ground'),
      () => stats('broke'),
      () => toast('<strong>Cricket has stopped</strong>Something went wrong. Reload the page to play again.'),
    ])
      try {
        f();
      } catch {
        // the rest still has to be tidied up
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
  for (const [k, or] of Object.entries({
    heard: null,
    visit: null,
    begin: null,
    tick: null,
    frame: false,
    lead: null,
    bend: null,
    dress: null,
    key: false,
    click: false,
    turn: false,
    offer: null,
  }))
    A[k] = guard(A[k], or);
  return A;
}
