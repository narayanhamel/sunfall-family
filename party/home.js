'use strict';
// HOME v42: the home of Last Light. Your hero in the middle, everything you earn around him, one button to play.
// Screens: home, tree (drawn by tree.js), quests, shop, deeds and settings. Looks only: nothing on these pages makes a hero stronger, except the small hero tree.
window.HOME = (() => {
  if (typeof LIGHT === 'undefined') return;
  const K = LIGHT.kit,
    KEY = 'sunfall.shop.1',
    PAY = 25;
  // ---------------------------------------------------------------- what light buys and deeds earn
  const SKINS = [
    { id: '', name: 'Original' },
    { id: 'frost', cost: 75 },
    { id: 'forged', cost: 100 },
    { id: 'prince', cost: 150 },
    { id: 'torchbearer', level: 10 },
    { id: 'sunborn', level: 20 },
    { id: 'daystar', level: 30 },
    { id: 'godslayer' },
    { id: 'eternal' },
    { id: 'deathless' },
    { id: 'dawn' },
  ].map(q => ({ ...q, name: q.name || OUTFITS.list.find(o => o.id === q.id)?.name || q.id }));
  // Weapons: looks only, never power. One kit per hero.
  const ARMS = [
      { id: '', name: 'Original' },
      { id: 'harbour', name: 'Harbour', cost: 100 },
      { id: 'starvault', name: 'Starvault', cost: 200 },
      { id: 'oathbreaker', name: 'Oathbreaker', quest: 'slay:0', why: 'Slay a god' },
    ],
    kitOf = id =>
      Object.fromEntries(['staff', 'sword', 'shield', 'bow', 'quiver'].map(k => [k, id || 'original']));
  // v56: orbits, the pieces that circle a hero, and their colours. Colours come with the sets; three are only for light. Which of these ever cost money is decided before release.
  const ORBS = [
    { id: '', name: 'None' },
    { id: 'shard', name: 'Cut Glass', why: 'Become a god once' },
    { id: 'flame', name: 'Wickfire', cost: 100 },
    { id: 'comet', name: 'Comets', cost: 150 },
    { id: 'ruby', name: 'Split Rubies', quest: 'slay:1', why: 'Slay 10 gods' },
  ];
  const DYES = [
    { id: 'auto', name: 'Match outfit' },
    { id: 'native', name: 'As made' },
    { id: 'jade', name: 'Sea glass' },
    { id: 'ice', set: 'frost' },
    { id: 'sun', set: 'forged' },
    { id: 'teal', set: 'prince' },
    { id: 'lantern', set: 'torchbearer' },
    { id: 'leaf', set: 'sunborn' },
    { id: 'petal', set: 'daystar' },
    { id: 'iris', set: 'godslayer' },
    { id: 'pearl', set: 'eternal' },
    { id: 'ruby', set: 'deathless' },
    { id: 'rose', set: 'dawn' },
    { id: 'midnight', cost: 75 },
    { id: 'whitegold', cost: 75 },
    { id: 'prism', name: 'Prism', cost: 150 },
  ].map(q => ({
    ...q,
    name: q.name || ORBITS.dyes[q.id][0],
    why: q.set && 'Comes with the set ' + SKINS.find(o => o.id === q.set).name,
  }));
  const orbOpen = (o, q) =>
    !o.id ||
    !!q.own['orb:' + o.id] ||
    (o.id === 'shard' && K.load().heroes.some(h => h.rays.length)) ||
    (!!o.quest && !!q.done[o.quest]);
  const dyeOpen = (o, q) =>
    o.set ? [0, 1, 2].some(c => PATHS.open(o.set, c)) : !o.cost || !!q.own['dye:' + o.id];
  // Never chosen: Cut Glass, as soon as you have been a god.
  const orb = c => {
      const q = load(),
        o = ORBS.find(o => o.id === (q.orb[c] ?? 'shard'));
      return o && orbOpen(o, q) ? o.id : '';
    },
    dye = c => {
      const q = load(),
        o = DYES.find(o => o.id === q.dye[c]);
      return o && dyeOpen(o, q) ? o.id : 'auto';
    };
  const orbit = c => {
    const piece = orb(c);
    return piece ? { piece, dye: dye(c) } : null;
  };
  const armsOpen = (o, q) => !o.id || !!q.own['arms:' + o.id] || (!!o.quest && !!q.done[o.quest]);
  const arms = c => {
    const q = load(),
      o = ARMS.find(o => o.id === q.arms[c]);
    return o && armsOpen(o, q) ? o.id : '';
  };
  const SHORT = {
    torchbearer: 'Reach hero level 10',
    sunborn: 'Reach hero level 20',
    daystar: 'Reach hero level 30',
    godslayer: 'Slay 10 gods',
    eternal: 'Become a god with all three heroes',
    deathless: '100 kills in one life in War City',
    dawn: 'For the first players',
  };
  const HUE = [
    { id: '', name: 'Natural' },
    { id: 'rose', name: 'Rose', cost: 50 },
    { id: 'jade', name: 'Jade', cost: 50 },
    { id: 'azure', name: 'Azure', cost: 50 },
    { id: 'ember', name: 'Ember', cost: 50 },
    { id: 'pearl', name: 'Pearl', cost: 50 },
    { id: 'white', name: 'White Sun', quest: 'light40' },
    { id: 'prism', name: 'Prism', quest: 'crown3' },
  ];
  const QUESTS = [
    {
      id: 'slay',
      name: 'Godslayer',
      text: n => (n === 1 ? 'Slay a god' : 'Slay ' + n + ' gods'),
      steps: [1, 10, 25],
      have: () => D.all.godsSlain,
      gifts: [
        { title: 'Godslayer', arms: 'oathbreaker' },
        { skin: 'godslayer', orb: 'ruby' },
        { title: 'Bane of Gods', soon: 'an Ascension skin' },
      ],
    },
    {
      id: 'light100',
      name: 'Gatherer',
      text: () => 'Gather 100 light in one game',
      steps: [100],
      have: () => D.best.taken,
      gifts: [{ title: 'Lightbringer', soon: 'a shield, bow and staff' }],
    },
    {
      id: 'light40',
      name: 'Overflowing',
      text: () => 'Carry 40 light as a god',
      steps: [40],
      have: () => D.best.godLight,
      gifts: [{ hue: 'white', soon: 'golden wings' }],
    },
    {
      id: 'wrath10',
      name: 'Wrath',
      text: () => '10 kills during one time as a god',
      steps: [10],
      have: () => D.best.reignKills,
      gifts: [{ title: 'The Wrath', soon: 'a special weapon' }],
    },
    {
      id: 'crown3',
      name: 'Thrice Crowned',
      text: () => 'Become a god 3 times in one life',
      steps: [3],
      have: () => D.best.gods,
      gifts: [{ hue: 'prism', title: 'Thrice Crowned', soon: 'the rarest Ascension skin' }],
    },
  ];
  // ---------------------------------------------------------------- the store: what you own only grows, so two devices never lose a thing
  const names = q =>
    Object.fromEntries(
      Object.entries(q && typeof q === 'object' ? q : {})
        .filter(([k, v]) => v && /^[a-z0-9:]{1,24}$/i.test(k))
        .slice(0, 80)
        .map(([k]) => [k, 1]),
    );
  const tidy = q => ({
    v: 1,
    at: +q?.at || 0,
    own: names(q?.own),
    done: names(q?.done),
    hue: [0, 1, 2].map(i => (HUE.some(h => h.id === q?.hue?.[i]) ? q.hue[i] : '')),
    arms: [0, 1, 2].map(i => (ARMS.some(o => o.id === q?.arms?.[i]) ? q.arms[i] : '')),
    orb: [0, 1, 2].map(i => (ORBS.some(o => o.id === q?.orb?.[i]) ? q.orb[i] : null)),
    dye: [0, 1, 2].map(i => (DYES.some(o => o.id === q?.dye?.[i]) ? q.dye[i] : 'auto')),
    title: typeof q?.title === 'string' ? q.title.slice(0, 24) : '',
  });
  const merge = (a, b) => {
    a = tidy(a);
    b = tidy(b);
    const n = a.at >= b.at ? a : b;
    return { ...n, own: { ...a.own, ...b.own }, done: { ...a.done, ...b.done } };
  };
  const load = () => {
      try {
        return tidy(JSON.parse(localStorage.getItem(KEY) || 'null'));
      } catch {
        return tidy();
      }
    },
    store = q => {
      q.at = Date.now();
      try {
        localStorage.setItem(KEY, JSON.stringify(q));
      } catch {}
    };
  const price = k =>
    k.startsWith('orb:')
      ? ORBS.find(o => o.id === k.slice(4))?.cost || 0
      : k.startsWith('dye:')
        ? DYES.find(o => o.id === k.slice(4))?.cost || 0
        : k.startsWith('arms:')
          ? ARMS.find(o => o.id === k.slice(5))?.cost || 0
          : k.startsWith('aura:')
            ? HUE.find(h => h.id === k.slice(5))?.cost || 0
            : SKINS.find(o => o.id === k)?.cost || 0;
  const saved = q =>
    Math.max(
      0,
      K.load().heroes.reduce((n, h) => n + h.bank, 0) - Object.keys(q.own).reduce((n, k) => n + price(k), 0),
    );
  const owns = id => !!load().own[id] || (id === 'godslayer' && !!load().done['slay:1']);
  const hueOpen = (h, q) => !h.id || !!q.own['aura:' + h.id] || (!!h.quest && !!q.done[h.quest + ':0']);
  const hue = c => {
    const q = load(),
      h = HUE.find(h => h.id === q.hue[c]);
    return h && hueOpen(h, q) ? h.id : '';
  };
  let D = { all: {}, best: {} };
  const fresh = () => {
    K.fresh();
    const q = K.loadDeeds();
    D = { all: K.allDeeds(q), best: q.best };
  };
  // One card per quest: the step you are on, whether a reward waits.
  function state(q, shop) {
    let i = q.steps.findIndex((n, j) => !shop.done[q.id + ':' + j]);
    const all = i < 0;
    if (all) i = q.steps.length - 1;
    const need = q.steps[i],
      have = Math.floor(q.have() || 0);
    return { i, need, have, all, ready: !all && have >= need, part: Math.min(1, have / need) };
  }
  const waiting = () => {
    const shop = load();
    return QUESTS.filter(q => state(q, shop).ready).length;
  };
  // During a match: say it once when a quest is done.
  let known = null;
  function told(say) {
    fresh();
    const shop = load(),
      now = new Set(QUESTS.filter(q => state(q, shop).ready).map(q => q.id + state(q, shop).i));
    if (known)
      for (const q of QUESTS)
        if (now.has(q.id + state(q, shop).i) && !known.has(q.id + state(q, shop).i))
          say('Quest done: ' + q.name, 'Your reward waits in the menu');
    known = now;
  }

  // ---------------------------------------------------------------- look
  const css = document.createElement('style');
  css.textContent = `
#home{--line:#bb955f66;--gold:#ffe08f;--panel:#0d1a25e8;position:fixed;inset:0;z-index:30;display:grid;grid-template:1fr/72px 1fr;color:#eef2ee;font:14px/1.35 system-ui;background:radial-gradient(ellipse at 42% 38%,#17303d,#081019 72%);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
#home *{touch-action:manipulation}#home canvas{position:static;inset:auto;width:auto;height:auto}
#home button{min-height:44px;margin:0;padding:0 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:inherit;font:600 14px/1.25 system-ui;letter-spacing:0;text-transform:none;transition:border-color .18s,background .18s,transform .12s}
#home button:active{transform:scale(.97)}#home button:disabled{opacity:.55;cursor:default}#home button:focus-visible{outline:2px solid #8fe0ff;outline-offset:2px}
#home h2,#home h3,#home .serif{font-family:Georgia,serif;font-weight:400;margin:0}#home h2{font-size:24px;color:var(--gold);line-height:1.1}#home h3{font-size:18px;color:var(--gold);line-height:1.15}#home p{margin:0}#home .dim{color:#b5c3c8;font-size:12.5px}
#home .rail{display:flex;flex-direction:column;gap:6px;padding:8px 6px;background:#070e15cc;border-right:1px solid #bb955f33}
#home .rail button{position:relative;width:100%;min-width:44px;display:grid;place-items:center;align-content:center;gap:2px;flex:1 1 0;max-height:62px;padding:2px;border-color:#0000;background:none;font-size:12px;color:#c5cfd1}#home .rail button svg{width:24px;height:24px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round}
#home .rail button[aria-current=page]{color:var(--gold);background:#1d3240;border-color:var(--line)}#home .rail .sp{flex:.35}#home .badge{position:absolute;top:3px;right:8px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ffcf5c;color:#1b1205;font:700 12px/18px system-ui}
#home .page{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column;gap:10px;padding:8px 12px 10px;max-width:1180px;width:100%;max-height:720px;margin:auto;height:100%}
#home header{display:flex;align-items:center;gap:8px;min-height:44px}#home header h2{flex:1;white-space:nowrap}#home input{height:44px;width:128px;margin:0;padding:0 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);font:600 14px system-ui;touch-action:manipulation;user-select:text}
#home .bank{display:flex;align-items:center;gap:7px;height:44px;padding:0 14px;border:1px solid var(--line);border-radius:8px;background:#241c0ccc;color:var(--gold);font:700 18px Georgia,serif;white-space:nowrap}#home .bank small{all:unset;font:600 12px system-ui;color:#e4d3a4}#home .bank i{font-style:normal}
#home .main{flex:1;min-height:0;display:grid;grid-template-columns:94px minmax(200px,1fr) minmax(300px,344px);gap:12px}
#home .guide{max-width:760px}#home .guide h3{margin:12px 0 4px;color:#ffe08f;font:400 19px Georgia,serif}#home .guide ul{margin:0;padding-left:19px}#home .guide li{margin:4px 0;line-height:1.45}#home .guide .act{margin:16px 0}#home .heroes{display:grid;grid-template-rows:repeat(3,1fr);gap:8px;min-height:0}#home .heroes button{position:relative;padding:0;overflow:hidden;min-height:0;background-size:300% auto;background-position:var(--pos) 40%}#home .heroes button:before{content:'';position:absolute;inset:0;background:linear-gradient(#0716271a 30%,#050e19e8)}#home .heroes canvas{position:absolute;left:50%;top:0;height:82%;transform:translateX(-50%)}#home .heroes span{position:absolute;left:0;right:0;bottom:4px;font:600 12.5px system-ui;text-shadow:0 1px 3px #000}#home .heroes [aria-pressed=true]{border:2px solid var(--gold);box-shadow:0 0 14px #ffcf5c55}#home .heroes [aria-pressed=false]{filter:saturate(.75) brightness(.8)}
#home .stage{position:relative;min-height:0;overflow:hidden;border:1px solid var(--line);border-radius:8px;background-size:auto 165%;background-position:var(--pos) 38%}#home .stage:before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,#07122000,#060d17d9 82%)}#home .stage canvas{position:absolute;inset:0;width:100%;height:100%}
#home .stage .cap2{position:absolute;left:0;right:0;bottom:0;padding:22px 10px 9px;text-align:center;background:linear-gradient(#0000,#050c14e6)}#home .stage .corner{position:absolute;top:8px;min-width:44px;background:#0a141dcc}#home .stage .q{left:8px;font:700 18px Georgia,serif}#home .stage .a{right:8px;font-size:12.5px}
#home .side{display:flex;flex-direction:column;gap:8px;min-height:0}#home .side>*{flex:none}
#home .lvl{display:grid;gap:6px;padding:9px 12px;text-align:left}#home .lvl div{display:flex;justify-content:space-between;gap:8px;align-items:baseline}#home .lvl b{font:400 18px Georgia,serif;color:#fff4d6}#home .lvl em{font-style:normal;font-size:12.5px;color:#a9dff2}#home .call{border-color:#ffcf5c!important;box-shadow:0 0 12px #ffcf5c44}#home .call em{color:var(--gold)!important}
#home .bar{display:block;height:8px;border-radius:4px;background:#ffffff1a;overflow:hidden}#home .bar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#2f8cc9,#8fe6ff);transition:width .5s}#home .bar.g i{background:linear-gradient(90deg,#c88a2e,#ffe08f)}
#home .buildRow{display:grid;grid-template-columns:1fr auto;gap:8px;flex:0 0 40px!important;margin-bottom:-4px}#home .buildRow .build{margin:0}#home .buildRow .way{min-height:40px;padding:4px 12px;font-size:12.5px;color:#cfd8d6}#home .buildRow .way.set{color:var(--gold)}#home .way4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}#home .way4 section{display:flex;flex-direction:column;gap:6px;min-width:0}#home .way4 h3{display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-size:16px;padding:0 2px}#home .way4 h3 small{all:unset;font:600 12px system-ui;color:#b9c7cb}#home .way4 button{display:grid;grid-template:auto auto/30px 1fr;column-gap:8px;align-items:center;min-height:52px;padding:5px 8px;text-align:left}#home .way4 button.ask{display:block;min-height:44px;text-align:center;color:#c6d1d5}#home .way4 b{font:400 15px/1.15 Georgia,serif;color:#ffe2a6;align-self:end}#home .way4 em{font:500 11.5px/1.25 system-ui;color:#c6d1d5;align-self:start}#home .way4 button>:is(.runeIcon,.sig){position:relative;grid-row:1/3;width:30px;height:30px}#home .way4 .sig{display:grid;place-items:center;color:#ffdc87;font:20px Georgia,serif}#home .way4 :is(canvas,.sigil){position:absolute;inset:0;width:100%!important;height:100%!important}#home .way4 [aria-pressed=true]{border-color:var(--gold);background:#3a2d16;box-shadow:0 0 0 1px var(--gold)}#home .build{display:flex;justify-content:space-between;align-items:center;gap:8px;flex:0 0 40px!important;min-height:40px;padding:4px 12px;margin-bottom:-4px}#home .build b{font:18px/1.1 Georgia,serif;color:#ffe2a6}#home .build span{font-size:12.5px;color:#cfd8d6}#home .runes .relic{position:relative;border-style:dashed;color:#ffe9b8}#home .runes .relic u{position:absolute;right:5px;top:3px;text-decoration:none;color:var(--gold);font-size:12px}#home .runes .relicIcon{width:42px!important;height:42px!important}#home .runes{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;flex:1 1 74px!important;min-height:66px;max-height:96px}#home .runes button{display:grid;place-items:center;align-content:center;gap:3px;padding:4px 1px;font-size:11.5px;line-height:1.1;text-align:center}#home .runes .runeIcon{width:42px;height:42px}#home .runes canvas,#home .runes .sigil{position:absolute;inset:0;width:100%!important;height:100%!important}
#home .next{display:grid;gap:5px;padding:7px 12px;text-align:left;font-size:13px}#home .next div{display:flex;justify-content:space-between;gap:8px}#home .next span{color:var(--gold)}
#home .play{min-height:60px;margin-top:auto;border:1px solid #ffe9b0;background:linear-gradient(#ffe3a0,#d89f49);color:#231503;font:700 19px Georgia,serif;letter-spacing:.5px;box-shadow:0 0 22px #ffb84a44;flex:0 0 60px!important}#home .play:hover{background:linear-gradient(#fff0c2,#e4ad55)}
#home .scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin}#home .scroll *{touch-action:pan-y}
#home .treeScroll{display:flex;flex-direction:column}#home .treeHead .serif{min-width:104px;text-align:right;color:var(--gold)}
#home .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(222px,1fr));gap:10px;padding:2px}#home .quest{display:flex;flex-direction:column;gap:5px;min-height:150px;padding:9px 13px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}#home .quest .top{display:flex;justify-content:space-between;align-items:center;gap:8px}#home .quest .gift{margin-top:auto;font-size:12.5px;color:#e7dcc0}#home .quest .gift u{display:block;text-decoration:none;color:#96a7ad}#home .quest.ready{border-color:#ffcf5c;box-shadow:0 0 16px #ffcf5c3a}#home .quest.over{opacity:.75}#home .quest .count{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center}#home .quest.ready .gift u{display:none}#home .quest button{background:linear-gradient(#ffe3a0,#d89f49);color:#231503;border-color:#ffe9b0}
#home .shop{flex:1;min-height:0;display:grid;grid-template-columns:minmax(190px,250px) 1fr;gap:12px}#home .shop .left{display:flex;flex-direction:column;gap:8px;min-height:0}#home .shop .stage{flex:1}#home .shop .act{min-height:50px}#home .act.go{background:linear-gradient(#ffe3a0,#d89f49);color:#231503;border-color:#ffe9b0;font-weight:700}
#home .wares{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;padding:2px}#home .ware{display:grid;grid-template-rows:92px auto auto;justify-items:center;gap:2px;padding:6px 6px 8px;text-align:center;font-size:13px}#home .ware canvas{width:92px;height:92px}#home .ware .drop{width:62px;height:62px;border-radius:50%;align-self:center}#home .ware small{all:unset;font:600 12px/1.25 system-ui;color:#b9c7cb}#home .ware small.pay{color:var(--gold)}#home .ware[aria-pressed=true]{border:2px solid var(--gold)}#home .ware.shut canvas{filter:brightness(.86)}
#home .tabs{display:flex;gap:6px}#home .shelves h2{flex:0 1 auto;margin-right:4px}#home .shelves .tabs{flex:1}#home .shelves .tabs button{white-space:nowrap}#home header .tabs button{padding:0 11px}#home .drop.orb{border-radius:0;width:78px;height:78px}#home .tabs [aria-pressed=true]{background:#1d3240;color:var(--gold)}
#home .two{display:grid;grid-template-columns:1.5fr 1fr;gap:16px}#home .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0 12px}#home .stats.v{grid-template-columns:repeat(2,1fr)}#home .stats div{padding:8px 4px;border:1px solid #bb955f44;border-radius:8px;background:var(--panel);text-align:center;font-size:12.5px;color:#d5cfba}#home .stats b{display:block;font:400 21px/1.15 Georgia,serif;color:var(--gold);font-variant-numeric:tabular-nums}
#home .rail .later{min-height:44px;max-height:44px;padding:0;margin:0 -4px;border:0;background:none;box-shadow:none;color:#a3b2b8;font:500 10.5px/1.25 system-ui;letter-spacing:-.25px}#home .rail .later[aria-current]{color:var(--gold)}#home .lab{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}#home .lab button{display:block;min-height:74px;padding:10px 13px;text-align:left}#home .lab b{display:block;font:400 18px/1.2 Georgia,serif;color:var(--gold);margin-bottom:3px}#home .lab span{font:500 13px/1.35 system-ui;color:#c6d1d5}#home .labNote{margin:0 2px 10px;color:#c6d1d5}#home .wide{flex:none;display:grid;place-items:center;width:44px;height:44px;min-height:44px;padding:0}#home .wide svg{width:22px;height:22px;fill:none;stroke:#f4e3bb;stroke-width:1.9;stroke-linecap:round}#home .how{margin:4px 0}#home .strip{display:flex;height:9px;border-radius:5px;overflow:hidden;gap:2px;margin:4px 0;background:#ffffff14}#home .strip i{display:block}#home .key{display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px}#home .key i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}
#home .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;padding:2px}
#home .sheet{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:safe center;overflow:auto;gap:11px;padding:14px 18px;background:#0a151ff2}#home .sheet ol{margin:0;padding:0;list-style:none;display:grid;gap:9px}#home .sheet li{display:grid;grid-template-columns:28px 1fr;gap:8px;align-items:center;font-size:14px}#home .sheet li b{display:grid;place-items:center;width:28px;height:28px;border:1px solid var(--gold);border-radius:50%;color:var(--gold);font:400 15px Georgia,serif}
#homeToast{position:absolute;left:50%;top:14px;transform:translate(-50%,-12px);z-index:5;padding:10px 20px;border:1px solid #ffcf5c;border-radius:8px;background:#1c2f3bf7;text-align:center;opacity:0;transition:.25s;pointer-events:none;color:#fff4d6}#homeToast b{display:block;font:400 20px Georgia,serif;color:var(--gold)}#homeToast.on{opacity:1;transform:translate(-50%,0)}
@media(min-width:1100px) and (min-height:620px){#home{font-size:16px;grid-template-columns:92px 1fr}#home .main{grid-template-columns:130px 1fr 400px;gap:16px}#home .rail button{font-size:13px;max-height:84px}#home .play{flex-basis:76px!important;font-size:23px}#home .runes{max-height:120px}#home .side{gap:14px}#home .runes{flex-basis:130px!important;max-height:150px}#home .runes :is(.runeIcon,.relicIcon){width:62px!important;height:62px!important}#home .next{padding:14px 16px;gap:10px;font-size:15px}#home .lvl{padding:16px;gap:10px}#home .lvl b{font-size:22px}#home .wares{grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}#home .ware{grid-template-rows:150px auto auto;padding:12px;font-size:15px}#home .ware canvas{width:148px;height:148px}#home .ware .drop{width:96px;height:96px}#home .shop{grid-template-columns:360px 1fr}#home .quest{min-height:190px;padding:16px}#home .cards{grid-template-columns:repeat(3,1fr)}}
@media(max-height:372px) and (orientation:landscape){#home .sheet{gap:6px;padding:8px 10px}#home .sheet h3{display:none}#home .sheet ol{gap:5px}#home .sheet li{font-size:12.5px;line-height:1.25;grid-template-columns:22px 1fr}#home .sheet li b{width:22px;height:22px;font-size:12px}#home .sheet button{min-height:42px;flex:none}#home .page{gap:6px;padding:4px 10px 6px}#home .side{gap:6px}#home .lvl{padding:5px 12px;gap:4px}#home .lvl .dim{display:none}#home .runes{min-height:56px}#home .runes :is(.runeIcon,.relicIcon){width:32px!important;height:32px!important}#home .play{min-height:50px;flex-basis:50px!important}#home .rail{padding:4px 6px;gap:2px}#home .quest{min-height:130px;padding:6px 12px 8px}}
@media(max-width:780px){#home .shelves h2{display:none}#home header .tabs button{padding:0 9px;font-size:13px}}@media(orientation:portrait) and (max-width:760px){#home .shelves{flex-wrap:wrap}#home .shelves .tabs{order:3;flex:1 0 100%}#home header.shelves .tabs button{flex:1 1 auto;padding:0 5px;font-size:12.5px}#home .shelves .bank{margin-left:auto}#home .shelves h2{display:block}#home .way4{grid-template-columns:1fr 1fr}#home{grid-template:1fr auto/1fr}#home .rail{grid-row:2;flex-direction:row;border:0;border-top:1px solid #bb955f33;padding:4px 6px}#home .rail .sp{display:none}#home .rail button{max-height:none;min-height:54px}#home .rail .later{margin:0;font-size:9.5px}#home .page{max-height:none}#home header h2{font-size:20px}#home header .serif{font-size:13px}#home .bank small{display:none}#home input{width:104px}#home .main{grid-template:78px minmax(180px,1fr) auto/1fr}#home .heroes{grid-template:1fr/repeat(3,1fr)}#home .cols,#home .two,#home .shop{grid-template-columns:1fr}#home .shop{grid-template-rows:225px 1fr}#home .treeScroll{overflow:auto}#home .stats.v{grid-template-columns:repeat(3,1fr)}}
@media(prefers-reduced-motion:reduce){#home *{transition:none!important}}`;
  document.head.append(css);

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
  const icon = d => {
    const b = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    b.setAttribute('viewBox', '0 0 24 24');
    b.setAttribute('aria-hidden', 'true');
    b.innerHTML = d;
    return b;
  };
  const ICON = {
    wide: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    modes: '<path d="M15 5l-7 7 7 7"/>',
    home: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21c.7-4.6 3.600-7 7.500-7s6.800 2.400 7.500 7"/>',
    quests: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="M9.500 9l2 2 3.500-4"/>',
    shop: '<path d="M5 8h14l-1 12H6z"/><path d="M9 10V6.500a3 3 0 0 1 6 0V10"/>',
    deeds: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    ranks: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5c0 3 1.5 4.500 3.700 4.700M16 5h3.500c0 3-1.500 4.500-3.700 4.700M12 13v4M8 20h8M9.500 17h5"/>',
    gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>',
  };
  const chime = n => {
    try {
      SOUND.ui(n);
    } catch {}
  };
  const root = el('div');
  root.id = 'home';
  root.hidden = true;
  const rail = el('nav', 'rail'),
    page = el('div', 'page'),
    toast = el('div');
  toast.id = 'homeToast';
  toast.setAttribute('role', 'status');
  rail.setAttribute('aria-label', 'Last Light');
  put(root, rail, page, toast);
  document.body.append(root);
  let view = 'home',
    ware = { tab: 'skin', id: null },
    sure = 0,
    open = false,
    toastEnd = 0;
  const pos = c => c * 50 + '%',
    scene = (e, c) => {
      e.style.setProperty('--pos', pos(c));
      e.style.backgroundImage = 'url(horizons.webp)';
      return e;
    };
  const say = (a, b) => {
    toast.replaceChildren(el('b', '', a), b ? el('span', '', b) : '');
    toast.classList.add('on');
    clearTimeout(toastEnd);
    toastEnd = setTimeout(() => toast.classList.remove('on'), 2000);
  };
  const body = (c, skin, kit = arms(c)) => ({
    id: 900 + c,
    c,
    level: 8,
    training: true,
    plain: true,
    outfit: skin || undefined,
    cosmetics: kitOf(kit),
  });
  function figure(c, skin, size, kit) {
    const a = el('canvas');
    a.width = a.height = size;
    try {
      outfitPortrait(a, body(c, skin, kit));
    } catch {}
    return a;
  }
  const worn = c => PATHS.worn(c) || '';
  // The hero on his stage, with his aura breathing behind him.
  let stageDraw = null;
  function stage(c, skin, colour, forced, kit, ring = orbit(c)) {
    const box = scene(el('div', 'stage'), c),
      a = el('canvas');
    put(box, a);
    const n = K.load().heroes[c].rays.length,
      look = figure(c, skin, 512, kit);
    stageDraw = t => {
      const w = box.clientWidth,
        h = box.clientHeight,
        q = Math.min(2, devicePixelRatio || 1);
      if (!w) return;
      if (a.width !== Math.round(w * q) || a.height !== Math.round(h * q)) {
        a.width = Math.round(w * q);
        a.height = Math.round(h * q);
      }
      const k = a.getContext('2d'),
        m = Math.min(w * 0.8, h * 0.72),
        z = m / 75;
      k.setTransform(q, 0, 0, q, 0, 0);
      k.clearRect(0, 0, w, h);
      k.save();
      k.translate(w / 2, h * 0.47 + m * 0.33);
      k.scale(z * 1.42, z * 1.42);
      k.imageSmoothingQuality = 'high';
      ORBITS.draw(
        k,
        t / 1000,
        {
          strength: forced ? Math.max(K.force(n), 0.7) : LIGHT.auraOn() ? K.force(n) : 0,
          hue: colour || 'gold',
          radiant: true,
          piece: ring?.piece || 'none',
          dye: ring?.dye,
          classId: c,
          outfit: skin,
        },
        () => k.drawImage(look, -26.4, -43.8, 52.8, 52.8),
      );
      k.restore();
    };
    return box;
  }
  const bank = () => {
    const b = put(el('div', 'bank'), el('i', '', '☀'), saved(load()), el('small', '', 'saved light'));
    b.title = 'Every time you become a god, 25 light is saved for good';
    return b;
  };
  const head = (title, ...rest) => put(el('header'), el('h2', '', title), ...rest);
  // Fullscreen, always at hand on the first screen.
  const wideBtn = () => {
    const b = put(
      go('', () => $('screenGame').click(), 'wide'),
      icon(ICON.wide),
    );
    b.setAttribute('aria-label', 'Fullscreen');
    b.title = 'Fullscreen';
    return b;
  };
  const bar = (part, c = '') => {
    const b = el('span', 'bar ' + c),
      i = el('i');
    i.style.width = Math.round(part * 100) + '%';
    b.append(i);
    return b;
  };
  function gift(g) {
    return [
      g.skin && 'Skin: ' + SKINS.find(q => q.id === g.skin).name,
      g.orb && 'Orbit: ' + ORBS.find(q => q.id === g.orb).name,
      g.hue && 'Swirls: ' + HUE.find(q => q.id === g.hue).name,
      g.arms && 'Weapons: ' + ARMS.find(q => q.id === g.arms).name,
      g.title && 'Title: ' + g.title,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function titleNow() {
    const t = load().title;
    return t && titles().includes(t) ? t : K.titleOf(K.rank(K.heroXP(choice)).level);
  }
  const titles = () => {
    const shop = load();
    return QUESTS.flatMap(q =>
      q.gifts.map((g, i) => (g.title && shop.done[q.id + ':' + i] ? g.title : null)),
    ).filter(Boolean);
  };

  function home() {
    const c = choice,
      r = K.rank(K.heroXP(c)),
      free = K.points(c),
      rays = K.load().heroes[c].rays.length,
      i = K.stageOf(rays),
      shop = load();
    const name = el('input');
    name.maxLength = 14;
    name.placeholder = 'Your name';
    name.setAttribute('aria-label', 'Your name');
    name.value = $('name').value;
    name.oninput = () => {
      $('name').value = name.value;
      $('name').dispatchEvent(new Event('input', { bubbles: true }));
      $('name').dispatchEvent(new Event('change', { bubbles: true }));
    };
    const heroes = el('div', 'heroes');
    C.classes.forEach((q, j) => {
      const b = scene(
        go('', () => {
          choose(j);
          paint();
        }),
        j,
      );
      put(b, figure(j, worn(j), 160), el('span', '', q.name));
      b.setAttribute('aria-pressed', j === c);
      b.setAttribute('aria-label', q.name);
      heroes.append(b);
    });
    const st = stage(c, worn(c), hue(c)),
      next = K.AURA[i + 1];
    put(
      st,
      go('?', () => show('guide'), 'corner q'),
      go(
        LIGHT.auraOn() ? 'Swirls on' : 'Swirls off',
        () => {
          try {
            localStorage.setItem('sunfall.aura', LIGHT.auraOn() ? 'off' : 'on');
          } catch {}
          paint();
        },
        'corner a',
      ),
      put(
        el('div', 'cap2'),
        el('div', 'serif', titleNow() || C.classes[c].name),
        el(
          'div',
          'dim',
          rays
            ? rays + (rays === 1 ? ' time a god' : ' times a god') + (next ? ' · brighter at ' + next[0] : '')
            : 'Become a god once and light swirls around your hero for good',
        ),
      ),
    );
    st.querySelector('.q').setAttribute('aria-label', 'Guide');
    st.querySelector('.cap2 .serif').style.cssText = 'font-size:18px;color:#ffe08f';
    const lvl = go('', () => show('tree'), 'lvl' + (free ? ' call' : ''));
    const pin = K.badge(r.level);
    pin.style.cssText = 'width:40px;height:40px;margin:-9px 7px -8px -4px;vertical-align:middle';
    const who = el('b');
    put(who, pin, C.classes[c].name + ' · level ' + r.level);
    put(
      lvl,
      put(
        el('div'),
        who,
        el('em', '', free ? free + (free === 1 ? ' point to spend ›' : ' points to spend ›') : 'Hero tree ›'),
      ),
      bar(r.next ? r.into / r.next : 1),
      el('span', 'dim', r.next ? r.next - r.into + ' XP to level ' + (r.level + 1) : 'The highest level'),
    );
    const kit = BUILDS.named(c),
      build = go('', () => BUILDS.openRunes(0), 'build');
    put(build, el('b', '', kit ? kit.name : 'Your own mix'), el('span', '', 'Builds ›'));
    build.title = kit?.line || '';
    const n = BUILDS.route(c).filter(Boolean).length,
      way = go(n ? 'Path ' + n + ' of 4 ›' : 'Upgrade path ›', () => show('path'), 'way' + (n ? ' set' : ''));
    const runes = el('div', 'runes');
    BUILDS.chosen(c).forEach((id, j) => {
      const q = C.runeBook[id],
        b = go('', () => BUILDS.openRunes(j));
      put(b, BUILDS.icon(id), q.name);
      b.setAttribute('aria-label', 'Rune ' + q.name + ', tap to change');
      runes.append(b);
    });
    const rid = RELICS.now(c),
      stock = RELICS.stock(),
      relic = go('', () => show('relic'), 'relic' + (stock ? ' call' : ''));
    put(relic, RELICS.icon(rid, 44), RELICS.name(rid));
    if (stock) relic.append(el('u', '', '★ ' + stock));
    runes.append(relic);
    relic.setAttribute('aria-label', 'Relic ' + RELICS.name(rid) + ', tap to change');
    const list = QUESTS.map(q => ({ q, a: state(q, shop) }))
        .filter(o => !o.a.all)
        .sort((u, v) => v.a.ready - u.a.ready || v.a.part - u.a.part)[0],
      quest = list && go('', () => show('quests'), 'next' + (list.a.ready ? ' call' : ''));
    if (quest)
      put(
        quest,
        put(
          el('div'),
          el('b', '', list.q.text(list.a.need)),
          el('span', '', list.a.ready ? 'Claim ›' : list.a.have + ' / ' + list.a.need),
        ),
        bar(list.a.part, 'g'),
      );
    page.replaceChildren(
      head('Last Light', wideBtn(), PARTY.pill(), name, bank()),
      put(
        el('div', 'main'),
        heroes,
        st,
        put(
          el('div', 'side'),
          lvl,
          put(el('div', 'buildRow'), build, way),
          runes,
          quest,
          go('Into the city', play, 'play'),
        ),
      ),
    );
  }
  // Everything there is to know, for who wants to know it. Nobody has to open this.
  const GUIDE = [
    [
      'Light',
      'Walk over light to pick it up. Every kill gives you 1.',
      'Light comes up in three places that move: on a bridge, on a roof and in the tunnels. The arrows point to them.',
      'When you die, half of your light lies on the ground. Anybody can take it.',
      'Others see your light up to 10. Above that they only see 10+.',
    ],
    [
      'Becoming a god',
      'At 25 light you become a god, with a power of your own.',
      'The first minute you are at your strongest. After that your light burns away, faster and faster, and you lose your armour.',
      'The whole city hunts you. No light left: you are a mortal again.',
      'Every time you become a god, 25 light is saved for good. Spend it in the shop.',
    ],
    [
      'Growing in one life',
      'At 5, 10, 15 and 20 light you choose an upgrade. Choose them before the game under Upgrade path, and nothing interrupts you.',
      'You lose them when you die.',
    ],
    [
      'Your hero',
      'Mage: strong from far away, weak up close.',
      'Knight: walks in, blocks and stays standing.',
      'Paladin: fast with a bow, and heals himself.',
      'You gain levels by playing and never lose them. Each level gives a point for the hero tree: many very small steps.',
    ],
    [
      'Builds and runes',
      'You take three runes into the city. A named build is a set of three that works well together.',
      'Skills aim by themselves. Hold and drag a button to aim it yourself.',
    ],
    [
      'Relics',
      'You wear one relic, it helps you until you are a god.',
      'After a crazy run you get a legendary one. It lasts one life.',
    ],
    [
      'Staying alive',
      'Low on health? The button that heals you lights up.',
      'Walk sideways: many attacks can be dodged.',
      'Put up a wall behind you and walk on. Stairs, roofs and tunnels are good ways out.',
      'You heal when nobody has hit you for a while.',
    ],
  ];
  function guidePage() {
    const box = el('div', 'scroll guide');
    for (const [name, ...lines] of GUIDE) {
      const q = el('section');
      q.append(el('h3', '', name), put(el('ul'), ...lines.map(x => el('li', '', x))));
      box.append(q);
    }
    if (typeof FIRST !== 'undefined') box.append(go('Play the tutorial again', () => FIRST.choose(), 'act'));
    page.replaceChildren(head('Guide'), box);
  }
  // v54: choose now what you want at 5, 10, 15 and 20 light, and nothing interrupts you in the fight.
  function pathPage() {
    const c = choice,
      runes = BUILDS.chosen(c),
      w = BUILDS.route(c),
      grid = el('div', 'way4'),
      keep = page.querySelector('.scroll')?.scrollTop || 0,
      kit = BUILDS.named(c);
    const set = (i, id) => {
      const q = BUILDS.route(c);
      q[i] = q[i] === id ? '' : id;
      BUILDS.setRoute(c, q);
      chime('click');
      paint();
    };
    C.sunSteps(c, runes, w[0]).forEach((list, i) => {
      const box = put(
          el('section'),
          put(
            el('h3', '', ['Grow a rune', 'Change a skill', 'Grow a rune', 'Mastery'][i]),
            el('small', '', '☀ ' + [5, 10, 15, 20][i]),
          ),
        ),
        ask = go(
          'Ask me',
          () => {
            if (w[i]) set(i, w[i]);
          },
          'ask',
        );
      ask.setAttribute('aria-pressed', !list.some(q => q.id === w[i]));
      box.append(ask);
      for (const q of list) {
        const b = go('', () => set(i, q.id)),
          art = q.kind === 'rune' ? BUILDS.icon(q.id) : el('span', 'sig', q.kind === 'mastery' ? '✦' : '');
        if (q.kind === 'special' || q.kind === 'move') art.innerHTML = sigil(q.kind === 'move' ? 6 : 4, c);
        put(b, art, el('b', '', q.name), el('em', '', q.text));
        b.setAttribute('aria-pressed', w[i] === q.id);
        box.append(b);
      }
      grid.append(box);
    });
    const n = w.filter(Boolean).length,
      box = put(
        el('div', 'scroll'),
        el(
          'p',
          'labNote',
          'What you set here is picked by itself during the fight. A step on Ask me still asks you. Every build has its own path.',
        ),
        grid,
      );
    const clear = n
      ? go('Clear', () => {
          BUILDS.setRoute(c, ['', '', '', '']);
          paint();
        })
      : '';
    page.replaceChildren(
      put(
        el('header', 'treeHead'),
        go('‹ ' + C.classes[c].name, () => show('home')),
        el('h2', '', (kit ? kit.name : 'Your own mix') + ' · upgrade path'),
        clear,
      ),
      box,
    );
    box.scrollTop = keep;
  }
  function relicPage() {
    const keep = page.querySelector('.scroll')?.scrollTop || 0,
      box = put(
        el('div', 'scroll'),
        RELICS.mount(choice, () => {
          chime('click');
          paint();
        }),
      );
    page.replaceChildren(
      put(
        el('header', 'treeHead'),
        go('‹ ' + C.classes[choice].name, () => show('home')),
        el('h2', '', 'Relic'),
      ),
      box,
    );
    box.scrollTop = keep;
  }
  function treePage() {
    const c = choice,
      r = K.rank(K.heroXP(c)),
      note = el('span', 'serif'),
      slot = el('div'),
      tell = () => {
        const n = K.points(c);
        note.textContent = n
          ? n + (n === 1 ? ' point' : ' points') + ' to spend'
          : r.next
            ? r.next - r.into + ' XP to a point'
            : 'Top level';
      };
    tell();
    page.replaceChildren(
      put(
        el('header', 'treeHead'),
        go('‹ ' + C.classes[c].name + ' ' + r.level, () => show('home')),
        slot,
        note,
      ),
      put(el('div', 'scroll treeScroll'), TALENTS.mount(c, tell, slot)),
    );
  }
  function questPage() {
    const shop = load(),
      cards = el('div', 'cards');
    for (const { q, a } of QUESTS.map(q => ({ q, a: state(q, shop) })).sort(
      (u, v) => v.a.ready - u.a.ready || u.a.all - v.a.all,
    )) {
      const g = q.gifts[a.i],
        box = el('section', 'quest' + (a.ready ? ' ready' : a.all ? ' over' : ''));
      put(
        box,
        put(
          el('div', 'top'),
          el('h3', '', q.name),
          q.steps.length > 1 ? el('span', 'dim', 'Step ' + (a.i + 1) + ' of ' + q.steps.length) : '',
        ),
        el('div', '', q.text(a.need)),
        put(
          el('div', 'count'),
          bar(a.all ? 1 : a.part, 'g'),
          el('span', 'dim', a.all ? 'Done' : Math.min(a.have, a.need) + ' / ' + a.need),
        ),
        put(el('div', 'gift'), gift(g), g.soon ? el('u', '', 'Being painted: ' + g.soon) : ''),
      );
      if (a.ready) box.append(go('Claim', () => claim(q, a.i)));
      cards.append(box);
    }
    const have = titles(),
      row = have.length
        ? put(
            el('div', 'tabs'),
            ...['', ...have].map(t => {
              const b = go(t || 'Level title', () => {
                const s = load();
                s.title = t;
                store(s);
                paint();
              });
              b.setAttribute('aria-pressed', (load().title || '') === t);
              return b;
            }),
          )
        : '';
    const n = waiting(),
      all = n > 1 && go('Claim all ' + n, claimAll, 'act go');
    page.replaceChildren(
      head('Quests', all || '', bank()),
      put(el('div', 'scroll'), cards, row && el('p', 'dim', 'Your title'), row),
    );
    if (row) row.previousSibling.style.margin = '12px 2px 6px';
  }
  function claimAll() {
    fresh();
    const s = load(),
      got = [];
    for (const q of QUESTS)
      for (let a = state(q, s); a.ready; a = state(q, s)) {
        s.done[q.id + ':' + a.i] = 1;
        const g = q.gifts[a.i];
        if (g.title) s.title = g.title;
        got.push(q.name);
      }
    store(s);
    chime('chime');
    say(got.length + ' quests claimed', got.join(' · '));
    paint();
  }
  function claim(q, i) {
    fresh();
    const s = load();
    if (state(q, s).i !== i || !state(q, s).ready) return;
    s.done[q.id + ':' + i] = 1;
    const g = q.gifts[i];
    if (g.title) s.title = g.title;
    store(s);
    chime('chime');
    say(q.name, gift(g));
    paint();
  }
  // One table for every shelf of the shop. key: how it is written down when you buy it.
  const SHELF = {
    skin: {
      name: 'Skins',
      list: SKINS,
      key: o => o.id,
      open: (o, c) => !o.id || PATHS.open(o.id, c),
      now: c => worn(c),
      why: o => SHORT[o.id],
      wear: (c, id) => PATHS.wear(c, id),
    },
    arms: {
      name: 'Weapons',
      list: ARMS,
      key: o => 'arms:' + o.id,
      open: (o, c, q) => armsOpen(o, q),
      now: c => arms(c),
    },
    orb: {
      name: 'Orbits',
      list: ORBS,
      key: o => 'orb:' + o.id,
      open: (o, c, q) => orbOpen(o, q),
      now: c => orb(c),
    },
    dye: {
      name: 'Orbit colors',
      list: DYES,
      key: o => 'dye:' + o.id,
      open: (o, c, q) => dyeOpen(o, q),
      now: c => dye(c),
    },
    hue: {
      name: 'Swirls',
      list: HUE,
      key: o => 'aura:' + o.id,
      open: (o, c, q) => hueOpen(o, q),
      now: c => hue(c),
      why: o =>
        o.quest && QUESTS.find(z => z.id === o.quest).text(QUESTS.find(z => z.id === o.quest).steps[0]),
    },
  };
  const paint2 = (id, c, skin) => {
    const d = ORBITS.dyes[id === 'auto' ? ORBITS.match[skin] || ['ice', 'sun', 'jade'][c] : id];
    return id === 'prism'
      ? 'conic-gradient(#ff4963,#ffb544,#7adfff,#ff4963)'
      : id === 'native'
        ? 'linear-gradient(120deg,#e81747 33%,#ffbf43 33% 66%,#62d6ff 66%)'
        : 'radial-gradient(circle at 38% 32%,' + d[3] + ' 6%,' + d[1] + ' 46%,' + d[2] + ')';
  };
  // Close up: the moment the first piece passes in front.
  const NEAR = (() => {
    let t = 1;
    for (let i = 0; i < 40; i++) t += (Math.PI / 2 - (t * 1.16 + 0.13 * Math.sin(t * 1.77))) / 1.2;
    return t;
  })();
  function orbArt(piece) {
    const a = el('canvas', 'drop orb');
    a.width = a.height = 156;
    const paintIt = () => {
      const k = a.getContext('2d');
      k.setTransform(1, 0, 0, 1, 0, 0);
      k.clearRect(0, 0, 156, 156);
      k.translate(78, piece === 'flame' ? 98 : 86);
      k.scale(10, 10);
      k.translate(0, 4.8 + 1.1 * Math.sin(1.5 * Math.PI + NEAR));
      ORBITS.draw(k, NEAR, { strength: 0, radiant: true, piece, dye: 'native', trails: true }, () => {});
    };
    paintIt();
    if (!ORBITS.ready) setTimeout(paintIt, 900);
    return a;
  }
  function shopPage() {
    const c = choice,
      q = load(),
      tab = ware.tab,
      S = SHELF[tab] || SHELF.skin,
      list = S.list,
      isOpen = o => S.open(o, c, q),
      now = S.now(c);
    if (ware.id == null || !list.some(o => o.id === ware.id)) ware.id = now;
    const o = list.find(o => o.id === ware.id),
      mine = isOpen(o),
      have = saved(q),
      key = S.key(o),
      why = S.why ? S.why(o) : o.why;
    const wear = id => {
      if (S.wear) S.wear(c, id);
      else {
        const s = load();
        s[tab][c] = id;
        store(s);
      }
    };
    const act = go(
      mine
        ? now === o.id
          ? 'Wearing'
          : 'Wear'
        : !o.cost
          ? why
          : have < o.cost
            ? 'You need ' + (o.cost - have) + ' more light'
            : sure
              ? 'Tap again: ' + have + ' → ' + (have - o.cost)
              : 'Buy for ' + o.cost + ' light',
      () => {
        if (mine) {
          wear(o.id);
          chime('click');
          paint();
          return;
        }
        if (!sure) {
          sure = setTimeout(() => {
            sure = 0;
            if (view === 'shop') paint();
          }, 4000);
          paint();
          return;
        }
        clearTimeout(sure);
        sure = 0;
        const s = load();
        if (s.own[key] || saved(s) < o.cost) {
          paint();
          return;
        }
        s.own[key] = 1;
        store(s);
        wear(o.id);
        chime('chime');
        say(o.name, 'Yours, for all three heroes');
        paint();
      },
      'act' + (mine ? '' : o.cost && have >= o.cost ? ' go' : ''),
    );
    act.disabled = mine ? now === o.id : !o.cost || have < o.cost;
    if (tab === 'skin' && o.id === 'godslayer' && mine && !q.done['slay:1'] && now !== o.id)
      act.textContent = 'Wear · earned earlier in War City';
    // Trying on: an orbit shows even before it is yours, a color always on a piece.
    const skin = tab === 'skin' ? o.id : worn(c),
      ring =
        tab === 'orb'
          ? o.id && { piece: o.id, dye: dye(c) }
          : tab === 'dye'
            ? { piece: orb(c) || 'shard', dye: o.id }
            : orbit(c);
    const st = stage(
      c,
      skin,
      tab === 'hue' ? o.id : hue(c),
      tab === 'hue',
      tab === 'arms' ? o.id : undefined,
      ring,
    );
    put(
      st,
      put(
        el('div', 'cap2'),
        el('div', 'serif', o.name),
        tab === 'orb' && o.id ? el('div', 'dim', 'Seen from 10 light, and as a god') : '',
      ),
    );
    const grid = el('div', 'wares');
    for (const z of list) {
      const openNow = isOpen(z),
        b = go(
          '',
          () => {
            ware.id = z.id;
            clearTimeout(sure);
            sure = 0;
            paint();
          },
          'ware' + (openNow ? '' : ' shut'),
        );
      let art;
      if (tab === 'skin' || tab === 'arms')
        art = figure(c, tab === 'skin' ? z.id : skin, 184, tab === 'arms' ? z.id : undefined);
      else if (tab === 'orb' && z.id) art = orbArt(z.id);
      else {
        art = el('span', 'drop');
        if (tab === 'orb') art.style.border = '2px dashed #bb955f88';
        else if (tab === 'dye') art.style.background = paint2(z.id, c, skin);
        else {
          const h = K.HUES[z.id] || ['#ffe7a0', '#ffbf4a'];
          art.style.background =
            z.id === 'prism'
              ? 'radial-gradient(circle,#fff3c0 12%,#0000 60%),conic-gradient(#ff6a6a,#ffd75e,#6fe08a,#5fc8ff,#c07bff,#ff6a6a)'
              : 'radial-gradient(circle,' + h[0] + ' 8%,' + h[1] + ' 58%,' + h[1] + '22)';
        }
      }
      put(
        b,
        art,
        el('span', '', z.name),
        el(
          'small',
          openNow ? '' : z.cost ? 'pay' : '',
          openNow
            ? z.id === now
              ? 'Wearing'
              : 'Owned'
            : z.cost
              ? '☀ ' + z.cost
              : z.level
                ? 'Level ' + z.level
                : z.set
                  ? 'With its set'
                  : 'Earn it',
        ),
      );
      b.setAttribute('aria-pressed', z.id === ware.id);
      grid.append(b);
    }
    const tabs = put(
      el('div', 'tabs'),
      ...Object.entries(SHELF).map(([k, x]) => {
        const b = go(x.name, () => {
          ware = { tab: k, id: null };
          paint();
        });
        b.setAttribute('aria-pressed', tab === k);
        return b;
      }),
    );
    const keep = page.querySelector('.scroll')?.scrollTop || 0,
      box = put(el('div', 'scroll'), grid);
    const top = head('Shop', tabs, bank());
    top.classList.add('shelves');
    page.replaceChildren(top, put(el('div', 'shop'), put(el('div', 'left'), st, act), box));
    box.scrollTop = keep;
  }
  function deedPage() {
    const a = D.all,
      b = D.best,
      tile = (v, x) => put(el('div'), el('b', '', v), x),
      board = K.load().board,
      first = board[0],
      my = board.findIndex(q => q.me);
    page.replaceChildren(
      head('Your deeds'),
      put(
        el('div', 'scroll'),
        put(
          el('div', 'two'),
          put(
            el('section'),
            el('h3', '', 'All your games'),
            put(
              el('div', 'stats'),
              tile(a.kills, 'kills'),
              tile(a.deaths, 'deaths'),
              tile(a.gods, 'times a god'),
              tile(K.clock(a.godTime), 'as a god'),
              tile(a.godKills, 'kills as a god'),
              tile(a.godsSlain, 'gods slain'),
              tile(a.games, 'games'),
              tile(K.clock(a.time), 'played'),
            ),
            K.how(a) || '',
          ),
          put(
            el('section'),
            el('h3', '', 'Your best life'),
            put(
              el('div', 'stats v'),
              tile(b.kills, 'kills'),
              tile(b.gods + '×', 'a god'),
              tile(K.clock(b.godTime), 'as a god'),
              tile(b.godKills, 'kills as a god'),
              tile(K.clock(b.life), 'alive'),
              tile(b.reignKills, 'in one go as god'),
              tile(b.godLight, 'most light'),
            ),
            first
              ? el(
                  'p',
                  '',
                  'Longest time as a god: ' +
                    (first.me ? 'you' : first.name) +
                    ' ' +
                    K.clock(first.secs) +
                    (my > 0 ? ' · you ' + K.clock(board[my].secs) + ', place ' + (my + 1) : ''),
                )
              : '',
          ),
        ),
      ),
    );
  }
  function gearPage() {
    const list = el('div', 'list');
    for (const b of document.querySelectorAll('#menu nav button'))
      if (!b.hidden && b.style.display !== 'none' && getComputedStyle(b).display !== 'none')
        list.append(go(b.textContent.trim(), () => b.click()));
    list.append(
      go('Feedback', () => RANKS.feedback()),
      go('What we save', () => RANKS.privacy()),
      ...(RANKS.maker() ? [go('Alpha desk', () => RANKS.desk())] : []),
      go('Tips after a fight: ' + (K.tipsOn() ? 'on' : 'off'), () => {
        K.tipsSet(!K.tipsOn());
        paint();
      }),
    );
    list.prepend(...PARTY.settings(() => paint()));
    page.replaceChildren(head('Settings'), put(el('div', 'scroll'), list));
  }
  // The other modes: kept to try things, not worked on. Last Light is the game.
  const LAB = [
    [0, 'War City', 'The first game: 25 kills in one life make you a god.'],
    [4, 'God War', 'Six against six, with bots.'],
    [1, 'Duel', 'One against one.'],
    [5, 'Skill Duel', 'One against one, you aim every skill.'],
    [3, 'Ascension Trial', 'See how it plays as a god.'],
    [2, 'Combat Lab', 'Practise without risk.'],
  ];
  function labPage() {
    const list = el('div', 'list lab');
    for (const [i, n, x] of LAB)
      list.append(
        put(
          go('', () => selectMode(i)),
          el('b', '', n),
          el('span', '', x),
        ),
      );
    page.replaceChildren(
      head('Under development'),
      put(
        el('div', 'scroll'),
        el(
          'p',
          'labNote',
          'Older modes we use to try things. They can change or disappear, and they give no light, levels or quests.',
        ),
        list,
      ),
    );
  }
  const PAGES = {
    lab: labPage,
    home,
    path: pathPage,
    relic: relicPage,
    tree: treePage,
    quests: questPage,
    shop: shopPage,
    deeds: deedPage,
    ranks: () => page.replaceChildren(head('Leaderboards'), RANKS.view()),
    gear: gearPage,
    guide: guidePage,
  };
  function paintRail() {
    const n = waiting(),
      tab = (k, x, i) => {
        const b = go('', () => show(k));
        put(b, icon(ICON[i || k]), x);
        if (k === 'quests' && n) put(b, el('span', 'badge', n));
        if (view === k || (['tree', 'path', 'relic', 'guide'].includes(view) && k === 'home'))
          b.setAttribute('aria-current', 'page');
        return b;
      };
    const later = go('Under development', () => show('lab'), 'later');
    if (view === 'lab') later.setAttribute('aria-current', 'page');
    rail.replaceChildren(
      el('span', 'sp'),
      tab('home', 'Hero'),
      tab('quests', 'Quests'),
      tab('shop', 'Shop'),
      tab('deeds', 'Deeds'),
      tab('ranks', 'Ranks'),
      el('span', 'sp'),
      tab('gear', 'Settings'),
      go('Feedback', () => RANKS.feedback(), 'later'),
    );
  }
  let marks = '';
  function paint() {
    fresh();
    stageDraw = null;
    paintRail();
    PAGES[view]();
    marks = stamp();
  }
  const stamp = () =>
    choice +
    '|' +
    BUILDS.chosen(choice).join() +
    '|' +
    worn(choice) +
    '|' +
    $('name').value +
    '|' +
    document.querySelectorAll('#buildBar .runeIcon').length;
  function show(k) {
    view = k;
    clearTimeout(sure);
    sure = 0;
    if (k === 'shop') ware.id = null;
    paint();
    page.querySelector('.scroll')?.scrollTo(0, 0);
  }
  function play() {
    if (!$('enter').disabled) $('enter').click();
  }
  // Coming home: which levels were reached since last time.
  function welcome() {
    let old = null;
    try {
      old = JSON.parse(localStorage.getItem('sunfall.home.levels') || 'null');
    } catch {}
    const now = [0, 1, 2].map(c => K.rank(K.heroXP(c)).level);
    try {
      localStorage.setItem('sunfall.home.levels', JSON.stringify(now));
    } catch {}
    const n = now[choice] - (old?.[choice] ?? now[choice]);
    if (n > 0) {
      say(
        C.classes[choice].name + ' level ' + now[choice],
        n === 1 ? '1 point for your hero tree' : n + ' levels, ' + n + ' points for your hero tree',
      );
      chime('chime');
    } else if (waiting()) say('Quest done', 'Your reward waits under Quests');
  }
  let lastDraw = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    try {
      const want = mode === 6 && !playing;
      if (want !== open) {
        open = want;
        root.hidden = !want;
        if (want) {
          view = 'home';
          paint();
          welcome();
        } else stageDraw = null;
      }
      if (!open) return;
      if (t - lastDraw > 33 && !document.hidden) {
        lastDraw = t;
        if (view === 'home' && document.activeElement?.tagName !== 'INPUT' && stamp() !== marks) paint();
        stageDraw?.(t);
      }
    } catch (e) {
      if (typeof oops === 'function') oops(e, 'home');
    }
  }
  addEventListener('keydown', e => {
    if (!open || e.target.tagName === 'INPUT' || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && view !== 'home') show('home');
    else if (view === 'home' && '123'.includes(e.key) && e.key) {
      choose(+e.key - 1);
      paint();
    }
  });
  OUTFITS.waiting?.add?.(() => {
    if (open) paint();
  });
  // The game always opens in Last Light. Over the old menu of the other modes stands one way back.
  {
    const pills = [...$('paths').children];
    pills[6].textContent = '‹ Last Light';
    pills[6].style.order = -3;
    const pick = selectMode;
    selectMode = function (i) {
      pick(i);
      if (i !== 6) $('title').textContent = 'Under development · Choose your class';
    };
    if (!playing) selectMode(6);
  }
  requestAnimationFrame(frame);
  return {
    orbit,
    merge,
    owns,
    arms,
    kitOf,
    hue,
    told,
    waiting,
    show,
    // The card of a hero, for the first page a new player sees.
    heroCard: (c, f) => put(scene(go('', f), c), figure(c, worn(c), 220)),
    saved: () => saved(load()),
    title: () => load().title,
    get view() {
      return view;
    },
  };
})();
