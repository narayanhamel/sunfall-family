// SUNFALL PARTY: what travels between phones. After Valve's Source engine: send only what changed since the
// last picture this phone confirmed, and never wait for a lost packet, because the next one replaces it.
'use strict';
const WIRE = (() => {
  const F =
      typeof fflate !== 'undefined'
        ? fflate
        : (() => {
            try {
              return require('./fflate.js');
            } catch {
              return require('../lib/fflate.js');
            }
          })(),
    enc = new TextEncoder(),
    dec = new TextDecoder();
  // The bots' private thoughts, and things no other screen shows.
  const MIND = [
    'previouslySeen',
    'seenLife',
    'reactAt',
    'intent',
    'dx',
    'dy',
    'stride',
    'actionAt',
    'fireAt',
    'next',
    'checkRoute',
    'goalUntil',
    'pathEnd',
    'path',
    'goal',
    'nextBook',
    'repath',
    'detourUntil',
    'engagements',
    'think',
    'tended',
    'vel',
    'recent',
    'wounds',
    'hits',
    'escapes',
    'recovered',
    'nextGear',
    'checkAt',
    'lost',
    'route',
    'aimAt',
    'smash',
    'sunGoal',
    'sunThink',
  ];
  const HIDE = new Set(MIND),
    OWN = new Set(['vel', 'tended', 'hits', 'think', 'engagements']),
    round = (v, k) => Math.round(v * k) / k;
  let serial = 0;
  const fxId = new WeakMap(),
    shotId = new WeakMap();
  const plain = v =>
    typeof v === 'number'
      ? Number.isInteger(v)
        ? v
        : round(v, 1000)
      : v && typeof v === 'object'
        ? Array.isArray(v)
          ? v.map(x => (x === undefined ? null : plain(x)))
          : Object.fromEntries(
              Object.entries(v)
                .filter(([k, x]) => x !== undefined && k !== 'hits' && k !== 'chat')
                .map(([k, x]) => [k, plain(x)]),
            )
        : v;
  function shape(s) {
    const out = {};
    for (const k in s) {
      if (
        k === 'players' ||
        k === 'fx' ||
        k === 'shots' ||
        k === 'chat' ||
        k === 'hits' ||
        k === 'sun' ||
        s[k] === undefined ||
        typeof s[k] === 'function'
      )
        continue;
      out[k] = plain(s[k]);
    }
    const T = (out.time = round(s.time, 1000));
    // Last Light: places, pieces and reigns one by one, so a change in one does not send them all.
    if (s.sun) {
      const { places, drops, reigns, bag, ...rest } = s.sun,
        by = (l, key) => {
          const o = {};
          l.forEach((q, i) => {
            o[key ? q[key] : i] = plain(q);
          });
          return o;
        };
      out.sun = { ...plain(rest), A: by(places, 'kind'), D: by(drops, 'id'), R: by(reigns) };
    }
    out.P = {};
    for (const a of s.players) {
      const o = {};
      for (const k in a) {
        const v = a[k];
        if (v === undefined || (a.bot ? HIDE : OWN).has(k)) continue;
        if (k === 'x' || k === 'y') o[k] = round(v, a.bot ? 100 : 1000);
        else if (k === 'angle') o[k] = round(v, 100);
        else if (k === 'hp') o[k] = v <= 0 ? 0 : a.bot ? Math.ceil(v) : Math.max(0.1, round(v, 10));
        else if (k === 'mp') o[k] = a.bot ? 99 : round(v, 10);
        else if (k === 'stats') o[k] = a.bot ? {} : plain(v);
        else o[k] = plain(v);
      }
      out.P[a.id] = o;
    }
    // An effect never changes once it is there; it leaves by itself.
    out.F = {};
    for (const f of s.fx) {
      let id = fxId.get(f);
      if (!id) {
        id = ++serial;
        fxId.set(f, id);
      }
      const o = plain(f);
      if (o.end > T) out.F[id] = o;
    }
    // A shot flies straight: say once where it started. Only a bounce is news.
    out.S = {};
    for (const q of s.shots) {
      let m = shotId.get(q);
      const at = m && {
        x: m.x + Math.cos(m.g) * m.v * (s.time - m.t),
        y: m.y + Math.sin(m.g) * m.v * (s.time - m.t),
      };
      if (!m || m.g !== q.angle || m.v !== q.speed || Math.hypot(at.x - q.x, at.y - q.y) > 0.06) {
        m = { id: m?.id || ++serial, x: q.x, y: q.y, g: q.angle, v: q.speed, t: s.time };
        shotId.set(q, m);
      }
      const o = plain(q);
      o.x = round(m.x, 1000);
      o.y = round(m.y, 1000);
      o.t0 = round(m.t, 1000);
      o.angle = round(q.angle, 10000);
      out.S[m.id] = o;
    }
    return out;
  }
  // Changes as one nested object. '~' lists what disappeared.
  function diff(a, b) {
    let out = null;
    const put = (k, v) => {
      (out ??= {})[k] = v;
    };
    for (const k in b) {
      const x = a[k],
        y = b[k];
      if (x === y) continue;
      if (!(k in a)) {
        put(k, y);
        continue;
      }
      if (x && y && typeof x === 'object' && typeof y === 'object') {
        if (Array.isArray(x) || Array.isArray(y)) {
          if (JSON.stringify(x) !== JSON.stringify(y)) put(k, Array.isArray(y) ? y : { '=': y });
        } else {
          const d = diff(x, y);
          if (d) put(k, d);
        }
      } else put(k, y && typeof y === 'object' && !Array.isArray(y) ? { '=': y } : y);
    }
    let gone = null;
    for (const k in a) if (!(k in b)) (gone ??= []).push(k);
    if (gone) put('~', gone);
    return out;
  }
  // Never touches the old picture: a later packet may still build on it.
  function apply(a, d) {
    const out = { ...a };
    for (const k in d) {
      if (k === '~') {
        for (const g of d[k]) delete out[g];
        continue;
      }
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw Error('path');
      const v = d[k],
        x = a[k];
      if (v && typeof v === 'object' && !Array.isArray(v))
        out[k] = '=' in v ? v['='] : x && typeof x === 'object' && !Array.isArray(x) ? apply(x, v) : v;
      else out[k] = v;
    }
    return out;
  }
  // Effects end by the clock on both sides, so their goodbye is never sent.
  const sweep = q => {
    for (const id in q.F)
      if (q.F[id].end <= q.time) {
        q.F = { ...q.F };
        for (const i in q.F) if (q.F[i].end <= q.time) delete q.F[i];
        break;
      }
    return q;
  };
  // A small dictionary of words that return in every packet makes tiny packets far tinier.
  const book = enc.encode(
    '"botMode":"Apprentice","fields":[],"decoys":[],"feed":[{"k":"","b":"","t":"loot":[{"x":,"gold":,"omens":[],"tally":{},"received":{"event":{"id":,"n":,"time":,"kind":"basic","type":"special","splash","spell":"Frostbolt","Fireball","Mending","Blood Pact","Lightning","Meteor","Venom","Ricochet","Volley","Cleave","Whirl","Sunbeam"{"x":,"y":,"z":0,"type":"beam","color":"#53cfff","r":1,"life":0.5,"end":,"effect":"","tier":1,"angle":{"x":,"y":,"z":0,"type":"ring","color":"#ff8559","r":1.65,"life":0.39,"end":{"x":,"y":,"z":0,"angle":,"id":,"speed":17,"end":,"color":"#62efaf","kind":"basic","n":30,"t0":{"x":,"y":,"z":0,"type":"hit","color":"#ffdda3","r":1,"life":0.42,"end":,"text":"\u2212"SHATTER"RALLY","combatUntil":,"runeCD":[0,0,0,0,"bookCD":[,"bookLock":,"marks":{"1":{"n":1,"end":,"chill":,"slow":,"root":0,"hasteFreeUntil":,"runUntil":,"frostMark":{},"focus":,"prey":,"last":,"lock":0,"stock":[0,0,"stats":{"dealt":,"taken":,"healed":,"casts":[,"rush":,"buff":,"guard":,"cd":[0,0,0,0,0],"ack":,"mp":,"hp":,"angle":,"x":,"y":}},"F":{"S":{"~":["time":,"P":{"0":{"x":,"y":,"angle":},"1":{"x":,"y":,"angle":},"2":{"x":,"y":,"angle":},"100":{"x":,"y":,"angle":,"mp":',
  );
  // [kind 1][number u32][base u32][confirmed command u16][how many we sent this phone u8] + squeezed text. Base 0 = the whole city.
  function squeeze(d) {
    return F.deflateSync(enc.encode(JSON.stringify(d ?? {})), { level: 6, dictionary: book });
  }
  function pack(n, base, body, cid = 0, sent = 0) {
    const u = new Uint8Array(12 + body.length),
      v = new DataView(u.buffer);
    u[0] = 1;
    v.setUint32(1, n);
    v.setUint32(5, base);
    v.setUint16(9, cid & 65535);
    u[11] = sent & 255;
    u.set(body, 12);
    return u;
  }
  // The host's side: remembers what it sent, per number, and builds one packet for everyone who confirmed the same one.
  function sender() {
    const past = new Map();
    let n = 0,
      cur = null,
      made = new Map();
    return {
      push(s) {
        cur = shape(s);
        past.set(++n, cur);
        made.clear();
        if (past.size > 75) past.delete(past.keys().next().value);
        return n;
      },
      get n() {
        return n;
      },
      has: b => past.has(b),
      to(base, cid, sent) {
        const b = past.has(base) ? base : 0;
        let body = made.get(b);
        if (!body) {
          let d = cur;
          if (b) {
            const old = past.get(b),
              F = {};
            for (const id in old.F) if (old.F[id].end > cur.time) F[id] = old.F[id];
            d = diff({ ...old, F }, cur);
          }
          body = squeeze(d);
          made.set(b, body);
        }
        return pack(n, b, body, cid, sent);
      },
    };
  }
  // The other side. Late packets are dropped, a missing one is skipped.
  function receiver() {
    const known = new Map();
    let latest = 0,
      lost = 0,
      seen = 0,
      count = -1;
    return {
      take(buf) {
        const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf),
          v = new DataView(u.buffer, u.byteOffset, u.byteLength),
          n = v.getUint32(1),
          base = v.getUint32(5),
          cid = v.getUint16(9);
        if (u[0] !== 1) return null;
        if (count >= 0) {
          const gap = (u[11] - count) & 255;
          if (gap > 0 && gap < 128) {
            lost += gap - 1;
            seen += gap;
            count = u[11];
          } else if (gap) lost = Math.max(0, lost - 1);
        } else count = u[11];
        if (n <= latest) return null;
        if (base && !known.has(base)) return null;
        const d = JSON.parse(dec.decode(F.inflateSync(u.subarray(12), { dictionary: book }))),
          q = sweep(base ? apply(known.get(base), d) : d);
        latest = n;
        known.set(n, q);
        for (const k of known.keys())
          if (k < n - 75) known.delete(k);
          else break;
        return { n, cid, whole: !base, world: open(q), state: q };
      },
      get latest() {
        return latest;
      },
      tally() {
        const r = seen ? lost / seen : 0;
        lost = seen = 0;
        return r;
      },
    };
  }
  // Speeds for aiming are worked out here, from the same positions everybody sees.
  const speeds = new Map();
  function open(q) {
    const { P, F: fx, S, ...rest } = q,
      s = { ...rest };
    if (q.sun) {
      const { A, D, R, ...sun } = q.sun;
      s.sun = {
        ...sun,
        places: Object.values(A).map(o => ({ ...o })),
        drops: Object.values(D).map(o => ({ ...o })),
        reigns: Object.values(R),
      };
    }
    s.players = Object.values(P).map(o => {
      const a = { ...o };
      for (const k in a)
        if (a[k] && typeof a[k] === 'object') a[k] = Array.isArray(a[k]) ? a[k].slice() : { ...a[k] };
      const m = speeds.get(a.id);
      let vx = 0,
        vy = 0;
      if (m && m.life === a.life && q.time > m.t && q.time - m.t < 0.4) {
        const dt = q.time - m.t,
          x = (a.x - m.x) / dt,
          y = (a.y - m.y) / dt;
        if (Math.hypot(x, y) < 14 && m.z === a.z) {
          const e = 1 - Math.pow(0.6, dt * 30);
          vx = m.vx + (x - m.vx) * e;
          vy = m.vy + (y - m.vy) * e;
        }
      }
      speeds.set(a.id, { life: a.life, x: a.x, y: a.y, z: a.z, t: q.time, vx, vy });
      if (Math.hypot(vx, vy) > 0.15) a.vel = [vx, vy];
      return a;
    });
    s.fx = Object.values(fx).map(o => ({ ...o }));
    s.shots = Object.values(S).map(o => {
      const { t0, ...a } = o,
        d = a.speed * (q.time - t0);
      a.x += Math.cos(a.angle) * d;
      a.y += Math.sin(a.angle) * d;
      return a;
    });
    return s;
  }
  // A whole city in one piece, for the backup hosts. Kept smaller and quicker than exact: six decimals are plenty.
  const press = q =>
      F.deflateSync(
        enc.encode(
          JSON.stringify(q, (k, v) =>
            typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v,
          ),
        ),
        { level: 3 },
      ),
    unpress = u => JSON.parse(dec.decode(F.inflateSync(u)));
  return { press, unpress, shape, diff, apply, sweep, sender, receiver, open, pack, squeeze };
})();
if (typeof module !== 'undefined') module.exports = WIRE;
