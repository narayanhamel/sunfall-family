// Duel of Skill (v33 test). One Mage against one Knight, no items, no levels. Every big hit can be missed,
// dodged, blocked or interrupted. It draws with the game's own art, but has its own rules: nothing here touches the War City.
const SKILL = (() => {
  'use strict';
  // ------------------------------------------------------------------ numbers to tune
  const N = {
    arena: { x0: 5, y0: 10.4, x1: 20.6, y1: 17.5 },
    wins: 3,
    sudden: 75,
    steady: 3, // seconds nobody can root or stun you again
    perfect: 1.25, // next big hit after a perfect dodge or block
    shard: { every: 15, first: 8, take: 0.8, r: 0.9, boost: 1.25 },
    speed: [4.2, 4.05],
    mage: {
      basic: { cd: 0.95, range: 6.2, speed: 9, n: 7 },
      snare: { cd: 7, wind: 0.18, speed: 10, range: 8, r: 0.7, n: 30, root: 1.75 },
      beam: { cd: 5.5, wind: 0.45, r: 0.78, range: 8.2, n: 135, cancel: 1.4, walk: 0.45 },
      fire: { cd: 4.2, wind: 0.12, speed: 8, range: 7, r: 1.2, n: 68, edge: 0.5, shatter: 1.5 },
      dash: { cd: 6.5, time: 0.2, far: 2.8, free: 0.34 },
      wall: { cd: 11, last: 3, range: 2.6 },
    },
    knight: {
      basic: { cd: 0.9, range: 1.55, n: 8 },
      spear: { cd: 7, wind: 0.3, speed: 11, range: 6.8, r: 0.5, n: 24, slow: 1.9 },
      sword: {
        cd: 6.5,
        gap: 2.6,
        wind: [0.42, 0.42, 0.55],
        rest: 0.16,
        far: [2.7, 2.3, 1.75],
        n: [42, 50, 72],
        tip: 1.4,
        half: [0.42, 0.95, 0],
        r: 1.25,
        stun: 0.85,
        walk: 0.45,
      },
      guard: { cd: 6.5, last: 1, perfect: 0.32, cut: 0.2, half: 1.25 },
      dash: { cd: 6.5, time: 0.26, far: 3.4, free: 0.24 },
    },
    flow: { after: 1.6, left: 0.35 }, // land a big hit this soon after a dash and the dash is nearly back
    soft: { Easy: 0.24, Normal: 0.15, Hard: 0.08 }, // how far (radians) a dragged aim bends towards the enemy
    easy: { hit: 0.75, slow: 1.3 }, // the Easy bot hits softer and swings slower
    shardWish: { Easy: 0.3, Normal: 0.65, Hard: 1 },
    bots: {
      // reaction time, how far off the aim is (tiles), chance to answer a threat, pause between plans
      Easy: { see: 0.55, off: 1, answer: 0.35, think: [0.7, 1.3] },
      Normal: { see: 0.36, off: 0.55, answer: 0.62, think: [0.35, 0.8] },
      Hard: { see: 0.24, off: 0.28, answer: 0.85, think: [0.12, 0.4] },
    },
  };
  const TAU = Math.PI * 2,
    rnd = () => Math.random(),
    cl = (v, a, b) => (v < a ? a : v > b ? b : v),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    dir = (a, b) => Math.atan2(b.y - a.y, b.x - a.x),
    turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  // Buttons per class: key, name, icon, how it is aimed.
  const KIT = [
    [
      { k: 'snare', name: 'Snare', icon: 8, aim: 'line', big: 1 },
      { k: 'beam', name: 'Sunbeam', icon: 4, aim: 'line', big: 1 },
      { k: 'fire', name: 'Fireball', icon: 0, aim: 'spot', big: 1 },
      { k: 'dash', name: 'Dodge', icon: 6, aim: 'move' },
      { k: 'wall', name: 'Wall', icon: 3, aim: 'spot' },
    ],
    [
      { k: 'spear', name: 'Spear', icon: 20, aim: 'line', big: 1 },
      { k: 'sword', name: 'Greatsword', icon: 4, aim: 'line', big: 1 },
      { k: 'guard', name: 'Guard', icon: 5, aim: 'line' },
      { k: 'dash', name: 'Charge', icon: 6, aim: 'move' },
    ],
  ];
  const rule = (a, k) => (a.c ? N.knight : N.mage)[k];
  // ------------------------------------------------------------------ small tools
  function say(s, o, text, color = '#fff6a0', life = 0.7) {
    s.fx.push({ type: 'hit', x: o.x, y: o.y, z: 0, r: 1, color, life, end: s.time + life, text });
  }
  function show(s, o, type, color, r, life = 0.35, extra = {}) {
    s.fx.push({ type, x: o.x, y: o.y, z: 0, r, color, life, end: s.time + life, ...extra });
  }
  const foeOf = (s, a) => s.players.find(o => o !== a);
  const stuck = (a, t) => a.root > t || a.stun > t;
  function walk(s, a, x, y, d) {
    const l = Math.hypot(x, y);
    if (!l || !d) return;
    C.move(s, a, (x / l) * d, (y / l) * d);
    const q = N.arena;
    a.x = cl(a.x, q.x0, q.x1);
    a.y = cl(a.y, q.y0, q.y1);
    const o = foeOf(s, a);
    if (o && o.hp > 0 && !(a.dash?.free > s.time)) {
      const l = dist(a, o);
      if (l < 0.62 && l > 0) {
        a.x += ((a.x - o.x) / l) * (0.62 - l);
        a.y += ((a.y - o.y) / l) * (0.62 - l);
      }
    }
  }
  function stop(s, a, why) {
    // interrupted: the skill is gone, but its pause is short
    const w = a.wind;
    if (!w) return false;
    a.wind = null;
    a.beam = null;
    a.K[w.k] = s.time + Math.min(2.5, rule(a, w.k).cd * 0.5);
    if (a.combo) a.combo = null;
    say(s, a, why || 'INTERRUPTED', '#ffb0a0', 0.9);
    return true;
  }
  function hold(s, b, kind, sec) {
    const t = s.time;
    if (b.steady > t) {
      say(s, b, 'STEADY', '#c8f6ff', 0.6);
      return false;
    }
    b[kind] = t + sec;
    b.steady = t + sec + N.steady;
    b.dash = null;
    stop(s, b);
    say(s, b, kind === 'root' ? 'ROOTED' : 'STUNNED', '#ffdc91', 0.8);
    return true;
  }
  // Out of a big hit just in time: the reward for a dash with an eye on the enemy.
  function evade(s, b) {
    const t = s.time,
      q = b.K;
    if (b.slip > t) return;
    b.slip = t + 0.6;
    b.edge = t + 4;
    q.dash = Math.min(q.dash, t + rule(b, 'dash').cd * 0.3);
    say(s, b, 'DODGED', '#9dfff0', 0.9);
    show(s, b, 'ring', '#80fff1', 1.1, 0.4);
    s.D.tally[b.id].dodge++;
  }
  const slipped = (s, b, was) => b.from && s.time - b.from.t < 0.55 && was(b.from);
  // Every hit in the duel goes through here. Returns how it ended.
  function hurt(s, a, b, n, o = {}) {
    const t = s.time;
    if (b.hp <= 0 || s.D.phase !== 'fight') return 'none';
    if (b.dash?.free > t) {
      if (!o.small) evade(s, b);
      return 'dodge';
    }
    const from = o.from ?? dir(b, a);
    if (b.shield && t < b.shield.end && turn(from, b.shield.angle) < N.knight.guard.half) {
      const sharp = t - b.shield.born < N.knight.guard.perfect;
      show(s, b, 'ring', '#79ffc5', 1, 0.3);
      if (!o.small) {
        s.D.tally[b.id].block++;
        if (sharp) {
          b.edge = t + 4;
          b.K.sword = t;
          b.K.guard = Math.min(b.K.guard, t + 2.5);
          say(s, b, 'PERFECT BLOCK', '#ffe9a0', 1);
          show(s, b, 'ring', '#ffdc87', 1.4, 0.5);
          if (o.near && hold(s, a, 'stun', 0.6));
          return 'block';
        }
        say(s, b, 'BLOCKED', '#ffd9a0', 0.7);
      }
      n *= N.knight.guard.cut;
      if (sharp) return 'block';
    }
    if (!o.small) {
      if (a.edge > t) {
        n *= N.perfect;
        a.edge = 0;
      }
      if (a.sun) {
        n *= N.shard.boost;
        a.sun = false;
        show(s, b, 'ring', '#ff9966', 1.2, 0.5);
      }
      if (a.from && t - a.from.t < N.flow.after && a.K.dash > t + 0.1 && !a.from.used) {
        a.from.used = true;
        a.K.dash = t + (a.K.dash - t) * N.flow.left;
        say(s, a, 'FLOW', '#ffe08a', 0.7);
        s.D.tally[a.id].flow = (s.D.tally[a.id].flow || 0) + 1;
      }
      s.D.tally[a.id].land++;
      s.D.tally[a.id]['+' + (o.k || '?')] = (s.D.tally[a.id]['+' + (o.k || '?')] || 0) + 1;
    }
    if (a.bot && !s.D.auto && s.D.level === 'Easy') n *= N.easy.hit;
    n = Math.round(n);
    {
      const y = (s.D.tally[b.id].by ??= {}),
        k = o.k || 'basic';
      y[k] = (y[k] || 0) + n;
    }
    b.hp = Math.max(0, b.hp - n);
    b.last = t;
    s.D.tally[a.id].dealt += n;
    say(s, b, '−' + n, o.small ? '#ffdda3' : '#ff9859', o.small ? 0.45 : 0.7);
    if (!b.hp) over(s, a);
    return 'hit';
  }
  // ------------------------------------------------------------------ casting
  const ready = (s, a, k) => a.hp > 0 && !(a.K[k] > s.time) && !(a.stun > s.time);
  function cast(s, a, k, angle, far = 6) {
    const t = s.time,
      r = rule(a, k);
    if (s.D.phase !== 'fight' || a.hp <= 0 || !r) return false;
    // tapping the skill you are charging calls it off: that is the bluff
    if (a.wind) {
      if (a.wind.k === k && k === 'beam' && t - a.wind.born > 0.08) {
        a.wind = null;
        a.beam = null;
        a.K.beam = t + r.cancel;
        s.D.tally[a.id].bluff = (s.D.tally[a.id].bluff || 0) + 1;
        say(s, a, 'BLUFF', '#d8c8ff', 0.6);
        return true;
      }
      if (k === 'dash' && !stuck(a, t) && ready(s, a, k)) {
        a.K[a.wind.k] = t + 1.4;
        a.wind = null;
        a.beam = null;
      } else return false;
    }
    if (a.stun > t || a.K[k] > t || (a.rest > t && k !== 'dash')) return false;
    if (k === 'dash') {
      if (stuck(a, t)) return false;
      a.from = { x: a.x, y: a.y, z: 0, t };
      a.dash = { angle, end: t + r.time, free: t + r.free, v: r.far / r.time };
      a.K.dash = t + r.cd;
      s.D.tally[a.id].dash = (s.D.tally[a.id].dash || 0) + 1;
      a.shield = null;
      a.slow = 0;
      show(s, a, 'ring', C.classes[a.c].color, 0.8, 0.3);
      return true;
    }
    if (k === 'guard') {
      a.angle = angle;
      a.shield = { angle, born: t, end: t + r.last };
      a.guard = t + r.last;
      a.K.guard = t + r.cd;
      s.D.tally[a.id].guard = (s.D.tally[a.id].guard || 0) + 1;
      return true;
    }
    if (k === 'wall') {
      const c = {
        x: a.x + Math.cos(angle) * Math.min(far, r.range),
        y: a.y + Math.sin(angle) * Math.min(far, r.range),
      };
      for (const d of [-1, 0, 1]) {
        const q = C.tile(c.x - Math.sin(angle) * d, c.y + Math.cos(angle) * d, 0),
          b = { x: q.x, y: q.y, z: 0 };
        if (
          s.players.some(o => Math.abs(o.x - b.x) < 0.75 && Math.abs(o.y - b.y) < 0.75) ||
          s.walls.some(w => dist(w, b) < 0.5) ||
          !C.open(s, b)
        )
          continue;
        s.walls.push({ ...b, end: t + r.last });
      }
      a.K.wall = t + r.cd;
      return true;
    }
    a.angle = angle;
    if (k === 'sword') {
      const i = a.combo && a.combo.end > t ? a.combo.i : 0;
      a.wind = {
        k,
        i,
        angle,
        born: t,
        end: t + r.wind[i] * (a.bot && s.D.level === 'Easy' ? N.easy.slow : 1),
      };
      a.shield = null;
      return true;
    }
    a.wind = { k, angle, far: Math.min(far, r.range), born: t, end: t + r.wind };
    if (k === 'beam') a.beam = { angle, style: null, end: t + r.wind + 9 };
    return true;
  }
  // The shape of a greatsword blow: used for the hit, the warning on the ground and by the bots.
  function blow(a, w) {
    const r = N.knight.sword;
    return w.i === 2
      ? { x: a.x + Math.cos(w.angle) * r.far[2], y: a.y + Math.sin(w.angle) * r.far[2], r: r.r }
      : { far: r.far[w.i], half: r.half[w.i] };
  }
  function inBlow(a, w, b, pad = 0.22) {
    const q = blow(a, w);
    if (q.r) return dist(q, b) < q.r + pad ? (dist(q, b) < 0.55 ? 2 : 1) : 0;
    const d = dist(a, b);
    if (d > q.far + pad || turn(dir(a, b), w.angle) > q.half + pad / Math.max(0.5, d)) return 0;
    return d > q.far * 0.68 ? 2 : 1;
  }
  function fire(s, a) {
    const w = a.wind,
      t = s.time,
      b = foeOf(s, a),
      r = rule(a, w.k);
    a.wind = null;
    a.beam = null;
    s.D.tally[a.id].cast++;
    s.D.tally[a.id]['#' + w.k] = (s.D.tally[a.id]['#' + w.k] || 0) + 1;
    if (w.k === 'sword') {
      const i = w.i,
        hit = inBlow(a, w, b) && C.sight(s, a, b) ? inBlow(a, w, b) : 0;
      a.rest = t + r.rest;
      if (i === 2) {
        const q = blow(a, w);
        show(s, q, 'ring', '#ffc05b', r.r, 0.5, { effect: 'Sunder' });
      } else show(s, a, 'arc', '#ff8559', r.far[i], 0.28, { angle: w.angle, full: false });
      if (hit) {
        const out = hurt(s, a, b, r.n[i] * (hit === 2 ? r.tip : 1), { near: true, k: 'sword' });
        if (out === 'hit') {
          if (hit === 2) say(s, b, i === 2 ? 'CRUSHED' : 'EDGE', '#ffe08a', 0.7);
          if (i === 2 && b.hp > 0) hold(s, b, 'stun', r.stun);
        }
      } else if (slipped(s, b, q => inBlow(a, w, q))) evade(s, b);
      if (i < 2) {
        a.combo = { i: i + 1, end: t + r.gap };
        a.K.sword = t + 0.12;
      } else {
        a.combo = null;
        a.K.sword = t + r.cd;
      }
      return;
    }
    a.K[w.k] = t + r.cd;
    if (w.k === 'beam') {
      const e = C.endpoint(s, a, w.angle, r.range),
        l = dist(a, e);
      show(s, a, 'beam', '#64ffd7', l, 0.35, { angle: w.angle });
      const dx = b.x - a.x,
        dy = b.y - a.y,
        f = dx * Math.cos(w.angle) + dy * Math.sin(w.angle),
        q = Math.abs(-dx * Math.sin(w.angle) + dy * Math.cos(w.angle));
      if (f > 0 && f < l + 0.3 && q < r.r + 0.12) hurt(s, a, b, r.n, { k: 'beam' });
      else if (
        slipped(s, b, o => {
          const X = o.x - a.x,
            Y = o.y - a.y,
            F = X * Math.cos(w.angle) + Y * Math.sin(w.angle);
          return F > 0 && F < l + 0.3 && Math.abs(Y * Math.cos(w.angle) - X * Math.sin(w.angle)) < r.r + 0.12;
        })
      )
        evade(s, b);
      return;
    }
    const base = { x: a.x, y: a.y, z: 0, angle: w.angle, id: a.id, speed: r.speed, k: w.k, r: r.r };
    if (w.k === 'snare')
      s.shots.push({ ...base, end: t + r.range / r.speed, color: '#94e6ff', kind: 'special', sun: a.sun });
    if (w.k === 'spear')
      s.shots.push({
        ...base,
        end: t + r.range / r.speed,
        color: '#ffc075',
        kind: 'special',
        spell: 'Spear Throw',
      });
    if (w.k === 'fire') {
      const e = C.endpoint(s, a, w.angle, w.far),
        l = dist(a, e);
      s.shots.push({
        ...base,
        end: t + l / r.speed + 0.02,
        color: '#ffcf68',
        kind: 'special',
        to: { x: e.x, y: e.y, z: 0 },
      });
    }
  }
  function boom(s, a, q) {
    const b = foeOf(s, a),
      r = N.mage.fire;
    show(s, q, 'ring', '#ff9966', r.r, 0.45);
    if (dist(q, b) > r.r + 0.2 || !C.sight(s, q, b)) {
      if (slipped(s, b, o => dist(q, o) < r.r + 0.2)) evade(s, b);
      return;
    }
    const held = b.root > s.time && b.shattered !== b.root,
      out = hurt(s, a, b, r.n * (held ? r.shatter : dist(q, b) > r.r * 0.62 ? r.edge : 1), {
        from: dir(b, q),
        k: 'fire',
      });
    if (held && out === 'hit') {
      b.shattered = b.root;
      say(s, b, 'SHATTER', '#94e6ff', 0.8);
    }
  }
  // ------------------------------------------------------------------ one tick
  function step(s, dt, u) {
    const D = s.D;
    s.time += dt;
    const t = s.time;
    s.fx = s.fx.filter(f => f.end > t);
    s.walls = s.walls.filter(w => w.end > t);
    if (D.phase === 'ready' && t >= D.at) {
      D.phase = 'fight';
      D.began = t;
      D.shardAt = t + N.shard.first;
    }
    if (D.phase === 'done' && t >= D.at) {
      if (Math.max(...D.score) >= N.wins) D.phase = 'over';
      else deal(s);
    }
    const fight = D.phase === 'fight';
    if (fight) {
      D.near = (D.near || 0) + dist(s.players[0], s.players[1]) * dt;
      D.time = (D.time || 0) + dt;
    }
    for (const a of s.players) {
      if (a.hp <= 0) continue;
      const b = foeOf(s, a),
        at = [a.x, a.y];
      const want = a.bot || D.auto ? think(s, a, b, dt) : u || { x: 0, y: 0, casts: [] };
      if (fight) for (const q of want.casts || []) cast(s, a, q.k, q.angle, q.far);
      if (a.shield && (t >= a.shield.end || a.wind)) {
        a.shield = null;
        a.guard = 0;
      }
      if (a.dash) {
        if (t >= a.dash.end) {
          if (t >= a.dash.free) a.dash = null;
        } else walk(s, a, Math.cos(a.dash.angle), Math.sin(a.dash.angle), a.dash.v * dt);
        if (a.c && a.dash && !a.dash.bump && t < a.dash.end && dist(a, b) < 0.95 && b.hp > 0) {
          a.dash.bump = true;
          if (!(b.dash?.free > t) && b.wind) stop(s, b);
        }
      } else if (!stuck(a, t)) {
        let v = N.speed[a.c];
        if (a.slow > t) v *= 0.55;
        if (a.wind) v *= rule(a, a.wind.k).walk ?? 0.7;
        if (a.shield) v *= 0.55;
        walk(s, a, want.x || 0, want.y || 0, Math.min(1, Math.hypot(want.x || 0, want.y || 0)) * v * dt);
      }
      if (!fight) continue;
      if (!a.wind && !a.shield && !a.dash) {
        if (b.hp > 0 && dist(a, b) < 7) a.angle = dir(a, b);
        else if (want.x || want.y) a.angle = Math.atan2(want.y, want.x);
      } else if (a.wind) a.angle = a.wind.angle;
      if (a.wind && t >= a.wind.end) fire(s, a);
      if (D.phase !== 'fight') break;
      // the small automatic attack
      const q = rule(a, 'basic');
      if (
        !a.wind &&
        !a.shield &&
        !a.dash &&
        !(a.stun > t) &&
        t >= a.K.basic &&
        b.hp > 0 &&
        dist(a, b) < q.range &&
        C.sight(s, a, b)
      ) {
        a.K.basic = t + q.cd;
        a.cd[0] = t + q.cd;
        if (a.c) {
          show(s, a, 'arc', '#ff8559', q.range, 0.22, { angle: dir(a, b), full: false });
          hurt(s, a, b, q.n, { small: true });
        } else
          s.shots.push({
            x: a.x,
            y: a.y,
            z: 0,
            angle: dir(a, b),
            id: a.id,
            speed: q.speed,
            end: t + (q.range * 1.15) / q.speed,
            color: '#53cfff',
            kind: 'basic',
            k: 'basic',
            r: 0.36,
          });
      }
      a.vel = dt > 0 ? [(a.x - at[0]) / dt, (a.y - at[1]) / dt] : [0, 0];
    }
    s.shots = s.shots.filter(q => {
      const a = s.players.find(o => o.id === q.id),
        b = foeOf(s, a);
      if (!a) return false;
      if (t >= q.end) {
        if (q.to) boom(s, a, q.to);
        return false;
      }
      for (let i = 0; i < 4; i++) {
        const px = q.x,
          py = q.y,
          n = {
            x: q.x + (Math.cos(q.angle) * q.speed * dt) / 4,
            y: q.y + (Math.sin(q.angle) * q.speed * dt) / 4,
            z: 0,
          };
        if (!C.line(s, { x: px, y: py, z: 0 }, n)) {
          if (q.to) boom(s, a, { x: px, y: py, z: 0 });
          else show(s, { x: px, y: py }, 'ring', q.color, 0.36, 0.17);
          return false;
        }
        q.x = n.x;
        q.y = n.y;
        if (!q.to && b.hp > 0 && dist(q, b) < q.r) {
          if (q.k === 'basic') {
            hurt(s, a, b, N.mage.basic.n, { small: true, from: q.angle + Math.PI });
            return false;
          }
          const r = rule(a, q.k),
            out = hurt(s, a, b, r.n, { from: q.angle + Math.PI, k: q.k });
          if (out === 'dodge') return !(q.r = 0);
          if (out === 'hit' && b.hp > 0) {
            if (q.k === 'snare') hold(s, b, 'root', r.root);
            if (q.k === 'spear') {
              b.slow = t + r.slow;
              stop(s, b);
              say(s, b, 'SLOWED', '#ffd0a0', 0.7);
            }
          }
          return false;
        }
      }
      return true;
    });
    if (!fight || D.phase !== 'fight') return;
    // the sun shard: something to stand still for
    if (!D.shard && t >= D.shardAt) {
      D.call = t + 1.6;
      D.shard = { x: 12.8, y: 13.8, z: 0, take: 0, by: null, born: t };
    }
    if (D.shard) {
      const near = s.players.filter(
        a => a.hp > 0 && dist(a, D.shard) < N.shard.r && !a.dash && !(a.stun > t),
      );
      if (near.length === 1) {
        const a = near[0];
        if (D.shard.by !== a.id) {
          D.shard.by = a.id;
          D.shard.take = 0;
        }
        D.shard.take += dt / N.shard.take;
        if (D.shard.take >= 1) {
          a.sun = true;
          say(s, a, 'SUN POWER', '#ffe08a', 1);
          show(s, a, 'ring', '#ffdc87', 1.5, 0.6);
          D.tally[a.id].shard++;
          D.shard = null;
          D.shardAt = t + N.shard.every;
        }
      } else if (!near.length) D.shard.take = Math.max(0, D.shard.take - dt);
    }
    // nobody can run for ever: after a while the sun burns both
    if (t - D.began > N.sudden) {
      D.burn = (D.burn || 0) + dt;
      if (D.burn >= 0.5) {
        D.burn -= 0.5;
        const k = 0.012 * (1 + (t - D.began - N.sudden) / 12);
        for (const a of s.players)
          if (a.hp > 0) {
            a.hp = Math.max(0, a.hp - Math.ceil(C.maxHP(a) * k));
            if (!a.hp) {
              over(s, foeOf(s, a));
              break;
            }
          }
      }
    }
  }
  function over(s, a) {
    const D = s.D;
    if (D.phase !== 'fight') return;
    D.phase = 'done';
    D.score[s.players.indexOf(a)]++;
    (D.rounds ??= []).push({
      won: s.players.indexOf(a) === 0 ? 1 : 0,
      secs: +(s.time - D.began).toFixed(1),
      hp: s.players.map(o => Math.round(o.hp)),
    });
    D.at = s.time + 2.4;
    D.last = a.id;
    for (const o of s.players) {
      o.wind = null;
      o.beam = null;
      o.dash = null;
      o.shield = null;
      o.guard = 0;
    }
    s.shots = [];
  }
  // ------------------------------------------------------------------ the bot
  // It sees what you see, a moment later: only things older than its reaction time count.
  function think(s, a, b, dt) {
    const t = s.time,
      q = N.bots[a.skill || s.D.level],
      m = (a.mind ??= { side: rnd() < 0.5 ? 1 : -1, turn: 0, next: 0, seen: {} }),
      out = { x: 0, y: 0, casts: [] };
    if (s.D.phase !== 'fight') return out;
    const d = dist(a, b),
      th = dir(a, b),
      old = x => t - x >= q.see,
      go = (ang, w = 1) => {
        out.x += Math.cos(ang) * w;
        out.y += Math.sin(ang) * w;
      },
      can = k => ready(s, a, k) && !a.wind && !(a.rest > t);
    if (!(b.root > t || b.stun > t)) m.held = undefined;
    if (t > m.turn) {
      m.turn = t + 0.5 + rnd() * 1.1;
      if (rnd() < 0.55) m.side *= -1;
    }
    const answer = key => (m.seen[key] ??= rnd() < q.answer); // one decision per threat
    // 1. danger
    let flee = null,
      urgent = false;
    for (const o of s.shots)
      if (o.id !== a.id && o.k !== 'basic') {
        const born = (o.born ??= t);
        if (!old(born)) continue;
        const l = dist(o, a);
        if (o.to) {
          if (dist(o.to, a) < N.mage.fire.r + 0.35 && answer('f' + born)) {
            flee = dist(o.to, a) > 0.1 ? dir(o.to, a) : th + Math.PI / 2;
            urgent = o.end - t < 0.3 && dist(o.to, a) < 0.8;
          }
        } else if (turn(o.angle, dir(o, a)) < 0.35 && answer('s' + born)) {
          flee = o.angle + (Math.PI / 2) * (Math.sin(dir(o, a) - o.angle) >= 0 ? 1 : -1);
          urgent = l / o.speed < 0.22;
        }
      }
    const w = b.wind;
    if (w && old(w.born)) {
      if (w.k === 'beam' && turn(w.angle, dir(b, a)) * d < 1 && answer('b' + w.born)) {
        flee = w.angle + (Math.PI / 2) * (Math.sin(dir(b, a) - w.angle) >= 0 ? 1 : -1);
        urgent = w.end - t < 0.22;
      }
      if (w.k === 'sword' && inBlow(b, w, a, 0.45) && answer('w' + w.born)) {
        flee = dir(b, a);
        urgent = w.end - t < 0.26;
      }
    }
    if (flee != null) {
      if (urgent && a.c && can('guard') && rnd() < 0.5) out.casts.push({ k: 'guard', angle: th });
      else if (urgent && ready(s, a, 'dash') && !stuck(a, t)) out.casts.push({ k: 'dash', angle: flee });
      go(flee, 3);
    }
    // 2. a plan
    const v = b.vel || [0, 0],
      held = b.root > t + 0.1 || b.stun > t + 0.1,
      aim = (speed, wait = 0) => {
        const e = held ? 0.12 : q.off,
          T = held ? 0 : cl(d / speed + wait, 0, 1) * (a.skill === 'Easy' ? 0.3 : 0.8);
        const p = { x: b.x + v[0] * T + (rnd() - 0.5) * 2 * e, y: b.y + v[1] * T + (rnd() - 0.5) * 2 * e };
        return { angle: dir(a, p), far: dist(a, p) };
      },
      see = C.sight(s, a, b),
      plan = (t > m.next || (held && t > (m.held ??= t + q.see * 0.6))) && flee == null,
      did = () => {
        m.next = t + q.think[0] + rnd() * (q.think[1] - q.think[0]);
      };
    if (a.wind?.k === 'beam' && rnd() < dt * (held ? 0 : 0.35) && a.skill !== 'Easy' && a.wind.end - t > 0.15)
      out.casts.push({ k: 'beam', angle: 0 });
    const shard = s.D.shard,
      wish = shard && (m.seen['q' + shard.born] ??= rnd() < N.shardWish[a.skill || s.D.level]),
      mine = wish && (dist(a, shard) < dist(b, shard) + 1 || dist(b, shard) > 4);
    if (a.c === 0) {
      if (a.kite) {
        if (d < 5.4) go(th + Math.PI, 1.5);
        go(th + (m.side * Math.PI) / 2, 0.8);
        return steer(s, a, out, m);
      } // test player: only runs and shoots
      if (plan && see) {
        if (held && can('beam') && Math.max(b.root || 0, b.stun || 0) - t > 0.5 && d < 7.8) {
          out.casts.push({ k: 'beam', ...aim(99, 0.4) });
          m.next = t + 0.05;
        } else if (held && can('fire') && d < 7) {
          out.casts.push({ k: 'fire', ...aim(8, 0.12) });
          did();
        } else if (!(b.steady > t) && can('snare') && d < 6.6) {
          out.casts.push({ k: 'snare', ...aim(10, 0.2) });
          did();
        } else if (can('fire') && d < 6.6 && (a.K.snare - t > 1.2 || b.steady > t)) {
          out.casts.push({ k: 'fire', ...aim(8, 0.12) });
          did();
        } else if (
          can('beam') &&
          d < 7 &&
          d > 2.8 &&
          (b.steady > t + 0.5 || b.wind || b.rest > t) &&
          rnd() < 0.6
        ) {
          out.casts.push({ k: 'beam', ...aim(99, 0.45) });
          did();
        } else if (can('wall') && d < 3.4 && d > 1.8 && !stuck(a, t) && rnd() < 0.5) {
          out.casts.push({ k: 'wall', angle: th, far: 1.6 });
          did();
        }
      }
      if (
        flee == null &&
        d < 2.5 &&
        ready(s, a, 'dash') &&
        !a.wind &&
        !stuck(a, t) &&
        rnd() < dt * (b.dash || b.wind ? 9 : 3)
      )
        out.casts.push({ k: 'dash', angle: th + Math.PI + m.side * 0.7 });
      if (mine && d > 2.6) go(dir(a, shard), dist(a, shard) > 0.5 ? 1.6 : 0);
      else {
        if (d < 4.4) go(th + Math.PI, 1.1);
        else if (d > 6) go(th, 1);
        if (!(mine && dist(a, shard) < 0.6)) go(th + (m.side * Math.PI) / 2, 0.8);
      }
    } else {
      const s0 = a.combo && a.combo.end > t,
        reach = s0 ? (a.combo.i === 2 ? 2.6 : 2.35) : 2.6;
      if (plan && see) {
        if (can('sword') && d < reach + (held ? 0.3 : 0)) {
          const f = aim(99, 0.42);
          out.casts.push({ k: 'sword', angle: f.angle });
          m.next = t + (s0 ? 0.05 : 0.1) + rnd() * 0.15;
        } else if (can('spear') && d > 2.6 && d < 6.4) {
          out.casts.push({ k: 'spear', ...aim(11, 0.3) });
          did();
        } else if (
          ready(s, a, 'dash') &&
          !stuck(a, t) &&
          d > 2.4 &&
          d < 4.4 &&
          (b.slow > t || b.wind || a.K.spear - t > 2) &&
          rnd() < 0.7
        ) {
          out.casts.push({ k: 'dash', angle: th });
          did();
        }
      }
      if (mine && d > 2.4) go(dir(a, shard), dist(a, shard) > 0.5 ? 1.5 : 0);
      else {
        go(th, d > 1.9 ? 1.2 : d < 1.1 ? -0.4 : 0.1);
        go(th + (m.side * Math.PI) / 2, d > 2.5 ? 0.55 : 0.35);
      }
    }
    return steer(s, a, out, m);
  }
  // Do not walk into a tree or the edge of the arena.
  function steer(s, a, o, m) {
    const l = Math.hypot(o.x, o.y);
    if (l < 0.05) return o;
    let g = Math.atan2(o.y, o.x);
    const q = N.arena,
      ok = h => {
        const p = { x: a.x + Math.cos(h) * 0.7, y: a.y + Math.sin(h) * 0.7, z: 0 };
        return p.x > q.x0 && p.x < q.x1 && p.y > q.y0 && p.y < q.y1 && C.open(s, p);
      };
    for (const e of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.8, -2.8])
      if (ok(g + e * m.side)) {
        g += e * m.side;
        break;
      }
    o.x = Math.cos(g);
    o.y = Math.sin(g);
    return o;
  }
  // ------------------------------------------------------------------ rounds
  function reset(a, x, ang, t) {
    Object.assign(a, {
      x,
      y: 13.8,
      z: 0,
      angle: ang,
      hp: C.maxHP(a),
      mp: C.maxMP(a),
      root: 0,
      slow: 0,
      stun: 0,
      steady: 0,
      guard: 0,
      rest: 0,
      edge: 0,
      sun: false,
      wind: null,
      beam: null,
      dash: null,
      shield: null,
      combo: null,
      mind: null,
      from: null,
      slip: 0,
      vel: [0, 0],
      marks: {},
      K: { basic: t + 0.6, snare: t, beam: t, fire: t, dash: t, wall: t, spear: t, sword: t, guard: t },
    });
  }
  function deal(s) {
    const t = s.time,
      [a, b] = s.players;
    reset(a, 8.2, 0, t);
    reset(b, 17.4, Math.PI, t);
    s.shots = [];
    s.walls = [];
    s.fx = [];
    const D = s.D;
    D.phase = 'ready';
    D.at = t + 1.6;
    D.shard = null;
    D.burn = 0;
    D.round++;
  }
  function create(me, name, c, level, runes) {
    const s = C.create();
    Object.assign(s, {
      duel: true,
      skill: true,
      players: [],
      boxes: [],
      walls: [],
      shots: [],
      loot: [],
      time: 20,
    });
    const a = C.spawn(s, me, c, name),
      b = C.spawn(s, 1, 1 - c, c ? 'Solan' : 'Garrick');
    b.bot = true;
    for (const o of [a, b]) {
      o.perks = [0, 0, 0, 0];
      o.gear = {};
      o.level = 1;
    }
    a.focus = b.id;
    b.focus = null;
    const n = () => ({ cast: 0, land: 0, dodge: 0, block: 0, dealt: 0, shard: 0 });
    s.D = { level, score: [0, 0], round: 0, tally: { [a.id]: n(), [b.id]: n() } };
    b.skill = level;
    deal(s);
    return s;
  }
  return { N, KIT, rule, create, step, cast, blow, ready, stuck, foeOf, dist, dir, cl };
})();
if (typeof module !== 'undefined') module.exports = SKILL;
