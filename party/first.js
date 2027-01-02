'use strict';
// FIRST: the first minute of a new player. Choose a hero, gather 25 light where nobody bothers you, become a god, crush a few weak
// bots, and then the real city. Nothing of it counts: no light, no records, no relics. Also the switch for playing offline.
// The world is a normal Last Light with one thing different: s.first = {x, y, r}, a circle nobody can leave (rules/city/walls-and-sight.js).
const FIRST = (() => {
  const KEY = 'sunfall.first.1',
    SPOT = { x: 16.5, y: 17.5, r: 6.5 }, // open ground on the Westbank, no stairs and no manholes
    FOES = 5,
    KILLS = 7;
  const el = (t, c = '', x) => {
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
    mark = v => {
      try {
        localStorage.setItem(KEY, v);
      } catch {}
    };
  const css = el('style');
  css.textContent = `#firstP{position:fixed;inset:0;z-index:74;display:grid;place-items:center;overflow:auto;box-sizing:border-box;padding:calc(10px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));color:#eef3ee;background:linear-gradient(#07121bc8,#07121bf5),url(horizons.webp) 50% 40%/cover;text-align:center;font:500 15px/1.4 system-ui}#firstP[hidden]{display:none}#firstP>div{width:min(620px,100%)}#firstP h1{margin:0 0 4px;font:400 clamp(26px,8vh,44px) Georgia,serif;color:#ffe08f;letter-spacing:0;text-transform:none}#firstP p{margin:4px 0 12px;color:#d9e0dd}
#firstP .trio{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#firstP .trio button{position:relative;height:clamp(150px,48vh,270px);padding:0;overflow:hidden;border:1px solid #bb955f88;border-radius:12px;background-color:#132430;background-size:300% auto;background-position:var(--pos) 40%;color:#fff}#firstP .trio canvas{position:absolute;left:50%;top:2%;height:68%;transform:translateX(-50%)}#firstP .trio span{position:absolute;inset:auto 0 0;padding:20px 8px 9px;background:linear-gradient(transparent,#050e19f2 45%);font:500 12.5px/1.3 system-ui;letter-spacing:0;text-transform:none}#firstP .trio b{display:block;font:700 18px Georgia,serif;color:#ffe3a6}
#firstP button.big{display:block;width:min(360px,100%);min-height:58px;margin:12px auto;border:1px solid #ffe9b0;border-radius:8px;background:linear-gradient(#ffe3a0,#d89f49);color:#231503;font:700 19px Georgia,serif;letter-spacing:0;text-transform:none}#firstP button.skip,#firstSkip{min-height:44px;padding:6px 16px;border:0;background:none;color:#cfd8d6;font:600 14px system-ui;letter-spacing:0;text-transform:none;text-decoration:underline;text-underline-offset:3px}
#firstSay{position:fixed;left:50%;top:calc(74px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;max-width:min(440px,58vw);padding:8px 18px;border-radius:10px;border:1px solid #dcb771;background:#0a151fe8;color:#ffe9bd;font:600 15.5px/1.35 system-ui;text-align:center;pointer-events:none}#firstSkip{position:fixed;left:50%;bottom:calc(6px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;text-shadow:0 1px 4px #000}#firstSay[hidden],#firstSkip[hidden]{display:none}
body[data-first] :is(#pathPanel,#pathReady,#warCall){display:none!important}`;
  document.head.append(css);
  const page = el('div'),
    line = el('div'),
    skip = go('Skip', () => end(true));
  page.id = 'firstP';
  line.id = 'firstSay';
  skip.id = 'firstSkip';
  line.setAttribute('role', 'status');
  page.hidden = line.hidden = skip.hidden = true;
  document.body.append(page, line, skip);

  let on = false, // the tutorial is being played
    bots = null, // playing offline: how good the bots are
    step = 0,
    foes = [],
    seen = new Map(),
    nextAt = 0,
    godAt = 0,
    usedAt = 0,
    route = null;
  const party = () => (typeof PARTY === 'undefined' ? null : PARTY);

  function needed() {
    try {
      return (
        !localStorage.getItem(KEY) &&
        !localStorage.getItem('sunfall.home.how') &&
        !LIGHT.allDeeds(LIGHT.loadDeeds()).games
      );
    } catch {
      return false;
    }
  }
  const LINES = [
    'Fire, ice and lightning. Strong from far away.',
    'Shield and sword. Walks in and stays standing.',
    'Bow and light. Fast, and heals himself.',
  ];
  function choose() {
    const trio = el('div', 'trio');
    C.classes.forEach((q, c) => {
      const b = HOME.heroCard(c, () => start(c)),
        t = el('span');
      t.append(el('b', '', q.name), LINES[c]);
      b.append(t);
      b.setAttribute('aria-label', q.name);
      trio.append(b);
    });
    const box = el('div');
    box.append(
      el('h1', '', 'Who are you?'),
      el('p', '', 'You can change this at any time.'),
      trio,
      go(
        'Skip the tutorial',
        () => {
          mark('skipped');
          window.RANKS?.tally('skipped');
          ready();
          page.hidden = true;
          leave();
        },
        'skip',
      ),
    );
    page.replaceChildren(box);
    page.hidden = false;
  }
  function start(c) {
    if (playing) return;
    choice = c;
    on = true;
    step = 0;
    foes = [];
    seen = new Map();
    nextAt = godAt = usedAt = 0;
    party()?.local(true);
    window.RANKS?.tally('learn');
    page.hidden = true;
    $('enter').click();
    requestAnimationFrame(tick);
  }
  // Made by LIGHT.create when the tutorial is on.
  function world(name) {
    const kit = C.namedBuilds[choice][0],
      s = C.sunCreate(
        {
          id: me,
          c: choice,
          name,
          runes: kit.runes,
          school: kit.school || 0,
          tree: {},
          charm: 'wind',
          charmHome: 'wind',
        },
        'Apprentice',
      ),
      you = s.players.find(a => a.id === me);
    foes = s.players.filter(a => a !== you && a.id !== 2);
    s.players = [you];
    Object.assign(you, { x: SPOT.x, y: SPOT.y + 3.5, z: 0 });
    delete you.arrive;
    s.first = { ...SPOT };
    route = [
      you.runes[0],
      'special0',
      you.runes[0],
      Object.keys(C.promotions).find(id => C.promotions[id].c === choice),
    ];
    you.route = route;
    s.loot = [];
    const at = { kind: 'bridge', id: 1, x: SPOT.x, y: SPOT.y, z: 0, spot: 0, in: 0, bright: true };
    s.sun.places = [{ ...at, left: 999, full: 999, open: 0, until: 1e9, next: 1e9 }];
    return s;
  }
  const somewhere = (from, to) => {
    for (let i = 0; i < 60; i++) {
      const v = Math.random() * 6.283,
        r = from + Math.random() * (to - from),
        o = { x: SPOT.x + Math.cos(v) * r, y: SPOT.y + Math.sin(v) * r, z: 0 };
      if (C.open(s, o) && C.line(s, SPOT, o)) return o;
    }
    return { x: SPOT.x, y: SPOT.y + 1, z: 0 };
  };
  const tell = t => {
    line.hidden = !t;
    if (line.textContent !== t) line.textContent = t;
  };
  function tick() {
    if (!on) return;
    requestAnimationFrame(tick);
    if (!playing || !s.first) return;
    document.body.dataset.first = 'yes';
    skip.hidden = false;
    const t = s.time,
      n = Math.floor(p.light || 0);
    // The upgrades choose themselves here.
    p.route = route;
    while (p.choices > 0 && C.sunPick(s, p, 0));
    // You cannot lose here.
    p.hp = Math.max(p.hp, C.maxHP(p) * 0.4);
    if (!p.ascended && step < 2) {
      if (t >= nextAt && s.sun.drops.length < 7) {
        nextAt = t + 0.65;
        const o = somewhere(1.7, 5);
        s.sun.drops.push({
          id: ++s.sun.n,
          ...o,
          n: n < 8 ? 1 : 2,
          spark: true,
          fx: SPOT.x,
          fy: SPOT.y,
          at: +t.toFixed(2),
          lands: t + 0.9,
          end: t + 60,
        });
      }
      tell(
        n < 2
          ? 'Walk over the light to gather it'
          : n < 12
            ? 'With 25 light you become a god'
            : n < 20
              ? 'The more light, the stronger you are'
              : 'Almost there…',
      );
      return;
    }
    if (step < 2) {
      step = 2;
      godAt = t;
      s.sun.drops = [];
      s.sun.places = [];
    }
    if (step === 2) {
      tell('You are a god!');
      if (t - godAt > 3) {
        step = 3;
        foes.slice(0, FOES).forEach(a => {
          Object.assign(a, somewhere(3.5, 6));
          a.life = null;
          a.born = t;
          s.players.push(a);
          weak(a);
        });
      }
      return;
    }
    const kills = p.deeds?.kills || 0;
    for (const a of s.players) {
      if (a === p) continue;
      if (a.hp > 0 && seen.get(a.id) !== a.born) weak(a);
      // Enough is enough: the last ones do not come back.
      if (a.hp <= 0 && kills + s.players.filter(o => o !== p && o.hp > 0).length >= KILLS) a.dead = 1e9;
    }
    if (!usedAt && p.wrathAt > t + 3) usedAt = t;
    tell(
      !usedAt
        ? 'They want your light. Press ' + C.wrathNames[p.c][0] + ', the power of a god'
        : kills < 3
          ? 'Now use everything you have'
          : 'Nobody can stop you',
    );
    if (kills >= KILLS || t - godAt > 50) end(false);
  }
  function weak(a) {
    seen.set(a.id, a.born);
    a.hp = C.maxHP(a) * 0.3;
  }
  function end(skipped) {
    if (!on) return;
    on = false;
    mark(skipped ? 'skipped' : 'done');
    window.RANKS?.tally(skipped ? 'skipped' : 'learned');
    line.hidden = skip.hidden = true;
    const c = choice;
    finish(false);
    delete document.body.dataset.first;
    choice = c;
    ready();
    setTimeout(() => party()?.local(false), 0);
    if (skipped) {
      leave();
      return;
    }
    const box = el('div');
    box.append(
      el('h1', '', 'Now earn it for real'),
      el(
        'p',
        '',
        'In the city everybody wants your light. Gather it, take it from others, and do not die with it. You start at level 1.',
      ),
      go(
        'Into the city',
        () => {
          page.hidden = true;
          leave();
        },
        'big',
      ),
    );
    page.replaceChildren(box);
    page.hidden = false;
  }
  // A new player starts with a build that works, the first of the named ones, for every hero.
  function ready() {
    try {
      localStorage.setItem('sunfall.home.how', '1');
    } catch {}
    BUILDS.recommend?.();
  }
  const leave = () => (party() ? party().begin() : HOME.show('home'));
  // The player left through the menu button.
  function closed() {
    if (on) setTimeout(() => end(true), 0);
  }

  const api = {
    needed,
    choose,
    world,
    closed,
    get on() {
      return on;
    },
    get bots() {
      return bots;
    },
    set bots(v) {
      bots = v;
    },
  };
  addEventListener('load', () => {
    if (!LAN && needed()) choose();
  });
  return api;
})();
