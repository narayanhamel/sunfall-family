'use strict';
// LAST LIGHT v35: the screen of the free-for-all about light. Every rule lives in world.js (section LAST LIGHT).
const LIGHT = (() => {
  const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    },
    put = (a, ...k) => {
      a.append(...k);
      return a;
    };
  const NAME = { bridge: 'Bridge', roof: 'Roof', tunnel: 'Tunnel' },
    GOLD = '#ffd879',
    W = C.sunRules;
  const css = el('style');
  css.textContent = `
#sunBar{position:absolute;right:calc(7px + env(safe-area-inset-right));top:calc(48px + env(safe-area-inset-top));z-index:4;width:142px;padding:6px 9px 7px;border:1px solid #bc9f68aa;border-top:2px solid #e8b95c;border-radius:9px;background:linear-gradient(130deg,#142c34ee,#09181fee);pointer-events:auto;cursor:pointer;color:#f8e9c9;font:600 11.5px/1.45 system-ui}
#sunBar b{display:block;font:700 19px/1.15 Georgia,serif;color:#ffe08f;font-variant-numeric:tabular-nums}#sunBar b small{font:600 11px system-ui!important;letter-spacing:0;text-transform:none;color:#d9cba6;margin-left:4px}
#sunBar .way{position:relative;height:7px;margin:4px 0 5px;border-radius:4px;background:#ffffff1c;overflow:hidden}#sunBar .way u{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#d8892e,#ffe28a)}#sunBar .way i{position:absolute;top:0;bottom:0;width:2px;background:#0b161d}
#sunBar .top div{display:flex;justify-content:space-between;gap:8px;white-space:nowrap;overflow:hidden}#sunBar .top div.me{color:#a2ffe1}#sunBar .top span:first-child{overflow:hidden;text-overflow:ellipsis}
body[data-sunup=yes] #pathReady{animation:sunup 1.1s ease-in-out infinite;box-shadow:0 0 0 2px #fff0b8,0 0 22px 6px #ffcf5c99}@keyframes sunup{50%{transform:scale(1.09)}}
body[data-sun=yes] :is(#score,#place,#rival,#market,#runTier,#runXP,#xpTrack){display:none!important}
body[data-sun=yes] #pathPanel{left:calc(6px + env(safe-area-inset-left));right:auto;top:calc(60px + env(safe-area-inset-top));width:196px;max-height:none;overflow:visible;display:grid;gap:4px;padding:0;background:none;border:0;box-shadow:none}body[data-sun=yes] #pathPanel[hidden]{display:none}body[data-sun=yes] #pathReady{z-index:11}body[data-sun=yes] #pathPanel div{display:none}body[data-sun=yes] #pathPanel button{display:grid;grid-template:auto auto/34px 1fr;column-gap:8px;align-content:center;align-items:center;min-height:45px;max-height:46px;margin:0;padding:2px 8px 2px 5px;overflow:hidden;font:500 11px/1.1 system-ui;color:#dfe8e6;background:#091621d9;border:1px solid #ffcf5c88;border-radius:9px;text-align:left;text-shadow:0 1px 2px #000}body[data-sun=yes] #pathPanel strong{font:600 13.5px/1.05 Georgia,serif;margin:0;align-self:end}body[data-sun=yes] #pathPanel :is(.runeIcon,.sigil,.crest){grid-row:1/3;float:none;width:34px;height:34px;margin:0}body[data-sun=yes] #pathPanel .runeIcon canvas{width:34px!important;height:34px!important}body[data-sun=yes] #pathPanel .crest{display:grid;place-items:center;border-radius:50%;background:#2a2210;color:#ffdc87;font:22px Georgia,serif}body[data-sun=yes] #pathPanel button>span:not(.sigil):not(.crest){grid-row:1/3}body[data-sun=yes] #pathPanel button em{all:unset;align-self:start;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
body[data-sun=yes][data-left=yes] #pathPanel{left:auto;right:calc(6px + env(safe-area-inset-right));top:calc(146px + env(safe-area-inset-top))}
@media(max-height:380px){body[data-sun=yes] #pathPanel{top:calc(54px + env(safe-area-inset-top));gap:3px}body[data-sun=yes] #pathPanel button{min-height:40px;max-height:42px;font-size:10.5px;padding:1px 5px 1px 4px}body[data-sun=yes] #pathPanel strong{font-size:12.5px}body[data-sun=yes] #pathPanel{width:206px}}@media(max-width:720px) and (orientation:portrait){body[data-sun=yes] #pathPanel{top:calc(138px + env(safe-area-inset-top))}}@media(min-width:1000px) and (min-height:600px){body[data-sun=yes] #pathPanel{width:250px;top:calc(74px + env(safe-area-inset-top));gap:6px}body[data-sun=yes] #pathPanel button{min-height:54px;max-height:64px;font-size:12.5px}body[data-sun=yes] #pathPanel strong{font-size:16px}}
#warCard .gain{color:#a2ffe1;font-weight:700}#warCard .reigns{width:min(300px,100%);margin:8px auto;font-size:13.5px}#warCard .reigns h3{margin:0 0 3px;font-size:14px;color:#ffe08f}#warCard .reigns div{display:flex;justify-content:space-between;padding:1px 0}#warCard .reigns .me{color:#a2ffe1;font-weight:700}
#warCard .tiles,#sunDeeds .tiles{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:6px auto}:is(#warCard,#sunDeeds) .tiles div{min-width:62px;padding:4px 8px;border:1px solid #bb955f55;border-radius:8px;background:#0b1720cc;text-align:center;font:600 11px/1.3 system-ui;color:#d9cba6}:is(#warCard,#sunDeeds) .tiles b{display:block;font:700 20px/1.15 Georgia,serif;color:#ffe08f;font-variant-numeric:tabular-nums}
:is(#warCard,#sunDeeds) .how{width:min(430px,96%);margin:6px auto;font:600 12px/1.35 system-ui;color:#e9efec}.how .strip{display:flex;height:9px;border-radius:5px;overflow:hidden;gap:2px;margin:3px 0;background:#ffffff14}.how .strip i{display:block}.how .key{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}.how .key i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}
#warCard table{width:min(520px,100%);margin:4px auto;border-collapse:collapse;font:600 13px/1.5 system-ui;font-variant-numeric:tabular-nums}#warCard :is(td,th){padding:1px 6px;text-align:right}#warCard :is(td,th):first-child{text-align:left}#warCard th{color:#ffe08f;font-size:11.5px}#warCard tr.me{color:#a2ffe1}
#sunBar .xpBar{height:3px;margin:5px 0 0;border-radius:2px;background:#ffffff1c;overflow:hidden}#sunBar .xpBar u{display:block;height:100%;background:#6fd8ff;transition:width .5s}
:is(#warCard,#sunDeeds) .xp{width:min(430px,96%);margin:5px auto;font:600 12.5px/1.35 system-ui;color:#cfe9f5;text-align:center}.xp b{color:#8fe0ff}.xp .strip{height:6px;border-radius:4px;background:#ffffff1c;overflow:hidden;margin-top:3px}.xp .strip i{display:block;height:100%;background:linear-gradient(90deg,#2f8cc9,#8fe6ff)}
:is(#warCard,#sunDeeds) .tree p{margin:4px 0;color:#ffe08f;font-weight:700}.tree .cols{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}.tree h3{margin:0 0 4px;font-size:14px;color:#ffe08f;text-align:center}.tree .cols button{display:block;width:100%;margin:0 0 5px;padding:6px 8px;text-align:left;min-height:44px;border-radius:8px}.tree .cols button.has{border-color:#8fe0ff;background:#12303f}.tree .cols button:disabled{opacity:.72}.tree .nm{display:flex;justify-content:space-between;gap:6px;font:700 13px/1.3 system-ui}.tree .nm u{text-decoration:none;color:#8fe0ff;letter-spacing:1px;white-space:nowrap}.tree small{display:block;font:500 11.5px/1.3 system-ui;color:#d5dfe3;text-transform:none;letter-spacing:0}
.auraView{display:flex;justify-content:center;align-items:center;gap:14px;margin:6px auto;text-align:left}.auraView canvas{position:static;inset:auto;flex:none;width:150px;height:150px;border-radius:12px;background:radial-gradient(circle at 50% 60%,#2b3b46,#101a22)}.auraView b{font:700 20px Georgia,serif;color:#ffe08f}.auraView p{margin:3px 0 7px;max-width:300px;font:500 13px/1.4 system-ui;color:#e2e9ea}
:is(#warCard,#sunDeeds) button.call{border-color:#ffe08f;color:#ffe9b0;box-shadow:0 0 12px #ffcf5c66}
#warCard .foe{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;width:min(430px,96%);margin:4px auto 8px;padding:4px 14px 4px 6px;box-sizing:border-box;border:1px solid #c49a5a;border-radius:10px;background:linear-gradient(100deg,#4a2320,#1a2a36 55%,#101c26);text-align:left}#warCard .foe canvas{position:static;inset:auto;width:92px;height:92px;margin:-8px 0 0}#warCard .foe div>*{display:block}.foe small{font:600 11px system-ui;color:#e8b9a6}.foe b{font:700 21px/1.15 Georgia,serif;color:#ffe9b8}.foe span{font:600 13px/1.35 system-ui;color:#ffd98a}.foe .dim{font-weight:500;font-size:12px;color:#c5d0d4}.lvPin{display:inline-block;width:80px;height:80px;flex:none}.lvPin svg{display:block;overflow:hidden;width:100%;height:100%}
#sunBar .kn{position:absolute;right:9px;top:8px;font:700 12.5px system-ui;color:#ffb59a}
#warCard .lost{font:700 40px/1.1 Georgia,serif;color:#ffd879;margin:4px 0}
@media(max-width:720px) and (orientation:portrait){#sunBar{width:124px;padding:5px 8px;font-size:11px}#sunBar b{font-size:17px}}
@media(max-height:350px){body[data-sun=yes] #warCard .foe{margin:0 auto 3px}body[data-sun=yes] #warCard .foe canvas{width:56px;height:56px}body[data-sun=yes] #warCard .foe small,body[data-sun=yes] #warCard .foe .dim{display:none}body[data-sun=yes] #warCard .xp .strip{display:none}body[data-sun=yes] #warCard .lvPin{width:50px;height:50px}}
@media(max-height:510px){#warCard .foe{margin:2px auto 5px;padding:0 12px 0 4px}#warCard .foe canvas{width:70px;height:70px;margin:-6px 0 0}.foe b{font-size:18px}.lvPin{width:66px;height:66px}body[data-sun=yes] #warCard .pick button{min-height:56px!important;padding:6px!important}body[data-sun=yes] #warCard article>p{margin-bottom:5px}#sunBar{width:128px;padding:4px 8px;font-size:10.5px;line-height:1.3}#sunBar b{font-size:16px}}`;
  document.head.append(css);

  const bar = el('div'),
    big = el('b'),
    way = el('div', 'way'),
    fill = el('u'),
    top = el('div', 'top'),
    call = $('warCall'),
    card = $('warCard');
  bar.id = 'sunBar';
  put(way, fill);
  for (const n of W.steps) {
    const i = el('i');
    i.style.left = (n / W.need) * 100 + '%';
    way.append(i);
  }
  const xpBar = el('div', 'xpBar'),
    xpFill = el('u');
  xpBar.append(xpFill);
  put(bar, big, way, top, xpBar);
  const marks = [0, 1, 2, 3].map(() => {
    const m = el('div', 'sunMark'),
      t = el('span');
    m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg>';
    put(m, t);
    m.hidden = true;
    return { m, i: m.firstChild, t };
  });
  bar.hidden = true;
  $('hud').append(bar, ...marks.map(q => q.m));
  const note = el(
    'p',
    '',
    'Follow the arrows. Each place throws out pieces of light: walk over them before the others do. Others see what you carry up to 10, above that only that it is 10 or more. When you die, half of it lies on the ground. At 25 you Ascend: strong for a minute, then outlast them.',
  );
  note.id = 'sunNote';
  note.hidden = true;
  $('warNote').after(note);
  note.style.cssText =
    'width:min(560px,94%);margin:8px auto;padding:10px 14px;box-sizing:border-box;border-radius:9px;border:1px solid #bb955f88;background:#0f1c27e6;color:#e9efec;font-size:14px;line-height:1.4;text-align:left';

  // ---------------------------------------------------------------- what you never lose: rays, banked light, the longest reigns
  const KEY = 'sunfall.crown.1',
    PAY = 25,
    clock = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  // The board keeps the ten longest reigns and the ten with the most light.
  const tops = l => {
    const by = k =>
        l
          .slice()
          .sort((u, v) => (v[k] || 0) - (u[k] || 0))
          .slice(0, 10),
      a = by('secs');
    return [...a, ...by('light').filter(q => q.light > 0 && !a.includes(q))];
  };
  const blank = () => ({ v: 1, heroes: [0, 1, 2].map(() => ({ bank: 0, rays: [] })), board: [] });
  function tidy(q) {
    const o = blank();
    if (!q || typeof q !== 'object') return o;
    o.heroes = o.heroes.map((h, i) => {
      const a = q.heroes?.[i] || {};
      return {
        bank: Math.max(0, +a.bank || 0),
        rays: Array.isArray(a.rays) ? a.rays.filter(x => x && x.at > 0).slice(-200) : [],
      };
    });
    o.board = Array.isArray(q.board)
      ? q.board.filter(x => x && x.secs > 0 && typeof x.name === 'string').slice(0, 20)
      : [];
    return o;
  }
  // Two devices: nothing is lost, rays and reigns are put together.
  function merge(a, b) {
    a = tidy(a);
    b = tidy(b);
    const both = (u, v, k) => {
      const seen = new Set();
      return [...u, ...v].filter(q => {
        const i = k(q);
        return !seen.has(i) && seen.add(i);
      });
    };
    return {
      v: 1,
      heroes: a.heroes.map((h, i) => {
        const rays = both(h.rays, b.heroes[i].rays, q => q.at).sort((u, v) => u.at - v.at);
        return { rays, bank: Math.max(h.bank, b.heroes[i].bank, rays.length * PAY) };
      }),
      board: tops(both(a.board, b.board, q => q.at + q.name).sort((u, v) => v.secs - u.secs)).slice(0, 20),
    };
  }
  const load = () => {
      try {
        return tidy(JSON.parse(localStorage.getItem(KEY) || 'null'));
      } catch {
        return blank();
      }
    },
    store = q => {
      try {
        localStorage.setItem(KEY, JSON.stringify(q));
      } catch {}
    };

  // ---------------------------------------------------------------- deeds: how you did it, for ever, for this visit and for one life
  const DEEDS = 'sunfall.deeds.1',
    COUNT = [
      'games',
      'time',
      'kills',
      'assists',
      'deaths',
      'fought',
      'street',
      'stolen',
      'gods',
      'godTime',
      'godKills',
      'godsSlain',
      'xp0',
      'xp1',
      'xp2',
      'xpv',
      'bv',
    ],
    BEST = ['kills', 'gods', 'godTime', 'godKills', 'life', 'taken', 'godLight', 'reignKills'];
  const nums = (q, l) => Object.fromEntries(l.map(k => [k, Math.max(0, +q?.[k] || 0)]));
  // Each device counts for itself and only upwards, so putting two together never counts a game twice.
  function tidyDeeds(q) {
    const by = {};
    for (const [k, v] of Object.entries(q?.by && typeof q.by === 'object' ? q.by : {}).slice(0, 20))
      by[k] = nums(v, COUNT);
    return { v: 1, by, best: nums(q?.best, BEST) };
  }
  function mergeDeeds(a, b) {
    a = tidyDeeds(a);
    b = tidyDeeds(b);
    for (const [k, v] of Object.entries(b.by))
      a.by[k] = a.by[k] ? Object.fromEntries(COUNT.map(n => [n, Math.max(a.by[k][n], v[n])])) : v;
    for (const k of BEST) a.best[k] = Math.max(a.best[k], b.best[k]);
    return a;
  }
  const loadDeeds = () => {
      try {
        return tidyDeeds(JSON.parse(localStorage.getItem(DEEDS) || 'null'));
      } catch {
        return tidyDeeds();
      }
    },
    storeDeeds = q => {
      try {
        localStorage.setItem(DEEDS, JSON.stringify(q));
      } catch {}
    };
  const device = (() => {
    try {
      let d = localStorage.getItem('sunfall.deeds.id');
      if (!d) localStorage.setItem('sunfall.deeds.id', (d = Math.random().toString(36).slice(2, 10)));
      return d;
    } catch {
      return 'here';
    }
  })();
  const allDeeds = q => {
    const o = nums(null, COUNT);
    for (const v of Object.values(q.by)) for (const k of COUNT) o[k] += v[k];
    return o;
  };
  // The games from before v39 count too, as far as they were written down.
  (function past() {
    try {
      if (localStorage.getItem(DEEDS)) return;
      const runs = JSON.parse(localStorage.getItem('sunfall.light') || '[]'),
        q = tidyDeeds(),
        o = (q.by[device] = nums(null, COUNT));
      for (const r of runs) {
        if (!r?.tally) continue;
        o.games++;
        o.time += r.secs || 0;
        for (const k of ['kills', 'deaths', 'gods']) o[k] += r.tally[k] || 0;
        let k = 0,
          g = 0,
          gt = 0,
          gk = 0,
          at = null,
          since = 0;
        const end = T => {
          if (at != null) {
            gt += T - at;
            at = null;
          }
          q.best.kills = Math.max(q.best.kills, k);
          q.best.gods = Math.max(q.best.gods, g);
          q.best.godTime = Math.max(q.best.godTime, gt);
          q.best.godKills = Math.max(q.best.godKills, gk);
          q.best.life = Math.max(q.best.life, T - since);
          o.godTime += gt;
          o.godKills += gk;
          k = g = gt = gk = 0;
        };
        for (const [T, what] of r.told || []) {
          if (what === 'in') since = T;
          else if (what === 'kill') {
            k++;
            if (at != null) gk++;
          } else if (what === 'god') {
            g++;
            at = T;
          } else if (what === 'mortal') {
            if (at != null) gt += T - at;
            at = null;
          } else if (what === 'dead') end(T);
        }
        if (k || g) end(r.secs || 0);
      }
      storeDeeds(q);
    } catch (e) {
      console.warn('Old games not counted', e?.message);
    }
  })();
  // ---------------------------------------------------------------- hero levels: every deed is worth XP, and XP is never lost
  const TREE = 'sunfall.tree.1',
    TOP = 30,
    WORTH = {
      kills: 10,
      assists: 4,
      fought: 1,
      street: 1,
      stolen: 1,
      gods: 50,
      godKills: 10,
      godsSlain: 60,
      godTime: 0.5,
    },
    TITLE = [
      [30, 'Daystar'],
      [25, 'Everburning'],
      [20, 'Sunborn'],
      [15, 'Blazing'],
      [10, 'Torchbearer'],
      [5, 'Kindled'],
    ];
  const worth = d => Object.entries(WORTH).reduce((n, [k, v]) => n + (+d[k] || 0) * v, 0),
    cost = n => (n < 10 ? 60 + 45 * (n - 1) : 465 + 20 * (n - 10));
  function rank(xp) {
    let l = 1;
    while (l < TOP && xp >= cost(l)) {
      xp -= cost(l);
      l++;
    }
    return { level: l, into: Math.floor(xp), next: l < TOP ? cost(l) : 0 };
  }
  const heroXP = c => allDeeds(loadDeeds())['xp' + c],
    level = c => {
      const n = (levels[c] ??= rank(heroXP(c)).level);
      return n;
    },
    titleOf = l => TITLE.find(q => l >= q[0])?.[1] || '';
  let levels = [];
  // v44 has new trees: what was in an older one comes back as points.
  const tidyTree = q => {
      if (q?.v !== 3) q = null;
      return { v: 3, at: +q?.at || 0, heroes: [0, 1, 2].map(i => C.growTree(q?.heroes?.[i])) };
    },
    mergeTree = (a, b) => {
      a = tidyTree(a);
      b = tidyTree(b);
      return a.at >= b.at ? a : b;
    };
  const loadTree = () => {
      try {
        return tidyTree(JSON.parse(localStorage.getItem(TREE) || 'null'));
      } catch {
        return tidyTree();
      }
    },
    storeTree = q => {
      q.at = Date.now();
      try {
        localStorage.setItem(TREE, JSON.stringify(q));
      } catch {}
    };
  const spent = t => Object.values(t).reduce((n, v) => n + v, 0),
    points = c => Math.max(0, level(c) - 1 - spent(loadTree().heroes[c]));
  // Never more than the levels allow, whatever is in the store.
  const tree = c => {
    const t = loadTree().heroes[c];
    return spent(t) <= level(c) - 1 ? t : {};
  };
  // The quests of v42 look at old games once, as far as those were written down.
  (function pastQuests() {
    try {
      const q = loadDeeds(),
        o = (q.by[device] ??= nums(null, COUNT));
      if (o.bv) return;
      o.bv = 1;
      const up = (k, v) => {
        q.best[k] = Math.max(q.best[k], Math.floor(v || 0));
      };
      for (const r of JSON.parse(localStorage.getItem('sunfall.light') || '[]')) {
        if (!r?.tally) continue;
        up('taken', r.tally.taken);
        if (r.tally.gods && r.tally.best > 25) up('godLight', r.tally.best);
        let god = false,
          n = 0;
        for (const [, what] of r.told || []) {
          if (what === 'god') {
            god = true;
            n = 0;
          } else if (what === 'mortal' || what === 'dead') god = false;
          else if (what === 'kill' && god) up('reignKills', ++n);
        }
      }
      storeDeeds(q);
    } catch (e) {
      console.warn('Old quests not counted', e?.message);
    }
  })();
  // What was done before v40 is paid once, to the heroes that did it.
  (function pastXP() {
    try {
      const q = loadDeeds(),
        o = (q.by[device] ??= nums(null, COUNT));
      if (o.xpv) return;
      o.xpv = 1;
      const all = worth(o),
        time = [0, 0, 0];
      for (const r of JSON.parse(localStorage.getItem('sunfall.light') || '[]'))
        for (const l of r?.lives || []) {
          const i = C.classes.findIndex(q => q.name === l.hero);
          if (i >= 0) time[i] += l.secs || 0;
        }
      const sum = time[0] + time[1] + time[2];
      if (!sum) time[0] = 1;
      for (let i = 0; i < 3; i++) o['xp' + i] += Math.round((all * time[i]) / (sum || 1));
      storeDeeds(q);
    } catch (e) {
      console.warn('Old XP not counted', e?.message);
    }
  })();
  function xpLine(c, gain) {
    const r = rank(heroXP(c)),
      t = titleOf(r.level),
      box = el('div', 'xp'),
      line = el('div', 'strip'),
      i = el('i');
    i.style.width = (r.next ? (r.into / r.next) * 100 : 100) + '%';
    line.append(i);
    return put(
      box,
      put(
        el('div'),
        el('b', '', C.classes[c].name + ' level ' + r.level),
        (t ? ' · ' + t : '') +
          (gain ? ' · +' + gain + ' XP' : '') +
          (r.next ? ' · ' + r.into + ' of ' + r.next : ' · the top'),
      ),
      line,
    );
  }
  const treeView = (c, changed) => TALENTS.mount(c, changed);
  let paid = {},
    beaten = {},
    lifeXP = 0;
  // Everything since the last time goes on the pile; the best life is looked at again.
  function bank(first) {
    if (!s?.sun || !p?.tally || s.first) return;
    const now = { ...p.tally, time: s.time, games: 1 },
      q = loadDeeds(),
      o = (q.by[device] ??= nums(null, COUNT));
    const more = {},
      was = rank(allDeeds(q)['xp' + p.c]).level;
    for (const k of COUNT) {
      const v = +now[k] || 0;
      more[k] = Math.max(0, v - (paid[k] || 0));
      o[k] = +(o[k] + more[k]).toFixed(1);
      paid[k] = v;
    }
    const xp = worth(more);
    o['xp' + p.c] = +(o['xp' + p.c] + xp).toFixed(1);
    o.xpv = 1;
    lifeXP += xp;
    const is = rank(allDeeds(q)['xp' + p.c]).level;
    levels[p.c] = is;
    if (is > was)
      say(
        C.classes[p.c].name + ' level ' + is + '!',
        titleOf(is) !== titleOf(was)
          ? 'You are now ' + titleOf(is)
          : 'A point for your hero tree after this life',
      );
    const d = {
      ...p.deeds,
      life: s.time - p.born,
      taken: p.tally.taken,
      godLight: p.deeds?.gods ? p.peak : 0,
      reignKills: p.reign || 0,
    };
    for (const k of BEST) {
      const v = Math.round(+d[k] || 0);
      if (v > q.best[k]) {
        if (q.best[k] > 0) beaten[k] = v;
        q.best[k] = v;
      }
    }
    window.RANKS?.count(more, d, p);
    storeDeeds(q);
    if (typeof HOME !== 'undefined') HOME.told(say);
  }
  const tile = (v, text) => put(el('div'), el('b', '', v), text),
    tiles = l => put(el('div', 'tiles'), ...l.filter(Boolean).map(([v, x]) => tile(v, x)));
  const HOW = [
    ['fought', '#ff8f6b', 'won in fights'],
    ['street', '#ffd879', 'from the streets'],
    ['stolen', '#9fc46a', 'taken from others’ fights'],
  ];
  function manner(d) {
    const f = d.fought || 0,
      g = d.street || 0,
      r = d.stolen || 0,
      n = f + g + r;
    return n < 8
      ? ''
      : r / n >= 0.35
        ? 'The Rat'
        : f / n >= 0.5
          ? 'The Fighter'
          : g / n >= 0.65
            ? 'The Gatherer'
            : 'The Opportunist';
  }
  function how(d) {
    const n = HOW.reduce((n, [k]) => n + (d[k] || 0), 0);
    if (n < 1) return null;
    const box = el('div', 'how'),
      strip = el('div', 'strip'),
      key = el('div', 'key'),
      name = manner(d);
    for (const [k, c, text] of HOW) {
      const v = d[k] || 0;
      if (!v) continue;
      const i = el('i');
      i.style.cssText = 'flex:' + v + ' 0 0;background:' + c;
      strip.append(i);
      const dot = el('i');
      dot.style.background = c;
      key.append(put(el('span'), dot, Math.round(v) + ' ' + text));
    }
    return put(
      box,
      put(el('div'), name ? name + ' · how you got your light' : 'How you got your light'),
      strip,
      key,
    );
  }
  // Everybody in this city, since you came in. Light itself stays a secret.
  function cityTable() {
    const t = el('table'),
      row = (tag, l, me) => {
        const r = el('tr', me ? 'me' : '');
        for (const v of l) r.append(el(tag, '', v));
        return r;
      };
    t.append(row('th', ['', 'Kills', 'Deaths', '♛', 'As god', 'God kills']));
    for (const a of [...s.players].sort(
      (a, b) =>
        (b.tally?.kills || 0) - (a.tally?.kills || 0) || (b.tally?.godTime || 0) - (a.tally?.godTime || 0),
    )) {
      const y = a.tally || {};
      t.append(
        row(
          'td',
          [
            (a.ascended && a.hp > 0 ? '♛ ' : '') + a.name + ' · ' + C.classes[a.c].name,
            y.kills || 0,
            y.deaths || 0,
            y.gods || 0,
            y.godTime ? clock(y.godTime) : '',
            y.godKills || '',
          ],
          a.id === me,
        ),
      );
    }
    return t;
  }
  function showCity() {
    if (p.hp <= 0 || !live()) return;
    if (!card.hidden) {
      card.hidden = true;
      return;
    }
    card.replaceChildren(
      put(
        el('article'),
        el('h2', '', 'The city so far'),
        el('p', '', 'Tap anywhere to go back to the fight'),
        how(p.deeds || {}) || '',
        cityTable(),
      ),
    );
    card.hidden = false;
  }
  // Alive, any tap closes it. After a death the card stays until you choose a hero.
  card.addEventListener('click', () => {
    if (live() && p.hp > 0 && !dead) card.hidden = true;
  });
  // Before you go in: everything you ever did here.
  const story = el('div');
  story.id = 'sunDeeds';
  story.hidden = true;
  story.style.cssText = 'width:min(560px,94%);margin:0 auto 10px;text-align:center';
  const storyBox = el('div'),
    storyBtn = btn('Your deeds', () => {
      storyBox.hidden = !storyBox.hidden;
      heroBox.hidden = true;
      paintStory();
    }),
    heroBox = el('div'),
    heroBtn = btn('', () => {
      heroBox.hidden = !heroBox.hidden;
      storyBox.hidden = true;
      heroFor = null;
      paintHero();
    });
  let heroFor = null,
    heroText = '';
  storyBox.hidden = heroBox.hidden = true;
  put(story, heroBtn, ' ', storyBtn, heroBox, storyBox);
  // Your hero as others see him, with his aura and the switch for it.
  function auraView(c) {
    const box = el('div', 'auraView'),
      pic = el('canvas'),
      top = el('canvas'),
      text = el('div'),
      n = load().heroes[c].rays.length,
      i = stageOf(n),
      next = AURA[i + 1];
    pic.width = pic.height = 300;
    top.width = top.height = 300;
    const draw = () => {
      const k = pic.getContext('2d');
      k.clearRect(0, 0, 300, 300);
      k.save();
      k.translate(150, 196);
      k.scale(2, 2);
      if (auraOn()) shine(k, n, performance.now() / 1000, 1);
      k.restore();
      k.drawImage(top, 75, 72, 150, 150);
      if (box.isConnected && !box.closest('[hidden]')) setTimeout(draw, 40);
    };
    try {
      outfitPortrait(top, {
        id: c,
        c,
        level: 8,
        training: true,
        outfit: typeof PATHS === 'undefined' ? undefined : PATHS.worn(c) || undefined,
        gear: { weapon: ['daybreak-focus', 'dawnbringer', 'sunpiercer-focus'][c], shield: 'guard-4' },
      });
    } catch {}
    const flip = btn('', () => {
        try {
          localStorage.setItem('sunfall.aura', auraOn() ? 'off' : 'on');
        } catch {}
        name();
      }),
      name = () => {
        flip.textContent = auraOn() ? 'Swirls: on' : 'Swirls: off';
      };
    name();
    put(
      text,
      el('b', '', i < 0 ? 'No aura yet' : AURA[i][1]),
      el(
        'p',
        '',
        n
          ? n + (n === 1 ? ' Ascension' : ' Ascensions') + (next ? ' · ' + next[1] + ' at ' + next[0] : '')
          : 'Ascend once and your hero starts to glow, for good.',
      ),
      el('p', '', 'Every Ascension makes the light of this hero a little brighter.'),
      flip,
    );
    setTimeout(draw, 30);
    return put(box, pic, text);
  }
  function paintHero() {
    levels = [];
    const n = points(choice),
      text =
        (n ? '★ ' : '') +
        C.classes[choice].name +
        ' level ' +
        level(choice) +
        (n ? ' · ' + n + (n === 1 ? ' point' : ' points') : '');
    if (text !== heroText) {
      heroText = text;
      heroBtn.textContent = text;
      heroBtn.classList.toggle('call', n > 0);
    }
    if (!heroBox.hidden && heroFor !== choice) {
      heroFor = choice;
      heroBox.replaceChildren(auraView(choice), xpLine(choice), treeView(choice));
    }
  }
  let heroTick = 0;
  function paintStory() {
    if (storyBox.hidden) return;
    const q = loadDeeds(),
      o = allDeeds(q),
      b = q.best,
      h = el('h3', '', 'Best in one life');
    h.style.cssText = 'margin:8px 0 0;font-size:14px;color:#ffe08f';
    storyBox.replaceChildren(
      tiles([
        [o.kills, 'kills'],
        [o.deaths, 'deaths'],
        [o.gods, 'times god'],
        [clock(o.godTime), 'as god'],
        [o.godKills, 'kills as god'],
        [o.godsSlain, 'gods slain'],
        [o.games, 'games'],
        [clock(o.time), 'played'],
      ]),
      how(o) || '',
      h,
      tiles([
        [b.kills, 'kills'],
        [b.gods + '×', 'god'],
        [clock(b.godTime), 'as god'],
        [b.godKills, 'kills as god'],
        [clock(b.life), 'alive'],
      ]),
    );
  }
  function sunrise() {
    if (s.first) return;
    const q = load(),
      h = q.heroes[p.c],
      from = Object.entries(p.gave || {}).sort((u, v) => v[1] - u[1])[0];
    h.rays.push({ at: Date.now(), where: C.district(p), from: from?.[0] || null, light: from?.[1] || 0 });
    h.bank += PAY;
    store(q);
    p.sunrays = auraOn() ? h.rays.length : 0;
  }
  function reigned() {
    if (s.first || (typeof FIRST !== 'undefined' && FIRST.bots)) return;
    const list = s.sun.reigns;
    while (told < list.length) {
      const e = list[told++],
        q = load();
      q.board.push({
        at: Date.now() + told,
        name: e.name,
        c: e.c,
        secs: e.secs,
        light: e.light || 0,
        end: e.end,
        ...(e.id === me ? { me: 1 } : {}),
      });
      q.board.sort((u, v) => v.secs - u.secs);
      q.board = tops(q.board);
      store(q);
      if (e.id === me) {
        const h = q.heroes[e.c];
        const ray = h.rays.at(-1);
        if (ray && !ray.secs) {
          ray.secs = e.secs;
          ray.end = e.end;
          store(q);
        }
      }
    }
  }
  // by: 'secs' or 'light'.
  function boardList(n = 5, by = 'secs') {
    const box = el('div', 'reigns');
    const list = load()
      .board.filter(q => q[by] > 0)
      .sort((u, v) => v[by] - u[by])
      .slice(0, n);
    if (!list.length) return null;
    put(box, el('h3', '', by === 'light' ? 'Most light as a god' : 'Longest reigns'));
    list.forEach((q, i) =>
      put(
        box,
        put(
          el('div', q.me ? 'me' : ''),
          el('span', '', i + 1 + '  ' + (q.me ? 'You' : q.name) + ' · ' + C.classes[q.c].name),
          el('b', '', by === 'light' ? '☀ ' + q.light : clock(q.secs)),
        ),
      ),
    );
    return box;
  }
  let told = 0;
  const mine = el('p');
  mine.id = 'sunMine';
  mine.hidden = true;
  note.after(mine);
  mine.after(story);
  mine.style.cssText =
    'width:min(560px,94%);margin:0 auto 8px;color:#ffe2a0;font-size:14px;line-height:1.45;text-align:center';
  let noted = '';
  function paintNote() {
    const q = load(),
      h = q.heroes[choice] || q.heroes[0],
      b = q.board[0],
      text =
        (h.rays.length
          ? C.classes[choice].name +
            ': ' +
            h.rays.length +
            (h.rays.length === 1 ? ' ray' : ' rays') +
            ' · ' +
            h.bank +
            ' light in the bank'
          : 'Become the sun to earn your first ray') +
        (b ? ' · Longest reign: ' + (b.me ? 'you' : b.name) + ' ' + clock(b.secs) : '');
    if (text !== noted) {
      noted = text;
      mine.textContent = text;
    }
  }
  const live = () => playing && !!s.sun,
    kit = c => (typeof BUILDS !== 'undefined' ? BUILDS.chosen(c) : undefined),
    school = c => (typeof BUILDS !== 'undefined' ? BUILDS.school(c) : 0),
    charm = c => (typeof RELICS !== 'undefined' ? RELICS.take(c) : 'wind'),
    homeCharm = c => (typeof RELICS !== 'undefined' ? RELICS.normal(c) : 'wind');
  let lifeNow = null,
    heroNow = null,
    coming = false,
    help = 0,
    queue = [],
    callEnd = 0,
    seen = {},
    shown = '',
    dead = false,
    before = 0,
    log = null,
    saved = false,
    slow = 0;
  // What others may know: the number up to 10, then only "10 or more". You always see your own.
  const count = a =>
      a === p || a.ascended || a.light < W.secret
        ? Math.floor(a === p ? a.light || 0 : C.lightSeen(a))
        : W.secret + '+',
    seenLight = a => (a === p ? a.light : C.lightSeen(a));
  const say = (a, b) => {
    queue.push([a, b]);
    if (queue.length > 2) queue.shift();
  };
  // Everything the city has to know about your hero. A legendary relic is only used up when the city really started a life with it.
  function hero(c, name) {
    return {
      name,
      c,
      runes: kit(c),
      school: school(c),
      tree: tree(c),
      route: BUILDS.route(c),
      charm: RELICS.now(c),
      charmHome: RELICS.normal(c),
      heroLevel: level(c),
      soul: PARTY.soul,
      look: {
        outfit: PATHS.worn(c) || undefined,
        sunrays: auraOn() ? load().heroes[c].rays.length : 0,
        hue: HOME.hue(c),
        orbit: HOME.orbit(c),
        cosmetics: HOME.kitOf(HOME.arms(c)),
      },
    };
  }
  function entered(h, a) {
    if (!a?.kept && C.charmBook[h.charm]?.rare) RELICS.take(h.c);
  }
  function create(name) {
    if (typeof FIRST !== 'undefined' && FIRST.on) return FIRST.world(name);
    return C.sunCreate(
      {
        id: me,
        c: choice,
        name,
        runes: kit(choice),
        school: school(choice),
        tree: tree(choice),
        charm: charm(choice),
        charmHome: homeCharm(choice),
      },
      (typeof FIRST !== 'undefined' && FIRST.bots) ||
        (typeof city !== 'undefined' && city?.botMode) ||
        'Mixed',
    );
  }
  function start() {
    relicsSeen = p.tally?.banked || 0;
    luck = p.luck || null;
    mark = {};
    lifeNow = p.life;
    heroNow = p.c;
    levels = [];
    paid = { ...p.tally, time: s.time };
    if (!(p.tally?.kills || p.tally?.deaths || p.tally?.taken)) paid = { time: s.time };
    beaten = {};
    told = s.sun.reigns.length;
    help = 0;
    fell = 0;
    queue = [];
    callEnd = 0;
    seen = {};
    shown = '';
    dead = false;
    before = choice;
    saved = false;
    card.hidden = true;
    log = { lives: [], gather: 0, fps0: drawn, t0: performance.now() };
    say('The last light', 'Catch the pieces · 25 makes you a god');
  }
  // What happened, kept on this device and in your own private save, so a run can be looked back at.
  function life(end) {
    if (!log || !p) return;
    log.lives.push({
      hero: C.classes[p.c].name,
      secs: Math.round(s.time - p.born),
      peak: p.peak || 0,
      lost: p.hp <= 0 ? p.lost || 0 : Math.floor(p.light || 0),
      end,
      by: p.hp <= 0 ? p.slain?.by || p.killer || '' : '',
      deeds: p.deeds,
      picks: mark.life === p.life ? mark.all || [] : [],
      runes: p.runes,
      dealt: Math.round(p.stats.dealt),
      taken: Math.round(p.stats.taken),
    });
  }
  // The moments of a run, so it can be told back: every 5 light, a kill, a god, a fall. And how much you carried every 10 seconds.
  let mark = {};
  // Legendary relics: one in the bank for a crazy run, one to wear for whoever ends such a run.
  let relicsSeen = 0,
    luck = null;
  function relicNews() {
    if (s.first) return;
    const n = p.tally?.banked || 0,
      k = p.luck;
    if (k && k !== luck && k.at !== luck?.at) {
      luck = k;
      say(
        k.id ? C.charmBook[k.id].name + '!' : 'A legendary relic!',
        k.id
          ? 'from ' + k.from + ' · yours until you die or become a god'
          : 'from ' + k.from + ' · saved for a next life',
      );
    } else if (n > relicsSeen && p.deeds?.feat) say('A legendary relic!', 'saved for a next life');
    if (n > relicsSeen) RELICS.earn(n - relicsSeen);
    relicsSeen = n;
  }
  function watch() {
    reigned();
    if (typeof RELICS !== 'undefined') relicNews();
    if (!log || log.done) return;
    const T = Math.round(s.time),
      n = Math.floor(p.light || 0),
      y = p.tally || {},
      add = (what, v) => {
        if ((log.told ??= []).length < 240) log.told.push([T, what, v]);
      };
    const grown = p.picks?.length || 0;
    if (mark.life === p.life) {
      while ((mark.grown || 0) < grown) {
        const i = mark.grown || 0,
          id = p.picks[i];
        (mark.all ??= []).push([T, id, p.route?.[i] === id ? 1 : 0]);
        add('pick', id);
        mark.grown = i + 1;
      }
      mark.grown = grown;
    }
    if (mark.life !== p.life) {
      if (!LAN) p.sunrays = auraOn() ? load().heroes[p.c].rays.length : 0;
      if (!LAN) {
        p.hue = HOME.hue(p.c);
        p.orbit = HOME.orbit(p.c);
        p.cosmetics = HOME.kitOf(HOME.arms(p.c));
        p.route = p.runes ? BUILDS.route(p.c, p.runes) : undefined;
      }
      lifeXP = 0;
      mark = { p, life: p.life, step: 0, kills: y.kills || 0, god: false, hp: p.hp };
      add('in', C.classes[p.c].name);
    }
    if ((y.kills || 0) > mark.kills) {
      mark.kills = y.kills;
      add('kill', n);
      if (p.hp > 0) bank();
      const k = p.deeds?.kills || 0;
      if (k && k % 5 === 0) say(k + ' kills', 'in this life');
    }
    // The outfit grows: say it once per life and step.
    const look = p.ascended ? 0 : n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0;
    if (look > (mark.look || 0)) {
      mark.look = look;
      say(['', 'Veteran', 'Elite', 'Radiant'][look], look === 3 ? 'only you can see it' : 'your light shows');
    }
    const five = Math.floor((p.peak || 0) / 5);
    if (five > mark.step) {
      mark.step = five;
      add('light', five * 5);
    }
    if (!!p.ascended !== mark.god) {
      mark.god = !!p.ascended;
      if (mark.god) {
        sunrise();
        const g = p.deeds?.gods || 1;
        if (g > 1)
          say(
            g === 2 ? 'Twice a god' : g === 3 ? 'Three times a god' : g + ' times a god',
            'in one life · ' + (p.deeds.kills || 0) + ' kills',
          );
      }
      add(mark.god ? 'god' : p.hp > 0 ? 'mortal' : 'god falls', n);
    }
    if (p.hp <= 0 && mark.hp > 0) add('dead', p.lost || 0);
    mark.hp = p.hp;
    if (!(log.next > T)) {
      log.next = T + 10;
      bank();
      (log.line ??= []).push([
        T,
        n,
        Math.round((100 * Math.max(0, p.hp)) / C.maxHP(p)),
        s.players.filter(o => o !== p && o.hp > 0 && o.z === p.z && C.D(o, p) < 8).length,
      ]);
    }
  }
  // Saved at every death too, so a run is there to look at while you still play. The newest save of a run replaces the one before.
  function record(part) {
    if (!saved) bank();
    if (saved || !log || s.first || !(s.time > 5)) return;
    if (!part) {
      saved = true;
      if (p.hp > 0) life('left');
    }
    log.key ??= Date.now();
    try {
      const secs = (performance.now() - log.t0) / 1000,
        one = {
          at: Date.now(),
          key: log.key,
          v: typeof PATHS !== 'undefined' ? PATHS.VERSION : '',
          secs: Math.round(s.time),
          bots: s.botMode,
          tally: p.tally,
          lives: log.lives,
          told: log.told,
          line: (log.line || []).slice(0, 150),
          firstGod: s.sun.first,
          gods: s.sun.gods,
          fps: Math.round((drawn - log.fps0) / Math.max(1, secs)),
          city: s.players.map(a => [a.name, a.c, a.tally.kills, a.tally.deaths, a.tally.gods, a.tally.best]),
        };
      let all = [];
      try {
        all = JSON.parse(localStorage.getItem('sunfall.light') || '[]');
      } catch {}
      all = [one, ...all.filter(q => q.key !== log.key)].slice(0, 12);
      try {
        localStorage.setItem('sunfall.light', JSON.stringify(all));
      } catch {}
      SAVES?.note?.('light', all);
    } catch (e) {
      console.warn('Run not recorded', e?.message);
    }
  }
  function done() {
    reigned();
    record();
    card.hidden = true;
    call.hidden = true;
    call.classList.remove('on');
    bar.hidden = true;
    delete document.body.dataset.sun;
    delete document.body.dataset.sunup;
    for (const q of marks) q.m.hidden = true;
    choice = before;
    const t = p.tally || {};
    paintNote();
    $('title').textContent =
      'Last Light · Best ' +
      (t.best || 0) +
      ' light · ' +
      (t.gods ? t.gods + '× Ascended · ' : '') +
      (t.kills || 0) +
      ' kills';
    if (typeof FIRST !== 'undefined') FIRST.closed();
  }

  let fell = 0;
  function events() {
    for (const q of s.sun.places) {
      const k = seen[q.kind];
      if (k !== q.id && k && q.bright)
        say(
          'A bright light: ' + NAME[q.kind].toLowerCase(),
          C.district(q) + ' · ' + Math.round(q.full) + ' light',
        );
      seen[q.kind] = q.id;
    }
    // A secret comes out when its owner falls.
    for (const q of s.sun.drops)
      if (q.from && !q.spark && q.id > fell) {
        fell = q.id;
        if (q.had >= 15 && !q.god && q.from !== p.name)
          say(q.from + ' fell with ' + q.had + ' light!', C.district(q) + ' · ' + q.n + ' on the ground');
      }
    if (s.sun.help > 0 && !help) say('The city wants a god', 'The light grows until somebody rises');
    help = s.sun.help > 0;
    const now = performance.now();
    if (now > callEnd) {
      if (queue.length) {
        const [a, b] = queue.shift();
        call.replaceChildren(a, el('small', '', b));
        call.classList.add('on');
        callEnd = now + 2200;
      } else call.classList.remove('on');
    }
  }
  let xpAt = 0;
  function paintBar() {
    if (performance.now() - xpAt > 1000) {
      xpAt = performance.now();
      const r = rank(heroXP(p.c) + worth(p.tally) - worth(paid));
      xpFill.style.width = (r.next ? (r.into / r.next) * 100 : 100) + '%';
    }
    const n = Math.floor(p.light || 0),
      god = !!p.ascended,
      age = god ? (p.hp > 0 ? s.time - p.ascended.at : p.ruled || 0) : 0,
      strong = C.sunStrong(s, p),
      rich = s.players
        .filter(a => a.hp > 0 && a.light >= 1)
        .sort((a, b) => C.lightSeen(b) - C.lightSeen(a) || a.id - b.id)
        .slice(0, 3),
      best = god ? load().board[0] : null,
      key = [
        n,
        god,
        Math.floor(age),
        Math.round((p.light || 0) * 4),
        p.deeds?.kills,
        p.deeds?.godKills,
        rich.map(a => a.id + ':' + count(a)).join(),
      ].join('|');
    if (key === shown) return;
    shown = key;
    if (god) {
      big.replaceChildren('♛ ' + clock(age), el('small', '', '☀ ' + n));
      const gk = p.deeds?.godKills || 0;
      fill.style.width = Math.min(100, ((p.light || 0) / W.cap) * 100) + '%';
      const row = (a, b, me) => put(el('div', me ? 'me' : ''), el('span', '', a), el('span', '', b));
      top.replaceChildren(
        row(
          age < W.calm ? 'Strong' : strong > 0 ? 'Armour fades' : 'No armour',
          age < W.calm ? Math.ceil(W.calm - age) + ' s' : strong > 0 ? Math.round(strong * 100) + '%' : '',
          age < W.calm,
        ),
        row(
          best && best.secs > age ? 'Record ' + (best.me ? 'you' : best.name) : 'New record!',
          best && best.secs > age ? clock(best.secs) : '',
          !best || best.secs <= age,
        ),
        row('Kills as god', gk),
      );
      return;
    }
    big.replaceChildren(
      '☀ ' + n,
      el('small', '', 'of ' + W.need),
      el('span', 'kn', '⚔ ' + (p.deeds?.kills || 0)),
    );
    fill.style.width = Math.min(100, ((p.light || 0) / W.need) * 100) + '%';
    top.replaceChildren(
      ...rich.map(a => {
        const row = el('div', a.id === me ? 'me' : '');
        put(row, el('span', '', (a.ascended ? '♛ ' : '') + a.name), el('span', '', '☀ ' + count(a)));
        return row;
      }),
    );
  }
  // Where the screen is free: a mark walks from your hero outwards and stops before anything that is already there.
  let walls = [],
    wallsAt = 0;
  function edge(a) {
    const w = innerWidth,
      h = innerHeight,
      now = performance.now();
    if (now - wallsAt > 700) {
      wallsAt = now;
      walls = [
        ...document.querySelectorAll(
          '#runPanel,#sunBar,#joy,#skills button,#hud .pin,#buildBar button,#wrath,#lock,#pathReady,#bossBar,#pcBar',
        ),
      ]
        .filter(q => q.offsetParent !== null)
        .map(q => q.getBoundingClientRect())
        .filter(q => q.width > 4 && q.width < w * 0.7 && q.height < h * 0.7);
    }
    const dx = Math.cos(a),
      dy = Math.sin(a);
    let x = w / 2,
      y = h / 2,
      far = 90;
    x += dx * far;
    y += dy * far;
    for (let i = 0; i < 220; i++) {
      const u = x + dx * 7,
        v = y + dy * 7;
      if (
        u < 20 ||
        u > w - 20 ||
        v < 20 ||
        v > h - 22 ||
        walls.some(q => u > q.left - 20 && u < q.right + 20 && v > q.top - 18 && v < q.bottom + 26)
      )
        break;
      x = u;
      y = v;
    }
    return { x, y };
  }
  const HEAD =
      '<path d="M21 12L5 4l4 8-4 8z" fill="currentColor" stroke="#2a1706" stroke-width="1.6" stroke-linejoin="round"/>',
    DOWN =
      '<path d="M5 6l7 6 7-6M5 13l7 6 7-6" fill="none" stroke="#2a1706" stroke-width="5"/><path d="M5 6l7 6 7-6M5 13l7 6 7-6" fill="none" stroke="currentColor" stroke-width="2.600"/>',
    UP =
      '<path d="M5 18l7-6 7 6M5 11l7-6 7 6" fill="none" stroke="#2a1706" stroke-width="5"/><path d="M5 18l7-6 7 6M5 11l7-6 7 6" fill="none" stroke="currentColor" stroke-width="2.600"/>';
  // Quiet arrows: only light you can take now, or in a few seconds. The nearest one is brighter and tells how far.
  function paintMarks() {
    const w = innerWidth,
      h = innerHeight,
      T = s.time,
      drop = s.sun.drops.filter(q => !q.spark && q.n >= 3 && C.D(p, q) < 26).sort((a, b) => b.n - a.n)[0],
      list = [...s.sun.places, drop],
      open = q => q && (!q.kind || q.open - T <= 0),
      near = list.filter(open).sort((a, b) => C.D(p, a) - C.D(p, b))[0],
      used = [],
      god = $('sunCompass');
    if (god && !god.hidden && god.at) used.push(god.at);
    marks.forEach(({ m, i: ic, t }, k) => {
      const q = list[k],
        wait = q?.kind ? q.open - T : 0;
      if (!q || wait > 6 || p.hp <= 0) {
        m.hidden = true;
        return;
      }
      const X = ox + (q.x - q.z) * S * zoom,
        Y = oy + (q.y - q.z) * S * zoom,
        here = q.z === p.z,
        seen = X > 30 && X < w - 30 && Y > 30 && Y < h - 30;
      if (seen && here) {
        m.hidden = true;
        return;
      }
      m.hidden = false;
      const a = Math.atan2(Y - h / 2, X - w / 2);
      let { x, y } = edge(a);
      if (Math.hypot(X - w / 2, Y - h / 2) < Math.hypot(x - w / 2, y - h / 2)) {
        x = X;
        y = Y;
      }
      for (const o of used)
        if (Math.abs(o.x - x) < 46 && Math.abs(o.y - y) < 30) x = o.x + (x < w / 2 ? 48 : -48);
      used.push({ x, y });
      const one = q === near,
        shape = here ? 'head' : q.z < p.z ? 'down' : 'up';
      if (m.dataset.shape !== shape) {
        m.dataset.shape = shape;
        ic.innerHTML = here ? HEAD : shape === 'down' ? DOWN : UP;
      }
      ic.style.transform = here ? 'rotate(' + Math.round((a * 180) / Math.PI) + 'deg)' : '';
      m.className = 'sunMark' + (one ? ' near' : wait > 0 ? ' soon' : '') + (y > h * 0.62 ? ' up' : '');
      const text = wait > 0 ? Math.ceil(wait) + ' s' : one ? Math.round(C.D(p, q)) + ' m' : '';
      if (t.textContent !== text) t.textContent = text;
      m.style.color = !q.kind ? '#8ff5d6' : q.in > 3 ? '#ff8d72' : q.bright ? '#fff0b0' : GOLD;
      m.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    });
  }
  // ---------------------------------------------------------------- on the ground
  const emblem = (y, size, n) => {
    const T = performance.now() / 1000;
    g.save();
    g.translate(0, y);
    for (const [k, c, r, w] of [
      [1.95, '#5a2c08', 0, 0.62],
      [1.8, '#ff9d2e', 0, 0.5],
      [1.5, '#ffd75e', Math.PI / 8, 0.42],
    ]) {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const v = (i * Math.PI) / 8 + r + T * 0.7,
          d = size * (i % 2 ? k * w : k);
        g.lineTo(Math.cos(v) * d, Math.sin(v) * d);
      }
      g.closePath();
      g.fill();
    }
    dot(0, 0, size * 0.78, '#5a2c08');
    dot(0, 0, size * 0.68, '#ffe27a');
    dot(-size * 0.16, -size * 0.18, size * 0.34, '#fffbe0');
    if (n >= 6) ring(0, 0, size * 2.15, '#fff0b0', 1.6, T * 1.5, T * 1.5 + 4.4);
    g.restore();
  };
  function place(q, t) {
    const R = W.r * S * 0.62,
      wait = q.open - t,
      part = Math.max(0, Math.min(1, q.left / q.full)),
      soon = wait <= 0 ? Math.max(0, 1 - (q.next - t) / W.every) : 0;
    g.save();
    g.scale(1, 0.8);
    g.globalAlpha = wait > 0 ? 0.1 : 0.16;
    dot(0, 0, R, GOLD);
    g.globalAlpha = 1;
    if (wait > 0) {
      g.setLineDash([7, 6]);
      ring(0, 0, R, '#ffd87999', 2);
      g.setLineDash([]);
      ring(0, 0, Math.max(1, R * (1 - wait / W.warn) * 0.98), '#fff1b8', 2.5);
    }
    // The ring fills up: when it is full, the next piece flies out.
    else {
      ring(0, 0, R, '#2a1a0c88', 4);
      ring(0, 0, R, '#ffe9a8', 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * soon);
    }
    g.restore();
    const y = -46 + Math.sin(t * 3) * 3,
      size = (9 + 8 * part * (q.bright ? 1.25 : 1)) * (1 + 0.12 * soon);
    g.globalAlpha = wait > 0 ? 0.5 : 1;
    artGlow(0, y, size * 3.6, GOLD, 0.35 + 0.25 * soon);
    if (wait <= 0) {
      g.globalAlpha = 0.28;
      poly('#ffe9a8', -5, -4, 5, -4, 9, y, -9, y);
    }
    g.globalAlpha = wait > 0 ? 0.6 : 1;
    emblem(y, size, q.bright ? 6 : 3);
    g.globalAlpha = 1;
    label(
      wait > 0 ? 'Light in ' + Math.ceil(wait) : Math.round(q.left) + ' left',
      0,
      y - size - 13,
      wait > 0 ? '#ffe7b0' : '#fff0c0',
      11,
    );
  }
  // A piece flies from the place in an arc; its landing spot is marked at once, so you can be there first.
  function spark(q, t) {
    const k = (t - q.at) / (q.lands - q.at),
      last = q.end - t < 4 && Math.sin(t * 12) < 0;
    if (k < 1) {
      ring(0, 2, 6 + 10 * k, '#ffe9a8', 2);
      const x = (q.fx - q.x) * S * (1 - k),
        y = (q.fy - q.y) * S * (1 - k) - 46 * (1 - k) - 70 * 4 * k * (1 - k) * 0.5;
      g.save();
      g.translate(x, y);
      artGlow(0, 0, 22, '#ffdf80', 0.6);
      emblem(0, 6 + q.n, 3);
      g.restore();
      return;
    }
    const y = -10 + Math.sin(t * 4 + q.id) * 3;
    artGlow(0, -8, 34 + 6 * q.n, '#ffdf80', 0.5);
    g.globalAlpha = last ? 0.45 : 1;
    ring(0, 2, 10, '#3a2408', 4);
    ring(0, 2, 10, '#ffe08a', 2);
    emblem(y, 6 + q.n * 1.5, 3);
    g.globalAlpha = 1;
    if (q.n > 1) label('+' + q.n, 0, y - 16, '#fff0c0', 10);
  }
  function dropped(q, t) {
    const k = Math.min(1, 0.5 + q.n / 16),
      y = -15 + Math.sin(t * 4 + q.id) * 3,
      last = q.end - t < 6 && Math.sin(t * 12) < 0;
    artGlow(0, -8, 34 + 34 * k, '#8ff5d6', 0.28);
    g.globalAlpha = last ? 0.45 : 1;
    ring(0, 2, 15, '#0e3a3a', 4);
    ring(0, 2, 15, '#8ff5d6', 2);
    emblem(y, 8 + 6 * k, 3);
    g.globalAlpha = 1;
    label(q.n + ' light', 0, y - 22 - 6 * k, '#c8fff0', 11);
  }
  // Behind every carrier, in steps you can tell apart from far away: 1 a glow, 5 a halo, 10 rays. There it stops: 10 can be 24.
  const petal = (v, r0, r1, w, c) => {
    const x = Math.cos(v),
      y = Math.sin(v);
    poly(c, x * r0 - y * w, y * r0 + x * w, x * r1, y * r1, x * r0 + y * w, y * r0 - x * w);
  };
  // Light you carry: a glow, from 5 a halo, from 10 a wider one. There it stops: 10 can be 24.
  // ---------------------------------------------------------------- the aura: what stays of every Ascension. Only light, no shapes.
  // It grows a little with every one and changes at these numbers. Two soft pictures are made once per stage and then only drawn.
  const AURA = [
    [1, 'Glimmer', '#ffe7a0', '#ffbf4a'],
    [3, 'Radiance', '#ffe38a', '#ff9f1f'],
    [7, 'Daybreak', '#fff0a8', '#ff7a4a'],
    [15, 'High Sun', '#fff3b0', '#ffa800'],
    [30, 'Eternal Sun', '#fff6d0', '#a070ff'],
  ];
  const stageOf = n => AURA.findLastIndex(q => n >= q[0]),
    auraOn = () => {
      try {
        return localStorage.getItem('sunfall.aura') !== 'off';
      } catch {
        return true;
      }
    },
    rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // Bought or earned colours: inner and outer. Without one the stage decides.
  const HUES = {
    rose: ['#ffe3ea', '#ff4f86'],
    jade: ['#eaffd8', '#2fd07a'],
    azure: ['#e2f8ff', '#2f9dff'],
    ember: ['#ffe2b0', '#ff3d1c'],
    pearl: ['#ffffff', '#cfd8ff'],
    white: ['#ffffff', '#ffe9a0'],
    prism: ['#fff3c0', '#ff5fd0'],
  };
  const soft = {};
  // v56: swirls of light instead of a glow. They grow with every Ascension.
  const FORCE = [0.4, 0.55, 0.7, 0.85, 1],
    force = n => {
      const i = stageOf(n);
      return i < 0 ? 0 : FORCE[i];
    };
  function shine(c, n, t, seed = 0, k = 1, hue = '') {
    if (typeof ORBITS !== 'undefined' && stageOf(n) >= 0)
      ORBITS.draw(c, t + seed, { strength: force(n) * k, hue: hue || 'gold', piece: 'none' }, () => {});
  }
  const auraOf = a => (a.bot ? a.tally?.gods || 0 : a.sunrays || 0);
  // The orbit. Others see it from 10 light on, when your number already reads 10+, so it never tells more than that.
  // The better bots wear one too. A Knight behind his guard shows only the real shields.
  const BOTORB = ['flame', 'shard', 'comet', 'ruby'],
    orbitOf = a =>
      a.bot ? ((a.id * 3 + 1) % 4 >= 2 ? { piece: BOTORB[a.id % 4], dye: 'auto' } : null) : a.orbit;
  function worn(a, t, busy) {
    const strength = force(auraOf(a)),
      o = (a.ascended || C.lightSeen(a) >= 10) && !(a.guard > t) ? orbitOf(a) : null;
    if (!strength && !o?.piece) return null;
    return {
      strength,
      hue: a.hue || 'gold',
      radiant: true,
      piece: o?.piece || 'none',
      dye: o?.dye || 'auto',
      classId: a.c,
      outfit: a.outfit,
      trails: a.id === me || a.ascended || !busy,
    };
  }
  // A thin pillar above a god, so the whole street sees where he is.
  function pillar(t, god) {
    const h = 150,
      w = god ? 9 : 6;
    g.save();
    g.globalAlpha = 0.28 + 0.08 * Math.sin(t * 3);
    poly('#ffe08a', -w, -34, w, -34, w * 0.35, -34 - h, -w * 0.35, -34 - h);
    g.globalAlpha = 0.6;
    poly('#fffbe0', -w * 0.3, -34, w * 0.3, -34, w * 0.1, -34 - h, -w * 0.1, -34 - h);
    g.restore();
  }
  // A new god is hard to hurt: the ring runs out while his armour fades.
  function armour(a, t) {
    const k = C.sunStrong(s, a);
    if (k <= 0) return;
    g.save();
    g.scale(1, 0.8);
    ring(0, -4, 40, '#4a220688', 6);
    ring(0, -4, 40, k >= 1 ? '#fff2b0' : '#ffb03a', 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.restore();
  }
  function paint(list, visible, t) {
    for (const q of s.sun.places)
      if (q.z === p.z && visible((q.x - q.z) * S, (q.y - q.z) * S, 130))
        list.push({
          o: { x: q.x, y: q.y - W.r * 0.8, z: q.z },
          effect: true,
          f() {
            g.translate(0, W.r * 0.8 * S);
            place(q, t);
          },
        });
    for (const q of s.sun.drops)
      if (q.z === p.z && visible((q.x - q.z) * S, (q.y - q.z) * S, 80))
        list.push({
          o: q,
          effect: true,
          f() {
            (q.spark ? spark : dropped)(q, t);
          },
        });
    for (const a of s.players) {
      if (
        a.hp <= 0 ||
        a.z !== p.z ||
        (a !== p && a.veil > t) ||
        !visible((a.x - a.z) * S, (a.y - a.z) * S, 160)
      )
        continue;
      if (!a.ascended) continue;
      list.push({
        o: { x: a.x, y: a.y - 0.02, z: a.z },
        effect: true,
        f() {
          pillar(t, true);
          armour(a, t);
        },
      });
    }
  }
  function chart(ctx) {
    const sun = (q, r, c, text) => {
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.fillStyle = c;
      ctx.strokeStyle = '#1b1208';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8,
          d = k % 2 ? r : r * 1.7;
        ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 1.5px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1b1208';
      ctx.fillText(text, 0, 0.1);
      ctx.restore();
    };
    for (const q of s.sun.places) {
      ctx.globalAlpha = s.time < q.open ? 0.55 : 1;
      sun(
        q,
        q.bright ? 1.9 : 1.45,
        q.in > 3 ? '#ff8d72' : GOLD,
        { bridge: 'B', roof: 'R', tunnel: 'T' }[q.kind],
      );
      ctx.globalAlpha = 1;
    }
    for (const q of s.sun.drops) if (!q.spark && q.n >= 3) sun(q, 1, '#8ff5d6', String(q.n));
  }
  // ---------------------------------------------------------------- death: what you lost, and straight back into the same city
  let wait = null,
    backs = [],
    readyAt = 0;
  function again(c) {
    if (performance.now() < readyAt || p.hp > 0 || coming) return;
    choice = c;
    if (!LAN) {
      C.sunBack(s, me, c, kit(c), school(c), tree(c), charm(c), homeCharm(c));
      return;
    }
    const h = hero(c, p.name);
    coming = true;
    for (const b of backs) b.disabled = true;
    NET.fetch('/again', { method: 'POST', body: JSON.stringify({ token: window.token, ...h }) })
      .then(
        async r => {
          if (r.ok) {
            let a = {};
            try {
              a = await r.json();
            } catch {}
            entered(h, a);
          } else if (r.status === 404 || r.status === 410) {
            finish(false);
          }
        },
        () => PARTY.tell('No answer from the city. Try again.'),
      )
      .finally(() => {
        coming = false;
      });
  }
  // ---------------------------------------------------------------- the banner of whoever beat you (v53)
  // Seven mantles, one per title, painted by ChatGPT: mantles.webp. x, y = middle of the number, h, w = the room it has, in a cell of 256.
  const BADGE = [
    [30, 'Daystar', 6, 129, 154, 61, 88],
    [25, 'Everburning', 5, 128, 149, 66, 108],
    [20, 'Sunborn', 4, 128, 143, 66, 108],
    [15, 'Blazing', 3, 134, 141, 67, 103],
    [10, 'Torchbearer', 2, 115, 141, 71, 111],
    [5, 'Kindled', 1, 128, 134, 82, 85],
    [1, 'First Spark', 0, 129, 134, 83, 85],
  ];
  // His own digits (Sunfall-Mantle.woff) as shapes, so no font has to load: width, box, path.
  const DIGIT = [
    [
      605,
      44,
      0,
      564,
      700,
      'M304 700Q564 628 564 350Q564 72 304 0Q44 72 44 350Q44 628 304 700ZM304 597Q194 543 194 350Q194 157 304 103Q414 157 414 350Q414 543 304 597Z',
    ],
    [464, 51, 10, 423, 700, 'M54 530 312 700V115L423 56V10H51V56L163 115V509L54 476Z'],
    [
      563,
      44,
      10,
      522,
      700,
      'M54 522Q102 669 290 700Q522 683 522 497Q522 386 386 278L173 125H427L520 208L499 10H44V101L278 335Q373 424 373 495Q373 579 276 597Q190 597 141 459Z',
    ],
    [
      574,
      40,
      0,
      533,
      690,
      'M59 641 130 690H504V618L313 419Q533 395 533 225Q533 51 279 0Q100 27 40 129L135 217Q184 119 278 107Q386 131 386 225Q386 338 191 338L165 392L339 571H156L59 506Z',
    ],
    [
      619,
      45,
      10,
      578,
      700,
      'M369 700H489V282L578 244V185H489V110L549 51V10H282V51L344 110V185H45V264ZM344 522 165 282H344Z',
    ],
    [
      558,
      35,
      0,
      517,
      700,
      'M129 690H435L503 700L465 561H209L187 433Q517 487 517 227Q517 41 263 0Q97 23 35 133L127 220Q187 120 268 107Q367 135 367 227Q367 366 138 315L81 354Z',
    ],
    [
      590,
      51,
      0,
      549,
      700,
      'M479 700 492 629Q274 573 214 391Q273 435 349 441Q549 427 549 234Q549 64 304 0Q51 43 51 313Q51 601 479 700ZM303 341Q191 331 191 235Q191 137 304 95Q404 135 404 233Q404 324 303 341Z',
    ],
    [569, 49, 0, 528, 700, 'M69 700 137 690H528V605L332 135L343 62L160 0L146 58L403 561H160L49 468Z'],
    [
      588,
      47,
      0,
      547,
      700,
      'M297 700Q523 669 523 518Q523 432 413 367Q547 301 547 200Q547 53 297 0Q47 51 47 200Q47 303 181 358Q72 426 72 517Q72 662 297 700ZM297 608Q202 578 202 517Q202 459 310 412Q397 459 397 520Q397 580 297 608ZM281 311Q188 269 188 199Q188 126 297 94Q404 126 404 199Q404 255 281 311Z',
    ],
    [
      588,
      49,
      0,
      547,
      700,
      'M119 0 106 71Q324 127 384 309Q325 265 249 259Q49 273 49 466Q49 636 294 700Q547 657 547 387Q547 99 119 0ZM295 359Q407 369 407 465Q407 563 294 605Q194 565 194 467Q194 376 295 359Z',
    ],
  ];
  const badgeOf = l => BADGE.find(q => l >= q[0]) || BADGE.at(-1);
  function badge(l) {
    const [, name, i, x, y, h, w] = badgeOf(l),
      box = el('span', 'lvPin');
    let at = 0,
      x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9,
      ink = '';
    for (const d of String(l)) {
      const [adv, a, b, c, e, path] = DIGIT[d];
      ink += '<path transform="translate(' + at + ' 0)" d="' + path + '"/>';
      x0 = Math.min(x0, at + a);
      x1 = Math.max(x1, at + c);
      y0 = Math.min(y0, b);
      y1 = Math.max(y1, e);
      at += adv;
    }
    const k = Math.min(h / (y1 - y0), w / (x1 - x0));
    box.innerHTML =
      '<svg viewBox="0 0 256 256" aria-hidden="true"><image href="mantles.webp" x="' +
      -i * 256 +
      '" y="0" width="1792" height="256"/><g fill="#fff0ce" transform="translate(' +
      (x - (k * (x0 + x1)) / 2).toFixed(2) +
      ' ' +
      (y + (k * (y0 + y1)) / 2).toFixed(2) +
      ') scale(' +
      k.toFixed(4) +
      ' ' +
      (-k).toFixed(4) +
      ')">' +
      ink +
      '</g></svg>';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', 'Level ' + l + ', ' + name);
    return box;
  }
  // A bot wears the level that fits how well he plays: 3 to 6, 9 to 12, 17 to 20 or 26 to 29.
  const levelOf = a =>
    a.bot ? [3, 9, 17, 26][(a.id * 3 + 1) % 4] + (a.id % 4) : a.id === me ? level(a.c) : a.heroLevel || 1;
  function banner(a) {
    const l = levelOf(a),
      box = el('div', 'foe'),
      art = el('canvas'),
      kit = C.buildOf(a.c, a.runes, a.school);
    art.width = art.height = 256;
    try {
      outfitPortrait(art, a);
    } catch {}
    const n = a.tally?.gods || 0;
    return put(
      box,
      art,
      put(
        el('div'),
        el('small', '', 'Beaten by'),
        el('b', '', a.name),
        el('span', '', badgeOf(l)[1] + ' · ' + (kit ? kit.name : 'His own mix')),
        el(
          'span',
          'dim',
          (a.tally?.kills || 0) +
            (a.tally?.kills === 1 ? ' kill' : ' kills') +
            (n ? ' · ' + n + '× god' : '') +
            ' this visit',
        ),
        a.charm && C.charmBook[a.charm]?.rare ? el('span', '', '★ ' + C.charmBook[a.charm].name) : '',
      ),
      badge(l),
    );
  }
  // v55: one line on the death card for new players, nothing in the fight. By itself until the first hero is level 10 or two hours are played; the switch in Settings goes before that.
  const TIPS = 'sunfall.tips';
  function tipsOn() {
    let v = null;
    try {
      v = localStorage.getItem(TIPS);
    } catch {}
    if (v === 'on' || v === 'off') return v === 'on';
    return Math.max(...[0, 1, 2].map(c => rank(heroXP(c)).level)) < 10 && allDeeds(loadDeeds()).time < 7200;
  }
  function tipsSet(on) {
    try {
      localStorage.setItem(TIPS, on ? 'on' : 'off');
    } catch {}
  }
  function arrowTip(foe) {
    const [n, hit] = (foe?.c === 2 && p.arrows?.[foe.id]) || [0, 0];
    return n >= 5 && hit / n >= 0.6
      ? hit + ' of ' + foe.name + "'s " + n + ' arrows hit you. Turn quickly and he misses.'
      : '';
  }
  // v62: what somebody next to you would say. One line, the most useful one first.
  function healTip() {
    return BUILDS.unhealed() >= 1
      ? 'Your heal was ready when you fell. Low on health, its button lights up: press it.'
      : '';
  }
  function crowdTip() {
    if (p.ruled > 0) return '';
    const n = new Set((p.recent || []).filter(h => s.time - h.time <= 5).map(h => h.name)).size;
    return n >= 3 ? n + ' fighters hit you in your last 5 seconds. Leave when a second one joins.' : '';
  }
  function fallen() {
    life('died');
    const art = el('article'),
      n = p.lost || 0,
      by = p.slain?.by || p.killer;
    readyAt = performance.now() + Math.max(1.5, (p.dead || 0) - s.time) * 1000;
    // What beat you, so you can try it yourself.
    const foe = by && s.players.find(a => a.id === p.killerId && a.name === by);
    const god = p.ruled > 0;
    put(
      art,
      el(
        'h2',
        '',
        god
          ? 'You ruled for ' + clock(p.ruled)
          : n >= 20
            ? 'So close'
            : n
              ? 'Your light is gone'
              : 'You have fallen',
      ),
    );
    if (god)
      put(
        art,
        el(
          'p',
          'gain',
          'Most light: ' + (p.peak || 0) + ' · 1 ray and ' + PAY + ' light in the bank, yours for good.',
        ),
      );
    const d = p.deeds || {};
    bank();
    put(
      art,
      tiles([
        [n, 'light lost'],
        [d.kills || 0, d.kills === 1 ? 'kill' : 'kills'],
        [clock(s.time - p.born), 'alive'],
        d.gods && [d.gods + '×', 'god'],
        d.gods && [clock(d.godTime || 0), 'as god'],
        d.gods && [d.godKills || 0, 'kills as god'],
      ]),
      how(d) || '',
    );
    put(art, xpLine(p.c, Math.round(lifeXP)));
    const news = [
      ['kills', 'kills'],
      ['gods', 'times god'],
      ['godKills', 'kills as god'],
    ]
      .filter(([k]) => beaten[k])
      .map(([k, x]) => beaten[k] + ' ' + x);
    if (beaten.godTime) news.push(clock(beaten.godTime) + ' as god');
    beaten = {};
    if (news.length) put(art, el('p', 'gain', 'Your best life yet: ' + news.join(' · ')));
    if (foe) {
      art.children[0].after(banner(foe));
    }
    const tip = tipsOn() && (healTip() || crowdTip() || (foe && arrowTip(foe)));
    if (tip) art.children[foe ? 1 : 0].after(el('p', 'gain tip', tip));
    if (n)
      put(
        art,
        el(
          'p',
          '',
          (by && !foe ? by + ' killed you. ' : '') +
            p.left +
            ' light ' +
            (p.left === 1 ? 'lies' : 'lie') +
            ' on the ground, the rest goes back to the city.',
        ),
      );
    else
      put(
        art,
        el('p', '', (by && !foe ? by + ' killed you. ' : '') + 'You carried no light, so you lost nothing.'),
      );
    if (innerHeight > 520) put(art, el('p', '', 'Best of this visit: ' + (p.tally?.best || 0) + ' light'));
    if (god) {
      if (innerHeight > 520) {
        for (const by of ['secs', 'light']) {
          const l = boardList(3, by);
          if (l) put(art, l);
        }
      } else {
        const b = load().board,
          q = b[0],
          m = b.findIndex(q => q.me);
        if (q)
          put(
            art,
            el(
              'p',
              '',
              'Longest reign: ' +
                (q.me ? 'you' : q.name) +
                ' ' +
                clock(q.secs) +
                (m > 0 ? ' · yours: ' + clock(b[m].secs) + ', place ' + (m + 1) : ''),
            ),
          );
      }
    }
    const box = el('div', 'pick');
    backs = C.classes.map((q, c) => {
      const b = btn('', () => again(c));
      put(
        b,
        q.name,
        el(
          'small',
          '',
          (c === p.c ? 'Again' : '') +
            (c === p.c && BUILDS.named(c) ? ' · ' : '') +
            (BUILDS.named(c)?.name ||
              (c === p.c ? '' : (kit(c) || []).map(id => C.runeBook[id]?.name).join(' · '))),
        ),
      );
      b.setAttribute('aria-pressed', c === p.c);
      b.style.setProperty('--accent', q.color);
      box.append(b);
      return b;
    });
    const hero = p.c,
      label = () => {
        const n = points(hero);
        treeBtn.textContent = n ? '★ Hero tree · ' + n : 'Hero tree';
        treeBtn.classList.toggle('call', n > 0);
      },
      treeBtn = btn('', () =>
        card.replaceChildren(
          put(
            el('article', 'wide'),
            xpLine(hero),
            treeView(hero, label),
            put(
              el('div', 'row'),
              btn('Back', () => card.replaceChildren(art)),
            ),
          ),
        ),
      );
    label();
    const relicBtn = btn('', () => {
        let c = hero;
        const back = () => {
            relicTell();
            card.replaceChildren(art);
          },
          view = () => {
            const tabs = el('div', 'row');
            C.classes.forEach((q, i) => {
              const b = btn(q.name, () => {
                c = i;
                view();
              });
              b.setAttribute('aria-pressed', i === c);
              if (i === c) b.style.cssText = 'border-color:#ffcf5c;color:#ffe08f';
              tabs.append(b);
            });
            tabs.append(btn('Back', back));
            const title = el('h2', '', 'Next relic');
            title.style.textAlign = 'left';
            card.replaceChildren(put(el('article', 'wide'), title, tabs, RELICS.mount(c, view)));
          };
        view();
      }),
      relicTell = () => {
        const n = RELICS.stock();
        relicBtn.textContent = 'Relic: ' + RELICS.name(RELICS.now(hero)) + (n ? ' ★' : '');
        relicBtn.classList.toggle('call', n > 0);
      };
    relicTell();
    wait = el('p', '');
    wait.style.margin = '10px 0';
    put(
      art,
      box,
      wait,
      put(
        el('div', 'row'),
        treeBtn,
        relicBtn,
        btn('The city', () => {
          const t = art.querySelector('table');
          if (t) t.remove();
          else {
            const c = cityTable();
            art.append(c);
            c.scrollIntoView({ block: 'nearest' });
          }
        }),
        btn('Menu', () => finish(false)),
      ),
    );
    card.replaceChildren(art);
    card.hidden = false;
  }
  function frame(t) {
    $('pathPreview').hidden = mode === 6 && !playing;
    note.hidden = mine.hidden = story.hidden = true;
    if (!live()) return;
    watch();
    const now = s.players.find(a => a.id === me);
    document.body.dataset.sunup = p.hp > 0 && p.choices > 0 ? 'yes' : '';
    if (now && now.life !== lifeNow) {
      const other = heroNow !== now.c;
      lifeNow = now.life;
      heroNow = now.c;
      p = now;
      choice = p.c;
      clear();
      if (other) {
        collapsed = false;
        arrangePins();
      }
      card.hidden = true;
      dead = false;
      if (typeof BUILDS !== 'undefined') BUILDS.start();
      lastHP = p.hp;
      previous = {};
    }
    document.body.dataset.sun = 'yes';
    paintMarks();
    if (t - slow < 90) return;
    slow = t;
    bar.hidden = call.hidden = false;
    events();
    paintBar();
    if (p.hp <= 0) {
      if (!dead) {
        dead = true;
        clear();
        fallen();
        record(true);
      }
      if (wait) {
        const n = Math.ceil((readyAt - performance.now()) / 1000),
          text = n > 0 ? 'Back in ' + n : 'Tap a hero: straight back into this city';
        if (wait.textContent !== text) wait.textContent = text;
        for (const b of backs) b.disabled = n > 0 || coming;
      }
    }
  }
  bar.onclick = showCity;
  addEventListener('pagehide', () => {
    if (live())
      try {
        bank();
      } catch {}
  });
  return {
    hero,
    entered,
    device,
    edge,
    kit: {
      badge,
      tipsOn,
      tipsSet,
      rank,
      heroXP,
      titleOf,
      points,
      loadTree,
      storeTree,
      spent,
      TOP,
      load,
      loadDeeds,
      allDeeds,
      manner,
      HOW,
      how,
      shine,
      force,
      stageOf,
      AURA,
      HUES,
      clock,
      COST: cost,
      fresh() {
        levels = [];
      },
    },
    auraOf,
    auraOn,
    worn,
    mergeTree,
    level,
    rank,
    worth,
    tree,
    points,
    mergeDeeds,
    loadDeeds,
    allDeeds,
    manner,
    count,
    create,
    start,
    done,
    frame,
    paint,
    chart,
    merge,
    load,
  };
})();
