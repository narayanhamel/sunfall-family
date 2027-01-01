// Screen, thumbs and ground signs of the Duel of Skill. The rules are in duel.js.
const DUELUI = (() => {
  'use strict';
  const KEY = 'sunfall.duel',
    $$ = (tag, cls, txt) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (txt != null) e.textContent = txt;
      return e;
    };
  let set = { level: 'Normal', help: false, tip: true };
  try {
    set = { ...set, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {}
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(set));
    } catch {}
  };
  const css = $$('style');
  css.textContent = `
#duel{position:fixed;inset:0;z-index:6;touch-action:none;user-select:none;-webkit-user-select:none;font:600 14px system-ui;color:#fff4d6}
#duel[hidden]{display:none}
body[data-duel=yes] #hud{visibility:hidden}
#duel .side{position:absolute;top:max(8px,env(safe-area-inset-top));width:min(33vw,300px);text-shadow:0 1px 3px #000}
#duel .me{left:max(10px,env(safe-area-inset-left))}#duel .foe{right:max(10px,env(safe-area-inset-right));text-align:right}
#duel .bar{height:13px;margin:3px 0;border:2px solid #14202b;border-radius:7px;background:#0c1722cc;overflow:hidden}
#duel .bar i{display:block;height:100%;background:linear-gradient(#ff9a7c,#c9453a);transition:width .12s}#duel .me .bar i{background:linear-gradient(#a8f0b8,#3f9d6c)}#duel .foe .bar i{margin-left:auto}
#duel .cds{display:flex;gap:5px;margin-top:4px}#duel .foe .cds{justify-content:flex-end}
#duel .cds span{position:relative;width:26px;height:26px;border-radius:50%;border:2px solid #ffd98a;overflow:hidden;background:#0c1722}#duel .cds span.off{border-color:#46525c;filter:grayscale(1) brightness(.45)}
#duel .cds .sigil,#duel .k .sigil{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;margin:0}
#duel .mid{position:absolute;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);text-align:center;text-shadow:0 1px 3px #000}
#duel .score{font:700 24px Georgia,serif;color:#ffe3a0}
#duel .big{position:absolute;top:27%;left:50%;transform:translate(-50%,-50%);font:700 38px Georgia,serif;color:#ffe9b0;text-shadow:0 2px 10px #000,0 0 2px #000;text-align:center;white-space:nowrap;pointer-events:none}
#duel .big.call{font-size:20px;top:17%}
#duel .stick{position:absolute;width:124px;height:124px;margin:-62px;border-radius:50%;background:#0b1822aa;border:2px solid #e2c17a66;pointer-events:none}
#duel .stick b{position:absolute;left:36px;top:36px;width:52px;height:52px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#f6dca0,#a8854e)}
#duel .ring{position:absolute;z-index:3;width:224px;height:224px;margin:-112px;border-radius:50%;border:2px solid #ffe3a077;background:radial-gradient(circle,#0b182200 30%,#0b182255);pointer-events:none}#duel .ring[hidden]{display:none}
#duel .ring b{position:absolute;left:96px;top:96px;width:32px;height:32px;border-radius:50%;background:#ffe3a0dd;box-shadow:0 0 10px #ffd166}
#duel .k{position:absolute;border-radius:50%;border:2px solid #d9b56b;background:#0b1822;overflow:hidden;padding:0;touch-action:none}
#duel .k em{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#050b12d9 var(--cd,0%),#0000 0)}
#duel .k u{position:absolute;left:0;right:0;bottom:7%;text-align:center;font:700 11px system-ui;text-decoration:none;text-shadow:0 1px 2px #000,0 0 3px #000}
#duel .k s{position:absolute;inset:0;display:grid;place-items:center;font:700 19px system-ui;text-decoration:none;text-shadow:0 1px 3px #000}
#duel .k.hot{border-color:#fff0b8;box-shadow:0 0 14px #ffd166}#duel .k.live{border-color:#ff8f6a;box-shadow:0 0 16px #ff7a4a}
#duel .out{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 44px);left:max(10px,env(safe-area-inset-left));padding:6px 14px;min-height:36px;font:600 13px system-ui;opacity:.85}
#duel .dcard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,94vw);max-height:92dvh;overflow:auto;touch-action:pan-y;padding:16px 18px;border:1px solid #d5b070;border-radius:12px;background:#0d1b27f2;box-shadow:0 10px 40px #000a}
#duel .dcard h2{margin:0 0 6px;font:700 24px Georgia,serif;color:#ffe3a0}#duel .dcard p{margin:6px 0;font:15px/1.4 system-ui;color:#dbe6ec}
#duel .row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}#duel .row button{flex:1 1 0;min-height:46px;font:600 15px system-ui;border-radius:9px;border:1px solid #6d7f8a;background:#15293a;color:#fff4d6;padding:6px 8px}
#duel .row button[aria-pressed=true]{border-color:#ffd98a;background:#4a3a1c}#duel .row button.go{background:linear-gradient(#e8bd6a,#b98232);color:#1a1207;border-color:#ffe3a0;font-weight:700}
#duel table{width:100%;border-collapse:collapse;font:15px system-ui}#duel td{padding:3px 6px;border-top:1px solid #ffffff18}#duel td+td{text-align:center}`;
  document.head.append(css);
  const root = $$('div');
  root.id = 'duel';
  root.hidden = true;
  document.body.append(root);
  let ui = null,
    stick = null,
    aims = new Map(),
    casts = [],
    mouseAt = null,
    lastPhase = '',
    cardOn = false;
  const icon = id => sigil(id.icon, id.c);
  function face(a, cls) {
    const box = $$('div', 'side ' + cls),
      name = $$('div', '', a.name + ' · ' + C.classes[a.c].name),
      bar = $$('div', 'bar'),
      fill = $$('i'),
      cds = $$('div', 'cds');
    bar.append(fill);
    box.append(name, bar);
    const list = [];
    if (cls === 'foe') {
      for (const q of SKILL.KIT[a.c]) {
        const e = $$('span');
        e.innerHTML = sigil(q.icon, a.c);
        cds.append(e);
        list.push([q.k, e]);
      }
      box.append(cds);
    }
    root.append(box);
    return { fill, list };
  }
  function build() {
    root.replaceChildren();
    stick = null;
    aims.clear();
    casts = [];
    const foe = SKILL.foeOf(s, p);
    ui = { me: face(p, 'me'), foe: face(foe, 'foe'), keys: [] };
    const mid = $$('div', 'mid');
    ui.score = $$('div', 'score');
    ui.clock = $$('div', '');
    mid.append(ui.score, ui.clock);
    root.append(mid);
    ui.big = $$('div', 'big');
    root.append(ui.big);
    const out = $$('button', 'out', 'Leave');
    out.onpointerdown = e => e.stopPropagation();
    out.onclick = () => leave();
    root.append(out);
    ui.ring = $$('div', 'ring');
    ui.ring.append($$('b'));
    ui.ring.hidden = true;
    root.append(ui.ring);
    ui.stick = $$('div', 'stick');
    ui.stick.append($$('b'));
    root.append(ui.stick);
    SKILL.KIT[p.c].forEach((q, i) => {
      const b = $$('button', 'k');
      b.innerHTML = sigil(q.icon, p.c);
      const cd = $$('em'),
        num = $$('s'),
        name = $$('u', '', q.name);
      b.append(cd, num, name);
      b.setAttribute('aria-label', q.name);
      b.onpointerdown = e => {
        e.preventDefault();
        e.stopPropagation();
        if (cardOn) return;
        try {
          b.setPointerCapture(e.pointerId);
        } catch {}
        aims.set(e.pointerId, { q, x: e.clientX, y: e.clientY, dx: 0, dy: 0, drag: false });
      };
      b.onpointermove = e => {
        const a = aims.get(e.pointerId);
        if (!a) return;
        a.dx = e.clientX - a.x;
        a.dy = e.clientY - a.y;
        if (Math.hypot(a.dx, a.dy) > 12) a.drag = true;
        ring2(a);
      };
      b.onpointerup = e => {
        const a = aims.get(e.pointerId);
        aims.delete(e.pointerId);
        ui.ring.hidden = true;
        if (a) casts.push(shot(a));
      };
      b.onpointercancel = e => {
        aims.delete(e.pointerId);
        ui.ring.hidden = true;
      };
      root.append(b);
      ui.keys.push({ q, b, cd, num, name });
    });
    place();
    lastPhase = '';
  }
  // Buttons sit in an arc around the right thumb; the main skill is the biggest.
  function place() {
    if (!ui) return;
    const W = innerWidth,
      H = innerHeight,
      u = Math.min(1, Math.min(W, H * 1.9) / 800) * (H < 340 ? 0.88 : 1),
      R = parseFloat(getComputedStyle(root).paddingRight) || 0,
      spots = p.c
        ? [
            [78, 196, 66],
            [76, 78, 92],
            [176, 64, 66],
            [176, 164, 66],
          ]
        : [
            [72, 190, 74],
            [74, 76, 90],
            [172, 58, 72],
            [170, 150, 66],
            [262, 56, 58],
          ];
    ui.keys.forEach((k, i) => {
      const [x, y, z] = spots[i];
      Object.assign(k.b.style, {
        width: z * u + 'px',
        height: z * u + 'px',
        right: R + (x - z / 2) * u + 14 + 'px',
        bottom: (y - z / 2) * u + 12 + 'px',
      });
    });
    rest();
  }
  // The aim circle follows your thumb: big enough to steer in, with a dot that shows the real direction.
  function ring2(a) {
    if (!a.drag) return;
    const l = Math.hypot(a.dx, a.dy),
      k = Math.min(1, REACH / l);
    ui.ring.hidden = false;
    ui.ring.style.left = a.x + 'px';
    ui.ring.style.top = a.y + 'px';
    ui.ring.firstChild.style.transform = 'translate(' + a.dx * k + 'px,' + a.dy * k + 'px)';
    if (l > REACH * 1.25) {
      a.x += a.dx * (1 - (REACH * 1.25) / l);
      a.y += a.dy * (1 - (REACH * 1.25) / l);
      a.dx *= (REACH * 1.25) / l;
      a.dy *= (REACH * 1.25) / l;
    }
  }
  const home = () => [96, innerHeight - 96];
  function rest() {
    if (!ui) return;
    const [x, y] = home();
    ui.stick.style.left = x + 'px';
    ui.stick.style.top = y + 'px';
    ui.stick.firstChild.style.transform = '';
    ui.stick.style.opacity = 0.7;
  }
  addEventListener('resize', () => {
    if (!root.hidden) place();
  });
  // Drag = you aim. Tap = the way you walk, or at the enemy when Aim help is on.
  const move = () => {
    if (stick) return [stick.vx, stick.vy];
    const k = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    return [k('d', 'arrowright') - k('a', 'arrowleft'), k('s', 'arrowdown') - k('w', 'arrowup')];
  };
  const REACH = 112; // pixels of thumb travel for the full distance
  // Bends an aim that is nearly right towards the place where it would hit. Never a free hit: far off stays far off.
  // Predictive: the point where he will be when the skill arrives, if he keeps walking like this.
  function ahead(k) {
    const b = SKILL.foeOf(s, p),
      r = SKILL.rule(p, k),
      v = SKILL.stuck(b, s.time) ? [0, 0] : b.vel || [0, 0],
      w = typeof r.wind === 'number' ? r.wind : k === 'sword' ? 0.35 : 0;
    let q = { x: b.x, y: b.y };
    for (let i = 0; i < 4; i++) {
      const T = Math.min(1.1, w + (r.speed ? SKILL.dist(p, q) / r.speed : 0));
      q = { x: b.x + v[0] * T, y: b.y + v[1] * T };
    }
    const A = SKILL.N.arena;
    return { x: SKILL.cl(q.x, A.x0, A.x1), y: SKILL.cl(q.y, A.y0, A.y1) };
  }
  function soft(k, angle) {
    const q = ahead(k),
      aim = SKILL.dir(p, q),
      off = Math.atan2(Math.sin(aim - angle), Math.cos(aim - angle)),
      w = SKILL.N.soft[set.level] * (SKILL.stuck(SKILL.foeOf(s, p), s.time) ? 1.6 : 1);
    return Math.abs(off) < w
      ? aim
      : Math.abs(off) < w * 2
        ? angle + off * (2 - Math.abs(off) / w) * 0.6
        : angle;
  }
  function shot(a) {
    const q = a.q,
      r = SKILL.rule(p, q.k),
      range = q.k === 'sword' ? 2.6 : r.range || r.far || 3,
      [mx, my] = move(),
      b = SKILL.foeOf(s, p);
    if (a.drag) {
      const raw = Math.atan2(a.dy, a.dx);
      let far = Math.max(0.8, Math.min(1, (Math.hypot(a.dx, a.dy) - 12) / (REACH - 12)) * range),
        angle = (q.aim === 'line' && q.k !== 'guard') || q.k === 'fire' ? soft(q.k, raw) : raw;
      if (q.k === 'fire' && angle !== raw && Math.abs(far - SKILL.dist(p, ahead('fire'))) < 1.6)
        far = Math.min(range, SKILL.dist(p, ahead('fire')));
      return { k: q.k, angle, far };
    }
    const walking = Math.hypot(mx, my) > 0.2;
    if (q.aim === 'move')
      return {
        k: q.k,
        angle: walking ? Math.atan2(my, mx) : p.c ? SKILL.dir(p, b) : SKILL.dir(b, p),
        far: range,
      };
    if (set.help || q.k === 'guard' || (q.big && SKILL.stuck(b, s.time) && SKILL.dist(p, b) < range + 0.5)) {
      const e = q.big ? ahead(q.k) : b;
      return {
        k: q.k,
        angle: SKILL.dir(p, e),
        far: q.k === 'wall' ? 1.8 : Math.min(range, SKILL.dist(p, e)),
      };
    }
    return { k: q.k, angle: walking ? Math.atan2(my, mx) : p.angle, far: q.k === 'wall' ? 1.8 : range * 0.7 };
  }
  root.onpointerdown = e => {
    if (cardOn || e.target !== root) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      mouseAt = e;
      return;
    }
    if (e.clientX < innerWidth * 0.5 && !stick) {
      const pad = 66,
        x = Math.max(pad, e.clientX),
        y = Math.min(innerHeight - pad, Math.max(pad, e.clientY));
      stick = { id: e.pointerId, x, y, vx: 0, vy: 0 };
      ui.stick.style.left = x + 'px';
      ui.stick.style.top = y + 'px';
      ui.stick.style.opacity = 1;
      try {
        root.setPointerCapture(e.pointerId);
      } catch {}
      steer(e);
    }
  };
  function steer(e) {
    let x = (e.clientX - stick.x) / 50,
      y = (e.clientY - stick.y) / 50;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    stick.vx = l < 0.14 ? 0 : x;
    stick.vy = l < 0.14 ? 0 : y;
    ui.stick.firstChild.style.transform = 'translate(' + x * 38 + 'px,' + y * 38 + 'px)';
  }
  root.onpointermove = e => {
    if (e.pointerType === 'mouse') mouseAt = e;
    if (stick?.id === e.pointerId) steer(e);
  };
  const lift = e => {
    if (stick?.id === e.pointerId) {
      stick = null;
      rest();
    }
  };
  root.onpointerup = lift;
  root.onpointercancel = lift;
  addEventListener('keydown', e => {
    if (root.hidden || cardOn || e.repeat) return;
    const i = '12345'.indexOf(e.key);
    if (i < 0 || !SKILL.KIT[p.c][i]) return;
    const q = SKILL.KIT[p.c][i],
      a = { q, drag: false };
    let c = shot(a);
    if (mouseAt && q.aim !== 'move') {
      const m = point({ x: mouseAt.clientX, y: mouseAt.clientY });
      c = { k: q.k, angle: Math.atan2(m.y - p.y, m.x - p.x), far: Math.hypot(m.x - p.x, m.y - p.y) };
    }
    casts.push(c);
  });
  // ------------------------------------------------------------------ cards
  function card(title, parts) {
    cardOn = true;
    aims.clear();
    stick = null;
    rest();
    const c = $$('div', 'dcard');
    c.onpointerdown = e => e.stopPropagation();
    c.append($$('h2', '', title), ...parts);
    root.append(c);
    ui.card = c;
    return c;
  }
  function close() {
    ui.card?.remove();
    ui.card = null;
    cardOn = false;
  }
  const rowOf = (list, now, pick) => {
    const r = $$('div', 'row');
    for (const [v, t] of list) {
      const b = $$('button', '', t);
      b.setAttribute('aria-pressed', v === now());
      b.onclick = () => {
        pick(v);
        keep();
        [...r.children].forEach((x, i) => x.setAttribute('aria-pressed', list[i][0] === now()));
      };
      r.append(b);
    }
    return r;
  };
  let hero = 0;
  function setup(done) {
    const ps = [];
    if (done) {
      const t = s.D.tally,
        me = t[p.id],
        b = t[SKILL.foeOf(s, p).id],
        T = $$('table');
      for (const [n, x, y] of [
        ['', 'You', SKILL.foeOf(s, p).name],
        ['Big hits landed', me.land + ' of ' + me.cast, b.land + ' of ' + b.cast],
        ['Dodged', me.dodge, b.dodge],
        ...(me.block || b.block ? [['Blocked', me.block, b.block]] : []),
        ['Sun shards', me.shard, b.shard],
      ]) {
        const r = $$('tr');
        r.append($$('td', '', n), $$('td', '', x), $$('td', '', y));
        T.append(r);
      }
      ps.push(T);
    } else
      ps.push(
        $$(
          'p',
          '',
          'Drag a skill to aim, let go to use it. A nearly right aim is helped a little. A small attack goes by itself.',
        ),
        $$('p', '', ''),
      );
    const tip = done ? null : ps[1],
      tell = () => {
        if (tip)
          tip.textContent = hero
            ? 'Knight: tap Greatsword three times in a row. The edge of the blade hits harder, the third blow stuns. Slow him with the Spear first.'
            : 'Mage: Snare first, then Sunbeam and Fireball: on a rooted enemy a tap is enough. Dash out of a blow just in time and hit back, and your dash returns.';
      };
    tell();
    ps.push(
      rowOf(
        [
          [0, 'Mage'],
          [1, 'Knight'],
        ],
        () => hero,
        v => {
          hero = v;
          tell();
        },
      ),
      rowOf(
        [
          ['Easy', 'Easy'],
          ['Normal', 'Normal'],
          ['Hard', 'Hard'],
        ],
        () => set.level,
        v => (set.level = v),
      ),
      rowOf(
        [
          [false, 'Aim yourself'],
          [true, 'Tap aims at enemy'],
        ],
        () => set.help,
        v => (set.help = v),
      ),
    );
    const r = $$('div', 'row'),
      go = $$('button', 'go', done ? 'Rematch' : 'Fight'),
      out = $$('button', '', 'Leave');
    go.onclick = () => start(hero);
    out.onclick = () => leave();
    r.append(go, out);
    ps.splice(done ? 1 : 2, 0, r);
    return card(
      done
        ? (s.D.score[0] > s.D.score[1] ? 'You win ' : 'You lose ') + s.D.score.join(' – ')
        : 'Duel of Skill',
      ps,
    );
  }
  // What happened, so a fight can be looked back at later: kept on this device and in your own private save.
  const LOG = 'sunfall.duels';
  let frames = 0,
    t0 = 0,
    saved = false;
  function record(end) {
    if (saved || !s?.D || !(s.D.time > 3)) return;
    saved = true;
    try {
      const D = s.D,
        b = SKILL.foeOf(s, p),
        clean = o =>
          Object.fromEntries(Object.entries(o).filter(([k, v]) => v && !(typeof v === 'number' && isNaN(v)))),
        one = {
          at: Date.now(),
          v: PATHS?.VERSION,
          end,
          hero: p.c ? 'Knight' : 'Mage',
          level: D.level,
          aim: set.help ? 'help' : 'self',
          score: D.score.slice(),
          rounds: D.rounds || [],
          secs: Math.round(D.time),
          near: +(D.near / D.time).toFixed(1),
          fps: Math.round(frames / Math.max(1, (performance.now() - t0) / 1000)),
          screen: innerWidth + 'x' + innerHeight,
          touch: matchMedia('(pointer:coarse)').matches,
          me: clean(D.tally[p.id]),
          foe: clean(D.tally[b.id]),
        };
      let all = [];
      try {
        all = JSON.parse(localStorage.getItem(LOG) || '[]');
      } catch {}
      all = [one, ...all].slice(0, 60);
      try {
        localStorage.setItem(LOG, JSON.stringify(all));
      } catch {}
      SAVES?.note?.('duels', all);
    } catch (e) {
      console.warn('Duel not recorded', e?.message);
    }
  }
  function start(c) {
    close();
    frames = 0;
    t0 = performance.now();
    saved = false;
    const name = p.name;
    s = SKILL.create(me, name, c, set.level);
    p = s.players[0];
    const worn = typeof PATHS !== 'undefined' && PATHS.worn?.(c);
    if (worn) p.outfit = worn;
    build();
  }
  function open() {
    document.body.dataset.duel = 'yes';
    root.hidden = false;
    hero = p.c;
    build();
    s.D.phase = 'wait';
    setup(false);
  }
  function leave() {
    record('left');
    close();
    root.hidden = true;
    delete document.body.dataset.duel;
    aims.clear();
    stick = null;
    finish(false);
    $('title').textContent = 'Duel of Skill · Choose your class';
  }
  // ------------------------------------------------------------------ every picture
  function stepAll(dt, u) {
    if (cardOn) return;
    const [x, y] = move();
    SKILL.step(s, dt, { x, y, casts });
    casts = [];
    frames++;
    if (s.D.phase === 'over' && !cardOn) {
      record('played');
      setup(true);
    }
  }
  function hud() {
    if (!ui) return;
    const b = SKILL.foeOf(s, p),
      D = s.D,
      t = s.time;
    ui.me.fill.style.width = (100 * p.hp) / C.maxHP(p) + '%';
    ui.foe.fill.style.width = (100 * b.hp) / C.maxHP(b) + '%';
    for (const [k, e] of ui.foe.list) e.className = b.K[k] > t ? 'off' : '';
    ui.score.textContent = D.score.join(' – ');
    const left = D.phase === 'fight' ? SKILL.N.sudden - (t - D.began) : null;
    ui.clock.textContent = left == null ? '' : left > 0 ? Math.ceil(left) + 's' : 'The sun burns';
    const big = cardOn
      ? ''
      : D.phase === 'ready'
        ? D.at - t > 0.5
          ? 'Round ' + D.round
          : 'Fight!'
        : D.phase === 'done'
          ? D.last === p.id
            ? 'Round won'
            : 'Round lost'
          : D.phase === 'fight' && t - D.began < 0.5
            ? 'Fight!'
            : D.phase === 'fight' && D.call > t && D.shard
              ? '☀ Sun shard'
              : '';
    if (ui.big.textContent !== big) {
      ui.big.textContent = big;
      ui.big.classList.toggle('call', big[0] === '☀');
    }
    for (const { q, b: e, cd, num, name } of ui.keys) {
      const r = SKILL.rule(p, q.k),
        left = Math.max(0, (p.K[q.k] || 0) - t),
        live = p.wind?.k === q.k;
      cd.style.setProperty('--cd', Math.min(100, (left / r.cd) * 100) + '%');
      num.textContent = left > 0.05 ? (left < 1 ? left.toFixed(1) : Math.ceil(left)) : '';
      e.classList.toggle('live', live);
      const combo = q.k === 'sword' && p.combo?.end > t;
      e.classList.toggle(
        'hot',
        !left && (combo || (q.big && (p.sun || p.edge > t || SKILL.stuck(SKILL.foeOf(s, p), t)))),
      );
      const label =
        q.k === 'sword'
          ? 'Sword ' + ((combo ? p.combo.i : 0) + 1)
          : live && q.k === 'beam'
            ? 'Call off'
            : q.name;
      if (name.textContent !== label) name.textContent = label;
    }
    if (typeof sounds === 'function') sounds();
  }
  // Signs on the ground: painted under the heroes, so they never hide anybody.
  function ground(t) {
    if (!s.D) return;
    const q = SKILL.N.arena,
      X = v => v * S;
    g.save();
    g.strokeStyle = '#ffe2a055';
    g.lineWidth = 2;
    g.setLineDash([10, 8]);
    g.strokeRect(X(q.x0) - 12, X(q.y0) - 8, X(q.x1 - q.x0) + 24, X(q.y1 - q.y0) + 20);
    g.setLineDash([]);
    const sh = s.D.shard;
    if (sh) {
      const x = X(sh.x),
        y = X(sh.y),
        k = 0.5 + 0.5 * Math.sin(t * 4);
      artGlow(x, y, 84, '#ffc04a', 0.6 + 0.25 * k);
      label('SUN SHARD', x, y - 34, '#ffe39a', 11);
      ring(x, y, SKILL.N.shard.r * S, '#ffe09a', 2);
      if (sh.take > 0)
        ring(
          x,
          y,
          SKILL.N.shard.r * S,
          '#ffffff',
          5,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * Math.min(1, sh.take),
        );
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + t * 0.7;
        line(
          x + Math.cos(a) * 10,
          y - 10 + Math.sin(a) * 8,
          x + Math.cos(a) * (17 + 3 * k),
          y - 10 + Math.sin(a) * (14 + 3 * k),
          '#ffd36a',
          2.6,
        );
      }
      dot(x, y - 10, 8, '#5a3208');
      dot(x, y - 10, 6.4, '#ffd05a');
      dot(x - 1.5, y - 12, 2.6, '#fffbe0');
    }
    for (const o of s.shots)
      if (o.to) {
        const mine = o.id === me;
        vxAimTarget(X(o.to.x), X(o.to.y), o.r * S, mine ? '#ffce7a' : '#ff5a3c', t);
      }
    for (const a of s.players) {
      if (a.hp <= 0) continue;
      const x = X(a.x),
        y = X(a.y),
        col = a === p ? '#ffd98a' : '#ff4a34',
        w = a.wind;
      if (w?.k === 'sword') {
        const u = Math.min(1, (t - w.born) / (w.end - w.born)),
          b = SKILL.blow(a, w);
        if (b.r) {
          dot(X(b.x), X(b.y), b.r * S, col + '2e');
          dot(X(b.x), X(b.y), b.r * S * u, col + '40');
          ring(X(b.x), X(b.y), b.r * S, col, 2.4);
        } else {
          const cone = (r0, r1, al) => {
            g.fillStyle = col + al;
            g.beginPath();
            g.arc(x, y, r1 * S, w.angle - b.half, w.angle + b.half);
            g.arc(x, y, r0 * S, w.angle + b.half, w.angle - b.half, true);
            g.closePath();
            g.fill();
          };
          cone(0, b.far * 0.68, '26');
          cone(b.far * 0.68, b.far, '5c');
          cone(0, b.far * u, '30');
          g.strokeStyle = col;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x, y, b.far * S, w.angle - b.half, w.angle + b.half);
          g.stroke();
        }
      }
      if (w?.k === 'beam') {
        const e = C.endpoint(s, a, w.angle, SKILL.N.mage.beam.range);
        g.save();
        g.globalAlpha = 0.16 + 0.2 * Math.min(1, (t - w.born) / (w.end - w.born));
        g.lineCap = 'round';
        line(x, y, X(e.x), X(e.y), col, SKILL.N.mage.beam.r * 2 * S);
        g.restore();
      }
      if (w && (w.k === 'snare' || w.k === 'spear')) {
        const c = w.k === 'snare' ? '#94e6ff' : '#ffc075';
        ring(x, y, 15, c, 3, -1.57, -1.57 + 6.28 * Math.min(1, (t - w.born) / (w.end - w.born)));
      }
      if (a.root > t) {
        for (let i = 0; i < 7; i++) {
          const n = i * 0.9 + a.id;
          poly(
            '#bff0ff',
            x + Math.cos(n) * 14 - 3,
            y + Math.sin(n) * 8 + 3,
            x + Math.cos(n) * 17,
            y + Math.sin(n) * 9 - 11,
            x + Math.cos(n) * 14 + 4,
            y + Math.sin(n) * 8 + 3,
          );
        }
        ring(
          x,
          y,
          20,
          '#94e6ff',
          3,
          -1.57,
          -1.57 + 6.28 * Math.min(1, (a.root - t) / SKILL.N.mage.snare.root),
        );
      }
      if (a.stun > t) {
        ring(x, y, 20, '#ffe08a', 3, -1.57, -1.57 + 6.28 * Math.min(1, (a.stun - t) / 0.85));
        for (let i = 0; i < 3; i++) {
          const n = t * 5 + i * 2.1,
            X0 = x + Math.cos(n) * 15,
            Y0 = y + Math.sin(n) * 8;
          poly('#ffe08a', X0, Y0 - 5, X0 + 4, Y0, X0, Y0 + 5, X0 - 4, Y0);
        }
      }
      if (a.sun) {
        artGlow(x, y - 8, 40, '#ffb52e', 0.6);
        ring(x, y, 22 + Math.sin(t * 6) * 1.5, '#ffd36a', 2);
      } else if (a.edge > t) ring(x, y, 22, '#9dfff0', 1.6);
      if (a.shield) {
        g.fillStyle = '#ffdf9a55';
        g.strokeStyle = t - a.shield.born < SKILL.N.knight.guard.perfect ? '#ffffff' : '#ffc76a';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(x, y, 26, a.shield.angle - 1.25, a.shield.angle + 1.25);
        g.stroke();
      }
    }
    for (const a of aims.values())
      if (a.drag) {
        const c = shot(a),
          r = SKILL.rule(p, c.k),
          x = X(p.x),
          y = X(p.y);
        if (c.k === 'sword') {
          const i = p.combo?.end > t ? p.combo.i : 0,
            b = SKILL.blow(p, { i, angle: c.angle });
          if (b.r) ring(X(b.x), X(b.y), b.r * S, '#fff1c0', 2);
          else {
            g.strokeStyle = '#fff1c0';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x, y);
            g.arc(x, y, b.far * S, c.angle - b.half, c.angle + b.half);
            g.closePath();
            g.stroke();
          }
        } else if (a.q.aim === 'spot') {
          const e = C.endpoint(s, p, c.angle, c.far);
          vxAimLane(x, y - 6, X(e.x), X(e.y) - 6, '#ffe3a0', t, 1.5);
          if (c.k === 'fire') vxAimTarget(X(e.x), X(e.y), r.r * S, '#ffbc70', t);
          else
            for (const d of [-1, 0, 1])
              ring(X(e.x) - Math.sin(c.angle) * d * S, X(e.y) + Math.cos(c.angle) * d * S, 12, '#d8b0ff', 2);
        } else {
          const e = C.endpoint(s, p, c.angle, r.range || r.far || 2);
          if (r.r) {
            g.save();
            g.globalAlpha = 0.32;
            g.lineCap = 'round';
            line(x, y - 8, X(e.x), X(e.y) - 8, '#ffe3a0', r.r * 2 * S);
            g.restore();
          }
          vxAimLane(x, y - 8, X(e.x), X(e.y) - 8, '#ffe3a0', t, 2);
        }
      }
    g.restore();
  }
  // The camera leans towards the enemy and keeps the fight clear of the buttons on the right.
  let lean = [0, 0];
  function look() {
    const b = SKILL.foeOf(s, p),
      x = cardOn ? 0 : SKILL.cl((b.x - p.x) * 0.42, -2.6, 4) + (b.hp > 0 ? 0.8 : 0),
      y = cardOn ? 0 : SKILL.cl((b.y - p.y) * 0.5, -2, 1.6);
    lean[0] += (x - lean[0]) * 0.07;
    lean[1] += (y - lean[1]) * 0.07;
    return lean;
  }
  return {
    ahead,
    open,
    step: stepAll,
    hud,
    ground,
    look,
    get level() {
      return set.level;
    },
  };
})();
