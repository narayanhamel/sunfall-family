// SUNFALL PARTY: everybody on his own phone, one shared Last Light. This file is only the screens around it:
// start or join, invite, who is here, a change of host, and the copy of your progress. net.js connects, city.js runs the city.
'use strict';
window.PARTY = (() => {
  const el = (t, c = '', x) => {
      const e = document.createElement(t);
      if (c) e.className = c;
      if (x != null) e.textContent = x;
      return e;
    },
    put = (e, ...l) => {
      e.append(...l.filter(q => q != null && q !== ''));
      return e;
    },
    go = (x, f, c = '') => {
      const b = el('button', c, x);
      b.type = 'button';
      b.onclick = f;
      return b;
    };
  const KEY = 'sunfall.party.',
    get = k => {
      try {
        return localStorage.getItem(KEY + k);
      } catch {
        return null;
      }
    },
    set = (k, v) => {
      try {
        localStorage.setItem(KEY + k, v);
      } catch {}
    };
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
    clean = t =>
      String(t || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5),
    random = n =>
      Array.from(crypto.getRandomValues(new Uint8Array(n)), v => LETTERS[v % LETTERS.length]).join('');
  // Who this phone is, for as long as its storage lives.
  let soul = get('soul');
  if (!/^[A-Z0-9]{16}$/.test(soul || '')) set('soul', (soul = random(16)));
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {}
  const css = el('style');
  css.textContent = `
#paths,#kit,#pathPreview,#district,#side,#pack,#kitBar,#vaultBar,#packInfo,#history,#againNow,#hostAdmin{display:none!important}
#gateP,#inviteP,#nameP,#adminP{position:fixed;inset:0;z-index:70;display:grid;place-items:center;overflow:auto;box-sizing:border-box;padding:calc(12px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));color:#eef3ee;background:#07121bf5;font:500 15px/1.4 system-ui;touch-action:pan-y}:is(#gateP,#inviteP,#nameP,#adminP)[hidden]{display:none}:is(#gateP,#inviteP,#nameP,#adminP) *{touch-action:pan-y}
#gateP{background:linear-gradient(#07121bb8,#07121bf2),url(horizons.webp) 50% 40%/cover}#gateP>div{width:min(430px,100%);text-align:center}#gateP h1{font-size:clamp(34px,11vw,58px);margin:0 0 6px}#gateP p{margin:8px 0;color:#d9e0dd}
:is(#gateP,#inviteP,#nameP,#adminP) button{min-height:46px;padding:8px 16px;border:1px solid #bb955f88;border-radius:8px;background:#132430;color:#f4ead2;font:600 15px system-ui;letter-spacing:0;text-transform:none}:is(#gateP,#inviteP,#nameP,#adminP) button.big{display:block;width:100%;min-height:58px;margin:12px 0;border-color:#ffe9b0;background:linear-gradient(#ffe3a0,#d89f49);color:#231503;font:700 19px Georgia,serif}:is(#gateP,#inviteP,#nameP,#adminP) button:disabled{opacity:.6}
#nameP{z-index:72;background:linear-gradient(#07121bd0,#07121bf7),url(horizons.webp) 50% 40%/cover}#nameP>div{width:min(360px,100%);text-align:center}#nameP h1{font-size:clamp(26px,8vh,46px);margin:0}#nameP p{margin:6px 0;color:#d9e0dd}#nameP .ask{font:400 21px Georgia,serif;color:#ffe08f}#nameP input{width:100%;min-height:52px;box-sizing:border-box;text-align:center;font:700 21px system-ui;color:#fff;background:#0b1720;border:1px solid #bb955f88;border-radius:8px}#nameP button.big{margin:9px 0}#adminP{z-index:73}#adminP>div{width:min(380px,100%);text-align:center}#adminP h2{margin:0 0 6px;font:400 23px Georgia,serif;color:#ffe08f}#adminP input{width:100%;min-height:46px;margin:4px 0;box-sizing:border-box;padding:4px 12px;font:600 16px system-ui;color:#fff;background:#0b1720;border:1px solid #bb955f88;border-radius:8px}#adminP button.big{margin:6px 0}#adminP p{margin:5px 0;color:#d9e0dd;font-size:14px}#adminP .row2{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}#gateP form{display:flex;gap:8px;justify-content:center}#gateP input{width:8.5em;min-height:46px;box-sizing:border-box;text-align:center;font:700 20px system-ui;letter-spacing:3px;text-transform:uppercase;color:#fff;background:#0b1720;border:1px solid #bb955f88;border-radius:8px}
#inviteP>div{display:grid;grid-template-columns:minmax(150px,290px) minmax(220px,380px);gap:14px 26px;align-items:start;width:min(700px,100%)}#inviteP h2{margin:0;font:400 24px Georgia,serif;color:#ffe08f}#qrP{padding:10px;background:#fff;border-radius:10px;box-sizing:border-box;width:100%;max-width:min(290px,72vh);aspect-ratio:1}#qrP svg{display:block;width:100%;height:100%}#inviteP .code{font:700 26px/1.1 system-ui;letter-spacing:6px;color:#ffe08f}#inviteP p{margin:4px 0;font-size:13.5px;color:#cfd8d6}#inviteP .row2{display:flex;flex-wrap:wrap;gap:8px;margin:9px 0}#inviteP label{display:grid;gap:3px;font-size:12.5px;color:#cfd8d6}#inviteP select{min-height:42px;padding:4px 8px;font:600 15px system-ui;color:#fff;background:#132430;border:1px solid #bb955f88;border-radius:8px}
#whoP{display:grid;gap:3px;margin:6px 0;max-height:34vh;overflow:auto}#whoP div{display:flex;justify-content:space-between;gap:10px;padding:4px 9px;border-radius:6px;background:#ffffff0d;font-size:14px}#whoP span:last-child{color:#a9c1c4;font-variant-numeric:tabular-nums}
@media(orientation:portrait) and (max-width:620px){#inviteP>div{grid-template-columns:1fr;justify-items:center;text-align:center}#inviteP .row2{justify-content:center}#whoP{width:100%;text-align:left}#qrP{width:min(250px,64vw)}}
#home .partyPill{display:flex;align-items:center;gap:7px;min-height:44px;padding:0 13px;white-space:nowrap;font-size:13.5px}#home .partyPill i{width:9px;height:9px;border-radius:50%;background:#e2a33c}#home .partyPill i.ok{background:#58d68d}
#moveP{position:fixed;left:50%;top:calc(17% + env(safe-area-inset-top));transform:translateX(-50%);z-index:60;max-width:82vw;padding:9px 18px;border:1px solid #dcb771;border-radius:9px;background:#0a151ff2;color:#ffe9bd;font:600 14.5px/1.35 system-ui;text-align:center;pointer-events:none}#moveP[hidden]{display:none}
#pingP{position:absolute;z-index:4;left:50%;top:calc(3px + env(safe-area-inset-top));transform:translateX(-50%);padding:1px 8px;border-radius:6px;background:#09121e99;color:#cfe9d6;font:600 11px/1.5 system-ui;pointer-events:none;white-space:nowrap}#pingP[hidden]{display:none}`;
  document.head.append(css);

  // ---------------------------------------------------------------- one line of news on top of everything
  const move = el('div');
  move.id = 'moveP';
  move.hidden = true;
  move.setAttribute('role', 'status');
  document.body.append(move);
  let moveTimer = 0;
  function tell(text, ms = 2600) {
    clearTimeout(moveTimer);
    move.textContent = text;
    move.hidden = !text;
    if (text && ms) moveTimer = setTimeout(() => (move.hidden = true), ms);
  }

  // ---------------------------------------------------------------- the screen stays on while you play or host
  let lock = null;
  async function awake() {
    try {
      if (!lock || lock.released) lock = await navigator.wakeLock.request('screen');
    } catch {}
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (playing || NET.hosting)) awake();
  });
  addEventListener(
    'pointerdown',
    () => {
      if (playing || NET.hosting) awake();
    },
    { passive: true },
  );

  // ---------------------------------------------------------------- your name, once, at the start of your first session
  // The name goes with the hidden number of this phone (soul). When there are accounts later, that number shows whose name it is.
  const tidyName = v =>
    String(v || '')
      .replace(/[^a-zA-Z0-9 _-]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 14);
  const nameBox = el('div');
  nameBox.id = 'nameP';
  nameBox.hidden = true;
  document.body.append(nameBox);
  // Whoever types a name that has a savegame gets that savegame. No password on purpose: we are among friends.
  const nameTaken = v =>
    (NET.roster?.() || []).some(a => !a.me && String(a.name || '').toLowerCase() === v.toLowerCase());
  function askName(then, start) {
    if (tidyName(get('name'))) {
      then?.();
      return;
    }
    if (!nameBox.hidden) return;
    const form = el('form'),
      box = el('input'),
      hint = ONLINE.on
        ? 'You play as a guest: your progress stays on this device. With a login it is saved for all your devices.'
        : 'Played before? Type the same name and your progress comes back. Names and progress are saved on a public page, so a nickname is fine.',
      say = el('p', '', hint),
      ok = el('button', 'big', 'This is me');
    ok.type = 'submit';
    box.maxLength = 14;
    box.autocomplete = 'off';
    box.spellcheck = false;
    box.setAttribute('aria-label', 'Your name');
    box.placeholder = 'Name';
    const use = v => {
      set('name', v);
      if (!get('named')) set('named', String(Date.now()));
      $('name').value = v;
      NET.setName?.(v);
      nameBox.hidden = true;
      box.blur();
      document.querySelectorAll('#home input').forEach(i => (i.value = v));
      then?.();
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (ok.disabled) return;
      const v = tidyName(box.value);
      if (v.length < 2) {
        say.textContent = 'At least 2 letters or numbers, please.';
        box.focus();
        return;
      }
      if (nameTaken(v)) {
        say.textContent = v + ' is already here. Choose another name.';
        box.focus();
        return;
      }
      if (ONLINE.on) {
        ok.disabled = true;
        const free = await ONLINE.free(v);
        ok.disabled = false;
        if (free) use(v);
        else say.textContent = v + ' has a login. Is that you? Then log in. Otherwise choose another name.';
        return;
      }
      ok.disabled = true;
      ok.textContent = 'Looking for your savegame…';
      const q = await findSave(v);
      ok.disabled = false;
      ok.textContent = 'This is me';
      if (!q || q.id === id6) {
        use(v);
        return;
      }
      isItYou(
        q,
        () => {
          if (start)
            try {
              sessionStorage.setItem(KEY + 'start', start);
            } catch {}
          comeBack(q);
        },
        () => {
          nameBox.replaceChildren(page);
          say.textContent = 'Then choose another name.';
          box.value = '';
          box.focus();
        },
      );
    };
    form.append(box, ok);
    const page = put(
      el('div'),
      el('h1', '', 'SUNFALL'),
      el('p', 'ask', 'What is your name?'),
      form,
      say,
      ONLINE.on ? go('Log in', () => ONLINE.sheet()) : '',
    );
    nameBox.replaceChildren(page);
    nameBox.hidden = false;
    setTimeout(() => box.focus(), 60);
  }
  function isItYou(q, yes, no) {
    nameBox.replaceChildren(
      put(
        el('div'),
        el('h1', '', 'SUNFALL'),
        el('p', 'ask', 'Welcome back, ' + q.name + '?'),
        el(
          'p',
          '',
          'There is a savegame with this name' +
            (q.lv ? ', highest hero level ' + q.lv : '') +
            ', from ' +
            new Date(q.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) +
            '.',
        ),
        go('Yes, that is me', yes, 'big'),
        go('No, I am somebody else', no),
      ),
    );
    nameBox.hidden = false;
  }
  // The savegame goes into this phone, together with what is already here, and the page starts again with it.
  function comeBack(q) {
    try {
      putBack(q.save, true);
    } catch (e) {
      nameBox.hidden = true;
      tell(e.message || 'That did not work', 3500);
      return;
    }
    set('name', q.name);
    set('named', String(q.since || Date.now()));
    set('sync', String(q.at));
    nameBox.hidden = true;
    tell('Welcome back, ' + q.name, 0);
    setTimeout(() => location.reload(), 700);
  }

  // ---------------------------------------------------------------- start or join
  let good = false,
    note = '',
    code = '',
    pillEl = null;
  NET.watch((t, ok) => {
    note = t || '';
    good = !!ok;
    pillNow();
  });
  const link = () => location.origin + location.pathname.replace(/index\.html$/, '') + '#' + code;
  const gate = el('div');
  gate.id = 'gateP';
  gate.hidden = true;
  document.body.append(gate);
  function keep(c) {
    code = c;
    if (location.hash.slice(1) !== c) history.replaceState(null, '', '#' + c);
  }
  // A city everybody can walk into: join when somebody is in it, otherwise this phone starts it.
  function enter(c, people) {
    if (!tidyName(get('name'))) {
      askName(() => enter(c, people));
      return;
    }
    keep(c);
    gate.hidden = true;
    awake();
    NET.setName?.(get('name'));
    tell('Going to ' + ONLINE.nameOf(c) + '…', 0);
    const begin = () => NET.host(c, { mode: 'Mixed', bots: 14 }),
      there = () => {
        if (move.textContent.startsWith('Going to')) tell('');
        pillNow();
      },
      // No line after all this time. Is the host gone, then this phone starts the city. Is he still there, then these two phones cannot reach each other.
      stuck = async () => {
        window.RANKS?.tally('stuck');
        const l = await ONLINE.cities().catch(() => []);
        if (good || code !== c) return;
        const q = l.find(q => q.code === c);
        if (!q?.n && !q?.srv) return begin();
        tell('');
        gate.replaceChildren(
          put(
            el('div'),
            el('h1', '', 'SUNFALL'),
            el(
              'p',
              '',
              'Your phone cannot reach the host of ' +
                ONLINE.nameOf(c) +
                (NET.relayFull
                  ? '. The line for mobile data is full for today. On wifi it works.'
                  : '. That can happen on mobile data. On wifi it mostly works.'),
            ),
            go('Another city', () => leaveTo(''), 'big'),
            go('Try again', () => leaveTo(c)),
          ),
        );
        gate.hidden = false;
      };
    window.RANKS?.tally('city');
    (people ? NET.join(c).catch(stuck) : begin()).then(there, there);
    pillNow();
  }
  // Another city means a fresh page: one page lives in one city.
  const leaveTo = c => {
    history.replaceState(null, '', location.pathname + location.search + (c ? '#' + c : ''));
    location.reload();
  };
  async function full() {
    tell('This city is full. Finding another one…', 0);
    const c = ONLINE.on && ONLINE.isPublic(code) ? await ONLINE.other(code) : null;
    if (!c) {
      tell('The city is full');
      return;
    }
    leaveTo(c);
  }
  function openCity(c) {
    if (!tidyName(get('name'))) {
      askName(() => openCity(c), c);
      return;
    }
    keep(c);
    set('mine', c);
    set('last', c);
    gate.hidden = true;
    awake();
    NET.setName?.($('name').value.trim() || get('name') || '');
    tell('Opening the city…', 0);
    const show = () => {
      tell('');
      invite(true);
    };
    Promise.resolve(NET.host(c, { mode: get('mode') || 'Mixed', bots: Number(get('fighters') || 14) })).then(
      show,
      show,
    );
  }
  function visit(c) {
    keep(c);
    set('last', c);
    gate.hidden = true;
    pillNow();
    askName();
    NET.setName?.($('name').value.trim() || get('name') || '');
    NET.join(c).catch(e => {
      if (good || code !== c || playing) return;
      // My own city, and nobody is in it any more: open it again without asking.
      if (
        c === get('mine') &&
        /unavailable|not open/i.test((e?.type || '') + ' ' + (e?.message || '') + ' ' + note)
      ) {
        openCity(c);
        return;
      }
      gate.replaceChildren(
        put(
          el('div'),
          el('h1', '', 'SUNFALL'),
          el('p', '', 'City ' + c + ' does not answer. Is the wifi on, and is somebody still in it?'),
          go('Try again', () => visit(c), 'big'),
          go('Nobody is in it: start it here', () => openCity(c)),
          ' ',
          go('Another city', () => {
            code = '';
            history.replaceState(null, '', location.pathname);
            welcome();
          }),
        ),
      );
      gate.hidden = false;
    });
  }
  // Playing on this device alone: LAN is the switch in the page between the shared city and a city of your own.
  const local = on => {
    LAN = !on;
  };
  let alone = '';
  function offline(mode, name) {
    FIRST.bots = mode;
    window.RANKS?.tally('offline');
    alone = name;
    local(true);
    gate.hidden = true;
    pillNow();
  }
  // After the tutorial: straight to where people are.
  function begin() {
    welcome();
    if (ONLINE.on) ONLINE.press();
  }
  function welcome(friends) {
    if (ONLINE.on && friends !== true) {
      ONLINE.gate(gate, { offline, enter, friends: () => welcome(true), name: () => tidyName(get('name')) });
      return;
    }
    const mine = get('mine'),
      last = get('last'),
      form = el('form'),
      box = el('input'),
      card = el('div');
    box.placeholder = 'Code';
    box.maxLength = 5;
    box.autocomplete = 'off';
    box.setAttribute('aria-label', 'City code');
    form.append(
      box,
      go('Join', () => form.requestSubmit()),
    );
    form.onsubmit = e => {
      e.preventDefault();
      const v = clean(box.value);
      if (v.length === 5) visit(v);
    };
    put(
      card,
      el('h1', '', 'SUNFALL'),
      el('p', '', 'One of you starts the city. Everybody else scans the QR code with his own phone.'),
      go(mine ? 'Open my city again' : 'Start a city', () => openCity(mine || random(5)), 'big'),
      last && last !== mine ? go('Back to city ' + last, () => visit(last)) : '',
      el('p', '', 'Did you get a code?'),
      form,
    );
    if (ONLINE.on)
      card.append(
        el('p'),
        go('Back', () => welcome()),
      );
    gate.replaceChildren(card);
    gate.hidden = false;
  }

  // ---------------------------------------------------------------- invite, who is here, settings of the host
  const sheet = el('div');
  sheet.id = 'inviteP';
  sheet.hidden = true;
  document.body.append(sheet);
  const who = el('div');
  who.id = 'whoP';
  const humans = () => {
    const l = NET.people?.() || [];
    return l.length ? l : playing ? s.players.filter(a => !a.bot).map(a => ({ name: a.name })) : [];
  };
  function paintWho() {
    if (sheet.hidden) return;
    const all = NET.roster?.() || [],
      rtt = new Map((NET.people?.() || []).map(a => [a.name, a.rtt])),
      l = all.length
        ? all.map(a => ({
            name: (a.name || 'Somebody') + (a.me ? ' (you)' : ''),
            host: a.host,
            rtt: rtt.get(a.name),
          }))
        : humans(),
      key = JSON.stringify([l.map(a => [a.name, a.host, Math.round(a.rtt || 0)]), NET.hosting, note]);
    if (who.dataset.key === key) return;
    who.dataset.key = key;
    who.replaceChildren(
      ...(l.length
        ? l.map(a =>
            put(
              el('div'),
              el('span', '', a.name),
              el('span', '', a.host ? 'host' : a.rtt ? Math.round(a.rtt) + ' ms' : ''),
            ),
          )
        : [el('p', '', 'Nobody is here yet.')]),
    );
  }
  function invite(first) {
    const qr = el('div');
    qr.id = 'qrP';
    const q = qrcode(0, 'M');
    q.addData(link());
    q.make();
    qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    const copy = go('Copy link', async () => {
      try {
        await navigator.clipboard.writeText(link());
        copy.textContent = 'Copied ✓';
      } catch {
        copy.textContent = link();
      }
      setTimeout(() => (copy.textContent = 'Copy link'), 2500);
    });
    const share = navigator.share
      ? go('Share link', () =>
          navigator.share({ title: 'SUNFALL', text: 'Play SUNFALL with us', url: link() }).catch(() => {}),
        )
      : '';
    const pick = (label, key, now, options, use) => {
      const l = el('label', '', label),
        n = el('select');
      for (const [v, t] of options) {
        const o = el('option', '', t);
        o.value = v;
        n.append(o);
      }
      n.value = String(now);
      n.onchange = () => {
        set(key, n.value);
        use(n.value);
      };
      l.append(n);
      return l;
    };
    const settings =
      NET.hosting && !ONLINE.isPublic(code)
        ? put(
            el('div', 'row2'),
            pick(
              'Fighters in the city',
              'fighters',
              get('fighters') || 14,
              [
                [6, '6, small'],
                [10, '10'],
                [14, '14, full'],
              ],
              v => NET.setBots(Number(v)),
            ),
            pick(
              'Bots are',
              'mode',
              get('mode') || 'Mixed',
              [
                ['Apprentice', 'Easy'],
                ['Mixed', 'Mixed'],
                ['Experienced', 'Normal'],
                ['Elite', 'Hard'],
              ],
              v => NET.setMode(v),
            ),
          )
        : '';
    const right = put(
      el('div'),
      el('h2', '', 'Scan to join'),
      el('div', 'code', ONLINE.isPublic(code) ? ONLINE.nameOf(code) : code),
      put(el('div', 'row2'), copy, share, ONLINE.on ? go('Another city', () => leaveTo('')) : ''),
      who,
      settings,
      el(
        'p',
        '',
        NET.hosting
          ? 'This device runs the city now. If it stops, somebody else takes over by himself.'
          : 'The city goes on as long as one of you is in it.',
      ),
      go(
        first ? 'Go to my hero' : 'Back',
        () => {
          sheet.hidden = true;
        },
        'big',
      ),
    );
    who.dataset.key = '';
    sheet.replaceChildren(put(el('div'), qr, right));
    sheet.hidden = false;
    paintWho();
  }
  setInterval(() => {
    paintWho();
    pillNow();
  }, 1000);

  // ---------------------------------------------------------------- the button on the first screen
  function pill() {
    pillEl = go('', () => (alone ? leaveTo('') : invite(false)), 'partyPill');
    pillEl.append(el('i'), el('span'));
    pillNow();
    return pillEl;
  }
  function pillNow() {
    if (!pillEl?.isConnected && !pillEl?.lastChild) return;
    const n = humans().length,
      t = alone
        ? 'Offline, ' + alone + ' · Go online'
        : !code
          ? 'No city'
          : good
            ? ONLINE.isPublic(code)
              ? ONLINE.nameOf(code) + (n ? ' · ' + n + ' playing' : '')
              : n
                ? n + ' playing · Invite'
                : 'Invite'
            : 'Connecting…';
    if (pillEl.lastChild.textContent !== t) pillEl.lastChild.textContent = t;
    pillEl.firstChild.className = good ? 'ok' : '';
    pillEl.title = note;
  }

  // ---------------------------------------------------------------- the host changes
  NET.onMove?.(m => {
    if (m.phase === 'lost') tell('The connection is gone. Looking for the city…', 0);
    else if (m.phase === 'moving')
      tell(m.me ? 'You keep the city alive now…' : (m.host || 'Somebody') + ' keeps the city alive now…', 0);
    else {
      tell(m.me ? 'You are the host now. Keep this page open.' : 'Back in the city', 2200);
      if (m.me) awake();
    }
    pillNow();
  });
  let away = false;
  setInterval(() => {
    const lost = LAN && playing && (reconnecting || performance.now() - lastPacket > 1500);
    if (lost && move.hidden) tell('Coming back into the city…', 0);
    else if (!lost && away && !move.hidden && move.textContent.startsWith('Coming back')) tell('');
    away = lost;
  }, 400);

  // ---------------------------------------------------------------- ping, only for who wants to see it
  const ping = el('div');
  ping.id = 'pingP';
  ping.hidden = true;
  $('hud').append(ping);
  const pingOn = () => get('ping') === 'on';
  setInterval(() => {
    ping.hidden = !pingOn() || !playing || !LAN;
    if (ping.hidden) return;
    const n = NET.stats;
    ping.textContent =
      (NET.hosting ? 'host' : n.ping == null ? '…' : Math.round(n.ping) + ' ms') +
      ' · ' +
      fps +
      ' fps' +
      (n.loss > 0.02 ? ' · lost ' + Math.round(n.loss * 100) + '%' : '') +
      (window.QUALITY ? ' · ' + QUALITY.level : '');
  }, 1000);

  // ---------------------------------------------------------------- a copy of your progress, as a file or as text
  const KEEP = [
    'sunfall.legacy.1',
    'sunfall.items.1',
    'sunfall.runes.1',
    'sunfall.school.1',
    'sunfall.controls.1',
    'sunfall.crown.1',
    'sunfall.deeds.1',
    'sunfall.tree.1',
    'sunfall.shop.1',
    'sunfall.paths.1',
    'sunfall.relics.1',
    'sunfall.rank.1',
  ];
  const b64 = u => {
      let t = '';
      for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192));
      return btoa(t);
    },
    un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  function backup(bare) {
    const o = { v: 1, at: Date.now(), name: $('name').value, k: {} };
    for (const k of KEEP) {
      const v = localStorage.getItem(k);
      if (v != null) o.k[k] = v;
    }
    if (!bare && own.length) o.log = { id: id6, ...about(), l: own.slice(-300) };
    return 'SUNFALL1.' + b64(fflate.deflateSync(new TextEncoder().encode(JSON.stringify(o)), { level: 9 }));
  }
  function putBack(text, newer) {
    const m = /SUNFALL1\.([A-Za-z0-9+/=\s]+)/.exec(String(text || ''));
    if (!m) throw Error('This is not a Sunfall backup');
    const o = JSON.parse(new TextDecoder().decode(fflate.inflateSync(un64(m[1].replace(/\s/g, '')))));
    if (o?.v !== 1 || !o.k) throw Error('This is not a Sunfall backup');
    // What only grows is put together, so an old copy never takes anything away.
    const json = t => {
        try {
          return JSON.parse(t);
        } catch {
          return null;
        }
      },
      both = {
        'sunfall.crown.1': LIGHT.merge,
        'sunfall.deeds.1': LIGHT.mergeDeeds,
        'sunfall.rank.1': LIGHT.mergeDeeds,
        'sunfall.tree.1': LIGHT.mergeTree,
        'sunfall.shop.1': HOME.merge,
        'sunfall.paths.1': BUILDS.mergeRoutes,
        'sunfall.relics.1': RELICS.merge,
      };
    for (const k of KEEP) {
      if (typeof o.k[k] !== 'string' || o.k[k].length > 400000) continue;
      const v = json(o.k[k]);
      if (v == null) continue;
      if (both[k]) localStorage.setItem(k, JSON.stringify(both[k](v, json(localStorage.getItem(k)))));
      else if (newer || localStorage.getItem(k) == null) localStorage.setItem(k, o.k[k]);
    }
    if (o.name && !$('name').value) set('name', String(o.name).slice(0, 14));
  }
  function saveFile() {
    const text = backup(),
      name = 'Sunfall ' + ($('name').value.replace(/[^a-zA-Z0-9 _-]/g, '') || 'progress') + '.txt',
      file = new File([text], name, { type: 'text/plain' });
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], title: 'Sunfall progress' }).catch(() => {});
      return;
    }
    const a = el('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function loadFile() {
    const i = el('input');
    i.type = 'file';
    i.accept = '.txt,text/plain';
    i.onchange = async () => {
      try {
        putBack(await i.files[0].text());
        tell('Your progress is back', 1200);
        setTimeout(() => location.reload(), 900);
      } catch (e) {
        tell(e.message || 'That did not work', 3500);
      }
    };
    i.click();
  }
  // Buttons for the settings page.
  const settings = repaint => [
    go('Save a copy of my progress', saveFile),
    go('Put a copy back', loadFile),
    go('Show ping: ' + (pingOn() ? 'on' : 'off'), () => {
      set('ping', pingOn() ? 'off' : 'on');
      repaint();
    }),
    ONLINE.on
      ? go(ONLINE.account() ? 'Login: ' + ONLINE.account().name : 'Log in', () => ONLINE.accountPage(repaint))
      : go('Admin: ' + (admin ? 'saving to GitHub' : 'off'), () => adminPage(repaint)),
    ...(own.length || reports.size
      ? [
          go('Collect reports here: ' + (collects() ? 'on' : 'off'), () => {
            set('collect', collects() ? 'off' : 'on');
            repaint();
          }),
          go(
            'Test report (' + Math.max(1, reports.size) + (reports.size > 1 ? ' phones)' : ' phone)'),
            () => {
              const x = reportText(),
                n = 'Sunfall test report.txt',
                f = new File([x], n, { type: 'text/plain' });
              if (navigator.canShare?.({ files: [f] })) {
                navigator.share({ files: [f], title: 'Sunfall test report' }).catch(() => {});
                return;
              }
              const a = el('a');
              a.href = URL.createObjectURL(f);
              a.download = n;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 4000);
              tell('Saved as a file');
            },
          ),
        ]
      : []),
  ];

  // ---------------------------------------------------------------- how well it ran on every phone: only technical numbers
  // Every phone keeps its own numbers of the evening and tells them to the host. When the host changes, everybody tells the new one everything again,
  // so whoever hosts has the story of all phones. Nothing goes to the internet: it leaves the phone only when somebody copies the report.
  const TODAY = 5 * 86400e3,
    read = (k, d) => {
      try {
        return JSON.parse(localStorage.getItem(KEY + k)) || d;
      } catch {
        return d;
      }
    },
    put2 = (k, v) => {
      try {
        localStorage.setItem(KEY + k, JSON.stringify(v));
      } catch {}
    };
  let own = read('own', []).filter(q => Date.now() - q.t < TODAY),
    moves = 0;
  const id6 = soul.slice(0, 6),
    reports = new Map(read('reports', []).filter(([, o]) => Date.now() - (o.last || 0) < TODAY));
  // Who owns a name later on: only this phone knows its number, the others get a print of it.
  let claim = '';
  try {
    crypto.subtle?.digest('SHA-256', new TextEncoder().encode('sunfall:' + soul)).then(b => {
      claim = [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
    });
  } catch {}
  const about = () => ({
    claim,
    since: +get('named') || 0,
    name: $('name').value.trim().slice(0, 14),
    ua: navigator.userAgent.slice(0, 160),
    px: [innerWidth, innerHeight, devicePixelRatio],
    mem: navigator.deviceMemory,
    cores: navigator.hardwareConcurrency,
    gpu: window.QUALITY?.info?.().gpu,
    v: PATHS.VERSION,
  });
  function learn(k, me, l) {
    const o = reports.get(k) || { l: [] };
    Object.assign(o, me);
    const have = new Set(o.l.map(q => q.t));
    for (const q of l || []) if (q && Number.isFinite(q.t) && !have.has(q.t)) o.l.push(q);
    o.l.sort((a, b) => a.t - b.t);
    if (o.l.length > 600) o.l.splice(0, o.l.length - 600);
    o.last = Date.now();
    reports.set(k, o);
  }
  // The progress of everybody, for the day there is a real database: the newest copy per phone.
  const saves = new Map(read('saves', []).filter(q => Array.isArray(q) && typeof q[1]?.save === 'string'));
  let sentSave = '';
  const goodSave = o =>
      typeof o?.save === 'string' &&
      /^SUNFALL1\.[A-Za-z0-9+/=]{20,14000}$/.test(o.save) &&
      Number.isFinite(o.at) &&
      !!tidyName(o.name),
    better = (a, b) => !b || (a.n || 0) > (b.n || 0) || ((a.n || 0) === (b.n || 0) && a.at > b.at);
  const tidySave = (id, o) => ({
    id: String(id || '').slice(0, 8),
    name: tidyName(o.name),
    claim: String(o.claim || '').slice(0, 64),
    since: +o.since || 0,
    at: o.at,
    n: +o.n || 0,
    lv: +o.lv || 0,
    save: o.save,
  });
  function keepSave(id, o) {
    if (!goodSave(o)) return;
    const was = saves.get(id);
    if (was && was.at >= o.at) return;
    if (!was && saves.size > 40) return;
    saves.set(id, tidySave(id, o));
  }
  // n only grows with playing: with it a new, empty phone can never replace a savegame that has more in it.
  const mySave = () => {
    const d = LIGHT.allDeeds(LIGHT.loadDeeds());
    return {
      save: backup(true),
      at: Date.now(),
      name: get('name'),
      claim,
      since: +get('named') || 0,
      n: Math.round(d.games + d.kills + d.deaths + d.time / 60),
      lv: Math.max(...[0, 1, 2].map(LIGHT.level)),
    };
  };
  const low = v => tidyName(v).toLowerCase(),
    nameFile = v => 'players/' + low(v) + '.json';
  function newestByName() {
    const by = new Map();
    for (const o of saves.values()) if (o.name && better(o, by.get(low(o.name)))) by.set(low(o.name), o);
    return by;
  }
  // Two places know savegames: the city you are in, and the public page on GitHub. The one with the most played wins.
  const DATA = 'narayanhamel/sunfall-family',
    BRANCH = 'data',
    soon = (ms, q) => Promise.race([q, new Promise(y => setTimeout(y, ms, null))]).catch(() => null);
  async function fromGitHub(name) {
    const path = nameFile(name).split('/').map(encodeURIComponent).join('/');
    for (const [u, h] of [
      [
        'https://api.github.com/repos/' + DATA + '/contents/' + path + '?ref=' + BRANCH,
        { Accept: 'application/vnd.github.raw+json' },
      ],
      ['https://raw.githubusercontent.com/' + DATA + '/' + BRANCH + '/' + path, {}],
    ])
      try {
        const r = await window.fetch(u, { headers: h, cache: 'no-store', referrerPolicy: 'no-referrer' });
        if (r.ok) return await r.json();
        if (r.status === 404) return null;
      } catch {}
    return null;
  }
  async function fromCity(name) {
    for (let i = 0; i < 4; i++) {
      if (NET.hosting || !code) return null;
      if (good)
        try {
          const r = await NET.fetch('/reports', { method: 'POST', body: JSON.stringify({ who: low(name) }) });
          if (r.ok) return (await r.json()).found || null;
        } catch {}
      await new Promise(y => setTimeout(y, 800));
    }
    return null;
  }
  async function findSave(name) {
    if (ONLINE.on) return null;
    let best = newestByName().get(low(name)) || null;
    for (const o of await Promise.all([soon(5000, fromGitHub(name)), soon(5000, fromCity(name))]))
      if (goodSave(o) && low(o.name) === low(name) && better(o, best)) best = tidySave(o.id, o);
    return best;
  }
  // Played on another device since? Then that progress comes in when you open the game, never in the middle of a fight.
  async function catchUp() {
    if (ONLINE.on) return ONLINE.catchUp();
    const name = tidyName(get('name'));
    if (!name) return;
    for (const ask of [fromGitHub, fromCity]) {
      const q = await soon(5000, ask(name));
      if (
        playing ||
        !nameBox.hidden ||
        low(get('name')) !== low(name) ||
        document.querySelector('#home .play')?.disabled
      )
        return;
      if (goodSave(q) && low(q.name) === low(name) && q.id !== id6 && q.at > (+get('sync') || 0)) {
        comeBack(tidySave(q.id, q));
        return;
      }
    }
  }
  setInterval(() => {
    if (!playing || ONLINE.on) return;
    const o = mySave(),
      k =
        localStorage.getItem('sunfall.deeds.1') +
        localStorage.getItem('sunfall.shop.1') +
        localStorage.getItem('sunfall.crown.1') +
        o.name +
        moves;
    if (k === sentSave || o.save.length > 14000) return;
    keepSave(id6, o);
    try {
      NET.fetch('/report', { method: 'POST', body: JSON.stringify({ id: id6, mine: o }) }).then(
        r => {
          if (r.ok) sentSave = k;
        },
        () => {},
      );
    } catch {}
  }, 60000);
  NET.onReport?.(m => {
    const d = m.data;
    if (!d || typeof d.id !== 'string' || !/^[A-Z0-9]{4,8}$/.test(d.id)) return;
    if (d.mine) {
      keepSave(d.id, d.mine);
      return;
    }
    learn(d.id, d.me && typeof d.me === 'object' ? d.me : {}, Array.isArray(d.l) ? d.l.slice(0, 20) : []);
  });
  // The phone that started the city collects everything by itself, all evening, also when somebody else is the host by then.
  const collects = () => {
    const v = get('collect');
    return v ? v === 'on' : get('mine') === code;
  };
  let round = 0;
  NET.onGather?.(d => {
    if (typeof d?.who === 'string') return { found: newestByName().get(low(d.who)) || null };
    learn(id6, about(), own);
    const have = d?.have || {},
      from = Math.max(0, d?.from | 0);
    let left = 70,
      more = false;
    const out = [];
    for (const [id, o] of reports) {
      const [n, last] = Array.isArray(have[id]) ? have[id] : [0, 0];
      let l = o.l.filter(q => q.t > last);
      if (!l.length && o.l.length > n) l = o.l.slice(from % o.l.length);
      if (l.length > left) more = true;
      l = l.slice(0, left);
      left -= l.length;
      if (l.length) {
        const { l: all, last: x, ...me } = o;
        out.push([id, me, l]);
      }
    }
    const mine = [];
    let room = 30000;
    for (const [id, o] of saves)
      if (o.at > (+d?.saves?.[id] || 0)) {
        if (room < 0) {
          more = true;
          break;
        }
        mine.push([id, o]);
        room -= o.save.length;
      }
    return { out, more, mine };
  });
  async function collect() {
    if (!collects() || NET.hosting || !good || !code) return;
    for (let i = 0; i < 12; i++) {
      learn(id6, about(), own);
      const have = {};
      for (const [id, o] of reports) have[id] = [o.l.length, o.l.at(-1)?.t || 0];
      let a;
      try {
        const r = await NET.fetch('/reports', {
          method: 'POST',
          body: JSON.stringify({
            have,
            from: round,
            saves: Object.fromEntries([...saves].map(([id, o]) => [id, o.at])),
          }),
        });
        if (!r.ok) return;
        a = await r.json();
      } catch {
        return;
      }
      round = (round + 70) % 700;
      for (const [id, me, l] of Array.isArray(a?.out) ? a.out.slice(0, 40) : [])
        if (typeof id === 'string' && id.length < 9)
          learn(id, me && typeof me === 'object' ? me : {}, Array.isArray(l) ? l : []);
      for (const q of Array.isArray(a?.mine) ? a.mine.slice(0, 10) : [])
        if (Array.isArray(q) && typeof q[0] === 'string' && q[0].length < 9) keepSave(q[0], q[1]);
      if (!a?.more) break;
    }
    put2('reports', [...reports]);
    put2('saves', [...saves]);
  }
  // ---------------------------------------------------------------- the owner's phone writes it all away: to a repository of his on GitHub, public so that every phone can read its own savegame
  // The key is typed in by the owner, stays in the storage of this one phone, and is sent to api.github.com only. It is never in a report, a save or a message.
  const API = 'https://api.github.com/repos/',
    shas = new Map();
  let admin = read('admin', null),
    writing = false,
    wrote = '';
  if (!admin?.key) admin = null;
  const gh = (path, o = {}, a = admin) =>
    window.fetch(API + DATA + path, {
      ...o,
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + a.key,
        ...(o.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  async function checkRepo(a) {
    let r;
    try {
      r = await gh('', {}, a);
    } catch {
      throw Error('No internet, or GitHub cannot be reached.');
    }
    if (r.status === 401) throw Error('GitHub does not accept this key.');
    if (!r.ok) throw Error('This key cannot see ' + DATA + '.');
    const q = await r.json();
    if (q.permissions && !q.permissions.push) throw Error('This key may read, but not write.');
  }
  async function putFile(path, text, older) {
    const url = '/contents/' + path.split('/').map(encodeURIComponent).join('/'),
      body = b64(new TextEncoder().encode(text));
    for (let i = 0; i < 3; i++) {
      if (!shas.has(path)) {
        const r = await gh(url + '?ref=' + BRANCH);
        if (r.ok) {
          const q = await r.json();
          shas.set(path, q.sha);
          if (older && older(q)) {
            shas.delete(path);
            return false;
          }
        } else if (r.status !== 404) throw Error('GitHub answered ' + r.status);
      }
      const r = await gh(url, {
        method: 'PUT',
        body: JSON.stringify({
          message: 'Sunfall ' + path,
          branch: BRANCH,
          content: body,
          ...(shas.get(path) ? { sha: shas.get(path) } : {}),
        }),
      });
      if (r.ok) {
        shas.set(path, (await r.json()).content.sha);
        return true;
      }
      if (r.status === 409 || r.status === 422) {
        shas.delete(path);
        continue;
      }
      throw Error('GitHub answered ' + r.status);
    }
    throw Error('Could not write ' + path);
  }
  const done = new Map();
  async function writeAway() {
    if (ONLINE.on || !admin || writing || (!code && !reports.size)) return;
    writing = true;
    try {
      if (NET.hosting) keepSave(id6, mySave());
      const day = new Date(Date.now() - 6 * 3600e3).toLocaleDateString('sv'),
        r = reportText(),
        k = r.length + ':' + [...reports.values()].reduce((n, o) => n + (o.l.at(-1)?.t || 0), 0);
      if (done.get('r') !== k) {
        await putFile('reports/' + day + '-' + (code || 'city') + '-' + id6 + '.json', r);
        done.set('r', k);
      }
      for (const [k, o] of newestByName())
        if (done.get(k) !== o.at) {
          await putFile(nameFile(k), JSON.stringify(o, null, 1), q => {
            try {
              const was = JSON.parse(
                new TextDecoder().decode(un64(String(q.content || '').replace(/\s/g, ''))),
              );
              return goodSave(was) && better(was, o);
            } catch {
              return false;
            }
          });
          done.set(k, o.at);
        }
      wrote = 'Last saved ' + new Date().toTimeString().slice(0, 5);
    } catch (e) {
      wrote = String(e?.message || 'Not saved') + ' (' + new Date().toTimeString().slice(0, 5) + ')';
    } finally {
      writing = false;
    }
  }
  setInterval(writeAway, 5 * 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) writeAway();
  });
  function adminPage(repaint) {
    const form = el('form'),
      key = el('input'),
      say = el(
        'p',
        '',
        admin
          ? wrote || 'On. Saves every 5 minutes while the game is open.'
          : 'The key stays on this phone only.',
      ),
      box = el('div');
    box.id = 'adminP';
    const shut = () => {
      box.remove();
      repaint();
    };
    key.type = 'password';
    key.autocomplete = 'off';
    key.placeholder = admin ? 'Key is saved' : 'GitHub key';
    key.setAttribute('aria-label', 'GitHub key');
    const ok = el('button', 'big', 'Save');
    ok.type = 'submit';
    form.onsubmit = async e => {
      e.preventDefault();
      const a = { key: key.value.trim() || admin?.key || '' };
      if (!a.key) {
        say.textContent = 'Paste the key first, please.';
        return;
      }
      ok.disabled = true;
      say.textContent = 'Checking…';
      try {
        await checkRepo(a);
        admin = a;
        put2('admin', a);
        key.value = '';
        shas.clear();
        done.clear();
        set('collect', 'on');
        say.textContent = 'It works. Saving now…';
        await writeAway();
        say.textContent = wrote || 'On.';
      } catch (x) {
        say.textContent = x.message;
      }
      ok.disabled = false;
    };
    form.append(key, ok);
    box.append(
      put(
        el('div'),
        el('h2', '', 'Save to GitHub'),
        form,
        say,
        put(
          el('div', 'row2'),
          admin
            ? go('Save now', async () => {
                say.textContent = 'Saving…';
                await writeAway();
                say.textContent = wrote;
              })
            : '',
          admin
            ? go('Remove key', () => {
                admin = null;
                wrote = '';
                try {
                  localStorage.removeItem(KEY + 'admin');
                } catch {}
                shut();
              })
            : '',
          go('Close', shut),
        ),
      ),
    );
    document.body.append(box);
  }
  setInterval(collect, 25000);
  setInterval(() => {
    if (NET.hosting && reports.size) {
      put2('reports', [...reports]);
      put2('saves', [...saves]);
    }
  }, 15000);
  const tellHost = (l, me) => {
    if (ONLINE.isPublic(code)) return; // what your phone is, is no business of strangers
    try {
      NET.fetch('/report', { method: 'POST', body: JSON.stringify({ id: id6, me, l }) }).catch(() => {});
    } catch {}
  };
  // The whole evening again, a little at a time.
  function tellAll() {
    tellHost([], about());
    own.forEach((_, i) => {
      if (i % 6 === 0) setTimeout(() => tellHost(own.slice(i, i + 6)), 400 + i * 60);
    });
  }
  NET.onMove?.(m => {
    if (m.phase === 'back') {
      moves++;
      setTimeout(tellAll, 1500);
    }
  });
  const waits = [],
    works = (window.PARTY_WORK = []),
    beats = [0, 0, 0];
  let seenAt = 0,
    beatAt = 0;
  (function look(t = 0) {
    requestAnimationFrame(look);
    // How the screen itself ticks: at 90 or faster, at 60, or later than that.
    if (playing && !document.hidden && beatAt) beats[t - beatAt < 12.5 ? 0 : t - beatAt < 20 ? 1 : 2]++;
    beatAt = playing && !document.hidden ? t : 0;
    if (!playing || document.hidden) {
      seenAt = 0;
      return;
    }
    if (drawnAt !== seenAt) {
      if (seenAt && drawnAt - seenAt < 2000) waits.push(drawnAt - seenAt);
      seenAt = drawnAt;
      if (waits.length > 4000) waits.splice(0, 1000);
    }
    if (works.length > 4000) works.splice(0, 1000);
  })();
  // Eight times to our own server and back. Slow here too: then it is the internet of this phone. Fast: then it is the way between the two.
  let serverTimes = null;
  async function timeServer() {
    if (!window.SUNFALL_SERVER) return;
    const l = [];
    for (let i = 0; i < 8; i++) {
      const t = performance.now();
      try {
        await window.fetch(window.SUNFALL_SERVER + '/?' + t, {
          cache: 'no-store',
          signal: AbortSignal.timeout(4000),
        });
        l.push(Math.round(performance.now() - t));
      } catch {
        l.push(4000);
      }
      await new Promise(y => setTimeout(y, 250));
    }
    serverTimes = l;
  }
  let told = false,
    countedPics = 0;
  setInterval(() => {
    if (!playing || waits.length < 60) {
      return;
    }
    const w = waits.splice(0).sort((a, b) => a - b),
      k = works.splice(0).sort((a, b) => a - b),
      at = (l, q) => (l.length ? +l[Math.floor((l.length - 1) * q)].toFixed(1) : 0),
      n = NET.stats,
      q = window.QUALITY;
    let oops = 0;
    try {
      oops = JSON.parse(localStorage.getItem('sunfall.oops') || '[]')
        .slice(0, 2)
        .map(o => String(o.text).slice(0, 160));
    } catch {}
    // f: time between pictures (middle, 90%, 99%, longest), slow: share of pictures later than 24 ms, w: our own work per picture, vs: beat of the screen,
    // b: share of beats of the screen that were fast, at 60, and late, c: size of the picture we draw
    const o = {
      t: Date.now(),
      f: [at(w, 0.5), at(w, 0.9), at(w, 0.99), at(w, 1)],
      slow: +(w.filter(x => x > 24).length / w.length).toFixed(3),
      w: [at(k, 0.5), at(k, 0.9), at(k, 1)],
      vs: +vsync.toFixed(1),
      b: beats.splice(0, 3, 0, 0, 0).map((v, i, l) => +(v / (l[0] + l[1] + l[2] || 1)).toFixed(3)),
      c: [$('scene')?.width, $('scene')?.height],
      q: q ? [q.mode, q.level, q.step, q.why, q.pace] : 0,
      ping: Math.round(n.ping || 0),
      loss: +(n.loss || 0).toFixed(3),
      jit: Math.round((n.jitter || 0) * 1000),
      host: NET.hosting ? 1 : 0,
      way: NET.hosting ? '' : NET.line()?.conn.relay ? 'server' : n.path,
      // How good is the line of this phone itself? kind of internet, both ends, and on a bad line the time to our own server and back.
      line: NET.hosting
        ? undefined
        : [navigator.connection?.type || navigator.connection?.effectiveType || '', n.ends, n.over, n.bare],
      srv: NET.hosting ? undefined : serverTimes,
      // What he saw: seconds the others stood still, freezes, jumps, times his own hero was pulled back, and how far we look back in ms.
      see: [
        +NET.sight.still.toFixed(2),
        NET.sight.freezes,
        NET.sight.jumps,
        NET.sight.pulls,
        Math.round(n.delay * 1000),
      ],
      // What happened to the lines since the last entry.
      diary: NET.diary.splice(0),
      pics: NET.hosting ? 0 : Math.round((n.packets - (countedPics || n.packets)) / 30),
      moves,
      n: s.players.filter(a => a.hp > 0 && a.z === p.z && C.D(a, p) < 14).length,
      z: p.z,
      god: p.ascended ? 1 : 0,
    };
    if (oops && oops.length) o.oops = oops;
    countedPics = n.packets;
    NET.sight.still = NET.sight.freezes = NET.sight.jumps = NET.sight.pulls = 0;
    if (!NET.hosting && ((n.jitter || 0) > 0.15 || n.loss > 0.05)) timeServer();
    own.push(o);
    if (own.length > 600) own.shift();
    put2('own', own);
    if (told) tellHost([o]);
    else tellAll();
    told = true;
  }, 30000);
  function reportText() {
    learn(id6, about(), own);
    return JSON.stringify({
      sunfall: 'test report 2',
      at: new Date().toISOString(),
      phones: [...reports].map(([id, o]) => ({ id, ...o })),
    });
  }
  ONLINE.start({
    mySave,
    putBack,
    KEEP,
    tell,
    tidy: tidyName,
    name: () => tidyName(get('name')),
    playing: () => playing,
  });
  // ---------------------------------------------------------------- go
  $('name').value = get('name') || '';
  setInterval(() => {
    const i = document.querySelector('#home input');
    if (i && document.activeElement !== i && !tidyName(i.value) && get('name'))
      i.value = $('name').value = get('name');
  }, 1500);
  let asking = 0,
    checkingName = false;
  document.addEventListener('change', async e => {
    if (!e.target.matches?.('#home input[aria-label="Your name"]')) return;
    const v = tidyName($('name').value),
      was = get('name') || '',
      show = n => {
        $('name').value = n;
        document.querySelectorAll('#home input').forEach(i => (i.value = n));
        NET.setName?.(n);
      },
      turn = ++asking;
    if (v === was) return;
    if (v.length < 2) {
      show(was);
      return;
    }
    if (low(v) === low(was)) {
      set('name', v);
      show(v);
      return;
    }
    if (ONLINE.account()) {
      tell('Your login name stays the same', 2500);
      show(was);
      return;
    }
    if (nameTaken(v)) {
      tell(v + ' is already here', 2500);
      show(was);
      return;
    }
    if (ONLINE.on && !(await ONLINE.free(v))) {
      if (turn === asking) {
        tell(v + ' has a login. Choose another name, or log in.', 3500);
        show(was);
      }
      return;
    }
    checkingName = true;
    const q = await findSave(v);
    if (turn !== asking) return;
    checkingName = false;
    if (!q || q.id === id6 || playing) {
      if (q && q.id !== id6) {
        show(was);
        return;
      }
      set('name', v);
      show(v);
      return;
    }
    isItYou(
      q,
      () => comeBack(q),
      () => {
        nameBox.hidden = true;
        show(was);
      },
    );
  });
  // Before "Into the city": there has to be a city, and a name helps the others.
  function ready() {
    if (!code) {
      welcome();
      return false;
    }
    if (checkingName) {
      tell('Looking up your name…', 900);
      return false;
    }
    awake();
    if (!tidyName(get('name'))) {
      askName(() => document.querySelector('#home .play')?.click());
      return false;
    }
    return true;
  }
  addEventListener('hashchange', () => {
    const c = clean(location.hash.slice(1));
    if (c && c !== code) location.reload();
  });
  // Browsers keep an old page for ten minutes. If there is a newer version, open that one, once.
  async function newest() {
    try {
      const r = await window.fetch('version.txt?' + Date.now(), { cache: 'no-store' }),
        v = r.ok ? (await r.text()).trim() : '';
      if (!/^[\d.]{1,8}$/.test(v) || v === window.FAMILY_VERSION || playing) return;
      if (sessionStorage.getItem(KEY + 'newest') === v) return;
      sessionStorage.setItem(KEY + 'newest', v);
      location.replace(location.pathname + '?' + v + location.hash);
    } catch {}
  }
  addEventListener('load', () => {
    newest();
    const c = clean(location.hash.slice(1));
    let begin = '';
    try {
      begin = clean(sessionStorage.getItem(KEY + 'start'));
      sessionStorage.removeItem(KEY + 'start');
    } catch {}
    if (begin.length === 5 && tidyName(get('name'))) openCity(begin);
    else if (c.length === 5 && ONLINE.on)
      Promise.all([ONLINE.ready, ONLINE.isPublic(c) ? ONLINE.cities() : []]).then(([, l]) =>
        ONLINE.isPublic(c) ? enter(c, ONLINE.open(l.find(q => q.code === c))) : visit(c),
      );
    else if (c.length === 5) visit(c);
    else if (FIRST.needed()) FIRST.choose();
    else welcome();
    setTimeout(catchUp, 300);
  });
  function entering(on) {
    const b = document.querySelector('#home .play');
    if (b) {
      b.textContent = on ? 'Entering…' : 'Into the city';
      b.disabled = on;
    }
  }
  return {
    entering,
    local,
    begin,
    full,
    enter,
    writeAway,
    findSave,
    soul,
    tell,
    pill,
    ready,
    settings,
    invite,
    openCity,
    visit,
    backup,
    putBack,
    reportText,
    get code() {
      return code;
    },
    get good() {
      return good;
    },
  };
})();
