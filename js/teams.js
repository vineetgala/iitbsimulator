// The cricket panel: which games are on, who is in which team, settings, powers and the scorecard. It only shows what the server says
// (campus/cricket.mjs) and sends what you press; cricket.js holds the state.
import { GROUNDS, POWERS } from './ball.mjs';
const OVERS = [1, 2, 3, 5, 8, 10],
  CHOOSE = 3,
  WHY = {
    link: 'No links in a team name.',
    private: 'No phone numbers or addresses in a team name.',
    words: 'That name is not okay here.',
    name: 'That name is not available. Pick another.',
    many: 'This ground is full: eight games at once. Join one of them.',
    pin: 'That PIN is not right. It has four digits.',
    over: 'That game is over.',
    ban: 'The captain has taken you out of this game.',
    tries: 'Too many wrong PINs. Try again in a minute.',
    full: 'That team is full. Try the other one.',
    cap: 'You are the captain. Hand that over first.',
    match: 'You can take somebody out of the other team when the match is over.',
  };
export const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`,
  ov = (b) => `${Math.floor(b / 6)}.${b % 6}`;
// text always as text: names never become part of the page
export const h = (tag, o = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o))
    if (k === 'text') e.textContent = v;
    else if (k === 'cls') e.className = v;
    else if (/^(role|aria-|data-)/.test(k)) e.setAttribute(k, v);
    else e[k] = v;
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
};
export const result = (G) => {
  const r = G.res;
  if (!r) return '';
  if (r.won < 0) return 'A tie! Nobody wins.';
  return `${r.T[r.won]} win by ${r.by} ${r.by === 1 ? r.how.replace(/s$/, '') : r.how}`;
};

export function makeTeams({ box, state, send, opened, closed, watch }) {
  let form = null, // {id, team, pin, name}: what is still needed to join, or {make: 1}
    note = '',
    picks = null,
    armed = '',
    armedAt = 0,
    typed = {}; // what stands in the fields: the panel is made anew with every message
  const btn = (text, go, o = {}) => h('button', { cls: 'btn', type: 'button', text, onclick: go, 'data-k': text, ...o }),
    // things that cannot be undone ask once more
    sure = (key, text, go) =>
      btn(
        armed === key ? 'Sure?' : text,
        () => {
          const yes = armed === key && performance.now() - armedAt < 5000;
          armed = yes ? '' : key;
          armedAt = performance.now();
          if (yes) go();
          draw();
        },
        { 'data-k': key },
      ),
    seg = (label, L, now, go, off) =>
      h(
        'div',
        { cls: 'line' },
        h('span', { text: label }),
        h(
          'div',
          { cls: 'seg', role: 'group', 'aria-label': label },
          L.map(([v, t]) =>
            h('button', { type: 'button', text: t, disabled: !!off, 'aria-pressed': v === now, 'data-k': label + v, onclick: () => go(v) }),
          ),
        ),
      ),
    input = (o) =>
      h('input', {
        type: 'text',
        autocomplete: 'off',
        'aria-label': o.placeholder,
        value: typed[o.name] || '',
        oninput: (e) => (typed[o.name] = e.target.value),
        ...o,
      }),
    pinput = () => input({ name: 'pin', placeholder: 'PIN, four digits', inputMode: 'numeric', maxLength: 4, pattern: '\\d{4}' }),
    timer = (at) => h('b', { cls: 'tm', 'data-at': at, text: clock(Math.max(0, at - performance.now())) });

  // ---- before you are in a game
  function ask() {
    const f = form,
      go = (e) => {
        e.preventDefault();
        const v = (n) => e.target.elements[n]?.value.trim() || '';
        note = '';
        document.activeElement?.blur();
        if (f.make) send({ do: 'make', g: state.near, name: v('team'), ...(f.shut && { pin: v('pin') }) });
        else send({ do: 'join', id: f.id, team: f.team, name: v('team'), pin: v('pin') });
      };
    const pin = f.make ? f.shut : f.pin;
    return h(
      'form',
      { onsubmit: go },
      (f.make || f.name) && input({ name: 'team', placeholder: 'Name of your team', maxLength: 18 }),
      f.make &&
        seg(
          'Who may join',
          [
            [false, 'Everybody'],
            [true, 'With a PIN'],
          ],
          !!f.shut,
          (v) => {
            f.shut = v;
            draw(true);
          },
        ),
      pin && pinput(),
      h(
        'div',
        { cls: 'row' },
        h('button', { cls: 'btn go', text: f.make ? 'Start this game' : 'Join' }),
        btn('Back', () => {
          form = null;
          note = '';
          typed = {};
          draw(true);
        }),
      ),
    );
  }
  const status = (g) => {
    const s = g.S?.at(-1);
    if (s) return `${g.T[s[0]][0]} ${s[1]}/${s[2]} in ${ov(s[3])}${g.S[1] ? `, chasing ${g.S[0][1] + 1}` : ''}`;
    return { lobby: 'Waiting for players', pick: 'Picking powers', break: 'Break: the next match starts soon' }[g.st] || 'Innings break';
  };
  function card(g, cap) {
    const on = !/lobby|break/.test(g.st),
      join = (t) => {
        const f = { id: g.id, team: t, pin: g.pin, name: !g.T[t][1] };
        if (!f.pin && !f.name) return send({ do: 'join', id: g.id, team: t });
        form = f;
        note = '';
        draw(true);
      };
    return h(
      'div',
      { cls: 'game' },
      h('b', { text: g.T.map((T) => T[0] || 'Looking for a team').join(' v ') }),
      h('p', {
        text: `${status(g)} · ${g.overs} over${g.overs > 1 ? 's' : ''}${g.mode === 'special' ? ' · power-ups' : ''}${g.pin ? ' · private' : ''}`,
      }),
      h(
        'div',
        { cls: 'row' },
        g.T.map(([n, k], t) =>
          btn(k ? `Join ${n} (${k}/${cap})` : 'Bring the other team', () => join(t), {
            cls: 'btn' + (k ? ` t${t}` : ' go'),
            disabled: k >= cap,
            'data-k': `j${g.id}-${t}`,
          }),
        ),
        !g.pin && on && btn('Watch on TV', () => (watch(g.id), close()), { 'data-k': 'w' + g.id }),
      ),
      on && h('p', { text: 'A match is on: you come in before the next ball.' }),
    );
  }
  function lounge() {
    const L = state.list?.L || [],
      G = GROUNDS[state.near];
    if (!G)
      return [h('h2', { text: 'Cricket' }), h('p', { text: 'Walk up to a ground to play: Gymkhana, H2, H3 or the one in the west.' })];
    return [
      h('h2', { text: G.n }),
      form ? ask() : null,
      ...(form
        ? []
        : [
            h('p', {
              text: L.length
                ? 'Join a team, or start a game of your own. The computer plays whoever is missing.'
                : 'Nobody is playing here. Start a game: you can play it alone against the computer, and others can join.',
            }),
            ...L.map((g) => card(g, state.list.cap)),
            h(
              'div',
              { cls: 'row' },
              btn('New game', () => ((form = { make: 1 }), (note = ''), draw(true)), { cls: 'btn go' }),
            ),
          ]),
    ];
  }

  // ---- in a game
  const leave = (idle) => sure('leave', idle ? 'Leave the game' : 'Leave, the computer plays on for me', () => send({ do: 'leave' }));
  const stat = (m) => [m[6] || m[7] ? `${m[6]} (${m[7]})` : '', m[8] || m[10] ? `${m[8]}/${m[9]}` : ''].filter(Boolean).join(' · ');
  function side(G, t, M, me) {
    const T = G.T[t],
      boss = me && G.T[me[3]].cap === me[0],
      leads = boss && G.lead === me[3],
      idle = /lobby|break/.test(G.st);
    return h(
      'div',
      { cls: 'side t' + t },
      h('h3', { text: T.name || 'Computer XI' }),
      !T.cap && h('p', { text: idle ? 'The computer, until somebody joins.' : 'The computer plays this team.' }),
      M.filter((m) => m[3] === t).map((m) =>
        h(
          'div',
          { cls: 'man' + (m[1] ? '' : ' off') },
          h(
            'span',
            {},
            m[2] + (m === me ? ' (you)' : ''),
            T.cap === m[0] && h('i', { text: G.lead === t ? 'leader' : 'captain' }),
            m[4] ? h('i', { text: 'next ball' }) : null,
            !m[1] && h('i', { text: 'line dropped' }),
          ),
          h('small', { text: stat(m) }),
          boss &&
            m !== me &&
            m[3] === me[3] &&
            btn('Captain', () => send({ do: 'cap', n: m[0] }), { title: `Make ${m[2]} the captain`, 'data-k': 'c' + m[0] }),
          boss &&
            m !== me &&
            (m[3] === me[3] || (leads && (idle || m[4]))) &&
            sure('k' + m[0], 'Kick', () => send({ do: 'kick', n: m[0] })),
        ),
      ),
      me && me[3] !== t && idle && T.cap !== 0 && G.T[me[3]].cap !== me[0] && btn('Change to this team', () => send({ do: 'swap' })),
    );
  }
  function deal(G, me) {
    const T = G.T[me[3]],
      boss = T.cap === me[0];
    picks ||= { bat: [], bowl: [] };
    const group = (k, title) => [
      h('h3', { text: `${title}: ${boss ? `pick ${CHOOSE}` : ''}` }),
      h(
        'div',
        { cls: 'deal' },
        G.deal[k].map((x) =>
          h(
            'button',
            {
              type: 'button',
              disabled: !boss || !!T.picked,
              'aria-pressed': (T.picked ? T.pw[k].some((p) => p[0] === x) : picks[k].includes(x)) ? 'true' : 'false',
              'data-k': k + x,
              onclick: () => {
                const L = picks[k],
                  i = L.indexOf(x);
                if (i >= 0) L.splice(i, 1);
                else {
                  if (L.length >= CHOOSE) L.shift();
                  L.push(x);
                }
                draw();
              },
            },
            h('b', { text: POWERS[k][x][0] }),
            h('span', { text: POWERS[k][x][1] }),
          ),
        ),
      ),
    ];
    return [
      h('h2', {}, 'Pick your powers ', timer(G.tillAt)),
      h('p', {
        text: T.picked
          ? 'Done. Waiting for the other captain.'
          : boss
            ? 'Each works for one ball. Right guesses from the bench bring one back.'
            : 'Your captain is picking. Each works for one ball.',
      }),
      group('bat', 'For batting'),
      group('bowl', 'For bowling'),
      boss &&
        !T.picked &&
        h(
          'div',
          { cls: 'row' },
          btn('Take these', () => send({ do: 'picks', ...picks }), {
            cls: 'btn go',
            disabled: picks.bat.length < CHOOSE || picks.bowl.length < CHOOSE,
          }),
        ),
      h('div', { cls: 'row' }, leave()),
    ];
  }
  function room() {
    const G = state.G,
      me = G.M.find((m) => m[0] === G.me);
    if (G.st !== 'pick') picks = null;
    if (G.st === 'pick' && me && !me[4]) return deal(G, me);
    const boss = me && G.T[me[3]].cap === me[0],
      leads = boss && G.lead === me[3],
      idle = /lobby|break/.test(G.st),
      both = G.T.every((T) => T.cap);
    return [
      h(
        'h2',
        {},
        G.st !== 'break' ? GROUNDS[G.g].n : both ? 'Break. Next match in ' : 'Break',
        G.st === 'break' && both && timer(G.tillAt),
      ),
      G.res && idle && h('p', { cls: 'res' }, h('b', { text: result(G) }), G.res.name ? ` Best player: ${G.res.name}.` : ''),
      G.pin && h('p', {}, 'Private game. The PIN is ', h('b', { text: G.pin }), '.'),
      idle && !both && h('p', { text: 'Start now and the computer is the other team. Or wait: whoever joins it first gives it a name.' }),
      me?.[4] ? h('p', { text: 'You come in as soon as this ball is over.' }) : null,
      h('div', { cls: 'sides' }, side(G, 0, G.M, me), side(G, 1, G.M, me)),
      me &&
        idle && [
          seg(
            'Overs',
            OVERS.map((n) => [n, n]),
            G.overs,
            (n) => send({ do: 'set', overs: n }),
            !leads,
          ),
          seg(
            'Mode',
            [
              ['normal', 'Normal'],
              ['special', 'Power-ups'],
            ],
            G.mode,
            (m) => send({ do: 'set', mode: m }),
            !leads,
          ),
          !leads && h('p', { text: 'The leader sets this.' }),
        ],
      boss &&
        idle &&
        h(
          'form',
          {
            onsubmit: (e) => {
              e.preventDefault();
              const v = e.target.elements.team.value.trim();
              document.activeElement?.blur();
              typed = {};
              if (v) send({ do: 'name', name: v });
            },
          },
          h(
            'div',
            { cls: 'row' },
            input({ name: 'team', placeholder: 'New name for your team', maxLength: 18 }),
            h('button', { cls: 'btn', text: 'Rename' }),
          ),
        ),
      h(
        'div',
        { cls: 'row' },
        leads && idle && btn(G.st === 'break' ? 'Start now' : 'Start the match', () => send({ do: 'start' }), { cls: 'btn go' }),
        leads && both && btn('Hand over the lead', () => send({ do: 'lead' })),
        leave(idle || me?.[4]),
      ),
    ];
  }
  let nowOn = '';
  function draw(force) {
    if (box.hidden) return;
    const a = document.activeElement;
    if (!force && box.contains(a) && a.tagName === 'INPUT') return; // not while somebody types
    const k = box.contains(a) ? a.dataset.k : '',
      up = box.scrollTop,
      G = state.G,
      page = G?.me ? 'room' + G.st : 'lounge';
    if (page !== nowOn) {
      nowOn = page;
      typed = {};
      if (G?.me) form = null;
    }
    box.replaceChildren(
      h('button', { cls: 'x', type: 'button', 'aria-label': 'Close', text: '×', onclick: () => close() }),
      ...(G?.me ? room() : lounge()).flat(3).filter(Boolean),
      h('p', { cls: 'note', role: 'status', text: note }),
    );
    box.scrollTop = up;
    if (k) [...box.querySelectorAll('[data-k]')].find((e) => e.dataset.k === k)?.focus();
  }
  function open() {
    if (!box.hidden) return;
    box.hidden = false;
    note = '';
    form = null;
    typed = {};
    draw(true);
    opened();
  }
  function close() {
    if (box.hidden) return;
    if (box.contains(document.activeElement)) document.activeElement.blur();
    box.hidden = true;
    closed();
  }
  return {
    open,
    close,
    draw,
    get on() {
      return !box.hidden;
    },
    // a countdown somewhere in the panel
    tick() {
      if (!box.hidden) for (const e of box.querySelectorAll('.tm')) e.textContent = clock(Math.max(0, e.dataset.at - performance.now()));
    },
    no(why) {
      note = WHY[why] || 'That did not work.';
      if (why === 'pin' && form && !form.make) form.pin = 1;
      draw(true);
      return note;
    },
  };
}
