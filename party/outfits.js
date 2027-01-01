'use strict';
// SUNFALL OUTFITS v28: the owner's painted wardrobe, and the marks of a promotion.
// One sheet per skin (skin-<id>.webp): 5 looks wide (Adventurer, Veteran, Elite, Radiant, Ascended),
// 6 rows high (Mage, Knight, Paladin, each front and back), 256 px per hero, feet on row 231.
// A sheet is only loaded when somebody in view wears it. Built by "Art/Skins/build.py".
window.OUTFITS = (() => {
  const TAU = Math.PI * 2,
    INK = '#0b111c',
    FOOT = 232;
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    lerp = (a, b, k) => a + (b - a) * k;
  const list = [
    {
      id: 'dawn',
      name: 'First Dawn',
      text: 'Royal blue and a rising sun, for the first heroes of the city.',
    },
    { id: 'eternal', name: 'The Eternal', text: 'White, gold and a sky full of stars.' },
    { id: 'deathless', name: 'The Deathless', text: 'Black steel and red. One hundred kills in one life.' },
    { id: 'godslayer', name: 'Godslayer', text: 'Broken gold with a violet light in the cracks.' },
    {
      id: 'prince',
      name: 'Merchant Prince',
      text: 'Plum velvet, peacock feathers and a great deal of gold.',
    },
    { id: 'frost', name: 'Frostbound', text: 'White fur and living ice.' },
    { id: 'forged', name: 'Sunforged', text: 'Bronze, fresh from the forge.' },
    { id: 'torchbearer', name: 'Torchbearer', text: 'A lantern, a patched coat and a long road.' },
    { id: 'sunborn', name: 'Sunborn', text: 'The light runs through his veins.' },
    { id: 'daystar', name: 'Daystar', text: 'The end of the road. Very few ever wear it.' },
  ];
  const ids = new Set(list.map(o => o.id));
  // ---------------------------------------------------------------- brushes, in his 256 pixel cell
  const path = (p, close = true) => {
    g.beginPath();
    if (typeof p === 'function') p();
    else {
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    }
    if (close) g.closePath();
  };
  // One cel-shaded part: ink line, light from the upper left, shade at the lower right.
  function cel(p, [dark, mid, lit], w = 9, k = 1) {
    path(p);
    g.strokeStyle = INK;
    g.lineWidth = w;
    g.stroke();
    g.save();
    g.clip();
    g.fillStyle = lit;
    g.fillRect(-90, -90, 440, 440);
    g.translate(2.6 * k, 3.2 * k);
    path(p);
    g.fillStyle = mid;
    g.fill();
    g.translate(-6 * k, -7 * k);
    g.beginPath();
    g.rect(-200, -200, 700, 700);
    if (typeof p === 'function') p();
    else {
      g.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    }
    g.closePath();
    g.fillStyle = dark;
    g.fill('evenodd');
    g.restore();
  }
  const mir = (d, f) => {
      g.save();
      g.translate(128, 0);
      g.scale(d, 1);
      f(d);
      g.restore();
    },
    both = f => {
      mir(-1, f);
      mir(1, f);
    };
  const stroke = (p, col, w) => {
    path(p, false);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  };
  const inked = (p, col, w, o = 5) => {
    stroke(p, INK, w + o);
    stroke(p, col, w);
  };
  const orb = (x, y, r, c, w = 7) => {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.strokeStyle = INK;
    g.lineWidth = w;
    g.stroke();
    g.fillStyle = c[1];
    g.fill();
    g.save();
    g.clip();
    g.beginPath();
    g.arc(x + r * 0.35, y + r * 0.45, r, 0, TAU);
    g.rect(x - r * 2, y - r * 2, r * 4, r * 4);
    g.fillStyle = c[2];
    g.fill('evenodd');
    g.beginPath();
    g.arc(x - r * 0.3, y - r * 0.4, r * 1.05, 0, TAU);
    g.rect(x - r * 2, y - r * 2, r * 4, r * 4);
    g.fillStyle = c[0];
    g.fill('evenodd');
    g.restore();
    g.fillStyle = '#ffffffe0';
    g.beginPath();
    g.arc(x - r * 0.35, y - r * 0.4, Math.max(1, r * 0.2), 0, TAU);
    g.fill();
  };
  const gem = (x, y, r, c, w = 7) =>
    cel([x, y - r * 1.25, x + r, y, x, y + r * 1.25, x - r, y], c, w, r / 12);
  const GOLD = ['#c8701c', '#ffc23c', '#fff3b0'],
    BONE = ['#9a8768', '#d9cba8', '#fbf4dc'],
    STEEL = ['#121a2a', '#33435e', '#8fa8c8'],
    FUR = ['#b9b2cc', '#f4f0fa', '#ffffff'],
    PURP = ['#4a1488', '#8a38d0', '#cf96ff'];
  const CLS = [
    ['#1c6fd0', '#5ad0ff', '#e0fbff'],
    ['#b8301c', '#ff7a3a', '#ffe0a0'],
    ['#168a5a', '#58e0a0', '#e6ffe8'],
  ];
  // Points of a sun: rays from a to b (radians), k marks which are long.
  const rays = (x, y, r0, r1, r2, n, a, b) => {
    const p = [];
    for (let i = 0; i <= n * 2; i++) {
      const q = lerp(a, b, i / (n * 2)),
        r = i % 2 ? (i % 4 === 1 ? r1 : r2) : r0;
      p.push(x + Math.cos(q) * r, y + Math.sin(q) * r);
    }
    return p;
  };
  const feather = (x, y, len, w, rot, c, ow = 8, k = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    cel(
      () => {
        g.moveTo(0, 0);
        g.quadraticCurveTo(-w * 1.1, -len * 0.42, -w * 0.25, -len);
        g.quadraticCurveTo(w * 1.25, -len * 0.72, w * 0.75, -len * 0.28);
        g.quadraticCurveTo(w * 0.5, -len * 0.08, 0, 0);
      },
      c,
      ow,
      0.9 * k,
    );
    stroke([0, -2, w * 0.12, -len * 0.45, -w * 0.12, -len * 0.9], c[0], 2 * k);
    g.restore();
  };

  // Where things sit on his figures: top of the head, brow, neck and chest.
  // ---------------------------------------------------------------- ornaments: under is behind the body, over in front

  // ---------------------------------------------------------------- the painted sheets
  // The painter gave every figure the same height. These numbers make the heads the same size again.
  const GROW = [1.1, 1.11, 1.14, 1.18, 1.29],
    sheets = new Map();
  function load(id) {
    let o = sheets.get(id);
    if (o) o.at = Date.now();
    if (o || typeof Image === 'undefined') return o;
    // Eight megabytes a sheet: what nobody wore for two minutes goes when a new one comes. The browser still has the file.
    for (const [k, q] of sheets)
      if (sheets.size > 4 && q.ready && k !== 'original' && Date.now() - q.at > 120000) {
        sheets.delete(k);
        q.half?.close?.();
      }
    o = { id, ready: false, at: Date.now() };
    sheets.set(id, o);
    const im = new Image();
    o.im = im;
    // On a phone with little memory the street uses a sheet of half the size (still sharper than it is shown); your portrait keeps the full one.
    const halve = () => {
      if (
        id === 'original' ||
        typeof lever === 'undefined' ||
        !lever()?.skin ||
        typeof createImageBitmap === 'undefined'
      )
        return;
      const w = im.naturalWidth >> 1,
        h = im.naturalHeight >> 1;
      createImageBitmap(im, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }).then(
        b => {
          if (b.width === w) o.half = b;
        },
        () => {},
      );
    };
    const done = () => {
      o.ready = true;
      halve();
      if (typeof paintRevision !== 'undefined') paintRevision++;
      if (typeof refreshPortraits === 'function')
        try {
          refreshPortraits();
        } catch {}
      for (const f of waiting) f();
    };
    im.onload = () => (im.decode ? im.decode().then(done, done) : done());
    im.onerror = () => {
      setTimeout(() => {
        if (sheets.get(id) === o) sheets.delete(id);
      }, 4000);
    };
    im.src = 'skin-' + id + '.webp';
    return o;
  }
  const waiting = new Set();
  const wears = a => (ids.has(a.outfit) ? a.outfit : a.ascended ? 'original' : '');
  const ready = a => {
    const id = wears(a);
    return !id || !!load(id)?.ready;
  };
  // Which picture belongs to this hero right now? Null: his first painted regalia.
  function look(a, c, t, back) {
    const id = wears(a);
    if (!id) return null;
    const o = load(id);
    if (!o?.ready) return null;
    const god = !!a.ascended,
      half = typeof playing !== 'undefined' && playing && lever()?.skin ? o.half : null;
    return {
      im: half || o.im,
      r: half ? 0.5 : 1,
      x: id === 'original' ? 0 : (god ? 4 : t) * 256,
      y: (c * 2 + (back ? 1 : 0)) * 256,
      k: god ? GROW[4] * (id === 'original' ? 0.96 : 1) : GROW[t],
      god,
      id,
    };
  }
  // Same walk as the original: only the two boot strips move. The wings of a god bend from the shoulder.
  function body(o, scale, pace, step, beat = 0) {
    const s = scale * o.k,
      IN = o.god ? 44 : 49,
      r = o.r || 1,
      put = (x, y, w, h, dx, dy) =>
        g.drawImage(o.im, (o.x + x) * r, (o.y + y) * r, w * r, h * r, dx, dy, w * s, h * s),
      lift = pace > 0.04 ? d => d * step * 1.44 : () => 0;
    for (const d of [-1, 1]) {
      const x = d < 0 ? 0 : 128 + IN - 2,
        w = 130 - IN;
      if (beat) {
        g.save();
        g.transform(1, -d * beat, 0, 1, 0, d * beat * d * IN * s);
      }
      put(x, 0, w, FOOT, (x - 128) * s, -(FOOT - 1) * s);
      if (beat) g.restore();
    }
    const cut = FOOT - 18;
    put(128 - IN, 0, IN * 2, cut + 1, -IN * s, -(FOOT - 1) * s);
    for (const d of [-1, 1]) put(d < 0 ? 128 - IN : 128, cut, IN, 18, d < 0 ? -IN * s : 0, -17 * s + lift(d));
  }
  const TONE = {
    original: null,
    dawn: ['#ffb14a', '#ffe08a'],
    eternal: ['#ffe9b0', '#ffffff'],
    deathless: ['#ff3a4a', '#ffb0a8'],
    godslayer: ['#b45cff', '#ffe6a0'],
    prince: ['#3fd8c0', '#ffe07a'],
    frost: ['#7fd4ff', '#eafaff'],
    forged: ['#ff8a24', '#ffe08a'],
    torchbearer: ['#ff9a3c', '#ffe08a'],
    sunborn: ['#8be04a', '#f2ffb0'],
    daystar: ['#ffb3d9', '#ffffff'],
  };

  // ---------------------------------------------------------------- small live parts, all blitted from cached sprites
  const parts = new Map();
  function part(key, w, h, ax, ay, build, q = 6) {
    let o = parts.get(key);
    if (!o) {
      const im = document.createElement('canvas');
      im.width = Math.ceil(w * q);
      im.height = Math.ceil(h * q);
      const old = g;
      try {
        g = im.getContext('2d');
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.scale(q, q);
        g.translate(ax, ay);
        build();
      } finally {
        g = old;
      }
      o = { im, w, h, ax, ay };
      parts.set(key, o);
    }
    return o;
  }
  const put = (o, x, y, rot = 0, k = 1, al = 1, sx = 1) => {
    g.save();
    if (al < 1) g.globalAlpha *= al;
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (k !== 1 || sx !== 1) g.scale(k * sx, k);
    g.drawImage(o.im, -o.ax, -o.ay, o.w, o.h);
    g.restore();
  };
  const glow = c =>
    part(
      'glow' + c,
      20,
      20,
      10,
      10,
      () => {
        const q = g.createRadialGradient(0, 0, 0, 0, 0, 10);
        q.addColorStop(0, c);
        q.addColorStop(0.35, c + '88');
        q.addColorStop(1, c + '00');
        g.fillStyle = q;
        g.fillRect(-10, -10, 20, 20);
      },
      3,
    );
  // ---------------------------------------------------------------- promotions: one clear mark on the hero
  const FIRE = ['#c8301c', '#ff7a2c', '#ffe39a'],
    ICE = ['#1c6fd0', '#5ad0ff', '#eaffff'],
    VOLT = ['#f0a020', '#ffe04a', '#ffffe0'];
  // width, lift, breath, speed, light, sway
  const LOOK = {
    archmage: [54, 8, 0.02, 2.1, '#ff9a4a', 0.05],
    stormcaller: [52, 6, 0.015, 5.2, '#a070ff', 0.02],
    crusader: [50, 10, 0.01, 1.6, '#ffe9a8', 0],
    warlord: [54, 8, 0.015, 2.6, '#ff5a24', 0.03],
    royal: [52, 8, 0.02, 1.9, '#ffd76a', 0],
    pathfinder: [58, 8, 0.03, 3.4, '#5cf0a8', 0],
  };
  const HEAD = [-38.5, -31.5, -38.5],
    TIP = [2.4, 0, 2.4];
  const M = {
    crystal: c =>
      part('cry' + c[0], 12, 18, 6, 10, () => {
        cel([0, -8, 3.6, -1, 0, 6, -3.6, -1], c, 2.4, 0.35);
        stroke([0, -7, -0.4, -1, 0, 5], '#ffffffcc', 0.6);
      }),
    bolt: () =>
      part('bolt', 16, 22, 3, 19, () => {
        cel([0, 1, 3.2, -6.4, 0.6, -7.6, 6.4, -17, 11, -17, 7, -10.4, 10, -9.2], VOLT, 2.4, 0.22);
      }),
    crown: () =>
      part('crown', 22, 16, 11, 12, () => {
        cel([-7.4, 0, -8.6, -7.4, -4, -4, 0, -10, 4, -4, 8.6, -7.4, 7.4, 0], GOLD, 2.6, 0.34);
        cel([-7.4, 0, 7.4, 0, 7, 2.4, -7, 2.4], ['#8a1428', '#d83048', '#ff9aa0'], 2, 0.2);
        orb(0, -3, 1.5, ['#8a1428', '#ff4a5a', '#ffd0d0'], 1);
      }),
    banner: cross =>
      part('ban' + cross, 20, 42, 4, 40, () => {
        inked([0, 0, 0, -36], '#b8803a', 1.5, 1.8);
        orb(0, -37, 1.5, GOLD, 1.6);
        if (cross) {
          cel([0.8, -34, 13, -34, 13, -17, 7, -13, 0.8, -17], ['#b9c4dc', '#ffffff', '#ffffff'], 2.2, 0.4);
          inked([7, -31.6, 7, -17], '#ffc23c', 2.2, 0.9);
          inked([3, -26.6, 11, -26.6], '#ffc23c', 2.2, 0.9);
          stroke([7, -31.6, 7, -17], '#ffc23c', 2.2);
        } else {
          cel([0.8, -34, 14, -33, 10.6, -27, 14, -20, 0.8, -19], ['#7a1020', '#d82a30', '#ff8a6a'], 2.2, 0.4);
          cel(rays(5.6, -26.6, 1.6, 4.2, 3.2, 6, 0, TAU), GOLD, 1, 0.12);
        }
      }),
    plume: () =>
      part('pfeather', 12, 26, 6, 24, () =>
        feather(0, 0, 21, 4.4, 0.0, ['#2f9a72', '#8cecc0', '#f6fff0'], 2.2, 0.28),
      ),
    heel: () =>
      part('heel', 13, 10, 1, 8, () => {
        for (const [r, l] of [
          [0.2, 9],
          [-0.25, 8],
          [-0.7, 6],
        ]) {
          g.save();
          g.rotate(r);
          cel([0, -1.2, l, -2, l * 0.6, 1.2, 0, 1], ['#4fc894', '#d8ffe4', '#ffffff'], 1.6, 0.15);
          g.restore();
        }
      }),
  };
  // charge 0-1 is how ready the promotion is. State comes from a.promo (world.js); missing data is fine.
  function charge(a, t) {
    const q = a.promo;
    switch (a.promotion) {
      case 'warlord':
        return q?.until > t ? cl((q.n || 0) / 5) : 0;
      case 'stormcaller':
        return cl((q?.n || 0) / 3);
      case 'crusader':
        return (q?.ready ?? 0) <= t ? 1 : 0;
    }
    return 0;
  }
  // The Archmage's fire and ice hang over his hood. The one that lights up is the empowered one.
  function crystals(a, t, y, bob) {
    for (const [d, p, q, el] of [
      [-1, FIRE, '#ff7a2c', 'fire'],
      [1, ICE, '#5ad0ff', 'ice'],
    ]) {
      const on = a.promo?.until > t && a.promo.next === el,
        x = d * (d < 0 ? 14 : 9),
        Y = y - (d < 0 ? 1 : 7) + bob * d;
      put(glow(q), x, Y, 0, on ? 1.5 : 0.9, on ? 0.95 : 0.55);
      put(M.crystal(p), x, Y, d * 0.2, on ? 1.05 : 0.74);
    }
  }
  function mark(a, t, c, back, front, pace) {
    const id = a.promotion;
    if (!id) return;
    const y = HEAD[c],
      k = charge(a, t),
      q = LOOK[id];
    // v31: one painting per mastery, worn behind the head and shoulders. It breathes, and it lights up when the mastery is charged.
    if (!front && q) {
      const beat = Math.sin(t * q[3] + a.id),
        z = 1 + q[2] * beat + 0.06 * k;
      put(glow(q[4]), 0, y + 8, 0, 2.3 + k, 0.22 + 0.35 * k);
      if (
        markPic(
          id,
          0,
          y + q[1] + beat * 0.5,
          q[0],
          q[5] * Math.sin(t * 1.3 + a.id),
          1,
          (back ? -1 : 1) * z,
          z,
        )
      )
        return;
    }
    // behind the body: banners, feathers, antlers
    if (!front) {
      if (id === 'crusader') {
        put(M.banner(1), back ? 6 : -6, -13, back ? 0.24 : -0.24, 0.82, 1, back ? 1 : -1);
      } else if (id === 'warlord')
        for (const d of [-1, 1]) {
          if (k > 0) put(glow('#ff5a24'), d * 20, -34, 0, 0.8 + k * 0.9, 0.4 + 0.5 * k);
          put(M.banner(0), d * 5, -12, d * 0.42 + Math.sin(t * 3 + d) * 0.02 * (1 + 3 * k), 0.76, 1, d);
        }
      else if (id === 'pathfinder')
        for (const [r, s] of [
          [-0.95, 1],
          [-0.55, 0.86],
        ])
          put(
            M.plume(),
            back ? 6 : -6,
            y + 12,
            (back ? -1 : 1) * (r + Math.sin(t * 2.4) * 0.03 - pace * 0.12),
            s,
            1,
            back ? -1 : 1,
          );
      else if (id === 'stormcaller')
        for (const d of [-1, 1]) {
          put(glow('#a070ff'), d * 13, y + 2, 0, 0.9 + 0.5 * k, 0.4 + 0.4 * k);
          put(M.bolt(), d * 8, y + 11, 0.12 * d, 0.95 + 0.12 * k, 1, d);
        }
      else if (id === 'archmage' && back) crystals(a, t, y, bob);
      return;
    }
    if (typeof markAtlas !== 'undefined' && markAtlas?.naturalWidth) {
      if (k) vxSpark(back ? 14 : -14, -43, 2.6 + Math.sin(t * 3) * 0.9, '#fffbe2');
      return;
    }
    if (id === 'royal') {
      put(glow('#ffd76a'), 0, y - 1, 0, 1.1, 0.5 + 0.1 * Math.sin(t * 2));
      put(M.crown(), TIP[c] * (back ? 0 : 0.2), y + 4.6, 0, 0.86);
    } else if (id === 'archmage' && !back) crystals(a, t, y, bob);
    else if (id === 'pathfinder') {
      for (const d of [-1, 1])
        put(M.heel(), d * 6.5, -2.5, -0.3 + Math.sin(t * 9 + d) * 0.12 * (1 + pace), 0.8, 1, d);
    } else if (id === 'stormcaller' && (t * 2.1 + a.id) % 1 < 0.14 + 0.5 * k) {
      const s = (Math.floor(t * 17) % 3) - 1;
      for (const [w, q] of [
        [2.6, '#6a3ad8'],
        [1.1, '#fff6b0'],
      ]) {
        g.beginPath();
        g.moveTo(-15, y + 2);
        g.lineTo(-6, y - 3 + s * 2);
        g.lineTo(-1, y + 1 - s * 2);
        g.lineTo(6, y - 4 + s);
        g.lineTo(15, y + 2);
        g.strokeStyle = q;
        g.lineWidth = w;
        g.stroke();
      }
    } else if (id === 'crusader' && k) vxSpark(back ? 14 : -14, -43, 2.6 + Math.sin(t * 3) * 0.9, '#fffbe2');
  }
  return {
    forget() {
      sheets.clear();
      parts.clear();
    },
    list,
    has: id => ids.has(id),
    look,
    body,
    mark,
    ready,
    load,
    waiting,
    tone: id => TONE[id],
    prepare: id => {
      if (ids.has(id)) load(id);
    },
    cost: () => [sheets.size, parts.size],
  };
})();
