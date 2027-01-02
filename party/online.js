// Everything that talks to the SUNFALL server (folder server/): the list of cities, the Play button, logging in and the savegame.
// party.js draws the other screens and tells this file when something happens. Without an address of a server this file does nothing.
'use strict';
window.ONLINE = (() => {
  const AT = String(window.SUNFALL_SERVER || '').replace(/\/+$/, ''),
    KEY = 'sunfall.party.',
    get = k => {
      try {
        return localStorage.getItem(KEY + k);
      } catch {
        return null;
      }
    },
    set = (k, v) => {
      try {
        v == null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, v);
      } catch {}
    },
    el = (t, c = '', x) => {
      const e = document.createElement(t);
      if (c) e.className = c;
      if (x != null) e.textContent = x;
      return e;
    },
    go = (x, f, c = '') => {
      const b = el('button', c, x);
      b.type = 'button';
      b.onclick = f;
      return b;
    },
    isPublic = c => /^(EU|US)\d{3}$/.test(c || ''),
    nameOf = c => (c.startsWith('EU') ? 'Europe ' : 'US ') + Number(c.slice(2));

  async function ask(path, body, ms = 8000, more = {}) {
    const r = await window.fetch(AT + path, {
        ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(ms),
        ...more,
      }),
      o = await r.json().catch(() => ({}));
    return { ...o, status: r.status, ok: r.ok };
  }

  // ---------------------------------------------------------------- the list of cities
  // Without the server the game still works: ten fixed cities, through the public meeting point, without numbers.
  const FIXED = [
    ...Array.from({ length: 6 }, (_, i) => 'EU00' + (i + 1)),
    ...Array.from({ length: 4 }, (_, i) => 'US00' + (i + 1)),
  ].map(code => ({ code, name: nameOf(code), n: null, about: null }));
  let list = null,
    near = 'EU',
    full = 12;
  async function cities() {
    for (let i = 0; i < 2; i++)
      try {
        const r = await ask('/cities', null, 5000);
        if (!r.ok || !Array.isArray(r.cities)) throw Error();
        ({ cities: list, near, full } = r);
        return list;
      } catch {}
    if (!list) {
      window.SUNFALL_DOWN = true;
      list = FIXED;
    }
    return list;
  }
  // The relay addresses have to be there before the first line is made.
  const ready = AT
    ? ask('/relay', null, 4000).then(
        r => {
          if (r.ok && Array.isArray(r.iceServers)) window.SUNFALL_ICE = r.iceServers;
        },
        () => {},
      )
    : Promise.resolve();

  // The best ping on top, in steps of 10 ms; with the same ping the one with the most people. Then the empty ones, then the full ones.
  const msOf = c => pings.get(c.code)?.ms ?? c.about ?? 500,
    inOrder = () =>
      [...list].sort((a, b) => {
        const kind = c => (c.n >= full ? 2 : c.n ? 0 : 1),
          far = c => (c.code.startsWith(near) ? 0 : 1);
        if (kind(a) !== kind(b)) return kind(a) - kind(b);
        if (!a.n && (a.srv || 0) !== (b.srv || 0)) return (b.srv || 0) - (a.srv || 0);
        if (!a.n) return far(a) - far(b) || a.code.localeCompare(b.code);
        return Math.round(msOf(a) / 10) - Math.round(msOf(b) / 10) || b.n - a.n;
      }),
    // What the server needs to recommend a city: your highest hero level and the real pings.
    about = () =>
      '?lv=' +
      Math.max(...[0, 1, 2].map(LIGHT.level)) +
      '&pings=' +
      [...pings].filter(([, q]) => q.ms != null).map(([c, q]) => c + ':' + Math.max(1, Math.round(q.ms)));
  // Is there somebody to talk to: people, or a server of our own that runs it?
  const open = c => c?.n || (c?.srv ? 1 : 0),
    sameplace = c =>
      list
        .map(q => (q.srv && q.code.slice(0, 2) === c.code.slice(0, 2) ? pings.get(q.code)?.ms : null))
        .find(v => v != null);
  const pings = new Map(); // code -> { at, ms }
  let measuring = false;
  async function measure(paint) {
    if (measuring || window.SUNFALL_DOWN) return;
    measuring = true;
    try {
      await ready;
      const t = Date.now(),
        todo = list
          .filter(
            // Of the empty cities on a server one is enough: they all stand in the same place.
            (c, i, l) =>
              (c.n ||
                (c.srv &&
                  i === l.findIndex(q => q.srv && !q.n && q.code.slice(0, 2) === c.code.slice(0, 2)))) &&
              !(t - (pings.get(c.code)?.at || 0) < 60000),
          )
          .sort((a, b) => (a.about ?? 999) - (b.about ?? 999))
          .slice(0, 6);
      await Promise.all(
        todo.map(async c => {
          const ms = await NET.probe(c.code);
          pings.set(c.code, { at: Date.now(), ms });
          paint();
        }),
      );
    } finally {
      measuring = false;
    }
  }

  const css = el('style');
  css.textContent = `#gateP .citiesP{display:grid;gap:6px;margin:12px 0;text-align:left}#gateP .citiesP button{display:grid;grid-template-columns:1fr auto 64px;gap:12px;align-items:center;width:100%;min-height:44px;background:#132430e6}#gateP .citiesP .many{color:#cfd8d6;font-weight:500}#gateP .citiesP .busy{color:#8fe3ad}#gateP .citiesP .ms{text-align:right;color:#a9c1c4;font-weight:500;font-variant-numeric:tabular-nums}#gateP .loginP{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;margin:10px 0;color:#d9e0dd}#gateP .aloneP{display:flex;gap:6px;align-items:center;justify-content:center;margin-top:4px;font-size:14px;color:#cfd8d6}#gateP .aloneP button{min-height:44px;padding:4px 12px;font-size:14px}#gateP .aloneP button:only-child{border:0;background:none;color:#cfd8d6;text-decoration:underline;text-underline-offset:3px}#gateP button.big small{display:block;margin:1px 0 0;font:600 13px/1.3 system-ui;letter-spacing:0;text-transform:none;color:#4a3208;opacity:1}#gateP .citiesP button span:first-child{text-align:left}
@media(orientation:landscape) and (max-height:520px){#gateP>div.wideP{width:min(760px,100%);display:grid;grid-template-columns:1fr 1.15fr;gap:4px 24px;align-items:center}#gateP>div.wideP .citiesP{max-height:calc(100vh - 30px);overflow:auto;margin:0}}`;
  document.head.append(css);

  let timer = 0;
  // enter(code, people) goes in; friends() shows the old page with a code of your own.
  function gate(box, { enter, friends, offline, name }) {
    clearTimeout(timer);
    const alone = el('div', 'aloneP');
    alone.append(
      go('Play offline', () => {
        alone.replaceChildren(
          el('span', '', 'Bots:'),
          ...[
            ['Apprentice', 'Easy'],
            ['Experienced', 'Medium'],
            ['Elite', 'Hard'],
          ].map(([k, n]) =>
            go(n, () => {
              clearTimeout(timer);
              offline(k, n);
            }),
          ),
        );
      }),
    );
    const left = el('div'),
      rows = el('div', 'citiesP'),
      main = go('', play, 'big'),
      sub = el('small', '', 'Looking for cities…'),
      login = el('div', 'loginP'),
      card = el('div', 'wideP');
    main.append('Play', sub);
    async function play() {
      main.disabled = true;
      sub.textContent = 'Finding a city…';
      try {
        await ready;
        if (!list) await cities();
        const r = window.SUNFALL_DOWN
          ? { ok: true, code: FIXED[0].code, n: 0 }
          : await ask('/play' + about());
        if (!r.ok || !r.code) throw Error();
        enter(r.code, open(r));
      } catch {
        sub.textContent = 'No answer. Try again, or choose a city.';
      }
      main.disabled = false;
    }
    const paintLogin = () => {
      const a = account();
      login.replaceChildren(
        el(
          'span',
          '',
          a ? 'Logged in as ' + a.name : name() ? 'Guest: ' + name() : 'You can play as a guest',
        ),
        a ? go('Log out', async () => out()) : go('Log in', () => sheet(paintLogin)),
      );
    };
    const paint = () => {
      const q = list ? inOrder() : [],
        people = q.reduce((n, c) => n + (c.n || 0), 0);
      sub.textContent = !list
        ? 'Looking for cities…'
        : window.SUNFALL_DOWN
          ? 'Player numbers are not available now'
          : people
            ? people + (people === 1 ? ' player' : ' players') + ' online'
            : 'Be the first one in';
      rows.replaceChildren(
        ...q.map(c => {
          const b = go('', async () => {
              await ready;
              enter(c.code, open(c));
            }),
            m = pings.get(c.code)?.ms ?? (c.srv ? sameplace(c) : undefined),
            ms = m ?? c.about;
          b.append(
            el('span', '', c.name),
            el(
              'span',
              c.n ? 'many busy' : 'many',
              c.n == null
                ? ''
                : c.n >= full
                  ? 'Full'
                  : c.n
                    ? c.n + ' of ' + full
                    : c.srv
                      ? 'Open'
                      : 'Empty, you start it',
            ),
            el(
              'span',
              'ms',
              open(c) && ms != null ? (m == null ? '±' : '') + Math.max(1, Math.round(ms)) + ' ms' : '',
            ),
          );
          b.disabled = c.n >= full;
          return b;
        }),
      );
    };
    const two = el('div', 'twoG'),
      foot = el('div', 'footG');
    two.append(
      go('Private city with friends', () => {
        clearTimeout(timer);
        friends();
      }),
      go('Leaderboards', () => window.RANKS?.open()),
    );
    foot.append(
      alone,
      go('Feedback', () => window.RANKS?.feedback()),
      go('What we save', () => window.RANKS?.privacy()),
    );
    left.append(
      el('h1', '', 'SUNFALL'),
      el('p', 'alphaR', 'Alpha · things may break, progress may be reset'),
      main,
      login,
      two,
      foot,
    );
    card.append(left, rows);
    box.replaceChildren(card);
    box.hidden = false;
    paintLogin();
    paint();
    const again = async () => {
      if (!card.isConnected || box.hidden) return;
      if (!document.hidden) {
        await cities();
        paint();
        measure(paint);
      }
      timer = setTimeout(again, 12000);
    };
    again();
    press = play;
  }
  let press = null;
  // This city is full: the server knows another one.
  async function other(code) {
    try {
      const r = await ask('/play?region=' + code.slice(0, 2) + '&not=' + code);
      return r.ok ? r.code : null;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------- your name with a password, and the savegame that goes with it
  let hooks = null; // from party.js: { mySave, putBack, KEEP, playing, tell, name }
  const account = () => {
    if (!AT) return null;
    try {
      const a = JSON.parse(get('login'));
      return a?.name && a.token ? a : null;
    } catch {
      return null;
    }
  };
  // The password itself never leaves the phone: this takes a while to make on purpose, so guessing is slow.
  async function keyOf(name, password) {
    const u = t => new TextEncoder().encode(t),
      k = await crypto.subtle.importKey('raw', u(password), 'PBKDF2', false, ['deriveBits']),
      b = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: u('sunfall:' + name.toLowerCase()), iterations: 200000 },
        k,
        256,
      );
    return [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const free = async name => {
    try {
      const r = await ask('/name', { name }, 5000);
      return !(r.ok && r.taken);
    } catch {
      return true;
    }
  };
  // What a guest did on this phone is put aside while somebody is logged in, and is there again after logging out.
  const aside = () => {
      const o = {};
      for (const k of hooks.KEEP) o[k] = localStorage.getItem(k);
      set('guest', JSON.stringify({ name: get('name'), k: o }));
      for (const k of hooks.KEEP) localStorage.removeItem(k);
    },
    back = () => {
      let g = null;
      try {
        g = JSON.parse(get('guest'));
      } catch {}
      for (const k of hooks.KEEP) {
        const v = g?.k?.[k];
        v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
      }
      set('guest', null);
      set('name', g?.name || null);
    };
  let sent = '',
    sentAt = 0,
    busy = false,
    last = '';
  const stamp = () => hooks.KEEP.map(k => localStorage.getItem(k) || '').join('|');
  async function save(quick) {
    const a = account();
    if (!a || !hooks || busy) return;
    const k = stamp();
    if (k === sent) return;
    busy = true;
    try {
      const o = hooks.mySave(),
        r = await ask(
          '/save',
          {
            name: a.name,
            token: a.token,
            save: { save: o.save, at: o.at, n: o.n, lv: o.lv },
            rank: window.RANKS?.mine(),
          },
          8000,
          quick ? { keepalive: true } : {},
        );
      if (r.ok) {
        sent = k;
        set('sync', String(o.at));
        last = 'Saved at ' + new Date().toTimeString().slice(0, 5);
      } else if (r.status === 401) {
        set('login', null);
        hooks.tell('Please log in again', 3500);
      } else last = r.status === 409 ? 'A longer savegame comes in at the next start' : 'Not saved yet';
    } catch {
      last = 'Not saved yet, no connection';
    }
    busy = false;
  }
  // Played on another device since? Then that progress comes in when the game opens, never in the middle of a fight.
  async function catchUp() {
    const a = account();
    if (!a) return;
    try {
      const r = await ask('/load', { name: a.name, token: a.token, at: +get('sync') || 0 });
      if (r.status === 401) {
        set('login', null);
        return;
      }
      if (!r.save || hooks.playing()) return;
      hooks.putBack(r.save.save, true);
      set('sync', String(r.save.at));
      hooks.tell('Your progress from the other device is here', 0);
      setTimeout(() => location.reload(), 900);
    } catch {}
  }
  async function out() {
    const a = account();
    await save();
    if (stamp() !== sent && !confirmOut()) return;
    if (a) ask('/logout', { name: a.name, token: a.token }, 4000).catch(() => {});
    set('login', null);
    set('sync', null);
    back();
    setTimeout(() => location.reload(), 300);
  }
  let warned = 0;
  function confirmOut() {
    if (Date.now() - warned < 8000) return true;
    warned = Date.now();
    hooks.tell('Your last progress is not saved yet. Press again to log out anyway.', 5000);
    return false;
  }

  const page = el('div');
  page.id = 'adminP';
  page.hidden = true;
  function sheet(then) {
    const form = el('form'),
      name = el('input'),
      pass = el('input'),
      say = el(
        'p',
        '',
        'Played here before? Log in. New? Choose a name and a password, and your progress is saved.',
      ),
      shut = () => {
        page.hidden = true;
        then?.();
      },
      inn = el('button', 'big', 'Log in'),
      make = go('Make a new login', () => run('/signup'));
    inn.type = 'submit';
    name.placeholder = 'Name';
    name.maxLength = 14;
    name.autocomplete = 'username';
    name.value = hooks.name() || '';
    pass.placeholder = 'Password';
    pass.type = 'password';
    pass.autocomplete = 'current-password';
    name.setAttribute('aria-label', 'Login name');
    pass.setAttribute('aria-label', 'Password');
    async function run(path) {
      const n = hooks.tidy(name.value);
      if (n.length < 2 || pass.value.length < 6) {
        say.textContent = 'A name, and a password of at least 6 characters, please.';
        return;
      }
      inn.disabled = make.disabled = true;
      say.textContent = 'One moment…';
      try {
        const fresh = path === '/signup',
          o = fresh ? hooks.mySave() : null,
          r = await ask(path, {
            name: n,
            key: await keyOf(n, pass.value),
            ...(fresh ? { save: { save: o.save, at: o.at, n: o.n, lv: o.lv } } : {}),
          });
        if (!r.ok) throw Error(r.text || 'That did not work');
        pass.value = '';
        if (!fresh) {
          aside();
          if (r.save) hooks.putBack(r.save.save, true);
        }
        if (fresh) window.RANKS?.tally('login');
        set('login', JSON.stringify({ name: r.name, token: r.token }));
        set('name', r.name);
        set('sync', String((fresh ? o.at : r.save?.at) || 0));
        say.textContent =
          (fresh ? 'Done. Your progress is saved from now on, ' : 'Welcome back, ') + r.name + '.';
        setTimeout(() => location.reload(), 900);
      } catch (e) {
        say.textContent =
          e.name === 'TimeoutError' || e instanceof TypeError
            ? 'The server does not answer. Try again.'
            : e.message;
        inn.disabled = make.disabled = false;
      }
    }
    form.onsubmit = e => {
      e.preventDefault();
      run('/login');
    };
    form.append(name, pass, inn);
    const row = el('div', 'row2'),
      box = el('div');
    row.append(make, go('Back', shut));
    box.append(
      el('h2', '', 'Your login'),
      form,
      row,
      say,
      el(
        'p',
        '',
        'There is no e-mail address, so a forgotten password cannot be reset. Write it down, and do not use one you have elsewhere.',
      ),
    );
    page.replaceChildren(box);
    page.hidden = false;
  }
  function accountPage(repaint) {
    const a = account();
    if (!a) return sheet(repaint);
    const box = el('div'),
      row = el('div', 'row2'),
      say = el('p', '', last || 'Your progress is saved while you play.');
    let sure = false;
    const gone = go('Delete my login', async () => {
      if (!sure) {
        sure = true;
        gone.textContent = 'Really delete? This cannot be undone';
        return;
      }
      const r = await ask('/delete', { name: a.name, token: a.token }).catch(() => ({}));
      if (!r.ok) {
        say.textContent = 'That did not work. Try again.';
        return;
      }
      set('login', null);
      set('guest', null);
      say.textContent = 'Deleted. What you have on this device stays here.';
      setTimeout(() => location.reload(), 1200);
    });
    row.append(
      go('Save now', async () => {
        sent = '';
        await save();
        say.textContent = last;
      }),
      go('Log out', out),
      gone,
      go('Close', () => {
        page.hidden = true;
        repaint?.();
      }),
    );
    box.append(el('h2', '', 'Logged in as ' + a.name), say, row);
    page.replaceChildren(box);
    page.hidden = false;
  }
  function start(h) {
    hooks = h;
    if (!AT) return;
    document.body.append(page);
    if (account()) {
      sent = stamp();
      // A life that just ended, or two minutes of play.
      let was = false;
      setInterval(() => {
        const on = hooks.playing();
        if ((was && !on) || Date.now() - sentAt > 120000) {
          sentAt = Date.now();
          save();
        }
        was = on;
      }, 5000);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) save(true);
      });
    }
  }
  return {
    on: !!AT,
    press: () => press?.(),
    ready,
    isPublic,
    open,
    nameOf,
    gate,
    other,
    account,
    accountPage,
    sheet,
    catchUp,
    free,
    save,
    start,
    cities,
    pings,
  };
})();
