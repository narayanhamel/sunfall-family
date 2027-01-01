'use strict';
// TREE v44: the screen of the talent trees, used on the hero page and on the card after a death.
// The rules live in world.js (heroTree, growTree); this file only shows them. Icons are drawn here by code: 60 small line drawings.
window.TALENTS = (() => {
  if (typeof LIGHT === 'undefined') return;
  const K = LIGHT.kit,
    T = C.heroTree,
    NS = 'http://www.w3.org/2000/svg',
    ROWS = C.rowGate.length;
  const el = (t, c, x) => {
      const n = document.createElement(t);
      if (c) n.className = c;
      if (x != null) n.textContent = x;
      return n;
    },
    put = (n, ...l) => {
      for (const q of l) if (q != null && q !== '') n.append(q);
      return n;
    },
    btn = (x, f, c) => {
      const b = el('button', c, x);
      b.type = 'button';
      b.onclick = f;
      return b;
    };
  const RUN = 'M13 4a1.6 1.6 0 1 0 .1 0M8 9l4-2 3 3 3 1M12 7l-2 6 4 3v5M10 13l-2 4-4 1',
    WALL = 'M3 7h18v12H3zM3 13h18M9 7v6M15 7v6M6 13v6M12 13v6M18 13v6',
    HEART = 'M12 20C4 14 3 10 5 7c2-3 6-2 7 1 1-3 5-4 7-1 2 3 1 7-7 13z',
    SUN = 'M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
    SHIELD = 'M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z',
    STAIR = 'M3 20h5v-4h4v-4h4V8h5',
    CHAIN = 'M10 14a4 4 0 0 1 0-6l2-2a4 4 0 0 1 6 6l-1 1M14 10a4 4 0 0 1 0 6l-2 2a4 4 0 0 1-6-6l1-1',
    DROP = 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
    FLAKE = 'M12 3v18M4 7l16 10M20 7L4 17',
    BOLT = 'M13 2L5 14h6l-1 8 8-12h-6z',
    WIND = 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7',
    BOOT = 'M8 3v10l-3 3v3h15v-2c0-2-3-2-5-3l-1-2V3z',
    SKULL = 'M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14zM9 11v1M15 11v1M10 20v-2M14 20v-2',
    HAMMER = 'M4 8l5-5 6 6-5 5zM12 11l9 9',
    CROWN = 'M3 18h18M4 15L3 7l5 4 4-7 4 7 5-4-1 8z',
    LAMP = 'M9 7h6l2 9H7zM10 7a2 2 0 0 1 4 0M8 20h8M12 10v3',
    FLAME = 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 3-5 0 2 1 3 2 3 1-3 0-6 1-9z',
    CLOCK = 'M12 4a8 8 0 1 0 .1 0M12 8v4l3 2',
    X = 'M5 5l14 14M19 5L5 19',
    HAND =
      'M7 12V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v8c0 5-2 8-5 8s-5-3-8-8c1-1 3-1 4 0z';
  const ICON = {
    fleet: WIND,
    roam: 'M9 3L6 21M15 3l3 18M12 4v3M12 10v4M12 17v3',
    glint: RUN + 'M19 17l1 2 2 1-2 1-1 2',
    footing: BOOT,
    stride: 'M3 18l6-6 4 3 7-9M15 6h5v5',
    sill: STAIR,
    chaser: 'M3 12h9M8 8l4 4-4 4M18 9a3 3 0 1 0 .1 0M18 5v1M18 18v1',
    slip: 'M3 6c6 0 6 6 12 6M3 12c5 0 5 6 9 6M13 8l6 4-6 5',
    unbound: CHAIN + 'M3 3l4 4M21 21l-4-4',
    eaves: 'M2 13l10-8 10 8M5 11v9h14v-9',
    startle: 'M5 21V4M5 4h12l-3 4 3 4H5',
    pounce: 'M3 13c0-5 5-7 9-5 4-1 6 2 6 5zM18 13c3 0 3 3 0 4M7 13v3M13 13v3M15 10v.5M8 7a2 2 0 1 0-3-2',
    spoils: 'M8 8a3 3 0 1 0 .1 0M16 8a3 3 0 1 0 .1 0M3 20c0-6 9-6 9 0M12 20c0-6 9-6 9 0',
    latch: 'M6 3h12v18H6zM14 12h.5M3 12h3',
    hare: 'M9 13C5 9 6 3 7 3s3 4 3 8M14 11c0-5 2-8 3-8s1 6-3 10M12 12a5 4 0 1 0 .1 0',
    cover: 'M12 3c-2 6-6 9-7 16M12 3c5 3 7 8 4 12-3 3-7 2-9 1M9 12l6-2',
    twice: 'M4 6l6 6-6 6M12 6l6 6-6 6',
    night: 'M15 3a9 9 0 1 0 6 13A8 8 0 0 1 15 3zM5 20h6v-4h4',
    longroad: 'M3 20c0-6 18-4 18-9S7 9 8 4M8 4l-3 3M8 4l4 2',
    stream: 'M3 12l9-8 9 8M6 10v10h12V10M10 20v-6h4v6',
    mason: WALL,
    breath: WIND + 'M19 20h1',
    warm: HEART + 'M12 10v5M9.500 12.500h5',
    anchor: 'M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4v15M5 13c0 5 3 8 7 8s7-3 7-8M8 10h8',
    mortar: WALL + 'M12 1v4M9 3h6',
    grit: HEART + 'M8 9l3 3-2 2 4 4',
    dawn: 'M3 17h18M6 17a6 6 0 0 1 12 0M12 5v3M4 9l2 2M20 9l-2 2M7 21h10',
    thaw: FLAKE + 'M12 9a3 3 0 1 0 .1 0',
    quick: 'M3 8h8v10H3zM13 8h8v10h-8zM5 4h14M16 1l3 3-3 3',
    early: 'M3 18V8M3 14h18v4M7 11a2 2 0 1 0 .1 0M11 14v-4h6a4 4 0 0 1 4 4',
    gasp: CLOCK + 'M12 1v3',
    clear: 'M12 5a7 7 0 1 0 .1 0M9 12l2 3 5-6',
    trophy: 'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v5M8 21h8',
    brace: SHIELD + 'M8 12h8',
    shade: LAMP + 'M3 3l18 18',
    wary: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 1 0 .1 0',
    warden: 'M4 21V8h3V5h3v3h4V5h3v3h3v13zM10 21v-5h4v5',
    third: WIND + 'M4 21h4M10 21h4M16 21h4',
    ember: FLAME + 'M4 21h16',
    stone: SHIELD + 'M8 8l3 4-2 4M15 8l-2 4 3 4',
    brand: 'M12 3l9 9-9 9-9-9zM12 9l3 3-3 3-3-3z',
    well: DROP,
    grasp: HAND,
    sledge: 'M12 5a7 7 0 1 0 .1 0M15 9c-4-2-6 0-5 2s5 1 5 3-3 3-6 1',
    sip: DROP + 'M9 14l2 2 4-4',
    rhythm: 'M3 12h3l2-6 3 12 3-9 2 3h5',
    glean: 'M12 21V9M12 13c-5 0-6-3-6-6 4 0 6 2 6 6zM12 13c5 0 6-3 6-6-4 0-6 2-6 6zM8 21h8',
    bane: SKULL,
    bitter: HEART,
    sweet: 'M3 9c4-4 6 4 10 0s6 0 8-1M3 16c4-4 6 4 10 0s6 0 8-1',
    follow: 'M12 5a7 7 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0M12 1v2M12 21v2',
    opening: BOLT,
    cut: 'M20 14A8 8 0 1 1 11 4a7 7 0 0 0 9 10zM16 3v4M14 5h4',
    focus: FLAME,
    spare: 'M9 7a4 4 0 1 0 .1 0M17 11a4 4 0 1 0 .1 0M18 3v5M15.500 5.500h5',
    grudge: SKULL + 'M2 3l4 4M22 3l-4 4',
    chainbrand: 'M12 3l9 9-9 9-9-9zM12 8v4l3 2',
    unbroken: DROP + 'M3 21h18',
    lode: 'M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3zM5 7h4M15 7h4',
    sprung: CROWN + 'M6 22h12',
  };
  const HUE = { Mobility: '#7fe6cf', Defense: '#9cc0ff', Craft: '#ffbb77' },
    SAY = {
      Mobility: 'Move, arrive first, get away',
      Defense: 'Walls, breath, keep what you carry',
      Craft: 'Combos, runes and light',
    };
  const icon = k => {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ICON[k]);
    s.append(p);
    return s;
  };
  const textOf = (k, c) => (Array.isArray(T[k].text) ? T[k].text[c] : T[k].text),
    inTree = (m, n) => Object.keys(m).reduce((a, k) => a + (T[k].tree === n ? m[k] : 0), 0),
    above = (m, k) =>
      Object.keys(m).reduce((a, q) => a + (T[q].tree === T[k].tree && T[q].row < T[k].row ? m[q] : 0), 0);
  const names = l => l.map(k => T[k].name).join(' or ');
  // Why a talent cannot be learned now, in words. Empty: it can.
  function why(m, k) {
    const d = T[k],
      n = C.rowGate[d.row] - above(m, k);
    const need = d.from && !d.from.some(q => m[q]) ? 'needs ' + names(d.from) : '';
    if (n > 0)
      return (
        'Closed: ' +
        n +
        (n === 1 ? ' more point' : ' more points') +
        ' in the rows above (the number on the left)' +
        (need ? ', and it ' + need : '')
      );
    return need ? 'Closed: it ' + need : '';
  }
  const less = (m, k) => {
    const o = { ...m };
    if (--o[k] <= 0) delete o[k];
    return K.spent(C.growTree(o)) === K.spent(o) ? o : null;
  };
  const css = el('style');
  css.textContent = `
.talents{--gold:#ffe08f;display:flex;flex-direction:column;gap:8px;min-height:0;flex:1;text-align:left;color:#eef2ee;font:500 13px/1.35 system-ui}
.talents .tabs3{display:flex;gap:6px;align-items:center}:is(#home,#warCard) .talents button{margin:0;min-height:44px;box-shadow:none;text-transform:none;letter-spacing:0;transform:none}
:is(#home,#warCard) .talents .tabs3 button{flex:1;padding:0 8px;border:1px solid #bb955f55;border-radius:8px;background:#0d1a25e8;font:600 14px/1.1 system-ui;color:#d5dfe3}:is(#home,#warCard) .talents .tabs3 button[aria-pressed=true]{border-color:var(--hue);color:var(--hue);background:#152c39}.talents .tabs3 u{text-decoration:none;margin-left:6px;padding:1px 7px;border-radius:9px;background:#ffffff18;font-variant-numeric:tabular-nums}
.talents .body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,270px);gap:12px}
.talents .grid{position:relative;max-height:460px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(54px,1fr);padding-left:24px;min-height:270px}
.talents .grid>svg{position:absolute;left:24px;top:0;width:calc(100% - 24px);height:100%;pointer-events:none}.talents line{stroke:#46606c;stroke-width:1.5;vector-effect:non-scaling-stroke}.talents line.on{stroke:var(--hue);stroke-width:2.500}
.talents .gate{position:absolute;left:0;width:20px;text-align:center;font:700 12px/1 system-ui;color:#90a4ab;transform:translateY(-50%)}.talents .gate.open{color:var(--hue)}
:is(#home,#warCard) .talents .t{position:relative;display:grid;grid-template-columns:32px minmax(0,1fr);align-items:center;gap:6px;margin:5px 4px;padding:2px 5px;border:1px solid #58717c;border-radius:8px;background:#0c1922;text-align:left;font:600 12px/1.12 system-ui;color:#dfe8ea;width:auto}
.talents .t svg{width:30px;height:30px;padding:4px;box-sizing:border-box;border-radius:50%;background:#1a303c;fill:none;stroke:#b9ccd2;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}:is(#home,#warCard) .talents .t.big{border-radius:18px}:is(#home,#warCard) .talents .t.top{border-radius:22px;border-width:2px;padding-left:9px}
:is(#home,#warCard) .talents .t.can{border-color:#ffe08f;background:#1c2a2c}:is(#home,#warCard) .talents .t.has{border-color:var(--hue);background:#143241;color:#fff}.talents .t.has svg{background:var(--hue);stroke:#0a1820}:is(#home,#warCard) .talents .t.shut{color:#a3b3b9;border-color:#33464f}.talents .t.shut svg{stroke:#8297a0;background:#14232c}:is(#home,#warCard) .talents .t[aria-pressed=true]{outline:2px solid #fff;outline-offset:1px}
.talents .pips{display:flex;gap:3px;margin-top:3px}.talents .pips i{width:7px;height:7px;border-radius:50%;background:#ffffff26}.talents .pips i.on{background:var(--hue)}
.talents .info{display:flex;flex-direction:column;gap:6px;min-height:0;overflow:auto;padding:10px 12px;border:1px solid #bb955f55;border-radius:8px;background:#0d1a25e8}:is(#home,#warCard) .talents .info h3{margin:0;font:400 19px/1.15 Georgia,serif;color:var(--hue);text-align:left}:is(#home,#warCard) .talents .info p{margin:0;font:500 14px/1.38 system-ui;color:#eef2ee;text-align:left}.talents .info small{all:unset;font:500 12.5px/1.35 system-ui;color:#b5c3c8}.talents .info .shutWhy{color:#ffc58f}.talents .tabs3 .free{flex:none;padding-left:6px;color:#ffe08f;font-weight:700}.talents .info .row2{flex-wrap:wrap;display:flex;gap:8px;margin-top:auto}
:is(#home,#warCard) .talents .learn{flex:1 1 84px;border:1px solid #ffe9b0;border-radius:8px;background:linear-gradient(#ffe3a0,#d89f49);color:#231503;font:700 15px system-ui}:is(#home,#warCard) .talents .learn:disabled{background:#1a2932;color:#a8b8be;border-color:#40555f;opacity:1;font-weight:600;font-size:13px}:is(#home,#warCard) .talents .back{padding:0 12px;border:1px solid #58717c;border-radius:8px;background:#0c1922;color:#dfe8ea;font:600 13px system-ui}
#home header.treeHead{flex-wrap:wrap}.talents.slot{flex:1 1 380px;display:block}.talents .tabs3{height:100%}#warCard article.wide{width:min(880px,96vw);max-width:none}#warCard .talents .grid{min-height:0}@media(max-height:430px){#warCard article.wide{padding:8px 12px;margin:0}#warCard article.wide .xp{margin:0 auto 4px}#warCard .talents{gap:4px}#warCard .talents .grid{grid-auto-rows:46px;align-self:start}#warCard .talents .t{min-height:0;margin:3px}#warCard article.wide>.row{position:absolute;right:16px;top:6px;margin:0}#warCard article.wide{position:relative}#warCard article.wide>.row button{min-height:34px;padding:0 16px}#warCard article.wide .xp{padding-right:0;width:min(430px,60%)}}
@media(max-width:1099px) and (orientation:landscape){.talents .body{grid-template-columns:minmax(0,1fr) 220px;gap:10px}:is(#home,#warCard) .talents .t{grid-template-columns:26px minmax(0,1fr);gap:5px;font-size:11.5px;margin:5px 3px;padding:2px 3px 2px 5px}.talents .t svg{width:26px;height:26px}}@media(max-width:800px) and (orientation:landscape){.talents .body{grid-template-columns:minmax(0,1fr) 186px}:is(#home,#warCard) .talents .t{grid-template-columns:20px minmax(0,1fr);gap:4px;font-size:11px}.talents .t svg{width:20px;height:20px;padding:3px}}@media(orientation:portrait) and (max-width:760px){.talents.slot{order:3;flex-basis:100%}.talents .grid{max-height:none}.talents .body{grid-template-columns:1fr;grid-template-rows:auto auto}.talents .info{min-height:150px}:is(#home,#warCard) .talents .t{grid-template-columns:1fr;justify-items:center;text-align:center;gap:2px;padding:4px 2px;margin:4px 2px;font-size:11.5px}.talents .grid{grid-auto-rows:minmax(76px,auto);padding-left:18px}.talents .grid>svg{left:18px;width:calc(100% - 18px)}.talents .gate{width:14px}.talents .pips{justify-content:center;margin-top:2px}:is(#home,#warCard) .talents .tabs3 button{font-size:13px;padding:0 4px}}
@media(min-width:1100px) and (min-height:620px){.talents .grid{grid-auto-rows:minmax(74px,1fr);max-height:520px}:is(#home,#warCard) .talents .t{font-size:14px;grid-template-columns:42px minmax(0,1fr)}.talents .t svg{width:40px;height:40px}.talents .body{grid-template-columns:minmax(0,1fr) 300px}}
`;
  document.head.append(css);
  let tab = 'Mobility',
    pick = null,
    armed = null;
  // slot: where the four tabs go, for a page with its own header.
  function mount(c, changed, slot) {
    armed = null;
    const box = el('div', 'talents');
    slot?.classList.add('talents', 'slot');
    let sure = 0;
    const draw = () => {
      const at = document.activeElement,
        held =
          (box.contains(at) || slot?.contains(at)) &&
          (at.dataset.k
            ? '[data-k=' + at.dataset.k + ']'
            : at.classList.contains('learn')
              ? '.learn'
              : at.classList.contains('back')
                ? '.back'
                : '.tabs3 [aria-pressed=true]');
      const q = K.loadTree(),
        m = q.heroes[c],
        left = K.points(c);
      box.style.setProperty('--hue', HUE[tab]);
      const save = o => {
        const s = K.loadTree();
        s.heroes[c] = o;
        K.storeTree(s);
        draw();
        changed?.();
      };
      const learn = k => {
        const now = K.loadTree().heroes[c];
        if (K.points(c) < 1 || (now[k] || 0) >= T[k].most || why(now, k)) return;
        if (typeof chime === 'function') chime('chime');
        save({ ...now, [k]: (now[k] || 0) + 1 });
      };
      const tabs = el('div', 'tabs3');
      for (const n of C.treeNames) {
        const b = btn(n, () => {
          tab = n;
          pick = armed = null;
          draw();
        });
        b.style.setProperty('--hue', HUE[n]);
        b.setAttribute('aria-pressed', n === tab);
        b.append(el('u', '', inTree(m, n)));
        tabs.append(b);
      }
      const all = btn(sure ? 'Sure?' : 'Reset', () => {
        if (!sure) {
          sure = setTimeout(() => {
            sure = 0;
            draw();
          }, 3000);
          draw();
          return;
        }
        clearTimeout(sure);
        sure = 0;
        save({});
      });
      all.disabled = !K.spent(m);
      tabs.append(all);
      if (!slot)
        tabs.append(el('span', 'free', left ? left + (left === 1 ? ' point' : ' points') : '0 points'));
      const grid = el('div', 'grid'),
        svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 400 ' + ROWS * 100);
      svg.setAttribute('preserveAspectRatio', 'none');
      grid.append(svg);
      const keys = Object.keys(T).filter(k => T[k].tree === tab);
      if (!pick || T[pick].tree !== tab)
        pick = keys.find(k => left && (m[k] || 0) < T[k].most && !why(m, k)) || keys[0];
      for (const k of keys)
        for (const f of T[k].from || []) {
          const l = document.createElementNS(NS, 'line'),
            a = T[f],
            d = T[k];
          for (const [n, v] of [
            ['x1', a.lane * 100 + 50],
            ['y1', a.row * 100 + 50],
            ['x2', d.lane * 100 + 50],
            ['y2', d.row * 100 + 50],
          ])
            l.setAttribute(n, v);
          if (m[f] && m[k]) l.setAttribute('class', 'on');
          svg.append(l);
        }
      C.rowGate.forEach((n, r) => {
        if (!n) return;
        const got = above(
            m,
            keys.find(k => T[k].row === r),
          ),
          g = el('span', 'gate' + (got >= n ? ' open' : ''), got >= n ? '✓' : n - got);
        g.style.top = ((r + 0.5) / ROWS) * 100 + '%';
        g.title = got >= n ? 'Open' : n - got + ' more points above';
        grid.append(g);
      });
      for (const k of keys) {
        const d = T[k],
          have = m[k] || 0,
          shut = why(m, k),
          b = btn(
            '',
            () => {
              if (armed === k) learn(k);
              else {
                armed = pick = k;
                draw();
              }
            },
            't' + (have ? ' has' : shut ? ' shut' : left ? ' can' : '') + (d.row === ROWS - 1 ? ' top' : ''),
          );
        b.dataset.k = k;
        b.style.gridArea = d.row + 1 + '/' + (d.lane + 1);
        const pips = el('span', 'pips');
        for (let i = 0; i < d.most; i++) pips.append(el('i', i < have ? 'on' : ''));
        put(b, icon(k), put(el('span'), d.name, pips));
        b.setAttribute('aria-pressed', pick === k);
        b.setAttribute('aria-label', d.name + ', ' + have + ' of ' + d.most);
        grid.append(b);
      }
      const info = el('div', 'info');
      {
        const d = T[pick],
          have = m[pick] || 0,
          shut = why(m, pick);
        put(
          info,
          el('h3', '', d.name),
          el(
            'small',
            '',
            d.most > 1 ? have + ' of ' + d.most + ' · each point adds this' : have ? 'Learned' : 'One point',
          ),
          el('p', '', textOf(pick, c)),
        );
        if (shut && have < d.most) info.append(el('small', 'shutWhy', shut));
        const next = keys.filter(k => T[k].from?.includes(pick));
        if (next.length)
          info.append(el('small', 'way', 'Opens the way to ' + next.map(k => T[k].name).join(', ')));
        const b = btn(
          have >= d.most
            ? 'Complete'
            : shut
              ? 'Closed'
              : left < 1
                ? K.spent(m) >= C.treePoints
                  ? 'All points spent'
                  : 'No points left'
                : 'Learn',
          () => learn(pick),
          'learn',
        );
        b.disabled = have >= d.most || !!shut || left < 1;
        const row = put(el('div', 'row2'), b);
        if (have) {
          const o = less(m, pick),
            u = btn('Take back', () => save(o), 'back');
          u.disabled = !o;
          if (!o) info.append(el('small', '', 'Other upgrades need this one, so it stays'));
          row.prepend(u);
        }
        info.append(row);
      }
      slot?.style.setProperty('--hue', HUE[tab]);
      (slot || box).replaceChildren(tabs);
      box.replaceChildren(slot ? '' : tabs, put(el('div', 'body'), grid, info));
      if (held) {
        const n = box.querySelector(held) || slot?.querySelector(held);
        (n && !n.disabled ? n : box.querySelector('[data-k=' + pick + ']'))?.focus({ preventScroll: true });
      }
    };
    draw();
    return box;
  }
  return { mount, why, less, icon, HUE, SAY, ICON };
})();
