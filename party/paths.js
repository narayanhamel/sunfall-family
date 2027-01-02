'use strict';
// PATHS v15: saved lives, outfits, what defeated you, city statistics and the patch notes.
const PATHS = (() => {
  const VERSION = '64 party 0.24',
    L = LEGACY.data,
    make = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    },
    put = (parent, ...kids) => {
      parent.append(...kids);
      return parent;
    };
  const LIVES = 'sunfall.lives.1',
    AUTO = 'sunfall.auto.1',
    OLD = 'sunfall.safety.1',
    TAB = (() => {
      const fresh = Math.random().toString(36).slice(2, 10);
      try {
        const k = 'sunfall.tab',
          v = sessionStorage.getItem(k) || fresh;
        sessionStorage.setItem(k, v);
        return v;
      } catch {
        return fresh;
      }
    })();
  // Two places per class: the life you play (auto, written all the time) and one you put aside (lives).
  // Always read fresh, so two open tabs cannot both continue one.
  const three = (key, ok) => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      if (Array.isArray(v) && v.length === 3) return v.map((q, c) => (q && ok(q, c) ? q : null));
    } catch {}
    return [null, null, null];
  };
  const sound1 = (q, c) => q.c === c && q.level > 0 && q.kills >= 0;
  function lives() {
    return three(LIVES, sound1);
  }
  function autos() {
    return three(AUTO, (q, c) => q.copy && sound1(q.copy, c));
  }
  function putAuto(c, q, urgent) {
    const all = autos();
    all[c] = q;
    try {
      localStorage.setItem(AUTO, JSON.stringify(all));
      touched(c, urgent);
      return true;
    } catch {
      return false;
    }
  }
  const touched = (c, urgent) => {
    if (typeof SAVES !== 'undefined') SAVES.touch('life-' + c, urgent);
  };
  function putLife(copy) {
    const q = lives();
    q[copy.c] = copy;
    try {
      localStorage.setItem(LIVES, JSON.stringify(q));
      touched(copy.c, true);
      return true;
    } catch {
      return false;
    }
  }
  function takeLife(c) {
    const q = lives(),
      copy = q[c];
    if (!copy) return null;
    q[c] = null;
    try {
      localStorage.setItem(LIVES, JSON.stringify(q));
      touched(c, true);
      return copy;
    } catch {
      return null;
    }
  }
  L.wear ??= ['', '', ''];
  L.owned ??= {};
  L.notes ??= '';
  const css = make('style');
  css.textContent = `
#catchUp{position:fixed;inset:0;z-index:60;background:#07101ae0;color:#ffe9bd;display:grid;place-content:center;gap:6px;text-align:center}#catchUp[hidden]{display:none}#catchUp b{font:26px Georgia,serif}#catchUp span{font-size:15px;font-weight:400;color:#d9e0dd}#saveState{margin:8px auto 0;font-size:12px;color:#a9bcc4;text-align:center}
#lifeDialog,#notes{width:min(440px,94vw);max-width:none;max-height:92dvh;padding:18px;box-sizing:border-box;border:1px solid #977749;border-radius:12px;color:#eff5fa;background:radial-gradient(ellipse at 30% 0%,#1d3340,#0a1422 68%);font-size:15px;line-height:1.45}
#lifeDialog h2,#notes h2{margin:0 0 8px;font:26px Georgia,serif;color:#ffebbe}#lifeDialog p{margin:0 0 12px}#lifeDialog button{display:block;width:100%;min-height:48px;margin-top:8px;text-align:left;padding:9px 14px}#lifeDialog button small{display:block;font-size:12px;opacity:.85;text-transform:none;letter-spacing:0;font-weight:400}
#notes{width:min(560px,94vw);padding:0}#notes header{position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:#0a1620;border-bottom:1px solid #e6ba7455}#notes header h2{margin:0}#notes .body{padding:4px 20px 22px}#notes h3{margin:18px 0 4px;font:20px Georgia,serif;color:#f5d399}#notes ul{margin:0;padding-left:20px}#notes li{margin:5px 0}#notes button{min-height:42px}
.savedLife{width:min(440px,94%);margin:9px auto;padding:10px 14px;min-height:52px;display:block;color:#ffe9bd;background:linear-gradient(100deg,#4a371c,#182c37);border:1px solid #deb26e;text-align:left;text-transform:none;letter-spacing:0}#savedLife b{display:block;font:18px Georgia,serif}#savedLife small{font-size:12px;text-transform:none!important;letter-spacing:0!important;font-weight:400;color:#d9d2bd}#savedLife[hidden]{display:none}
.fitGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px}.fitGrid button{display:block;padding:8px;text-align:center;min-height:0;color:#eaf0ef;background:#ffffff08;border:1px solid #ffffff1c;text-transform:none;letter-spacing:0}.fitGrid button.on{border-color:#ffd37a;background:#4a371c88}.fitGrid button.shut canvas{filter:brightness(.35) saturate(.4)}.fitGrid canvas{position:static!important;inset:auto!important;width:104px!important;height:104px!important;display:block;margin:auto;pointer-events:none}.fitGrid b{display:block;font:16px Georgia,serif;color:#ffe2a6}.fitGrid span{display:block;font-size:11.5px;line-height:1.3;color:#b7c6cc;font-weight:400}
.fitTabs{display:flex;gap:6px;margin:0 0 8px}.fitTabs button[aria-pressed=true]{background:#e6ba74;color:#221507}
#cityStats{margin:12px 0;font-size:13px;width:100%;border-collapse:collapse}#cityStats th{font-weight:600;color:#e8c98f;text-align:right;padding:4px}#cityStats td{text-align:right;padding:4px;border-top:1px solid #ffffff18;font-variant-numeric:tabular-nums}#cityStats :is(th,td):first-child{text-align:left}
#fallen{width:min(440px,94%);margin:0 auto 10px;padding:9px 12px;box-sizing:border-box;border-radius:9px;background:#1c1216d9;border:1px solid #b9614f88;font-size:14px;color:#ffe2d6;text-align:center}#fallen[hidden]{display:none}#recap table{margin:6px auto 0;border-collapse:collapse;font-size:13px;width:min(380px,100%)}#recap td{padding:3px 6px;text-align:left;border-top:1px solid #ffffff18}#recap td:last-child{text-align:right;color:#ffb59b}
.newDot::after{content:' ●';color:#ffcf62}`;
  document.head.append(css);
  const fallen = make('div');
  fallen.id = 'fallen';
  fallen.hidden = true;
  $('title').after(fallen);
  const again = btn('Play again', () => {
    again.hidden = true;
    $('enter').click();
  });
  again.id = 'againNow';
  again.className = 'brass';
  again.hidden = true;
  $('title').after(again);
  const life = make('dialog'),
    notes = make('dialog'),
    saved = btn('', () => resume());
  life.id = 'lifeDialog';
  notes.id = 'notes';
  saved.id = 'savedLife';
  saved.hidden = true;
  life.setAttribute('aria-label', 'Your life');
  notes.setAttribute('aria-label', 'Patch notes');
  document.body.append(life, notes);
  ($('buildBar') || $('kitBar')).before(saved);
  const offline = () => !LAN && !mode && !s.duel && !s.party && !s.trial && !s.spar;

  // ---------------------------------------------------------------- saving a living character
  const describe = q =>
    C.classes[q.c].name +
    ' · level ' +
    q.level +
    ' · ' +
    q.kills +
    (q.kills === 1 ? ' kill' : ' kills') +
    (q.ascended ? ' · ' + q.ascended.name : '');
  let saveButton = null;
  const fighting = () => Math.ceil(p.combatUntil - s.time);
  function askLeave() {
    const box = [make('h2', '', 'Stop playing?'), make('p', '', describe(p) + ' · ' + p.gold + 'g')];
    const save = (saveButton = btn('', () => {
      if (fighting() > 0) return;
      life.close();
      park();
    }));
    put(save, make('span', '', 'Save and stop'), make('small', '', ''));
    save.className = 'brass';
    const end = btn('', () => {
      if (!end.dataset.sure) {
        end.dataset.sure = 1;
        end.firstChild.textContent = 'Tap again to end this life for good';
        return;
      }
      life.close();
      drop();
      finish();
    });
    put(
      end,
      make('span', '', 'End this life'),
      make('small', '', 'You lose your level, gear and ' + p.gold + 'g on hand.'),
    );
    const stay = btn('Keep playing', () => life.close());
    stay.autofocus = true;
    life.replaceChildren(...box, save, end, stay);
    paintLeave();
    if (!life.open) life.showModal();
    stay.focus();
  }
  function paintLeave() {
    if (!saveButton) return;
    const n = fighting(),
      text =
        n > 0
          ? 'In a fight · ' + n + 's. Leave now and your character stays behind.'
          : 'Continue later, exactly as you are now.';
    saveButton.disabled = n > 0;
    if (saveButton.lastChild.textContent !== text) saveButton.lastChild.textContent = text;
  }
  const worthy = a => a.level >= 2 || a.kills >= 1 || a.gearBag?.length > 0;
  function leave() {
    if (!playing || !offline() || p.hp <= 0 || !worthy(p)) return false;
    askLeave();
    return true;
  }
  // The copy also remembers the spot and how long the fight still lasts, so stopping is never an escape.
  function snapshot(real) {
    const world = real ? s : { ...s, players: [JSON.parse(JSON.stringify(p))] },
      hero = real ? p : world.players[0],
      spot = { x: p.x, y: p.y, z: p.z },
      fight = +Math.max(0, (p.combatUntil || 0) - s.time).toFixed(1);
    const copy = C.park(world, hero, true);
    if (!copy) return null;
    p.soul ??= copy.soul;
    copy.spot = spot;
    copy.fight = fight;
    copy.wall = Date.now();
    return copy;
  }
  let mark = '',
    autoAt = 0,
    mine = null,
    claim = 0;
  function autosave(t, force) {
    if (!playing || !offline() || p.hp <= 0 || p.inMatch || out || !worthy(p)) return;
    const now = [
        p.combatUntil > s.time,
        p.level,
        p.kills,
        p.gold,
        p.gearBag?.join(),
        p.promotion,
        p.ascended?.rank,
      ].join('/'),
      wait = t - autoAt;
    if (!force && (now === mark ? wait < 5000 : wait < 1000)) return;
    try {
      const held = autos()[p.c];
      if (held && p.soul && held.copy.soul === p.soul && held.tab !== TAB)
        return taken('This life continued in another tab');
      if (held && held.copy.soul !== p.soul && mine !== held.copy.soul && !lives()[p.c]) putLife(held.copy);
      const urgent = force || now !== mark;
      mark = now;
      autoAt = t;
      const copy = snapshot(false);
      if (copy) {
        mine = copy.soul;
        claim ||= Date.now();
        putAuto(p.c, { copy, tab: TAB, claim }, urgent);
        LEGACY.save();
        saveCity();
        checkpointAt = t + 6000;
      }
    } catch {}
  }
  function taken(why) {
    mine = null;
    finish(false, true);
    $('title').textContent = why;
  }
  function drop() {
    const held = autos()[p.c];
    if (held && held.copy.soul === p.soul) putAuto(p.c, null, true);
    mine = null;
    mark = '';
  }
  function park() {
    if (fighting() > 0) return;
    LEGACY.settle();
    const hero = p.c,
      copy = snapshot(true);
    if (!copy) return;
    putAuto(hero, { copy, tab: TAB, claim }, true);
    mine = null;
    mark = '';
    finish(false, true);
    $('title').textContent = 'Saved · ' + describe(copy);
    paintMenu(true);
  }
  let returning = null,
    sure = 0;
  function resume(from) {
    if (playing || mode || LAN) return;
    const held = from === 'auto' ? autos()[choice]?.copy : lives()[choice];
    if (!held) {
      paintMenu(true);
      return;
    }
    returning = { from, soul: held.soul, c: choice };
    $('enter').onclick();
  }
  // Called by Enter: puts the saved hero back instead of starting a new life.
  function enter(world) {
    const ask = returning;
    returning = null;
    if (!mode && !LAN && body) {
      if (ask && body.c === choice && autos()[choice]?.copy.soul === body.hero.soul) {
        const q = body;
        body = null;
        claim = Date.now();
        mine = q.hero.soul;
        mark = '';
        putAuto(choice, { ...autos()[choice], tab: TAB, claim }, true);
        return true;
      }
      wait(120);
      watch();
      if (body) rest();
    }
    mark = '';
    mine = null;
    claim = 0;
    if (mode || LAN) return false;
    const held = autos()[choice];
    if (!ask) {
      // A new life beside a living one: that one is put aside. Two at most, never lost without asking.
      if (!held) return false;
      if (lives()[choice] && lives()[choice].soul !== held.copy.soul) {
        if (performance.now() - sure > 6000) {
          sure = performance.now();
          $('title').textContent = 'You already have two living ' + C.classes[choice].name + 's';
          fallen.replaceChildren(
            'Press Enter again to lose: ' + describe(held.copy) + '. Or continue one of them.',
          );
          fallen.hidden = false;
          return null;
        }
      } else putLife(held.copy);
      sure = 0;
      putAuto(choice, null, true);
      return false;
    }
    const copy = ask.from === 'auto' ? held?.copy : lives()[choice];
    if (ask.c !== choice || copy?.soul !== ask.soul) {
      $('title').textContent = 'This life is no longer here';
      paintMenu(true);
      return null;
    }
    let back = null;
    try {
      back = C.unpark(world, me, copy);
    } catch {}
    if (!back) {
      $('title').textContent = 'Could not continue this life. It is still saved.';
      paintMenu(true);
      return null;
    }
    if (ask.from !== 'auto') {
      takeLife(choice);
      if (held && held.copy.soul !== copy.soul) putLife(held.copy);
    }
    const q = copy.spot;
    if (q && [q.x, q.y, q.z].every(Number.isFinite) && C.open(world, q))
      Object.assign(back, { x: q.x, y: q.y, z: q.z });
    if (copy.fight > 0) {
      back.combatUntil = world.time + Math.min(5, copy.fight);
      stand(world, back, since(copy));
      if (back.hp <= 0) {
        fell(back);
        return null;
      }
    }
    claim = Date.now();
    putAuto(choice, { copy, tab: TAB, claim }, true);
    mine = copy.soul;
    return true;
  }
  const second = btn('', () => resume('lives'));
  second.className = 'savedLife';
  second.hidden = true;
  saved.className = 'savedLife';
  saved.after(second);
  saved.onclick = () => resume('auto');
  function paintMenu(force) {
    const list = !mode && !LAN && !playing ? [autos()[choice]?.copy, lives()[choice]] : [];
    [saved, second].forEach((b, i) => {
      const q = list[i];
      b.hidden = !q || (i === 1 && list[0]?.soul === q.soul);
      if (b.hidden) return;
      const text = describe(q) + ' · ' + q.gold + 'g';
      if (!force && b.dataset.t === text) return;
      b.dataset.t = text;
      b.replaceChildren(
        make('b', '', 'Continue your ' + C.classes[q.c].name),
        make('small', '', text.split(' · ').slice(1).join(' · ')),
      );
    });
  }
  // ---------------------------------------------------------------- the city never waits
  // Nothing runs while the page is closed or hidden. On return the missed time is played after all.
  // Out of combat you are gone the moment you leave. In combat your hero stays, on his own, until the fight is over.
  const TICK = 0.05,
    LONGEST = 120,
    since = copy => Math.max(0, Math.min(LONGEST, (Date.now() - (copy.wall || 0)) / 1000));
  function stand(world, hero, secs) {
    let used = 0;
    while (used < secs && hero.hp > 0 && hero.combatUntil > world.time) {
      C.step(world, TICK, {});
      used += TICK;
    }
    return used;
  }
  let body = null,
    debt = 0,
    out = null;
  const wait = secs => stand(city, body.hero, secs);
  // A hero left behind in a fight, while this page was closed.
  function embody(c) {
    const held = autos()[c],
      copy = held?.copy;
    if (!(copy?.fight > 0) || !held.tab || body || playing) return 0;
    // Perhaps another tab is playing him right now. A living game writes every few seconds.
    if (held.tab !== TAB && Date.now() - copy.wall < 8000) {
      setTimeout(() => embody(c), 8500);
      return 0;
    }
    let hero = null;
    try {
      hero = C.unpark(city, me, copy);
    } catch {}
    if (!hero) return 0;
    const q = copy.spot;
    if (q && [q.x, q.y, q.z].every(Number.isFinite) && C.open(city, q))
      Object.assign(hero, { x: q.x, y: q.y, z: q.z });
    hero.combatUntil = city.time + Math.min(5, copy.fight);
    body = { c, hero };
    const used = wait(since(copy));
    watch();
    return used;
  }
  function rest() {
    const { c, hero } = body,
      spot = { x: hero.x, y: hero.y, z: hero.z },
      copy = C.park(city, hero, true);
    body = null;
    if (!copy) return;
    Object.assign(copy, { spot, fight: 0, wall: Date.now() });
    putAuto(c, { copy, tab: TAB, claim: autos()[c]?.claim || 0 }, true);
    paintMenu(true);
  }
  function watch() {
    if (!body) return;
    const a = body.hero;
    if (a.hp <= 0) {
      body = null;
      fell(a);
      C.leave(city, me);
      saveCity();
    } else if (a.combatUntil <= city.time) rest();
  }
  // Died without you: the same end as any other life.
  function fell(a) {
    putAuto(a.c, null, true);
    mine = null;
    mark = '';
    L.runs++;
    L.streak = Math.max(L.streak, a.kills);
    if (a.kills >= 5) {
      L.hall.push({
        k: a.kills,
        n: a.name,
        c: a.c,
        r: a.ascended?.rank || 0,
        d: new Date().toISOString().slice(0, 10),
      });
      L.hall.sort((x, y) => y.k - x.k);
      L.hall.length = Math.min(10, L.hall.length);
    }
    LEGACY.save();
    if (a.killerId != null) grudge = { id: a.killerId, born: a.killerBorn, name: a.killer };
    $('title').textContent = 'Your ' + C.classes[a.c].name + ' fell while you were away';
    fallen.replaceChildren(
      (a.slain?.by ? 'Defeated by ' + a.slain.by + ' with ' + a.slain.spell + '. ' : '') +
        'Level ' +
        a.level +
        ' · ' +
        a.kills +
        (a.kills === 1 ? ' kill' : ' kills') +
        '. You left in the middle of a fight.',
    );
    fallen.hidden = false;
    paintMenu(true);
  }
  const veil = make('div');
  veil.id = 'catchUp';
  veil.hidden = true;
  veil.append(make('b', '', 'The city went on without you'), make('span', '', 'Catching up…'));
  document.body.append(veil);
  // Called when more than a moment passed between two frames.
  function missed(secs) {
    if (mode || LAN) return;
    if (!playing) {
      if (body) {
        const used = wait(secs);
        watch();
        secs -= used;
      }
      debt = Math.min(600, debt + Math.max(0, secs));
      return;
    }
    if (!offline() || p.hp <= 0) return;
    if (out) {
      out.left += secs;
      return;
    }
    const used = p.combatUntil > s.time ? stand(s, p, Math.min(LONGEST, secs)) : 0;
    clear();
    if (p.hp <= 0) {
      absent = true;
      return;
    }
    if (secs - used < 2 || p.combatUntil > s.time) return;
    C.leave(s, me, { parked: true });
    out = { left: Math.min(600, secs - used), until: performance.now() + 3500, away: secs };
    veil.hidden = false;
  }
  let absent = false;
  function catchUp() {
    const now = performance.now(),
      stop = now + (out ? 40 : 7);
    if (out) {
      while (out.left > 0 && performance.now() < stop) {
        C.step(s, TICK, {});
        out.left -= TICK;
      }
      if (out.left <= 0 || performance.now() > out.until) {
        s.players.push(p);
        p.note =
          'You were away ' +
          (out.away < 90 ? Math.round(out.away) + ' seconds' : Math.round(out.away / 60) + ' minutes');
        p.until = s.time + 3;
        out = null;
        veil.hidden = true;
      }
    } else if (debt > 0 && !playing && !mode)
      while (debt > 0 && performance.now() < stop) {
        C.step(city, TICK, {});
        debt -= TICK;
      }
  }
  function away() {
    if (playing && !out) autosave(performance.now(), true);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) away();
  });
  addEventListener('pagehide', away);
  // Safety copies from before v19.
  try {
    const all = JSON.parse(localStorage.getItem(OLD) || 'null');
    localStorage.removeItem(OLD);
    for (const q of Object.values(all || {}))
      if (q && [0, 1, 2].includes(q.c) && sound1(q, q.c) && !autos()[q.c]) putAuto(q.c, { copy: q, tab: '' });
  } catch {}
  if (!LAN && city)
    for (const c of [0, 1, 2])
      try {
        cityAt += embody(c) * 1000;
      } catch {}

  // ---------------------------------------------------------------- outfits
  const PRICE = 1500,
    fits = () => (typeof OUTFITS === 'undefined' ? [] : OUTFITS.list);
  const bought = id => typeof HOME !== 'undefined' && HOME.owns(id);
  const rule = {
    dawn: ['For playing in the early days', () => true],
    eternal: ['Ascend with all three classes', () => L.asc.every(n => n > 0)],
    deathless: ['Reach 100 kills in one life', () => L.streak >= 100],
    godslayer: ['Slay 10 gods in Last Light', () => L.falls >= 3 || bought('godslayer')],
    prince: [PRICE + 'g from your bank, or 150 light', () => !!L.owned.prince || bought('prince')],
    frost: ['75 light in the Last Light shop', () => bought('frost')],
    forged: ['100 light in the Last Light shop', () => bought('forged')],
  };
  // The three level sets belong to the hero who reached the level.
  for (const [id, n] of [
    ['torchbearer', 10],
    ['sunborn', 20],
    ['daystar', 30],
  ])
    rule[id] = [
      'Hero level ' + n + ' in Last Light',
      c => typeof LIGHT !== 'undefined' && LIGHT.level(c) >= n,
    ];
  const open = (id, c = choice) => !id || !!rule[id]?.[1](c);
  const worn = c => (open(L.wear[c], c) ? L.wear[c] : '');
  let fitClass = 0;
  function outfits() {
    const box = make('div', 'outfits');
    if (!fits().length) return box;
    const tabs = make('div', 'fitTabs'),
      grid = make('div', 'fitGrid'),
      note = make('p', '', 'Looks only, no extra power. You still show the weapon you really carry.');
    const paint = () => {
      tabs.replaceChildren(
        ...C.classes.map((a, i) => {
          const b = btn(a.name, () => {
            fitClass = i;
            paint();
          });
          b.setAttribute('aria-pressed', i === fitClass);
          return b;
        }),
      );
      grid.replaceChildren();
      for (const q of [{ id: '', name: 'Original' }, ...fits()]) {
        const free = open(q.id, fitClass),
          b = btn('', () => pick(q.id)),
          art = make('canvas');
        art.width = art.height = 256;
        try {
          outfitPortrait(art, {
            id: 900 + fitClass,
            c: fitClass,
            level: 8,
            training: true,
            gear: {
              weapon: ['daybreak-focus', 'dawnbringer', 'sunpiercer-focus'][fitClass],
              shield: 'guard-4',
            },
            outfit: q.id || undefined,
          });
        } catch {}
        b.classList.toggle('shut', !free);
        b.classList.toggle('on', L.wear[fitClass] === q.id);
        put(
          b,
          art,
          make('b', '', q.name),
          make('span', '', free ? (L.wear[fitClass] === q.id ? 'Wearing' : 'Tap to wear') : rule[q.id][0]),
        );
        grid.append(b);
      }
    };
    async function pick(id) {
      if (open(id, fitClass)) {
        L.wear[fitClass] = id;
        LEGACY.save();
        paint();
        refreshPortraits();
        return;
      }
      if (id !== 'prince') return;
      if (account?.gold < PRICE || !bankReady) {
        note.textContent =
          'You have ' + (account?.gold || 0) + 'g in your bank. This outfit costs ' + PRICE + 'g.';
        return;
      }
      if (!note.dataset.sure) {
        note.dataset.sure = 1;
        note.textContent = 'Tap again to buy Merchant Prince for ' + PRICE + 'g.';
        return;
      }
      delete note.dataset.sure;
      if (await transact({ type: 'withdraw', amount: PRICE })) {
        L.owned.prince = 1;
        L.wear[fitClass] = 'prince';
        LEGACY.save();
        note.textContent = 'Merchant Prince is yours, for every class.';
      } else note.textContent = 'The bank could not confirm this. Try again.';
      paint();
    }
    fitClass = choice;
    paint();
    if (typeof OUTFITS !== 'undefined') {
      OUTFITS.waiting.clear();
      OUTFITS.waiting.add(() => {
        if (box.isConnected) paint();
      });
    }
    return put(box, make('h3', '', 'Outfits'), note, tabs, grid);
  }

  // ---------------------------------------------------------------- what defeated you
  function recap() {
    if (mine) drop();
    again.hidden = !!mode || LAN;
    again.textContent = 'Play again · ' + C.classes[p.c].name;
    const list = (p.wounds || [])
      .slice()
      .sort((a, b) => b.n - a.n)
      .slice(0, 3);
    if (!list.length) return;
    const box = $('recap') || make('div');
    box.id = 'recap';
    box.replaceChildren();
    put(
      box,
      make('div', '', p.slain?.by ? 'Defeated by ' + p.slain.by + ' with ' + p.slain.spell : 'What hit you'),
    );
    if (absent) {
      put(box, make('div', '', 'You left in the middle of a fight.'));
      absent = false;
    }
    const table = make('table');
    for (const h of list)
      table.append(
        put(make('tr'), make('td', '', h.by), make('td', '', h.spell), make('td', '', '−' + Math.round(h.n))),
      );
    put(box, table);
    fallen.replaceChildren(box);
    fallen.hidden = false;
  }

  // ---------------------------------------------------------------- statistics of this city
  const table = make('table');
  table.id = 'cityStats';
  $('ranks').before(table);
  function stats() {
    if (!$('board').open || !city?.tally) return;
    table.replaceChildren(
      put(
        make('tr'),
        ...['Class', 'Kills', 'Deaths', 'K/D', 'Average life', 'Best'].map(t => make('th', '', t)),
      ),
    );
    city.tally.forEach((q, c) =>
      table.append(
        put(
          make('tr'),
          ...[
            C.classes[c].name,
            q.kills,
            q.deaths,
            q.deaths ? (q.kills / q.deaths).toFixed(2) : '–',
            q.deaths ? Math.round(q.secs / q.deaths) + 's' : '–',
            q.best,
          ].map(t => make('td', '', t)),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------- patch notes
  const news = [
    [
      'v64 First Light',
      [
        'New players start with a one-minute tutorial: gather 25 light, become a god and crush a few weak bots. Nothing of it counts, and you can skip it.',
        'The "?" on the hero page is now a full guide. You can also play the tutorial again from there.',
        'New players start with a ready-made build that works.',
      ],
    ],
    [
      'v63 Your Graphics',
      [
        'Settings has one clear choice now: Graphics (Auto, High, Medium, Low) and Pictures per second (Auto, 30, 60, Max).',
        'Low and Medium are lighter than before: smaller explosions, fewer sparks, less glow.',
        'On Auto a phone plays at Medium or Low with 60 pictures a second. A strong tablet or computer keeps High and its full speed.',
      ],
    ],
    [
      'v62.7 Over the Bridge',
      [
        'Bots no longer get stuck at the stairs on the roof of City Hall. They may not enter City Hall, so they now leave over the bridge to the Trade house.',
      ],
    ],
    [
      'v62.6 Light Brush',
      [
        'Up in the city the game paints up to half as much per picture, and it looks the same. You notice it most on large tablets, near the water and on the roofs.',
      ],
    ],
    [
      'v62.5 Keep It Sharp',
      [
        'The automatic picture quality was too strict on fast screens. It could push a strong tablet down to low quality and 30 pictures a second. Now it only draws less when that really helps.',
      ],
    ],
    [
      'v62.4 Take the Stairs',
      ['Nobody can drop off the edge of a roof any more, bots included. Down goes by the stairs.'],
    ],
    [
      'v62.3 Full Speed',
      ['Screens of 120 show 120 pictures a second again. Less work and heat: Effects, 60.'],
    ],
    [
      'v62 Stay Alive',
      [
        'Low on health (below 35%) your healing button lights up green as soon as it is ready. Your health bar turns bright red at the same moment: time to get out.',
        'For new players there is one line on the death card about what went wrong: your heal was still ready, or you fought three or more at once. It stops at hero level 10 or after two hours, and you can switch it in Settings.',
      ],
    ],
    [
      'v61 Up There',
      [
        'You now see people on the roofs and skywalks above you, with their spells and their blows. Their name, health and light stay hidden until you are on the same floor.',
        'The picture adjusts itself: when it stutters, the game draws a bit less decoration. You can also choose it yourself: Settings, Picture.',
        'Big fights cost much less work. On a large tablet and on fast screens small stutters are noticed sooner. The game still runs at 60.',
      ],
    ],
    [
      'v60 No Waiting',
      [
        'No more pause when you go into the sewer for the first time. The whole city is made ready in small pieces from the moment the game opens, while you are in the menu.',
        'The streets, the roofs, the rooms and the skins are prepared the same way. The picture itself did not change.',
      ],
    ],
    [
      'v59 Gods Stand Alone',
      [
        'Relics help you on the way up, not at the top: while you are a god, no relic works, not even Second Wind. So nobody needs one for the leaderboards.',
        'A legendary relic burns up when you become a god. If you are mortal again after that, you wear your normal relic.',
      ],
    ],
    [
      'v58 Relics',
      [
        'Every hero now wears one relic. Choose it on the start screen, next to your runes, or on the card after you die.',
        'Seven normal relics. Second Wind and Rally are free, the others open at hero level 2, 4, 6, 8 and 10. Each is another way to play, not a better one.',
        'Three legendary relics that are really strong: Phoenix Feather, Sun Shard and Everburning Coal. They work for one life.',
        'Earn one with a crazy run: 3 times a god or 15 kills in one life. It waits in your menu until you use it.',
        'Kill somebody who had such a run and you wear a random legendary at once, until you die.',
        'The same rules count for the bots. The card after a death shows it when your killer wore a legendary.',
      ],
    ],
    [
      'v57 Wrapped in Light',
      [
        'The swirls now wind around your hero: behind him, along his sides and across his body. His face stays free.',
        'The two old crystals beside the Mage are gone from the menu and the shop. What you see there is what you wear in the city.',
      ],
    ],
    [
      'v56 Orbits',
      [
        'The yellow glow and the gold rings around heroes are gone. Light now swirls out of your hero instead, more with every time you became a god.',
        'New: orbits, pieces that circle your hero. Cut Glass is yours after your first time as a god, Wickfire and Comets cost light, Split Rubies you earn by slaying 10 gods.',
        'Choose any color you own. Colors come with the sets, and three special ones only for light. Others see your orbit from 10 light, so it never tells how close you are.',
      ],
    ],
    [
      'v55 Sidestep',
      [
        'For new players: if arrows killed you while you ran straight, the card after your fall says so. Nothing changes on the screen during a fight. It stops by itself at hero level 10 or after two hours, and there is a switch in Settings.',
      ],
    ],
    [
      'v54 Your Path',
      [
        'Upgrades during a fight are now a small list at the left edge. The middle of your screen stays free.',
        'New: an upgrade path for every build. Choose in the menu what you want at 5, 10, 15 and 20 light, and it is picked by itself. Leave a step on Ask me and you still choose in the fight.',
      ],
    ],
    [
      'v53.1 Mantles',
      ['New level badges: seven cloaks that get richer as your hero grows, with their own numbers.'],
    ],
    [
      'v53 Growing',
      [
        'Your outfit grows with your light: Veteran at 5, Elite at 10. Radiant at 20 is only on your own screen, so nobody knows how close you are.',
        'When you fall you see the banner of whoever beat you: his outfit, his title, his build and his level.',
        'Three new sets for hero level 10, 20 and 30: Torchbearer, Sunborn and Daystar.',
        'Weapons have looks now. Harbour and Starvault cost light, Oathbreaker is for whoever slays a god.',
      ],
    ],
    [
      'v52 New Wardrobe',
      [
        'Knight and Paladin have new paintings, in all eight sets and in every form, up to the wings of a god. Try them on in the shop.',
      ],
    ],
    [
      'v51 Four Choices',
      [
        'Last Light has four big choices now. At 5 and 15 light one of your runes grows. At 10 light a basic skill changes. At 20 light you take a mastery. They stay until you fall.',
        'No more limit on light. Above 40 it makes a god no stronger, but it counts: there is a leaderboard for the most light as a god.',
        'Two enemies at once no longer halve your healing.',
        'Paladins have a star: Vale. He is elite, and he waits at the edge of the fight.',
      ],
    ],
    [
      'v50 Named Builds',
      [
        'Fifteen ready-made builds with a name, five per hero. One tap picks all three runes. Your own mix still works.',
        'The city uses the same builds, and when somebody kills you, you see which build beat you.',
        'New personalities. Lurkers stay at the edge of the fight and pick people who are alone. Holders stand on the light and let you come.',
      ],
    ],
    [
      'v49 Paladin',
      [
        'Last Light Paladin: Volley now slows. It uses up the marks on your enemy: no marks slow 10%, one mark 25%, two marks 40%.',
        'Stride now breaks roots, freezes and slows. Remedy is a pure heal again.',
        'Paladins of the city save their Volley for two marks.',
      ],
    ],
    [
      'v48 Calm Screen',
      [
        'Your health is one bar with the number in it, and a small ring that shows Second Wind. Menu, map, bag and settings are four small icons beside it. Sound and fullscreen are in settings.',
        'A new god is one line at the top. Arrows to light are small and quiet, and only point at light you can take now.',
        'On a phone the game goes fullscreen and sideways at your first touch. You can turn that off in settings.',
      ],
    ],
    [
      'v47 Last Light First',
      [
        'The game now opens in Last Light. War City and the other modes are kept under Under development, at the bottom of the menu.',
      ],
    ],
    [
      'v46 Tougher Paladin',
      [
        'Last Light Paladin: Remedy costs 16 mana instead of 26, and frees you from roots and freezes, even at full health. New Paladins start with Venom, Mending and Vault. The runes you chose yourself stay.',
        'Knight in Last Light, to try out: once you are in a fight, auto-attack hits the closest enemy in reach. Your aimed runes stay on your own target.',
      ],
    ],
    [
      'v45 Small Steps',
      [
        'Three hero trees of twenty upgrades: Mobility, Defense and Craft. Each one is a small step, and a full tree gives you a small edge. Whoever plays better still wins.',
        'The steps you use in a fight are bigger now: Haste, Charge and Stride, walls, combos, runes and Second Wind.',
        'Your levels and your chosen steps stay as they are. Reset is free.',
      ],
    ],
    [
      'v42 Home',
      [
        'Last Light has its own home: your glowing hero, his level, your runes, your next quest and one big button to play. The game opens where you played last.',
        'Quests: slay gods, gather 100 light, carry 40 as a god, 10 kills during one time as a god, become a god 3 times in one life. They give titles and auras you cannot buy, and skins. Your older games count.',
        'Shop: the light you save by becoming a god buys skins and aura colours. Looks only.',
        'The hero tree and your deeds have their own page.',
        'Frostbound and Sunforged are no longer free: they cost 75 and 100 light.',
      ],
    ],
    [
      'v41 Aura',
      [
        'Every Ascension now stays with your hero as light: a golden glow that grows with each one and changes at 3, 7, 15 and 30 Ascensions. The shards are gone.',
        'See it before you go in: tap your hero level. There you can also switch it off, then nobody sees it.',
        'The light you carry has softer rings instead of rays.',
        'Fixed: the whole screen could turn yellow. A god in the city no longer tints your screen, and broken sparks can no longer spread over it.',
      ],
    ],
    [
      'v40 Hero levels',
      [
        'Every hero has a level in Last Light, from 1 to 20, and you never lose it. Kills, light, gods slain and time as a god give XP.',
        'Each level gives a point for your hero tree: Flight, Stone or Spirit. Small things you choose yourself, never more damage or health.',
        'You can take your points back at any time, for free.',
        'Titles at level 5, 10, 15 and 20.',
        'Your older games already count.',
      ],
    ],
    [
      'v39 Deeds',
      [
        'Last Light counts what you do: your kills in this life stand next to your light, and as a god you see your kills as a god.',
        'After a death: kills, how long you lived, how often and how long you were a god, and how you got your light. Won in fights, from the streets, or taken from others\u2019 fights: are you a Fighter, a Gatherer or a Rat?',
        'Tap the light panel to see everybody\u2019s kills, deaths and time as a god.',
        'Your deeds, before you go in: everything you ever did here and your best life. Your older games count too.',
      ],
    ],
    [
      'v38 Every kill counts',
      [
        'Last Light: every kill gives the killer 1 light at once, also if the fallen carried nothing.',
        'Walk onto stairs and you go up or down, without a button. In every mode.',
        'Tall buildings have separate stairs: a lit one goes up, a dark one goes down.',
        'Sewers, stacked crates and low roof edges still ask for a button.',
      ],
    ],
    [
      'v37 The secret',
      [
        'Last Light: others see your light up to 10. Above that they only see 10+, so you can carry 11 or 24. You always see your own number.',
        'No pillar of light above whoever carries most, and the city no longer announces who reached 15. Only gods are shown.',
        'From 10 light other players could combo you together and you healed less. That is gone for mortals.',
        'When somebody falls with 15 light or more, the city hears how much it was.',
        'The screen after your death fits on a phone, and your run is saved at every death.',
        'Fixed: the game froze when an enemy Mage left a decoy near you. A mistake in a drawing can no longer stop your match.',
        'Fixed: choosing another hero after a death could mix up your buttons.',
      ],
    ],
    [
      'v36 The god Mage',
      [
        'A Mage who becomes a god in Last Light now looks like one: his spark is a small sun, Sunbeam a pillar of light, and his steps, heal and haste shine too. They hit no harder than before.',
        'Every god holds six magic walls instead of three, and they come back twice as fast. A god\u2019s walls are golden.',
        'Every god heals twice as much from his own healing.',
        'In return his first minute blocks 35% damage instead of 45%.',
        'When you die in Last Light you wait 5 seconds instead of 10.',
      ],
    ],
    [
      'v35 Rule the city',
      [
        'Becoming a god now pays, for good: a ray on your hero and 25 light in your bank. Nobody can take them.',
        'A new god is strong for one minute: no light burns and he takes 45% less damage. Then that fades, and the city gets its chance.',
        'The longest reigns are kept on a board, yours and those of the bots.',
        'No god for eight minutes? Then the places give more and more light until somebody rises.',
        'You can see from far away how much somebody carries: a glow, a halo, rays, a blaze. The richest has a pillar of light above him.',
        'Every piece of light rings a little higher. A kill has its own sound again.',
      ],
    ],
    [
      'v34.1 Catch the light',
      [
        'A place no longer has a circle you must hold. It throws out pieces of light that land around it: walk over them before the others do.',
        'You see where a piece will land, so you can be there first.',
        'Bots hunt whoever is wounded and carries much light. Two or three follow him, the rest stays with the light.',
        'After a death you are away for 10 seconds, and bots come back far from the light.',
        'An unused upgrade now glows and pulses.',
        'Your runs now remember their moments, so they can be looked back at.',
      ],
    ],
    [
      'v34 Last Light (test)',
      [
        'New mode in the menu: Last Light. Everyone against everyone, but killing is no longer the point.',
        'The last light comes up in three places that keep moving. Stand there alone to gather it. With an enemy next to you, nobody gets anything.',
        'You carry your light and everybody sees it. At 5, 10, 15 and 20 you choose a small upgrade.',
        'Die, and half of it lies on the ground for anyone. The other half makes the next place brighter.',
        'At 25 light you Ascend. A god burns his light, faster and faster: keep taking places or you are mortal again.',
        'Everyone starts equal: same level, all three runes awake, no gold and no loot. War City has not changed.',
      ],
    ],
    [
      'v33.2 Duel: aim and dodge',
      [
        'A big aim circle around your thumb. A nearly right aim is helped, and helped towards where he will be.',
        'Wider Sunbeam with a shorter wind-up, a bigger and longer Snare. On a rooted enemy a tap is enough.',
        'Dashing out of a big hit just in time counts as a dodge. Hit back right after and your dash returns.',
        'Automatic attacks are halved, aimed hits decide. The sun shard is weaker and easy to see. Easy is really easier.',
      ],
    ],
    [
      'v33 Duel of Skill (test)',
      [
        'New mode in the menu: Skill Duel. Mage against Knight, no items, first to three rounds.',
        'You aim. Big hits are visible first, and can be dodged, blocked, called off or interrupted.',
        'Root first, then your big hits. After it nobody can root or stun you again for three seconds.',
        'The sun shard in the middle: stand still for it and your next big hit is stronger.',
        'The War City has not changed.',
      ],
    ],
    [
      'v32 Clear Start',
      [
        'Bag and shop: always see what you wear, what a swap changes, and change it with one tap.',
        'Five starting points. Safest start puts you away from enemies, so you can flank.',
        'New Effects choice: Light, for older or warm phones.',
        'Names and labels cost far less to draw.',
      ],
    ],
    [
      'v31 Sunrise',
      [
        'New paintings: merchant, trees, stairs, a Temple of Dawn and a Temple of Dusk, 7 skill icons, 6 relics and the six masteries.',
        'Marks now sit in the health bar of your enemy: two gold diamonds, use your skill. No more rings above heads.',
        'An enemy with a red glowing weapon has a combo ready on you. If it lands, you feel it.',
        'Your weapon shines when your target has both marks.',
        'Damage numbers appear beside a hero and words below him, so names stay readable.',
        'Blood Pact: blood flies back to you when it heals.',
      ],
    ],
    [
      'v30 Your Picks',
      [
        'The city uses the art you picked: calmer gold bags, lanterns, crates and boats, the new Magic Wall and sewer grates.',
        'Less clutter: no relic beside your shoulder, no title above your name and no HUNTED text. Ascended keeps its title.',
      ],
    ],
    [
      'v29 The Painted City',
      [
        'The merchant, gold bags, Magic Wall, street lanterns, crates, trees, stairs, grates, boats and temples are now hand painted.',
        'All nine relics have their own painting.',
        'New pictures for Chains, Decoy, Radiance, Lifelink, Blood Pact and the three god skills.',
      ],
    ],
    [
      'v28 The Wardrobe',
      [
        'Your own painted skins are in: seven sets, each with five looks that grow with your level.',
        'Ascended heroes wear painted wings and a crown that belong to their skin.',
        'New: Frostbound and Sunforged. Find all outfits in Legacy.',
      ],
    ],
    ['v27.2', ['The street shop scrolls with your finger again.']],
    [
      'v27.1',
      [
        'A steadier rhythm: on a fast screen the game now draws exactly every second picture, so walking looks more even.',
      ],
    ],
    [
      'v27 Cool Head',
      [
        'Made for a cooler phone: the game now draws 60 pictures per second instead of 120. Want the old speed back? Effects, then Max fps.',
        'Names, numbers, lights, shadows and shields are painted once and reused, so heavy fights cost less.',
        'In a very heavy fight the effects get a little softer sooner, and recover right after.',
        'The ring under your hero is one clean shape now.',
      ],
    ],
    [
      'v26 The Big Mend',
      [
        'Mage: Mend now heals 25% of your health, every 12 seconds. It was 40 health every 6. Save it for the right moment.',
        'Paladin: Remedy heals 14% of your health, every 9 seconds. It still clears slows.',
        'Healing an ally with Mend stays the small, quick heal with a 6 second wait. Remedy still shares a little with the nearest ally.',
        'The Mending rune heals 20% of your own health, never less than 90. Allies still get 90.',
        'At full health a heal is not used up any more.',
      ],
    ],
    [
      'v25.2',
      [
        'Several upgrades ready? The panel stays open after each choice and closes by itself after the last one. Close × still works any time.',
        'Shopping in the street: the shop now sits between the stick and your buttons, so no button covers a price or a buy button any more.',
      ],
    ],
    [
      'v25.1',
      [
        'The Hunted text no longer covers your hero. ★ Bounty in your status panel now tells you there is a price on your head, and all short messages moved below your hero.',
        'Promotion, level 10: tap the gold button at the top right when it says ✦ Promotion and pick one of two for this life. At level 9 a ✦ shows it is next.',
      ],
    ],
    [
      'v25 The Hunt',
      [
        'Blood Pact made gods immortal: they healed as fast as the whole city could hit them. A god now heals 20% of his damage with it, mortals keep 30%.',
        'Hunters hunt together. Near a god, or when you just hit one, the hunters leave you alone and you see a sun before their names. Pick one of them as your target and the peace is over.',
        'Your auto-attack no longer turns on fellow hunters, and Target picks the god first.',
        'More hunters join against gods of 50 kills and up. Above 100 kills the city hits harder with every kill the god makes.',
        'The Apocalypse colours the screen less red, so you can see the fight.',
      ],
    ],
    [
      'v24 Frost Mage',
      [
        'Magic Wall: one tap puts a curved wall behind you, turned to whoever chases you. It uses the charges you have. Drag to place a single block yourself.',
        'A Knight can hold you once. Hook, Charge and the rest work as one combo, then you slip out of the grip of every Knight for a few seconds.',
        'Nobody else can break your ice any more. Only your own fire does.',
        'Enemies can be frozen again about 3 seconds after the ice is gone, before that it was nearly 5. A crossed snowflake shows who is still immune.',
        'New choice for the Mage, next to your runes: Fire Mage or Frost Mage. Frost has more control and 15% less damage.',
      ],
    ],
    [
      'v23 Second Breath',
      [
        'Play again: one big button right after you die, same class and runes.',
        'Mana Potion: 8 gold, carry up to two, you start with one. You drink it yourself with a button that only shows when your mana is low. It gives no health.',
        'Shops are cheaper: 15, 40 and 90 gold instead of 25, 60 and 140. Legendaries still cost 320.',
        'Sell weapons and relics you do not want at any shop.',
      ],
    ],
    [
      'v22 Own Weapon',
      [
        'Levels no longer hand you new weapons.',
        'At level 2, 4, 6 and 8 you upgrade your own weapon and choose between two forms; a Knight can also pick a better shield.',
        'Use the Upgrade button.',
        'Only weapons and relics you loot or buy can go into the item vault.',
      ],
    ],
    [
      'v21 God War',
      [
        'New mode in the menu: two teams of six, everyone Ascended.',
        'Hold the shrines on a bridge, a roof and in the tunnels; they move all the time and sometimes one counts double.',
        'You have three gods, then you fight on as a mortal.',
        'Mages can now be healers: two new runes, Radiance and Lifelink, and the Dawn Chalice relic.',
        'Mend and Mending go to the friend who needs it most.',
      ],
    ],
    [
      'v20 Living World',
      [
        'The city no longer pauses. When you come back, it plays the time you missed.',
        'Leave in the middle of a fight and your character stays behind until the fight is over. He can die without you.',
        'Out of combat you are safe the moment you leave.',
        'Save and stop works as soon as your fight is over.',
      ],
    ],
    [
      'v19 Safe Return',
      [
        'Your character is now saved all the time, wherever you are. Close the game or lose your connection, and continue later.',
        'Save and stop works everywhere, not only in a temple.',
        'Your characters, vault, bank, records and runes are also kept in your own Claude account, so you can continue on another device.',
        'Two living characters per class: the one you play and one you put aside.',
        'Fixed: the city and some buttons lost their pictures after the game sat in the background.',
        'More room on the screen: the bar above the game is gone.',
      ],
    ],
    [
      'v18 Third Rune',
      [
        'Magic Wall has 3 charges. Use them quickly after each other for a real barricade. They come back one by one, every 8 seconds.',
        'Pick three runes. The third wakes at 5 kills and stays until you die.',
        'Fixed: the Ascended ability did not react while your other thumb was steering. It now has its own icon, sits with your other skills and shows clearly that it works.',
        'Fixed: the same problem with Upgrade, Trade, Climb and the other buttons in the city.',
        'Frost Nova now freezes everyone right next to you. Your answer to a Knight who gets too close.',
        'Six runes got a new use. Shield Bash: shots bounce off you. Chains: your prisoner hits weaker. Embers: no healing in the fire. Disintegrate: steal a wall charge. Snare: marks its victim, ready to pop. Cleanse: slows the closest enemy.',
        'Mage: Haste is back to 4 seconds.',
      ],
    ],
    [
      'v17 Judged',
      [
        'Paladin: Judged. Hit an enemy twice, then use Volley or an arrow rune: it heals you and your allies nearby. The halo above the enemy shows when.',
        'Paladin: arrows of light, a faster Bolt, and Remedy also clears slows and helps an ally.',
        'Knight: Charge shakes off slows, and plates of light protect you from far away shots while you close in.',
        'Knight: your first Cleave after a Charge slows the enemy, so he cannot walk away.',
        'Knight: a Whirl that pops marks or hits two enemies brings Charge back sooner.',
        'Attacks and tapped skills now aim ahead of a running enemy. Change direction to dodge.',
        "Hunt together: on anyone with 10 or more kills, everybody's marks count together.",
        'Bots hunt long streaks together, and leave you alone if you are hitting the same target. A streak of 10 or more hit by two enemies at once is Hunted: half healing.',
        'Your 10th kill in a life always gives a relic.',
        'Stronger: Chains, Disintegrate, Shield Bash, War Cry and Aegis. Clearer: Mending, Veil, Pierce and Venom.',
        'Your class button and arrow runes light up when the target is ready to pop.',
        'You can see ice and poison on whoever is hurt by it, and the aim guides show the real reach of grown runes.',
      ],
    ],
    [
      'v16 Builds',
      [
        'Pick two runes before you start. They are free, never run out and stay with you for that life.',
        'Three new runes: Chains, Decoy and Blood Pact.',
        'Runes grow at 5 kills, at 15 kills and when you Ascend.',
        'Auto-attack: tap an enemy and you keep attacking, also while you run. You can turn it off in Controls.',
        'New phone controls: big fixed buttons, no wheel. Tap to cast, hold and drag to aim.',
        'Relics: eight items that always help. Wear one. Found on fallen rivals and at merchants.',
        'Magic Wall for everyone.',
        'A long streak makes you much stronger. New players need to work together to stop you.',
        'A kill gives you speed, some health and your movement skill back.',
        'Ascension is rare again: 25 kills for everyone, bots too.',
      ],
    ],
    [
      'v15 Paths',
      [
        'Class promotions at level 10. Mage: Archmage or Stormcaller. Knight: Crusader or Warlord. Paladin: Royal Paladin or Pathfinder.',
        'Save a living character at City Hall or a temple and continue later. One per class. An Ascended can rest anywhere after 20 quiet seconds.',
        'Seven outfits to earn or buy with banked gold. Looks only. Find them in Legacy.',
        'After a defeat you see what hit you.',
        'Standings now show how each class is doing in this city.',
        'Smarter bots: Mages set up a freeze, and hunters cut off an Ascended who runs.',
        'Fixed: the Paladin buttons no longer lie on top of each other in portrait.',
        'Fixed: bots no longer get stuck behind walls.',
        'The Deathless is now earned at 100 kills, as in the original design.',
      ],
    ],
    [
      'v14 Ascension',
      [
        '25 kills in one life and you Ascend. The whole city hunts you, and everyone who helps shares the bounty.',
        'Seven legendary powers, gear from fallen rivals and merchants, and a vault for 6 items.',
        'Legacy: records, achievements, titles and your sun emblem.',
        'New spell and melee effects, wings for the Ascended, and new sound.',
        'Ascension Trial: try both sides of the hunt right away.',
      ],
    ],
  ];
  function openNotes() {
    const body = make('div', 'body');
    for (const [name, list] of news) {
      const ul = make('ul');
      for (const t of list) ul.append(make('li', '', t));
      put(body, make('h3', '', name), ul);
    }
    notes.replaceChildren(
      put(
        make('header'),
        make('h2', '', 'Patch notes'),
        btn('Close', () => notes.close()),
      ),
      body,
    );
    notes.showModal();
    notes.scrollTop = 0;
    L.notes = VERSION;
    LEGACY.save();
    newsButton.classList.remove('newDot');
  }
  const newsButton = btn('Patch notes', openNotes);
  document.querySelector('#menu nav').children[0].after(newsButton);
  newsButton.classList.toggle('newDot', L.notes !== VERSION);

  let slow = 0;
  function frame(t) {
    if (playing) {
      p.outfit = worn(p.c) || undefined;
      if (offline()) {
        if (p.hp <= 0) {
          if (mine) drop();
          if (life.open) life.close();
        } else autosave(t);
      }
      if (life.open) paintLeave();
    } else {
      if (out) {
        out = null;
        veil.hidden = true;
      }
      watch();
    }
    if (!mode && !LAN) {
      const wall = Date.now(),
        gap = (wall - cityAt) / 1000;
      cityAt = wall;
      if (gap > 1.5) missed(gap);
      catchUp();
    }
    if (t - slow < 300) return;
    slow = t;
    if (playing || mode) fallen.hidden = true;
    if (!playing) {
      paintMenu();
      stats();
    } else saved.hidden = second.hidden = true;
  }
  return {
    VERSION,
    get claim() {
      return claim;
    },
    get out() {
      return !!out;
    },
    get body() {
      return body;
    },
    forget(c) {
      if (body?.c === c) {
        body = null;
        C.leave(city, me);
      }
    },
    taken,
    autos,
    LIVES,
    AUTO,
    describe,
    leave,
    enter,
    frame,
    recap,
    outfits,
    worn,
    open,
    rule,
    wear(c, id) {
      if (!open(id)) return false;
      L.wear[c] = id;
      LEGACY.save();
      refreshPortraits();
      return true;
    },
    paintMenu,
    get lives() {
      return lives();
    },
  };
})();
