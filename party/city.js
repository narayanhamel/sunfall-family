// SUNFALL PARTY: one shared Last Light city. Runs inside the browser of whoever is the host; no server, no accounts.
'use strict';
if (typeof WIRE === 'undefined' && typeof require !== 'undefined') globalThis.WIRE = require('./wire.js');
const MOST_PEOPLE = 12,
  MOST_FIGHTERS = 14,
  AWAY = 60,
  KEEP = 30 * 60;
// settings: bots = how many fighters the city fills up to, people included. restore = the backup of another host.
function LightCity(C, { bots = 14, mode = 'Mixed', restore = null, now = () => performance.now() } = {}) {
  const LEVELS = ['Mixed', 'Apprentice', 'Experienced', 'Veteran', 'Elite'],
    level = m => (LEVELS.includes(m) ? m : 'Mixed'),
    total = k => Math.max(0, Math.min(MOST_FIGHTERS, Math.floor(Number(k)) || 0));
  const names = 'Rook,Aster,Vale,Nyx,Ember,Onyx,Sol,Flint,Briar,Fen,Skye,Thorn,Kite,Rune'.split(',');
  const people = new Map(),
    inputs = {};
  let s,
    id = 100,
    want = total(bots),
    busy = 0,
    crowdedSince = null;
  const find = i => s.players.find(a => a.id === i),
    number = v => (typeof v === 'number' || typeof v === 'string' ? Number(v) || 0 : 0),
    num = (v, a, b) => Math.max(a, Math.min(b, Math.floor(number(v)) || 0));
  const token = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), v => v.toString(16).padStart(2, '0')).join('');
  const tokenOK = t => typeof t === 'string' && /^[\w-]{8,64}$/.test(t);
  // Exactly one record per phone. `p` is always looked up: after a death it is another object.
  const person = q =>
    Object.defineProperty(
      {
        token: q.token,
        id: q.id,
        soul: q.soul || null,
        hero: q.hero,
        name: q.name || q.hero.name,
        last: now(),
        received: q.received || 0,
        rtt: 0,
        ack: 0,
        cid: q.cid || 0,
        ready: false,
        wholeAt: -1e9,
        loss: 0,
        rid: q.rid || null,
        leaving: !!q.leaving,
        gone: q.gone ?? null,
        tally: q.tally || null,
      },
      'p',
      {
        get() {
          return find(q.id);
        },
      },
    );

  // ---------------------------------------------------------------- what a phone may ask for, checked value by value
  const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k),
    word = (v, re) => (typeof v === 'string' && re.test(v) ? v : undefined);
  const nameOf = v => {
    const n = String(typeof v === 'string' || typeof v === 'number' ? v : '')
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .slice(0, 14);
    return !n || n in Object.prototype ? 'Guest' : n;
  };
  function hero(r, old) {
    r = r && typeof r === 'object' ? r : {};
    const l = r.look && typeof r.look === 'object' ? r.look : {},
      c = [0, 1, 2].includes(r.c) ? r.c : (old?.c ?? 0),
      same = old && old.c === c,
      o = {};
    o.name = r.name == null && old ? old.name : nameOf(r.name);
    o.c = c;
    o.runes = C.runeSet(c, r.runes === undefined && same ? old.runes : r.runes);
    o.school = r.school === undefined && same ? old.school : c === 0 && r.school === 1 ? 1 : 0;
    o.tree =
      r.tree === undefined && same
        ? old.tree
        : C.growTree(
            r.tree && typeof r.tree === 'object'
              ? Object.fromEntries(Object.keys(C.heroTree).map(k => [k, number(r.tree[k])]))
              : null,
          );
    o.route = Array.isArray(r.route)
      ? [0, 1, 2, 3].map(i => word(r.route[i], /^[a-z0-9-]{1,24}$/i) || '')
      : same
        ? old.route
        : null;
    o.charm = own(C.charmBook, r.charm) ? r.charm : 'wind';
    o.charmHome = own(C.charmBook, r.charmHome) && !C.charmBook[r.charmHome].rare ? r.charmHome : 'wind';
    const outfit = l.outfit ?? r.outfit,
      hue = l.hue ?? r.hue,
      orbit = l.orbit === undefined ? r.orbit : l.orbit,
      kit = l.cosmetics ?? r.cosmetics,
      rays = l.sunrays ?? r.sunrays;
    o.outfit = word(outfit, /^[a-z]{3,12}$/) ?? (outfit === undefined && same ? old.outfit : undefined);
    o.hue = word(hue, /^[a-z]{1,10}$/) || '';
    o.orbit =
      orbit && typeof orbit === 'object' && word(orbit.piece, /^[a-z]{2,12}$/)
        ? { piece: orbit.piece, dye: word(orbit.dye, /^[a-z0-9#-]{1,12}$/) || 'auto' }
        : null;
    o.cosmetics = undefined;
    if (kit && typeof kit === 'object') {
      const q = {};
      for (const k of ['staff', 'sword', 'shield', 'bow', 'quiver']) {
        const v = word(kit[k], /^[a-z0-9-]{1,20}$/);
        if (v) q[k] = v;
      }
      if (Object.keys(q).length) o.cosmetics = q;
    }
    o.sunrays = num(rays, 0, 999);
    o.heroLevel = num(r.heroLevel ?? l.heroLevel ?? old?.heroLevel, 1, 99);
    return JSON.parse(JSON.stringify(o));
  }
  // The rules of the city look people up by name here and there, so every name is there once.
  function unique(n, self) {
    const taken = q =>
      names.includes(q) ||
      [...people.values()].some(a => a !== self && a.name === q) ||
      s.players.some(a => a.id !== self?.id && a.name === q);
    if (!taken(n)) return n;
    for (let i = 2; ; i++) {
      const q = n.slice(0, 11) + ' ' + i;
      if (!taken(q)) return q;
    }
  }
  const LOOK = ['hue', 'orbit', 'cosmetics', 'sunrays', 'outfit', 'heroLevel', 'route'];
  function dress(p, h) {
    for (const k of LOOK)
      if (h[k] == null) delete p[k];
      else p[k] = structuredClone(h[k]);
  }

  // ---------------------------------------------------------------- in, dead, back again, out
  // C.sunBack is the way in for everybody: whoever is new goes through it as if he had just fallen.
  function enter(a) {
    const h = a.hero,
      old = a.p;
    if (old) C.leave(s, old.id);
    const q = C.spawn(s, a.id, h.c, a.name, false, 2);
    q.hp = 0;
    if (a.tally) q.tally = a.tally;
    a.tally = null;
    a.gone = null;
    return back(a);
  }
  function back(a) {
    const h = a.hero,
      old = a.p;
    let p = C.sunBack(s, a.id, h.c, h.runes, h.school, h.tree, h.charm, h.charmHome);
    dress(p, h);
    p.name = a.name;
    if (old?.ack != null) p.ack = old.ack;
    if (inputs[a.id]) inputs[a.id].cmd = [];
    // A legendary relic is for one life. Whoever comes back without asking gets his normal one.
    if (C.charmBook[h.charm]?.rare) h.charm = h.charmHome;
    return p;
  }
  const present = () => [...people.values()].filter(a => a.gone == null && !a.leaving).length;
  function join(r) {
    if (!r || typeof r !== 'object') r = {};
    // The same question asked twice (the host was replaced in between) gets the same answer.
    const rid = typeof r.rid === 'string' && r.rid.length > 5 && r.rid.length < 40 ? r.rid : null,
      twin = rid && [...people.values()].find(a => a.rid === rid && a.gone == null && a.p);
    if (twin)
      return {
        status: 200,
        json: {
          token: twin.token,
          id: twin.id,
          kept: !!twin.kept,
          cityId: s.cityId,
          s: WIRE.open(WIRE.shape(s)),
        },
      };
    const soul = typeof r.soul === 'string' && /^[\w-]{6,64}$/.test(r.soul) ? r.soul : null;
    let a = soul && [...people.values()].find(a => a.soul === soul),
      kept = false;
    if (!a) {
      if (present() >= MOST_PEOPLE) return { status: 409, text: 'City full' };
      const h = hero(r);
      a = person({ token: token(), id: id++, soul, hero: h });
      a.name = unique(h.name, a);
    } else {
      if ((a.gone != null || a.leaving) && present() >= MOST_PEOPLE)
        return { status: 409, text: 'City full' };
      // The same phone again. His old page, if there still is one, loses its line.
      people.delete(a.token);
      delete inputs[a.id];
      a.token = token();
      a.received = a.cid = a.ack = 0;
      a.ready = false;
      a.leaving = false;
      a.last = now();
      a.tag = undefined;
    }
    people.set(a.token, a);
    const p = a.p;
    if (p && (p.hp > 0 || p.dead > s.time)) {
      kept = true;
      const h = hero(r, a.hero);
      if (p.hp > 0) {
        for (const k of LOOK) a.hero[k] = h[k];
        h.name && (a.name = unique(h.name, a));
        p.name = a.name;
        dress(p, { ...a.hero });
      } else a.hero = { ...h, charm: a.hero.charm };
      p.ack = 0;
    } else {
      a.hero = hero(r, a.hero);
      a.name = unique(a.hero.name, a);
      if (p) back(a);
      else {
        a.tally = null;
        enter(a);
      }
      a.p.ack = 0;
      fill();
    }
    a.rid = rid;
    a.kept = kept;
    return {
      status: 200,
      json: { token: a.token, id: a.id, kept, cityId: s.cityId, s: WIRE.open(WIRE.shape(s)) },
    };
  }
  // Back after a death. Asking twice is harmless: only a dead fighter whose wait is over comes back.
  function again(r) {
    const a = people.get(r?.token);
    if (!a) return { status: 410, text: 'That life is over' };
    a.last = now();
    const p = a.p;
    if (p && (p.hp > 0 || (Number.isFinite(r.life) && r.life !== p.life)))
      return { status: 200, json: { ok: true, kept: true, life: p.life } };
    if (p && p.dead > s.time) {
      const wait = +(p.dead - s.time).toFixed(2);
      return { status: 409, json: { ok: false, wait }, text: 'Wait ' + wait };
    }
    a.hero = hero(r, a.hero);
    const q = p ? back(a) : enter(a);
    fill();
    return { status: 200, json: { ok: true, kept: false, life: q.life } };
  }
  const fighting = p => !!p && p.hp > 0 && p.combatUntil > s.time;
  // Whoever leaves in a fight stays in the city until it is over. His light goes back to the city.
  function takeOut(a) {
    const p = a.p;
    if (!p) return;
    a.tally = p.tally || null;
    const n = p.hp > 0 ? Math.floor(p.light || 0) : 0;
    if (n && !p.ascended) s.sun.pool += n;
    C.leave(s, p.id);
    delete inputs[a.id];
  }
  function remove(key) {
    const a = people.get(key);
    if (!a) return;
    delete inputs[a.id];
    a.ready = false;
    if (fighting(a.p)) {
      a.leaving = true;
      return;
    }
    takeOut(a);
    people.delete(key);
    fill();
  }
  // Somebody this city never heard of: he came in during the last second of the old host.
  function adopt(key, h) {
    if (!tokenOK(key) || !h || !Number.isSafeInteger(h.id) || h.id < 100 || present() >= MOST_PEOPLE)
      return null;
    const soul = typeof h.soul === 'string' && /^[\w-]{6,64}$/.test(h.soul) ? h.soul : null,
      was = soul && [...people.values()].find(a => a.soul === soul);
    if (
      was?.leaving ||
      (was && (was.id !== h.id || (was.ready && now() - was.last < 4000))) ||
      (!was && ([...people.values()].some(a => a.id === h.id) || find(h.id)))
    )
      return null;
    if (was) {
      people.delete(was.token);
      was.token = key;
      people.set(key, was);
      if (!was.p) enter(was);
      return was;
    }
    const q = hero(h);
    if (C.charmBook[q.charm]?.rare && h.used) q.charm = q.charmHome;
    const a = person({ token: key, id: h.id, soul, hero: q });
    a.name = unique(q.name, a);
    people.set(key, a);
    id = Math.max(id, h.id + 1);
    enter(a);
    fill();
    return a;
  }
  // The line of a phone is open. If his fighter had left the city meanwhile, he starts a new life with the same number.
  function ready(key, tag, h) {
    const a = people.get(key) || adopt(key, h);
    if (!a || a.leaving) return false;
    a.last = now();
    if (a.gone != null || !a.p) {
      enter(a);
      fill();
    }
    a.ready = true;
    a.ack = 0;
    a.tag = tag;
    a.wholeAt = -1e9;
    if (inputs[a.id]) Object.assign(inputs[a.id], { x: 0, y: 0, fire: false });
    return true;
  }

  // ---------------------------------------------------------------- bots fill what people leave open
  const count = () => s.players.filter(a => a.bot).length;
  function fill() {
    // The city may be one or two too full for a moment: nobody disappears in the middle of a fight, unless it takes too long.
    for (let n = s.players.length - want; n > 0; n--) {
      crowdedSince ??= s.time;
      const cost = a =>
          a.hp <= 0 ? 0 : a.ascended ? 1e4 : (a.combatUntil > s.time ? 100 : 0) + (a.light || 0) + 1,
        a = s.players.filter(a => a.bot).sort((a, b) => cost(a) - cost(b) || b.id - a.id)[0];
      if (!a || (cost(a) >= 100 && s.time - crowdedSince < 15)) break;
      C.leave(s, a.id);
    }
    if (s.players.length <= want) crowdedSince = null;
    while (s.players.length < want) {
      const free = names.map((_, i) => i).filter(i => !s.players.some(a => a.id === i)),
        of = c => s.players.filter(a => a.c === c).length,
        i = free.sort((a, b) => of(a % 3) - of(b % 3) || a - b)[0];
      if (i == null) break;
      C.spawn(s, i, i % 3, names[i], true).hp = 0;
      C.sunBack(s, i);
    }
  }
  function setBots(k) {
    want = total(k);
    crowdedSince = -1e9;
    fill();
  }

  // ---------------------------------------------------------------- input
  function input(key, r) {
    const a = people.get(key);
    if (!a || a.leaving) return false;
    if (a.tag !== undefined && r?.e !== a.tag) return true;
    a.last = now();
    if (
      !r ||
      !Number.isSafeInteger(r.seq) ||
      !Array.isArray(r.cmd) ||
      r.cmd.length > 40 ||
      !r.cmd.every(
        c =>
          Array.isArray(c) &&
          c.length > 1 &&
          c.length <= 7 &&
          Number.isInteger(c[0]) &&
          c.every(
            v =>
              v == null ||
              (Number.isFinite(v) && Math.abs(v) < 1e6) ||
              (typeof v === 'string' && v.length <= 160),
          ),
      )
    )
      return true;
    if (Number.isSafeInteger(r.n) && r.n > a.ack && r.n <= post.n) a.ack = r.n;
    if (r.loss >= 0 && r.loss <= 1) a.loss = r.loss;
    // Commands are repeated until we confirm them, so each one counts exactly once. Hall talk and duels do not exist here.
    const news = [];
    for (const [cid, ...c] of r.cmd) {
      const step = (cid - a.cid) & 65535;
      if (step > 0 && step < 32768) {
        a.cid = cid & 65535;
        if (c[0] !== 'hall') news.push(c);
      }
    }
    const old = inputs[a.id],
      unit = v => Math.max(-1, Math.min(1, number(v)));
    if (r.seq <= a.received) {
      if (news.length)
        (inputs[a.id] ??= { x: 0, y: 0, angle: null, fire: false, cmd: [], seq: a.p?.ack || 0 }).cmd.push(
          ...news,
        );
      return true;
    }
    a.received = r.seq;
    inputs[a.id] = {
      x: unit(r.x),
      y: unit(r.y),
      angle: Number.isFinite(r.angle) ? r.angle : null,
      fire: !!r.fire,
      cmd: [...(old?.cmd || []), ...news].slice(0, 24),
      seq: r.seq,
      lagMs: Math.min(200, a.rtt / 2 + (r.late > 0 && r.late < 400 ? r.late : 0)),
    };
    return true;
  }

  // ---------------------------------------------------------------- the clock
  function step(dt) {
    const t0 = now();
    for (const a of people.values()) {
      const u = inputs[a.id];
      if (u && t0 - a.last > 300) {
        u.x = u.y = 0;
        u.fire = false;
      }
    }
    C.recordCombat?.(s);
    C.step(s, dt, inputs);
    for (const [key, a] of people) {
      const p = a.p,
        u = inputs[a.id];
      if (u) {
        if (p) p.ack = u.seq;
        u.cmd = u.cmd.slice(6);
        if (t0 - a.last > 300 && !u.cmd.length) delete inputs[a.id];
      }
      if (a.leaving) {
        if (!fighting(p)) {
          takeOut(a);
          people.delete(key);
        }
      } else if (a.gone != null) {
        if (s.time - a.gone > KEEP) people.delete(key);
      }
      // Gone for a minute: the fighter leaves, the person stays known and may come back.
      else if (t0 - a.last > AWAY * 1000 && !fighting(p)) {
        takeOut(a);
        a.gone = s.time;
        a.ready = false;
      }
    }
    if (s.players.length !== want && !(s.players.length > want && !count())) fill();
    busy = busy * 0.95 + (now() - t0) * 0.05;
  }
  // One packet per phone, built on the last picture that phone confirmed. A phone on a bad line gets every second one.
  const post = WIRE.sender();
  let turn = 0;
  function packets() {
    const out = [];
    let any = false;
    for (const a of people.values()) if (a.ready) any = true;
    if (!any) return out;
    post.push(s);
    turn++;
    const t = now();
    for (const [key, a] of people) {
      if (!a.ready) continue;
      const whole = !post.has(a.ack);
      if (whole) {
        if (t - a.wholeAt < 600) continue;
        a.wholeAt = t;
      } else if ((a.loss > 0.12 || a.rtt > 280) && turn % 2) continue;
      out.push([key, post.to(a.ack, a.cid, (a.sent = (a.sent || 0) + 1)), whole]);
    }
    return out;
  }

  // ---------------------------------------------------------------- the backup: the whole city in one small packet
  function backup() {
    const world = {
      ...s,
      fx: [],
      players: s.players.map(a => (a.bot ? { ...a, path: null, repath: 0, think: 0 } : a)),
    };
    return WIRE.press({
      v: 1,
      s: world,
      id,
      want,
      people: [...people.values()].map(a => ({
        token: a.token,
        rid: a.rid,
        id: a.id,
        soul: a.soul,
        hero: a.hero,
        name: a.name,
        received: a.received,
        cid: a.cid,
        leaving: a.leaving,
        gone: a.gone,
        tally: a.tally,
      })),
    });
  }
  let restored = false;
  if (restore)
    try {
      const q = WIRE.unpress(restore);
      if (q?.v !== 1 || !q.s?.sun || !Array.isArray(q.s.players)) throw Error('backup');
      s = q.s;
      s.fx = [];
      C.repair(s);
      want = total(q.want);
      // Room for the numbers somebody may have got in the second that was lost.
      id = q.id + 20;
      for (const a of q.people) people.set(a.token, person(a));
      for (const a of s.players)
        if (!a.bot && ![...people.values()].some(q => q.id === a.id))
          s.players = s.players.filter(b => b !== a);
      restored = true;
    } catch (e) {
      console.error('Backup not usable', e);
      people.clear();
      s = null;
    }
  if (!s) {
    s = C.sunCreate({ id: 99, c: 0, name: 'Nobody' }, level(mode));
    s.players = s.players.filter(a => a.id !== 99);
    for (const a of [...s.players]) if (!a.bot) C.leave(s, a.id);
    s.fx = [];
    s.omens = [];
  }
  s.cityId ??= token().slice(0, 16);
  fill();
  return {
    get s() {
      return s;
    },
    people,
    inputs,
    join,
    again,
    remove,
    input,
    step,
    packets,
    ready,
    setBots,
    setMode: m => {
      s.botMode = level(m);
    },
    awake: () => {
      for (const a of people.values()) a.last = now();
    },
    rtt: (key, ms) => {
      const a = people.get(key);
      if (a) a.rtt = a.rtt ? a.rtt * 0.8 + ms * 0.2 : ms;
    },
    work: () => busy,
    bots: () => want,
    backup,
    restored,
    shut: key => {
      const a = people.get(key);
      if (a) {
        a.ready = false;
        if (inputs[a.id]) Object.assign(inputs[a.id], { x: 0, y: 0, fire: false });
      }
    },
  };
}
// The engine: runs the city and speaks only in messages, so it can live in a worker on its own core.
function CityEngine(C, post, settings) {
  const now = () => performance.now(),
    city = LightCity(C, settings),
    dt = 1 / 30;
  let next = now() + 33,
    faults = 0,
    told = 0,
    saved = now(),
    stopped = false,
    held = false,
    saving = false;
  const save = last => {
    saved = now();
    const u = city.backup();
    post({ k: 'save', u, last: !!last, cost: now() - saved }, [u.buffer]);
  };
  const pump = () => {
    if (stopped) return;
    const t = now();
    if (held) next = t + 33;
    if (t - next > 400) {
      next = t;
      city.awake();
    } // back from the lock screen: go on, and keep everybody in
    let n = 0;
    // One bad moment may never stop the city for everyone.
    try {
      while (now() >= next && n < 6) {
        next += 1000 * dt;
        n++;
        city.step(dt);
      }
      if (n) {
        const out = city.packets();
        if (out.length)
          post(
            { k: 'snap', out },
            out.map(q => q[1].buffer),
          );
      }
      if (t - told > 500) {
        told = t;
        post({
          k: 'news',
          people: [...city.people]
            .filter(([, a]) => a.gone == null && !a.leaving)
            .map(([key, a]) => ({ key, id: a.id, name: a.name, rtt: a.rtt, lv: a.hero?.heroLevel || 1 })),
          work: city.work(),
          faults,
          time: city.s.time,
          cityId: city.s.cityId,
          bots: city.bots(),
          mode: city.s.botMode,
        });
      }
      if (saving && !held && t - saved > 1000) save();
    } catch (e) {
      faults++;
      post({ k: 'fault', text: String(e?.stack || e).slice(0, 400) });
    }
    setTimeout(pump, Math.max(1, next - now()));
  };
  setTimeout(pump, 1);
  const safely = f => {
    try {
      return f();
    } catch (e) {
      faults++;
      post({ k: 'fault', text: String(e?.stack || e).slice(0, 400) });
      return { status: 500, text: 'Try again' };
    }
  };
  return m => {
    if (m.k === 'in') {
      if (!safely(() => city.input(m.key, m.r))) post({ k: 'gone', key: m.key });
    } else if (m.k === 'shut') city.shut(m.key);
    else if (m.k === 'rtt') city.rtt(m.key, m.ms);
    else if (m.k === 'open')
      post({
        k: safely(() => city.ready(m.key, m.tag, m.hero)) === true ? 'opened' : 'gone',
        key: m.key,
        tag: m.tag,
      });
    else if (m.k === 'ask') {
      const r = safely(() =>
        m.path === '/join'
          ? city.join(m.data)
          : m.path === '/again'
            ? city.again(m.data)
            : m.path === '/leave'
              ? (city.remove(m.data?.token), { status: 200, text: 'ok', json: { ok: true } })
              : { status: 404, text: '' },
      );
      told = 0;
      post({ k: 'answer', id: m.id, r });
    } else if (m.k === 'bots') safely(() => city.setBots(m.v));
    else if (m.k === 'mode') city.setMode(m.v);
    else if (m.k === 'awake') city.awake();
    else if (m.k === 'saving') saving = !!m.on;
    else if (m.k === 'save') safely(() => save(m.last));
    else if (m.k === 'hold') {
      held = !!m.on;
      if (!held) {
        next = now();
        city.awake();
      }
    } else if (m.k === 'test') Function('city', 'C', m.code)(city, C);
    else if (m.k === 'stop') stopped = true;
  };
}
if (typeof module !== 'undefined') module.exports = { CityEngine, LightCity, MOST_PEOPLE, MOST_FIGHTERS };
