'use strict';
// BUILDS v16: choosing two runes before a run, auto-attack, and one clear set of big buttons.
// Sends the same commands as before; every rule stays in world.js.
const BUILDS = (() => {
  const book = C.runeBook || {},
    RUNES = 'sunfall.runes.1',
    PREFS = 'sunfall.controls.1';
  const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    },
    put = (parent, ...kids) => {
      parent.append(...kids);
      return parent;
    };
  const defaults = [
    ['fireball', 'lightning', 'frostnova'],
    ['hook', 'mending', 'intercept'],
    ['venom', 'ricochet', 'vault'],
  ];
  const fits = (id, c) => !!book[id] && (book[id].c == null || book[id].c === c);
  const valid = (q, c) =>
    Array.isArray(q) && q.length === 3 && new Set(q).size === 3 && q.every(id => fits(id, c));
  let savedPaladin = false;
  let picks = defaults.map(q => q.slice()),
    prefs = { auto: true, size: 1, left: false };
  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(RUNES) || 'null');
      if (Array.isArray(v))
        v.forEach((q, c) => {
          if (c > 2) return;
          if (Array.isArray(q) && q.length === 2)
            q = [...q, defaults[c].concat('mending', 'sprint').find(id => !q.includes(id) && fits(id, c))];
          if (valid(q, c)) {
            picks[c] = q;
            if (c === 2) savedPaladin = true;
          }
        });
    } catch {}
    try {
      const v = JSON.parse(localStorage.getItem(PREFS) || 'null');
      if (v && typeof v === 'object')
        prefs = {
          auto: v.auto !== false,
          size: [0.88, 1, 1.12].includes(v.size) ? v.size : 1,
          left: !!v.left,
        };
    } catch {}
  }
  load();
  const keep = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
  const SCHOOL = 'sunfall.school.1';
  let frost = false;
  function loadSchool() {
    try {
      frost = localStorage.getItem(SCHOOL) === '1';
    } catch {}
  }
  loadSchool();
  const school = c => (c === 0 && frost ? 1 : 0),
    chosen = c => (c === 2 && mode === 6 && !savedPaladin ? C.lightPaladin : picks[c]).slice(),
    built = () => playing && !!p?.runes;

  // v54: the upgrade path that belongs to these runes. Four steps, '' means: ask me in the fight.
  const ROUTES = 'sunfall.paths.1',
    routeKey = (c, runes) => c + ':' + runes.slice().sort().join('+');
  const tidyRoutes = v =>
    Object.fromEntries(
      Object.entries(v && typeof v === 'object' ? v : {})
        .filter(([k, q]) => /^[0-2]:[a-z+]{5,60}$/.test(k) && Array.isArray(q?.w))
        .map(([k, q]) => [
          k,
          {
            at: +q.at || 0,
            w: [0, 1, 2, 3].map(i => (typeof q.w[i] === 'string' ? q.w[i].slice(0, 16) : '')),
          },
        ])
        .sort((a, b) => b[1].at - a[1].at)
        .slice(0, 60),
    );
  const routes = () => {
    try {
      return tidyRoutes(JSON.parse(localStorage.getItem(ROUTES) || 'null'));
    } catch {
      return {};
    }
  };
  const route = (c, runes = chosen(c)) => routes()[routeKey(c, runes)]?.w || ['', '', '', ''];
  function setRoute(c, w, runes = chosen(c)) {
    const all = routes();
    all[routeKey(c, runes)] = { at: Date.now(), w };
    keep(ROUTES, tidyRoutes(all));
  }
  // Two devices: for every build the newest path wins.
  const mergeRoutes = (a, b) => {
    a = tidyRoutes(a);
    b = tidyRoutes(b);
    for (const k in b) if (!a[k] || b[k].at > a[k].at) a[k] = b[k];
    return tidyRoutes(a);
  };

  const css = el('style');
  css.textContent = `
body[data-built=yes] :is(#hallBook,#shopPane .wares){display:none!important}body[data-built=yes] :is(#skills,#lock,#expandPins,#pcBar,#runeWheel,#armedRune,#trays){display:none!important}
#pad{position:absolute;right:env(safe-area-inset-right);bottom:env(safe-area-inset-bottom);width:0;height:0;z-index:6;touch-action:none}#pad[hidden]{display:none}
#pad button{position:absolute;padding:0;border-radius:50%;border:2px solid #dfc18d;background:radial-gradient(ellipse at 48% 26%,#2b4552,#0e1722 76%);box-shadow:inset 0 1px #ffe8ad66,0 4px 12px #0008;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;pointer-events:auto;color:#fff;letter-spacing:0;text-transform:none}
#pad button .sigil,#pad button canvas{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border-radius:50%;pointer-events:none}
#pad button em{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#050911d0 var(--cd,0%),#0000 0);pointer-events:none}
#pad button b{position:absolute;inset:0;display:grid;place-items:center;font:700 19px system-ui;text-shadow:0 1px 4px #000,0 0 6px #000;pointer-events:none}
#pad button span{position:absolute;inset:auto 0 0;padding:1px 0 9px;background:#050911c9;font:700 9px/1.05 system-ui;letter-spacing:-.2px;pointer-events:none}
#pad button i.pips{position:absolute;top:4px;left:0;right:0;font:700 10px/1 system-ui;font-style:normal;color:#ffd876;text-shadow:0 1px 2px #000;letter-spacing:1px;text-align:center;pointer-events:none}
#pad button.help{border-color:#8dffc6;animation:padHelp .55s ease-in-out infinite alternate}@keyframes padHelp{from{box-shadow:0 0 0 1px #8dffc6,0 0 7px #43e89a88;filter:brightness(1.05)}to{box-shadow:0 0 0 4px #8dffc6,0 0 24px 7px #43e89a;filter:brightness(1.5)}}@media(prefers-reduced-motion:reduce){#pad button.help{animation:none;box-shadow:0 0 0 3px #8dffc6,0 0 16px 4px #43e89a}}#pad button.held{outline:3px solid #fff4bf;filter:brightness(1.25)}#pad button.dry{filter:saturate(.4) brightness(.75)}
@media(max-width:720px) and (orientation:portrait){body[data-built=yes] #market{bottom:calc(258px + env(safe-area-inset-bottom))!important;left:12px!important;right:auto!important;transform:none!important;width:min(300px,calc(100vw - 24px))}body[data-left=yes][data-built=yes] #market{left:auto!important;right:12px!important}}#runeSteps{position:absolute;left:50%;transform:translateX(-50%);top:calc(168px + env(safe-area-inset-top));font-size:12px;min-height:40px;pointer-events:auto;z-index:6}body[data-built=yes] #wrath{display:none!important}#pad button.wrathKey{border:0!important}#pad button.wrathKey span{font-size:10px;color:#ffe9b0}#pad button.primed{border-color:#fff6cf;box-shadow:0 0 0 3px #ffe28acc,0 0 22px #ffe9a8,0 4px 12px #0008;animation:primed .5s ease-in-out infinite alternate}@keyframes primed{to{box-shadow:0 0 0 5px #fff1bccc,0 0 30px #fff3c8,0 4px 12px #0008}}@media(prefers-reduced-motion:reduce){#pad button.primed{animation:none}}#pad button.lockon{border-color:#ff8d6b;box-shadow:0 0 14px #ff6a3f99,0 4px 12px #0008}
body[data-god=yes] #pad button{border-color:#ffe28a;box-shadow:0 0 16px #ffb03c99,inset 0 0 12px #ffcf6266}
#buildBar{width:min(560px,96%);margin:8px auto;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#buildBar p{grid-column:1/-1;margin:0;font-size:13px;color:#d9e0dd;text-align:center}
#buildBar button{display:grid;grid-template-columns:48px 1fr;gap:10px;align-items:center;min-height:64px;padding:7px 10px;text-align:left;text-transform:none;letter-spacing:0;color:#f2ead8;background:#0f1c27e6;border:1px solid #bb955f}
.runeIcon{position:relative;width:48px;height:48px;display:block;border-radius:50%;overflow:hidden}.runeIcon .sigil,.runeIcon canvas{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;pointer-events:none}
@media(max-width:560px){#buildBar button{grid-template-columns:1fr;justify-items:center;gap:4px;text-align:center;padding:8px 4px}#buildBar b{font-size:15px!important}#buildBar small{font-size:11px!important}}#buildBar b,.runeCard b{display:block;font:17px/1.15 Georgia,serif;color:#ffe2a6}#buildBar small{font-size:11.5px;line-height:1.25;color:#b7c6cc;text-transform:none;letter-spacing:0;font-weight:400;display:block}
#runeBook{width:min(860px,96vw);max-width:none;max-height:94dvh;padding:0;border:1px solid #977749;border-radius:12px;color:#eff5fa;background:radial-gradient(ellipse at 30% 0%,#1d3340,#0a1422 68%);font-size:14px;line-height:1.35}
#runeBook header{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 16px;background:#0a1620f7;border-bottom:1px solid #e6ba7455}#runeBook h2{margin:0;font:24px Georgia,serif;color:#ffebbe}#runeBook header p{margin:0;font-size:13px;color:#d9e0dd}#runeBook button{min-height:42px}
#runeBook .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:8px;padding:12px 14px 24px}
.runeCard{display:grid!important;grid-template-columns:48px 1fr;gap:4px 11px;align-items:start;text-align:left;padding:11px 12px!important;text-transform:none!important;letter-spacing:0!important;color:#e9efec!important;background:#ffffff09!important;border:1px solid #ffffff22!important;font-weight:400!important}.runeCard.on{border-color:#ffd37a!important;background:#4a371c8c!important}
.runeCard small{font-size:12px;color:#b7c6cc;text-transform:none;letter-spacing:0}.runeCard ul{grid-column:1/-1;margin:5px 0 0;padding:0;list-style:none;font-size:12px;color:#cfd8d6}.runeCard li{display:flex;gap:7px;padding:2px 0}.runeCard li i{flex:0 0 62px;font-style:normal;color:#ffd07a}
.kinds{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 14px 0}#runeBook .kind{display:block;text-align:left;padding:10px 12px;text-transform:none;letter-spacing:0;color:#e9efec;background:linear-gradient(#5a2410cc,#1a1014cc);border:1px solid #ffffff22}#runeBook .kind.ice{background:linear-gradient(#12486ccc,#0c1626cc)}#runeBook .kind.on{border-color:#ffe28a;box-shadow:0 0 0 2px #ffe28a}.kind b{display:block;font:18px/1.2 Georgia,serif;color:#ffe2a6}.kind small{font-size:12px;text-transform:none;letter-spacing:0}
#runeBook .named{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;padding:12px 14px 0}#runeBook .named button{display:grid;align-content:start;justify-items:center;gap:4px;padding:8px 6px;text-align:center;text-transform:none;letter-spacing:0;color:#e9efec;background:#0f1c27e6;border:1px solid #bb955f}#runeBook .named button.on{border-color:#ffe28a;box-shadow:0 0 0 2px #ffe28a;background:#4a371c8c}.named b{font:17px/1.15 Georgia,serif;color:#ffe2a6}.named small{text-transform:none;letter-spacing:0;font:400 12px/1.25 system-ui;color:#b7c6cc}.named span{display:flex;gap:3px}.named .runeIcon{width:30px;height:30px}#runeBook h3{margin:12px 16px -4px;font:17px Georgia,serif;color:#ffe08f}@media(max-width:640px){#runeBook .named{grid-template-columns:1fr}#runeBook .named button{grid-template-columns:96px 1fr;justify-items:start;text-align:left;column-gap:10px}#runeBook .named span{grid-row:1/3}}
.newRune{color:#93f3d3!important}
#controls{width:min(430px,94vw);padding:18px;border:1px solid #977749;border-radius:12px;color:#eff5fa;background:#0f1c27;font-size:15px}#controls h2{margin:0 0 8px;font:24px Georgia,serif;color:#ffebbe}#controls label{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:46px;border-top:1px solid #ffffff18}#controls input{width:24px;height:24px}#controls select,#controls button{min-height:42px}#controls p{margin:8px 0;font-size:13px;color:#c9d6da}
@media(max-height:510px) and (orientation:landscape){#cards button{height:88px!important;min-height:0!important}#menu #buildBar small{display:none}#menu #buildBar p{display:none}#menu #buildBar button{min-height:0;padding:4px 10px}#menu #buildBar .runeIcon{width:34px;height:34px}}@media(max-height:510px){body[data-built=yes] #market{left:44%!important}}@media(pointer:fine) and (min-width:721px){#pad button span{font-size:12px!important;padding-bottom:7px!important}#pad{right:50%;bottom:16px}}
@media(max-height:510px){body[data-built=yes] #wrath{right:calc(258px + env(safe-area-inset-right))!important;bottom:calc(14px + env(safe-area-inset-bottom))!important}}
@media(max-width:720px){body[data-built=yes] #wrath{right:calc(20px + env(safe-area-inset-right))!important;bottom:calc(262px + env(safe-area-inset-bottom))!important}}
#sip{position:absolute;z-index:6;left:calc(38px + env(safe-area-inset-left));bottom:calc(142px + env(safe-area-inset-bottom));width:58px;height:58px;padding:0;border-radius:50%;border:2px solid #8cc8ff;background:#0e1722;overflow:hidden;touch-action:none;box-shadow:0 0 14px #55aaff88}#sip[hidden]{display:none}#sip canvas{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}#sip b{position:absolute;right:0;left:0;bottom:2px;text-align:center;font:700 13px system-ui;text-shadow:0 1px 3px #000,0 0 5px #000}
@media(min-width:900px) and (pointer:fine){#sip{left:50%;bottom:92px;margin-left:-29px}}
body[data-left=yes] #sip{left:auto;right:calc(38px + env(safe-area-inset-right))}
#againNow{display:block;width:min(440px,94%);min-height:58px;margin:0 auto 10px;font-size:18px;color:#2a1a08!important;background:linear-gradient(#f3d58f,#c98f45)!important;border-color:#ffe6ae!important;font-weight:700}#againNow[hidden]{display:none}
body[data-left=yes] #joy{left:auto!important;right:calc(12px + env(safe-area-inset-right))}body[data-left=yes] #pad{right:auto;left:env(safe-area-inset-left)}`;
  document.head.append(css);

  const icon = id => {
    const box = el('i', 'runeIcon');
    if (typeof RUNEART !== 'undefined' && RUNEART.has(id)) {
      try {
        box.append(RUNEART.icon(id, 144));
        return box;
      } catch {}
    }
    box.innerHTML = sigil(book[id]?.action ?? 0, book[id]?.c ?? choice);
    return box;
  };

  // ---------------------------------------------------------------- menu: your two runes
  const bar = el('div'),
    dialog = el('dialog');
  bar.id = 'buildBar';
  dialog.id = 'runeBook';
  dialog.setAttribute('aria-label', 'Choose your runes');
  $('name').closest('.row').before(bar);
  document.body.append(dialog);
  let slot = 0,
    barKey = '';
  function menu() {
    if (!C.runeBook) return;
    for (const id of ['kitBar', 'vaultBar', 'packInfo']) $(id).style.display = 'none';
    $('pack').style.display = 'none';
    const key =
      choice + school(choice) + chosen(choice).join() + (mode === 6) + (typeof RUNEART !== 'undefined');
    if (key === barKey) return;
    barKey = key;
    bar.replaceChildren(
      el(
        'p',
        '',
        (choice === 0 ? (frost ? 'Frost Mage · ' : 'Fire Mage · ') : '') + 'Your runes · tap to change',
      ),
    );
    chosen(choice).forEach((id, i) =>
      bar.append(
        put(
          btn('', () => openRunes(i)),
          icon(id),
          put(
            el('div'),
            el('b', '', book[id].name),
            el('small', '', i === 2 && mode !== 6 ? 'Wakes at 5 kills' : book[id].text),
          ),
        ),
      ),
    );
  }
  function openRunes(i = 0) {
    slot = i;
    paintRunes();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function paintRunes() {
    const mine = chosen(choice),
      text = el('div');
    put(
      text,
      el('h2', '', mode === 6 ? 'Your build' : 'Pick three runes'),
      el(
        'p',
        '',
        (mode === 6
          ? 'All three work from the start. At 5 and 15 light you improve one. As a god all are at their strongest.'
          : 'Free, unlimited, and yours for the whole life. They grow with your streak. Number 3 wakes at 5 kills.') +
          ' Your next tap replaces rune ' +
          (slot + 1) +
          ' (' +
          book[mine[slot]].name +
          ').',
      ),
    );
    const named = el('div', 'named'),
      now = named_(choice);
    if (mode === 6)
      for (const q of C.namedBuilds[choice]) {
        const b = btn('', () => take(q));
        b.className = q === now ? 'on' : '';
        b.setAttribute('aria-pressed', q === now);
        put(b, put(el('span'), ...q.runes.map(icon)), el('b', '', q.name), el('small', '', q.line));
        named.append(b);
      }
    const grid = el('div', 'grid'),
      list = Object.values(book)
        .filter(q => fits(q.id, choice))
        .sort((a, b) => (a.c == null) - (b.c == null));
    for (const q of list) {
      const at = mine.indexOf(q.id),
        card = btn('', () => pick(q.id));
      card.className = 'runeCard' + (at >= 0 ? ' on' : '');
      card.setAttribute('aria-pressed', at >= 0);
      const lines = el('ul');
      q.tiers.forEach((t, k) =>
        lines.append(
          put(
            el('li'),
            el(
              'i',
              '',
              (mode === 6 ? ['Step 1', 'Step 2', 'As a god'] : ['5 kills', '15 kills', 'Ascended'])[k],
            ),
            el('span', '', t),
          ),
        ),
      );
      put(
        card,
        icon(q.id),
        put(
          el('div'),
          el('b', '', (at >= 0 ? at + 1 + ' · ' : '') + q.name),
          el(
            'small',
            '',
            q.text + (q.cool ? ' ' + q.cool + 's.' : '') + (q.mana ? ' ' + q.mana + ' mana.' : ''),
          ),
        ),
        lines,
      );
      grid.append(card);
    }
    const kinds = el('div', 'kinds');
    if (choice === 0)
      for (const [on, name, line] of [
        [false, 'Fire Mage', 'Full damage. The Mage you know.'],
        [
          true,
          'Frost Mage',
          'Control. Ice holds 50% longer, comes back sooner and slows deeper. Frost Nova freezes its whole circle. 15% less damage.',
        ],
      ]) {
        const b = btn('', () => {
          frost = on;
          try {
            localStorage.setItem(SCHOOL, on ? '1' : '0');
          } catch {}
          barKey = '';
          paintKeep();
          menu();
        });
        b.className = 'kind' + (on ? ' ice' : '') + (frost === on ? ' on' : '');
        b.setAttribute('aria-pressed', frost === on);
        b.append(el('b', '', name), el('small', '', line));
        kinds.append(b);
      }
    dialog.replaceChildren(
      put(
        el('header'),
        text,
        btn('Done', () => dialog.close()),
      ),
      ...(mode === 6 ? [el('h3', '', 'Ready-made builds'), named, el('h3', '', 'Or make your own')] : []),
      ...(choice === 0 ? [kinds] : []),
      grid,
    );
  }
  // v50: a build with a name, all three runes with one tap.
  const named_ = c => C.buildOf?.(c, chosen(c), school(c)) || null;
  function setSchool(on) {
    frost = on;
    try {
      localStorage.setItem(SCHOOL, on ? '1' : '0');
    } catch {}
  }
  function take(q) {
    picks[choice] = q.runes.slice();
    if (choice === 2) savedPaladin = true;
    if (choice === 0) setSchool(q.school === 1);
    slot = 0;
    keep(RUNES, picks);
    paintKeep();
    barKey = '';
    menu();
  }
  function paintKeep() {
    const y = dialog.scrollTop;
    paintRunes();
    dialog.scrollTop = y;
  }
  function pick(id) {
    const mine = chosen(choice),
      at = mine.indexOf(id);
    if (at >= 0) {
      slot = at;
      paintKeep();
      return;
    }
    mine[slot] = id;
    picks[choice] = mine;
    if (choice === 2) savedPaladin = true;
    slot = (slot + 1) % 3;
    keep(RUNES, picks);
    paintKeep();
    barKey = '';
    menu();
  }

  // ---------------------------------------------------------------- auto-attack
  let engaged = null,
    lostAt = 0,
    struckAt = -9;
  const foes = () => C.candidatesFor(s, p);
  function engage(id) {
    engaged = id;
    lostAt = 0;
    if (id != null && p.focus !== id) cmd('focus', id);
  }
  // Whoever hunts the same god as you is no target, unless there is nothing else.
  const lord = () =>
      s.players.find(a => a.ascended && a.hp > 0 && a !== p && !p.ascended && C.hunting?.(s, p, a)),
    comrade = a => {
      const g = a.posse != null && lord();
      return !!g && g.id === a.posse;
    };
  function next() {
    const all = foes(),
      list = lord()
        ? [
            ...all.filter(a => a.ascended),
            ...all.filter(a => !a.ascended && !comrade(a)),
            ...all.filter(comrade),
          ]
        : all;
    if (!list.length) {
      engage(null);
      if (p.focus != null) cmd('focus', null);
      return;
    }
    const i = list.findIndex(a => a.id === (engaged ?? p.focus));
    engage(list[(i + 1) % list.length].id);
  }
  let restUntil = -9;
  function stop() {
    engage(null);
    auto.last = p.focus;
    restUntil = s.time + 6;
    cmd('focus', null);
    p.note = 'Attack stopped';
    p.until = s.time + 1.2;
  }
  // Where a travelling shot meets a moving enemy. Instant spells aim at the enemy itself.
  function meet(o, what) {
    try {
      const v = C.lead && C.shotSpeed?.(p, what);
      const q = v && C.lead(p, o, v);
      if (q) return q;
    } catch {}
    return o;
  }
  let cleaveAim = null;
  function ahead() {
    if (cleaveAim != null) return cleaveAim;
    const o = s.players.find(a => a.id === engaged);
    if (!o || !C.lead || !C.shotSpeed?.(p, 0)) return null;
    const q = meet(o, 0);
    return Math.atan2(q.y - p.y, q.x - p.x);
  }
  // With auto-attack off, every tap is one attack.
  function strike(o) {
    engage(o.id);
    const q = meet(o, 0);
    cmd(0, q.x, q.y);
  }
  // Returns true while the hero should keep attacking. Never starts a fight by itself.
  function auto() {
    cleaveAim = null;
    if (!built() || p.hp <= 0 || p.inMatch) return false;
    if (p.struck && p.struck.t > struckAt) {
      struckAt = p.struck.t;
      if (prefs.auto && engaged == null && p.focus == null && s.time > restUntil) {
        const g = lord(),
          o = foes().find(a => a.id === (g && foes().includes(g) ? g.id : p.struck.id));
        if (o && !comrade(o)) engage(o.id);
      }
    }
    if (p.focus != null && engaged == null && p.focus !== auto.last) engaged = p.focus;
    auto.last = p.focus;
    if (engaged == null) return false;
    const o = s.players.find(a => a.id === engaged);
    // Last Light: auto-aim only the basic swing. An intentional lock can still aim a rune.
    if (p.lit && p.c === 1 && prefs.auto && !C.safe(p) && !(p.veil > s.time) && !p.beam && aim?.i !== 4) {
      const near = foes().find(
        b =>
          C.D(p, b) <= C.basicRange(p) &&
          !b.arrive &&
          !(b.mercy > s.time) &&
          !(b.protectedUntil > s.time) &&
          C.sight(s, p, b) &&
          (!comrade(b) || b.id === engaged),
      );
      if (!near) {
        if (!o || o.hp <= 0) engaged = null;
        else if (p.focus !== engaged) {
          lostAt ||= s.time;
          if (s.time - lostAt > 3) engaged = null;
        }
        return false;
      }
      if (!o || o.hp <= 0 || (p.focus !== engaged && !foes().includes(o))) engage(near.id);
      lostAt = 0;
      cleaveAim = Math.atan2(near.y - p.y, near.x - p.x);
      return true;
    }
    if (!o || o.hp <= 0) {
      engaged = null;
      return false;
    }
    if (p.focus !== engaged) {
      lostAt ||= s.time;
      if (s.time - lostAt > 3) {
        engaged = null;
        return false;
      }
      if (foes().some(a => a.id === engaged)) cmd('focus', engaged);
      return false;
    }
    lostAt = 0;
    if (!prefs.auto || C.safe(p) || p.veil > s.time || p.beam || aim?.i === 4) return false;
    return (
      o.z === p.z && C.D(p, o) <= (C.basicRange ? C.basicRange(p) : p.c === 1 ? 1.7 : 8) && C.sight(s, p, o)
    );
  }

  // ---------------------------------------------------------------- casting
  const steer = () => (Math.hypot(...joy) > 0.2 ? joy : null),
    facing = () => [Math.cos(p.angle), Math.sin(p.angle)];
  const freeTile = q =>
    C.open(s, q) &&
    !s.walls.some(w => w.z === q.z && C.D(w, q) < 1) &&
    !(s.boxes || []).some(o => (o.z || 0) === q.z && C.D(o, q) < 1) &&
    !s.players.some(a => a.hp > 0 && a.z === q.z && C.D(a, q) < 1);
  // Buttons are 'target', a basic action number, or a rune id.
  // Phones send no click for a second finger. Without this, every button in the city is dead while you steer.
  $('hud').addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    const b = e.target.closest?.('button');
    if (b && !b.disabled && !pad.contains(b) && !b.closest('#joy,#skills,#floorWheel')) b.click();
  });
  let waiting = null;
  function cast(key, q) {
    waiting = null;
    if (!playing || p.hp <= 0) return;
    // Tapped a moment too early: cast as soon as it is ready. Far too early: the button already shows the time.
    const left = (state(key).end || 0) - s.time;
    if (left > 0 && !(key === 'blink' && p.again > s.time)) {
      if (left <= 0.5) waiting = { key, q, z: p.z, until: s.time + 0.8 };
      return;
    }
    if (key === 'target') {
      if (prefs.auto) return next();
      const list = foes(),
        o = list.find(a => a.id === p.focus) || list[0];
      if (o) strike(o);
      return;
    }
    if (key === 5) return cmd(2);
    if (key === 'wrath') {
      if (!q) {
        const o = foes().find(a => a.id === p.focus) || foes()[0];
        q = o || { x: p.x + facing()[0] * 4, y: p.y + facing()[1] * 4 };
      }
      p.note = C.wrathNames[p.c][0];
      p.until = s.time + 1.4;
      return cmd('wrath', q.x, q.y);
    }
    // Tap: a curved wall behind you, turned towards whoever is after you. Drag: one block where you point.
    if (key === 3) {
      if (!q) {
        const run = steer(),
          back = run ? Math.atan2(-run[1], -run[0]) : null,
          turn = o => {
            const a = Math.atan2(o.y - p.y, o.x - p.x);
            return back == null ? 0 : Math.abs(Math.atan2(Math.sin(a - back), Math.cos(a - back)));
          };
        // Everyone behind you counts, the closest most, so one wall covers a pair of chasers.
        const behind = foes().filter(o => C.D(p, o) < 7 && turn(o) < 1.4),
          far = Math.min(4, ...behind.map(o => C.D(p, o)));
        let x = 0,
          y = 0;
        for (const o of back == null ? behind.slice(0, 3) : behind) {
          const d = C.D(p, o) || 1;
          x += (o.x - p.x) / d / d;
          y += (o.y - p.y) / d / d;
        }
        if (back != null) {
          x += Math.cos(back) * 0.3;
          y += Math.sin(back) * 0.3;
        }
        const at = Math.hypot(x, y) > 0.02 ? Math.atan2(y, x) : Math.atan2(facing()[1], facing()[0]);
        return cmd('rampart', p.x + Math.cos(at) * far, p.y + Math.sin(at) * far);
      }
      return cmd('rune', q.x, q.y, 3);
    }
    if (key === 6) {
      const d = steer();
      if (!q && d) q = { x: p.x + d[0] * 4, y: p.y + d[1] * 4 };
      return q ? cmd(3, q.x, q.y) : cmd(3);
    }
    const travel = ['blink', 'vault', 'decoy', 'intercept', 'sprint'].includes(key),
      self = [
        'mending',
        'radiance',
        'lifelink',
        'cleanse',
        'sprint',
        'bloodpact',
        'aegis',
        'frostnova',
        'warcry',
        'veil',
      ].includes(key);
    if (!q && !self) {
      const list = foes(),
        o = list.find(a => a.id === p.focus) || list[0];
      if (travel) {
        const [dx, dy] = steer() || facing();
        q = key === 'intercept' && o ? o : { x: p.x + dx * 4, y: p.y + dy * 4 };
      } else if (['disintegrate', 'rupture'].includes(key)) {
        const w = s.walls.filter(w => w.z === p.z && C.D(p, w) <= 6).sort((a, b) => C.D(p, a) - C.D(p, b))[0];
        q = w || o || { x: p.x + facing()[0] * 2, y: p.y + facing()[1] * 2 };
      } else if (o) {
        q = meet(o, key === 4 ? 1 : key === 8 ? 8 : key);
        if (engaged == null) engage(o.id);
      } else {
        const [dx, dy] = facing();
        q = { x: p.x + dx * 4, y: p.y + dy * 4 };
      }
    }
    q ??= p;
    if (key === 4) return cmd(1, q.x, q.y);
    if (key === 8) return cmd('rune', q.x, q.y, 4);
    if (key === 'mending' && q !== p) return cmd('cast', q.x, q.y, key, 'aim');
    cmd('cast', q.x, q.y, key);
  }

  // ---------------------------------------------------------------- the buttons
  const pad = el('div');
  pad.id = 'pad';
  pad.hidden = true;
  $('hud').append(pad);
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches;
  const hot = { 4: 'Q', 5: 'F', 6: 'X', 3: 'R', 8: '3', target: 'Tab' };
  const actionOf = key => (typeof key === 'number' ? key : (book[key]?.action ?? 0));
  const awake = id => !C.runeAwake || C.runeAwake(p, id);
  const keysNow = () => [
    4,
    p.runes[0],
    6,
    p.runes[1],
    3,
    5,
    ...(p.c === 0 ? [8] : []),
    'target',
    ...p.runes.slice(2).filter(awake),
    ...(p.ascended ? ['wrath'] : []),
  ];
  // Corner button first, then an inner ring of three and an outer ring, all in thumb reach.
  function place(j, n, id) {
    const k = prefs.size,
      wide = innerHeight <= 510;
    if (id === 'wrath' && !(fine && innerWidth > 720))
      return wide ? { x: 278 * k, y: 54 * k, size: 74 * k } : { x: 54 * k, y: 292 * k, size: 74 * k };
    if (id === 'third' && !(fine && innerWidth > 720))
      return p.c === 0
        ? wide
          ? { x: 262 * k, y: 132 * k, size: 58 * k }
          : { x: 122 * k, y: 258 * k, size: 58 * k }
        : { x: 122 * k, y: 232 * k, size: 58 * k };
    if (!(fine && innerWidth > 720)) n = p.c === 0 ? 8 : 7;
    if (fine && innerWidth > 720) {
      const w = 62 * k,
        gap = 8,
        total = n * (w + gap) - gap;
      return { x: total / 2 - j * (w + gap) - w / 2, y: w / 2, size: w };
    }
    if (j === 0) return { x: 54 * k, y: 58 * k, size: 78 * k };
    const inner = j < 4,
      i = inner ? j - 1 : j - 4,
      m = inner ? 3 : n - 4,
      r = (inner ? 88 : 154) * k,
      from = inner ? 183 : 176,
      to = inner ? 87 : 92,
      a = ((from + (to - from) * (m > 1 ? i / (m - 1) : 0.5)) * Math.PI) / 180;
    return { x: 54 * k - Math.cos(a) * r, y: 58 * k + Math.sin(a) * r, size: (inner ? 62 : 57) * k };
  }
  // One small button that is only there when you need it: mana is low and you carry a potion.
  const sip = btn('', () => {});
  sip.id = 'sip';
  sip.hidden = true;
  sip.setAttribute('aria-label', 'Drink mana potion');
  $('hud').append(sip);
  sip.onpointerdown = e => {
    e.preventDefault();
    e.stopPropagation();
    cmd('potion');
  };
  sip.onclick = null;
  let sipKey = '';
  function paintSip() {
    const n = C.potions ? C.potions(p) : 0,
      show = n > 0 && !s.war && !s.duel && p.hp > 0 && p.mp < C.maxMP(p) * 0.5 && !(p.potionAt > s.time);
    sip.hidden = !show;
    if (!show) return;
    const key = n + (typeof RUNEART !== 'undefined');
    if (key === sipKey) return;
    sipKey = key;
    sip.replaceChildren();
    if (typeof RUNEART !== 'undefined' && RUNEART.has('mana')) sip.append(RUNEART.icon('mana', 116));
    sip.append(el('b', '', '×' + n));
  }
  let padKey = '',
    nodes = [];
  function build() {
    const list = keysNow(),
      god = !!p.ascended,
      key = [
        list.join(),
        prefs.auto,
        prefs.size,
        prefs.left,
        innerWidth,
        innerHeight,
        typeof RUNEART !== 'undefined',
      ].join('|');
    document.body.dataset.built = 'yes';
    document.body.dataset.god = god ? 'yes' : 'no';
    document.body.dataset.left = prefs.left ? 'yes' : 'no';
    pad.hidden = false;
    if (key === padKey) return;
    padKey = key;
    pad.replaceChildren();
    nodes = list.map((id, j) => {
      const g = place(j, list.length, id === p.runes[2] ? 'third' : id),
        b = el('button');
      b.type = 'button';
      b.style.cssText = `width:${g.size}px;height:${g.size}px;${prefs.left ? 'left' : 'right'}:${g.x - g.size / 2}px;bottom:${g.y - g.size / 2}px`;
      const name =
        id === 'wrath'
          ? C.wrathNames[p.c][0]
          : id === 'target'
            ? prefs.auto
              ? 'Target'
              : 'Attack'
            : id === 6 || id === 5 || id === 4
              ? C.classes[p.c].skills[id - 3][0]
              : id === 3
                ? 'Wall'
                : id === 8
                  ? 'Frostbolt'
                  : book[id]?.name || id;
      if (id === 'wrath') {
        b.className = 'wrathKey';
        const w = 'wrath-' + p.c;
        if (typeof RUNEART !== 'undefined' && RUNEART.has(w)) b.append(RUNEART.icon(w, 148));
      } else if (typeof id === 'string' && book[id]) b.append(...icon(id).childNodes);
      else b.innerHTML = sigil(id === 'target' ? 7 : id, p.c);
      const cd = el('em'),
        num = el('b'),
        label = el('span', '', fine && innerWidth > 720 ? hot[id] || String(p.runes.indexOf(id) + 1) : name),
        pips = el('i', 'pips');
      put(b, cd, num, label, pips);
      b.setAttribute('aria-label', name);
      b.title =
        p.lit && p.c === 2 && id === 5
          ? 'Remedy · 16 MP · 9s · Heal yourself'
          : p.lit && p.c === 2 && id === 6
            ? 'Stride · Break roots, freeze and slows, then run'
            : p.lit && p.c === 2 && id === 4
              ? 'Volley · Uses up your marks: more marks, stronger slow'
              : name;
      grip(b, id);
      pad.append(b);
      return { b, id, num, pips, cd, last: '' };
    });
  }
  // Tap casts at the target. Hold and drag aims, release casts, dragging back cancels.
  const aims = id =>
    id !== 'target' &&
    id !== 5 &&
    !(id === 'wrath' && p.c === 2) &&
    ![
      'radiance',
      'lifelink',
      'cleanse',
      'sprint',
      'bloodpact',
      'aegis',
      'frostnova',
      'warcry',
      'veil',
    ].includes(id);
  let held = null;
  function grip(b, id) {
    b.onpointerdown = e => {
      if (e.button > 0 || !playing) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      if (held) drop();
      held = {
        b,
        id,
        pid: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        drag: false,
        z: p.z,
        at: performance.now(),
      };
      b.classList.add('held');
    };
    b.onpointermove = e => {
      const h = held;
      if (!h || h.pid !== e.pointerId || !aims(id)) return;
      const dx = e.clientX - h.x,
        dy = e.clientY - h.y,
        r = Math.hypot(dx, dy);
      if (!h.drag && r < 16) return;
      h.drag = true;
      h.cancel = r < 14;
      const reach = Math.min(1, r / 92) * (id === 3 ? 6 : 8),
        far = Math.max(id === 3 ? 1.2 : 1.6, reach);
      aim = {
        fromWheel: true,
        pin: actionOf(id),
        rune: id === 'wrath' ? ['meteor', 'sunder'][p.c] : typeof id === 'string' ? id : null,
        i: id === 3 ? 4 : -1,
        pid: e.pointerId,
        drag: true,
        cancel: h.cancel,
        dx: (dx / (r || 1)) * far,
        dy: (dy / (r || 1)) * far,
        x: 0,
        y: 0,
      };
      trackAim();
    };
    b.onpointerup = e => {
      const h = held;
      if (!h || h.pid !== e.pointerId) return;
      const a = aim;
      drop();
      if (!playing || p.z !== h.z) return;
      if (id === 'target' && prefs.auto && performance.now() - h.at > 450) return stop();
      if (!h.drag) return cast(id);
      if (!h.cancel && a?.dx != null) cast(id, { x: p.x + a.dx, y: p.y + a.dy });
    };
    b.onpointercancel = () => drop();
    b.oncontextmenu = e => e.preventDefault();
  }
  function drop() {
    held?.b.classList.remove('held');
    if (held && aim?.fromWheel) aim = null;
    held = null;
  }
  function state(id) {
    if (id === 'wrath') return { end: p.wrathAt || 0, mana: 0 };
    if (id === 3 && C.wallCharges) {
      const w = C.wallCharges(p, s.time);
      return { end: w.n ? 0 : w.next || 0, mana: 0, n: w.n };
    }
    if (id === 'target') return { end: 0, mana: 0 };
    if (typeof id === 'number')
      return {
        end: id === 3 ? p.cd[4] : id === 8 ? p.runeCD?.[4] || 0 : p.cd[id - 3],
        mana: id === 3 || id === 8 ? 0 : C.skillMana(p, id - 3),
      };
    const q = book[id],
      a = C.runeReady ? C.runeReady(p, id) : 0;
    return { end: a || 0, mana: q?.mana || 0 };
  }
  // v62: low on health, the button that heals you lights up when it is ready. The Knight's Guard does not heal.
  const heals = id => (id === 5 ? p.c !== 1 : id === 'mending' || id === 'radiance'),
    LOW = 0.35;
  let helpFrom = null,
    helpTo = 0;
  // How long a heal stood ready while you were low, up to the moment you fell (for the line on the death card).
  const unhealed = () => (helpFrom != null && s.time - helpTo < 1 ? helpTo - helpFrom : 0);
  // Buttons that pop a marked target light up when the target is ready for it.
  const pops = id =>
    id === 4 ||
    ['pierce', 'powershot', 'ricochet', 'spear'].includes(id) ||
    (id === 'fireball' && (C.runeTier?.(p) || 0) >= 2);
  function paint() {
    const prey = s.players.find(a => a.id === p.focus && a.hp > 0),
      primed = !!prey && !!C.marked && C.marked(p, prey, s.time) === 2;
    const tier = C.runeTier ? C.runeTier(p) : 0,
      low = p.hp > 0 && p.hp < LOW * C.maxHP(p);
    let help = false;
    for (const n of nodes) {
      const { end, mana, n: charges } = state(n.id),
        left = Math.max(0, end - s.time);
      if (left > 0) {
        if (!n.full || left > n.full) n.full = left;
      } else n.full = 0;
      const text = left > 0 ? (left < 1 ? left.toFixed(1) : Math.ceil(left) + '') : p.mp < mana ? 'MP' : '',
        pc = n.full ? ((100 * left) / n.full).toFixed(0) + '%' : '0%',
        stars =
          typeof n.id === 'string' && n.id !== 'target'
            ? '★'.repeat(n.id === 'wrath' ? 0 : p.lit ? C.runeTier(p, n.id) : tier)
            : charges != null
              ? '●'.repeat(charges) + '○'.repeat(Math.max(0, 3 - charges))
              : '',
        glow = primed && left <= 0 && p.mp >= mana && pops(n.id),
        aid = low && left <= 0 && p.mp >= mana && heals(n.id),
        sig = text + pc + stars + glow + aid + (n.id === 'target' && engaged != null);
      help ||= aid;
      if (sig === n.last) continue;
      n.last = sig;
      n.b.classList.toggle('help', aid);
      n.num.textContent = text;
      n.cd.style.setProperty('--cd', pc);
      n.pips.textContent = stars;
      n.b.classList.toggle('primed', glow || (n.id === 'wrath' && left <= 0));
      n.b.classList.toggle('dry', !left && p.mp < mana);
      if (n.id === 'target') n.b.classList.toggle('lockon', engaged != null);
    }
    if (p.hp > 0) {
      if (help) {
        helpFrom ??= s.time;
        helpTo = s.time;
      } else helpFrom = null;
    }
  }

  // ---------------------------------------------------------------- controls dialog
  const settings = el('dialog');
  settings.id = 'controls';
  document.body.append(settings);
  function openControls() {
    if (playing) clear();
    const row = (text, input) => put(el('label'), el('span', '', text), input);
    const auto = el('input');
    auto.type = 'checkbox';
    auto.checked = prefs.auto;
    auto.onchange = () => set({ auto: auto.checked });
    const left = el('input');
    left.type = 'checkbox';
    left.checked = prefs.left;
    left.onchange = () => set({ left: left.checked });
    const size = el('select');
    [
      ['Small', 0.88],
      ['Normal', 1],
      ['Large', 1.12],
    ].forEach(([t, v]) => {
      const o = el('option', '', t);
      o.value = v;
      size.append(o);
    });
    size.value = prefs.size;
    size.onchange = () => set({ size: Number(size.value) });
    settings.replaceChildren(
      el('h2', '', 'Controls'),
      el(
        'p',
        '',
        'Tap an enemy or the Target button: you keep attacking while they are in range. Hold Target to stop. With auto-attack off, every tap is one attack. Tap a skill to cast it at your target. Hold and drag to aim it yourself, drag back to cancel.',
      ),
      row('Auto-attack', auto),
      row('Button size', size),
      row('Left-handed', left),
      btn('Done', () => settings.close()),
    );
    settings.showModal();
  }
  function set(v) {
    Object.assign(prefs, v);
    keep(PREFS, prefs);
    padKey = '';
  }
  if (C.runeBook) $('touchSetup').onclick = $('pcSetup').onclick = openControls;

  // Keyboard: the same buttons, aimed at the mouse.
  function key(k) {
    if (!built()) return false;
    const id = {
      1: p.runes[0],
      2: p.runes[1],
      4: p.runes[2],
      3: p.c === 0 ? 8 : null,
      u: p.ascended ? 'wrath' : null,
      q: 4,
      f: 5,
      x: 6,
      r: 3,
    }[k];
    if (k === 'tab') {
      next();
      return true;
    }
    if (id == null) return '12345678'.includes(k);
    cast(id, mouse && fine && id !== 5 ? point(mouse) : undefined);
    return true;
  }
  // A tap on the world picks the enemy under your finger.
  function tapWorld(q) {
    if (!built()) return false;
    const o = foes()
      .map(a => ({ a, d: Math.hypot(a.x - q.x, a.y - 0.5 - q.y) }))
      .filter(v => v.d < 1.35)
      .sort((a, b) => a.d - b.d)[0];
    if (o) {
      prefs.auto ? engage(o.a.id) : strike(o.a);
      return true;
    }
    return prefs.auto;
  }

  // The bag shows what your runes can do right now.
  function bag() {
    return p.runes.map(id => {
      const q = book[id],
        tier = C.runeTier ? C.runeTier(p, p.lit ? id : undefined) : 0,
        card = el('div', 'runeCard'),
        lines = el('ul');
      q.tiers.forEach((t, k) => {
        const li = put(
          el('li'),
          el(
            'i',
            '',
            (tier > k ? '★ ' : '') +
              (mode === 6 ? ['Step 1', 'Step 2', 'As a god'] : ['5 kills', '15 kills', 'Ascended'])[k],
          ),
          el('span', '', t),
        );
        li.style.opacity = tier > k ? 1 : 0.55;
        lines.append(li);
      });
      return put(card, icon(id), put(el('div'), el('b', '', q.name), el('small', '', q.text)), lines);
    });
  }
  let tierWas = 0;
  // Combat Lab: look at every growth step of your runes.
  const steps = btn('', () => cmd('tier', ((C.runeTier(p) || 0) + 1) % 4));
  steps.id = 'runeSteps';
  steps.hidden = true;
  $('hud').append(steps);
  let painted = 0;
  function frame(t = 0) {
    if (!playing) {
      sip.hidden = true;
      if (document.body.dataset.built === 'yes') {
        document.body.dataset.built = 'no';
        document.body.dataset.god = 'no';
        pad.hidden = true;
        padKey = '';
        drop();
        engaged = null;
      }
      menu();
      return;
    }
    if (!p?.runes) {
      document.body.dataset.built = 'no';
      pad.hidden = true;
      return;
    }
    if (waiting) {
      const w = waiting;
      if (p.hp <= 0 || w.z !== p.z || s.time > w.until) waiting = null;
      else if ((state(w.key).end || 0) <= s.time) cast(w.key, w.q);
    }
    if (t - painted > 45 || t < painted) {
      painted = t;
      build();
      paint();
      paintSip();
    }
    steps.hidden = mode !== 2;
    if (mode === 2) {
      const t = 'Runes · ' + ['start', '5 kills', '15 kills', 'Ascended'][C.runeTier(p)];
      if (steps.textContent !== t) steps.textContent = t;
    }
    const tier = C.runeTier ? C.runeTier(p) : 0;
    if (tier > tierWas && !p.lit && typeof LEGACY !== 'undefined' && LEGACY.toast)
      LEGACY.toast(
        ['5 kills', '15 kills', 'Ascended'][tier - 1],
        tier === 1 && p.runes[2] ? book[p.runes[2]].name + ' is awake' : 'Your runes grew stronger',
        (tier === 1 && p.runes[2] ? p.runes.slice(0, 2) : p.runes)
          .map(id => book[id]?.tiers[tier - 1])
          .join(' · '),
      );
    tierWas = tier;
  }
  function start() {
    waiting = null;
    helpFrom = null;
    engaged = null;
    restUntil = -9;
    struckAt = s.time;
    padKey = '';
    tierWas = C.runeTier ? C.runeTier(p) : 0;
  }
  return {
    unhealed,
    LOW,
    route,
    setRoute,
    mergeRoutes,
    repaint() {
      padKey = '';
      barKey = '';
      if (dialog.open) paintRunes();
    },
    reload() {
      load();
      loadSchool();
      padKey = '';
      barKey = '';
    },
    set,
    comrade,
    ahead,
    meet,
    bag,
    icon,
    chosen,
    school,
    named: named_,
    // For who never chose anything: the first named build of every hero.
    recommend() {
      try {
        if (localStorage.getItem(RUNES)) return;
      } catch {}
      C.namedBuilds.forEach((l, c) => (picks[c] = l[0].runes.slice()));
      savedPaladin = true;
      keep(RUNES, picks);
      barKey = padKey = '';
    },
    built,
    auto,
    cast,
    key,
    tapWorld,
    frame,
    start,
    openRunes,
    openControls,
    engage,
    get engaged() {
      return engaged;
    },
    get prefs() {
      return prefs;
    },
  };
})();
