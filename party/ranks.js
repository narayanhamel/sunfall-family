// The leaderboards, the feedback button, what is saved about you, and the day totals. Talks to server/src/board.js.
// Only what you do in the public cities counts for the boards, so nobody climbs them against easy bots. Your hero level counts everywhere.
'use strict';
window.RANKS = (() => {
  const AT = String(window.SUNFALL_SERVER || '').replace(/\/+$/, ''),
    KEY = 'sunfall.rank.1',
    K = { ...LIGHT, ...LIGHT.kit },
    time = n => {
      n = Math.round(n || 0);
      const h = Math.floor(n / 3600),
        m = Math.floor(n / 60) % 60;
      return h ? h + ' h ' + String(m).padStart(2, '0') : m + ':' + String(n % 60).padStart(2, '0');
    },
    BOARDS = [
      ['xp', 'Highest level', 'Your best hero.', q => 'Level ' + q.lv],
      ['kills', 'Most kills', 'All your lives together.'],
      ['streak', 'Longest killstreak', 'Kills in one life.'],
      ['light', 'Highest light', 'The most light you ever carried.'],
      ['god', 'Most time as a god', 'All your lives together.', q => time(q.v)],
      ['god1', 'Longest as a god', 'In one life.', q => time(q.v)],
      ['life', 'Longest time alive', 'In one life.', q => time(q.v)],
      ['time', 'Most time played', 'All your lives together.', q => time(q.v)],
    ],
    el = (t, c = '', x) => {
      const e = document.createElement(t);
      if (c) e.className = c;
      if (x != null) e.textContent = x;
      return e;
    },
    put = (a, ...l) => (a.append(...l.filter(Boolean)), a),
    go = (x, f, c = '') => {
      const b = el('button', c, x);
      b.type = 'button';
      b.onclick = f;
      return b;
    };
  const read = k => {
      try {
        return JSON.parse(localStorage.getItem(k) || 'null');
      } catch {
        return null;
      }
    },
    write = (k, v) => {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    };

  // ---------------------------------------------------------------- your own numbers, written down in the same way as the deeds
  const online = () => LAN && window.ONLINE?.isPublic(window.PARTY?.code);
  // From light.js, a few times a minute and at every death: what came on top, and how this life goes.
  function count(more, d, a) {
    if (more.deaths) tally('life', more.deaths);
    if (more.gods) tally('god', more.gods);
    tally('minutes', (more.time || 0) / 60);
    if (more.deaths && ++lives === 1) tally('second');
    if (!online()) return;
    const q = K.mergeDeeds(read(KEY), null),
      id = K.device,
      o = (q.by[id] ??= {});
    for (const k of Object.keys(more)) o[k] = +((o[k] || 0) + more[k]).toFixed(1);
    for (const k of Object.keys(q.best)) q.best[k] = Math.max(q.best[k], Math.round(+d[k] || 0));
    q.best.godLight = Math.max(q.best.godLight, Math.floor(Math.max(a.peak || 0, a.light || 0)));
    write(KEY, q);
  }
  let lives = 0;
  function mine() {
    const q = K.mergeDeeds(read(KEY), null),
      all = K.allDeeds(q),
      xp = [0, 1, 2].map(K.heroXP),
      c = xp.indexOf(Math.max(...xp)),
      n = Math.round;
    return {
      c,
      lv: K.level(c),
      xp: n(xp[c]),
      time: n(all.time),
      kills: n(all.kills),
      god: n(all.godTime),
      streak: n(q.best.kills),
      life: n(q.best.life),
      god1: n(q.best.godTime),
      light: n(q.best.godLight),
    };
  }

  // ---------------------------------------------------------------- the boards
  let data = null,
    at = 0,
    which = 'xp',
    wait = null;
  async function fetchRanks() {
    if (data && Date.now() - at < 15000) return data;
    wait ??= window
      .fetch(AT + '/ranks?me=' + encodeURIComponent(window.ONLINE?.account()?.name || ''), {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      .then(r => (r.ok ? r.json() : Promise.reject(Error())))
      .then(r => {
        data = r;
        at = Date.now();
        return r;
      })
      .finally(() => (wait = null));
    return wait;
  }
  function view() {
    const box = el('div', 'ranksV'),
      tabs = el('div', 'tabsR'),
      list = el('div', 'listR scroll'),
      foot = el('div', 'footR');
    tabs.setAttribute('role', 'tablist');
    let state = 'Loading…';
    const paint = () => {
      const [k, title, line, show = q => q.v.toLocaleString('en')] = BOARDS.find(b => b[0] === which),
        me = window.ONLINE?.account()?.name,
        own = mine();
      tabs.replaceChildren(
        ...BOARDS.map(b => {
          const t = go(b[1], () => {
            which = b[0];
            paint();
            list.scrollTo(0, 0);
          });
          t.setAttribute('role', 'tab');
          t.setAttribute('aria-selected', b[0] === which);
          return t;
        }),
      );
      const l = data?.boards?.[k] || [];
      list.replaceChildren(
        put(el('div', 'topR'), el('b', '', title), el('span', '', line)),
        ...(l.length
          ? l.map((q, i) => {
              const row = el(
                'div',
                'rowR' +
                  (me && q.name.toLowerCase() === me.toLowerCase() ? ' me' : '') +
                  (i < 3 ? ' p' + (i + 1) : ''),
              );
              return put(
                row,
                el('i', '', i + 1),
                el('b', '', q.name),
                el('span', '', C.classes[q.c]?.name || ''),
                el('em', '', show(q)),
              );
            })
          : [el('p', '', data ? 'Nobody is on this board yet. It can be yours.' : state)]),
      );
      const place = data?.me?.[k];
      put(
        (foot.replaceChildren(), foot),
        put(
          el('span'),
          'You: ',
          el('b', '', show({ v: own[k], lv: own.lv })),
          place ? ' · place ' + place : '',
        ),
        me
          ? el('small', '', place || !own[k] ? 'Updated every few minutes' : 'On the board in a few minutes')
          : go('Log in to get on the board', () => {
              close();
              window.ONLINE?.sheet?.();
            }),
      );
    };
    put(box, tabs, put(el('div', 'sideR'), list, foot));
    paint();
    fetchRanks().then(paint, () => {
      state = 'The leaderboards do not answer right now. Try again in a minute.';
      paint();
    });
    return box;
  }

  // ---------------------------------------------------------------- the page over everything, for the first screen and for the texts
  const page = el('div');
  page.id = 'ranksP';
  page.hidden = true;
  const close = () => {
    page.hidden = true;
  };
  function over(title, ...l) {
    page.replaceChildren(
      put(el('div', 'boxR'), put(el('header'), el('h2', '', title), go('Close', close)), ...l),
    );
    page.hidden = false;
    page.querySelector('button')?.focus?.({ preventScroll: true });
  }
  const open = () => over('Leaderboards', view());

  function feedback() {
    const text = el('textarea'),
      moods = el('div', 'moodR'),
      say = el('p', '', 'What did you like, what was annoying, what broke? Every message is read.');
    let mood = 0;
    text.maxLength = 1000;
    text.rows = 4;
    text.placeholder = 'Write it here…';
    text.setAttribute('aria-label', 'Your feedback');
    [
      [3, 'Fun'],
      [2, 'Okay'],
      [1, 'Not for me'],
    ].forEach(([n, x]) => {
      const b = go(x, () => {
        mood = mood === n ? 0 : n;
        for (const o of moods.children) o.setAttribute('aria-pressed', o === b && mood === n);
      });
      b.setAttribute('aria-pressed', false);
      moods.append(b);
    });
    const send = go(
      'Send',
      async () => {
        if (!text.value.trim() && !mood) {
          say.textContent = 'Choose how it was, or write something first.';
          return;
        }
        send.disabled = true;
        say.textContent = 'Sending…';
        const about = [
          typeof PATHS !== 'undefined' ? PATHS.VERSION : '',
          /iPhone|iPad/.test(navigator.userAgent)
            ? 'iPhone'
            : /Android/.test(navigator.userAgent)
              ? 'Android'
              : 'computer',
          'level ' + Math.max(...[0, 1, 2].map(K.level)),
          window.ONLINE?.account() ? 'logged in' : 'guest',
        ].join(' · ');
        const ok = await tell({ say: { text: text.value.trim(), mood, about } });
        say.textContent = ok ? 'Thank you, it arrived.' : 'That did not work. Try again in a minute.';
        send.disabled = false;
        if (ok) {
          text.value = '';
          setTimeout(close, 1400);
        }
      },
      'big',
    );
    over(
      'Your feedback',
      say,
      moods,
      text,
      send,
      el('small', '', 'Sent without your name. Do not write personal details.'),
    );
  }
  const SAVED = [
    [
      'On your own device',
      'Your heroes, levels, settings and numbers. Clear the data of this website and they are gone.',
    ],
    [
      'With a login',
      'Your name, a scrambled version of your password (never the password itself), your savegame, and your numbers on the leaderboards. Everybody can see the name and numbers on the leaderboards. No e-mail address.',
    ],
    [
      'For everybody',
      'We count how many people play, finish the tutorial and come back, and which errors happen. Without your name and without following you. No ads, no cookies, nothing is sold.',
    ],
    [
      'While you play',
      'Your device talks directly to the device or server that runs the city, so technically it can see your internet address. Cloudflare and GitHub deliver the game and see it too, as with every website.',
    ],
    [
      'Delete it',
      'In the menu: Settings, Login, "Delete my login". Your savegame and your place on the leaderboards go with it.',
    ],
  ];
  const privacy = () =>
    over('What we save', ...SAVED.map(([h, t]) => put(el('section'), el('h3', '', h), el('p', '', t))));

  // ---------------------------------------------------------------- for the maker only: the server checks the login
  const maker = () => window.ONLINE?.account()?.name?.toLowerCase() === 'narayan';
  const WORDS = {
    open: 'opened the game',
    new: 'of them for the first time',
    again: 'came back on another day',
    learn: 'started the tutorial',
    learned: 'finished it',
    skipped: 'skipped it',
    city: 'went into a city',
    offline: 'played offline',
    second: 'died and could go on',
    life: 'lives',
    god: 'times a god',
    minutes: 'minutes played',
    stuck: 'could not connect',
    login: 'new logins',
  };
  async function desk() {
    over('Alpha desk', el('p', '', 'Loading…'));
    let q;
    try {
      const a = window.ONLINE.account(),
        r = await window.fetch(AT + '/desk', {
          method: 'POST',
          body: JSON.stringify({ name: a.name, token: a.token }),
          signal: AbortSignal.timeout(8000),
        });
      q = await r.json();
      if (!r.ok) throw Error(q.text);
    } catch (e) {
      over('Alpha desk', el('p', '', e.message || 'No answer'));
      return;
    }
    const days = [...new Set(q.days.map(d => d.day))],
      of = (day, k) => q.days.find(d => d.day === day && d.k === k)?.n || 0,
      dayText = day =>
        Object.keys(WORDS)
          .filter(k => of(day, k))
          .map(k => of(day, k) + ' ' + WORDS[k]),
      when = t =>
        new Date(t).toLocaleString('nl-NL', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      said = q.said.map(
        m =>
          when(m.at) +
          ' · ' +
          ['', 'Not for me', 'Okay', 'Fun'][m.mood] +
          (m.mood ? ' · ' : '') +
          m.about +
          '\n' +
          m.text,
      ),
      oops = q.oops.map(o => o.n + '× ' + o.v + ' · ' + o.text),
      all = [
        'SUNFALL alpha desk, ' + new Date().toLocaleString('nl-NL'),
        q.players + ' names on the leaderboards',
        ...days.map(d => d + ': ' + dayText(d).join(', ')),
        'FEEDBACK',
        ...said,
        'ERRORS',
        ...oops,
      ].join('\n');
    const copy = go('Copy all for Claude', async () => {
      try {
        await navigator.clipboard.writeText(all);
        copy.textContent = 'Copied';
      } catch {
        copy.textContent = 'Copying is not allowed here';
      }
    });
    over(
      'Alpha desk',
      copy,
      ...days.map(d => put(el('section'), el('h3', '', d), el('p', '', dayText(d).join(' · ')))),
      put(
        el('section'),
        el('h3', '', 'Feedback (' + q.said.length + ')'),
        ...said.map(t => el('p', 'pre', t)),
      ),
      put(el('section'), el('h3', '', 'Errors (' + q.oops.length + ')'), ...oops.map(t => el('p', 'pre', t))),
    );
  }

  // ---------------------------------------------------------------- day totals: collected here, sent together now and then
  let waiting = {},
    told = 0;
  function tally(k, n = 1) {
    if (n > 0) waiting[k] = (waiting[k] || 0) + n;
  }
  async function tell(body, quick) {
    if (!AT || window.SUNFALL_DOWN) return false;
    try {
      const r = await window.fetch(AT + '/tell', {
        method: 'POST',
        body: JSON.stringify(body),
        referrerPolicy: 'no-referrer',
        ...(quick ? { keepalive: true } : { signal: AbortSignal.timeout(8000) }),
      });
      return r.ok;
    } catch {
      return false;
    }
  }
  function send(quick) {
    const count = {};
    for (const [k, v] of Object.entries(waiting)) if (Math.floor(v) > 0) count[k] = Math.floor(v);
    const seen = read('sunfall.party.oopsAt') || 0,
      oops = (read('sunfall.oops') || []).filter(o => o?.at > seen).slice(0, 5);
    if (!Object.keys(count).length && !oops.length) return;
    for (const k in count) waiting[k] -= count[k];
    if (oops.length) write('sunfall.party.oopsAt', Math.max(...oops.map(o => o.at)));
    told = Date.now();
    tell({ count, oops: oops.map(o => ({ text: String(o.text).slice(0, 300), v: o.v })) }, quick);
  }
  // Once a day per device, and the device itself remembers it: no number that could be used to follow somebody.
  (function today() {
    const day = new Date().toISOString().slice(0, 10),
      was = read('sunfall.party.day');
    if (was === day) return;
    tally('open');
    tally(was || K.allDeeds(K.loadDeeds()).games > 0 ? 'again' : 'new');
    write('sunfall.party.day', day);
  })();
  setTimeout(send, 15000);
  setInterval(() => Date.now() - told > 300000 && send(), 30000);
  document.addEventListener('visibilitychange', () => document.hidden && send(true));

  const css = el('style');
  css.textContent = `#ranksP{position:fixed;inset:0;z-index:74;display:grid;place-items:center;box-sizing:border-box;padding:calc(10px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left));background:#07121bf7;color:#eef3ee;font:500 15px/1.45 system-ui}#ranksP[hidden]{display:none}#ranksP,#ranksP *{box-sizing:border-box}
#ranksP .boxR{width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;gap:8px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}#ranksP .boxR *{touch-action:pan-y}#ranksP header{display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;top:0;background:#07121b;z-index:1}#ranksP h2{margin:0;font:400 24px Georgia,serif;color:#ffe08f}#ranksP h3{margin:6px 0 2px;font:700 15px system-ui;color:#ffe08f}#ranksP p{margin:0;color:#d9e0dd}#ranksP p.pre{white-space:pre-wrap;padding:6px 0;border-top:1px solid #bb955f33;overflow-wrap:anywhere}#ranksP small,.ranksV .footR small{color:#a9c1c4;font:500 13px/1.4 system-ui;letter-spacing:0;text-transform:none}
:is(#ranksP,#home .ranksV) button{min-height:44px;padding:6px 14px;border:1px solid #bb955f88;border-radius:8px;background:#132430;color:#f4ead2;font:600 14px system-ui;letter-spacing:0;text-transform:none}#ranksP button.big{min-height:54px;border-color:#ffe9b0;background:linear-gradient(#ffe3a0,#d89f49);color:#231503;font:700 18px Georgia,serif}#ranksP textarea{width:100%;min-height:96px;padding:10px;border:1px solid #bb955f88;border-radius:8px;background:#0b1720;color:#fff;font:500 16px/1.4 system-ui;resize:vertical;user-select:text;-webkit-user-select:text}.moodR{display:flex;gap:8px}.moodR button{flex:1}:is(.moodR button[aria-pressed=true],.tabsR button[aria-selected=true]){background:#3a2c12!important;border-color:#ffcf5c!important;color:#ffe08f!important}
.ranksV{display:grid;grid-template-columns:190px 1fr;gap:10px;min-height:0;flex:1;height:100%;text-align:left}#ranksP .ranksV{height:min(560px,calc(100vh - 90px));flex:none}.ranksV .tabsR{display:flex;flex-direction:column;gap:5px;overflow:auto;scrollbar-width:none;touch-action:pan-y}.ranksV .tabsR button{flex:none;min-height:40px;text-align:left}.ranksV .sideR{display:flex;flex-direction:column;min-height:0;min-width:0}.ranksV .listR{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}.ranksV .listR p{padding:14px 0}
.ranksV .topR{display:flex;gap:10px;align-items:baseline;padding:2px 8px 6px}.ranksV .topR b{font:400 18px Georgia,serif;color:#ffe08f}.ranksV .topR span{color:#a9c1c4;font-size:13px}.ranksV .rowR{display:grid;grid-template-columns:30px 1fr 74px 96px;gap:8px;align-items:center;min-height:36px;padding:2px 8px;border-top:1px solid #bb955f2b}.ranksV .rowR i{font-style:normal;color:#a9c1c4;font-variant-numeric:tabular-nums}.ranksV .rowR b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ranksV .rowR span{color:#a9c1c4;font-size:13px}.ranksV .rowR em{font-style:normal;font-weight:700;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.ranksV .rowR.me{background:#3a2c1299}.ranksV .rowR:is(.p1,.p2,.p3) :is(i,em){color:#ffcf5c}
.ranksV .footR{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;justify-content:space-between;padding:6px 8px 0;border-top:1px solid #bb955f88}.ranksV .footR small{color:#a9c1c4;font-size:13px}
@media(orientation:portrait) and (max-width:760px){.ranksV{grid-template-columns:1fr;grid-template-rows:auto 1fr}.ranksV .tabsR{flex-direction:row;touch-action:pan-x;padding-bottom:4px}#ranksP .boxR .tabsR,#ranksP .boxR .tabsR *{touch-action:pan-x}.ranksV .tabsR button{white-space:nowrap}.ranksV .rowR{grid-template-columns:28px 1fr 64px 84px}}
@media(max-height:420px) and (orientation:landscape){.ranksV .rowR{min-height:31px}.ranksV .tabsR button{min-height:38px}}
#gateP .alphaR{margin:0 0 4px;color:#a9c1c4;font-size:13px}#gateP .twoG{display:flex;gap:8px;margin:8px 0 2px}#gateP .twoG button{flex:1 1 0;padding:6px 8px;font-size:14px;line-height:1.25}#gateP .footG .aloneP{margin:0}#gateP .footG{align-items:center;display:flex;flex-wrap:wrap;justify-content:center;gap:2px 4px;margin-top:2px}#gateP .footG button{min-height:44px;padding:4px 10px;border:0;background:none;color:#cfd8d6;font-size:14px;text-decoration:underline;text-underline-offset:3px}`;
  document.head.append(css);
  document.body.append(page);
  return { count, mine, view, open, feedback, privacy, desk, maker, tally, send };
})();
