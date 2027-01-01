'use strict';
// WAR v21: the God War screen. Score, shrine markers, your team's health, the next god after a death, the result.
// Every rule lives in world.js (section GOD WAR); this file only shows it.
const WAR = (() => {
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
  const BLUE = '#6fb4ff',
    RED = '#ff7d72',
    GOLD = '#ffd879',
    tone = t => (t == null ? GOLD : t ? RED : BLUE),
    side = t => (t ? 'Red' : 'Blue'),
    NAME = { bridge: 'Bridge', roof: 'Roof', tunnel: 'Tunnel' };
  const css = el('style');
  css.textContent = `
#warBar{position:absolute;top:calc(6px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:5;display:grid;grid-template-columns:auto auto auto;gap:3px 10px;align-items:center;padding:6px 12px;border:1px solid #bc9f68aa;border-top:2px solid #bd9759;border-radius:9px;background:linear-gradient(130deg,#142c34f2,#09181ff2);pointer-events:none;font:700 13px system-ui;color:#f8e9c9}
#warBar b{font:700 20px Georgia,serif;font-variant-numeric:tabular-nums}#warBar b:first-child{color:${BLUE};text-align:right}#warBar b.red{color:${RED}}#warBar .clock{text-align:center;font-variant-numeric:tabular-nums}
#warBar .lines{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:4px;min-width:170px}#warBar .lines i{height:5px;border-radius:3px;background:#ffffff1c;overflow:hidden;display:block}#warBar .lines i u{display:block;height:100%;width:0}#warBar .lines i:first-child u{background:${BLUE};margin-left:auto}#warBar .lines i:last-child u{background:${RED}}
#warTeam{position:absolute;left:calc(10px + env(safe-area-inset-left));top:calc(168px + env(safe-area-inset-top));z-index:4;display:grid;gap:3px;width:104px;pointer-events:none}
#warTeam div{position:relative;height:16px;border-radius:4px;background:#07101acc;border:1px solid #ffffff22;overflow:hidden;font:600 10px/16px system-ui;color:#fff}#warTeam div u{position:absolute;inset:0;transform-origin:left;background:#3f8f5c}#warTeam div.low u{background:#c1492f}#warTeam div span{position:absolute;inset:0 5px;display:flex;justify-content:space-between;text-decoration:none}#warTeam div.out{opacity:.5}
.warMark{position:absolute;z-index:3;left:0;top:0;pointer-events:none;font:700 11px/1.15 system-ui;text-align:center;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap;will-change:transform}.warMark i{display:block;width:30px;height:30px;margin:0 auto 1px;border-radius:50%;border:2px solid currentColor;background:radial-gradient(#1c2a33,#0a1420);font:700 15px/28px system-ui;font-style:normal}
#warCall{position:absolute;left:50%;top:24%;transform:translateX(-50%);z-index:6;pointer-events:none;text-align:center;width:min(92vw,520px);font:22px/1.2 Georgia,serif;color:#ffe9bd;text-shadow:0 2px 4px #000,0 0 14px #000;opacity:0;transition:opacity .25s}#warCall.on{opacity:1}#warCall small{display:block;font:600 13px system-ui;color:#f2ead8}
#warCard{position:absolute;inset:0;z-index:12;display:grid;place-items:center;background:#050a12a6;pointer-events:auto;overflow:auto}#warCard[hidden]{display:none}#warCard article{width:min(440px,92vw);max-height:96dvh;overflow:auto;box-sizing:border-box;padding:16px;border:1px solid #977749;border-radius:12px;background:radial-gradient(ellipse at 30% 0%,#1d3340,#0a1422 68%);color:#eff5fa;font-size:14px;text-align:center}
#warCard h2{margin:0 0 4px;font:26px Georgia,serif;color:#ffebbe}#warCard p{margin:0 0 10px}#warCard .pick{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#warCard .pick button{min-height:78px;padding:8px 4px;text-transform:none;letter-spacing:0;font:17px Georgia,serif}#warCard .pick small{display:block;font:600 11px/1.25 system-ui;color:#c8d4d6;margin-top:4px}#warCard .pick button[aria-pressed=true]{outline:3px solid #ffe28a}
#warCard table{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 12px;font-variant-numeric:tabular-nums}#warCard td,#warCard th{padding:3px 4px;text-align:right;border-top:1px solid #ffffff14}#warCard td:first-child,#warCard th:first-child{text-align:left}#warCard tr.me{background:#ffe28a22}#warCard .row{display:flex;gap:8px;justify-content:center;margin:0}
#hud #warCall small,#hud #warCard small{text-transform:none!important;letter-spacing:0!important}#paths{flex-wrap:wrap;max-width:96vw}
body[data-war=yes] :is(#score,#place,#hunt,#rival,#bossBar,#pathReady,#pathPanel,#sunCompass,#omen){display:none!important}
@media(max-width:720px) and (orientation:portrait){#warBar{left:auto;right:calc(6px + env(safe-area-inset-right));transform:none;padding:5px 9px;gap:3px 7px;font-size:12px}#warBar b{font-size:17px}#warBar .lines{min-width:120px}#warTeam{top:calc(176px + env(safe-area-inset-top));left:calc(6px + env(safe-area-inset-left));width:88px}}
@media(max-height:510px){#warTeam{top:calc(150px + env(safe-area-inset-top));width:84px;gap:2px}#warTeam div{height:13px;font-size:9px;line-height:13px}#warCall{font-size:18px;top:20%}#warCard article{padding:8px 14px;width:min(620px,92vw)}#warCard h2{font-size:20px}#warCard p{margin:0 0 4px}#warCard table{font-size:11px;margin:2px 0 6px}#warCard td,#warCard th{padding:1px 4px}#warCard .result{padding:6px 14px}#warCard .row button{min-height:34px;padding:4px 16px}#warNote{display:none}}
#warNote{width:min(560px,94%);margin:8px auto;padding:10px 14px;box-sizing:border-box;border-radius:9px;border:1px solid #bb955f88;background:#0f1c27e6;color:#e9efec;font-size:14px;line-height:1.4;text-align:left}#warNote[hidden]{display:none}`;
  document.head.append(css);

  const bar = el('div'),
    blue = el('b', '', '0'),
    clock = el('span', 'clock', '8:00'),
    red = el('b', 'red', '0'),
    lines = el('div', 'lines'),
    lb = el('u'),
    lr = el('u');
  bar.id = 'warBar';
  put(lines, put(el('i'), lb), put(el('i'), lr));
  put(bar, blue, clock, red, lines);
  const team = el('div'),
    call = el('div'),
    card = el('div'),
    marks = [0, 1, 2].map(() => {
      const m = el('div', 'warMark'),
        i = el('i'),
        t = el('span');
      put(m, i, t);
      return { m, i, t };
    });
  team.id = 'warTeam';
  call.id = 'warCall';
  card.id = 'warCard';
  card.hidden = true;
  for (const e of [bar, team, call, ...marks.map(q => q.m)]) e.hidden = true;
  $('hud').append(bar, team, call, card, ...marks.map(q => q.m));
  const note = el(
    'p',
    '',
    '6 against 6, everyone a god. Hold the sun shrines on the bridges, on the roofs and in the tunnels. You have three gods, then you fight on as a mortal. A healer helps a lot. This is a test: your real characters are safe.',
  );
  note.id = 'warNote';
  note.hidden = true;
  $('name').closest('.row').before(note);

  const live = () => playing && !!s.war,
    mine = () => s.war.score[p.team];
  let seen = {},
    shown = '',
    callEnd = 0,
    queue = [],
    before = 0,
    wasDead = false,
    picked = null,
    over = false;
  function say(big, small) {
    queue.push([big, small]);
    if (queue.length > 2) queue.shift();
  }
  function start() {
    seen = {};
    shown = '';
    queue = [];
    callEnd = 0;
    wasDead = false;
    picked = null;
    over = false;
    before = choice;
    card.hidden = true;
    say('Hold the sun shrines', 'Bridge, roof and tunnel · first to ' + C.war.goal);
  }
  function create(name) {
    return C.warCreate({
      id: me,
      c: choice,
      name,
      runes: typeof BUILDS !== 'undefined' ? BUILDS.chosen(choice) : undefined,
      school: typeof BUILDS !== 'undefined' ? BUILDS.school(choice) : 0,
    });
  }
  const where = q => NAME[q.kind] + ' · ' + C.district({ x: q.x, y: q.y, z: q.z });

  function events() {
    const m = s.war;
    for (const q of m.shrines) {
      const k = seen[q.kind],
        opened = s.time >= q.open;
      if (k && k.id !== q.id)
        say(
          (q.value === 2 ? 'Double shrine: ' : 'New shrine: ') + NAME[q.kind].toLowerCase(),
          C.district(q) + ' · opens in ' + Math.ceil(q.open - s.time) + ' s',
        );
      else if (k && q.owner != null && k.owner !== q.owner)
        say(
          (q.owner === p.team ? 'We hold the ' : 'They hold the ') + NAME[q.kind].toLowerCase(),
          q.value === 2 ? 'Worth double' : '',
        );
      seen[q.kind] = { id: q.id, owner: q.owner, opened };
    }
    const now = performance.now();
    if (now > callEnd) {
      if (queue.length) {
        const [a, b] = queue.shift();
        call.replaceChildren(a, el('small', '', b));
        call.classList.add('on');
        callEnd = now + 2300;
      } else call.classList.remove('on');
    }
  }
  function paintBar() {
    const m = s.war,
      left = Math.max(0, Math.ceil(m.end - Math.max(s.time, m.start))),
      a = Math.floor(m.score[0]),
      b = Math.floor(m.score[1]),
      key = [left, a, b].join();
    if (key === shown) return;
    shown = key;
    blue.textContent = a;
    red.textContent = b;
    clock.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    lb.style.width = Math.min(100, (a / C.war.goal) * 100) + '%';
    lr.style.width = Math.min(100, (b / C.war.goal) * 100) + '%';
  }
  let rows = [];
  function paintTeam() {
    const list = s.players.filter(a => a.team === p.team && a.id !== me).sort((a, b) => a.id - b.id);
    while (rows.length < list.length) {
      const box = el('div'),
        u = el('u'),
        t = el('span'),
        n = el('b'),
        r = el('i');
      r.style.fontStyle = 'normal';
      put(t, n, r);
      put(box, u, t);
      team.append(box);
      rows.push({ box, u, n, r, k: '' });
    }
    rows.forEach((q, i) => {
      const a = list[i];
      q.box.hidden = !a;
      if (!a) return;
      const f = Math.max(0, a.hp / C.maxHP(a)),
        z = a.z === p.z ? '' : a.z < 0 ? '↓' : a.z > p.z ? '↑' : '↓',
        k = [a.name, Math.round(f * 40), z, a.godsLeft, !!a.medic].join();
      if (k === q.k) return;
      q.k = k;
      q.n.textContent = (a.medic ? '✚ ' : '') + a.name;
      q.r.textContent = a.hp <= 0 ? '✕' : z + '★'.repeat(Math.max(0, a.godsLeft));
      q.u.style.transform = 'scaleX(' + f + ')';
      q.box.className = a.hp <= 0 ? 'out' : f < 0.4 ? 'low' : '';
    });
  }
  // A marker for every shrine you cannot see: at the edge of the screen, or above the stairs when it lies on another floor.
  function paintMarks() {
    const w = innerWidth,
      h = innerHeight,
      tall = h > w,
      put = [];
    s.war.shrines.forEach((q, i) => {
      const { m, i: ic, t } = marks[i],
        X = ox + (q.x - q.z) * S * zoom,
        Y = oy + (q.y - q.z) * S * zoom,
        l = tall ? 34 : 210,
        r = w - (tall ? 34 : 345),
        u = tall ? 150 : 84,
        d = h - (tall ? 372 : 96),
        inside = X > l - 10 && X < r + 10 && Y > u && Y < d,
        here = q.z === p.z;
      if (inside && here && s.time >= q.open) {
        m.hidden = true;
        return;
      }
      m.hidden = false;
      const x = Math.max(l, Math.min(r, X));
      let y = Math.max(u, Math.min(d, Y));
      for (const o of put)
        if (Math.abs(o.x - x) < 74 && Math.abs(o.y - y) < 46) y = o.y + (o.y + 46 > d ? -46 : 46);
      put.push({ x, y });
      const wait = q.open - s.time,
        near = C.D(p, q);
      ic.textContent =
        q.value === 2
          ? '2×'
          : here
            ? inside
              ? '☀'
              : ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][
                  ((Math.round(Math.atan2(Y - y || Y - h / 2, X - x || X - w / 2) / (Math.PI / 4)) % 8) + 8) %
                    8
                ]
            : q.z < 0 || q.z < p.z
              ? '⇣'
              : '⇡';
      t.textContent = NAME[q.kind] + ' ' + (wait > 0 ? Math.ceil(wait) + ' s' : Math.round(near) + ' m');
      m.style.color = tone(q.owner);
      m.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
    });
  }
  // ---------------------------------------------------------------- on the ground: his gold sun, in a ring of the owner's colour
  function shrine(q, t) {
    const R = C.war.r * S,
      col = tone(q.owner),
      wait = q.open - t,
      pulse = Math.sin(t * 3);
    g.save();
    g.scale(1, 0.8);
    g.globalAlpha = wait > 0 ? 0.16 : 0.2;
    dot(0, 0, R, col);
    g.globalAlpha = 1;
    if (wait > 0) {
      g.setLineDash([7, 6]);
      ring(0, 0, R, '#ffd87999', 2);
      g.setLineDash([]);
      ring(0, 0, R * (1 - wait / C.war.warn) * 0.98, '#fff1b8', 2.5);
    } else {
      ring(0, 0, R, '#2a1a0c', 5);
      ring(0, 0, R, col, 3);
      ring(0, 0, R * 0.62, '#ffe7a855', 1.4, t * 0.4, t * 0.4 + 5);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6 + t * 0.12;
        line(
          Math.cos(a) * R * 0.68,
          Math.sin(a) * R * 0.68,
          Math.cos(a) * R * 0.86,
          Math.sin(a) * R * 0.86,
          '#ffe28a88',
          2,
        );
      }
      if (q.by != null && q.hold < 1)
        ring(0, 0, R - 5, tone(q.by), 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q.hold);
    }
    g.restore();
    const y = -46 + pulse * 3,
      size = q.value === 2 ? 19 : 14;
    g.globalAlpha = wait > 0 ? 0.5 : 1;
    artGlow(0, y, size * 3.4, col, 0.4);
    g.globalAlpha = 1;
    if (wait <= 0) {
      g.globalAlpha = 0.28;
      poly('#ffe9a8', -5, -4, 5, -4, 9, y, -9, y);
      g.globalAlpha = 1;
    }
    if (typeof ASCEND !== 'undefined') ASCEND.emblem(g, 0, y, size, q.value === 2 ? 6 : 3);
    else dot(0, y, size, GOLD);
    label(
      wait > 0
        ? 'Opens in ' + Math.ceil(wait)
        : q.value === 2
          ? 'DOUBLE'
          : q.owner == null
            ? 'Hold this'
            : side(q.owner),
      0,
      y - size - 15,
      wait > 0 ? '#ffe7b0' : col,
      11,
    );
    if (wait <= 0 && q.near && q.near[0] && q.near[1]) label('CONTESTED', 0, 18, '#fff2c8', 10);
  }
  // On the map, seen from every floor.
  function chart(ctx) {
    for (const q of s.war.shrines) {
      const r = q.value === 2 ? 1.9 : 1.45;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.fillStyle = tone(q.owner);
      ctx.strokeStyle = '#1b1208';
      ctx.lineWidth = 0.4;
      ctx.globalAlpha = s.time < q.open ? 0.55 : 1;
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
      ctx.fillText({ bridge: 'B', roof: 'R', tunnel: 'T' }[q.kind], 0, 0.1);
      ctx.restore();
    }
  }
  // ---------------------------------------------------------------- death: choose who walks in next
  const kitOf = c => (typeof BUILDS !== 'undefined' ? BUILDS.chosen(c) : null);
  let count = null;
  function fallen() {
    const left = Math.max(0, (p.godsLeft || 0) - 1),
      art = el('article');
    picked = null;
    put(
      art,
      el('h2', '', p.ascended ? 'Your god has fallen' : 'You have fallen'),
      el(
        'p',
        '',
        left > 1
          ? left + ' gods left. Who is next?'
          : left === 1
            ? 'Your last god. Who is next?'
            : 'No gods left. You fight on as a mortal. Who is next?',
      ),
    );
    const box = el('div', 'pick');
    C.classes.forEach((q, c) => {
      const kit = kitOf(c) || [],
        b = btn('', () => {
          picked = c;
          p.nextClass = c;
          p.nextRunes = kitOf(c) || undefined;
          p.nextSchool = typeof BUILDS !== 'undefined' ? BUILDS.school(c) : 0;
          p.ready = true;
          [...box.children].forEach((o, i) => o.setAttribute('aria-pressed', i === c));
        });
      put(b, q.name, el('small', '', kit.map(id => C.runeBook[id]?.name).join(' · ')));
      b.style.setProperty('--accent', q.color);
      box.append(b);
    });
    count = el('p', '', '');
    count.style.margin = '10px 0 0';
    put(art, box, count);
    card.replaceChildren(art);
    card.hidden = false;
  }
  function result() {
    over = true;
    const m = s.war,
      win = m.winner === p.team,
      art = el('article', 'result'),
      n = a => a.tally || {};
    put(
      art,
      el('h2', '', m.winner == null ? 'A draw' : win ? 'Victory' : 'Defeat'),
      el('p', '', 'Blue ' + Math.floor(m.score[0]) + ' · Red ' + Math.floor(m.score[1])),
    );
    const table = el('table'),
      head = el('tr');
    for (const t of ['', 'Kills', 'Deaths', 'Helped', 'Healed', 'Shrines']) head.append(el('th', '', t));
    table.append(head);
    for (const a of s.players
      .slice()
      .sort((a, b) => a.team - b.team || (n(b).kills || 0) - (n(a).kills || 0))) {
      const q = n(a),
        tr = el('tr', a.id === me ? 'me' : ''),
        name = el('td', '', (a.medic ? '✚ ' : '') + a.name);
      name.style.color = tone(a.team);
      tr.append(name);
      for (const v of [q.kills, q.deaths, q.assists, q.healed, q.shrines])
        tr.append(el('td', '', v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : Math.round(v || 0)));
      table.append(tr);
    }
    const again = btn('Fight again', () => {
        quit();
        $('enter').click();
      }),
      menu = btn('Menu', () => quit());
    again.className = 'brass';
    put(art, table, put(el('div', 'row'), again, menu));
    card.replaceChildren(art);
    card.hidden = false;
  }
  function quit() {
    if (!playing) return;
    finish(false);
  }
  // Called by finish(): back to the class you started with.
  function done() {
    card.hidden = true;
    document.body.dataset.war = 'no';
    for (const e of [bar, team, call, ...marks.map(q => q.m)]) e.hidden = true;
    choice = before;
    $('title').textContent = over
      ? 'God War · ' + (s.war.winner == null ? 'Draw' : s.war.winner === p.team ? 'Victory' : 'Defeat')
      : 'God War · You left the field';
  }
  let slow = 0;
  function frame(t) {
    note.hidden = mode !== 4 || playing;
    if (!live()) return;
    // A new life is a new fighter in the world: take him over.
    const now = s.players.find(a => a.id === me);
    if (now && now !== p) {
      p = now;
      choice = p.c;
      clear();
      card.hidden = true;
      wasDead = false;
      if (typeof BUILDS !== 'undefined') BUILDS.start();
      lastHP = p.hp;
      previous = {};
      if (!p.ascended) say('A mortal again', 'You still count at the shrines');
    }
    document.body.dataset.war = 'yes';
    paintMarks();
    if (t - slow < 90) return;
    slow = t;
    for (const e of [bar, team, call]) e.hidden = false;
    events();
    paintBar();
    paintTeam();
    if (s.war.phase === 'over') {
      if (!over) result();
      return;
    }
    if (p.hp <= 0) {
      if (!wasDead) {
        wasDead = true;
        clear();
        fallen();
      }
      if (count) {
        const n = Math.max(0, Math.ceil(p.dead - s.time)),
          late = Math.max(0, Math.ceil(p.dead + 6 - s.time)),
          text = picked != null ? (n ? 'Back in ' + n : '') : 'Tap a class · ' + (n || late);
        if (count.textContent !== text) count.textContent = text;
      }
    }
  }
  return {
    create,
    start,
    frame,
    shrine,
    chart,
    done,
    get note() {
      return note;
    },
  };
})();
