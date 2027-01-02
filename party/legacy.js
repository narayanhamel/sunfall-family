'use strict';
// LEGACY v14: what stays after death. Records, achievements, titles, the sun emblem,
// the item bank, and everything that tells the player about Ascension and the hunt.
// Reads the simulation; only the bounty and item bank hand things back to it.
const LEGACY = (() => {
  const KEY = 'sunfall.legacy.1',
    VAULT = 6,
    rankName = C.ascendRanks
      ? C.ascendRanks.map(r => r?.name || '')
      : ['', 'Ascended', 'Demigod', 'God of Sunfall', 'Dawn Eternal', 'Worldender'],
    classTone = ['#53cfff', '#ff8559', '#62efaf'];
  const blank = () => ({
    v: 1,
    kills: 0,
    human: 0,
    runs: 0,
    streak: 0,
    level: 0,
    secs: 0,
    combos: 0,
    healed: 0,
    passages: 0,
    spears: 0,
    bounty: 0,
    falls: 0,
    solo: 0,
    final: 0,
    wraths: 0,
    asc: [0, 0, 0],
    rank: [0, 0, 0],
    lv8: [0, 0, 0],
    m: {},
    ach: {},
    title: '',
    picks: ['kills', 'streak', 'falls'],
    hall: [],
    items: [],
    owed: 0,
    seen: 0,
  });
  let L = blank(),
    run = null,
    owing = false,
    recall = null,
    ceremony = [],
    showUntil = 0,
    fresh = [],
    trialRole = 0;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v?.v === 1) L = { ...blank(), ...v };
    else backfill();
  } catch {}
  const ITEMS = 'sunfall.items.1';
  // Things that can be taken out live in their own record, read fresh each time. Two tabs cannot both take one.
  function items() {
    try {
      const v = JSON.parse(localStorage.getItem(ITEMS) || 'null');
      if (Array.isArray(v)) return v;
    } catch {}
    return [];
  }
  function keepItems(change) {
    const list = items(),
      done = change(list);
    try {
      localStorage.setItem(ITEMS, JSON.stringify(list));
    } catch {
      return false;
    }
    return done !== false;
  }
  const putItem = id =>
      keepItems(q => {
        q.push(id);
      }),
    takeItem = id =>
      keepItems(q => {
        const i = q.indexOf(id);
        if (i < 0) return false;
        q.splice(i, 1);
      });
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(L));
    } catch {}
  }
  // First start of this version: count the City runs that are already in the journal.
  function backfill() {
    for (const r of report) {
      if (r.mode !== 'City') continue;
      L.runs++;
      L.kills += r.kills || 0;
      L.secs += r.seconds || 0;
      L.combos += r.combos || 0;
      L.streak = Math.max(L.streak, r.kills || 0);
      L.level = Math.max(L.level, r.level || 0);
    }
    L.streak = Math.max(L.streak, record);
    save();
  }
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const add = (parent, ...kids) => {
    parent.append(...kids);
    return parent;
  };

  // ---------------------------------------------------------------- achievements and titles
  const deeds = [
    ['blood', 'First Light', 'Win your first kill.', L => L.kills >= 1],
    ['ten', 'Champion', 'Reach 10 kills in one life.', L => L.streak >= 10, 'Champion'],
    ['fifteen', 'Legend', 'Reach 15 kills in one life.', L => L.streak >= 15, 'Legend'],
    ['god', 'A God Among Men', 'Ascend at 25 kills in one life.', L => sum(L.asc) >= 1, 'The Ascended'],
    ['demigod', 'Demigod', 'Reach 40 kills in one life.', L => L.streak >= 40, 'Demigod'],
    ['sun', 'God of Sunfall', 'Reach 50 kills in one life.', L => L.streak >= 50, 'God of Sunfall'],
    ['mythic', 'Dawn Eternal', 'Reach 75 kills in one life.', L => L.streak >= 75, 'Dawn Eternal'],
    ['flame', 'The Deathless', 'Reach 100 kills in one life.', L => L.streak >= 100, 'The Deathless'],
    ['eternal', 'The Eternal', 'Ascend with all three classes.', L => L.asc.every(n => n > 0), 'The Eternal'],
    ['slayer', 'Godslayer', 'Help bring down an Ascended.', L => L.falls >= 1, 'Godslayer'],
    ['last', 'Last Light', 'Land the final blow on an Ascended.', L => L.final >= 1],
    ['odds', 'Against All Odds', 'Bring down an Ascended alone.', L => L.solo >= 1, 'Lone Hunter'],
    ['hunter', 'Godhunter', 'Help bring down 10 Ascended.', L => L.falls >= 10, 'Godhunter'],
    ['prince', 'Merchant Prince', 'Bank 2,000 gold in bounties.', L => L.bounty >= 2000, 'Merchant Prince'],
    ['today', 'Not Today', 'Drop below 5% health and walk away alive.', null],
    ['chain', 'Chain Reaction', 'Set off three combos within three seconds.', null],
    ['spear', 'Nowhere to Run', 'Throw 100 spears as a Knight.', L => L.spears >= 100],
    ['drains', 'Below the City', 'Use 50 tunnels.', L => L.passages >= 50],
    ['keep', 'For Another Dawn', 'Put a Legendary in the vault.', null],
    ['craft', 'Three Paths', 'Reach level 8 with every class.', L => L.lv8.every(n => n > 0)],
    ['hundred', 'Centurion', 'Win 100 kills in total.', L => L.kills >= 100, 'Centurion'],
    ['thousand', 'Thousand Suns', 'Win 1,000 kills in total.', L => L.kills >= 1000, 'Thousand Suns'],
  ];
  const sum = a => a.reduce((n, v) => n + v, 0),
    titles = () => deeds.filter(d => d[4] && L.ach[d[0]]).map(d => d[4]);
  const rays = () => L.asc.reduce((n, v, i) => n | (v ? 1 << i : 0), 0);
  function grant(id) {
    if (L.ach[id]) return;
    L.ach[id] = new Date().toISOString().slice(0, 10);
    const d = deeds.find(d => d[0] === id);
    fresh.push(id);
    run?.deeds.push(id);
    if (d[4] && !L.title) L.title = d[4];
    toastDeed(d);
  }
  function judge() {
    for (const d of deeds) if (d[3] && !L.ach[d[0]] && d[3](L)) grant(d[0]);
  }
  let deedTimer,
    deedQueue = [];
  function toastDeed(d, small = 'Achievement') {
    deedQueue.push([d, small]);
    if (!playing) nextDeed();
  }
  function nextDeed() {
    if (!deedQueue.length || !deedBox.hidden || (playing && (!omenBox.hidden || pathOpen || shopping)))
      return;
    const [d, small] = deedQueue.shift();
    deedBox.replaceChildren(el('small', '', small), el('b', '', d[1]), el('span', '', d[2]));
    deedBox.hidden = false;
    deedBox.classList.remove('in');
    void deedBox.offsetWidth;
    deedBox.classList.add('in');
    clearTimeout(deedTimer);
    deedTimer = setTimeout(() => (deedBox.hidden = true), 4200);
    if (typeof SOUND !== 'undefined') SOUND.ui('deed');
  }
  function emblem(mask, size = 28) {
    const cell = i => {
      let out = '';
      for (let j = 0; j < 4; j++) {
        const a = ((-90 + i * 120 + (j - 1.5) * 26) * Math.PI) / 180,
          c = Math.cos(a),
          s = Math.sin(a),
          w = j === 1 || j === 2 ? 1 : 0.72;
        out += `<path d="M${50 + c * 27 - s * 5} ${50 + s * 27 + c * 5}L${50 + c * (27 + 20 * w)} ${50 + s * (27 + 20 * w)}L${50 + c * 27 + s * 5} ${50 + s * 27 - c * 5}Z" fill="${(mask >> i) & 1 ? classTone[i] : '#3a4650'}"/>`;
      }
      return out;
    };
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${cell(0)}${cell(1)}${cell(2)}<circle cx="50" cy="50" r="20" fill="${mask === 7 ? '#ffd876' : '#1a262e'}" stroke="#d9b36b" stroke-width="4"/>${mask === 7 ? '<circle cx="44" cy="44" r="7" fill="#fff6d0"/>' : ''}</svg>`;
  }

  // ---------------------------------------------------------------- page elements
  const css = el('style');
  css.textContent = `
#omen{position:absolute;left:50%;top:23%;transform:translateX(-50%);z-index:9;width:min(620px,94vw);padding:13px 16px 15px;text-align:center;pointer-events:none;background:linear-gradient(90deg,#0b121a00,#0b121ae8 20%,#0b121ae8 80%,#0b121a00);border-block:1px solid #e8c17a90}
#omen small{display:block;font-size:12px;color:#e6c98f}#omen b{display:block;font:700 clamp(21px,4.2vw,38px)/1.12 Georgia,serif;color:#ffe2a0;text-shadow:0 2px 14px #000,0 0 30px #ff9a3a66;margin:3px 0}#omen span{display:block;font-size:14px;line-height:1.35;color:#eef0e6}
#omen.in{animation:omenIn .5s ease-out both}@keyframes omenIn{from{opacity:0;transform:translateX(-50%) scale(1.07)}}
#omen.dark b{color:#ffb59b}#omen.gold b{color:#fff0b8}
#bossBar{position:absolute;left:50%;transform:translateX(-50%);top:calc(8px + env(safe-area-inset-top));width:min(330px,calc(100vw - 440px));min-width:210px;text-align:center;pointer-events:none;z-index:6;font-size:12px;padding:5px 12px 6px;box-sizing:border-box;border-radius:7px;background:#0b141ddb;border:1px solid #d9b36b66}
#bossBar b{display:block;font:700 15px Georgia,serif;color:#ffdf95;text-shadow:0 1px 4px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bossBar i{display:block;height:9px;margin:3px 0;border:1px solid #d9b36b;background:#1a0f14;border-radius:2px;overflow:hidden}#bossBar i::before{content:'';display:block;height:100%;width:var(--hp,100%);background:linear-gradient(#ffd98a,#e06a35)}#bossBar span{color:#f2e4c8;text-shadow:0 1px 3px #000}
#sunCompass{position:absolute;left:0;top:0;z-index:5;pointer-events:none;color:#ffd876;text-align:center;font:700 11px system-ui;text-shadow:0 1px 3px #000;width:64px;margin:-24px 0 0 -32px}#sunCompass svg{display:block;margin:auto;filter:drop-shadow(0 1px 3px #000)}
#wrath{position:absolute;z-index:7;width:74px;height:74px;border-radius:50%;right:calc(24px + env(safe-area-inset-right));bottom:calc(248px + env(safe-area-inset-bottom));padding:0;font:700 15px/1.1 Georgia,serif;color:#2a1503;background:radial-gradient(circle at 40% 34%,#fff6c8,#ffc452 55%,#d9772a);border:2px solid #ffe9b0;box-shadow:0 0 22px #ffb03c99}
#wrath.wait{filter:saturate(.35) brightness(.62);box-shadow:none}#wrath b{display:block;font-size:19px}
#deedBox{position:fixed;z-index:97;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);min-width:230px;max-width:86vw;padding:10px 20px;text-align:center;pointer-events:none;border-radius:8px;background:linear-gradient(160deg,#2b2a24f7,#10181ff7);border:1px solid #e0b768;color:#f2ead8;box-shadow:0 10px 34px #000a}#deedBox small{display:block;color:#d8c08e;font-size:11px}#deedBox b{display:block;font:700 18px Georgia,serif;color:#ffe09a}#deedBox span{font-size:12px}#deedBox.in{animation:deedIn .35s ease-out both}@keyframes deedIn{from{opacity:0;transform:translate(-50%,16px)}}
#hud:has(dialog[open]) #omen{visibility:hidden}
#legacy{width:min(820px,96vw);max-width:none;max-height:94dvh;padding:0;border:1px solid #977749;border-radius:12px;color:#eff5fa;background:radial-gradient(ellipse at 30% 0%,#1d3340,#0a1422 68%);font-size:14px;line-height:1.4}
#legacy header{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:#0a1620f5;border-bottom:1px solid #e6ba7455}#legacy h2{margin:0;font:28px Georgia,serif;color:#ffebbe}#legacy h3{margin:20px 0 8px;font:21px Georgia,serif;color:#f5d399}#legacy .body{padding:16px 18px 26px}#legacy button,#legacy select{min-height:42px}
.sunBanner{position:relative;display:grid;grid-template-columns:104px 1fr;gap:4px 14px;align-items:center;padding:12px 16px;border-radius:9px;border:1px solid #c49a5a;background:linear-gradient(100deg,#3a2c1c,#152530 58%,#0e1a24);text-align:left;color:#f2ead8}.sunBanner canvas{position:static!important;inset:auto!important;width:104px!important;height:104px!important;display:block;pointer-events:none}.sunBanner strong{display:block;font:700 23px/1.15 Georgia,serif;color:#ffe7b0}.sunBanner em{font-style:normal;color:#ffce7a}.sunBanner .em{position:absolute;right:13px;top:11px}.sunBanner .tr{display:flex;gap:18px;margin-top:8px;flex-wrap:wrap}.sunBanner .tr div{font-size:11px;color:#b7c6cc}.sunBanner .tr b{display:block;font-size:19px;color:#fff3d2;font-variant-numeric:tabular-nums}
.sunBanner .bd{margin-top:7px;font-size:12px;color:#ffdc96}
.bannerEdit{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.bannerEdit label{flex:1 1 150px;font-size:12px;color:#b7c6cc}.bannerEdit select{display:block;width:100%;margin-top:3px}
.paths3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.paths3 div{padding:10px;border-radius:8px;background:#ffffff0a;border-top:3px solid var(--t)}.paths3 b{display:block;font:19px Georgia,serif}.paths3 span{display:block;font-size:12px;color:#b7c6cc}
.deeds{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:7px}.deeds div{padding:9px 12px;border-radius:7px;background:#ffffff08;color:#93a4ad}.deeds div.got{background:linear-gradient(120deg,#4a371c99,#1b2b33);color:#f2ead8}.deeds b{display:block;font:17px Georgia,serif}.deeds .got b{color:#ffdc92}.deeds span{font-size:12px;line-height:1.3;display:block}
.lives{width:100%;border-collapse:collapse;font-size:13px}.lives td{padding:7px 6px;border-top:1px solid #ffffff14}.lives td:last-child{text-align:right;color:#b7c6cc}
.gearVault{margin-top:14px;padding:0 14px;text-align:left}.gearVault small{letter-spacing:0!important;text-transform:none!important;font-weight:400!important;font-size:12px!important}.gearVault h3{margin:10px 0 6px;color:#f5d399;font-size:19px}.gearVault .line{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:6px 0;border-top:1px solid #ffffff14}.gearVault .line canvas{position:static!important;inset:auto!important;width:42px!important;height:42px!important;pointer-events:none}.gearVault .line b{display:block;color:var(--rarity)}.gearVault .line small{color:#b7c6cc;display:block;line-height:1.3}.gearVault button{min-height:44px!important}.gearVault small.swap{color:#eed39d}.gearVault .line>div small{overflow-wrap:break-word}#gearTray .wearNow{top:-4px;background:#14232b}@media(max-height:510px){#gearTray .wearNow{margin-bottom:4px;padding:2px 0 4px}#gearTray .wearHead{margin-bottom:2px}#gearTray .wearHead b{font-size:13px}}
#gearTray{max-width:min(420px,92vw);max-height:46vh;overflow:auto;padding:4px 12px 10px;pointer-events:auto;text-align:left;margin:0 auto 6px}#gearTray.gearVault{margin-top:0;box-sizing:border-box}#hud #market:has(#gearTray:not([hidden])){z-index:9}#hud:has(#gearTray:not([hidden])) :is(#rewardToast,#deedBox){visibility:hidden}@media(max-height:510px){#gearTray{max-height:calc(100vh - 206px);min-height:120px}}
#trialConfig{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:8px auto}#trialConfig[hidden],#wrath[hidden],#omen[hidden],#bossBar[hidden],#sunCompass[hidden],#deedBox[hidden],#gearTray[hidden]{display:none}#trialConfig p{flex-basis:100%;margin:0;font-size:13px;color:#c9d6da;text-align:center}
#history .sunBanner{margin:8px auto;max-width:460px}#history .won{color:#ffdc92}
@media(max-width:720px){#bossBar{top:calc(158px + env(safe-area-inset-top));width:min(300px,72vw);min-width:0}#bossBar b{font-size:13px}#wrath{width:64px;height:64px;bottom:calc(262px + env(safe-area-inset-bottom));right:calc(10px + env(safe-area-inset-right))}.paths3 div{padding:8px}.paths3 b{font-size:16px}#omen{top:27%}}
@media(max-height:510px){#omen{top:15%;padding:7px 14px 9px}#omen b{font-size:25px}#omen span{font-size:12px}#bossBar{top:calc(6px + env(safe-area-inset-top));width:min(280px,34vw);min-width:0;font-size:11px}#wrath{width:58px;height:58px;right:calc(166px + env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom))}}
#hud:has(#omen:not([hidden])) :is(#rewardToast,#notice){visibility:hidden}
body:has(#hud:not([hidden])) #deedBox{bottom:auto;top:calc(118px + env(safe-area-inset-top))}body:has(#deedBox:not([hidden])) #hud #rewardToast,body:has(#pathPanel:not([hidden])) #deedBox{visibility:hidden}
#hud:has(#bossBar:not([hidden])) #rewardToast{top:calc(118px + env(safe-area-inset-top))}
@media(min-width:721px) and (min-height:511px){#bossBar{top:calc(54px + env(safe-area-inset-top))}}
@media(max-width:720px){body:has(#hud:not([hidden])) #deedBox,#hud:has(#bossBar:not([hidden])) #rewardToast{top:calc(226px + env(safe-area-inset-top))}}
@media(max-height:510px){#omen{width:min(620px,calc(100vw - 420px));top:calc(66px + env(safe-area-inset-top))}body:has(#hud:not([hidden])) #deedBox,#hud:has(#bossBar:not([hidden])) #rewardToast{top:calc(66px + env(safe-area-inset-top))}#deedBox span{display:none}}
@media(max-width:430px){#runPanel #tools button,#runPanel #leave{padding:6px 4px!important;font-size:10.5px!important}#runPanel #tools,#runActions{gap:2px!important}body[data-touch-geometry=yes] #wrath{right:62px}}
@media(prefers-reduced-motion:reduce){#omen.in,#deedBox.in{animation:none}}`;
  document.head.append(css);
  const hudBox = $('hud'),
    omenBox = el('div'),
    bossBar = el('div'),
    compass = el('div'),
    wrath = btn('', () => release()),
    deedBox = el('div'),
    dialog = el('dialog');
  omenBox.id = 'omen';
  bossBar.id = 'bossBar';
  compass.id = 'sunCompass';
  wrath.id = 'wrath';
  deedBox.id = 'deedBox';
  dialog.id = 'legacy';
  omenBox.setAttribute('role', 'status');
  deedBox.setAttribute('role', 'status');
  dialog.setAttribute('aria-label', 'Legacy');
  for (const e of [omenBox, bossBar, compass, wrath, deedBox]) e.hidden = true;
  hudBox.append(omenBox, bossBar, compass, wrath);
  document.body.append(deedBox, dialog);
  const menuButton = btn('☀ Legacy', () => open());
  document.querySelector('#menu nav').prepend(menuButton);

  // ---------------------------------------------------------------- the player banner
  const trackers = {
    kills: ['Total kills', () => L.kills],
    streak: ['Best streak', () => L.streak],
    falls: ['Godslays', () => L.falls],
    asc: ['Ascensions', () => sum(L.asc)],
    bounty: ['Bounty gold', () => L.bounty],
    level: ['Best level', () => L.level],
    runs: ['Lives', () => L.runs],
    combos: ['Combos', () => L.combos],
    hours: ['Hours played', () => (L.secs / 3600).toFixed(1)],
  };
  function banner(c = choice, name = characterName(), model = null) {
    const box = el('div', 'sunBanner'),
      art = el('canvas');
    art.width = art.height = 384;
    try {
      outfitPortrait(
        art,
        model || {
          id: c,
          c,
          level: 8,
          training: true,
          outfit: typeof PATHS === 'undefined' ? undefined : PATHS.worn(c) || undefined,
          gear: { weapon: ['daybreak-focus', 'dawnbringer', 'sunpiercer-focus'][c], shield: 'guard-4' },
        },
      );
    } catch {}
    const side = el('div'),
      em = el('div', 'em');
    em.innerHTML = emblem(rays(), 42);
    const tr = el('div', 'tr');
    for (const k of L.picks) {
      const t = trackers[k] || trackers.kills;
      add(tr, add(el('div'), el('b', '', Number(t[1]()).toLocaleString('en')), t[0]));
    }
    const got = Object.keys(L.ach)
      .slice(-3)
      .map(id => deeds.find(d => d[0] === id)?.[1])
      .filter(Boolean);
    add(side, el('strong', '', name), el('em', '', L.title || 'Adventurer'), tr);
    if (got.length) add(side, el('div', 'bd', '★ ' + got.join('  ★ ')));
    return add(box, art, side, em);
  }
  function open() {
    const body = el('div', 'body'),
      head = add(
        el('header'),
        el('h2', '', 'Legacy'),
        btn('Close', () => dialog.close()),
      );
    const edit = el('div', 'bannerEdit');
    const pick = (label, options, value, set) => {
      const l = el('label', '', label),
        q = el('select');
      for (const [k, t] of options) {
        const o = el('option', '', t);
        o.value = k;
        q.append(o);
      }
      q.value = value;
      q.onchange = () => {
        set(q.value);
        save();
        redraw();
      };
      l.append(q);
      edit.append(l);
    };
    let shown = banner();
    const redraw = () => {
      const b = banner();
      shown.replaceWith(b);
      shown = b;
    };
    pick('Title', [['', 'Adventurer'], ...titles().map(t => [t, t])], L.title, v => (L.title = v));
    L.picks.forEach((k, i) =>
      pick(
        'Number ' + (i + 1),
        Object.entries(trackers).map(([k, t]) => [k, t[0]]),
        k,
        v => (L.picks[i] = v),
      ),
    );
    const paths = el('div', 'paths3');
    C.classes.forEach((a, i) => {
      const d = el('div');
      d.style.setProperty('--t', classTone[i]);
      add(
        d,
        el('b', '', a.name),
        el('span', '', L.asc[i] ? L.asc[i] + ' × Ascended' : 'Not Ascended yet'),
        el('span', '', L.rank[i] ? 'Highest: ' + rankName[L.rank[i]] : 'Reach 25 kills in one life'),
      );
      paths.append(d);
    });
    const list = el('div', 'deeds');
    for (const d of deeds) {
      const got = L.ach[d[0]],
        q = el('div', got ? 'got' : '');
      add(
        q,
        el('b', '', (got ? '★ ' : '') + d[1]),
        el('span', '', d[2] + (d[4] ? ' Title: ' + d[4] + '.' : '')),
      );
      list.append(q);
    }
    const table = el('table', 'lives');
    for (const r of L.hall) {
      const tr = el('tr');
      add(
        tr,
        el('td', '', r.k + ' kills'),
        el('td', '', r.n + (r.r ? ' · ' + rankName[r.r] : '')),
        el('td', '', C.classes[r.c].name + ' · ' + r.d),
      );
      table.append(tr);
    }
    add(
      body,
      shown,
      edit,
      el('h3', '', 'Three suns'),
      el(
        'p',
        '',
        'Ascend with a class to light its part of your sun. Light all three to become The Eternal. The emblem stays beside your name, whoever you play.',
      ),
      paths,
      typeof PATHS === 'undefined' ? '' : PATHS.outfits(),
      el('h3', '', 'Achievements · ' + Object.keys(L.ach).length + ' of ' + deeds.length),
      list,
      el('h3', '', 'Hall of Legends'),
      L.hall.length ? table : el('p', '', 'Lives with 5 kills or more are remembered here.'),
      el(
        'p',
        '',
        '' +
          (typeof SAVES !== 'undefined' && SAVES.state === 'cloud'
            ? 'Your legacy is kept in your own Claude account.'
            : 'Your legacy is saved in this browser, on this device.'),
      ),
    );
    dialog.replaceChildren(head, body);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  // ---------------------------------------------------------------- live run: count and judge
  const counted = () => playing && !mode && !s.duel && !s.trial;
  function start() {
    if (!LAN && city) {
      city.localBank = true;
    }
    run = {
      life: p.life,
      born: p.born,
      kills: 0,
      combos: 0,
      healed: 0,
      passages: 0,
      spears: 0,
      wraths: 0,
      human: 0,
      deeds: [],
      bounty: 0,
      low: false,
      times: [],
      rank: 0,
    };
    fresh = [];
    // A saved life continues its own count: nothing is added twice.
    if (p.kills || p.level > 1) {
      const a = p.stats;
      Object.assign(run, {
        kills: p.kills,
        combos: a.combos || 0,
        passages: a.passages || 0,
        spears: a.spells?.['Spear Throw'] || 0,
        wraths: a.wraths || 0,
        human: a.humanKills || 0,
        rank: p.ascended?.rank || 0,
      });
      for (const k of [10, 15, 25, 40, 50, 75, 100]) if (p.kills >= k) run['m' + k] = 1;
    }
    fresh = [];
    ceremony = [];
    showUntil = 0;
    if (s.trial) heard.set(s, 0);
  }
  function tally() {
    if (!run || !counted()) return;
    const a = p.stats;
    const step = (k, now) => {
      const d = now - run[k];
      if (d > 0) {
        run[k] = now;
        return d;
      }
      return 0;
    };
    L.kills += step('kills', p.kills);
    L.human += step('human', a.humanKills || 0);
    L.passages += step('passages', a.passages || 0);
    L.spears += step('spears', a.spells?.['Spear Throw'] || 0);
    L.wraths += step('wraths', a.wraths || 0);
    const n = step('combos', a.combos || 0);
    L.combos += n;
    for (let i = 0; i < n; i++) run.times.push(s.time);
    run.times = run.times.filter(t => s.time - t <= 3);
    if (run.times.length >= 3) grant('chain');
    L.streak = Math.max(L.streak, p.kills);
    L.level = Math.max(L.level, p.level);
    if (p.level >= 8) L.lv8[p.c] = 1;
    if (p.hp > 0 && p.hp < 0.05 * C.maxHP(p) && p.combatUntil > s.time) run.low = true;
    if (run.low && p.hp > 0 && !(p.combatUntil > s.time)) {
      run.low = false;
      grant('today');
    }
    for (const k of [10, 15, 25, 40, 50, 75, 100])
      if (p.kills >= k && !run['m' + k]) {
        run['m' + k] = 1;
        L.m[k] = (L.m[k] || 0) + 1;
        save();
      }
    if (p.ascended) {
      run.rank = Math.max(run.rank, p.ascended.rank);
      L.rank[p.c] = Math.max(L.rank[p.c], p.ascended.rank);
    }
    judge();
  }
  function finished(died, parked) {
    if (!run) return;
    const was = run;
    settle();
    if (parked) {
      tallyEnd();
      return;
    }
    if (!mode) {
      L.runs++;
      L.secs += Math.round(s.time - p.born);
      if (p.kills >= 5) {
        L.hall.push({
          k: p.kills,
          n: characterName(),
          c: p.c,
          r: was.rank,
          d: new Date().toISOString().slice(0, 10),
        });
        L.hall.sort((a, b) => b.k - a.k);
        L.hall.length = Math.min(10, L.hall.length);
      }
      judge();
      save();
      const box = $('history');
      box.prepend(banner(p.c, characterName(), { ...p, training: false }));
      if (was.deeds.length)
        box.insertBefore(
          el('div', 'won', 'New: ' + was.deeds.map(id => deeds.find(d => d[0] === id)[1]).join(' · ')),
          box.children[1],
        );
    } else if (mode === 3)
      $('title').textContent =
        trialRole === 0
          ? died
            ? 'The Ascended has fallen · ' + p.kills + ' kills'
            : 'Trial ended · ' + p.kills + ' kills'
          : died
            ? 'Fallen in the hunt'
            : 'Trial ended';
    run = null;
    recall = null;
    for (const e of [omenBox, bossBar, compass, wrath]) e.hidden = true;
    ceremony = [];
  }

  // Nothing on its way between the vault and the hero may get lost.
  function settle() {
    if (LAN || mode) return;
    if (p.outbox?.length) {
      p.outbox.forEach(putItem);
      p.outbox = [];
    }
    if (recall && !p.gearBag?.includes(recall.id)) putItem(recall.id);
    recall = null;
    save();
  }
  function tallyEnd() {
    save();
    run = null;
    for (const e of [omenBox, bossBar, compass, wrath]) e.hidden = true;
    ceremony = [];
  }
  // ---------------------------------------------------------------- omens: what the city tells you
  const heard = new WeakMap();
  let lanHeard = null;
  function omens(world) {
    const list = world?.omens || [];
    let last = LAN ? lanHeard : heard.get(world);
    if (last == null) {
      last = list.length ? list.at(-1).n : 0;
      if (LAN) lanHeard = last;
      else heard.set(world, last);
    }
    for (const o of list)
      if (o.n > last) {
        last = o.n;
        hear(o, world);
      }
    if (LAN) lanHeard = last;
    else heard.set(world, last);
  }
  function hear(o, world) {
    if (world.first && o.type !== 'ascend') return;
    const mine = o.id === me,
      trial = !!(world.trial || world.sun);
    if (o.type === 'ascend' && mine && !trial) {
      L.asc[o.c]++;
      judge();
      save();
    }
    if (o.type === 'fall') {
      const share = o.shares?.find(q => q.id === me && !q.bot);
      if (share && !trial) {
        L.falls++;
        L.bounty += share.gold;
        if (o.solo && o.killerId === me) L.solo++;
        if (o.killerId === me) L.final++;
        if (!LAN && !share.hand) {
          L.owed += share.gold;
          if (run) run.bounty += share.gold;
        }
        judge();
        save();
        if (!LAN) saveCity();
        if (!playing)
          toastDeed(
            ['', o.name + ' has fallen', 'Your share of the bounty is in your bank: ' + share.gold + 'g.'],
            'The hunt is over',
          );
      }
    }
    if (
      !(world.sun && !mine && ['champion', 'legend'].includes(o.type)) &&
      typeof SOUND !== 'undefined' &&
      (playing ? s === world : !mode && world === city && ['ascend', 'fall'].includes(o.type))
    )
      SOUND.omen(o);
    const text = wording(o, mine);
    if (text) ceremony.push({ ...text, type: o.type, world, mine });
    if (ceremony.length > 3) ceremony.splice(0, ceremony.length - 3);
  }
  const at = o => C.classes[o.c]?.name || '';
  function wording(o, mine) {
    if (s.sun) {
      if (o.type === 'champion')
        return mine
          ? { small: '10 light', big: 'You shine', line: 'From here nobody can see how much you carry.' }
          : null;
      if (o.type === 'legend')
        return mine
          ? {
              small: '15 light',
              big: 'Your secret grows',
              line: 'Others see 10 or more. Ascension comes at 25.',
            }
          : null;
      if (o.type === 'ascend')
        return mine
          ? {
              small: '25 light',
              big: 'You have Ascended',
              line: 'New ability: ' + C.wrathNames[o.c][0],
              cls: 'gold',
              long: 1,
            }
          : {
              small: 'The last light has chosen',
              big: o.name + ' has Ascended',
              line: 'Strong for a minute, then the armour fades. Bring him down.',
              cls: 'dark',
              long: 1,
            };
      if (o.type === 'sunset')
        return mine
          ? {
              small: 'Your light has burned out',
              big: 'A mortal again',
              line: 'You are alive, and you start from nothing.',
              cls: 'dark',
              long: 1,
            }
          : {
              small: 'The light has burned out',
              big: o.name + ' is mortal again',
              line: 'Take the places before he does.',
              cls: 'gold',
              long: 1,
            };
      if (o.type === 'fall')
        return mine
          ? null
          : {
              small: 'Ended by ' + (o.killerId === me ? 'you' : o.killer),
              big: o.name + ' has fallen',
              line: o.lies + ' light lies on the ground.',
              cls: 'gold',
              long: 1,
            };
    }
    const share = o.shares?.find(q => q.id === me && !q.bot);
    if (o.type === 'champion')
      return mine
        ? {
            small: '10 kills in one life',
            big: 'You are a Champion',
            line: 'The city knows your name. 15 kills unlock a Legendary.',
          }
        : null;
    if (o.type === 'legend')
      return mine
        ? {
            small: '15 kills in one life',
            big: 'A Legend walks',
            line: 'A Legendary weapon is waiting in your Bag. Ascension comes at 25.',
          }
        : {
            small: '15 kills in one life',
            big: o.name + ' is close to Ascending',
            line: 'Stop them before 25.',
          };
    if (o.type === 'ascend')
      return mine
        ? {
            small: '25 kills in one life',
            big: 'You have Ascended',
            line: 'You have a new ability: ' + C.wrathNames[o.c][0] + '. The whole city will hunt you now.',
            cls: 'gold',
            long: 1,
          }
        : {
            small: C.ages?.[1]?.name || 'Age of the Hunt',
            big: o.chosen ? 'The sun has chosen ' + o.name : o.name + ' has Ascended',
            line:
              'You are stronger while a god walks. Follow the gold arrow. Bounty: ' +
              (o.pot || C.bounty?.({ kills: o.streak, ascended: { rank: 1 } }) || 120) +
              'g',
            cls: 'dark',
            long: 1,
          };
    if (o.type === 'rank')
      return {
        small: o.streak + ' kills in one life',
        big: (mine ? 'You are now ' : o.name + ' is now ') + (rankName[o.rank] || 'a god'),
        line: mine ? 'Your light grows. So does your bounty.' : 'The bounty grows. So does your strength.',
        cls: mine ? 'gold' : 'dark',
        long: 1,
      };
    if (o.type === 'fall')
      return mine
        ? {
            small: 'The hunt is over',
            big: 'Your light goes out',
            line: 'The city will remember it.',
            cls: 'dark',
            long: 1,
          }
        : {
            small: o.streak + ' kills, ended by ' + (o.killerId === me ? 'you' : o.killer),
            big: o.name + ' has fallen',
            line: share
              ? 'Your share of the bounty: ' +
                share.gold +
                'g' +
                (LAN || share.hand ? '.' : ', safe in your bank.')
              : (o.shares?.length || 0) + ' hunters share ' + o.pot + 'g.',
            cls: 'gold',
            long: 1,
          };
    if (o.type === 'return')
      return mine
        ? {
            small: 'Your saved life',
            big: 'You walk again',
            line: 'The city remembers your bounty.',
            cls: 'gold',
          }
        : {
            small: 'The hunt is on again',
            big: o.name + ' has returned',
            line: 'Follow the gold arrow.',
            cls: 'dark',
          };
    if (o.type === 'vanish')
      return mine
        ? null
        : {
            small: 'The hunt is over',
            big: o.name + ' has left the city',
            line: o.parked ? 'They may come back.' : 'Nobody earns the bounty.',
          };
    return null;
  }
  function showOmen() {
    if (performance.now() < showUntil) return;
    omenBox.hidden = true;
    const q = ceremony.shift();
    if (!q || q.world !== s) return;
    omenBox.replaceChildren(el('small', '', q.small), el('b', '', q.big), el('span', '', q.line));
    omenBox.className = (q.cls || '') + (q.mine ? ' mine' : '');
    omenBox.hidden = false;
    void omenBox.offsetWidth;
    omenBox.classList.add('in');
    showUntil = performance.now() + (q.long ? 4000 : 2900);
  }

  // ---------------------------------------------------------------- the hunt on screen
  const boss = () =>
    s.duel
      ? null
      : s.players
          .filter(a => a.hp > 0 && a.ascended)
          .sort((a, b) => b.ascended.rank - a.ascended.rank || b.kills - a.kills)[0];
  const potOf = a => (C.bounty ? C.bounty(a) : 0);
  function onScreen(a) {
    const x = ox + (a.x - a.z) * S * zoom,
      y = oy + (a.y - a.z) * S * zoom;
    return a.z === p.z && x > 20 && x < innerWidth - 20 && y > 20 && y < innerHeight - 20 && C.D(a, p) < 11;
  }
  let barKey = '';
  function hunt() {
    const b = boss(),
      self = p.ascended;
    wrath.hidden = !self;
    if (self) {
      const wait = (p.wrathAt || 0) - s.time;
      wrath.classList.toggle('wait', wait > 0);
      const t =
        wait > 0
          ? '<b>' + Math.ceil(wait) + '</b>'
          : 'Wrath' + (matchMedia('(pointer:fine)').matches ? '<br>U' : '');
      if (wrath.dataset.t !== t) {
        wrath.dataset.t = t;
        wrath.innerHTML = t;
      }
      wrath.setAttribute('aria-label', 'Wrath');
    }
    const target = self ? null : b;
    if (!b) {
      bossBar.hidden = compass.hidden = true;
      return;
    }
    bossBar.hidden = false;
    const seen = target && onScreen(target) && !(target.veil > s.time),
      q = s.sighting,
      hunters = self ? s.players.filter(a => a.hp > 0 && a !== p && a.prey === me).length : 0;
    const title = (self ? 'You · ' : b.name + ' · ') + (rankName[(self || b.ascended).rank] || 'Ascended');
    if (s.sun && self && !hunters) {
      bossBar.hidden = compass.hidden = true;
      return;
    }
    const line = s.sun
      ? self
        ? hunters + (hunters === 1 ? ' hunter' : ' hunters') + ' on you'
        : '♛ ' +
          b.name +
          '  ☀ ' +
          Math.floor(b.light) +
          (seen ? '' : '  ' + (q && q.id === b.id ? q.district : ''))
      : self
        ? (hunters ? hunters + (hunters === 1 ? ' hunter' : ' hunters') + ' on you · ' : '') +
          'Bounty ' +
          potOf(p) +
          'g'
        : seen
          ? 'Bounty ' + potOf(b) + 'g'
          : 'Last seen: ' + (q && q.id === b.id ? q.district : 'unknown') + ' · ' + potOf(b) + 'g';
    const key = title + line + (self || seen);
    if (key !== barKey) {
      barKey = key;
      const bar = el('i');
      bossBar.replaceChildren(el('b', '', title), bar, el('span', '', line));
      bar.hidden = !self && !seen;
    }
    const hp = self ? p : b;
    bossBar.style.setProperty('--hp', Math.max(0, (100 * hp.hp) / C.maxHP(hp)).toFixed(1) + '%');
    const goal = !self && !seen && q && q.id === b.id ? q : null;
    compass.hidden = !goal;
    if (goal) {
      const dx = goal.x - goal.z - (p.x - p.z),
        dy = goal.y - goal.z - (p.y - p.z),
        d = Math.hypot(dx, dy),
        a = Math.atan2(dy, dx),
        rx = innerWidth * 0.5 - 46,
        ry = innerHeight * 0.5 - (innerHeight < 520 ? 52 : 150),
        free = s.sun && typeof LIGHT !== 'undefined' ? LIGHT.edge(a) : null,
        k = Math.min(
          d * S * zoom,
          free
            ? Math.hypot(free.x - innerWidth / 2, free.y - innerHeight / 2)
            : 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / ry),
        );
      compass.at = { x: innerWidth / 2 + Math.cos(a) * k, y: innerHeight * 0.5 + Math.sin(a) * k };
      compass.style.transform =
        'translate(' +
        (innerWidth / 2 + Math.cos(a) * k).toFixed(0) +
        'px,' +
        (innerHeight * 0.5 + Math.sin(a) * k).toFixed(0) +
        'px)';
      if (!compass.needle) {
        compass.innerHTML =
          '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M27 15L7 4l5 11-5 11z" fill="#ffcf62" stroke="#3a1c06" stroke-width="1.6"/></svg><span></span>';
        compass.needle = compass.firstChild;
        compass.words = compass.lastChild;
      }
      compass.needle.style.transform = 'rotate(' + ((a * 180) / Math.PI).toFixed(0) + 'deg)';
      const far = goal.z < 0 && p.z >= 0 ? 'Below' : Math.round(d) + ' m';
      if (compass.words.textContent !== far) compass.words.textContent = far;
    }
  }
  function release() {
    if (!playing || !p.ascended || p.wrathAt > s.time || p.hp <= 0) return;
    const list = C.candidatesFor(s, p),
      o = list.find(a => a.id === p.focus) || list[0],
      q =
        mouse && !o
          ? point(mouse)
          : o
            ? { x: o.x, y: o.y }
            : { x: p.x + Math.cos(p.angle) * 4, y: p.y + Math.sin(p.angle) * 4 };
    cmd('wrath', q.x, q.y);
  }
  addEventListener('keydown', e => {
    if (
      e.key.toLowerCase() === 'u' &&
      !e.repeat &&
      !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) &&
      !document.querySelector('dialog[open]')
    )
      release();
  });
  function chartHunt(ctx) {
    const q = s.sighting,
      b = boss();
    if (!q || !b || b === p || q.id !== b.id || q.z < 0 !== p.z < 0) return '';
    const r = 2.6 + Math.sin(performance.now() / 260) * 0.3;
    ctx.save();
    ctx.strokeStyle = '#ffd05a';
    ctx.fillStyle = '#ffb83a44';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.arc(q.x, q.y, r, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff2c0';
    ctx.font = 'bold 2.6px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('☀', q.x, q.y);
    ctx.restore();
  }
  function huntLine() {
    const b = boss();
    return !b
      ? ''
      : b === p
        ? '☀ The whole city is hunting you'
        : '☀ ' +
          b.name +
          ' · near ' +
          (s.sighting?.district || '?') +
          (s.sun ? ' · ' + Math.floor(b.light) + ' light' : ' · ' + potOf(b) + 'g');
  }

  // ---------------------------------------------------------------- bounty into the bank, items into the vault
  async function pay() {
    if (
      owing ||
      LAN ||
      !(L.owed > 0) ||
      !bankReady ||
      bankBusy ||
      (typeof pendingTransfer !== 'undefined' && pendingTransfer)
    )
      return;
    owing = true;
    const n = L.owed;
    L.owed = 0;
    save();
    try {
      if (!(await transact({ type: 'deposit', amount: n })) && !pendingTransfer) {
        L.owed += n;
        save();
      }
    } finally {
      owing = false;
    }
  }
  function vaultTick() {
    if (LAN || !counted()) return;
    if (p.outbox?.length) {
      for (const id of p.outbox) {
        putItem(id);
        if (C.gearFind(id)?.rarity === 4) grant('keep');
      }
      p.outbox = [];
      save();
      gearHall();
    }
    if (recall && (p.gearBag?.includes(recall.id) || s.time > recall.until)) {
      if (!p.gearBag?.includes(recall.id)) {
        putItem(recall.id);
        save();
      }
      recall = null;
      gearHall();
    }
  }
  const gateNote = q => {
    const n = C.gearGate?.[q.rarity] || 1;
    return p.level < n ? 'Awakens at level ' + n : '';
  };
  function gearLine(q, note, label, fn, off) {
    const line = el('div', 'line'),
      text = el('div'),
      b = btn(label, fn);
    line.style.setProperty('--rarity', C.gearColors[q.rarity]);
    b.disabled = !!off;
    add(
      text,
      el('b', '', q.name),
      el(
        'small',
        '',
        C.gearRarities[q.rarity] +
          (q.rarity === 4 && C.powers?.[q.id] ? ' · ' + C.powers[q.id][0] : ' · ' + gearStat(q)),
      ),
      note ? el('small', '', note) : '',
    );
    return add(line, gearIcon(q, 42), text, b);
  }
  // A card in the shop says one thing: wearing, in your bag, its price, or too expensive.
  function stockLine(q) {
    const price = C.gearPrice[q.rarity],
      have = p.gearBag?.includes(q.id),
      worn = have && C.gearItem(p, q.slot) === q,
      block = C.gearBlock(s, p),
      fight = p.combatUntil > s.time,
      asleep = have && C.gearAsleep(s, p, q),
      short = !have && p.gold < price;
    const state = worn
      ? 'Wearing'
      : have
        ? asleep
          ? 'In your bag · ' + gateNote(q).toLowerCase()
          : block
            ? 'In your bag · ' + block.toLowerCase()
            : 'In your bag · tap to wear'
        : [
            short ? 'Too expensive · ' + (price - p.gold) + 'g short' : fight ? 'Leave combat to buy' : '',
            gateNote(q),
          ]
            .filter(Boolean)
            .join(' · ');
    const line = gearLine(
      q,
      state,
      worn ? 'Wearing' : have ? 'Wear' : price + 'g',
      () => cmd('gear', have ? 'equip' : 'buy', q.id),
      worn || (have ? !!block || asleep : short || fight),
    );
    if (!worn) add(line.children[1], el('small', 'swap', gearSwap(q)));
    return line;
  }
  // Loot you carry: tap the row to wear it, the button sells it.
  // Selling what you wear asks once more, and a quick second tap never sells the item that slides into its place.
  let sellAsk = null,
    soldAt = 0;
  function sell(q, worn) {
    const now = performance.now();
    if (now - soldAt < 700) return;
    if (worn && !(sellAsk?.id === q.id && now < sellAsk.end)) {
      sellAsk = { id: q.id, end: now + 3000 };
      soldAt = now - 400;
      trayKey = shopKey = '';
      setTimeout(() => (trayKey = shopKey = ''), 3050);
      return;
    }
    sellAsk = null;
    soldAt = now;
    cmd('gear', 'sell', q.id);
  }
  function lootLine(q) {
    const worn = C.gearItem(p, q.slot) === q,
      asleep = C.gearAsleep(s, p, q),
      block = C.gearBlock(s, p),
      ready = !worn && !asleep && !block;
    const line = gearLine(
      q,
      worn
        ? 'Wearing'
        : asleep
          ? 'In your bag · ' + gateNote(q).toLowerCase()
          : block
            ? 'In your bag · ' + block.toLowerCase()
            : 'In your bag · tap to wear',
      (worn && sellAsk?.id === q.id && performance.now() < sellAsk.end ? 'Sure? +' : 'Sell +') +
        C.gearSalvage[q.rarity] +
        'g',
      () => sell(q, worn),
      p.combatUntil > s.time,
    );
    if (!worn) add(line.children[1], el('small', 'swap', gearSwap(q)));
    if (ready)
      line.onclick = e => {
        if (!e.target.closest('button')) cmd('gear', 'equip', q.id);
      };
    return line;
  }
  function wornRow(box) {
    box.hidden = !C.gearEnabled(s, p);
    if (box.hidden) return box;
    const head = el('div', 'wearHead'),
      row = el('div', 'gearSlots');
    add(
      head,
      el('b', '', 'Wearing now'),
      el('span', '', C.gearBlock(s, p) || 'Tap Wear, or an item in your bag.'),
    );
    row.append(...wearChips());
    box.replaceChildren(head, row);
    return box;
  }
  function gearShop(box, market) {
    const stock = [...(C.relicStock?.(s, market) || []), ...(C.gearStock?.(s, market) || [])].filter(
      q => q.c == null || q.c === p.c,
    );
    box.replaceChildren();
    if (box === tray) box.append(wornRow(el('div', 'wearNow')));
    else wornRow(hallWorn);
    if (!stock.length) return;
    if (p.runes) {
      const n = C.potions(p),
        line = el('div', 'line'),
        text = el('div'),
        b = btn(C.potion.price + 'g', () => cmd('potion', 'buy'));
      line.style.setProperty('--rarity', '#55aaff');
      b.disabled = n >= C.potion.most || p.gold < C.potion.price;
      add(
        text,
        el('b', '', 'Mana Potion · ' + n + ' of ' + C.potion.most),
        el('small', '', 'Drink it yourself, also in a fight: +' + C.potion.share * 100 + '% mana.'),
      );
      const pic =
        typeof RUNEART !== 'undefined' && RUNEART.has('mana') ? RUNEART.icon('mana', 42) : el('span');
      pic.style.cssText += ';position:static;border-radius:50%';
      add(box, add(line, pic, text, b));
    }
    add(box, el('h3', '', 'Weapons, shields and relics'));
    for (const q of stock) add(box, stockLine(q));
    const loot = (p.gearBag || [])
      .filter(id => !C.isForged(p, id) && !p.recalled?.includes(id))
      .map(C.gearFind)
      .filter(q => q?.rarity);
    if (loot.length) {
      add(box, el('h3', '', 'Sell what you found'));
      for (const q of loot) add(box, lootLine(q));
    }
    add(box, el('small', '', 'Bought gear is lost when you die, unless you put it in the vault first.'));
  }
  const shopGear = el('div', 'gearVault'),
    vaultGear = el('div', 'gearVault'),
    tray = el('div', 'gearVault glass');
  tray.id = 'gearTray';
  tray.hidden = true;
  const hallWorn = el('div', 'wearNow');
  hallWorn.hidden = true;
  $('shopPane').prepend(hallWorn);
  $('shopPane').append(shopGear);
  $('bankTools').append(vaultGear);
  $('market').insertBefore(tray, $('trays'));
  let shopKey = '',
    trayKey = '',
    vaultKey2 = '';
  function gearHall() {
    vaultKey2 = '';
    shopKey = '';
  }
  // The street shop sits exactly between the stick and the buttons, so a price is never under a thumb button.
  let traySeat = '';
  function seatTray() {
    const box = $('market'),
      low = innerHeight <= 510,
      seat = low && document.body.dataset.built === 'yes';
    let key = '';
    if (seat) {
      const j = $('joy').getBoundingClientRect(),
        left = document.body.dataset.left === 'yes';
      let a = left ? 8 : j.width ? j.right + 8 : 8,
        b = left ? (j.width ? j.left - 8 : innerWidth - 8) : innerWidth - 8;
      for (const e of document.querySelectorAll('#pad button')) {
        const q = e.getBoundingClientRect();
        if (!q.width) continue;
        if (left) a = Math.max(a, q.right + 8);
        else b = Math.min(b, q.left - 8);
      }
      if (b - a >= 230) key = [Math.round((a + b) / 2), Math.round(Math.min(420, b - a))].join();
    }
    if (key === traySeat) return;
    traySeat = key;
    const [x, w] = key.split(',');
    if (key) {
      box.style.setProperty('left', x + 'px', 'important');
      tray.style.width = tray.style.maxWidth = w + 'px';
    } else {
      box.style.removeProperty('left');
      tray.style.width = tray.style.maxWidth = '';
    }
  }
  function shops() {
    const m = C.marketAt(s, p),
      k = () =>
        [
          m?.name,
          p.gold,
          p.level,
          p.gearBag?.join(),
          C.gearStock?.(s, m || { name: '' })
            .map(q => q.id)
            .join(),
          C.relicStock?.(s, m || { name: '' })
            .map(q => q.id)
            .join(),
          p.combatUntil > s.time,
          C.potions(p),
          p.gear?.relic,
          p.gear?.weapon,
          p.gear?.shield,
          p.asleep?.join(),
          C.gearBlock(s, p),
          p.c,
        ].join('/');
    const street = m && !C.inHall(p) && shopping && !s.duel;
    tray.hidden = !street;
    if (street) seatTray();
    else if (traySeat) {
      traySeat = '';
      $('market').style.removeProperty('left');
    }
    if (street) {
      const q = k();
      if (q !== trayKey) {
        trayKey = q;
        gearShop(tray, m);
      }
    } else trayKey = '';
    if ($('commons').open && C.inHall(p)) {
      if (hallView === 0) {
        const q = k();
        if (q !== shopKey) {
          shopKey = q;
          gearShop(shopGear, m);
        }
      }
      if (hallView === 1 && !LAN) {
        const q = [items().join(), p.gearBag?.join(), p.stashed?.join(), s.trial, p.level, !!recall].join(
          '/',
        );
        if (q !== vaultKey2) {
          vaultKey2 = q;
          paintVault();
        }
      }
    }
  }
  function paintVault() {
    vaultGear.replaceChildren(el('h3', '', 'Item vault · ' + items().length + ' of ' + VAULT));
    if (s.trial) {
      add(vaultGear, el('p', '', 'Closed during a trial.'));
      return;
    }
    const by = id => C.gearFind(id),
      stashed = p.stashed || [];
    add(
      vaultGear,
      el('p', '', 'Items here survive your death. You can store one item of each rarity per life.'),
    );
    items().forEach((id, i) => {
      const q = by(id);
      if (!q) return;
      const other = q.c != null && q.c !== p.c,
        have = p.gearBag?.includes(id);
      add(
        vaultGear,
        gearLine(
          q,
          other ? 'For your ' + C.classes[q.c].name : have ? 'You already carry this' : gateNote(q),
          'Take',
          () => {
            if (recall || !takeItem(id)) {
              gearHall();
              return;
            }
            recall = { id, until: s.time + 1.5 };
            cmd('gear', 'recall', id);
            gearHall();
          },
          other || have || recall,
        ),
      );
    });
    const own = (p.gearBag || [])
      .filter(id => !C.isForged(p, id))
      .map(by)
      .filter(Boolean);
    if (own.length) add(vaultGear, el('h3', '', 'On you'));
    for (const q of own) {
      const used = stashed.includes(q.rarity);
      add(
        vaultGear,
        gearLine(
          q,
          used
            ? 'You already stored ' +
                (q.rarity === 1 || q.rarity === 3 ? 'an ' : 'a ') +
                C.gearRarities[q.rarity] +
                ' item this life'
            : '',
          'Store',
          () => cmd('gear', 'stash', q.id),
          used || items().length >= VAULT,
        ),
      );
    }
    if (!items().length && !own.length)
      add(vaultGear, el('p', '', 'Find or buy gear first. Your own weapon stays with you.'));
  }

  // ---------------------------------------------------------------- Ascension trial: try both sides, nothing counts
  const trialBox = el('div');
  trialBox.id = 'trialConfig';
  trialBox.hidden = true;
  const role = el('select'),
    foe = el('select'),
    power = el('select');
  ['Be the Ascended', 'Hunt the Ascended'].forEach(t => role.append(el('option', '', t)));
  C.classes.forEach(a => foe.append(el('option', '', 'Against a ' + a.name)));
  [25, 40, 50, 75, 100]
    .map((n, i) => rankName[i + 1] + ' · ' + n + ' kills')
    .forEach(t => power.append(el('option', '', t)));
  role.setAttribute('aria-label', 'Your side');
  foe.setAttribute('aria-label', 'Ascended class');
  power.setAttribute('aria-label', 'Rank');
  role.onchange = () => {
    trialRole = role.selectedIndex;
    foe.hidden = trialRole === 0;
  };
  foe.hidden = true;
  add(
    trialBox,
    role,
    foe,
    power,
    el('p', '', 'Try both sides of the hunt right away. Nothing here counts for your records or bank.'),
  );
  $('config').after(trialBox);
  function trial() {
    s.trial = true;
    s.botMode = city?.botMode || 'Mixed';
    trialRole = role.selectedIndex;
    const kills = [25, 40, 50, 75, 100][power.selectedIndex];
    if (trialRole === 0) {
      levelUp(p, 1);
      Object.assign(p, { x: 19.5, y: 14.5, z: 0 });
      C.ordain(s, p, kills);
      p.hp = C.maxHP(p);
      p.mp = C.maxMP(p);
    } else {
      levelUp(p, 4);
      p.choices = 3;
      const b = s.players.filter(a => a.bot && a.c === foe.selectedIndex)[0];
      C.ordain(s, b, kills);
      b.hp = C.maxHP(b);
      const q = [
        [8.5, 16.5],
        [14.5, 14.5],
        [20.5, 15.5],
      ]
        .map(([x, y]) => ({ x, y, z: 0 }))
        .find(q => C.open(s, q) && !C.safe(q));
      if (q) Object.assign(p, q);
    }
    p.hp = C.maxHP(p);
  }
  function menu() {
    trialBox.hidden = mode !== 3;
    if (playing || mode || LAN || !city) return;
    const b = city.players.filter(a => a.hp > 0 && a.ascended).sort((a, b) => b.kills - a.kills)[0];
    if (b)
      $('rival').textContent =
        '☀ ' +
        b.name +
        ' has Ascended with ' +
        b.kills +
        ' kills · Bounty ' +
        potOf(b) +
        'g · Enter to join the hunt';
  }

  // ---------------------------------------------------------------- frame hook, called from play.js
  let slow = 0;
  function frame(t) {
    const world = playing ? s : LAN ? null : city;
    if (world) omens(world);
    if (playing && city && city !== s && !LAN) omens(city);
    if (playing) {
      if (run && run.life !== p.life && LAN) start();
      p.title = L.title;
      p.rays = rays();
      hunt();
      showOmen();
      nextDeed();
      if (t - slow > 90) {
        slow = t;
        tally();
        vaultTick();
        shops();
        pay();
      }
    } else if (t - slow > 500) {
      slow = t;
      menu();
      pay();
      nextDeed();
      ceremony = [];
    }
    if (typeof SOUND !== 'undefined') SOUND.frame(playing ? s : null, p);
  }
  addEventListener('pagehide', () => {
    if (playing) save();
  });
  addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const v = JSON.parse(e.newValue);
      if (v?.v === 1 && !playing) Object.assign(L, v);
    } catch {}
  });
  if (L.items?.length) {
    if (!items().length) L.items.forEach(putItem);
    L.items = [];
  }
  judge();
  fresh = [];
  deedQueue = [];
  deedBox.hidden = true;
  save();
  return {
    save,
    toast: (small, big, line) => toastDeed(['', big, line], small),
    settle,
    start,
    finished,
    frame,
    trial,
    chart: chartHunt,
    huntLine,
    open,
    emblem,
    rankName,
    get data() {
      return L;
    },
    gateNote,
    get role() {
      return trialRole;
    },
  };
})();
