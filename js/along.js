// Going about together: tag along with somebody, follow them, bring friends in with a link, and talk among yourselves.
import * as THREE from 'three';
import { mobile } from './core.js';
import { LOOKS } from './looks.js';
import { sightAt } from './inside.js';
import { DOING } from './people.js';
const $ = (i) => document.getElementById(i),
  { sin, cos, hypot, atan2, min, max, abs } = Math,
  wrap = (a) => atan2(sin(a), cos(a)),
  el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text) e.textContent = text; // always as text: names never become part of the page
    if (cls) e.className = cls;
    return e;
  },
  esc = (s) => el('i', s).innerHTML;
const load = (k) => {
    try {
      return localStorage.getItem(k) || '';
    } catch {
      return '';
    }
  },
  save = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // private window
    }
  };
const WHY = {
  far: 'You are too far apart. Walk up to them.',
  later: 'They said no a moment ago. Give it a few minutes.',
  crowd: 'That crew is full: twelve at most.',
  match: 'Not in the middle of a cricket match. Try again later.',
  busy: 'Somebody else is asking them right now. Try again in a moment.',
  gone: 'That crew has gone home. You can still walk around.',
  name: 'That name does not work. Two letters at least.',
  taken: 'That name is not available. Pick another.',
};
const DOTS = 512; // people on the map
// when you are on your own and did not choose to be
const LONE = {
  down: ['Could not reach the live campus', 'You can still walk around on your own. We keep trying.', 'Not connected. Trying again.'],
  full: ['Campus is full right now', 'You can still walk around on your own. You get in when somebody leaves.', 'Campus is full'],
  rest: ['The live campus is done for today', 'You can still walk around on your own.', 'Done for today'],
  bug: ['Lost touch with the others', 'You can still walk around on your own. Open the page again to join them.', 'Not connected'],
};
export function makeAlong({ people, P, cam, chat, toast, setMode, mode, foot, crewUp }) {
  const { me, all } = people,
    named = () => load('campus-chat-name').trim();
  let alone = load('campus-alone') === '1',
    look = parseInt(load('campus-look'), 10),
    code = '',
    invited = false,
    asking = null, // {id, till}: who wants to come along with you
    asked = 0, // whom you asked
    after = null, // what to do once you have a name
    opening = false, // the page has just opened and wants a name
    fol = null,
    going = 0,
    t = 0;
  if (!people.at) return { on: false, tick() {}, names() {}, lead: () => null, offer: () => null, key: () => false, mini() {} };
  if (!(look >= 0 && look < LOOKS.length)) save('campus-look', (look = (Math.random() * LOOKS.length) | 0));
  {
    // a friend's link: ?crew=ABCDE
    const u = new URL(location.href),
      c = u.searchParams.get('crew') || '';
    if (/^[A-Z2-9]{5}$/i.test(c)) {
      code = c.toUpperCase();
      invited = true;
    } else
      try {
        code = sessionStorage.getItem('campus-crew') || '';
      } catch {}
    if (c) {
      u.searchParams.delete('crew');
      history.replaceState(null, '', u);
    }
  }
  const keep = (c) => {
    code = c;
    try {
      c ? sessionStorage.setItem('campus-crew', c) : sessionStorage.removeItem('campus-crew');
    } catch {}
  };
  const mates = () => (me.crew ? [...all.values()].filter((o) => o.crew === me.crew) : []);
  // ---- the card at the top: somebody asks, or you need a name first
  const box = $('ask');
  const hide = () => {
    if (box.contains(document.activeElement)) document.activeElement.blur();
    box.hidden = true;
    box.replaceChildren();
    if (opening)
      askName(null); // somebody asked for something in between
    else if (lost && people.why) toast(...alas(people.why)); // the card was in front of it
  };
  const button = (text, go, cls = 'btn', key) => {
    const b = el('button', text, cls);
    if (key && !mobile) b.append(' ', el('kbd', key));
    b.onclick = go;
    return b;
  };
  const row = (...L) => {
    const d = el('div', '', 'row');
    d.append(...L);
    return d;
  };
  function answer(yes) {
    if (!asking) return;
    people.send({ t: 'answer', id: asking.id, yes: yes ? 1 : 0 });
    asking = null;
    hide();
  }
  function wants(id) {
    const o = all.get(id);
    if (!o) return;
    asking = { id, till: t + 29 };
    after = null;
    box.replaceChildren(
      el('h2', `${o.name} wants to tag along`),
      ...(o.dept ? [el('p', o.dept)] : []),
      row(
        button('Yes', () => answer(true), 'btn go', 'Enter'),
        button('No', () => answer(false), 'btn', 'X'),
      ),
    );
    box.hidden = false;
  }
  function askName(go) {
    after = go;
    const f = el('form'),
      n = el('input'),
      d = el('input');
    Object.assign(n, { type: 'text', maxLength: 24, placeholder: 'Your name', autocomplete: 'off' });
    n.setAttribute('aria-label', 'Your name');
    Object.assign(d, { type: 'text', maxLength: 20, placeholder: 'Batch / dept, if any', autocomplete: 'off' });
    d.setAttribute('aria-label', 'Batch or department, optional');
    n.value = named();
    d.value = load('campus-chat-dept');
    const note = el('p', opening ? 'Others see your name above your head. A nickname is fine.' : `Right now you are ${me.name}.`),
      ok = el('button', 'Go', 'btn go');
    f.onsubmit = (e) => {
      e.preventDefault();
      // nothing typed: in as a guest. The same as last time: nothing to tell anybody
      if (opening && (!n.value.trim() || (n.value.trim() === named() && d.value.trim() === load('campus-chat-dept').trim()))) return shut();
      if (n.value.trim().length < 2) return n.focus();
      naming = { note, name: n.value.trim(), dept: d.value.trim() };
      if (!people.on) return keepName(); // it goes along when the line comes up
      people.send({ t: 'me', name: naming.name, dept: naming.dept });
    };
    const both = el('div', '', 'both'),
      seg = el('div', '', 'seg');
    both.append(n, d);
    if (opening) {
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Who you are');
      ['Man', 'Woman'].forEach((x, i) => {
        const b = button(x, () => pick(i));
        b.className = '';
        b.type = 'button';
        seg.append(b);
      });
      const o = button('Next outfit', () => next(LOOKS[look].f, look));
      o.type = 'button';
      const w = row(seg, o);
      w.classList.add('look');
      f.append(both, w);
    } else f.append(both);
    f.append(
      row(
        ok,
        button(
          'Skip',
          (e) => {
            e.preventDefault();
            if (opening) return shut();
            const q = after;
            hide();
            after = null;
            q?.();
          },
          'btn',
        ),
      ),
    );
    box.replaceChildren(el('h2', opening ? 'Who are you today?' : 'What do they call you?'), note, f);
    box.hidden = false;
    faces();
    crewUp();
    if (!mobile) n.focus();
  }
  // the card of the start goes away, and you turn round to where you are looking
  function shut() {
    opening = false;
    after = null;
    if (foot()) P.yaw = P.cy;
    hide();
  }
  let naming = null;
  function keepName() {
    const { name, dept } = naming,
      q = after;
    naming = after = null;
    if (opening && foot()) P.yaw = P.cy;
    opening = false;
    save('campus-chat-name', name);
    save('campus-chat-dept', dept);
    chat().renamed(name, dept);
    hide();
    q?.();
  }
  const tag = (o) => {
    const go = () => {
      people.send({ t: 'ask', to: o.id });
      asked = o.id;
    };
    named() ? go() : askName(go);
  };
  // ---- following: along the way they went, so that you use the same doors
  const stop = (say) => {
    if (!fol) return;
    if (fol.rode && P.on?.k === 'cycle') setMode('walk');
    fol = null;
    draw();
    if (say) toast(say);
  };
  const follow = (o) => {
    if (!foot()) setMode('walk');
    fol = { id: o.id, L: [], stuck: 0, rode: false, d: 1e9 };
    chat().close();
    toast(`<strong>Following ${esc(o.name)}</strong>${mobile ? 'Touch the stick' : 'Press any movement key'} to stop.`);
    draw();
  };
  function goTo(o) {
    const w = people.where(o);
    if (!w) return toast('<strong>Not on the ground yet</strong>They are still looking at the map.');
    stop();
    P.on && P.leave();
    // next to them, not inside them
    const a0 = Math.random() * 6,
      q = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((i) => ({ x: w.x + cos(a0 + i * 0.785) * 2.2, z: w.z + sin(a0 + i * 0.785) * 2.2 }))
        .find((q) => P.room(q.x, q.z, 0.8) === 11 && !P.near(q.x, q.z, 0.6));
    setMode('walk', q || { x: w.x, z: w.z }, { x: w.x, z: w.z });
    chat().close();
  }
  // moving: you are pressing something yourself. Returns where to walk, or null
  function lead(dt, moving) {
    if (!fol) return null;
    if (moving) return (stop(), null);
    const o = all.get(fol.id),
      w = o && people.where(o);
    if (!w) return (stop(o ? `<strong>Lost ${esc(o.name)}</strong>` : '<strong>They have left</strong>'), null);
    const L = fol.L,
      d = hypot(w.x - P.x, w.z - P.z),
      s = o.S.at(-1),
      l = L.at(-1) || P;
    if (d > 170 || !s) return (stop(`<strong>${esc(o.name)} is far away now</strong>Go to them from the chat, under Crew.`), null);
    if (hypot(w.x - l.x, w.z - l.z) > 0.8) L.push({ x: w.x, z: w.z });
    const wheels = !!P.on,
      reach = wheels ? 2 : 0.8;
    // straight to the latest spot that is closer than the next one
    for (let i = L.length - 1; i > 0; i--)
      if (hypot(L[i].x - P.x, L[i].z - P.z) < max(reach, hypot(L[0].x - P.x, L[0].z - P.z))) {
        L.splice(0, i);
        break;
      }
    while (L.length > 1 && hypot(L[0].x - P.x, L[0].z - P.z) < reach) L.shift();
    if (P.tree || P.air || P.ko || P.wet) wheels || (fol.stuck = 0);
    else if (!wheels && s.k >= DOING.RIDES.cycle && s.k <= DOING.RIDES.car && d > 9 && s.v > 2) {
      setMode('cycle');
      fol.rode = P.on?.k === 'cycle';
    } else if (fol.rode && wheels && s.k === DOING.FOOT && d < 7) {
      fol.rode = false;
      setMode('walk');
    }
    const near = wheels ? 5 : 2;
    if (d < near || (d < near + 1.2 && fol.halt)) {
      fol.halt = true;
      fol.stuck = 0;
      return { stop: 1 };
    }
    fol.halt = false;
    // no way through: be there instead
    if (P.v < 0.5) fol.stuck += dt;
    else fol.stuck = max(0, fol.stuck - dt);
    if (fol.stuck > 3.5 && !P.tree && !P.air && !P.ko) {
      const q = fol;
      goTo(o);
      fol = Object.assign(q, { L: [], stuck: 0, rode: false });
      return { stop: 1 };
    }
    const q = L[0] || w;
    return { view: atan2(q.x - P.x, q.z - P.z), run: d > (wheels ? 14 : 5) };
  }
  // ---- what E does near somebody
  function offer() {
    if (!people.on || P.on || P.wet || P.tree || P.air || P.ko || mode() !== 'walk') return null;
    if (fol && fol.halt) return { t: `Stop following ${all.get(fol.id)?.name || ''}`, quiet: 1, go: () => stop() };
    let b = null,
      s = 9;
    for (const o of all.values()) {
      if (!o.p || !o.g.visible || o.ko) continue;
      const g = o.g.position,
        d = hypot(g.x - P.x, g.z - P.z),
        mate = me.crew && o.crew === me.crew;
      if (d > (o.r ? 3.4 : 2.6) || abs(g.y - P.y) > 1.5 || (o.id === asked && asked)) continue;
      const a = abs(wrap(atan2(g.x - P.x, g.z - P.z) - P.cy));
      if (a > (mate ? 0.45 : 0.75)) continue;
      if (d + a < s) {
        s = d + a;
        b = { t: mate ? `Follow ${o.name}` : `Tag along with ${o.name}`, quiet: 1, mate, go: () => (mate ? follow(o) : tag(o)) };
      }
    }
    return b;
  }
  // ---- the crew, in the chat
  const link = () => people.send({ t: 'link' });
  async function share(c) {
    const u = `${location.origin}${location.pathname}?crew=${c}`;
    if (mobile && navigator.share)
      try {
        return void (await navigator.share({ title: 'IITB virtual campus', text: 'Come find me on campus', url: u }));
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    try {
      await navigator.clipboard.writeText(u);
      toast('<strong>Link copied</strong>Whoever opens it lands next to you, in your crew.');
    } catch {
      toast(`<strong>Send this link</strong>${esc(u)}`, 15000);
    }
  }
  let till = 0,
    lost = false; // you were told that you are alone
  const lone = (why) =>
    `${LONE[why][0]}. ${LONE[why][1]}` +
    (why === 'rest' ? ` It opens again at ${new Date(till).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : '');
  const alas = (why) => [`<strong>${LONE[why][0]}</strong>${lone(why).slice(LONE[why][0].length + 2)}`, 7000];
  function draw() {
    const L = mates(),
      b = $('crbox'),
      n = $('onn');
    n.textContent = alone
      ? 'You are alone'
      : !people.on && people.why
        ? LONE[people.why][2]
        : !people.on
          ? 'Connecting'
          : all.size
            ? `${all.size + 1} here now`
            : 'Only you so far';
    b.replaceChildren();
    if (!people.on) {
      b.append(
        el('p', alone ? 'You are playing alone. Switch it in the menu.' : people.why ? lone(people.why) : 'Connecting you to the others.'),
      );
      if (!alone && (people.why === 'down' || people.why === 'full'))
        b.append(row(button('Try again', () => (people.again(), draw()), 'btn')));
      return;
    }
    for (const o of L) {
      const d = el('div', '', 'mate');
      d.append(el('b', o.name));
      if (o.dept) d.append(el('span', o.dept));
      const f = fol?.id === o.id;
      d.append(
        button(f ? 'Stop' : 'Follow', () => (f ? stop() : follow(o)), 'btn'),
        button('Go to', () => goTo(o), 'btn'),
      );
      b.append(d);
    }
    if (!L.length)
      b.append(
        el(
          'p',
          me.crew
            ? 'Waiting for whoever has your link.'
            : `No crew yet. Walk up to somebody and ${mobile ? 'tap Tag along' : 'press E'}, or send a friend your link.`,
        ),
      );
    b.append(
      row(
        button('Invite a friend', link, 'btn go'),
        button('Wave', () => ((P.hi = 2.4), chat().close()), 'btn', 'Q'),
        ...(me.crew ? [button('Leave crew', () => people.send({ t: 'quit' }), 'btn')] : []),
      ),
    );
    chat().crewed(!!me.crew);
  }
  // ---- news from the server
  const was = new Map(); // the crew as it was, to tell who came and who went
  function heard(m) {
    if (m.t === 'ask') wants(m.id);
    else if (m.t === 'asked') toast(`<strong>Asked ${esc(all.get(m.id)?.name || '')}</strong>Give them a moment.`);
    else if (m.t === 'yes') {
      asked = 0;
      const o = all.get(m.id);
      toast(
        `<strong>You are with ${esc(o?.name || 'them')} now</strong>${mobile ? 'Open the chat' : 'Press Y'} for your crew: talk, follow, go to them.`,
        6500,
      );
    } else if (m.t === 'no') {
      if (naming && /^(name|taken|link|private|words)$/.test(m.why)) {
        naming.note.textContent = WHY[m.why] || 'That name is not okay here.';
        naming = null;
        return;
      }
      if (/^(words|link|private|slow)$/.test(m.why)) return chat().refused(m.why);
      asked = 0;
      if (m.why === 'gone') keep('');
      toast(
        m.why === 'no'
          ? `<strong>${esc(all.get(m.id)?.name || 'They')} would rather not</strong>`
          : `<strong>${WHY[m.why] || 'That did not work'}</strong>`,
      );
    } else if (m.t === 'who') {
      if (naming && m.who.some((w) => w[0] === me.id)) {
        keepName();
      }
      draw();
    } else if (m.t === 'crew') {
      keep(m.code);
      const now = new Set(m.m.filter((id) => id !== me.id)),
        nm = (id) => all.get(id)?.name || was.get(id) || 'Somebody';
      const before = new Set(was.keys());
      for (const id of now) if (!before.has(id)) chat().note(`${nm(id)} is with you now`);
      for (const id of before) if (!now.has(id) && m.code) chat().note(`${nm(id)} went their own way`);
      if (fol && !now.has(fol.id)) stop();
      was.clear();
      for (const id of now) was.set(id, nm(id));
      if (invited && m.came === me.id) going = t + 0.1; // they came with a link: over to the others
      draw();
    } else if (m.t === 'link') share(m.code);
    else if (m.t === 'say') chat().crew(m, m.id === me.id);
    else if (m.t === 'bye' || m.t === 'gone') {
      const ids = m.ids || [m.id];
      if (ids.includes(asking?.id)) ((asking = null), hide());
      if (ids.includes(asked)) asked = 0;
      draw();
    } else if (m.t === 'hit') {
      const by = all.get(m.by);
      if (m.id === me.id && by) {
        P.fight.hurt(m.n, m.dx, m.dz, !!m.big);
        if (m.big) toast(`<strong>${esc(by.name)} floored you</strong>You get five seconds of peace once you are up.`);
      } else if (m.by === me.id && m.big) toast(`<strong>You floored ${esc(all.get(m.id)?.name || 'them')}</strong>`);
    } else if (m.t === 'hi' || m.t === 'lone' || m.t === 'off') {
      if (m.t === 'lone') {
        till = m.till;
        lost = true;
        toast(...alas(m.why));
      }
      // the name was typed while the line was still coming up
      if (m.t === 'hi' && named() && /^Guest \d+$/.test(me.name)) people.send({ t: 'me', name: named(), dept: load('campus-chat-dept') });
      if (m.t === 'hi' && lost) {
        lost = false;
        toast('<strong>You are with the others now</strong>');
      }
      if (m.t === 'off') {
        if (asking) ((asking = null), hide());
        asked = 0;
        stop();
        was.clear();
      }
      chat().line(people.on);
      draw();
    }
  }
  // ---- names over heads
  const tags = [],
    v = new THREE.Vector3(),
    lay = $('names');
  function names(dt) {
    const w = innerWidth,
      h = innerHeight,
      map = mode() === 'map';
    let n = 0;
    if (people.on)
      for (const o of all.values()) {
        const mate = !!me.crew && o.crew === me.crew,
          vis = o.p && o.g.visible;
        if (!vis && !mate) continue;
        const a = vis ? o.g.position : people.where(o);
        if (!a) continue;
        const top = vis
            ? o.g.position.y + (o.ko ? 0.9 : o.k === DOING.RIDES.cow ? 3.1 : o.r?.S ? 1.9 : o.r ? 2.35 : o.k === 1 ? 1.75 : 2)
            : P.y + 3,
          d = hypot(a.x - cam.position.x, top - cam.position.y, a.z - cam.position.z);
        if (!mate && d > 45) continue;
        v.set(a.x, top, a.z);
        if (vis && !mate) {
          // no names through walls. Looked at a few times a second is enough
          if ((o.hidT -= dt) < 0) {
            o.hidT = 0.25 + Math.random() * 0.15;
            o.hid = false;
            const m = Math.ceil(d / 1.2),
              c = cam.position;
            for (let i = 1; i < m && !o.hid; i++) {
              const u = i / m;
              o.hid = !!sightAt(c.x + (v.x - c.x) * u, c.y + (v.y - 0.4 - c.y) * u, c.z + (v.z - c.z) * u);
            }
          }
          if (o.hid) continue;
        }
        v.project(cam);
        if (v.z > 1 || abs(v.x) > 1.02 || abs(v.y) > 1.02) continue;
        let e = tags[n];
        if (!e) lay.append((e = tags[n] = el('div')));
        n++;
        const s = mate && d > 60 && !map ? `${o.name} · ${Math.round(hypot(a.x - P.x, a.z - P.z))} m` : o.name;
        if (e.s !== s) e.textContent = e.s = s;
        if (e.m !== mate) e.className = (e.m = mate) ? 'mate' : '';
        e.style.transform = `translate(-50%,-100%) translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px,${((0.5 - v.y * 0.5) * h).toFixed(1)}px)`;
        e.style.opacity = mate ? 1 : min(1, (47 - d) / 12).toFixed(2);
        e.hidden = false;
      }
    for (let i = n; i < tags.length; i++) if (!tags[i].hidden) tags[i].hidden = true;
  }
  // ---- everybody on the big map
  let dots = null;
  function map(on) {
    if (!on || !people.on) {
      if (dots) dots.visible = false;
      return;
    }
    if (!dots) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g.arc(32, 32, 25, 0, 7);
      g.fillStyle = '#fff';
      g.fill();
      g.beginPath();
      g.arc(32, 32, 18, 0, 7);
      g.fillStyle = '#888';
      g.fill();
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3));
      q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3));
      const tx = new THREE.CanvasTexture(c);
      dots = new THREE.Points(
        q,
        new THREE.PointsMaterial({
          size: mobile ? 26 : 15,
          sizeAttenuation: false,
          map: tx,
          vertexColors: true,
          transparent: true,
          alphaTest: 0.4,
          depthTest: false,
          depthWrite: false,
          fog: false,
        }),
      );
      dots.frustumCulled = false;
      dots.renderOrder = 40;
      dots.layers.set(1);
      people.scene.add(dots);
    }
    const A = dots.geometry.attributes;
    let n = 0;
    for (const o of all.values()) {
      const w = people.where(o);
      if (!w || n >= DOTS) continue;
      const mate = me.crew && o.crew === me.crew;
      A.position.setXYZ(n, w.x, people.high(w.x, w.z) + 4, w.z);
      A.color.setXYZ(n++, ...(mate ? [2.2, 0.5, 0.06] : [0.1, 0.45, 1.9]));
    }
    dots.geometry.setDrawRange(0, n);
    A.position.needsUpdate = A.color.needsUpdate = true;
    dots.visible = n > 0;
  }
  // ---- the menu: with others or alone, and who you are
  const wear = (n) => {
    look = n;
    save('campus-look', n);
    if (P.on?.k !== 'car') P.wear(n);
    people.send({ t: 'me', look: n });
    faces();
  };
  const faces = () => {
    const f = LOOKS[look].f;
    for (const s of [$('sex'), box.querySelector('.seg')])
      if (s) [...s.children].forEach((b, i) => b.setAttribute('aria-pressed', i === f));
  };
  const next = (f, from) => {
    const L = LOOKS.map((_, i) => i).filter((i) => LOOKS[i].f === f);
    wear(L[(L.indexOf(from) + 1) % L.length]);
  };
  const pick = (i) => i >= 0 && LOOKS[look].f !== i && next(i, -1);
  $('sex').onclick = (e) => pick([...$('sex').children].indexOf(e.target));
  $('outfit').onclick = () => next(LOOKS[look].f, look);
  $('others').onclick = () => {
    alone = !alone;
    save('campus-alone', alone ? '1' : '');
    $('others').setAttribute('aria-checked', !alone);
    if (alone) {
      people.send({ t: 'quit' });
      keep('');
      people.quit();
    } else people.connect();
    draw();
  };
  $('others').setAttribute('aria-checked', !alone);
  document.body.classList.add('others');
  $('onl').hidden = $('youl').hidden = false;
  faces();
  P.wear(look);
  const start = () => {
    draw();
    if (!alone) people.connect(() => ({ name: named(), dept: load('campus-chat-dept'), look, ...(code && { crew: code }) }));
    // every time: nobody signs in here, so this is where you say who you are. What you chose last time is filled in
    opening = true;
    if (foot()) P.yaw = P.cy + Math.PI; // you see your face while you choose
    askName(null);
  };
  const A = {
    on: true,
    start,
    heard,
    offer,
    lead,
    names,
    map,
    stop,
    draw,
    shut,
    follow,
    goTo,
    get following() {
      return fol?.id || 0;
    },
    get asking() {
      return !!asking;
    },
    tick(dt) {
      t += dt;
      if (asking && t > asking.till) ((asking = null), hide());
      if (going && t > going) {
        const o = mates().find((o) => people.where(o));
        if (o || t > going + 6) {
          going = 0;
          invited = false;
          if (o) {
            goTo(o);
            toast(
              `<strong>There is ${esc(o.name)}</strong>You are in the same crew. ${mobile ? 'Open the chat' : 'Press Y'} to talk.`,
              6500,
            );
          }
        }
      }
    },
    // the keys of the card, before anything else gets them
    key(e) {
      if (box.hidden) return false;
      if (e.key === 'Escape' && !asking) return (shut(), true);
      if (!asking || e.repeat) return false;
      if (e.code === 'Enter') return (answer(true), true);
      if (e.code === 'KeyX') return (answer(false), true);
      return false;
    },
  };
  // whatever breaks in here, the campus goes on without it
  for (const [k, or] of Object.entries({ start: null, offer: null, lead: null, names: null, map: null, tick: null, key: false }))
    A[k] = people.guard(A[k], or);
  return A;
}
