// The one campus everybody walks on: who is here, who tags along with whom, who was hit, which cycle is gone.
// Nothing in here knows about sockets. local.mjs runs it on your computer, worker.mjs on Cloudflare.
import { clean, judge, named, stars } from '../api/_chat.mjs';
import { Cricket } from './cricket.mjs';

export const CAP = 500, // people at once
  TICK = 100; // ms between two rounds of news
const NEAR = 24, // the most people you get to see
  SEE = 150, // metres
  CREW = 12,
  BACK = 60e3, // that long your place in a crew waits when the line drops
  ASK = 30e3,
  NO = 300e3, // after a no, the same person cannot ask again for five minutes
  HP = 5,
  DOWN = 4200, // ms on the ground and getting up
  SAFE = 5000, // ms after that in which nobody can hit you
  RATE = 800, // messages a second that one server should get from all the walkers together
  BIKES = 240; // cycles and scooters that were moved, at most
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  int = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : null),
  // what may be hit: those on foot, and not in the water, up a tree or away at the map
  FOOT = 0;

export class World {
  constructor({ now = Date.now, random = Math.random, most = 0 } = {}) {
    this.now = now;
    this.random = random;
    this.all = new Map(); // id: person
    this.crews = new Map(); // code: { code, m: Set of ids, gone: Map of token: until, open }
    this.bikes = new Map(); // id: null when somebody has it, or [kind, x, z, yaw, colour] when it was left somewhere new
    this.no = new Map(); // "asker>asked": until
    this.next = 1;
    this.nb = 1;
    this.beat = 0;
    this.pace = 200; // ms between two messages from somebody walking in company; more in a big crowd
    this.came = new Set(); // ids that everybody hears about with the next round
    this.went = [];
    this.down = new Set(); // ids that have just come down to the ground: a new dot on every map
    // what a day may cost: people coming in plus a twentieth of their messages, the way Cloudflare counts. 0: no limit
    this.most = most;
    this.spent = 0;
    this.day = 0;
    this.cricket = new Cricket(this);
    this.today();
  }
  // a new day in UTC starts at nothing
  today() {
    const d = Math.floor(this.now() / 864e5);
    if (d !== this.day) {
      this.day = d;
      this.spent = 0;
    }
  }
  get shut() {
    return !!this.most && this.spent >= this.most;
  }
  // closed until tomorrow: everybody is told, and walks on alone
  rest(p) {
    this.to(p, { t: 'rest', till: (this.day + 1) * 864e5 - this.now() });
    this.leave(p);
    p.shut?.();
  }
  // ---- coming and going. send: gives a person one message; from: the address they come from, kept nowhere but here
  join(send, from) {
    const p = {
      id: 0,
      send,
      from,
      s: null,
      q: 0,
      near: new Map(),
      tok: 0,
      at: this.now(),
      hides: new Set(),
      hp: HP,
      hurt: 0,
      safe: 0,
      hitAt: 0,
      n: 0,
    };
    return p;
  }
  leave(p) {
    if (!p.id || !this.all.delete(p.id)) return;
    this.guest('drop', p);
    if (p.crew) {
      const c = p.crew;
      c.gone.set(p.key, this.now() + BACK);
      c.m.delete(p.id);
      this.crewNews(c);
    }
    if (p.bike) this.left(p); // the cycle stays where the line dropped
    for (const o of this.all.values()) o.near.delete(p.id);
    this.down.delete(p.id);
    if (!this.came.delete(p.id)) this.went.push(p.id);
    p.id = 0;
  }
  // the matches are guests here: if one breaks, everybody else walks on
  guest(what, p) {
    try {
      this.cricket[what](p);
    } catch (e) {
      console.error('cricket', what, e?.stack || e);
    }
  }
  tell(m, but) {
    const s = JSON.stringify(m);
    for (const o of this.all.values()) if (o !== but) o.send(s);
  }
  // who came and who went, in one message for all: a hundred people coming at once must not be a hundred messages each
  flush() {
    if (this.went.length) this.tell({ t: 'bye', ids: this.went.splice(0) });
    if (this.came.size) {
      const who = [...this.came].map((id) => this.card(this.all.get(id)));
      this.came.clear();
      this.tell({ t: 'who', who });
    }
    if (this.down.size) {
      const L = [...this.down].map((id) => this.all.get(id));
      this.down.clear();
      // whoever hid somebody waits for the next full round
      const open = L.filter((p) => ![...this.all.values()].some((o) => o.hides.size && this.hidden(p, o)));
      if (open.length) this.tell({ t: 'dots', d: open.map((p) => this.dot(p)) });
    }
  }
  to(p, m) {
    p.send(JSON.stringify(m));
  }
  card(p) {
    return [p.id, p.name, p.dept, p.look, p.crew?.code || ''];
  }
  hidden(a, b) {
    return (a.hides.size > 0 && a.hides.has(b.key)) || (b.hides.size > 0 && b.hides.has(a.key));
  }
  // ---- one message from somebody
  hear(p, raw) {
    this.spent += 0.05;
    if (typeof raw !== 'string' || raw.length > 1200) return;
    // forty messages a second is more than any browser of ours sends
    const now = this.now();
    p.tok = Math.max(0, p.tok - ((now - p.at) * 40) / 1000) + 1;
    p.at = now;
    if (p.tok > 60) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (Array.isArray(m)) return p.id ? this.move(p, m) : undefined;
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') return this.hi(p, m);
    if (p.id && Object.hasOwn(DO, m.t)) DO[m.t].call(this, p, m, now);
  }
  hi(p, m) {
    if (p.id || typeof m.key !== 'string' || !/^[\w-]{16,40}$/.test(m.key)) return;
    this.today();
    this.spent++;
    if (this.shut) return this.rest(p);
    for (const o of this.all.values())
      if (o.key === m.key) {
        // the same tab came back before its old line was found dead
        this.to(o, { t: 'twice' });
        this.leave(o);
        o.shut?.();
      }
    if (this.all.size >= CAP) {
      this.to(p, { t: 'full' });
      p.shut?.(); // the page tries again in a while
      return;
    }
    p.id = this.next++;
    p.key = m.key;
    p.name = `Guest ${(p.id % 900) + 10}`;
    p.dept = '';
    p.look = int(m.look, 0, 31) ?? 0;
    if (m.name) this.name(p, m);
    this.all.set(p.id, p);
    this.to(p, {
      t: 'hi',
      id: p.id,
      name: p.name,
      pace: this.pace,
      who: [...this.all.values()].map((o) => this.card(o)),
      bikes: [...this.bikes],
    });
    const c = this.crews.get(String(m.crew || '').toUpperCase());
    if (c && (c.gone.has(p.key) || c.open) && (c.gone.has(p.key) || this.room(c))) this.enter(p, c, true);
    else {
      if (m.crew) this.to(p, { t: 'no', why: c ? 'crowd' : 'gone' });
      this.came.add(p.id);
    }
    this.dots(p);
    this.guest('back', p);
  }
  name(p, m) {
    const n = clean(m.name, 24),
      d = clean(m.dept, 20),
      why = named(n) || (d && judge(d));
    if (why) return why;
    p.name = stars(n);
    p.dept = stars(d);
    return null;
  }
  // [ms of the sender's clock, x, y, z in cm, yaw in 1/100, speed in cm/s, height of a jump in cm, what you are on, its colour or type, more]
  move(p, m) {
    const s = [
      int(m[0], 0, 1e12),
      int(m[1], -4e5, 4e5),
      int(m[2], -1e5, 1e5),
      int(m[3], -4e5, 4e5),
      int(m[4], -1000, 1000),
      int(m[5], -1e4, 1e4),
      int(m[6], 0, 3000),
      int(m[7], 0, 31),
      /^[#\w-]{0,16}$/.test(m[8] ?? '') ? (m[8] ?? '') : '',
    ];
    if (s.includes(null)) return;
    if (Array.isArray(m[9]) && m[9].length <= 8) {
      const x = m[9].map((v) => int(v, -1e6, 1e6));
      if (!x.includes(null)) s.push(x);
    }
    const first = !p.s;
    p.s = s;
    p.word = '';
    p.q++;
    if (first) this.down.add(p.id);
  }
  // ---- news, ten times a second: whoever is near you and moved
  tick() {
    const now = this.now(),
      L = [...this.all.values()].filter((p) => p.s),
      R = (SEE * 100) ** 2;
    this.beat++;
    this.flush();
    this.guest('tick');
    // in a big crowd half of the people get their news in one round and half in the next
    const turns = L.length > 200 ? 2 : 1;
    let company = 0;
    for (const p of L) {
      if (p.near.size) company++;
      if (p.id % turns !== this.beat % turns) continue;
      // the nearest ones, crew mates first, kept in order while going through everybody
      const c = [],
        far = [];
      for (const o of L) {
        if (o === p) continue;
        let d = (o.s[1] - p.s[1]) ** 2 + (o.s[3] - p.s[3]) ** 2;
        if (d >= R) continue;
        if (o.cr && !this.cricket.sees(p, o)) continue; // another game on the same ground
        if ((p.crew && p.crew === o.crew) || (p.cr && p.cr === o.cr)) d /= 1e6;
        if ((c.length === NEAR && d >= far[NEAR - 1]) || this.hidden(p, o)) continue;
        let i = Math.min(c.length, NEAR - 1);
        for (; i > 0 && far[i - 1] > d; i--) {
          far[i] = far[i - 1];
          c[i] = c[i - 1];
        }
        far[i] = d;
        c[i] = o;
      }
      let news = '';
      const ids = new Set();
      for (const o of c) {
        ids.add(o.id);
        if (p.near.get(o.id) === o.q) continue;
        p.near.set(o.id, o.q);
        news += (news && ',') + (o.word ||= JSON.stringify([o.id, ...o.s])); // written once, sent to all who see them
      }
      const out = [];
      for (const id of p.near.keys())
        if (!ids.has(id)) {
          p.near.delete(id);
          out.push(id);
        }
      if (news || out.length) p.send(`["n",[${news}]${out.length ? ',' + JSON.stringify(out) : ''}]`);
    }
    if (this.beat % (20 * turns) === 0) this.map();
    if (this.beat % 10 === 0) {
      // a crowd is slowed down within a second, and gets its speed back only when it has really thinned out
      const pace = Math.max(200, Math.ceil((company / RATE) * 20) * 50);
      if (pace > this.pace || pace < this.pace - 50) this.tell({ t: 'beat', pace: (this.pace = pace) });
    }
    if (this.beat % 50 === 0) {
      this.sweep(now);
      this.tell({ t: 'beat' }); // tells every page that the line is alive
      this.today();
      if (this.shut) for (const p of [...this.all.values()]) this.rest(p);
    }
  }
  // everybody's dots. The same list for all, except for those who hid somebody or were hidden
  map() {
    const hid = new Set();
    for (const p of this.all.values()) for (const k of p.hides) hid.add(k);
    let s = '';
    for (const p of this.all.values()) {
      if (p.hides.size || hid.has(p.key)) {
        this.dots(p);
        continue;
      }
      s ||= JSON.stringify({ t: 'dots', all: 1, d: [...this.all.values()].filter((o) => o.s).map((o) => this.dot(o)) });
      if (s !== p.dot) p.send((p.dot = s));
    }
  }
  dot(o) {
    return [o.id, Math.round(o.s[1] / 100), Math.round(o.s[3] / 100)];
  }
  dots(p) {
    const d = [];
    for (const o of this.all.values()) if (o !== p && o.s && !this.hidden(p, o)) d.push(this.dot(o));
    const s = JSON.stringify({ t: 'dots', all: 1, d });
    if (s !== p.dot) p.send((p.dot = s));
  }
  sweep(now) {
    for (const [k, t] of this.no) if (t < now) this.no.delete(k);
    for (const c of this.crews.values()) {
      for (const [k, t] of c.gone) if (t < now) c.gone.delete(k);
      this.thin(c);
    }
  }
  // ---- crews
  room(c) {
    return c.m.size + c.gone.size < CREW;
  }
  found(open) {
    let code;
    do code = Array.from({ length: 5 }, () => LETTERS[(this.random() * LETTERS.length) | 0]).join('');
    while (this.crews.has(code));
    const c = { code, m: new Set(), gone: new Map(), open };
    this.crews.set(code, c);
    return c;
  }
  enter(p, c, link) {
    if (p.crew === c) return;
    if (p.crew) this.quit(p);
    c.gone.delete(p.key);
    c.m.add(p.id);
    p.crew = c;
    this.crewNews(c, link ? p.id : 0);
  }
  quit(p) {
    const c = p.crew;
    if (!c) return;
    c.m.delete(p.id);
    p.crew = null;
    this.to(p, { t: 'crew', code: '', m: [] });
    this.tell({ t: 'who', who: [this.card(p)] });
    this.crewNews(c);
  }
  // one person alone is no crew, unless they are waiting for somebody with the link
  thin(c) {
    if (c.m.size > 1 || c.gone.size || (c.open && c.m.size)) return false;
    this.crews.delete(c.code);
    for (const id of c.m) {
      const p = this.all.get(id);
      p.crew = null;
      this.to(p, { t: 'crew', code: '', m: [] });
      this.tell({ t: 'who', who: [this.card(p)] });
    }
    return true;
  }
  crewNews(c, came = 0) {
    if (this.thin(c)) return;
    const m = [...c.m].map((id) => this.all.get(id));
    for (const p of m) this.to(p, { t: 'crew', code: c.code, m: [...c.m], ...(came && { came }) });
    this.tell({ t: 'who', who: m.map((p) => this.card(p)) });
  }
  // the cycle somebody had when they left
  left(p) {
    const [k, c] = p.bike;
    p.bike = null;
    if (p.s) this.park(k, p.s[1] / 100, p.s[3] / 100, p.s[4] / 100, c);
  }
  park(k, x, z, yaw, c, by) {
    const id = 'n' + this.nb++,
      b = [k, +x.toFixed(2), +z.toFixed(2), +yaw.toFixed(2), c];
    this.bikes.set(id, b);
    this.tell({ t: 'bike', id, b }, by); // whoever left it has it there already
    // too many out of place: the oldest goes back, or goes away if it never had a place
    if (this.bikes.size > BIKES) {
      const old = this.bikes.keys().next().value;
      this.bikes.delete(old);
      this.tell({ t: 'bike', id: old, b: old[0] === 'n' ? null : 1 });
    }
    return id;
  }
}

const DO = {
  me(p, m) {
    if (m.name !== undefined) {
      const why = this.name(p, m);
      if (why) return this.to(p, { t: 'no', why });
    }
    if (m.look !== undefined) p.look = int(m.look, 0, 31) ?? p.look;
    this.guest('renamed', p);
    this.tell({ t: 'who', who: [this.card(p)] });
  },
  // may I tag along?
  ask(p, m, now) {
    const o = this.all.get(m.to);
    if (!o || o === p || !o.s || !p.s || this.hidden(p, o)) return;
    if (p.crew && p.crew === o.crew) return;
    if (Math.hypot(o.s[1] - p.s[1], o.s[3] - p.s[3]) > 1500) return this.to(p, { t: 'no', why: 'far' });
    if ((this.no.get(p.key + '>' + o.key) || 0) > now) return this.to(p, { t: 'no', why: 'later' });
    if (o.crew && !this.room(o.crew)) return this.to(p, { t: 'no', why: 'crowd' });
    if (this.cricket.busy(p) || this.cricket.busy(o)) return this.to(p, { t: 'no', why: 'match' });
    if (o.ask && o.ask.till > now && o.ask.id !== p.id) return this.to(p, { t: 'no', why: 'busy' });
    o.ask = { id: p.id, till: now + ASK };
    this.to(o, { t: 'ask', id: p.id });
    this.to(p, { t: 'asked', id: o.id });
  },
  answer(p, m, now) {
    const a = p.ask,
      o = a && this.all.get(a.id);
    p.ask = null;
    if (!o || a.id !== m.id || a.till < now) return;
    if (!m.yes) {
      this.no.set(o.key + '>' + p.key, now + NO);
      return this.to(o, { t: 'no', why: 'no', id: p.id });
    }
    const c = p.crew || this.found(false);
    if (!this.room(c)) return this.to(o, { t: 'no', why: 'crowd' });
    if (!p.crew) {
      c.m.add(p.id);
      p.crew = c;
    }
    this.enter(o, c);
    this.to(o, { t: 'yes', id: p.id });
  },
  // a link that brings friends to you
  link(p) {
    if (!p.crew) this.enter(p, this.found(true));
    p.crew.open = true;
    this.to(p, { t: 'link', code: p.crew.code });
  },
  quit(p) {
    this.quit(p);
  },
  say(p, m, now) {
    if (!p.crew) return;
    p.said = (p.said || []).filter((t) => now - t < 1e4);
    if (p.said.length >= 10) return this.to(p, { t: 'no', why: 'slow' });
    const s = clean(m.m, 240),
      why = s && judge(s);
    if (!s) return;
    if (why) return this.to(p, { t: 'no', why });
    p.said.push(now);
    for (const id of p.crew.m) {
      const o = this.all.get(id);
      if (!this.hidden(p, o)) this.to(o, { t: 'say', id: p.id, n: p.name, m: stars(s), at: now });
    }
  },
  hide(p, m) {
    const o = this.all.get(m.id);
    if (!o || o === p) return;
    p.hides.add(o.key);
    if (p.crew && p.crew === o.crew) this.quit(p);
    if (p.ask?.id === o.id) p.ask = null;
    for (const [a, b] of [
      [p, o],
      [o, p],
    ])
      this.to(a, { t: 'gone', id: b.id });
  },
  show(p) {
    p.hides.clear();
    p.dot = '';
  },
  // n: which punch. dx, dz: which way it went
  hit(p, m, now) {
    const o = this.all.get(m.id),
      n = int(m.n, 0, 4),
      dx = +m.dx,
      dz = +m.dz,
      l = Math.hypot(dx, dz);
    if (!o || o === p || n === null || !(l > 0.01) || !p.s || !o.s || this.hidden(p, o)) return;
    if (this.cricket.busy(p) || this.cricket.busy(o)) return; // no fists in the middle of a match
    if (p.s[7] !== FOOT || o.s[7] !== FOOT || now < p.down || now < o.safe || now - p.hitAt < 180) return;
    // both places are a moment old, so there is some room for error
    if (Math.hypot(o.s[1] - p.s[1], o.s[3] - p.s[3]) > 340 || Math.abs(o.s[2] - p.s[2]) > 200) return;
    p.hitAt = now;
    p.safe = 0; // whoever hits can be hit
    if (now - o.hurt > 4000) o.hp = Math.min(HP, o.hp + ((now - o.hurt - 4000) / 1000) * 0.6);
    o.hurt = now;
    o.hp -= n > 2 ? 1.7 : 1;
    const big = o.hp <= 0;
    if (big) {
      o.hp = HP;
      o.down = now + DOWN;
      o.safe = now + DOWN + SAFE;
    }
    const s = JSON.stringify({
      t: 'hit',
      by: p.id,
      id: o.id,
      n,
      dx: +(dx / l).toFixed(2),
      dz: +(dz / l).toFixed(2),
      ...(big && { big: 1 }),
    });
    for (const q of this.all.values()) if (q === p || q === o || (q.near.has(o.id) && q.near.has(p.id))) q.send(s);
  },
  cr(p, m, now) {
    this.cricket.hear(p, m, now);
  },
  // somebody gets on a parked cycle or scooter
  take(p, m) {
    if (typeof m.id !== 'string' || !/^[csn]\d{1,6}$/.test(m.id)) return;
    const b = this.bikes.get(m.id);
    if (b === null || (m.id[0] === 'n' && !b)) return this.to(p, { t: 'taken', id: m.id });
    if (p.bike) this.left(p);
    if (m.id[0] === 'n') this.bikes.delete(m.id);
    else {
      this.bikes.delete(m.id);
      this.bikes.set(m.id, null);
    }
    p.bike = [m.k === 's' ? 's' : 'c', /^#[\da-f]{6}$/i.test(m.c) ? m.c : '#888888'];
    this.tell({ t: 'bike', id: m.id, b: null }, p);
  },
  // and leaves it, or leaves one that was not parked before
  park(p, m, now) {
    p.parked = (p.parked || []).filter((t) => now - t < 6e4);
    if (p.parked.length >= 20 || ![m.x, m.z, m.yaw].every(Number.isFinite) || Math.abs(m.x) > 4000 || Math.abs(m.z) > 4000) return;
    p.parked.push(now);
    p.bike = null;
    const id = this.park(m.k === 's' ? 's' : 'c', m.x, m.z, m.yaw, /^#[\da-f]{6}$/i.test(m.c) ? m.c : '#888888', p);
    this.to(p, { t: 'mine', id, was: int(m.was, 0, 1e9) });
  },
};
