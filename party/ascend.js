'use strict';
// SUNFALL ASCEND: the look of the Ascended, the mood of an age, and the plain 2D
// version of the new spells. Everything is painted once into small offscreen
// canvases with the same thick ink line and cel shading as the heroes.
window.ASCEND = (() => {
  const TAU = Math.PI * 2,
    Q = 5,
    cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    lerp = (a, b, k) => a + (b - a) * k,
    sm = x => {
      x = cl(x);
      return x * x * (3 - 2 * x);
    },
    ez = x => 1 - Math.pow(1 - cl(x), 3);
  const hash = n => {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const GOLD = { edge: '#3d1a16', deep: '#c8521a', mid: '#ff9f2a', lit: '#ffe07a', hot: '#fffbe2' };
  const TONE = [
    { edge: '#0c1730', deep: '#1c4fc0', mid: '#3aa6ff', lit: '#9cefff', hot: '#f6ffff' },
    { edge: '#3a0d14', deep: '#b8261c', mid: '#ff6a1f', lit: '#ffc247', hot: '#fff5c8' },
    { edge: '#0b2c21', deep: '#12805a', mid: '#4fd49a', lit: '#dff5b8', hot: '#fff6d2' },
  ];
  const rankOf = a => cl(a.ascended?.rank | 0, 1, 5);
  const scaleOf = a => (a.ascended ? 1.12 + 0.035 * rankOf(a) : 1);

  // ---------------------------------------------------------------- painted parts
  const sprites = new Map();
  function sprite(key, w, h, ax, ay, build, q = Q) {
    let o = sprites.get(key);
    if (o) return o;
    const im = document.createElement('canvas');
    im.width = Math.ceil(w * q);
    im.height = Math.ceil(h * q);
    const old = g;
    try {
      g = im.getContext('2d');
      g.save();
      g.scale(q, q);
      g.translate(ax, ay);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      build();
      g.restore();
    } finally {
      g = old;
    }
    o = { im, w, h, ax, ay };
    if (sprites.size > 90) sprites.delete(sprites.keys().next().value);
    sprites.set(key, o);
    return o;
  }
  const blit = o => g.drawImage(o.im, -o.ax, -o.ay, o.w, o.h);
  const put = (o, x, y, rot = 0, sx = 1, sy = sx, al = 1) => {
    if (al <= 0.01) return;
    g.save();
    if (al < 1) g.globalAlpha *= al;
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    blit(o);
    g.restore();
  };
  function shape(pts, fill, edge, w) {
    g.beginPath();
    pts.forEach(p => g.lineTo(p[0], p[1]));
    g.closePath();
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = w;
      g.stroke();
    }
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
  }
  function grad(x, y, u, v, stops) {
    const q = g.createLinearGradient(x, y, u, v);
    for (const [a, b] of stops) q.addColorStop(a, b);
    return q;
  }
  function radial(x, y, r, stops) {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    for (const [a, b] of stops) q.addColorStop(a, b);
    return q;
  }
  const halo = c =>
    sprite(
      'halo' + c,
      64,
      64,
      32,
      32,
      () => {
        g.fillStyle = radial(0, 0, 32, [
          [0, c],
          [0.3, c + 'aa'],
          [0.62, c + '30'],
          [1, c + '00'],
        ]);
        g.beginPath();
        g.arc(0, 0, 32, 0, TAU);
        g.fill();
      },
      2,
    );
  const glowAt = (x, y, r, c, al) => put(halo(c), x, y, 0, r / 32, r / 32, al);
  const glint = (x, y, r, c = '#fffbe2') => {
    if (r > 0.25) vxSpark(x, y, r, c);
  };

  // One light feather: ink line, dark root, bright tip, a lit upper vane.
  function plume(len, w, c) {
    const path = () => {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.3, -w * 1.25, len, -w * 0.35);
      g.quadraticCurveTo(len * 0.62, w * 0.95, len * 0.16, w * 0.62);
      g.closePath();
    };
    path();
    g.strokeStyle = c.edge;
    g.lineWidth = 1.7;
    g.stroke();
    path();
    g.fillStyle = grad(0, 0, len, 0, [
      [0, c.deep],
      [0.34, c.mid],
      [0.7, c.lit],
      [0.95, c.hot],
    ]);
    g.fill();
    g.save();
    path();
    g.clip();
    g.fillStyle = c.hot + 'a8';
    g.beginPath();
    g.moveTo(len * 0.2, -w * 0.1);
    g.quadraticCurveTo(len * 0.45, -w * 1.0, len, -w * 0.35);
    g.quadraticCurveTo(len * 0.4, -w * 1.6, 0, -w);
    g.fill();
    g.strokeStyle = c.deep + '88';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(len * 0.12, w * 0.1);
    g.quadraticCurveTo(len * 0.5, 0, len * 0.9, -w * 0.28);
    g.stroke();
    for (const q of [0.5, 0.68]) {
      g.beginPath();
      g.moveTo(len * q, w * 0.05);
      g.lineTo(len * (q - 0.12), w * 0.8);
      g.stroke();
    }
    g.restore();
  }
  // Feather positions of one right wing: q 0 is the lowest, 1 the highest.
  const fan = (n, size, f) => {
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1);
      f(
        i,
        q,
        lerp(0.62, -1.22, q),
        size * (17 + 23 * Math.sin(Math.PI * (0.12 + 0.62 * q))),
        size * (3 + 9 * q),
        -size * (2 + 10 * q),
      );
    }
  };
  const featherWing = (size, n) =>
    sprite('fw' + size + n, 86 * size, 98 * size, 10 * size, 70 * size, () => {
      fan(n, size, (i, q, an, len, x, y) => {
        g.save();
        g.translate(x, y);
        g.rotate(an);
        plume(len, len * 0.15 + 1.2, TONE[2]);
        g.restore();
      });
      fan(n - 1, size, (i, q, an, len, x, y) => {
        g.save();
        g.translate(x * 0.8, y * 0.8);
        g.rotate(an + 0.1);
        plume(len * 0.52, len * 0.12 + 1, { ...TONE[2], lit: '#ffeeb0', mid: '#7fe6a4' });
        g.restore();
      });
      g.beginPath();
      g.moveTo(-1, 2);
      g.quadraticCurveTo(3 * size, -9 * size, 13 * size, -16 * size);
      g.strokeStyle = '#0b2c21';
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = '#e8c25c';
      g.lineWidth = 2;
      g.stroke();
    });
  // Burning wing, eight looping frames.
  function tongue(len, w, ph, amp, cols) {
    const line = [];
    for (let j = 0; j <= 9; j++) {
      const q = j / 9;
      line.push([
        len * q,
        Math.sin(q * 5.2 - ph) * amp * q * q,
        w * Math.pow(1 - q, 0.72) * (0.55 + 1.5 * q * (1 - q) + 0.25 * (1 - q)),
      ]);
    }
    const poly2 = (k, l, dx = 0) => {
      const a = [],
        b = [];
      for (const [x, y, ww] of line) {
        a.push([x * l + dx, y * l - ww * k]);
        b.unshift([x * l + dx, y * l + ww * k]);
      }
      return a.concat(b);
    };
    shape(poly2(1, 1), cols.deep, cols.edge, 1.8);
    shape(poly2(0.72, 0.88, 0.6), cols.mid);
    shape(poly2(0.46, 0.7, 1), cols.lit);
    shape(poly2(0.2, 0.46, 1.4), cols.hot);
  }
  const flameWing = (size, n, fr) =>
    sprite(
      'kw' + size + n + '.' + fr,
      92 * size,
      104 * size,
      10 * size,
      74 * size,
      () => {
        const ph = (fr / 8) * TAU;
        fan(n, size, (i, q, an, len, x, y) => {
          g.save();
          g.translate(x, y);
          g.rotate(an);
          tongue(
            len * (1.04 + 0.08 * Math.sin(ph + i * 1.9)),
            len * 0.13 + 1.6,
            ph + i * 1.3,
            3.2 * size,
            TONE[1],
          );
          g.restore();
        });
        g.beginPath();
        g.moveTo(-1, 2);
        g.quadraticCurveTo(3 * size, -9 * size, 13 * size, -16 * size);
        g.strokeStyle = '#3a0d14';
        g.lineWidth = 5;
        g.stroke();
        g.strokeStyle = '#ffb13a';
        g.lineWidth = 3;
        g.stroke();
        g.strokeStyle = '#fff3bf';
        g.lineWidth = 1.1;
        g.stroke();
      },
      4,
    );
  const shard = (len, dark) =>
    sprite('sh' + len + dark, len * 0.6 + 4, len + 4, len * 0.3 + 2, len * 0.62 + 2, () => {
      const w = len * 0.24,
        t = -len * 0.6,
        b = len * 0.36,
        c = dark ? { ...TONE[0], deep: '#4a22b8', mid: '#8a58ff', lit: '#d9b8ff' } : TONE[0];
      shape(
        [
          [0, t],
          [w, -len * 0.1],
          [w * 0.55, b * 0.6],
          [0, b],
          [-w * 0.7, b * 0.5],
          [-w, -len * 0.16],
        ],
        c.mid,
        c.edge,
        2,
      );
      shape(
        [
          [0, t],
          [w, -len * 0.1],
          [w * 0.55, b * 0.6],
          [0, b],
          [w * 0.12, -len * 0.05],
        ],
        c.deep,
      );
      shape(
        [
          [0, t],
          [w * 0.12, -len * 0.05],
          [-w, -len * 0.16],
        ],
        c.hot,
      );
      shape(
        [
          [-w, -len * 0.16],
          [w * 0.12, -len * 0.05],
          [0, b],
          [-w * 0.7, b * 0.5],
        ],
        c.lit,
      );
      g.strokeStyle = '#ffffffcc';
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(0, t);
      g.lineTo(w * 0.12, -len * 0.05);
      g.lineTo(0, b);
      g.stroke();
    });
  // The sun behind the head.
  const sunRays = (n, r0, r1, c, k = 0.5) =>
    sprite('ray' + [n, r0, r1, c.deep], r1 * 2 + 6, r1 * 2 + 6, r1 + 3, r1 + 3, () => {
      for (const pass of [0, 1])
        for (let i = 0; i < n; i++) {
          const long = i % 2 === 0,
            R = long ? r1 : lerp(r0, r1, k),
            w = ((long ? 0.62 : 0.5) * Math.PI) / n;
          g.save();
          g.rotate((i * TAU) / n);
          const pts = [
            [r0 * Math.cos(w), r0 * Math.sin(w)],
            [R, 0],
            [r0 * Math.cos(w), -r0 * Math.sin(w)],
          ];
          if (!pass) shape(pts, c.deep, c.edge, 2.2);
          else {
            shape(pts, long ? c.mid : c.deep);
            shape([pts[1], pts[2], [r0, 0]], long ? c.lit : c.mid);
          }
          g.restore();
        }
    });
  const sunDisc = (r, cls, eclipse) =>
    sprite('disc' + [r, cls, eclipse], r * 2 + 8, r * 2 + 8, r + 4, r + 4, () => {
      const c = GOLD,
        k = TONE[cls];
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.strokeStyle = c.edge;
      g.lineWidth = 2.4;
      g.stroke();
      g.fillStyle = eclipse
        ? radial(0, 0, r, [
            [0, '#180612'],
            [0.72, '#2a0a18'],
            [0.86, '#7a1c1c'],
            [1, '#ffb040'],
          ])
        : radial(-r * 0.2, -r * 0.25, r * 1.2, [
            [0, c.hot],
            [0.38, c.lit],
            [0.75, c.mid],
            [1, c.deep],
          ]);
      g.fill();
      g.beginPath();
      g.arc(0, 0, r * 0.82, 0, TAU);
      g.strokeStyle = eclipse ? '#fff2c0' : '#fff8d8';
      g.lineWidth = 1.1;
      g.stroke();
      g.beginPath();
      g.arc(0, 0, r * 0.68, 0, TAU);
      g.strokeStyle = k.deep;
      g.lineWidth = 1.8;
      g.stroke();
      g.strokeStyle = k.lit;
      g.lineWidth = 0.8;
      g.stroke();
      for (let i = 0; i < 12; i++) {
        g.save();
        g.rotate((i * TAU) / 12);
        shape(
          [
            [r * 0.75, -1.1],
            [r * 0.9, 0],
            [r * 0.75, 1.1],
          ],
          i % 3 ? c.deep : k.lit,
        );
        g.restore();
      }
    });
  // Sun seal on the pavement. Thin lines only, so it never looks like a danger zone.
  const seal = (cls, r, tier) =>
    sprite(
      'seal' + [cls, r, tier],
      r * 2 + 8,
      r * 2 + 8,
      r + 4,
      r + 4,
      () => {
        const k = TONE[cls],
          lines = () => {
            const C = R => {
              g.beginPath();
              g.arc(0, 0, R, 0, TAU);
              g.stroke();
            };
            C(r);
            C(r * 0.62);
            if (tier > 2) C(r * 0.9);
            const n = 8 + tier * 2;
            for (let i = 0; i < n; i++) {
              g.save();
              g.rotate((i * TAU) / n);
              g.beginPath();
              g.moveTo(r * 0.62, -r * 0.07);
              g.lineTo(r * (i % 2 ? 0.78 : 0.95), 0);
              g.lineTo(r * 0.62, r * 0.07);
              g.stroke();
              g.restore();
            }
            const m = [7, 8, 6][cls],
              st = [3, 3, 2][cls];
            g.beginPath();
            for (let i = 0; i <= m; i++) {
              const a = (i * st * TAU) / m - Math.PI / 2;
              g.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
            }
            g.stroke();
          };
        g.strokeStyle = '#2a1018';
        g.lineWidth = 2.6;
        g.globalAlpha = 0.55;
        lines();
        g.globalAlpha = 1;
        g.strokeStyle = '#ffc65a';
        g.lineWidth = 1.15;
        lines();
        g.fillStyle = k.lit;
        for (let i = 0; i < 4; i++) {
          g.save();
          g.rotate((i * TAU) / 4 + 0.4);
          g.beginPath();
          g.arc(r, 0, 1.7, 0, TAU);
          g.fill();
          g.restore();
        }
      },
      4,
    );
  const smallSun = () =>
    sprite('sunlet', 18, 18, 9, 9, () => {
      const c = GOLD;
      for (let i = 0; i < 8; i++) {
        g.save();
        g.rotate((i * TAU) / 8);
        shape(
          [
            [3, -1.6],
            [7, 0],
            [3, 1.6],
          ],
          c.mid,
          c.edge,
          1.2,
        );
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, 3.9, 0, TAU);
      g.strokeStyle = c.edge;
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = radial(-1, -1, 4.4, [
        [0, c.hot],
        [0.5, c.lit],
        [1, c.mid],
      ]);
      g.fill();
    });

  // ---------------------------------------------------------------- the Ascended
  function wings(a, t, rank) {
    const c = a.c,
      beat = Math.sin(t * (c === 1 ? 3.4 : 2.5) + a.id),
      pairs = rank >= 5 ? 3 : rank >= 3 ? 2 : 1,
      big = [0, 0.92, 1.1, 1.12, 1.18, 1.22][rank];
    for (let p = pairs - 1; p >= 0; p--) {
      const S = big * [1, 0.68, 0.6][p],
        rot = [0, 0.82, -0.62][p] + beat * (0.055 + 0.02 * p),
        y = [-17, -13, -21][p];
      for (const d of [-1, 1]) {
        g.save();
        g.translate(d * 5, y);
        g.scale(d, 1);
        g.rotate(rot);
        if (c === 0) {
          const n = rank >= 2 ? 7 : 6;
          g.beginPath();
          g.arc(-2, 2, 21 * S, -1.35, 0.75);
          g.strokeStyle = '#0c1730aa';
          g.lineWidth = 2.6;
          g.stroke();
          g.strokeStyle = '#6fd8ffcc';
          g.lineWidth = 1.1;
          g.stroke();
          for (let i = 0; i < n; i++) {
            const q = i / (n - 1),
              an = lerp(0.72, -1.28, q),
              bob = Math.sin(t * 2.2 + i * 1.1 + a.id + p) * 1.7,
              dist = S * (15 + 13 * Math.sin(Math.PI * (0.1 + 0.66 * q))) + bob,
              len = Math.round(12 + 15 * Math.sin(Math.PI * (0.14 + 0.62 * q)));
            put(
              shard(len, rank >= 3 && i % 2 === 1),
              Math.cos(an) * dist,
              Math.sin(an) * dist,
              an + Math.PI / 2 + 0.05 * Math.sin(t * 1.7 + i),
              S,
            );
          }
        } else if (c === 1)
          put(flameWing(1, 7, ((Math.floor(t * 13 + p * 3 + (d > 0 ? 2 : 0)) % 8) + 8) % 8), 0, 0, 0, S);
        else put(featherWing(1, 8), 0, 0, 0, S * (1 - 0.05 * beat), S);
        g.restore();
      }
    }
  }
  function disc(a, t, rank) {
    const y = -31,
      r = [0, 15, 16, 17, 19, 21][rank],
      k = TONE[a.c],
      ecl = rank >= 5;
    glowAt(0, y, r * 3.1, ecl ? '#ff4a24' : '#ffb23c', 0.62 + 0.08 * Math.sin(t * 2.6));
    if (rank >= 2)
      put(
        sunRays(
          16,
          r + 2,
          r + 11 + rank * 2.4,
          a.c === 1 ? { ...GOLD, deep: '#a32a18', mid: '#ff7a22' } : k,
          0.42,
        ),
        0,
        y,
        -t * 0.16,
      );
    put(sunRays(rank >= 3 ? 16 : 12, r - 1, r + 9 + rank * 1.1, GOLD), 0, y, t * 0.24);
    put(sunDisc(r, a.c, ecl), 0, y);
    if (rank >= 4)
      for (let i = 0; i < rank - 1; i++) {
        const q = t * 0.9 + (i * TAU) / (rank - 1);
        put(smallSun(), Math.cos(q) * (r + 17), y + Math.sin(q) * (r + 17), t * 2);
      }
  }
  const isBack = a => Math.sin(a.angle) < -0.72;
  // The painted god brings his own wings and crown. Until his sheet is loaded the drawn ones stand in.
  const painted = a => typeof OUTFITS !== 'undefined' && OUTFITS.ready(a);
  function suns(a, t, rank) {
    if (rank >= 4)
      for (let i = 0; i < rank - 1; i++) {
        const q = t * 0.9 + (i * TAU) / (rank - 1);
        put(smallSun(), Math.cos(q) * 30, -27 + Math.sin(q) * 30, t * 2);
      }
  }
  function under(a, t) {
    if (!a.ascended) return;
    const rank = rankOf(a),
      r = 20 + rank * 4;
    g.save();
    g.globalAlpha *= 0.62 + 0.08 * Math.sin(t * 2);
    put(seal(a.c, r, rank), 0, 0, t * 0.22);
    if (rank >= 3) put(seal(a.c, Math.round(r * 0.66), 1), 0, 0, -t * 0.4);
    g.restore();
    glowAt(0, -14, 46 + rank * 5, TONE[a.c].mid, 0.34);
    g.save();
    const s = scaleOf(a);
    g.scale(s, s);
    g.translate(0, Math.sin(t * 3 + a.id) * 0.34);
    if (painted(a)) {
      glowAt(0, -24, 44 + rank * 5, '#ffb23c', 0.5 + 0.08 * Math.sin(t * 2.6));
      suns(a, t, rank);
      g.restore();
      return;
    }
    if (!isBack(a)) wings(a, t, rank);
    disc(a, t, rank);
    // a soft dark hollow keeps the painted hero readable against his own light
    for (const y of [-10, -25]) glowAt(0, y, 21, '#1a0c16', 0.62);
    g.restore();
  }
  function over(a, t) {
    if (!a.ascended) return;
    const rank = rankOf(a),
      k = TONE[a.c],
      s = scaleOf(a);
    g.save();
    g.scale(s, s);
    if (isBack(a) && !painted(a)) {
      g.save();
      g.globalAlpha *= 0.94;
      wings(a, t, rank);
      g.restore();
    }
    // sparks that climb along the body; no more than a handful
    for (let i = 0; i < 3 + rank; i++) {
      const q = (t * 0.55 + hash(i + a.id)) % 1,
        x = Math.sin(i * 2.4 + t * 0.9) * (12 + i * 1.6);
      glint(x, -2 - q * 46, 2.1 * Math.sin(Math.PI * q), i % 2 ? k.lit : '#ffe9a0');
    }
    const u = (t - (a.ascended.at ?? -9)) / 1.1;
    if (u >= 0 && u < 1) {
      const f = 1 - u;
      glowAt(0, -18, 40 + 70 * u, '#fff0b0', 0.9 * f);
      g.globalAlpha *= f;
      ring(0, -10, 20 + 70 * ez(u), '#ffe9a8', 4 * f + 0.5);
    }
    g.restore();
  }
  // Vertical room the name and health bar need above a taller silhouette.
  const lift = a => (a.ascended ? 18 + rankOf(a) * 2.6 : 0);

  // ---------------------------------------------------------------- small emblems
  const RAYC = ['#74ddff', '#ff8a4a', '#6ff0ae'];
  // Tiny sun next to a name: one ray per class that reached the summit (bitmask).
  const emblemArt = rays =>
    sprite('emblem' + rays, 16, 16, 8, 8, () => {
      for (let i = 0; i < 3; i++) {
        g.save();
        g.rotate(-Math.PI / 2 + (i * TAU) / 3);
        const on = (rays >> i) & 1;
        shape(
          [
            [2.6, -2],
            [7.2, 0],
            [2.6, 2],
          ],
          on ? (rays === 7 ? '#ffd76a' : RAYC[i]) : '#4a4650',
          '#1a1020',
          1.3,
        );
        g.restore();
      }
      if (rays === 7)
        for (let i = 0; i < 3; i++) {
          g.save();
          g.rotate(Math.PI / 2 + (i * TAU) / 3);
          shape(
            [
              [2.6, -1.7],
              [6.2, 0],
              [2.6, 1.7],
            ],
            '#ffb23c',
            '#1a1020',
            1.2,
          );
          g.restore();
        }
      g.beginPath();
      g.arc(0, 0, 3.3, 0, TAU);
      g.strokeStyle = '#1a1020';
      g.lineWidth = 1.3;
      g.stroke();
      g.fillStyle = rays === 7 ? '#fffbe2' : '#ffcf62';
      g.fill();
    });
  function emblem(ctx, x, y, r, rays) {
    const o = emblemArt(rays & 7),
      k = r / 8;
    ctx.drawImage(o.im, x - o.ax * k, y - o.ay * k, o.w * k, o.h * k);
  }
  // Rank icon for UI. Draws centred on x,y with radius r into any 2D context.
  function icon(ctx, rank, x = 16, y = 16, r = 16, c = 0) {
    const old = g;
    try {
      g = ctx;
      g.save();
      g.translate(x, y);
      g.scale(r / 27, r / 27);
      rank = cl(rank | 0, 1, 5);
      if (rank >= 2) put(sunRays(16, 14, 20 + rank * 1.4, TONE[c], 0.42), 0, 0, 0.2);
      put(sunRays(rank >= 3 ? 16 : 12, 11, 19 + rank, GOLD), 0, 0);
      put(sunDisc(12, c, rank >= 5), 0, 0);
      g.fillStyle = '#fffbe2';
      g.strokeStyle = '#3d1a16';
      g.lineWidth = 3.4;
      g.lineJoin = 'round';
      g.font = 'bold 14px Georgia,serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const n = ['I', 'II', 'III', 'IV', 'V'][rank - 1];
      g.strokeText(n, 0, 0.8);
      g.fillText(n, 0, 0.8);
      g.restore();
    } finally {
      g = old;
    }
  }
  // An item waiting in a loot bag, floating in its rarity colour.
  function lootGear(id, t) {
    const q = C.gearFind ? C.gearFind(id) : C.gearCatalog.find(q => q.id === id);
    if (!q) return;
    const c = C.gearColors?.[q.rarity] || '#ffcf62',
      y = -33 + Math.sin(t * 2.4) * 2;
    glowAt(0, y, 19 + 3 * q.rarity, c, 0.75);
    if (q.rarity >= 3)
      put(sunRays(12, 9, 17, { edge: '#241226', deep: c, mid: c, lit: '#fff6d8' }), 0, y, t * 0.5, 1, 1, 0.5);
    const o = sprite('loot' + id, 26, 26, 13, 13, () => {
      g.scale(24, 24);
      g.rotate(q.slot === 'shield' || q.slot === 'relic' ? 0 : q.c === 2 ? -0.35 : 0.47);
      weaponLayer(q, 0, null, 0, true);
    });
    put(o, 0, y - 2, 0.06 * Math.sin(t * 2), 1.4);
    glint(9 * Math.cos(t * 1.7), y + 7 * Math.sin(t * 2.3), 2.2, '#fffbe2');
  }

  // ---------------------------------------------------------------- mood of the age
  const AGES = [
    null,
    { e: '#ff9a3c', v: '#a04c2a', m: '#ffe4c0', n: 22 },
    { e: '#ff5a2a', v: '#8a2a24', m: '#ffc8a0', n: 34, g: '#ff5a14', gy: 1, ga: 0.62 },
    { e: '#ffd76a', v: '#b98436', m: '#fff2c4', n: 40, g: '#ffd25a', gy: -1, ga: 0.34 },
    { e: '#ff3a22', v: '#8a3a40', m: '#ffd0c4', n: 34, g: '#ff1a24', gy: 0, ga: 0.2, ash: 1 },
  ];
  let moodAge = 0,
    moodK = 0,
    moodAt = 0;
  // Tint and vignette in one small picture, multiplied over the street: one full-screen draw.
  const mood = (m, v) =>
    sprite(
      'mood' + m + v,
      64,
      64,
      32,
      32,
      () => {
        g.fillStyle = radial(0, 0, 45, [
          [0, m],
          [0.46, m],
          [0.98, v],
          [1, v],
        ]);
        g.fillRect(-32, -32, 64, 64);
      },
      2,
    );
  // Coloured light along the edge of the screen: from below, from above or all around.
  const rim = (c, gy) =>
    sprite(
      'rim' + c,
      64,
      64,
      32,
      32,
      () => {
        if (gy) {
          g.fillStyle = grad(0, 32 * gy, 0, -20 * gy, [
            [0, c],
            [0.4, c + '70'],
            [1, c + '00'],
          ]);
          g.fillRect(-32, -32, 64, 64);
        } else {
          g.fillStyle = radial(0, 0, 45, [
            [0, c + '00'],
            [0.55, c + '00'],
            [0.8, c + '60'],
            [1, c],
          ]);
          g.fillRect(-32, -32, 64, 64);
        }
      },
      1,
    );
  const ash = () =>
    sprite(
      'ash',
      8,
      8,
      4,
      4,
      () =>
        shape(
          [
            [-3, -1],
            [-0.5, -2.6],
            [2.8, -0.6],
            [1.6, 2],
            [-1.8, 1.9],
          ],
          '#8a7a7c',
          '#2a1c22',
          0.8,
        ),
      4,
    );
  const ember = c =>
    sprite(
      'ember' + c,
      8,
      8,
      4,
      4,
      () => {
        g.fillStyle = radial(0, 0, 4, [
          [0, c],
          [0.3, c + '99'],
          [1, c + '00'],
        ]);
        g.fillRect(-4, -4, 8, 8);
        g.fillStyle = '#fff3c8';
        g.beginPath();
        g.arc(0, 0, 0.9, 0, TAU);
        g.fill();
      },
      4,
    );
  const shaft = () =>
    sprite(
      'shaft',
      40,
      128,
      20,
      0,
      () => {
        g.fillStyle = grad(-20, 0, 20, 0, [
          [0, '#ffe9a000'],
          [0.45, '#ffe9a0'],
          [0.55, '#ffe9a0'],
          [1, '#ffe9a000'],
        ]);
        g.fillRect(-20, 0, 40, 128);
        g.globalCompositeOperation = 'destination-in';
        g.fillStyle = grad(0, 0, 0, 128, [
          [0, '#000'],
          [1, '#0000'],
        ]);
        g.fillRect(-20, 0, 40, 128);
      },
      1,
    );
  const cloud = () =>
    sprite(
      'cloudshade',
      128,
      128,
      64,
      64,
      () => {
        for (let i = 0; i < 9; i++) {
          const x = (hash(i) - 0.5) * 60,
            y = (hash(i + 9) - 0.5) * 44;
          g.fillStyle = radial(x, y, 22 + hash(i + 20) * 16, [
            [0, '#3a0e08aa'],
            [1, '#3a0e0800'],
          ]);
          g.fillRect(-64, -64, 128, 128);
        }
      },
      1,
    );
  const wrap = (v, m) => ((v % m) + m) % m;
  const calmV = ['', '#b5704e', '#ab5a4e', '#cfa25a', '#a86068'];
  // Your own ultimate lights the edge of the screen from the very first frame.
  function hush(s, p) {
    if (s.sun) return; // In Last Light nothing colours the whole screen.
    const w = p.ascended && s.wraths?.find(w => w.id === p.id && w.born === p.born),
      q = w ? s.time - (w.start - 0.9) : 9;
    if (!(q >= 0 && q < 1.1)) return;
    const m = g.getTransform();
    g.save();
    g.setTransform(m.a / zoom, 0, 0, m.d / zoom, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = (0.95 * Math.exp(-q * 5) + 0.45 * cl(q / 0.9)) * cl((1.1 - q) / 0.2);
    g.drawImage(rim('#ffa81e', 0).im, 0, 0, innerWidth, innerHeight);
    g.restore();
  }
  function sky(s, p) {
    const plain = typeof SFX !== 'undefined' && SFX.plain; // Light and weak phones keep the colour of the age, without clouds, shafts and embers
    if (p.chill > s.time && p.hp > 0) {
      const left = p.chill - s.time;
      g.save();
      const m = g.getTransform();
      g.setTransform(m.a / zoom, 0, 0, m.d / zoom, 0, 0);
      g.globalAlpha = 0.34 * cl(left / 0.3) * (left < 0.5 ? 0.6 + 0.4 * Math.sin(s.time * 18) : 1);
      g.drawImage(rim('#6fd0ff', 0).im, 0, 0, innerWidth, innerHeight);
      g.restore();
    }
    const want = !s.duel && !s.party && !s.sun ? cl(s.age | 0, 0, 4) : 0,
      t = s.time,
      dt = cl(t - moodAt, 0, 0.1);
    moodAt = t;
    if (want !== moodAge && moodK <= 0) moodAge = want;
    moodK = cl(moodK + (want === moodAge && want ? dt / 3 : -dt / 2));
    if (!moodAge || moodK <= 0) return;
    const A = AGES[moodAge],
      w = innerWidth,
      h = innerHeight,
      k = sm(moodK) * (p.z < 0 ? 0.5 : 1),
      m = g.getTransform(),
      px = p.x * S * zoom,
      py = p.y * S * zoom;
    g.save();
    g.setTransform(m.a / zoom, 0, 0, m.d / zoom, 0, 0);
    if (!plain && p.z >= 0 && (moodAge === 2 || moodAge === 4))
      for (let i = 0; i < 3; i++) {
        const R = 260 + 90 * i;
        put(
          cloud(),
          wrap(i * 433 + t * 13 - px, w + R * 2) - R,
          wrap(i * 271 + t * 5 - py, h + R * 2) - R,
          0,
          R / 40,
          R / 54,
          0.17 * k,
        );
      }
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = k * (0.93 + 0.05 * Math.sin(t * 1.3));
    const calm = typeof SFX !== 'undefined' && SFX.calm;
    g.drawImage(mood(A.m, calm ? calmV[moodAge] : A.v).im, 0, 0, w, h);
    if (A.g && p.z >= 0) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha =
        k *
        A.ga *
        (calm ? 0.8 : 1) *
        (moodAge === 4
          ? 0.8 + 0.2 * Math.pow(Math.abs(Math.sin(t * 1.5)), 6)
          : 0.92 + 0.08 * Math.sin(t * 0.8));
      g.drawImage(rim(A.g, A.gy).im, 0, 0, w, h);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    if (plain) {
      g.restore();
      return;
    }
    if (moodAge === 3 && p.z >= 0)
      for (let i = 0; i < 4; i++)
        put(
          shaft(),
          w * (0.12 + 0.27 * i) + Math.sin(t * 0.2 + i * 2) * 40,
          -20,
          0.32,
          (w / 280) * (1 + 0.5 * hash(i)),
          h / 100,
          k * (0.24 + 0.06 * Math.sin(t * 0.5 + i * 1.7)),
        );
    // embers drift through the street, a few in front of the camera
    const n = Math.round(A.n * cl((w * h) / 450000, 0.7, 1.6)),
      fire = ember(A.e);
    for (let i = 0; i < n; i++) {
      const e = A.ash && i % 2 ? ash() : fire;
      const z = 0.7 + hash(i) * 1.1,
        x =
          wrap(
            hash(i + 50) * (w + 60) + t * (9 + 20 * hash(i + 3)) + Math.sin(t * 0.9 + i) * 18 - px * z,
            w + 60,
          ) - 30,
        y = wrap(hash(i + 90) * (h + 60) - t * (16 + 30 * hash(i + 7)) - py * z, h + 60) - 30;
      g.globalAlpha = k * (0.35 + 0.45 * Math.abs(Math.sin(t * 2.1 + i * 1.7)));
      const r = (moodAge === 3 ? 1.35 : 1) * z * (zoom * 0.3 + 0.95);
      g.drawImage(e.im, x - 4 * r, y - 4 * r, 8 * r, 8 * r);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- telegraphs (all modes)
  const PAL = {
    Sunfall: ['#ff8a2c', '#fff0b0', '#4a1420'],
    Judgement: ['#ff5a2a', '#ffe39a', '#3f0f18'],
    'Thousand Dawns': ['#48dc98', '#fffbd0', '#0c2f26'],
    'Helios Ring': ['#ff8a2c', '#ffe39a', '#3f0f18'],
    Cataclysm: ['#9a4cff', '#f3d2ff', '#240a3a'],
  };
  // Your own ultimate is drawn cool and faint, so a warm circle always means danger to you.
  const OWN = ['#5ab4ff', '#e4f6ff', '#10263f'];
  const zone = (type, own) =>
    sprite(
      'zone' + type + own,
      136,
      136,
      68,
      68,
      () => {
        const [c, l, e] = own ? OWN : PAL[type];
        g.fillStyle = radial(0, 0, 64, [
          [0, c + '18'],
          [0.7, c + '30'],
          [1, c + '78'],
        ]);
        g.beginPath();
        g.arc(0, 0, 64, 0, TAU);
        g.fill();
        const n = type === 'Thousand Dawns' ? 14 : type === 'Judgement' ? 8 : 12;
        for (const [col, w] of [
          [e, 4.4],
          [l, 1.8],
        ]) {
          g.strokeStyle = col;
          g.lineWidth = w;
          for (let i = 0; i < n; i++) {
            g.save();
            g.rotate((i * TAU) / n);
            g.beginPath();
            if (type === 'Judgement') {
              g.moveTo(24, -6);
              g.lineTo(54, 0);
              g.lineTo(24, 6);
              g.moveTo(24, 0);
              g.lineTo(50, 0);
            } else if (type === 'Thousand Dawns') {
              g.moveTo(30, 0);
              g.lineTo(56, 0);
              g.moveTo(48, -5);
              g.lineTo(57, 0);
              g.lineTo(48, 5);
            } else {
              g.moveTo(34, -6);
              g.lineTo(i % 2 ? 46 : 56, 0);
              g.lineTo(34, 6);
            }
            g.stroke();
            g.restore();
          }
          g.beginPath();
          g.arc(0, 0, type === 'Judgement' || type === 'Thousand Dawns' ? 22 : 33, 0, TAU);
          g.stroke();
        }
      },
      3,
    );
  // Venom at its strongest: a sick green pool with bubbles. The edge is the real reach.
  const pool = i =>
    sprite(
      'pool' + i,
      140,
      140,
      70,
      70,
      () => {
        for (const [k, c] of [
          [1, '#1c3a0a66'],
          [0.93, '#5a9a1c58'],
          [0.74, '#8ed02c4a'],
        ]) {
          g.beginPath();
          for (let j = 0; j <= 26; j++) {
            const a = (j / 26) * TAU,
              r = 62 * k * (0.93 + 0.07 * Math.sin(a * 5 + i * 2 + k * 4) + 0.04 * Math.sin(a * 9 + i));
            g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          g.fillStyle = c;
          g.fill();
        }
        for (let j = 0; j < 13; j++) {
          const a = hash(j + i * 20) * TAU,
            d = 54 * Math.sqrt(hash(j + 40 + i)),
            x = Math.cos(a) * d,
            y = Math.sin(a) * d,
            r = 2 + 4 * hash(j + 9);
          g.beginPath();
          g.arc(x, y, r, 0, TAU);
          g.fillStyle = '#b4e84aa0';
          g.fill();
          g.strokeStyle = '#274a0c';
          g.lineWidth = 1.1;
          g.stroke();
          g.fillStyle = '#f4ffc8';
          g.beginPath();
          g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, TAU);
          g.fill();
        }
      },
      2,
    );
  function venom(o, t) {
    const r = o.r * S,
      al = cl((t - o.start) / 0.2) * cl((o.end - t) / 0.35);
    g.save();
    g.globalAlpha *= al;
    put(pool(0), 0, 0, t * 0.12, r / 62, r / 62, 0.85);
    put(pool(1), 0, 0, -t * 0.17, r / 76, r / 76, 0.6);
    ring(0, 0, r, '#1a2e0a', 3.2);
    ring(0, 0, r, '#c4f060', 1.4);
    for (let i = 0; i < 7; i++) {
      const u = (t * 0.7 + i * 0.31) % 1,
        a = i * 2.4,
        d = r * (0.2 + 0.65 * hash(i));
      g.beginPath();
      g.arc(Math.cos(a) * d, Math.sin(a) * d - u * 16, 1.2 + 2.4 * u, 0, TAU);
      g.strokeStyle = '#d8ff80';
      g.globalAlpha = al * (1 - u);
      g.lineWidth = 1.2;
      g.stroke();
    }
    g.restore();
    return true;
  }
  function field(o, t) {
    if (o.type === 'Venom') return venom(o, t);
    if (!PAL[o.type]) return false;
    const own = typeof me !== 'undefined' && o.id === me && o.type !== 'Helios Ring',
      r = o.r * S,
      [c, l, e] = own ? OWN : PAL[o.type];
    if (o.type === 'Helios Ring') {
      dot(0, 0, r, c + '20');
      ring(0, 0, r, e, 4);
      ring(0, 0, r, l, 1.6);
      if (!fxOn())
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10 + t * 1.4;
          vxStamp(
            vxFlameStamp(),
            Math.cos(a) * r,
            Math.sin(a) * r - 6,
            9 + 2 * Math.sin(t * 9 + i),
            0,
            0.9,
            1.25,
          );
        }
      return true;
    }
    if (t >= o.start) return true;
    g.save();
    if (own) g.globalAlpha *= 0.72;
    const u = cl(1 - (o.start - t) / 0.9),
      blink = u > 0.72 ? 0.78 + 0.22 * Math.sin(t * 46) : 1;
    if (o.type === 'Thousand Dawns' && o.r > 3) {
      put(zone(o.type, own), 0, 0, -t * 0.5, 1.25, 1.25, 0.4 + 0.4 * u);
      for (let i = 0; i < 14; i++) {
        g.save();
        g.rotate((i * TAU) / 14 + t * 0.5);
        const k = r - 20 + 10 * u;
        line(84, 0, k - 6, 0, e + '66', 3);
        line(84, 0, k - 6, 0, l + '88', 1.2);
        poly(e, k - 11, -9, k + 7, 0, k - 11, 9, k - 6, 0);
        poly(l, k - 8.5, -6, k + 3, 0, k - 8.5, 6, k - 4.5, 0);
        g.restore();
      }
    } else if (!(o.type === 'Judgement' && o.r > 2.4))
      put(
        zone(o.type, own),
        0,
        0,
        (o.type === 'Thousand Dawns' ? -1 : 1) * (t * 0.5),
        r / 64,
        r / 64,
        (0.45 + 0.55 * u) * blink,
      );
    dot(0, 0, r * u, c + '38');
    ring(0, 0, r, e, 5.5);
    ring(0, 0, r, c, 3);
    ring(0, 0, Math.max(0.5, r - 1), l, 1.3);
    ring(0, 0, Math.max(0.5, r * u), l, 1.4);
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * TAU) / 4 + Math.PI / 4);
      const k = r + 13 * (1 - u);
      poly(e, k + 9, -6.5, k - 2, 0, k + 9, 6.5);
      poly(l, k + 7.5, -4.2, k, 0, k + 7.5, 4.2);
      g.restore();
    }
    if (o.type === 'Sunfall' && !fxOn()) {
      const q = 1 - u,
        h = 150 * Math.pow(q, 1.25),
        x = -h * 0.42,
        y = -h - 10;
      vxGlow(x, y, 34, '#ff8a2c', 0.8);
      for (let j = 0; j < 3; j++)
        vxStamp(vxFlameStamp(), x - 6 - j * 7, y - 10 - j * 13, 19 - j * 3, -0.42, 0.85, 1.5);
      put(smallSun(), x, y, t * 4, 2.1);
    }
    g.restore();
    return true;
  }

  // ---------------------------------------------------------------- Classic spells (no WebGL)
  const LIFE = {
    'Second Dawn': 0.6,
    Cataclysm: 0.8,
    Worldbreaker: 0.7,
    Dawnpiercer: 0.4,
    Thornheart: 0.8,
    'First Sun': 0.7,
    Sunfall: 0.9,
    Judgement: 0.9,
    'Judgement Leap': 0.5,
    'Thousand Dawns': 0.8,
    Ascension: 1.9,
    Godfall: 2.2,
    Archmage: 0.55,
    Stormcaller: 0.4,
    Crusader: 0.9,
    Warlord: 0.4,
    'Royal Light': 0.65,
    Pathfinder: 0.5,
    Promotion: 1.4,
    Chains: 0.5,
    Decoy: 0.5,
    'Decoy Burst': 0.6,
    'Blood Pact': 0.8,
    'Kill Burst': 0.55,
    'Rune Up': 2.1,
    Phoenix: 1.2,
    Relic: 1.8,
    Sprint: 0.45,
    Judged: 0.7,
  };
  const duration = f => LIFE[f.effect] || 0;
  const rays2 = (n, r0, r1, c, w, rot) => {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + rot;
      poly(
        c,
        Math.cos(a - w) * r0,
        Math.sin(a - w) * r0,
        Math.cos(a) * r1,
        Math.sin(a) * r1,
        Math.cos(a + w) * r0,
        Math.sin(a + w) * r0,
      );
    }
  };
  // ---------------------------------------------------------------- builds: target ring, chains, decoy, pact, charm
  const IRON = ['#12101f', '#4a5280', '#a9b2d8', '#f6f8ff'];
  // A quiet painted ring under the enemy you are fighting. Pale while he is out of reach.
  const aimRing = near =>
    sprite('engage' + near, 52, 52, 26, 26, () => {
      const a = near ? '#ffcf62' : '#aab6c8',
        b = near ? '#fff6cf' : '#e4ebf4';
      for (const [c, w] of [
        ['#1c0f1e', 4.6],
        [a, 2.4],
        [b, 0.9],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.arc(0, 0, 18, (i * TAU) / 4 + 0.3, ((i + 1) * TAU) / 4 - 0.3);
          g.stroke();
        }
      }
      if (near)
        for (let i = 0; i < 4; i++) {
          g.save();
          g.rotate((i * TAU) / 4);
          shape(
            [
              [23.5, -4],
              [14.5, 0],
              [23.5, 4],
              [21.4, 0],
            ],
            a,
            '#1c0f1e',
            2,
          );
          shape(
            [
              [22.4, -2.6],
              [15.6, 0],
              [20.6, 0],
            ],
            b,
          );
          g.restore();
        }
    });
  const pointer = () =>
    sprite('pointer', 16, 14, 8, 10, () => {
      shape(
        [
          [-5.5, -7],
          [0, 2.4],
          [5.5, -7],
          [0, -4.6],
        ],
        '#ffcf62',
        '#1c0f1e',
        2.4,
      );
      shape(
        [
          [-4, -6],
          [0, 0.8],
          [0, -4],
        ],
        '#fff6cf',
      );
    });
  function engaged(a, p, t) {
    const near = !C.basicRange || C.D(p, a) <= C.basicRange(p) + 0.1,
      o = aimRing(near),
      k = a.ascended ? 1.35 : 1,
      z = t * 0.55,
      al = near ? 0.95 : 0.6;
    put(o, 0, 1, z, k, k, al);
    const y = -69 - (a.ascended ? lift(a) + 8 : a.promotion && !a.lit ? 4 : 0) + Math.sin(t * 4) * 1.2,
      top = () => {
        g.save();
        g.beginPath();
        g.rect(-40, 3, 80, 44);
        g.clip();
        put(o, 0, 1, z, k, k, al * 0.8);
        g.restore();
        if (near) put(pointer(), 0, y);
      };
    if (!(fxOn() && SFX.later(top))) top();
  }
  // Marks, v31 (idea: the owner with ChatGPT). They sit in the enemy's health bar: one gold diamond per mark
  // and a gold line that runs out. Two diamonds: use your skill now. On yourself only the danger is shown.
  const combos = new Map();
  function usable(a, t) {
    if (typeof p === 'undefined' || !p || a === p || (typeof C !== 'undefined' && C.allied(p, a)))
      return null;
    const m = a.marks?.[p.id];
    return shared(a, s, t) || (m?.end > t ? { n: Math.min(2, m.n | 0), end: m.end } : null);
  }
  const gem = on =>
    sprite(
      'gem' + on,
      12,
      14,
      6,
      7,
      () => {
        const q = [
          [0, -5.2],
          [4.2, 0],
          [0, 5.2],
          [-4.2, 0],
        ];
        shape(
          q,
          on
            ? grad(0, -5, 0, 5, [
                [0, '#fff6cf'],
                [0.5, '#ffc94a'],
                [1, '#d98514'],
              ])
            : '#1a1420d0',
          '#140d08',
          1.6,
        );
      },
      8,
    );
  function combo(a, t) {
    const m = usable(a, t),
      q = combos.get(a.id);
    if (q && q.n > 1 && !m && t < q.end - 0.08 && t - q.seen < 0.3) ((q.pop = t), (q.n = 0));
    if (m) {
      if (combos.size > 40) combos.clear();
      combos.set(a.id, { n: m.n, end: m.end, seen: t, at: q && q.n === m.n ? q.at : t });
    }
    // Used: the two diamonds slam together in the middle of the bar and burst.
    if (q?.pop && t - q.pop < 0.3) {
      const u = (t - q.pop) / 0.3,
        x = 19 * (1 - cl(u / 0.4)) ** 2,
        o = cl((u - 0.3) / 0.7);
      g.save();
      if (u < 0.45) {
        put(gem(1), -x, -42.5, 0, 1.1);
        put(gem(1), x, -42.5, 0, 1.1);
      }
      g.globalAlpha *= 1 - o;
      glowAt(0, -42.5, 30, LIGHT.gold, 0.8);
      if (u > 0.3) {
        glint(0, -42.5, 7 + 7 * o, LIGHT.hot);
        for (const s of [-1, 1])
          rect(s > 0 ? 6 + 20 * o : -14 - 20 * o, -43.2, 8 * (1 - o) + 1, 1.6, '#fff3c4');
      }
      g.restore();
    }
    if (!m) return;
    const e = combos.get(a.id),
      two = m.n > 1,
      k = 1 + 0.5 * Math.max(0, 1 - (t - e.at) / 0.16);
    if (two) glowAt(0, -42.5, 24, LIGHT.gold, 0.45 + 0.15 * Math.sin(t * 9));
    rect(-16, -39.4, 32 * cl((m.end - t) / 3.2), 1.6, two ? '#ffe08a' : '#d9a441');
    put(gem(1), -19, -42.5, 0, two ? 1 : k);
    put(gem(two ? 1 : 0), 19, -42.5, 0, two ? k : 1);
  }
  // v31.1 (his pick): nothing around your own hero. The weapon of an enemy glows red when HE has a combo ready on you; only you see it.
  function threat(a, t) {
    if (
      typeof p === 'undefined' ||
      !p ||
      a === p ||
      !(p.hp > 0) ||
      !(a.hp > 0) ||
      a.z !== p.z ||
      a.veil > t ||
      (typeof C !== 'undefined' && C.allied(p, a))
    )
      return;
    const m = p.marks?.[a.id];
    if (!(m?.end > t)) return;
    const n = shared(p, s, t)?.n ?? m.n;
    if (!(n > 1)) return;
    const x = hand(a) * scaleOf(a),
      al = cl((m.end - t) / 0.35),
      b = 0.5 + 0.5 * Math.sin(t * 9);
    g.save();
    g.globalAlpha *= al;
    glowAt(x, -20, 20 + 3 * b, '#ff2a1c', 0.85);
    glint(x, -25 + Math.sin(t * 5 + a.id) * 4, 5 + 1.8 * b, '#ffd9c8');
    g.restore();
  }
  // Heroes are mirrored when they look left, so the weapon changes side with them.
  const hand = a => (Math.cos(a.angle) < 0 ? -16 : 16);
  // Both marks are on your target: the weapon in your hand catches the light.
  function ready(a, t) {
    const b = s.players?.find(q => q.id === a.focus),
      m = b && b.hp > 0 && usable(b, t);
    if (!(m?.n > 1)) return;
    const x = hand(a);
    glint(x, -24 + Math.sin(t * 5) * 5, 3.4 + 1.4 * Math.sin(t * 11), LIGHT.hot);
    glowAt(x, -22, 13, LIGHT.gold, 0.45);
  }
  // Judged: the Paladin's two marks as a halo. One mark is half a ring, two close it.
  const LIGHT = { edge: '#6a3f12', gold: '#f0bd5a', hot: '#fffdf4' };
  const haloArt = n =>
    sprite(
      'halo' + n,
      40,
      20,
      20,
      10,
      () => {
        for (const [c, w] of [
          [LIGHT.edge, 5],
          [LIGHT.gold, 3.1],
          [LIGHT.hot, 1.5],
        ]) {
          g.strokeStyle = c;
          g.lineWidth = w;
          g.beginPath();
          g.ellipse(0, 0, 14.5, 5, 0, n > 1 ? 0 : Math.PI * 0.62, n > 1 ? TAU : Math.PI * 1.62);
          g.stroke();
        }
        if (n > 1)
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI * (0.12 + 0.19 * i),
              x = Math.cos(a) * 14.5,
              y = Math.sin(a) * 5;
            shape(
              [
                [x - 1.7, y],
                [x * 1.12, y - 5.4],
                [x + 1.7, y],
              ],
              LIGHT.hot,
              LIGHT.edge,
              1.1,
            );
          }
      },
      7,
    );
  function haloOver(a, m, t) {
    const n = cl(m.n | 0, 0, 2);
    if (!n) return;
    const left = m.end - t,
      al = left < 0.7 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 13)) : 1,
      k = (n > 1 ? 1.08 + 0.05 * Math.sin(t * 7) : 1) * (a.ascended ? 1.35 : 1),
      y = (m.c ? -39.5 : -42) - (a.ascended ? lift(a) * 0.75 : 0);
    const paint = () => {
      if (n > 1) glowAt(0, y, 21, LIGHT.gold, 0.6 * al);
      put(m.c ? sharedArt(m.c) : haloArt(n), 0, y, 0, k, k, al);
      if (n > 1) glint(10 * Math.cos(t * 3), y + 3 * Math.sin(t * 3), 2.6);
    };
    if (!(fxOn() && SFX.later(paint))) paint();
  }
  // Ten kills make you everybody's prey: marks of all hunters add up, each half in the colour of who made it.
  const SIDE = [
    ['#0f2f6a', '#4db4ff', '#e6f8ff'],
    ['#5a1c08', '#ff7a2e', '#ffe6b8'],
    [LIGHT.edge, '#fff3cf', '#ffffff'],
  ];
  function shared(a, s, t) {
    if (!a.runes || !C.prey(a) || ((s.duel || s.party) && !s.dummy)) return null;
    const by = [];
    let end = 0,
      n = 0;
    // every live mark carries the same total; the newest hunters give the colours
    for (const o of s.players) {
      const m = a.marks[o.id];
      if (o === a || !(m?.end > t)) continue;
      by.push([m.end, o.c]);
      n = Math.max(n, m.n);
      end = Math.max(end, m.end);
    }
    if (!by.length) return null;
    by.sort((u, v) => v[0] - u[0]);
    n = Math.min(2, n);
    const c = by.slice(0, n).map(q => q[1]);
    while (c.length < n) c.push(c[0]);
    return { n, end, c: c.sort() };
  }
  const sharedArt = c =>
    sprite(
      'share' + c,
      44,
      26,
      22,
      14,
      () => {
        c.forEach((k, i) => {
          for (const [j, w] of [
            [0, 5.4],
            [1, 3.4],
            [2, 1.3],
          ]) {
            g.strokeStyle = SIDE[k][j];
            g.lineWidth = w;
            g.beginPath();
            g.ellipse(0, 0, 15.5, 5.6, 0, Math.PI * (i ? -0.44 : 0.56), Math.PI * (i ? 0.44 : 1.44));
            g.stroke();
          }
        });
        if (c.length > 1)
          for (const [x, y, w] of [
            [0, -5.6, 1],
            [0, 5.6, 1],
            [-15.5, 0, 0.8],
            [15.5, 0, 0.8],
          ])
            shape(
              [
                [x, y - 4.4 * w],
                [x + 3.4 * w, y],
                [x, y + 4.4 * w],
                [x - 3.4 * w, y],
              ],
              LIGHT.hot,
              '#2a1420',
              1.6,
            );
      },
      7,
    );
  // Knight: three plates of light circle him while he closes in, because they stop far shots from every side. A blocked shot makes them flare and crack.
  const plateArt = hit =>
    sprite(
      'plate' + hit,
      20,
      30,
      10,
      16,
      () => {
        const P = [
          [-6.5, -12],
          [0, -14],
          [6.5, -12],
          [7.5, -2],
          [4.6, 7],
          [0, 12],
          [-4.6, 7],
          [-7.5, -2],
        ];
        shape(
          P,
          grad(-6, -12, 6, 10, [
            [0, '#fffdf2ee'],
            [0.45, hit ? '#fff6d8f2' : '#ffe2a8b8'],
            [1, '#ff9a4aa8'],
          ]),
          '#5a240c',
          2.6,
        );
        g.strokeStyle = '#fff6dc';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(-5, -10.4);
        g.lineTo(0, -12.2);
        g.lineTo(5, -10.4);
        g.stroke();
        g.strokeStyle = '#ffffffb0';
        g.beginPath();
        g.moveTo(0, -9);
        g.lineTo(0, 7);
        g.moveTo(-4, -4);
        g.lineTo(4, -4);
        g.stroke();
        if (hit) {
          g.strokeStyle = '#5a240c';
          g.lineWidth = 1.3;
          g.beginPath();
          g.moveTo(-3, -12);
          g.lineTo(1, -5);
          g.lineTo(-2, 0);
          g.lineTo(3, 8);
          g.moveTo(1, -5);
          g.lineTo(6, -7);
          g.stroke();
        }
      },
      6,
    );
  function plates(a, s, t, front) {
    const left = a.plates.until - t,
      k = scaleOf(a);
    let hit = 0;
    for (const f of s.fx)
      if (f.plated && Math.hypot(f.x - a.x, f.y - a.y) < 1)
        hit = Math.max(hit, 1 - (t - (f.end - f.life)) / 0.3);
    const al = cl(left / 0.2) * (left < 0.6 ? 0.65 + 0.35 * Math.sin(t * 24) : 0.92);
    for (const i of [-1, 0, 1]) {
      const q = a.angle + t * 1.5 + (i * TAU) / 3,
        y = Math.sin(q);
      if (y > -0.05 !== front) continue;
      const n = hit > 0 ? 1 : 0;
      put(
        plateArt(n),
        Math.cos(q) * 24 * k,
        (-13 + y * (y < 0 ? 21 : 13)) * k,
        0,
        (0.4 + 0.32 * Math.abs(y)) * k * (1 + 0.14 * Math.max(0, hit)),
        k * 0.66 * (1 + 0.14 * Math.max(0, hit)),
        al * (front ? 0.6 : 0.8),
      );
    }
  }
  // The breath before an ultimate: his own icon rises over the hero, the clock around it closes, rays rush in.
  const wrathArt = c =>
    sprite(
      'wrath' + c + RUNEART.ready('wrath-' + c),
      44,
      44,
      22,
      22,
      () => {
        const o = RUNEART.icon('wrath-' + c, 44);
        g.beginPath();
        g.arc(0, 0, 20.6, 0, TAU);
        g.fillStyle = '#1c0a04';
        g.fill();
        g.save();
        g.beginPath();
        g.arc(0, 0, 20, 0, TAU);
        g.clip();
        g.imageSmoothingQuality = 'high';
        g.drawImage(o, -20.4, -20.4, 40.8, 40.8);
        g.restore();
      },
      7,
    );
  const RUSH = [
    TONE[0],
    TONE[1],
    { edge: LIGHT.edge, deep: '#c8842c', mid: LIGHT.gold, lit: '#fff3cf', hot: '#ffffff' },
  ];
  function windup(a, s, t, front) {
    const w = s.wraths.find(w => w.id === a.id && w.born === a.born);
    if (!w) return;
    const left = w.start - t;
    if (left < -0.25) return;
    const u = cl(1 - left / 0.9),
      out = cl(1 + left / 0.25),
      mine = typeof me !== 'undefined' && a.id === me,
      k = scaleOf(a),
      pop = 1 + 0.6 * Math.exp(-u * 14) - 0.25 * Math.exp(-u * 26);
    const r = lerp(60, 27, sm(u));
    if (!front) {
      if (left > 0) {
        g.save();
        g.globalAlpha *= 0.25 + 0.7 * u;
        put(sunRays(16, 16, 27, RUSH[a.c]), 0, -12 * k, t * 3, r / 16, r / 16);
        g.restore();
        glowAt(0, -14 * k, 34 + 40 * u, '#ffc04a', 0.5 + 0.4 * u);
      }
      return;
    }
    if (left > 0) {
      ring(0, -12 * k, r, LIGHT.edge, 5.5);
      ring(0, -12 * k, r, '#ffcf62', 3.2);
      ring(0, -12 * k, r, '#fffbe2', 1.2);
    }
    if (typeof RUNEART === 'undefined') return;
    const y = -86 - lift(a) - 10 * ez(u * 2),
      paint = () => {
        g.save();
        g.globalAlpha *= out;
        glowAt(0, y, 34, '#ffb03c', 0.8);
        const z = (mine ? 1.02 : 0.74) * pop * (1 + 0.25 * (1 - out));
        put(wrathArt(a.c), 0, y, 0, z);
        if (left > 0) {
          ring(0, y, 22.5 * z, '#1c0a04', 5);
          ring(0, y, 22.5 * z, '#fff3b0', 2.8, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - u));
        }
        if (!mine) label(C.wrathNames[a.c][0].toUpperCase(), 0, y - 26 * z, '#ffe08a', 10);
        g.restore();
      };
    if (!(fxOn() && SFX.later(paint))) paint();
  }
  // A wall charge comes back: one violet blink at your own feet, only for you.
  let wallSeen = null;
  function wallTick(a, t) {
    if (!a.runes || !C.wallCharges) return;
    const n = C.wallCharges(a, t)?.n;
    if (!(n >= 0)) return;
    const w = wallSeen;
    if (!w || w.life !== a.life || w.id !== a.id || t < w.t)
      return void (wallSeen = { id: a.id, life: a.life, n, t, at: -9 });
    if (n > w.n) w.at = t;
    w.n = n;
    w.t = t;
    const u = (t - w.at) / 0.45;
    if (u < 1) {
      const k = 1 - u;
      g.save();
      g.globalAlpha *= k;
      ring(0, 0, 13 + 9 * ez(u * 1.6), '#2a1448', 3.4);
      ring(0, 0, 13 + 9 * ez(u * 1.6), '#c9a4ff', 1.8);
      const y = -4 - 13 * ez(u);
      for (const [x, h] of [
        [-4.3, 0],
        [4.3, 0],
        [0, -5.2],
      ]) {
        rect(x - 4.4, y + h - 2.8, 8.8, 5.6, '#1c0f30');
        rect(x - 3.5, y + h - 1.9, 7, 3.8, '#9a6cf0');
        rect(x - 3.5, y + h - 1.9, 7, 1.2, '#e8d8ff');
      }
      g.restore();
    }
  }
  // Hunted: healing is halved. A cracked heart beside the health bar.
  const heartArt = () =>
    sprite(
      'hunted',
      15,
      14,
      7.5,
      7,
      () => {
        const H = k => {
          g.beginPath();
          g.moveTo(0, 5.4 * k);
          g.bezierCurveTo(-7.4 * k, 0.4 * k, -5.6 * k, -5.8 * k, -2.6 * k, -4.9 * k);
          g.quadraticCurveTo(-0.7 * k, -4.5 * k, 0, -2.4 * k);
          g.quadraticCurveTo(0.7 * k, -4.5 * k, 2.6 * k, -4.9 * k);
          g.bezierCurveTo(5.6 * k, -5.8 * k, 7.4 * k, 0.4 * k, 0, 5.4 * k);
        };
        H(1);
        g.strokeStyle = '#1c0610';
        g.lineWidth = 2.4;
        g.stroke();
        g.fillStyle = grad(-4, -5, 4, 5, [
          [0, '#ff9a90'],
          [0.45, '#e02838'],
          [1, '#7a0c20'],
        ]);
        g.fill();
        g.strokeStyle = '#1c0610';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(0.4, -3.6);
        g.lineTo(-1.3, -1);
        g.lineTo(1.3, 0.7);
        g.lineTo(-0.4, 4.4);
        g.stroke();
      },
      7,
    );
  function hunted(a, t) {
    const y = -49.5 - (a.ascended ? lift(a) : a.promotion && !a.lit ? 4 : 0),
      paint = () => {
        const k = 1 + 0.09 * Math.sin(t * 6),
          al = cl((a.hunted - t) / 0.3);
        if (!markPic('hunted', -29, y + 1, 19, 0, al, k, k)) put(heartArt(), -23, y, 0, k, undefined, al);
      };
    if (!(fxOn() && SFX.later(paint))) paint();
  }
  // Remedy without WebGL: a ray from above and small crosses of light instead of leaves.
  function remedy(f, u) {
    if (
      typeof s === 'undefined' ||
      !s?.players?.some(o => o.c === 2 && o.hp > 0 && o.z === f.z && Math.hypot(o.x - f.x, o.y - f.y) < 0.7)
    )
      return false;
    holyRay(u, 60, 13);
    return true;
  }
  const crossArt = () =>
    sprite('cross', 12, 12, 6, 6, () => {
      for (const [c, k] of [
        [LIGHT.edge, 1],
        [LIGHT.hot, 0.62],
      ]) {
        g.fillStyle = c;
        g.fillRect(-1.7 * k, -5 * k, 3.4 * k, 10 * k);
        g.fillRect(-5 * k, -1.7 * k, 10 * k, 3.4 * k);
      }
    });
  function holyRay(u, h, w) {
    const k = Math.sin(Math.PI * cl(u));
    glowAt(0, -12, 34, LIGHT.gold, 0.5 * k);
    g.save();
    g.globalAlpha *= 0.8 * k;
    poly(LIGHT.gold + '66', -w, 2, -w * 0.55, -h, w * 0.55, -h, w, 2);
    poly('#fffdf4b0', -w * 0.45, 1, -w * 0.2, -h, w * 0.2, -h, w * 0.45, 1);
    ring(0, 0, 15 + 15 * ez(u * 2), LIGHT.edge, 3.4);
    ring(0, 0, 15 + 15 * ez(u * 2), LIGHT.hot, 1.8);
    g.restore();
    for (let i = 0; i < 7; i++)
      put(
        crossArt(),
        Math.sin(i * 2.4) * 14,
        -4 - 46 * cl(u * 1.2 - i * 0.05),
        0,
        0.62 + 0.2 * (i % 3),
        undefined,
        k,
      );
  }
  function judged(f, u, r) {
    holyRay(u, 72, 14);
    const k = 1 - u;
    vxSpark(0, -20, 30 * k, LIGHT.hot);
    if (f.to == null || typeof s === 'undefined') return;
    const o = s?.players?.find(o => o.id === f.to);
    if (!o) return;
    const tx = (o.x - f.x) * S,
      ty = (o.y - f.y) * S - 15,
      l = Math.hypot(tx, ty + 22) || 1,
      b = 22 * Math.sin(f.x * 9),
      P = [];
    const h = sm(u * 1.5);
    for (let i = 0; i <= 8; i++) {
      const q = lerp(Math.max(0, h - 0.42), h, i / 8),
        z = Math.sin(Math.PI * q);
      P.push([tx * q - ((ty + 22) / l) * b * z, -22 + (ty + 22) * q + (tx / l) * b * z - 14 * z]);
    }
    if (h < 1) {
      for (const [c, w] of [
        [LIGHT.edge, 6.4],
        [LIGHT.gold, 4.2],
        [LIGHT.hot, 2],
      ])
        vxStrokePath(P, c, w);
      vxSpark(P[8][0], P[8][1], 9, '#ffffff');
    } else
      for (let i = 0; i < 5; i++)
        put(crossArt(), tx + Math.sin(i * 2.4) * 13, ty + 10 - 30 * u - i * 3, 0, 0.8, undefined, k * 2);
  }
  // What an enemy did to this body: frost climbs up from the feet, poison runs through the veins.
  const frostArt = () =>
    sprite(
      'frostcoat',
      44,
      46,
      22,
      43,
      () => {
        for (const [x, y, h, w, z] of [
          [-15, 0, 10, 3, -0.4],
          [15, 0, 10, 3, 0.4],
          [-10, 1, 14, 3.6, -0.2],
          [11, 1, 13, 3.4, 0.22],
          [-4, 2, 8, 3, -0.05],
          [4, 2, 9, 3, 0.1],
          [-13, -9, 8, 2.4, -0.6],
          [13, -10, 8, 2.4, 0.6],
          [-11, -18, 6, 2, -0.7],
          [12, -19, 6, 2, 0.7],
        ]) {
          g.save();
          g.translate(x, y);
          g.rotate(z);
          shape(
            [
              [-w, 0],
              [-w * 0.7, -h * 0.55],
              [0, -h],
              [w, -h * 0.5],
              [w * 0.8, 0],
            ],
            '#5db8f4',
            '#123a6a',
            2,
          );
          shape(
            [
              [-w, 0],
              [-w * 0.7, -h * 0.55],
              [0, -h],
              [-w * 0.1, 0],
            ],
            '#e4fbff',
          );
          shape(
            [
              [w, -h * 0.5],
              [w * 0.8, 0],
              [w * 0.25, 0],
            ],
            '#2f86d6',
          );
          g.restore();
        }
      },
      6,
    );
  const veinArt = dark =>
    sprite(
      'veins' + dark,
      34,
      44,
      17,
      42,
      () => {
        const c = dark ? ['#0e2a06', '#3f8a10', '#a8e83a'] : ['#1a3a08', '#6cb81e', '#dcff7a'];
        for (const [k, w] of [
          [c[0], 2.3],
          [c[1], 1.25],
          [c[2], 0.5],
        ]) {
          g.strokeStyle = k;
          g.lineWidth = w;
          g.beginPath();
          for (const p of [
            [-1, -14, -6, -19, -4, -25, -9, -31],
            [-6, -19, -12, -20, -14, -15],
            [1, -13, 6, -18, 4, -24, 8, -30],
            [6, -18, 12, -17, 13, -11],
            [-1, -14, 1, -8, -4, -3],
          ]) {
            g.moveTo(p[0], p[1]);
            for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
          }
          g.stroke();
        }
      },
      6,
    );
  const chills = new Map();
  function ailing(a, t) {
    if (a.chill > t && !(a.frozenUntil > t)) {
      let q = chills.get(a.id);
      if (!q || t - q.seen > 0.25 || t < q.at) {
        if (chills.size > 60) chills.clear();
        chills.set(a.id, (q = { at: t, seen: t }));
      }
      q.seen = t;
      const left = a.chill - t,
        up = ez((t - q.at) / 0.32),
        al = left < 0.5 ? 0.35 + 0.6 * Math.abs(Math.sin(t * 18)) : 0.95,
        o = frostArt(),
        h = o.h * (0.3 + 0.7 * up),
        k = a.id === (typeof me !== 'undefined' ? me : -1) ? 0.85 : 1;
      g.save();
      g.globalAlpha *= al * k;
      g.drawImage(
        o.im,
        0,
        o.im.height * (1 - h / o.h),
        o.im.width,
        (o.im.height * h) / o.h,
        -o.ax,
        3 - h,
        o.w,
        h,
      );
      g.restore();
      glint(9 * Math.sin(t * 2.1 + a.id), -14 + 9 * Math.cos(t * 1.7), 2.4, '#f2ffff');
    }
    if (a.poison) {
      const dark = (a.poison.left | 0) > 4 ? 1 : 0;
      put(veinArt(dark), 0, 0, 0, 1, 1, 0.6 + 0.22 * Math.sin(t * 6 + a.id));
      for (let i = 0; i < (dark ? 4 : 3); i++) {
        const u = (t * 0.9 + i * 0.29) % 1,
          x = -11 + i * 7.4;
        g.save();
        g.globalAlpha *= 1 - u * u;
        shape(
          [
            [x - 1.7, -13 + u * 15],
            [x, -17 + u * 15],
            [x + 1.7, -13 + u * 15],
            [x, -10.6 + u * 15],
          ],
          dark ? '#7ac01e' : '#b8f04a',
          '#1a3a08',
          1.4,
        );
        g.restore();
      }
    }
    // the hidden archer's next arrow carries light (Classic; Full adds a star)
    if ((a.ambush > t || a.fury > t) && !fxOn())
      vxSpark(
        Math.cos(a.angle) * 15,
        -15 + Math.sin(a.angle) * 8,
        6 + Math.sin(t * 9),
        a.fury > t ? '#ffb04a' : LIGHT.hot,
      );
  }
  // Two chain links seen from the front and from the side.
  const linkArt = flat =>
    sprite(
      'link' + flat,
      13,
      9,
      6.5,
      4.5,
      () => {
        if (flat) {
          g.lineCap = 'round';
          for (const [c, w, y] of [
            [IRON[0], 5, 0],
            [IRON[1], 2.9, 0],
            [IRON[3], 1, -0.6],
          ]) {
            g.beginPath();
            g.moveTo(-3.8, y);
            g.lineTo(3.8, y);
            g.strokeStyle = c;
            g.lineWidth = w;
            g.stroke();
          }
        } else
          for (const [c, w] of [
            [IRON[0], 4.4],
            [IRON[2], 2.3],
          ]) {
            g.beginPath();
            g.ellipse(0, 0, 4.6, 2.7, 0, 0, TAU);
            g.strokeStyle = c;
            g.lineWidth = w;
            g.stroke();
          }
        if (!flat) {
          g.beginPath();
          g.ellipse(0, -0.3, 4.8, 2.9, 0, 3.4, 5.4);
          g.strokeStyle = IRON[3];
          g.lineWidth = 1;
          g.stroke();
        }
      },
      7,
    );
  // The chain itself. It hangs when slack and hums straight when the prey pulls.
  function tether(o, b, p, t, y0) {
    const ax = (o.x - b.x) * S,
      ay = (o.y - y0) * S - 11,
      bx = 0,
      by = (b.y - y0) * S - 10,
      d = Math.hypot(ax - bx, ay - by),
      r = (b.bound.r || 4) * S,
      pull = cl((d / r - 0.55) / 0.45),
      left = b.bound.until - t;
    if (d < 6) return;
    const sag = (1 - pull) * 15,
      n = Math.min(34, Math.max(2, Math.round(d / 8.2))),
      hum = pull > 0.9 ? Math.sin(t * 60) * 1.1 : 0,
      at = q => [lerp(ax, bx, q) + hum * Math.sin(q * 9), lerp(ay, by, q) + Math.sin(Math.PI * q) * sag];
    g.save();
    g.globalAlpha *= cl(left / 0.25);
    const P = [];
    for (let i = 0; i <= 10; i++) P.push(at(i / 10));
    for (const [c, w] of [
      ['#7a66ff30', 9],
      ['#a99cff50', 4],
    ]) {
      g.beginPath();
      for (const q of P) g.lineTo(q[0], q[1]);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.stroke();
    }
    for (const f of [1, 0])
      for (let i = 0; i <= n; i++)
        if (i % 2 === f) {
          const q = i / n,
            [X, Y] = at(q),
            [u, v] = at(Math.min(1, q + 0.02)),
            [m, w] = at(Math.max(0, q - 0.02));
          put(linkArt(f === 1), X, Y, Math.atan2(v - w, u - m));
        }
    const k = (t * 1.6) % 1,
      [X, Y] = at(k);
    glint(X, Y, 3.2 * Math.sin(Math.PI * k), '#e4dcff');
    g.restore();
    // only the two people in it see how far it reaches
    if (b.id === p.id || o.id === p.id) {
      g.save();
      g.translate(ax, ay + 11);
      g.globalAlpha *= (0.25 + 0.55 * pull) * cl(left / 0.25);
      leash(0, 0, r, t);
      g.restore();
    }
    if (fxOn()) SFX.chain(o, b, pull);
  }
  function leash(x, y, r, t, c = '#b9aeff') {
    g.setLineDash([9, 7]);
    g.lineDashOffset = -t * 14;
    ring(x, y, r, '#171030', 4);
    ring(x, y, r, c, 1.8);
    g.setLineDash([]);
  }
  function arrow(x, y, a, c) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    poly('#10222a', 15, 0, -8, -12, -3, 0, -8, 12);
    poly(c, 11.5, 0, -5.4, -8.2, -1.2, 0, -5.4, 8.2);
    poly('#ffffff', 9, -1, -4, -6.4, -1.2, -1);
    g.restore();
  }
  // Iron round the ankles of a chained enemy: the back half first, the front half over his boots.
  const cuffArt = front =>
    sprite(
      'cuff' + front,
      40,
      24,
      20,
      12,
      () => {
        const n = 9;
        for (let i = 0; i < n; i++) {
          const a = (front ? 0 : Math.PI) + ((i + 0.5) / n) * Math.PI,
            x = Math.cos(a) * 15,
            y = Math.sin(a) * 7,
            z = Math.atan2(Math.cos(a) * 7, -Math.sin(a) * 15);
          const o = linkArt(i % 2 === 0);
          g.save();
          g.translate(x, y);
          g.rotate(z);
          g.scale(0.92, 0.92);
          g.drawImage(o.im, -o.ax, -o.ay, o.w, o.h);
          g.restore();
        }
      },
      7,
    );
  function cuffs(a, t, front) {
    put(cuffArt(front), 0, -3, 0, a.ascended ? 1.3 : 1, undefined, cl((a.bound.until - t) / 0.2));
    if (front) glint(-11, -1, 2 + Math.sin(t * 7), '#e4dcff');
  }
  // Blood Pact: drops circle the hero, more of them with every growth step.
  const drop = () =>
    sprite(
      'blood',
      9,
      13,
      4.5,
      8,
      () => {
        const p = k => {
          g.beginPath();
          g.moveTo(0, -6.4 * k);
          g.bezierCurveTo(1.6 * k, -3 * k, 3.4 * k, -0.8 * k, 3 * k, 1.4 * k);
          g.bezierCurveTo(2.4 * k, 4 * k, -2.4 * k, 4 * k, -3 * k, 1.4 * k);
          g.bezierCurveTo(-3.4 * k, -0.8 * k, -1.6 * k, -3 * k, 0, -6.4 * k);
        };
        p(1);
        g.strokeStyle = '#24040a';
        g.lineWidth = 2.2;
        g.stroke();
        g.fillStyle = grad(-3, -5, 3, 4, [
          [0, '#ff8a78'],
          [0.4, '#f0202e'],
          [1, '#7a0414'],
        ]);
        g.fill();
        g.fillStyle = '#fff0e8';
        g.beginPath();
        g.ellipse(-1.1, 0, 0.7, 1.3, 0.2, 0, TAU);
        g.fill();
      },
      7,
    );
  const bled = new Map(),
    s0 = () => (typeof s === 'undefined' ? null : s);
  const pactSeal = () =>
    sprite('pactseal', 48, 48, 24, 24, () => {
      for (const [c, w] of [
        ['#2a040c', 3.6],
        ['#e0202e', 1.7],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.arc(0, 0, 19, 0, TAU);
        g.stroke();
        g.beginPath();
        for (let i = 0; i <= 5; i++) {
          const a = (i * 2 * TAU) / 5 - Math.PI / 2;
          g.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
        }
        g.stroke();
      }
    });
  function pact(a, t, front) {
    const k = cl((a.pact.until - t) / 0.3),
      n = 3 + (a.pact.tier | 0),
      s = a.ascended ? 1.3 : 1;
    if (!front) {
      glowAt(0, -10, 30 * s, '#e01528', 0.3 * k);
      if (!markPic('bloodseal', 0, 0, 54 * s, t * 0.7, 0.92 * k, 1, 0.62))
        put(pactSeal(), 0, 0, t * 0.6, s, s, 0.65 * k);
      if (a.pact.tier >= 3) {
        g.save();
        g.globalAlpha *= 0.4 * k;
        ring(0, 0, (C.craft?.pact.r || 2.6) * S, '#2a040c', 3);
        ring(0, 0, (C.craft?.pact.r || 2.6) * S, '#ff4a50', 1.3);
        g.restore();
      }
    }
    // Blood only moves when it really heals: the drops fly back to him.
    if (!front) return;
    let q = bled.get(a.id);
    if (!q || t - q.seen > 0.5 || t < q.seen) {
      if (bled.size > 30) bled.clear();
      bled.set(a.id, (q = { hp: a.hp, seen: t, runs: [] }));
    }
    if (a.hp > q.hp + 1 && t - (q.runs.at(-1)?.[0] || 0) > 0.12) {
      const b = s0()?.players?.find(o => o.id === a.focus && o.hp > 0),
        d = b ? Math.atan2(b.y - a.y, b.x - a.x) : (t * 7) % TAU;
      q.runs.push([t, d]);
      if (q.runs.length > 6) q.runs.shift();
    }
    q.hp = a.hp;
    q.seen = t;
    for (const [at, d] of q.runs)
      for (let i = 0; i < n; i++) {
        const u = (t - at - i * 0.045) / 0.38;
        if (!(u >= 0 && u < 1)) continue;
        const r = (1 - ez(u)) * 46 * s,
          o = Math.sin(u * Math.PI) * (i - (n - 1) / 2) * 7;
        put(
          drop(),
          Math.cos(d) * r - Math.sin(d) * o,
          -15 * s + Math.sin(d) * r * 0.8 + Math.cos(d) * o,
          d - Math.PI / 2,
          (0.95 - 0.35 * u) * s,
          undefined,
          k,
        );
      }
  }
  // The relic a hero wears floats beside his shoulder, no bigger than a coin.
  const charmArt = id =>
    sprite(
      'charm' + id,
      22,
      22,
      11,
      11,
      () => {
        const o = RUNEART.item(id);
        g.imageSmoothingQuality = 'high';
        g.drawImage(o, -10, -10, 20, 20);
      },
      4,
    );
  const TINT = {
    'relic-chalice': '#ffe28a',
    'relic-feather': '#8fe0ff',
    'relic-heart': '#8dff7a',
    'relic-tooth': '#ff5a50',
    'relic-ring': '#ffb84a',
    'relic-glass': '#8fb8ff',
    'relic-coal': '#ff7a24',
    'relic-phoenix': '#ff8a24',
    'relic-sun': '#ffe07a',
  };
  function charm(a, t) {
    const id = C.relic ? C.relic(a) : a.gear?.relic;
    if (
      !id ||
      typeof RUNEART === 'undefined' ||
      !RUNEART.has(id) ||
      !RUNEART.ready(id) ||
      (crowd > 8 && a.id !== me)
    )
      return;
    const k = scaleOf(a),
      d = Math.cos(a.angle) < 0 ? 1 : -1,
      x = d * 17 * k,
      y = (-29 + Math.sin(t * 2.2 + a.id) * 1.8) * k;
    glowAt(x, y, 8.5, TINT[id] || '#ffcf62', 0.5);
    put(charmArt(id), x, y, Math.sin(t * 1.7 + a.id) * 0.12, 0.62);
  }
  // A decoy is the owner's own hero on the run. Rivals see name and health too; the owner sees through it.
  // One aqua silhouette per look, so a decoy costs one hero drawing and one picture.
  function shade(d) {
    const back = Math.sin(d.angle) < -0.72,
      ready = typeof wardrobe !== 'undefined' && !!wardrobe.regalia && painted(d);
    return sprite(
      'shade' + [d.c, regaliaTier(d), d.outfit || '', d.promotion || '', back, ready],
      80,
      72,
      40,
      62,
      () => {
        fighter({ ...d, angle: back ? -1.2 : 0.9, cd: d.cd.map(() => 0), bookCD: [], runeCD: [] }, 1.35);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = '#3fe6d8c8';
        g.fillRect(-40, -62, 80, 72);
      },
      3,
    );
  }
  const doubles = new Map();
  function decoy(q, s, p, t) {
    const o = s.players.find(a => a.id === q.owner);
    if (!o) return;
    let d = doubles.get(q.id);
    if (!d) {
      if (doubles.size > 24) doubles.clear();
      doubles.set(q.id, (d = {}));
    }
    Object.assign(d, o, {
      x: q.x,
      y: q.y,
      z: q.z,
      angle: q.angle,
      id: 90000 + (+q.id || 0),
      veil: 0,
      buff: 0,
      beam: null,
      ascended: o.ascended,
    });
    const mine = o.id === p.id || C.allied(p, o),
      in_ = cl((t - q.start) / 0.18),
      out = cl((q.end - t) / 0.15),
      al = in_ * out;
    artEllipse(3, 2, 15, 9, '#050b1266');
    if (mine) {
      ring(0, 0, 14, '#0e3a3a', 3.4);
      ring(
        0,
        0,
        14,
        '#7ff5e8',
        1.7,
        -Math.PI / 2,
        -Math.PI / 2 + TAU * cl((q.end - t) / Math.max(0.1, q.end - q.start)),
      );
    }
    const body = () => {
      const k = scaleOf(d);
      if (d.ascended) {
        under(d, t);
        g.save();
        g.scale(k, k);
        fighter(d, t);
        g.restore();
        over(d, t);
      } else fighter(d, t);
    };
    g.save();
    g.globalAlpha *= al * (mine ? 0.72 : 0.96);
    body();
    g.restore();
    // the shimmer: a second outline that never quite fits
    g.save();
    g.globalAlpha *= al * (mine ? 0.42 : 0.2);
    g.translate(Math.sin(t * 23 + q.id) * 2.6 + 2, Math.cos(t * 17) * 1.1);
    const k2 = scaleOf(d);
    if (k2 !== 1) g.scale(k2, k2);
    if (Math.cos(d.angle) < 0) g.scale(-1, 1);
    blit(shade(d));
    g.restore();
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.9 + i * 0.37) % 1;
      glint(Math.sin(i * 2.6 + t * 2) * 12, -4 - u * 34, 2.4 * Math.sin(Math.PI * u) * al, '#c8fff8');
    }
    if (fxOn()) SFX.decoy(q, al);
    if (mine) return;
    g.save();
    g.translate(0, -6 - (d.ascended ? lift(d) : d.promotion && !d.lit ? 4 : 0));
    label(
      d.name +
        (s.sun
          ? d.light >= 1
            ? '  ☀' +
              (d.ascended || d.light < C.sunRules.secret ? Math.floor(d.light) : C.sunRules.secret + '+')
            : ''
          : d.kills >= 3
            ? '  ★' + d.kills
            : ''),
      0,
      -48,
      'white',
      9,
    );
    const bar = () => {
      rect(-16, -45, 32, 5, '#070d14');
      rect(-15, -44, 30, 3, '#493843');
      rect(-15, -44, 30 * Math.max(0, o.hp / C.maxHP(o)), 3, '#df7770');
      rect(-15, -44, 30 * Math.max(0, o.hp / C.maxHP(o)), 1, '#ffd2a6');
    };
    if (!(fxOn() && SFX.later(bar))) bar();
    g.restore();
  }
  // Pictures that belong to a moment: your runes when they grow, a relic when it is picked up.
  const tileArt = (id, c) =>
    sprite(
      'tile' + id + c + RUNEART.ready(id),
      34,
      34,
      17,
      17,
      () => {
        const o = RUNEART.icon(id, 34, c);
        g.fillStyle = '#1c0f1e';
        g.beginPath();
        g.roundRect(-16.4, -16.4, 32.8, 32.8, 6);
        g.fill();
        g.save();
        g.beginPath();
        g.roundRect(-14, -14, 28, 28, 4);
        g.clip();
        g.imageSmoothingQuality = 'high';
        g.drawImage(o, -14, -14, 28, 28);
        g.restore();
        for (const [k, w] of [
          ['#8a4410', 3.4],
          ['#ffcf62', 2],
          ['#fff6cf', 0.7],
        ]) {
          g.strokeStyle = k;
          g.lineWidth = w;
          g.beginPath();
          g.roundRect(-14.6, -14.6, 29.2, 29.2, 5);
          g.stroke();
        }
      },
      6,
    );
  const pip = on =>
    sprite('pip' + on, 8, 8, 4, 4, () => {
      shape(
        [
          [0, -3],
          [3, 0],
          [0, 3],
          [-3, 0],
        ],
        on ? '#ffcf62' : '#4a4452',
        '#1c0f1e',
        1.6,
      );
      if (on)
        shape(
          [
            [0, -2.2],
            [-2.2, 0],
            [0, 0.2],
          ],
          '#fff6cf',
        );
    });
  function badge(f, s, p, t) {
    if (
      (f.effect !== 'Rune Up' && f.effect !== 'Relic' && f.effect !== 'Phoenix') ||
      typeof RUNEART === 'undefined'
    )
      return;
    const age = t - (f.end - f.life),
      L = LIFE[f.effect],
      u = age / L;
    if (!(u >= 0 && u < 1)) return;
    f.who ??=
      s.players.find(a => a.hp > 0 && a.z === f.z && Math.hypot(a.x - f.x, a.y - f.y) < 0.9)?.id ?? -1;
    const a = s.players.find(a => a.id === f.who),
      dx = a ? (a.x - f.x) * S : 0,
      dy = a ? (a.y - f.y) * S : 0,
      al = cl(age / 0.12) * cl((1 - u) * 4),
      pop = 1 + 0.5 * Math.exp(-age * 9) - 0.22 * Math.exp(-age * 20),
      y = -92 - (a?.ascended ? lift(a) + 10 : 0) - 8 * ez(u * 2);
    if (f.effect === 'Phoenix') {
      // wings of fire open around the hero, beat once and burn out
      const open = ez(u * 4),
        beat = Math.sin(u * 9) * 0.16;
      g.save();
      g.translate(dx, dy - 14 - 6 * open);
      glowAt(0, -8, 64 * open, '#ff7a24', 0.6 * al);
      for (const [k, r] of [
        [1.75, -0.05],
        [1.2, 0.62],
      ])
        for (const d of [-1, 1]) {
          g.save();
          g.scale(d, 1);
          put(
            flameWing(1, 7, (((Math.floor(t * 13) + (d > 0 ? 2 : 0)) % 8) + 8) % 8),
            7,
            2,
            r + beat - 0.5 * (1 - open),
            k * open,
            k * open,
            al,
          );
          g.restore();
        }
      g.restore();
      if (a) {
        g.save();
        g.translate(dx, dy);
        g.globalAlpha *= al;
        const k = scaleOf(a);
        g.scale(k, k);
        fighter(a, t);
        g.restore();
      }
      return;
    }
    const paint = () => {
      g.save();
      g.globalAlpha *= al;
      g.translate(dx, dy);
      if (f.effect === 'Relic') {
        const id = f.relic;
        if (RUNEART.has(id) && RUNEART.ready(id)) {
          put(
            sunRays(12, 12, 23, { edge: '#241226', deep: TINT[id], mid: TINT[id], lit: '#fffbe2' }),
            0,
            y - 6,
            t * 0.8,
            pop,
            pop,
            0.75,
          );
          const o = charmArt(id);
          put(o, 0, y - 6, Math.sin(t * 3) * 0.08, 1.9 * pop);
        }
      } else {
        const l = a?.runes || [],
          n = cl(f.tier | 0, 0, 3),
          awake = i => !C.runeAwake || C.runeAwake(a, l[i]),
          fresh = f.woke ? l.indexOf(f.woke) : -1;
        // the third rune wakes with the first step: it gets the light, the other two step back
        l.forEach((id, i) => {
          const x = (i - (l.length - 1) / 2) * (l.length > 2 ? 37 : 38),
            lit = i === fresh;
          if (!awake(i)) g.globalAlpha = al * 0.4;
          else g.globalAlpha = al * (fresh < 0 || lit ? 1 : 0.72);
          if (lit) {
            glowAt(x, y, 32, '#ffc04a', 0.9);
            put(sunRays(12, 15, 27, GOLD), x, y, t * 0.9, pop);
          }
          put(tileArt(id, a.c), x, y, 0, pop * (lit ? 1.14 : fresh < 0 ? 1 : 0.86));
          if (lit) label('AWAKE', x, y - 24, '#ffe9a0', 8.5);
          for (let j = 0; j < 3; j++)
            put(pip(j < n), x + (j - 1) * 8, y + 19.5, 0, j === n - 1 ? pop * 1.15 : 1);
        });
      }
      g.restore();
    };
    if (f.effect === 'Rune Up' && (f.who !== p.id || s.wraths?.some(w => w.id === p.id && t < w.start)))
      return;
    if (!(fxOn() && SFX.later(paint))) paint();
  }

  const PROMO = {
    Archmage: ['#3aa6ff', '#e2f6ff'],
    Stormcaller: ['#7a4cf0', '#fff2a0'],
    Crusader: ['#ffb84a', '#fffbe6'],
    Warlord: ['#e0301a', '#ffb070'],
    'Royal Light': ['#ffb030', '#fff8d8'],
    Pathfinder: ['#2fbf7c', '#eaffd8'],
    Promotion: ['#ff9f2a', '#fff0b0'],
    Chains: ['#7a66ff', '#e4dcff'],
    Decoy: ['#28c8b8', '#d8fff8'],
    'Decoy Burst': ['#28c8b8', '#d8fff8'],
    'Blood Pact': ['#e01528', '#ffb0a0'],
    Radiance: ['#ffb84a', '#fffbe6'],
    Lifelink: ['#3fae5a', '#e2ffd0'],
    Mend: ['#3fae5a', '#e2ffd0'],
    Shrine: ['#ffb84a', '#fffbe6'],
    'Shrine Taken': ['#ffb84a', '#fffbe6'],
    'Kill Burst': ['#ffa020', '#fff8d8'],
    'Rune Up': ['#ff9f2a', '#fff0b0'],
    Phoenix: ['#f0480e', '#ffe08a'],
    Relic: ['#ffb030', '#fff6c8'],
    Sprint: ['#28c8b8', '#e0fff4'],
  };
  // Promotion effects without WebGL. Same colours, a few solid shapes.
  const PNAME = {
    archmage: 'Archmage',
    stormcaller: 'Stormcaller',
    crusader: 'Crusader',
    warlord: 'Warlord',
    royal: 'Royal Light',
    pathfinder: 'Pathfinder',
  };
  function promo(f, u, r, k, e) {
    let [col, lit] = PROMO[e === 'Promotion' && PROMO[PNAME[f.promotion]] ? PNAME[f.promotion] : e];
    if (e === 'Archmage' && String(f.color).toLowerCase() === '#ff8a3c') {
      col = '#ff7a1c';
      lit = '#ffe39a';
    }
    if (e === 'Stormcaller') {
      g.rotate(f.angle || 0);
      const n = Math.max(4, Math.round(r / 16)),
        z = Math.floor(u * 8);
      for (const [c, w] of [
        ['#241048', 6],
        [col, 3.6],
        [lit, 1.5],
      ]) {
        g.beginPath();
        g.moveTo(0, -12);
        for (let i = 1; i < n; i++) g.lineTo((r * i) / n, -12 + (hash(i * 7 + z) - 0.5) * 20);
        g.lineTo(r, -12);
        g.strokeStyle = c;
        g.lineWidth = w * (1 - u * 0.5);
        g.stroke();
      }
      vxSpark(r, -12, 12 * (1 - u), lit);
      return;
    }
    vxGlow(0, 2, r * 1.1 + 10, col, 0.3 * (1 - u));
    ring(0, 0, Math.max(1, r * k), '#3a141c', 5 * (1 - u) + 1);
    ring(0, 0, Math.max(1, r * k), lit, 2.8 * (1 - u) + 0.6);
    if (e === 'Kill Burst' || e === 'Decoy Burst')
      rays2(10, r * k * 0.45, r * (0.55 + 0.6 * k), lit, 0.05 * (1 - u) + 0.02, 0.2);
    if (e === 'Rune Up' || e === 'Relic') {
      const q = g.globalAlpha;
      g.globalAlpha = q * 0.36;
      pillar(96 * ez(u * 4), 14 * (1 - u * 0.4), (e === 'Relic' && TINT[f.relic]) || col);
      g.globalAlpha = q;
      rays2(8, r * 0.2, r * k * 0.9, lit, 0.05, u);
    }
    if (e === 'Phoenix') {
      rays2(12, r * 0.2, r * k, col, 0.08, u);
    }
    if (e === 'Blood Pact')
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + u * 2,
          d = r * (1.1 - 0.8 * k);
        put(drop(), Math.cos(a) * d, Math.sin(a) * d * 0.8 - 10, a + Math.PI / 2, 1.1);
      }
    if (e === 'Chains')
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + u;
        put(
          linkArt(i % 2 === 0),
          Math.cos(a) * r * (1.2 - 0.6 * k),
          Math.sin(a) * r * (1.2 - 0.6 * k) - 4,
          a + Math.PI / 2,
          1.2,
        );
      }
    if (e === 'Archmage')
      (rays2(8, r * 0.2, r * (0.4 + 0.6 * k), col, 0.12, u),
        rays2(8, r * 0.15, r * (0.3 + 0.45 * k), lit, 0.09, u + 0.4));
    if (e === 'Crusader' || e === 'Promotion') {
      const q = g.globalAlpha;
      g.globalAlpha = q * 0.42;
      pillar(110 * ez(u * 4), 17 * (1 - u * 0.4), col);
      g.globalAlpha = q;
      rays2(8, r * 0.15, r * k * 0.85, lit, 0.05, 0.2);
    }
    if (e === 'Royal Light')
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + 0.3,
          d = r * k * 0.9;
        vxSpark(Math.cos(a) * d, Math.sin(a) * d - 6, 6 * (1 - u) + 1, lit);
      }
    if (e === 'Warlord')
      for (let i = 0; i < (f.n || 1); i++)
        vxStamp(
          vxFlameStamp(),
          (i - ((f.n || 1) - 1) / 2) * 9,
          -50 - 14 * u,
          7 * (1 - u * 0.5),
          0,
          1 - u,
          1.4,
        );
    if (e === 'Pathfinder')
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + u * 1.5,
          d = r * (0.4 + 0.7 * k);
        put(plumeArt(), Math.cos(a) * d, Math.sin(a) * d - 8, a, 0.8);
      }
  }
  // Classic: what a rune gains on 5 kills, 15 kills and as an Ascended, painted on top of the spell.
  const KIN = {
    '#ff9966': '#ff8a2c',
    '#ff975d': '#ff8a2c',
    '#8be2ff': '#5ab4ff',
    '#94e6ff': '#5ab4ff',
    '#83deff': '#7a9cff',
    '#b4ff59': '#7acb2c',
  };
  function grow(f, t) {
    const n = f.tier | 0;
    if (n < 1 || f.type === 'hit' || f.type === 'progress' || PROMO[f.effect]) return;
    const age = t - (f.end - f.life),
      L = 0.42 + 0.1 * n,
      u = age / L;
    if (!(u >= 0 && u < 1)) return;
    const c = KIN[String(f.color).toLowerCase()] || f.color || '#ffcf62',
      r = (f.r || 1) * S,
      k = ez(u * 1.8);
    g.save();
    g.globalAlpha *= 1 - sm((u - 0.4) / 0.6);
    if (f.type === 'beam') {
      g.rotate(f.angle || 0);
      if (f.effect !== 'Lightning')
        for (const d of n > 1 ? [-1, 1] : [0]) {
          line(0, -12 + d * 7 * (1 - u), r, -12 + d * 7 * (1 - u), '#1c0f1e', 3.4 * (1 - u) + 1);
          line(0, -12 + d * 7 * (1 - u), r, -12 + d * 7 * (1 - u), n > 2 ? '#ffcf62' : c, 2 * (1 - u) + 0.5);
        }
      g.translate(r, -12);
      rays2(4 + n * 2, 3, (9 + 5 * n) * k, n > 2 ? '#ffe9a0' : '#ffffff', 0.16, u);
    } else if (r < 250) {
      ring(0, 0, Math.max(1, r * k), '#1c0f1e', 4.6 * (1 - u) + 1);
      ring(0, 0, Math.max(1, r * k), c, 2.8 * (1 - u) + 0.5);
      for (let i = 0; i < 5 + n * 3; i++) {
        const a = i * 2.4,
          d = r * (0.3 + 0.75 * k) * (0.75 + 0.25 * hash(i));
        glint(Math.cos(a) * d, Math.sin(a) * d - 4, (3 + n) * (1 - u) + 0.6, n > 2 ? '#ffe9a0' : '#ffffff');
      }
      if (n > 1) rays2(8, r * 0.35, r * k * 0.98, c, 0.045, 0.2);
      if (n > 2) {
        ring(0, 0, Math.max(1, r * k * 0.86), '#ffcf62', 2.4 * (1 - u) + 0.4);
        rays2(8, r * 0.3, r * k * 0.86, '#ffe9a0', 0.03, 0.6);
      }
    }
    g.restore();
  }
  const plumeArt = () => sprite('promoplume', 18, 10, 2, 5, () => plume(13, 3, TONE[2]));
  function pillar(h, w, c) {
    poly(c + '55', -w, 0, -w * 0.6, -h, w * 0.6, -h, w, 0);
    poly('#fffbe2aa', -w * 0.4, 0, -w * 0.2, -h, w * 0.2, -h, w * 0.4, 0);
  }
  function render(f, t) {
    const L = LIFE[f.effect];
    if (!L) return false;
    const age = t - (f.end - f.life);
    if (!(age >= 0 && age < L)) return true;
    const u = age / L,
      r = (f.r || 1) * S,
      k = ez(u * 1.6),
      fade = 1 - sm((u - 0.45) / 0.55),
      e = f.effect;
    g.save();
    g.globalAlpha *= fade;
    if (e === 'Worldbreaker' || e === 'Dawnpiercer' || e === 'Judgement Leap') {
      g.rotate(f.angle || 0);
      const x = r * ez(u * 2);
      if (e === 'Worldbreaker') {
        for (let i = 0; i < 8; i++) {
          const q = i / 7,
            d = q * r;
          if (d > x) break;
          const h = (16 + 10 * hash(i)) * Math.sin(Math.PI * cl((u * 2.4 - q) * 0.9 + 0.05)),
            y = (i % 2) * 12;
          poly('#4a1418', d - 5, 6 - y, d + 4, -h, d + 9, 6 - y);
          poly('#ffb13a', d - 2, 4 - y, d + 4, -h + 5, d + 6, 4 - y);
        }
        line(0, 0, x, 0, '#3a0d14', 7);
        line(0, 0, x, 0, '#ffcf62', 3);
      } else {
        line(0, -12, x, -12, '#8a3a10', 7 * fade + 1);
        line(0, -12, x, -12, '#ffcf62', 4 * fade + 0.6);
        line(0, -12, x, -12, '#fffbe2', 1.6);
        vxSpark(x, -12, 14 * fade, '#fff6c8');
      }
      g.restore();
      return true;
    }
    if (e === 'Judged') return (judged(f, u, r), g.restore(), true);
    if (e === 'Chains' && f.type === 'beam') {
      g.rotate(f.angle || 0);
      const x = r * ez(u * 3);
      for (let i = 0; i <= x / 9; i++) put(linkArt(i % 2 === 0), i * 9, -11, 0, 1);
      g.translate(x, 0);
      g.rotate(-(f.angle || 0));
      promo(f, u, 34, k, e);
      g.restore();
      return true;
    }
    if (PROMO[e]) return (promo(f, u, r, k, e), g.restore(), true);
    const col =
        {
          'Second Dawn': '#3aa6ff',
          Cataclysm: '#8a3cff',
          Thornheart: '#48dc98',
          'Thousand Dawns': '#48dc98',
        }[e] || '#ff8a2c',
      lit = { Cataclysm: '#f0c0ff', Thornheart: '#d3ffc9' }[e] || '#ffe39a';
    vxGlow(0, -6, r * 1.25, col, 0.75 * (1 - u));
    if (e === 'Cataclysm' || e === 'Sunfall' || e === 'Second Dawn') {
      rays2(12, r * 0.25, r * (0.45 + 0.6 * k), col, 0.13, 0.3);
      rays2(12, r * 0.2, r * (0.3 + 0.5 * k), lit, 0.1, 0.55);
      dot(0, 0, r * 0.42 * (1 - u), '#fffbe2');
    }
    if (e === 'Judgement' || e === 'First Sun' || e === 'Ascension' || e === 'Godfall') {
      rays2(8, r * 0.1, r * k, '#4a1418', 0.07, 0.2);
      rays2(8, r * 0.05, r * k * 0.95, '#ffcf62', 0.045, 0.2);
    }
    if (e === 'Judgement' && !f.n) {
      g.save();
      g.translate(0, -70 * (1 - ez(u * 7)));
      poly('#4a1418', -9, -78, 9, -78, 5, -6, 0, 3, -5, -6);
      poly('#ffe39a', -6, -76, 6, -76, 3, -7, 0, -1, -3, -7);
      poly('#fffbe2', -2, -76, 2, -76, 0, -6);
      poly('#4a1418', -20, -84, 20, -84, 20, -74, -20, -74);
      poly('#ffcf62', -18, -82, 18, -82, 18, -76, -18, -76);
      line(0, -84, 0, -98, '#4a1418', 7);
      line(0, -84, 0, -98, '#ff9f2a', 4);
      dot(0, -101, 5, '#4a1418');
      dot(0, -101, 3.4, '#ffe07a');
      g.restore();
    }
    if (e === 'First Sun' || e === 'Second Dawn')
      put(smallSun(), 0, -8 - 14 * k, t * 2, 1 + (r / 22) * k, 1 + (r / 22) * k, 1);
    if (e === 'Thornheart')
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9,
          X = Math.cos(a) * r * 0.7,
          Y = Math.sin(a) * r * 0.7,
          h = 20 * Math.sin(Math.PI * cl(u * 1.3));
        poly('#0b2c21', X - 4, Y + 2, X + 2, Y - h - 3, X + 5, Y + 2);
        poly('#6ff0ae', X - 2, Y, X + 2, Y - h, X + 3, Y);
      }
    if (e === 'Thousand Dawns')
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14 + u,
          d = r * k;
        vxSpark(Math.cos(a) * d, Math.sin(a) * d - 8, 6, lit);
      }
    if (e === 'Ascension' || e === 'Godfall') {
      pillar(150 * ez(u * 3), 20 * (1 - u * 0.4), e === 'Ascension' ? '#ffb23c' : '#ff5a2a');
      put(sunRays(16, 16, 34, GOLD), 0, -30, u * 2, 1 + u, 1 + u, fade);
    }
    ring(0, 0, Math.max(1, r * k), '#3a141c', 6 * (1 - u) + 1);
    ring(0, 0, Math.max(1, r * k), lit, 3.4 * (1 - u) + 0.6);
    ring(0, 0, Math.max(1, r * k * 0.7), col, 2 * (1 - u) + 0.4);
    g.restore();
    return true;
  }
  return {
    forget() {
      sprites.clear();
      doubles.clear();
    },
    hush,
    windup,
    wallTick,
    halo: haloOver,
    shared,
    combo,
    threat,
    ready,
    plates,
    hunted,
    remedy,
    ailing,
    grow,
    engaged,
    tether,
    leash,
    arrow,
    cuffs,
    pact,
    charm,
    decoy,
    badge,
    under,
    over,
    lift,
    scale: scaleOf,
    sky,
    icon,
    emblem,
    lootGear,
    field,
    render,
    duration,
    TONE,
    GOLD,
    cost: () => sprites.size,
  };
})();
