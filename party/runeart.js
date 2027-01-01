'use strict';
// SUNFALL RUNEART: one icon for every rune and relic.
// Spells that already have a painted sigil show the owner's own picture. Only what was
// missing is painted here, on the same dark tiles with the same light, sparks and streaks.
// Every picture is painted once at double size and kept.
window.RUNEART = (() => {
  const TAU = Math.PI * 2,
    B = 288,
    cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    lerp = (a, b, k) => a + (b - a) * k;
  let x,
    q = 7;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647,
    rr = (a, b) => a + (b - a) * rnd();
  // His sheets: number = cell in sigils.webp (6x6), +100 = cell in sigils-extra.webp (3x2).
  const HIS = {
    fireball: 0,
    disintegrate: 1,
    mending: 2,
    wall: 3,
    frostbolt: 4,
    cleanse: 5,
    embers: 6,
    rupture: 7,
    lightning: 8,
    frostnova: 9,
    meteor: 10,
    aegis: 11,
    blink: 12,
    shieldbash: 13,
    hook: 14,
    sunder: 15,
    warcry: 16,
    intercept: 17,
    pierce: 18,
    ricochet: 20,
    veil: 21,
    snare: 22,
    target: 23,
    spark: 24,
    sunbeam: 25,
    mend: 26,
    haste: 27,
    cleave: 28,
    whirl: 29,
    guard: 30,
    charge: 31,
    bolt: 32,
    volley: 33,
    remedy: 34,
    stride: 35,
    sprint: 100,
    spear: 101,
    mana: 102,
    vault: 103,
    powershot: 104,
    venom: 105,
    // The second sheet, sigils-new.webp (4x2): +200.
    chains: 200,
    decoy: 201,
    radiance: 202,
    lifelink: 203,
    bloodpact: 204,
    'wrath-0': 205,
    'wrath-1': 206,
    'wrath-2': 207,
  };
  // Relics: his nine paintings in charms.webp (3x3), on the same dark tiles.
  const CHARMS = [
    'relic-feather',
    'relic-heart',
    'relic-tooth',
    'relic-ring',
    'relic-glass',
    'relic-coal',
    'relic-chalice',
    'relic-phoenix',
    'relic-sun',
  ];

  // ---------------------------------------------------------------- brushes
  const lg = (a, b, c, d, s) => {
    const o = x.createLinearGradient(a, b, c, d);
    s.forEach((v, i) =>
      Array.isArray(v) ? o.addColorStop(v[0], v[1]) : o.addColorStop(i / (s.length - 1), v),
    );
    return o;
  };
  const rg = (a, b, r, s, u = a, v = b) => {
    const o = x.createRadialGradient(u, v, 0, a, b, r);
    s.forEach((w, i) =>
      Array.isArray(w) ? o.addColorStop(w[0], w[1]) : o.addColorStop(i / (s.length - 1), w),
    );
    return o;
  };
  const P = p => {
    x.beginPath();
    if (typeof p === 'function') p();
    else {
      for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
      x.closePath();
    }
  };
  const fill = (p, c) => {
      P(p);
      x.fillStyle = c;
      x.fill();
    },
    stroke = (p, c, w) => {
      P(p);
      x.strokeStyle = c;
      x.lineWidth = w;
      x.stroke();
    };
  const lit = f => {
    x.save();
    x.globalCompositeOperation = 'lighter';
    f();
    x.restore();
  };
  const inside = (p, f) => {
    x.save();
    P(p);
    x.clip();
    f();
    x.restore();
  };
  const glow = (a, b, r, c, al = 1) => {
    x.save();
    x.globalAlpha *= al;
    x.fillStyle = rg(a, b, r, [c, c + '88', c + '28', c + '00']);
    x.fillRect(a - r, b - r, r * 2, r * 2);
    x.restore();
  };
  const bez = (p, n = 26) => {
    const o = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        m = 1 - t;
      o.push([
        m * m * m * p[0] + 3 * m * m * t * p[2] + 3 * m * t * t * p[4] + t * t * t * p[6],
        m * m * m * p[1] + 3 * m * m * t * p[3] + 3 * m * t * t * p[5] + t * t * t * p[7],
      ]);
    }
    return o;
  };
  // a brush stroke that swells and tapers along a line of points
  function taper(L, w, c, peak = 0.6) {
    const l = [],
      r = [];
    L.forEach(([a, b], i) => {
      const [m, n] = L[Math.max(0, i - 1)],
        [u, v] = L[Math.min(L.length - 1, i + 1)],
        d = Math.hypot(u - m, v - n) || 1,
        t = i / (L.length - 1),
        k = (w / 2) * Math.pow(t < peak ? t / peak : (1 - t) / (1 - peak), 0.7);
      l.push(a - ((v - n) / d) * k, b + ((u - m) / d) * k);
      r.push([a + ((v - n) / d) * k, b - ((u - m) / d) * k]);
    });
    fill([...l, ...r.reverse().flat()], c);
  }
  // streak of light: soft halo, colour, hot core
  const streak = (p, w, c, hot = '#ffffff', al = 1) => {
    const L = bez(p);
    w *= 1.55;
    lit(() => {
      x.globalAlpha = al;
      x.save();
      x.shadowColor = c;
      x.shadowBlur = w * 2.4;
      taper(L, w, c + '70');
      taper(L, w * 0.55, c + 'c0');
      x.restore();
      taper(L, w * 0.2, hot);
    });
  };
  const star = (a, b, r, c, hot = '#ffffff') =>
    lit(() => {
      glow(a, b, r * 1.1, c, 0.75);
      for (const [k, s, o] of [
        [1, 0.1, c],
        [0.72, 0.07, hot],
      ])
        for (const z of [0, Math.PI / 2])
          fill(
            [
              a + Math.cos(z) * r * k,
              b + Math.sin(z) * r * k,
              a - Math.sin(z) * r * s,
              b + Math.cos(z) * r * s,
              a - Math.cos(z) * r * k,
              b - Math.sin(z) * r * k,
              a + Math.sin(z) * r * s,
              b - Math.cos(z) * r * s,
            ],
            o,
          );
      glow(a, b, r * 0.3, hot);
    });
  const dust = (n, c, hot, r0 = 30, r1 = 150) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        d = rr(r0, r1),
        X = Math.cos(a) * d,
        Y = Math.sin(a) * d,
        s = rr(1.2, 3.6);
      lit(() => {
        glow(X, Y, s * 3.4, c, 0.8);
        x.fillStyle = hot;
        x.beginPath();
        x.arc(X, Y, s * 0.6, 0, TAU);
        x.fill();
      });
    }
  };
  // his backgrounds: almost black, one coloured light in the middle, smoke towards the rim
  function tile(c, deep, al = 0.85) {
    x.fillStyle = '#050407';
    x.fillRect(-144, -144, 288, 288);
    glow(0, 4, 190, deep, al);
    lit(() => {
      glow(0, 0, 120, c, 0.3);
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU,
          d = rr(50, 135);
        glow(Math.cos(a) * d, Math.sin(a) * d, rr(22, 52), deep, rr(0.1, 0.32));
      }
    });
  }
  const vignette = () => {
    x.fillStyle = rg(0, 0, 204, [
      [0, '#0000'],
      [0.62, '#0000'],
      [1, '#000000d8'],
    ]);
    x.fillRect(-144, -144, 288, 288);
  };
  // short dabs of paint that follow a direction, clipped to a shape
  const dabs = (p, n, cs, o) =>
    inside(p, () => {
      for (let i = 0; i < n; i++) {
        const a = rr(o.x0, o.x1),
          b = rr(o.y0, o.y1),
          z = (typeof o.a === 'function' ? o.a(a, b) : o.a || 0) + rr(-0.18, 0.18),
          l = rr(0.4, 1) * (o.l || 20),
          w = rr(0.5, 1) * (o.w || 4);
        x.save();
        x.globalAlpha = rr(0.12, 0.42) * (o.al || 1);
        x.translate(a, b);
        x.rotate(z);
        x.fillStyle = cs[(rnd() * cs.length) | 0];
        x.beginPath();
        x.ellipse(0, 0, l, w, 0, 0, TAU);
        x.fill();
        x.restore();
      }
    });
  // a solid part: ink edge, gradient body, brush texture, soft shade below right, light on the upper left edge
  function solid(p, body, o = {}) {
    stroke(p, o.ink || '#0b060a', o.w ?? 11);
    fill(p, body);
    if (o.dab) dabs(p, o.dab.n, o.dab.c, o.dab);
    inside(p, () => {
      x.save();
      x.shadowColor = o.dark || '#000000';
      x.shadowBlur = o.sb ?? 22;
      x.shadowOffsetX = -(o.sx ?? 9);
      x.shadowOffsetY = -(o.sy ?? 11);
      stroke(p, o.dark || '#000000', o.sw ?? 9);
      x.restore();
      x.translate(o.rx ?? 2.5, o.ry ?? 3);
      stroke(p, o.rim || '#ffffff', o.rw ?? 4.5);
    });
  }
  const GOLD = ['#fff3b4', '#ffc93e', '#d9811c', '#7a3410'],
    gold = (a, b, c, d) => lg(a, b, c, d, GOLD);
  // cut stone: a ring of facets around a table, each with its own light
  function gem(cx, cy, R, sy, c, n = 8) {
    const pt = (i, k) => {
      const a = -Math.PI / 2 + (i * TAU) / n + TAU / n / 2;
      return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k * sy];
    };
    const out = [],
      inn = [];
    for (let i = 0; i < n; i++) {
      out.push(...pt(i, 1));
      inn.push(...pt(i, 0.57));
    }
    stroke(out, '#120508', R > 24 ? 10 : 7);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i + 1) * TAU) / n,
        l = 0.5 + 0.5 * Math.cos(a + 2.2);
      fill(
        [...pt(i, 1), ...pt(i + 1, 1), ...pt(i + 1, 0.56), ...pt(i, 0.56)],
        l > 0.78 ? c[0] : l > 0.45 ? c[1] : l > 0.15 ? c[2] : c[3],
      );
    }
    fill(inn, lg(cx - R * 0.5, cy - R * 0.5, cx + R * 0.5, cy + R * 0.5, [c[0], c[1], c[2]]));
    lit(() => glow(cx + R * 0.12, cy + R * 0.2 * sy, R * 0.6, c[1], 0.6));
    fill(
      [
        cx - R * 0.42,
        cy - R * 0.28 * sy,
        cx - R * 0.05,
        cy - R * 0.44 * sy,
        cx - R * 0.16,
        cy - R * 0.12 * sy,
      ],
      '#ffffffcc',
    );
    stroke(inn, c[0] + '99', 1.6);
  }
  // fire painted as layered tongues
  function flame(a, b, h, w, bend, c) {
    const T = (k, s) => () => {
      x.moveTo(a - w * s, b);
      x.bezierCurveTo(
        a - w * 1.1 * s,
        b - h * 0.38 * k,
        a + bend * 0.3 - w * 0.2 * s,
        b - h * 0.55 * k,
        a + bend * k,
        b - h * k,
      );
      x.bezierCurveTo(
        a + bend * 0.5 + w * 0.75 * s,
        b - h * 0.62 * k,
        a + w * 1.15 * s,
        b - h * 0.34 * k,
        a + w * s,
        b,
      );
      x.quadraticCurveTo(a, b + w * 0.6 * s, a - w * s, b);
    };
    lit(() => glow(a + bend * 0.4, b - h * 0.4, h * 0.7, c[0], 0.55));
    fill(T(1, 1), lg(0, b, 0, b - h, [c[1], c[0], c[0] + 'c0']));
    fill(T(0.74, 0.68), lg(0, b, 0, b - h * 0.8, [c[2], c[1]]));
    fill(T(0.45, 0.38), lg(0, b, 0, b - h * 0.5, [c[3], c[2]]));
  }
  const FIRE = ['#d8300c', '#ff7a14', '#ffc233', '#fff6c4'];

  // A feather, grown barb by barb along its spine. s = bezier from quill to tip.
  function feather(s, w, cols, o = {}) {
    const L = bez(s, 60),
      N = L.length - 1,
      dir = i => {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(N, i + 1)];
        return Math.atan2(b[1] - a[1], b[0] - a[0]);
      },
      from = o.from ?? 0.16,
      F = Math.ceil(from * N);
    const wide = (t, side) =>
      w *
      Math.pow(Math.sin(Math.PI * cl(0.1 + 0.9 * Math.pow(cl((t - from) / (1 - from)), 0.86))), 0.72) *
      (side < 0 ? 1 : 0.78);
    const tip = (k, t, side, j = 0, m = 1) => {
      const a = dir(k) + side * (0.95 - 0.35 * t) + j,
        r = wide(t, side) * m;
      return [L[k][0] + Math.cos(a) * r, L[k][1] + Math.sin(a) * r, a, r];
    };
    const edge = side => {
      const e = [];
      for (let i = F; i <= N; i++) e.push(tip(i, i / N, side).slice(0, 2));
      return e;
    };
    const hull = [L[F - 1], ...edge(-1), ...edge(1).reverse()].flat();
    stroke(hull, o.ink || '#0a0d18', 12);
    fill(hull, cols[3]);
    for (const side of [1, -1])
      for (let i = F * 3; i <= N * 3; i++) {
        const t = i / 3 / N,
          k = Math.min(N, (i / 3) | 0),
          [X, Y, a, m] = tip(k, t, side, rr(-0.05, 0.05), rnd() < 0.06 ? 0.8 : rr(0.97, 1.06)),
          A = L[k],
          u = rnd(),
          c =
            side < 0
              ? u < 0.55
                ? cols[0]
                : u < 0.85
                  ? cols[1]
                  : cols[2]
              : u < 0.3
                ? cols[1]
                : u < 0.75
                  ? cols[2]
                  : cols[3];
        x.globalAlpha = 0.8;
        x.strokeStyle = c;
        x.lineWidth = rr(1.6, 3.4);
        x.beginPath();
        x.moveTo(...A);
        x.quadraticCurveTo(
          A[0] + Math.cos(a - side * 0.28) * m * 0.55,
          A[1] + Math.sin(a - side * 0.28) * m * 0.55,
          X,
          Y,
        );
        x.stroke();
      }
    x.globalAlpha = 1;
    o.mid?.(L, dir);
    taper(L, 10, '#0a0d18', 0.12);
    taper(L, 6.5, cols[4] || '#fff', 0.12);
  }
  const oval = (a, b, u, v, z = 0, cut = false) => x.ellipse(a, b, u, v, z, 0, TAU, cut);

  // ---------------------------------------------------------------- the pictures: c = tile light, back, item (also used alone), front
  const ART = {
    chains: {
      c: ['#8d7bff', '#2a1c78'],
      back() {
        for (const p of [
          [-140, 60, -60, -40, 40, -60, 142, -116],
          [-130, 120, -30, 60, 60, 50, 140, 10],
          [-140, -60, -60, -110, 20, -120, 90, -140],
        ])
          streak(p, 12, '#6a58f0', '#d8d2ff', 0.7);
      },
      item() {
        const STEEL = ['#f6f8ff', '#a9b2d8', '#565f8c', '#1f2242'];
        const link = (a, b, z, flat) => {
          x.save();
          x.translate(a, b);
          x.rotate(z);
          if (flat)
            solid(() => x.roundRect(-29, -7.5, 58, 15, 7.5), lg(0, -8, 0, 8, STEEL), {
              w: 9,
              sb: 5,
              sx: 1,
              sy: 4,
              sw: 3,
              rw: 2.6,
            });
          else {
            stroke(() => x.roundRect(-32, -19, 64, 38, 19), '#07060f', 9);
            x.beginPath();
            x.roundRect(-32, -19, 64, 38, 19);
            x.roundRect(-18, -6.5, 36, 13, 6.5);
            x.fillStyle = lg(-20, -19, 16, 19, STEEL);
            x.fill('evenodd');
            stroke(() => x.roundRect(-18, -6.5, 36, 13, 6.5), '#07060f', 4);
            stroke(
              () => {
                x.moveTo(16, -14.5);
                x.lineTo(-14, -14.5);
                x.arc(-13, 0, 14.5, -Math.PI / 2, Math.PI, true);
              },
              '#ffffffc0',
              2.6,
            );
          }
          x.restore();
        };
        const run = p => {
          const L = bez(p, 100),
            pts = [L[0]];
          let d = 0;
          for (let i = 1; i < L.length; i++) {
            d += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
            if (d >= 40 * pts.length) pts.push(L[i]);
          }
          for (const f of [1, 0])
            pts.forEach((v, i) => {
              const w = pts[Math.min(pts.length - 1, i + 1)],
                u = pts[Math.max(0, i - 1)];
              if (i % 2 === f) link(v[0], v[1], Math.atan2(w[1] - u[1], w[0] - u[0]), f === 1);
            });
        };
        run([-164, -128, -100, -84, -50, -40, 0, 0]);
        run([0, 0, 50, 40, 100, 84, 164, 128]);
        run([164, -128, 100, -84, 50, -40, 0, 0]);
        run([0, 0, -50, 40, -100, 84, -164, 128]);
        // a heavy lock snaps shut where they cross
        lit(() => glow(0, 10, 110, '#7a66ff', 0.8));
        const bow = () => {
          x.moveTo(-34, 0);
          x.lineTo(-34, -34);
          x.arc(0, -34, 34, Math.PI, 0);
          x.lineTo(34, 0);
        };
        stroke(bow, '#07060f', 30);
        stroke(bow, '#5a6290', 19);
        x.save();
        x.translate(-3, -3);
        stroke(bow, '#c3cbec', 9);
        stroke(bow, '#ffffff', 3);
        x.restore();
        const body = () => x.roundRect(-58, -14, 116, 94, 17);
        solid(body, lg(-50, -14, 50, 80, ['#eef1ff', '#a4aed8', '#5a6396', '#23264c']), {
          sx: 14,
          sy: 14,
          dark: '#0c0a20',
          dab: {
            n: 120,
            c: ['#ffffff', '#c8d0f0', '#3a4070', '#7a84b4'],
            x0: -58,
            x1: 58,
            y0: -14,
            y1: 80,
            l: 22,
            w: 2.4,
            a: -0.3,
          },
        });
        for (const [a, b] of [
          [-44, 0],
          [44, 0],
          [-44, 66],
          [44, 66],
        ]) {
          fill(() => oval(a, b, 7.5, 7.5), '#07060f');
          fill(() => oval(a, b, 5.4, 5.4), rg(a, b, 6, ['#ffffff', '#c2b8ff', '#5c4fc0'], a - 2, b - 2));
        }
        const key = () => {
          x.arc(0, 24, 14, 2.2, 0.94 + TAU);
          x.lineTo(11, 58);
          x.lineTo(-11, 58);
          x.closePath();
        };
        stroke(key, '#07060f', 13);
        x.save();
        x.shadowColor = '#a08cff';
        x.shadowBlur = 28;
        fill(key, '#8d78ff');
        x.restore();
        fill(key, rg(0, 28, 30, ['#ffffff', '#e4dcff', '#8a74ff']));
        lit(() => glow(0, 30, 46, '#8f7dff', 0.8));
      },
      front() {
        star(-40, -4, 32, '#b9aeff');
        star(0, 34, 26, '#b9aeff');
        star(92, 74, 20, '#a99cff');
        dust(16, '#8d7bff', '#fff');
      },
    },
    decoy: {
      c: ['#3fe6d8', '#0b5560'],
      live: true,
      back() {
        for (const p of [
          [-150, 96, -60, 110, 20, 60, 140, 84],
          [-150, 30, -70, 20, 40, -20, 146, 16],
          [-140, -50, -50, -70, 40, -60, 120, -100],
        ])
          streak(p, 14, '#22cdbf', '#d8fffa', 0.75);
      },
      item(c = 0) {
        // his own hero with two shimmering doubles stepping out of him
        const im = typeof wardrobe !== 'undefined' && wardrobe.regalia,
          row = c * 2,
          h = [251, 247, 245][c] || 250;
        const put = (X, Y, k, ghost) => {
          x.save();
          x.translate(X, Y);
          x.scale(k, k);
          if (im) {
            const t = canvas(256),
              y = t.getContext('2d');
            y.drawImage(im, 512, row * 256, 256, h, 0, 0, 256, h);
            if (ghost) {
              y.globalCompositeOperation = 'source-atop';
              y.fillStyle = '#22d8caa8';
              y.fillRect(0, 0, 256, 256);
              y.globalAlpha = 0.6;
              y.globalCompositeOperation = 'lighter';
              y.drawImage(im, 512, row * 256, 256, h, 0, 0, 256, h);
              y.globalAlpha = 1;
              y.globalCompositeOperation = 'destination-in';
              const o = y.createLinearGradient(0, 20, 0, 250);
              o.addColorStop(0, '#000');
              o.addColorStop(0.55, '#000d');
              o.addColorStop(1, '#0000');
              y.fillStyle = o;
              y.fillRect(0, 0, 256, 256);
            }
            x.drawImage(t, -128, -128);
          } else {
            const p = () => {
              x.moveTo(0, -104);
              x.bezierCurveTo(46, -100, 46, -50, 34, -34);
              x.lineTo(66, -10);
              x.lineTo(58, 96);
              x.lineTo(-58, 96);
              x.lineTo(-66, -10);
              x.lineTo(-34, -34);
              x.bezierCurveTo(-46, -50, -46, -100, 0, -104);
            };
            fill(p, ghost ? '#2fd8cc90' : '#12323c');
            stroke(p, '#7ffff2', 4);
          }
          x.restore();
        };
        lit(() => glow(0, -6, 130, '#2adccb', 0.45));
        x.save();
        x.shadowColor = '#5ffff0';
        x.shadowBlur = 26;
        x.globalAlpha = 0.62;
        put(84, -22, 0.86, 1);
        x.globalAlpha = 0.95;
        put(38, -8, 0.95, 1);
        x.globalAlpha = 1;
        x.shadowBlur = 20;
        x.shadowColor = '#001014';
        put(-32, 16, 1.04, 0);
        x.restore();
      },
      front() {
        star(-104, -70, 24, '#5ffff0');
        star(108, -72, 32, '#5ffff0');
        star(60, 92, 18, '#5ffff0');
        dust(18, '#3fe6d8', '#eafffc');
      },
    },
    radiance: {
      c: ['#ffd060', '#7a4208'],
      back() {
        for (const p of [
          [-150, 90, -60, 140, 60, 140, 150, 80],
          [-150, -60, -70, -140, 70, -140, 150, -50],
        ])
          streak(p, 14, '#f0a020', '#fff6cc', 0.8);
      },
      item() {
        lit(() => glow(0, -4, 140, '#ffd060', 0.65));
        // the small sun gives its light to everyone who stands around it
        for (let i = 0; i < 12; i++) {
          x.save();
          x.rotate((i * TAU) / 12);
          const L = i % 2 ? 96 : 122,
            W = i % 2 ? 9 : 14;
          solid([-W, -52, 0, -L, W, -52], lg(0, -L, 0, -50, ['#fffbe0', '#ffcf4a', '#d9811c']), {
            w: 8,
            sb: 5,
            sx: 2,
            sy: 2,
            sw: 3,
            rw: 2,
          });
          x.restore();
        }
        solid(
          () => oval(0, 0, 54, 54),
          rg(0, 0, 56, ['#fffef0', '#ffe88a', '#ffb428', '#b85a10'], -16, -18),
          {
            sb: 16,
            sx: 10,
            sy: 10,
            dark: '#6a2a06',
            dab: {
              n: 60,
              c: ['#ffffff', '#ffe9a0', '#d07818'],
              x0: -54,
              x1: 54,
              y0: -54,
              y1: 54,
              l: 20,
              w: 2.6,
              a: 0.8,
            },
          },
        );
        const X = (w, h) => () => {
          x.moveTo(-w, -h);
          x.lineTo(w, -h);
          x.lineTo(w, -w);
          x.lineTo(h, -w);
          x.lineTo(h, w);
          x.lineTo(w, w);
          x.lineTo(w, h);
          x.lineTo(-w, h);
          x.lineTo(-w, w);
          x.lineTo(-h, w);
          x.lineTo(-h, -w);
          x.lineTo(-w, -w);
          x.closePath();
        };
        stroke(X(9, 32), '#8a3c0a', 9);
        x.save();
        x.shadowColor = '#fff6c0';
        x.shadowBlur = 22;
        fill(X(9, 32), '#fffdf2');
        x.restore();
      },
      front() {
        star(-22, -24, 28, '#fff6cc');
        star(96, -70, 22, '#ffe08a');
        star(-92, 78, 18, '#ffe08a');
        dust(20, '#ffd060', '#fffbe0');
      },
    },
    lifelink: {
      c: ['#5fe08a', '#0f4a2c'],
      back() {
        for (const p of [
          [-150, 60, -80, 140, 60, 130, 150, 40],
          [-150, -40, -60, -130, 70, -130, 150, -60],
        ])
          streak(p, 14, '#2fae5a', '#e6ffd8', 0.8);
      },
      item() {
        lit(() => glow(0, 0, 125, '#50e08a', 0.5));
        const H = () => {
          x.moveTo(0, 38);
          x.bezierCurveTo(-26, 20, -50, 0, -46, -24);
          x.bezierCurveTo(-42, -48, -12, -50, 0, -26);
          x.bezierCurveTo(12, -50, 42, -48, 46, -24);
          x.bezierCurveTo(50, 0, 26, 20, 0, 38);
        };
        const heart = (a, b, k, c, d) => {
          x.save();
          x.translate(a, b);
          x.scale(k, k);
          solid(H, lg(-40, -40, 36, 36, c), {
            sb: 16,
            sx: 9,
            sy: 10,
            dark: d,
            rim: '#ffffff',
            dab: { n: 46, c: [c[0], c[1], c[2]], x0: -48, x1: 48, y0: -48, y1: 38, l: 16, w: 2.4, a: 0.9 },
          });
          x.save();
          x.globalAlpha = 0.8;
          stroke(
            () => {
              x.moveTo(-34, -22);
              x.quadraticCurveTo(-32, -38, -18, -38);
            },
            '#ffffff',
            5,
          );
          x.restore();
          x.restore();
        };
        // two hearts on one living thread
        for (const [w, c] of [
          [19, '#04160c'],
          [11, '#2fae5a'],
          [4, '#e6ffd8'],
        ])
          stroke(
            () => {
              x.moveTo(-58, 42);
              x.bezierCurveTo(-6, 110, 24, 30, -6, 4);
              x.bezierCurveTo(-34, -22, 8, -104, 58, -44);
            },
            c,
            w,
          );
        heart(-54, 46, 1.12, ['#fff0c0', '#ffc040', '#d8661a', '#6a2408'], '#4a1606');
        heart(54, -42, 1.32, ['#eaffd0', '#7ee07a', '#24904a', '#0a3a20'], '#04200f');
      },
      front() {
        star(54, -62, 30, '#e6ffd8');
        star(-60, 30, 22, '#ffe9a8');
        star(4, 2, 20, '#c8ffd0');
        dust(18, '#5fe08a', '#f4ffe8');
      },
    },
    'relic-chalice': {
      c: ['#ffe28a', '#5a3a10'],
      back() {
        for (const p of [
          [-150, 40, -90, 130, 90, 130, 150, 30],
          [-150, -50, -60, -140, 70, -140, 150, -40],
        ])
          streak(p, 14, '#e8a838', '#fffbe0', 0.75);
      },
      item() {
        lit(() => glow(0, -50, 130, '#ffe9a0', 0.7));
        const dab = {
          n: 70,
          c: ['#fff6c8', '#ffd45a', '#8a3c10'],
          x0: -90,
          x1: 90,
          y0: -50,
          y1: 130,
          l: 16,
          w: 2.6,
          a: 1.2,
        };
        for (let i = -3; i <= 3; i++)
          streak(
            [i * 9, -40, i * 15, -70, i * 22, -96, i * 34, -128 + Math.abs(i) * 9],
            5,
            '#ffcf60',
            '#fffef0',
            0.9,
          );
        solid([-11, 44, 11, 44, 9, 88, -9, 88], gold(-12, 48, 12, 60), { dab, sb: 8 });
        solid(() => oval(0, 62, 19, 11), gold(-18, 52, 18, 74), { sb: 6, sx: 3, sy: 4, sw: 3 });
        solid(
          () => {
            x.moveTo(-10, 84);
            x.quadraticCurveTo(-16, 104, -50, 110);
            x.lineTo(-52, 124);
            x.quadraticCurveTo(0, 136, 52, 124);
            x.lineTo(50, 110);
            x.quadraticCurveTo(16, 104, 10, 84);
            x.closePath();
          },
          gold(-46, 86, 40, 130),
          { dab, sb: 12 },
        );
        solid(
          () => {
            x.moveTo(-84, -44);
            x.bezierCurveTo(-78, 20, -44, 46, 0, 48);
            x.bezierCurveTo(44, 46, 78, 20, 84, -44);
            x.closePath();
          },
          lg(-80, -44, 70, 48, ['#ffffff', '#f2ead2', '#c8a878', '#6a4420']),
          {
            sb: 20,
            sx: 14,
            sy: 12,
            dark: '#3a200a',
            dab: {
              n: 60,
              c: ['#ffffff', '#fff4d8', '#a88450'],
              x0: -84,
              x1: 84,
              y0: -44,
              y1: 48,
              l: 22,
              w: 2.4,
              a: 1,
            },
          },
        );
        stroke(
          () => {
            x.moveTo(-74, -12);
            x.quadraticCurveTo(0, 20, 74, -12);
          },
          '#7a3c10',
          11,
        );
        stroke(
          () => {
            x.moveTo(-74, -14);
            x.quadraticCurveTo(0, 18, 74, -14);
          },
          '#ffcf4a',
          6,
        );
        gem(0, 8, 16, 1.1, ['#fffbe0', '#ffd860', '#e08a1c', '#6a2a06']);
        solid(() => oval(0, -44, 86, 21), gold(-80, -64, 80, -24), { sb: 6, sx: 2, sy: 3, sw: 3 });
        fill(() => oval(0, -43, 73, 14), lg(-60, -56, 60, -30, ['#ffb838', '#fff4b8', '#fffef4', '#ffc850']));
        lit(() => glow(0, -50, 78, '#ffe9a0', 0.8));
      },
      front() {
        star(0, -52, 42, '#fffbe0');
        star(-70, -20, 20, '#fff0b0');
        star(48, -104, 18, '#ffe9a0');
        dust(20, '#ffe28a', '#ffffff');
      },
    },
    bloodpact: {
      c: ['#ff2f3c', '#6e0612'],
      back() {
        for (const p of [
          [-150, 20, -90, 120, 70, 130, 150, 20],
          [-150, -40, -60, -130, 60, -120, 150, -60],
          [-120, 120, -40, 140, 60, 130, 140, 90],
        ])
          streak(p, 15, '#e01528', '#ffb0a0', 0.8);
      },
      item() {
        lit(() => glow(0, -40, 120, '#ff2030', 0.6));
        const red = ['#ffb0a0', '#ff2a38', '#a0061c', '#3c0010'];
        // blood climbs out of the cup in two ribbons
        for (const [p, w] of [
          [[4, -34, -70, -60, -66, -116, -14, -124], 24],
          [[6, -34, 70, -54, 72, -92, 34, -126], 19],
        ]) {
          const L = bez(p),
            off = k => L.map(v => [v[0] - k, v[1] - k]);
          taper(L, w + 9, '#1a0208', 0.3);
          taper(L, w, '#c80a22', 0.3);
          taper(off(2), w * 0.45, '#ff5a55', 0.3);
          taper(off(3), w * 0.14, '#ffe0d0', 0.3);
        }
        for (const [a, b, r] of [
          [-6, -120, 11],
          [48, -112, 8],
          [-52, -128, 6],
        ]) {
          fill(() => oval(a, b, r + 4, r + 4), '#1a0208');
          fill(() => oval(a, b, r, r), rg(a, b, r, red, a - r * 0.35, b - r * 0.4));
        }
        const dab = {
          n: 70,
          c: ['#fff6c8', '#ffd45a', '#8a3c10', '#5a2208'],
          x0: -90,
          x1: 90,
          y0: -40,
          y1: 130,
          l: 16,
          w: 2.6,
          a: 1.2,
        };
        solid([-13, 46, 13, 46, 10, 84, -10, 84], gold(-14, 50, 14, 60), { dab, sb: 8 });
        solid(() => oval(0, 64, 21, 13), gold(-20, 52, 20, 78), { sb: 8, sx: 3, sy: 5, sw: 4 });
        solid(
          () => {
            x.moveTo(-12, 82);
            x.quadraticCurveTo(-18, 100, -54, 106);
            x.lineTo(-56, 122);
            x.quadraticCurveTo(0, 134, 56, 122);
            x.lineTo(54, 106);
            x.quadraticCurveTo(18, 100, 12, 82);
            x.closePath();
          },
          gold(-50, 84, 40, 130),
          { dab, sb: 12 },
        );
        for (const d of [-1, 1])
          solid(
            () => {
              oval(d * 80, -6, 20, 24, d * 0.2);
              x.moveTo(d * 78 + 10, -6);
              oval(d * 78, -6, 10, 14, d * 0.2, true);
            },
            gold(d * 80 - 20, -30, d * 80 + 20, 20),
            { w: 8, sb: 6, sx: 3, sy: 3, sw: 3 },
          );
        const bowl = () => {
          x.moveTo(-74, -38);
          x.bezierCurveTo(-74, 24, -40, 52, 0, 54);
          x.bezierCurveTo(40, 52, 74, 24, 74, -38);
          x.closePath();
        };
        solid(bowl, gold(-70, -40, 60, 56), { dab, sx: 14, sy: 12, dark: '#4a1606' });
        for (const d of [-1, 1])
          for (const [c, w, k] of [
            ['#6a2a0c', 5, 0],
            ['#fff0a8', 2, -2],
          ])
            stroke(
              () => {
                x.moveTo(d * 22, 8 + k);
                x.quadraticCurveTo(d * 48, -2 + k, d * 60, -18 + k);
              },
              c,
              w,
            );
        gem(0, 10, 20, 1.25, ['#ffd0c0', '#ff4048', '#b00a20', '#4c0010']);
        solid(() => oval(0, -38, 76, 20), gold(-70, -56, 70, -20), { sb: 6, sx: 2, sy: 3, sw: 3 });
        fill(
          () => oval(0, -37, 64, 13.5),
          lg(-60, -50, 60, -24, ['#5a0010', '#c00a20', '#ff4a48', '#8a0416']),
        );
        lit(() => glow(0, -40, 60, '#ff2030', 0.55));
        fill(() => oval(-20, -40, 26, 4, -0.05), '#ffc0b0aa');
        // one drop runs down the gold
        fill(() => {
          x.moveTo(38, -24);
          x.quadraticCurveTo(36, -2, 32, 8);
          x.arc(38, 10, 7, Math.PI, 0, true);
          x.quadraticCurveTo(46, 0, 47, -25);
        }, '#b00a20');
        fill(() => oval(36, 9, 2, 2.6), '#ffb8a8');
      },
      front() {
        star(-50, -34, 30, '#ff8a70');
        star(60, -60, 18, '#ff6a60');
        star(0, 2, 20, '#ff7a70');
        dust(18, '#ff3a40', '#ffe0d0');
      },
    },

    'relic-feather': {
      c: ['#6fd6ff', '#14508a'],
      back() {
        for (const p of [
          [-150, 70, -60, 30, 40, 60, 150, -20],
          [-150, 120, -40, 100, 50, 110, 150, 50],
          [-150, -10, -70, -60, 30, -40, 120, -110],
          [-60, 150, 10, 100, 80, 100, 150, 96],
        ])
          streak(p, 14, '#38b0f0', '#f0fcff', 0.8);
      },
      item() {
        lit(() => glow(10, -10, 120, '#58c8ff', 0.45));
        feather([-98, 112, -52, 60, -8, 2, 92, -112], 64, [
          '#ffffff',
          '#dff6ff',
          '#8ed0f6',
          '#3c7fc0',
          '#fffdf0',
        ]);
        x.save();
        x.translate(-78, 88);
        x.rotate(-0.87);
        solid(() => x.roundRect(-20, -9, 42, 18, 8), gold(0, -10, 0, 10), {
          w: 8,
          sb: 6,
          sx: 1,
          sy: 4,
          sw: 3,
        });
        solid(() => oval(-31, 0, 9, 9), rg(-31, 0, 10, ['#ffffff', '#7fe0ff', '#1a70c0'], -34, -3), {
          w: 7,
          sb: 4,
          sx: 1,
          sy: 2,
          sw: 2,
          rw: 0.1,
        });
        for (const u of [-8, 4, 14]) fill([u, -8, u + 3, -8, u + 3, 8, u, 8], '#8a4412');
        x.restore();
      },
      front() {
        star(64, -74, 34, '#a8ecff');
        star(-20, 20, 18, '#a8ecff');
        dust(18, '#6fd6ff', '#fff');
      },
    },
    'relic-heart': {
      c: ['#7dff74', '#1c5a1c'],
      back() {
        for (const p of [
          [-150, 60, -80, 150, 80, 140, 146, 30],
          [-146, -20, -90, -130, 60, -140, 140, -40],
        ])
          streak(p, 14, '#4fd84a', '#f0ffd8', 0.75);
      },
      item() {
        const cord = () => {
          x.moveTo(-6, -66);
          x.bezierCurveTo(-30, -130, 34, -150, 10, -68);
        };
        stroke(cord, '#0a0705', 11);
        stroke(cord, '#a8743c', 5);
        stroke(cord, '#ffdc9a', 1.8);
        const leaf = (a, b, z, k) => {
          x.save();
          x.translate(a, b);
          x.rotate(z);
          x.scale(k, k);
          solid(
            () => {
              x.moveTo(0, 0);
              x.bezierCurveTo(-28, -20, -22, -58, 4, -80);
              x.bezierCurveTo(28, -52, 26, -20, 0, 0);
            },
            lg(-20, -60, 20, 0, ['#f2ffb8', '#8de84a', '#2f9a30', '#0f4a1c']),
            { w: 9, sb: 8, sx: 4, sy: 3, sw: 4 },
          );
          stroke(
            () => {
              x.moveTo(0, -2);
              x.quadraticCurveTo(-3, -40, 4, -74);
            },
            '#0f5a20',
            3,
          );
          for (const y of [-20, -36, -52])
            stroke(
              () => {
                x.moveTo(-1, y);
                x.lineTo(-13, y - 11);
                x.moveTo(0, y);
                x.lineTo(14, y - 10);
              },
              '#d8ff9a90',
              2,
            );
          x.restore();
        };
        leaf(-8, -62, -1.05, 0.86);
        leaf(10, -64, 0.95, 1);
        const H = () => {
          x.moveTo(0, 112);
          x.bezierCurveTo(-52, 76, -106, 30, -98, -26);
          x.bezierCurveTo(-92, -74, -30, -84, 0, -40);
          x.bezierCurveTo(30, -84, 92, -74, 98, -26);
          x.bezierCurveTo(106, 30, 52, 76, 0, 112);
        };
        solid(H, lg(-80, -70, 70, 100, ['#f0b468', '#b86c2c', '#7a3c16', '#3a180c']), {
          sb: 26,
          sx: 15,
          sy: 15,
          dark: '#1c0a04',
          rim: '#ffe2a8',
          dab: {
            n: 150,
            c: ['#ffd48a', '#d88a3c', '#5a260e', '#3a180a'],
            x0: -100,
            x1: 100,
            y0: -80,
            y1: 110,
            l: 30,
            w: 2.4,
            a: (a, b) => 1.35 + a * 0.006,
          },
        });
        inside(H, () => {
          for (let i = -7; i <= 7; i++)
            stroke(
              () => {
                x.moveTo(i * 14, -90);
                x.bezierCurveTo(i * 15 + 9, -30, i * 9 - 9, 30, i * 3, 116);
              },
              i % 2 ? '#3a160899' : '#ffd08a55',
              2.2,
            );
          for (const k of [1, 0.62, 0.3]) stroke(() => oval(-42, -10, 20 * k, 27 * k, 0.3), '#32140a', 3);
        });
        // living sap glows in the carving
        const C = () => {
          x.moveTo(4, -34);
          x.lineTo(-10, -6);
          x.lineTo(12, 14);
          x.lineTo(-8, 42);
          x.lineTo(4, 78);
          x.moveTo(12, 14);
          x.lineTo(42, 0);
          x.lineTo(58, -26);
          x.moveTo(-8, 42);
          x.lineTo(-40, 34);
          x.moveTo(42, 0);
          x.lineTo(64, 12);
        };
        stroke(C, '#120a04', 15);
        x.save();
        x.shadowColor = '#7dff60';
        x.shadowBlur = 26;
        stroke(C, '#3fc83a', 9);
        stroke(C, '#b8ff70', 5);
        x.restore();
        stroke(C, '#fbffe0', 2);
      },
      front() {
        star(12, 14, 40, '#9dff7a');
        star(-66, -46, 20, '#fff0b0');
        dust(18, '#7dff74', '#fbffe0');
      },
    },
    'relic-tooth': {
      c: ['#ff3a34', '#6a0a10'],
      back() {
        for (const p of [
          [-150, 100, -40, 20, 60, 10, 150, -90],
          [-120, 140, 0, 70, 90, 70, 150, 0],
          [-150, 20, -90, -60, 0, -90, 70, -140],
        ])
          streak(p, 16, '#e0201c', '#ffc0a0', 0.8);
      },
      item() {
        const F = () => {
          x.moveTo(-34, -66);
          x.bezierCurveTo(-58, -6, -34, 74, 54, 126);
          x.bezierCurveTo(48, 80, 62, 10, 42, -52);
          x.quadraticCurveTo(4, -86, -34, -66);
        };
        lit(() => glow(0, 20, 120, '#ff3020', 0.4));
        solid(F, lg(-40, -60, 50, 110, ['#fffdf0', '#f6e2b8', '#d89a78', '#8a2020']), {
          sb: 24,
          sx: 14,
          sy: 6,
          dark: '#4a0c10',
          dab: {
            n: 110,
            c: ['#ffffff', '#fff0c8', '#c08058', '#a04038'],
            x0: -50,
            x1: 60,
            y0: -80,
            y1: 120,
            l: 34,
            w: 2.4,
            a: (a, b) => 1.2 - b * 0.003,
          },
        });
        inside(F, () => {
          x.fillStyle = lg(0, 40, 20, 128, ['#c0101800', '#c01018d0', '#7a0410']);
          x.fillRect(-80, 20, 180, 120);
          for (const [a, b, c, d] of [
            [-20, -50, -18, 20],
            [0, -56, 8, 40],
            [18, -50, 24, 10],
          ])
            stroke(
              () => {
                x.moveTo(a, b);
                x.quadraticCurveTo(a - 6, (b + d) / 2, c, d);
              },
              '#a0604a70',
              2.6,
            );
          for (const [a, b, h] of [
            [-8, 30, 22],
            [10, 22, 34],
            [28, 30, 20],
          ])
            fill(() => oval(a, b + 20, 7, h, 0.1), '#c01018');
        });
        fill(() => {
          x.moveTo(54, 120);
          x.bezierCurveTo(46, 132, 48, 142, 54, 142);
          x.bezierCurveTo(61, 142, 61, 133, 54, 120);
        }, '#e01a20');
        solid(
          () => {
            x.moveTo(-48, -50);
            x.quadraticCurveTo(-50, -84, -22, -96);
            x.lineTo(28, -88);
            x.quadraticCurveTo(54, -70, 54, -36);
            x.quadraticCurveTo(36, -52, 22, -34);
            x.quadraticCurveTo(6, -56, -12, -40);
            x.quadraticCurveTo(-28, -58, -48, -50);
          },
          gold(-44, -94, 40, -34),
          {
            sb: 12,
            dark: '#5a1c08',
            dab: {
              n: 50,
              c: ['#fff6c8', '#ffd45a', '#8a3c10'],
              x0: -50,
              x1: 54,
              y0: -96,
              y1: -34,
              l: 14,
              w: 2.4,
              a: 0.2,
            },
          },
        );
        solid(
          () => {
            oval(4, -112, 19, 19);
            x.moveTo(13, -112);
            oval(4, -112, 9, 9, 0, true);
          },
          gold(-14, -130, 20, -94),
          { w: 9, sb: 5, sx: 2, sy: 3, sw: 3 },
        );
        gem(4, -68, 17, 1, ['#ffd0c0', '#ff4038', '#b00a14', '#4c0008']);
      },
      front() {
        star(-26, -30, 30, '#ffd0b0');
        star(52, 120, 16, '#ff5a50');
        star(4, -70, 18, '#ff8a80');
        dust(18, '#ff3a34', '#ffe8d0');
      },
    },
    'relic-ring': {
      c: ['#ffb03a', '#6a3208'],
      back() {
        for (const p of [
          [-150, 50, -60, 140, 80, 130, 150, 20],
          [-150, -30, -80, -140, 70, -140, 150, -30],
          [-90, 146, 0, 120, 80, 130, 146, 96],
        ])
          streak(p, 14, '#f08a1c', '#fff2c0', 0.75);
      },
      item() {
        // the inside of the far wall first, then the band with its carved runes
        const band = () => {
          oval(0, 36, 92, 82);
          x.moveTo(74, 33);
          oval(0, 33, 74, 66, 0, true);
        };
        stroke(() => oval(0, 36, 92, 82), '#120804', 14);
        x.beginPath();
        oval(0, 33, 74, 66);
        x.moveTo(66, 26);
        oval(0, 26, 66, 57, 0, true);
        x.fillStyle = lg(-60, -30, 60, 100, ['#4a1c06', '#a85812', '#ffd45a', '#c87a20']);
        x.fill('evenodd');
        stroke(() => oval(0, 26, 66, 57), '#120604', 4);
        x.beginPath();
        band();
        x.fillStyle = lg(-80, -30, 80, 110, ['#fff6c0', '#ffce48', '#e08a1c', '#8a3e0e', '#ffb838']);
        x.fill('evenodd');
        x.save();
        x.beginPath();
        band();
        x.clip('evenodd');
        for (let i = 0; i < 160; i++) {
          const a = rnd() * TAU,
            al = rr(0.12, 0.45),
            c = ['#fffbe0', '#ffd860', '#6a2a08'][(rnd() * 3) | 0],
            w = rr(1.5, 3.5),
            u = rr(74, 92);
          x.globalAlpha = al;
          stroke(() => x.ellipse(0, 35, u, u * 0.89, 0, a, a + 0.3), c, w);
        }
        x.restore();
        stroke(() => oval(0, 33, 74, 66), '#3a1606', 4);
        stroke(() => x.ellipse(0, 36, 88, 78, 0, 2.5, 4.4), '#fffdf0', 4);
        stroke(() => x.ellipse(0, 34, 72, 64, 0, 0.3, 1.6), '#ffe28a', 3);
        for (let i = 0; i < 7; i++) {
          const a = 0.35 + i * 0.41,
            X = Math.cos(a) * 83,
            Y = 35 + Math.sin(a) * 74;
          x.save();
          x.translate(X, Y);
          x.rotate(a - Math.PI / 2);
          const R = () => {
            x.moveTo(-4, -6);
            x.lineTo(-4, 6);
            x.moveTo(-4, -2);
            x.lineTo(5, -6);
            if (i % 2) {
              x.moveTo(-4, 2);
              x.lineTo(5, 6);
            }
          };
          stroke(R, '#4a1a06', 5);
          stroke(R, '#ff7a1c', 2.2);
          x.restore();
        }
        // a stone for a giant's fist, held by four claws
        solid([-54, -34, -40, -56, 40, -56, 54, -34, 38, -12, -38, -12], gold(-50, -56, 50, -10), { sb: 10 });
        gem(0, -72, 50, 0.88, ['#fff4c8', '#ffb030', '#d8480c', '#5a1404']);
        for (const d of [-1, 1])
          for (const [X, Y] of [
            [46, -46],
            [34, -108],
          ])
            solid(
              () => oval(d * X, Y, 8, 13, d * (Y < -90 ? 0.6 : -0.5)),
              gold(d * X - 8, Y - 12, d * X + 8, Y + 12),
              { w: 8, sb: 4, sx: 1, sy: 3, sw: 3, rw: 3 },
            );
      },
      front() {
        star(-18, -92, 38, '#fff0b0');
        star(-72, 4, 24, '#fff0b0');
        star(66, 92, 20, '#ffd070');
        dust(16, '#ffb03a', '#fffbe0');
      },
    },
    'relic-glass': {
      c: ['#5a9cff', '#1c2a86'],
      back() {
        for (const p of [
          [-150, 60, -80, 150, 90, 150, 150, 40],
          [-150, -50, -80, -150, 90, -140, 150, -50],
        ])
          streak(p, 14, '#4a7cf8', '#e0f0ff', 0.75);
        lit(() => {
          for (const r of [104, 118]) stroke(() => oval(0, 0, r, r), '#6a9cff60', 2.5);
          for (let i = 0; i < 12; i++) {
            x.save();
            x.rotate((i * TAU) / 12);
            fill([-2.5, -104, 2.5, -104, 0, i % 3 ? -116 : -126], '#b8d8ff');
            x.restore();
          }
        });
      },
      item() {
        x.save();
        x.rotate(0.16);
        for (const d of [-1, 1])
          solid(() => x.roundRect(d * 62 - 6, -92, 12, 184, 6), gold(d * 62 - 7, 0, d * 62 + 7, 0), {
            w: 9,
            sb: 4,
            sx: 3,
            sy: 0,
            sw: 3,
            rw: 2.5,
            ry: 0.1,
          });
        const G = () => {
          x.moveTo(-46, -88);
          x.bezierCurveTo(-52, -34, -8, -22, -7, 0);
          x.bezierCurveTo(-8, 22, -52, 34, -46, 88);
          x.lineTo(46, 88);
          x.bezierCurveTo(52, 34, 8, 22, 7, 0);
          x.bezierCurveTo(8, -22, 52, -34, 46, -88);
          x.closePath();
        };
        stroke(G, '#060814', 11);
        fill(G, lg(-46, 0, 46, 0, ['#5a86d8d0', '#101a48d0', '#1c2c70d0', '#7ab0ffd0']));
        inside(G, () => {
          const K = ['#ffffff', '#a8f4ff', '#3aa8f0', '#1450a8'];
          fill(
            () => {
              x.moveTo(-50, -46);
              x.quadraticCurveTo(-14, -36, 0, -42);
              x.quadraticCurveTo(20, -48, 50, -38);
              x.lineTo(8, -8);
              x.lineTo(3, 2);
              x.lineTo(-3, 2);
              x.lineTo(-8, -8);
            },
            lg(-30, -46, 30, 0, K),
          );
          x.save();
          x.shadowColor = '#8ff0ff';
          x.shadowBlur = 14;
          fill([-2.6, -4, 2.6, -4, 2, 60, -2, 60], '#eaffff');
          x.restore();
          fill(
            () => {
              x.moveTo(-50, 92);
              x.bezierCurveTo(-34, 66, -16, 40, 0, 36);
              x.bezierCurveTo(16, 40, 34, 66, 50, 92);
            },
            lg(-30, 40, 34, 92, K),
          );
          for (let i = 0; i < 90; i++) {
            const b = rr(44, 90),
              a = rr(-1, 1) * (b - 36) * 0.8;
            x.globalAlpha = rr(0.3, 0.9);
            fill(() => oval(a, b, 1.8, 1.8), rnd() < 0.6 ? '#ffffff' : '#0d4a9a');
          }
          x.globalAlpha = 1;
          lit(() => {
            glow(0, 62, 52, '#58d8ff', 0.7);
            glow(0, -34, 34, '#58d8ff', 0.6);
          });
        });
        stroke(
          () => {
            x.moveTo(-38, -80);
            x.bezierCurveTo(-42, -44, -22, -32, -14, -22);
          },
          '#ffffffd0',
          5,
        );
        stroke(
          () => {
            x.moveTo(-38, 80);
            x.bezierCurveTo(-41, 50, -28, 38, -20, 30);
          },
          '#ffffff90',
          4,
        );
        stroke(
          () => {
            x.moveTo(39, -76);
            x.bezierCurveTo(41, -54, 32, -42, 26, -37);
          },
          '#bfe4ff80',
          3,
        );
        for (const d of [-1, 1]) {
          solid(() => x.roundRect(-78, d * 98 - 13, 156, 26, 9), gold(-60, d * 98 - 13, 40, d * 98 + 14), {
            sb: 8,
            sx: 3,
            sy: 6,
            sw: 5,
            dab: {
              n: 50,
              c: ['#fff6c8', '#ffd45a', '#8a3c10'],
              x0: -78,
              x1: 78,
              y0: d * 98 - 13,
              y1: d * 98 + 13,
              l: 18,
              w: 2,
              a: 0,
            },
          });
          gem(0, d * 98, 12, 0.9, ['#e0fbff', '#58c8ff', '#1a68d0', '#0a2a6a']);
          for (const e of [-1, 1])
            solid(() => oval(e * 62, d * 116, 8, 8), gold(e * 62 - 8, d * 116 - 8, e * 62 + 8, d * 116 + 8), {
              w: 7,
              sb: 3,
              sx: 1,
              sy: 2,
              sw: 2,
              rw: 2,
            });
        }
        x.restore();
      },
      front() {
        star(-34, -52, 30, '#c8f0ff');
        star(8, 58, 30, '#8fe8ff');
        star(74, -88, 20, '#ffe9a8');
        dust(16, '#5a9cff', '#f0faff');
      },
    },
    'relic-coal': {
      c: ['#ff6a1c', '#6a1604'],
      back() {
        for (let i = 0; i < 9; i++)
          streak(
            [rr(-130, 130), rr(40, 120), rr(-120, 120), 0, rr(-120, 120), -60, rr(-130, 130), -130],
            rr(1.5, 3.4),
            '#f0601a',
            '#fff0b8',
            0.8,
          );
      },
      item() {
        lit(() => glow(0, 10, 135, '#ff5a14', 0.6));
        for (const [a, b, h, w, d] of [
          [-52, -8, 92, 24, -20],
          [48, -6, 104, 26, 18],
          [-6, -20, 140, 34, 6],
          [-82, 26, 58, 15, -14],
          [84, 28, 62, 16, 14],
        ])
          flame(a, b, h, w, d, FIRE);
        const pts = [
            [-92, 34],
            [-74, -14],
            [-34, -42],
            [14, -46],
            [58, -30],
            [90, 10],
            [92, 54],
            [58, 94],
            [4, 110],
            [-54, 98],
          ],
          c = [-6, 22],
          hull = pts.flat();
        stroke(hull, '#0a0406', 12);
        fill(hull, '#1a1016');
        const inner = [
          [-52, 26],
          [-30, -10],
          [14, -16],
          [46, 10],
          [40, 52],
          [-2, 70],
          [-40, 58],
        ];
        const face = p => {
          const a = p.reduce((t, v) => t + v[0], 0) / p.length,
            b = p.reduce((t, v) => t + v[1], 0) / p.length,
            k = 0.62 - (a * 0.004 + b * 0.006);
          fill(p.flat(), k > 0.66 ? '#7a6670' : k > 0.5 ? '#54434e' : k > 0.34 ? '#342732' : '#1e131b');
          dabs(p.flat(), 16, ['#9a848c', '#0c070b', '#6a5460'], {
            x0: a - 34,
            x1: a + 34,
            y0: b - 34,
            y1: b + 34,
            l: 14,
            w: 2.6,
            a: 0.6,
          });
        };
        for (let i = 0; i < 10; i++) {
          const a = pts[i],
            b = pts[(i + 1) % 10],
            j = Math.round(i * 0.7) % 7,
            k = Math.round((i + 1) * 0.7) % 7;
          face(j === k ? [a, b, inner[j]] : [a, b, inner[k], inner[j]]);
        }
        for (let i = 0; i < 7; i++) face([inner[i], inner[(i + 1) % 7], c]);
        const cr = () => {
          inner.forEach((v, i) => (i ? x.lineTo(...v) : x.moveTo(...v)));
          x.closePath();
          for (const [i, j] of [
            [0, 0],
            [1, 2],
            [3, 4],
            [4, 6],
            [5, 8],
            [6, 9],
          ]) {
            x.moveTo(...inner[i]);
            x.lineTo(...pts[j]);
          }
          for (const i of [1, 3, 5]) {
            x.moveTo(...inner[i]);
            x.lineTo(...c);
          }
        };
        stroke(cr, '#0a0406', 12);
        x.save();
        x.shadowColor = '#ff4a10';
        x.shadowBlur = 24;
        stroke(cr, '#e83c0c', 8);
        stroke(cr, '#ff9a24', 4.6);
        x.restore();
        stroke(cr, '#fff3b0', 1.9);
        lit(() => glow(c[0], c[1], 52, '#ff7a1c', 0.6));
        for (const i of [0, 1, 2])
          stroke(
            () => {
              x.moveTo(pts[i][0] + 3, pts[i][1] + 4);
              x.lineTo(pts[i + 1][0] + 3, pts[i + 1][1] + 4);
            },
            '#ffb070',
            3,
          );
      },
      front() {
        star(-6, 22, 30, '#ffd070');
        dust(26, '#ff6a1c', '#fff3c0');
      },
    },
    'relic-phoenix': {
      c: ['#ff7a1c', '#7a1204'],
      back() {
        for (const p of [
          [-150, 110, -60, 150, 90, 120, 150, 30],
          [-150, 20, -90, -110, 20, -150, 120, -120],
          [-60, 150, 40, 150, 110, 90, 150, -40],
        ])
          streak(p, 17, '#f0480e', '#ffe8a0', 0.85);
      },
      item() {
        const C = ['#fff0a0', '#ffb030', '#f0601a', '#a81c0c', '#fff6d0'];
        lit(() => glow(6, -10, 135, '#ff6a10', 0.6));
        for (const [a, b, h, w, d] of [
          [-44, 70, 96, 20, -34],
          [30, 40, 110, 22, 30],
          [70, 34, 84, 18, 26],
          [-20, 10, 96, 20, -36],
        ])
          flame(a, b, h, w, d, FIRE);
        feather([-70, 124, -84, 50, 4, 34, -52, -20], 24, C, { ink: '#240404', from: 0.3 });
        feather([-62, 124, 20, 86, 30, 60, 98, 44], 26, C, { ink: '#240404', from: 0.3 });
        feather(
          [-76, 126, -30, 60, 10, 0, 34, -112],
          58,
          ['#fff6b0', '#ffc23a', '#ff7a1c', '#c0240c', '#fffbe0'],
          {
            ink: '#240404',
            mid(L, d) {
              const [a, b] = L[44];
              x.save();
              x.translate(a, b);
              x.rotate(d(44) + Math.PI / 2);
              for (const [r, c] of [
                [30, '#8a1008'],
                [25, '#ff5a14'],
                [18, '#ffd23a'],
                [11, '#1c5ad0'],
                [6.5, '#8ff0ff'],
              ])
                fill(() => {
                  x.moveTo(0, -r * 1.5);
                  x.bezierCurveTo(r * 1.1, -r * 0.5, r * 0.9, r, 0, r);
                  x.bezierCurveTo(-r * 0.9, r, -r * 1.1, -r * 0.5, 0, -r * 1.5);
                }, c);
              fill(() => oval(-3, -4, 2.6, 2.6), '#fff');
              x.restore();
            },
          },
        );
        x.save();
        x.translate(-72, 118);
        x.rotate(-0.98);
        solid(() => x.roundRect(-14, -9, 34, 18, 8), gold(0, -10, 0, 10), {
          w: 8,
          sb: 5,
          sx: 1,
          sy: 4,
          sw: 3,
        });
        x.restore();
      },
      front() {
        star(24, -60, 44, '#ffe08a');
        star(-46, -6, 20, '#ffb050');
        star(84, 46, 22, '#ffb050');
        dust(28, '#ff7a1c', '#fff6c8');
      },
    },
    'relic-sun': {
      c: ['#ffcf4a', '#8a4a08'],
      back() {
        lit(() => {
          for (let i = 0; i < 22; i++) {
            const a = (i * TAU) / 22 + rr(-0.06, 0.06),
              r = rr(130, 205),
              w = rr(0.02, 0.07);
            fill(
              [0, 0, Math.cos(a - w) * r, Math.sin(a - w) * r, Math.cos(a + w) * r, Math.sin(a + w) * r],
              rg(0, 0, r, ['#fff0a0', '#ffb02c90', '#ff8a1000']),
            );
          }
        });
      },
      item() {
        lit(() => glow(0, 0, 140, '#ffb020', 0.8));
        // more than half of a golden sun, torn along a crack that still burns
        const X0 = -4,
          Y0 = 4,
          cr = [
            [74, -150],
            [34, -92],
            [50, -58],
            [14, -30],
            [36, 2],
            [4, 26],
            [20, 58],
            [-16, 86],
            [-8, 150],
          ],
          half = () => {
            cr.forEach(v => x.lineTo(...v));
            x.lineTo(-170, 150);
            x.lineTo(-170, -150);
            x.closePath();
          },
          rest = () => {
            cr.forEach(v => x.lineTo(...v));
            x.lineTo(170, 150);
            x.lineTo(170, -150);
            x.closePath();
          };
        const sun = () => {
          x.save();
          x.translate(X0, Y0);
          for (let i = 0; i < 16; i++) {
            const a = (i * TAU) / 16 + 0.1,
              l = i % 2 ? 106 : 134,
              w = 0.215,
              p = [
                Math.cos(a - w) * 72,
                Math.sin(a - w) * 72,
                Math.cos(a) * l,
                Math.sin(a) * l,
                Math.cos(a + w) * 72,
                Math.sin(a + w) * 72,
              ];
            solid(p, lg(p[0], p[1], p[4], p[5], ['#fff6b8', '#ffc030', '#d0600f']), {
              sb: 2,
              sx: 0,
              sy: 0,
              sw: 1,
              rw: 1.5,
              w: 9,
            });
            fill([Math.cos(a) * 72, Math.sin(a) * 72, p[2] * 0.97, p[3] * 0.97, p[4], p[5]], '#d0600f90');
          }
          const D = () => oval(0, 0, 78, 78);
          solid(D, rg(0, 0, 80, ['#fffbd8', '#ffd64e', '#f09a20', '#b0500e'], -24, -28), {
            sb: 20,
            sx: 12,
            sy: 12,
            dark: '#6a2404',
            dab: {
              n: 110,
              c: ['#fffce0', '#ffe27a', '#c8701c', '#ffb42c'],
              x0: -80,
              x1: 80,
              y0: -80,
              y1: 80,
              l: 22,
              w: 3,
              a: (a, b) => Math.atan2(b, a) + Math.PI / 2,
            },
          });
          for (const [r, c, w] of [
            [60, '#8a3a0a', 6],
            [59, '#fff3b0', 2.2],
          ])
            stroke(() => oval(0, 0, r, r), c, w);
          for (let i = 0; i < 12; i++) {
            x.save();
            x.rotate((i * TAU) / 12 + 0.1);
            fill([64, -5, 75, 0, 64, 5], '#8a3a0a');
            fill([65, -3, 72, 0, 65, 3], '#ff6a1c');
            x.restore();
          }
          for (let i = 0; i < 8; i++) {
            x.save();
            x.rotate((i * TAU) / 8 + 0.1);
            fill([16, -7, i % 2 ? 34 : 50, 0, 16, 7], '#a8480c');
            fill([16, -4, i % 2 ? 30 : 46, 0, 16, 1], '#fff3b0');
            x.restore();
          }
          gem(0, 0, 20, 1, ['#ffffff', '#fff0a0', '#ffb02c', '#c8640f']);
          x.restore();
        };
        const burn = () => {
          const L = () => cr.slice(1, 8).forEach((v, i) => (i ? x.lineTo(...v) : x.moveTo(...v)));
          x.save();
          x.shadowColor = '#ff7a1c';
          x.shadowBlur = 30;
          stroke(L, '#ff7a14', 9);
          stroke(L, '#ffd060', 5);
          x.restore();
          stroke(L, '#ffffff', 2.2);
        };
        x.save();
        x.translate(-6, 0);
        inside(half, sun);
        burn();
        x.restore();
        x.save();
        x.translate(26, 16);
        x.rotate(0.16);
        x.globalAlpha = 1;
        inside(rest, () => inside([10, -34, 150, -70, 150, 64, 16, 60], sun));
        x.restore();
        for (const [a, b, s, z] of [
          [62, -78, 11, 0.4],
          [96, -94, 7, 1.2],
          [48, 96, 12, 2],
          [88, 92, 7, 0.2],
          [18, 122, 7, 0.9],
        ]) {
          x.save();
          x.translate(a, b);
          x.rotate(z);
          solid(
            [-s, -s * 0.4, s * 0.3, -s, s, s * 0.3, -s * 0.2, s],
            lg(-s, -s, s, s, ['#fffbd8', '#ffce48', '#c8640f']),
            { w: 7, sb: 3, sx: 2, sy: 2, sw: 2, rw: 2.5 },
          );
          x.restore();
        }
      },
      front() {
        star(16, -4, 46, '#ffe27a');
        star(-54, -54, 28, '#fff0a0');
        star(92, 26, 18, '#fff0a0');
        dust(24, '#ffcf4a', '#fffdf0');
      },
    },
  };

  // The three ultimates. Same tiles, but daylight behind them and a heavy gold crown of rays as a frame.
  const daylight = (cs, n = 18) =>
    lit(() => {
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + rr(-0.05, 0.05),
          w = rr(0.05, 0.12),
          r = rr(150, 205);
        fill(
          [0, 0, Math.cos(a - w) * r, Math.sin(a - w) * r, Math.cos(a + w) * r, Math.sin(a + w) * r],
          rg(0, 0, r, cs),
        );
      }
    });
  function crownFrame(jewel) {
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8,
        p = [
          Math.cos(a - 0.09) * 128,
          Math.sin(a - 0.09) * 128,
          Math.cos(a) * 109,
          Math.sin(a) * 109,
          Math.cos(a + 0.09) * 128,
          Math.sin(a + 0.09) * 128,
        ];
      stroke(p, '#1c0a04', 6);
      fill(p, lg(p[0], p[1], p[4], p[5], ['#fff6b8', '#ffc030', '#b8500e']));
    }
    const band = () => {
      oval(0, 0, 141, 141);
      x.moveTo(125, 0);
      oval(0, 0, 125, 125, 0, true);
    };
    x.beginPath();
    band();
    x.fillStyle = lg(-110, -110, 100, 110, ['#fffbd8', '#ffd24a', '#d87a18', '#8a3e0e', '#ffc23c']);
    x.fill('evenodd');
    stroke(() => oval(0, 0, 125, 125), '#1c0a04', 4);
    stroke(() => oval(0, 0, 141, 141), '#1c0a04', 5);
    stroke(() => x.ellipse(0, 0, 136, 136, 0, 2.7, 5.1), '#ffffff', 3.4);
    stroke(() => x.ellipse(0, 0, 129, 129, 0, 0.1, 1.7), '#fff0a8', 2.4);
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 - Math.PI / 2;
      gem(Math.cos(a) * 131, Math.sin(a) * 131, 12, 1, jewel, 6);
    }
  }
  // a small sun with rays, used by all three
  function sunBall(X, Y, R, n = 14) {
    x.save();
    x.translate(X, Y);
    lit(() => glow(0, 0, R * 2.3, '#ff9a20', 0.8));
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + 0.1,
        l = R * (i % 2 ? 1.42 : 1.8),
        w = 0.22,
        p = [
          Math.cos(a - w) * R * 0.95,
          Math.sin(a - w) * R * 0.95,
          Math.cos(a) * l,
          Math.sin(a) * l,
          Math.cos(a + w) * R * 0.95,
          Math.sin(a + w) * R * 0.95,
        ];
      stroke(p, '#3a0e04', 7);
      fill(p, lg(p[0], p[1], p[4], p[5], ['#fff2a0', '#ffb024', '#d8480c']));
    }
    const D = () => oval(0, 0, R, R);
    solid(D, rg(0, 0, R * 1.05, ['#fffff0', '#ffe67a', '#ffae24', '#d8540c'], -R * 0.3, -R * 0.35), {
      w: 9,
      sb: R * 0.35,
      sx: R * 0.14,
      sy: R * 0.16,
      dark: '#7a1c04',
      dab: {
        n: 60,
        c: ['#fffce0', '#ffe27a', '#e0701c'],
        x0: -R,
        x1: R,
        y0: -R,
        y1: R,
        l: R * 0.35,
        w: 3,
        a: (a, b) => Math.atan2(b, a) + Math.PI / 2,
      },
    });
    stroke(() => oval(0, 0, R * 0.72, R * 0.72), '#fff6c8', 2.4);
    x.restore();
  }
  Object.assign(ART, {
    'wrath-0': {
      c: ['#ff8a2c', '#7a1c06'],
      back() {
        daylight(['#ff8a3090', '#e0500c50', '#b0200800'], 12);
        for (const p of [
          [-150, -120, -90, -70, -40, -30, 30, 40],
          [-60, -150, -10, -90, 30, -50, 70, 10],
        ])
          streak(p, 20, '#ff5a14', '#ffe8a0', 0.8);
      },
      item() {
        for (const [a, b, k] of [[70, -80, 0.3]]) {
          streak([a - 70, b - 80, a - 50, b - 56, a - 24, b - 28, a, b], 22 * k * 2, '#ff6a14', '#fff0b0');
          sunBall(a, b, 46 * k * 1.35, 10);
        }
        for (const [w, c] of [
          [96, '#c8280a'],
          [66, '#ff6a14'],
          [38, '#ffc030'],
          [16, '#fff6c8'],
        ])
          taper(bez([-128, -134, -96, -84, -50, -34, 22, 34]), w, c, 0.86);
        sunBall(18, 24, 60, 16);
        // the roofs of the city below it
        const roofs = [
          -150, 150, -150, 84, -104, 84, -92, 68, -78, 84, -58, 84, -58, 72, -34, 72, -34, 90, -6, 90, 6, 76,
          20, 90, 44, 90, 44, 74, 70, 74, 70, 88, 88, 88, 100, 70, 112, 88, 150, 88, 150, 150,
        ];
        lit(() => glow(20, 84, 100, '#ff7a1c', 0.7));
        fill(roofs, '#160408');
        stroke(
          () => {
            for (let i = 2; i < roofs.length - 2; i += 2) x.lineTo(roofs[i], roofs[i + 1]);
          },
          '#ff9a3c',
          3.4,
        );
      },
      front() {
        star(-2, 4, 44, '#fff0a0');
        dust(26, '#ff7a1c', '#fff3c0', 30, 110);
      },
      jewel: ['#ffd0b0', '#ff6a2c', '#c02a08', '#5a0c04'],
    },
    'wrath-1': {
      c: ['#ffb03a', '#8a2408'],
      back() {
        daylight(['#ffb850b0', '#e0601850', '#a0280800'], 12);
        for (const p of [
          [-150, 96, -60, 60, 60, 60, 150, 96],
          [-140, 60, -70, 100, 70, 100, 140, 60],
        ])
          streak(p, 14, '#ff6a1c', '#fff0b0', 0.8);
      },
      item() {
        sunBall(0, -62, 36, 16);
        for (const [r, c, w] of [
          [104, '#d8480c', 11],
          [104, '#ffd060', 4.5],
          [72, '#ff7a1c', 9],
          [72, '#fff3b0', 3.6],
          [40, '#fff6c8', 4],
        ])
          stroke(() => oval(0, 78, r, r * 0.3), c, w);
        for (const p of [
          [0, 78, -40, 92, -62, 84, -96, 104],
          [0, 78, 34, 96, 58, 86, 92, 108],
          [0, 78, -8, 100, 10, 112, 2, 132],
        ]) {
          taper(bez(p), 14, '#1c0604', 0.1);
          taper(bez(p), 6, '#ff8a24', 0.1);
          taper(bez(p), 2.4, '#fff6c8', 0.1);
        }
        // the sword of judgement, point down
        lit(() => {
          glow(0, 10, 110, '#ffb040', 0.7);
          glow(0, 78, 70, '#fff0b0', 0.9);
        });
        const blade = [-19, -46, 19, -46, 17, 48, 0, 84, -17, 48];
        solid(blade, lg(-19, 0, 19, 0, ['#ffffff', '#fff3c0', '#ffc24a', '#c8600e']), {
          w: 12,
          sb: 9,
          sx: 5,
          sy: 2,
          sw: 4,
          dark: '#8a2c06',
          dab: {
            n: 40,
            c: ['#ffffff', '#ffe9a0', '#e08a2c'],
            x0: -19,
            x1: 19,
            y0: -46,
            y1: 80,
            l: 22,
            w: 2,
            a: 1.57,
          },
        });
        fill([-3.4, -40, 3.4, -40, 2, 58, -2, 58], '#ffffff');
        solid(() => x.roundRect(-9, -100, 18, 48, 6), lg(-9, 0, 9, 0, ['#ffb070', '#a02c10', '#4a0c08']), {
          w: 10,
          sb: 5,
          sx: 3,
          sy: 2,
          sw: 3,
        });
        for (const y of [-90, -78, -66]) fill([-9, y, 9, y - 5, 9, y - 1, -9, y + 4], '#ffd060');
        solid(
          () => {
            x.moveTo(-60, -62);
            x.quadraticCurveTo(-30, -54, 0, -58);
            x.quadraticCurveTo(30, -54, 60, -62);
            x.lineTo(56, -40);
            x.quadraticCurveTo(28, -34, 0, -36);
            x.quadraticCurveTo(-28, -34, -56, -40);
            x.closePath();
          },
          gold(-50, -64, 40, -34),
          { w: 11, sb: 8, sx: 3, sy: 6, sw: 4 },
        );
        gem(0, -48, 14, 1, ['#ffe0c0', '#ff5a2c', '#c01c08', '#5a0804'], 8);
      },
      front() {
        star(0, 80, 60, '#fff0a0');
        star(-12, -20, 24, '#ffffff');
        dust(22, '#ffb03a', '#fffbe0', 40, 112);
      },
      jewel: ['#ffe0c0', '#ff4a2c', '#b01808', '#4c0604'],
    },
    'wrath-2': {
      c: ['#7de8a8', '#0f5a40'],
      back() {
        daylight(['#8af0b0a0', '#2aa87048', '#0a604000'], 14);
      },
      item() {
        lit(() => glow(0, 0, 130, '#fff0b0', 0.6));
        // a ring of light arrows flies out of a rising sun
        const arrow = (a, r0, r1, k) => {
          x.save();
          x.rotate(a);
          const head = [r1 - 22 * k, -11 * k, r1 + 6 * k, 0, r1 - 22 * k, 11 * k, r1 - 15 * k, 0];
          for (const [c, w] of [
            ['#0a2a1c', 9 * k],
            ['#f0bd5a', 5 * k],
            ['#fffdf4', 2.4 * k],
          ])
            stroke(
              () => {
                x.moveTo(r0, 0);
                x.lineTo(r1 - 12 * k, 0);
              },
              c,
              w,
            );
          for (const d of [-1, 1]) {
            const v = [
              r0 - 4 * k,
              d * 11 * k,
              r0 + 15 * k,
              d * 2 * k,
              r0 + 22 * k,
              d * 2 * k,
              r0 + 8 * k,
              d * 11 * k,
            ];
            stroke(v, '#0a2a1c', 5 * k);
            fill(v, d < 0 ? '#d8ffe0' : '#58d89a');
          }
          stroke(head, '#0a2a1c', 7 * k);
          fill(head, lg(r1 - 20, -10, r1 - 10, 10, ['#ffffff', '#fff3c0', '#f0a830']));
          x.restore();
        };
        for (let i = 0; i < 8; i++) arrow(-Math.PI / 2 + (i * TAU) / 8, 50, 110, 1.6);
        stroke(() => oval(0, 0, 72, 72), '#0a2a1c60', 7);
        stroke(() => oval(0, 0, 72, 72), '#eaffd8a0', 2.4);
        sunBall(0, 0, 36, 12);
      },
      front() {
        star(0, -2, 44, '#fffbe0');
        star(0, -92, 20, '#e8ffd8');
        star(76, -40, 16, '#e8ffd8');
        star(-76, 46, 16, '#e8ffd8');
        dust(20, '#7de8a8', '#fffff0', 46, 112);
      },
      jewel: ['#e8ffd8', '#58e0a0', '#12805a', '#063a28'],
    },
  });

  // ---------------------------------------------------------------- baking and handing out
  const baked = new Map(),
    items = new Map(),
    waiting = new Set(),
    sheets = {};
  function canvas(w, h = w) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function paintInto(c, f) {
    const old = x;
    x = c.getContext('2d');
    q = 7919;
    try {
      x.save();
      x.lineCap = 'round';
      x.lineJoin = 'round';
      x.translate(B / 2, B / 2);
      f();
      x.restore();
    } finally {
      x = old;
    }
    return c;
  }
  const heroReady = () => typeof wardrobe !== 'undefined' && !!wardrobe.regalia;
  const tiled = (a, f) => {
    const o = paintInto(canvas(B), f);
    return paintInto(canvas(B), () => {
      tile(...a.c);
      a.back();
      x.save();
      x.shadowColor = a.c[0];
      x.shadowBlur = 30;
      x.drawImage(o, -B / 2, -B / 2);
      x.shadowBlur = 9;
      x.drawImage(o, -B / 2, -B / 2);
      x.restore();
      a.front();
      vignette();
      if (a.jewel) crownFrame(a.jewel);
    });
  };
  function bake(id, cls = 0) {
    const a = ART[id],
      k = a.live ? id + cls : id;
    let c = baked.get(k);
    if (c && (!a.live || c.hero === heroReady())) return c;
    c = tiled(a, () => charmPic(id));
    c.hero = heroReady();
    baked.set(k, c);
    return c;
  }
  // The object alone, no tile: for loot on the street, the bag and the charm beside a hero.
  const charmed = () => {
    const s = sheet('charm');
    return !!(s?.complete && s.naturalWidth);
  };
  const charmPic = id => {
    const i = CHARMS.indexOf(id),
      z = 256;
    x.imageSmoothingQuality = 'high';
    x.drawImage(sheet('charm'), (i % 3) * z, Math.floor(i / 3) * z, z, z, -135, -135, 270, 270);
  };
  function item(id) {
    if (!CHARMS.includes(id) || !charmed()) return null;
    let c = items.get(id);
    if (!c) {
      c = paintInto(canvas(B), () => charmPic(id));
      items.set(id, c);
    }
    return c || null;
  }
  function sheet(n) {
    const k = n === 'charm' ? 'charms' : n >= 200 ? 'sigils-new' : n >= 100 ? 'sigils-extra' : 'sigils';
    let s = sheets[k];
    if (!s && typeof Image !== 'undefined') {
      s = sheets[k] = new Image();
      s.onload = refresh;
      s.src = k + '.webp';
    }
    return s;
  }
  // Draws an icon over a whole canvas. False means: a picture is still loading.
  function paint(c, id, cls = 0) {
    const y = c.getContext('2d'),
      w = c.width;
    y.clearRect(0, 0, w, w);
    y.imageSmoothingEnabled = true;
    y.imageSmoothingQuality = 'high';
    const n = HIS[id];
    if (n !== undefined) {
      const s = sheet(n);
      if (!s?.complete || !s.naturalWidth) return false;
      const m = n % 100,
        cols = n >= 200 ? 4 : n >= 100 ? 3 : 6,
        z = s.naturalWidth / cols;
      y.drawImage(s, (m % cols) * z + 0.5, Math.floor(m / cols) * z + 0.5, z - 1, z - 1, 0, 0, w, w);
      return true;
    }
    if (!ART[id]) return true;
    if (!charmed()) return false;
    y.drawImage(bake(id, cls), 0, 0, w, w);
    return true;
  }
  // Pictures still loading are repainted in place as soon as they arrive.
  function refresh() {
    for (const o of waiting) {
      const c = o.ref.deref ? o.ref.deref() : o.ref;
      if (!c || paint(c, o.id, o.cls)) waiting.delete(o);
    }
  }
  let timer = 0;
  function poll() {
    timer ||= setInterval(() => {
      refresh();
      if (!waiting.size) {
        clearInterval(timer);
        timer = 0;
      }
    }, 300);
  }
  const has = id => HIS[id] !== undefined || CHARMS.includes(id);
  // Every call returns a new canvas, so one icon can be shown in several places at once.
  function icon(id, size = 44, cls = 0) {
    const c = canvas(
      Math.max(8, Math.min(B, Math.round(size * Math.min(3, Math.max(2, window.devicePixelRatio || 1))))),
    );
    c.style.width = c.style.height = size + 'px';
    c.setAttribute('aria-hidden', 'true');
    c.className = 'runeart';
    if (has(id) && !paint(c, id, cls)) {
      waiting.add({ ref: typeof WeakRef !== 'undefined' ? new WeakRef(c) : c, id, cls });
      poll();
    }
    return c;
  }
  // The same icon as a string for innerHTML. His own sigils use his sheet exactly like play.js does.
  const made = new Map();
  let css = null;
  function rule(k) {
    const [id, cls] = k.split('.');
    let u = '';
    const get = c => {
      const o = canvas(168);
      const y = o.getContext('2d');
      y.imageSmoothingQuality = 'high';
      y.drawImage(c, 0, 0, 168, 168);
      return o.toDataURL('image/png');
    };
    try {
      u = get(bake(id, +cls));
    } catch {
      u = get(tiled(ART[id], () => {}));
    } // straight from disk the browser may not read his sheet back
    made.set(
      k,
      '.sigil.ra-' + id + (ART[id].live ? '-' + cls : '') + '{background:url(' + u + ') center/100% 100%}',
    );
    css ??= document.head.appendChild(document.createElement('style'));
    css.textContent = [...made.values()].join('');
  }
  function html(id) {
    const n = HIS[id];
    if (n !== undefined) {
      const m = n % 100,
        k = n >= 200 ? 2 : n >= 100 ? 1 : 0,
        at = [
          [6, 20, 20],
          [3, 50, 100],
          [4, 100 / 3, 100],
        ][k];
      return (
        '<i class="sigil' +
        ['', ' sigil-extra', ' sigil-new'][k] +
        '" aria-hidden="true" style="background-position:' +
        (m % at[0]) * at[1] +
        '% ' +
        Math.floor(m / at[0]) * at[2] +
        '%"></i>'
      );
    }
    if (!has(id)) return '';
    if (!made.has(id + '.0')) {
      if (charmed()) rule(id + '.0');
      else {
        const wait = setInterval(() => {
          if (charmed()) {
            clearInterval(wait);
            if (!made.has(id + '.0')) rule(id + '.0');
          }
        }, 300);
      }
    }
    return '<i class="sigil ra-' + id + '" aria-hidden="true"></i>';
  }
  // Is the picture complete, or is his sheet still loading?
  const ready = id => {
    const n = HIS[id];
    if (n === undefined) return charmed();
    const s = sheet(n);
    return !!(s?.complete && s.naturalWidth);
  };
  return {
    forget() {
      baked.clear();
      items.clear();
    },
    icon,
    has,
    html,
    item,
    paint,
    ready,
    ids: () => [...Object.keys(HIS), ...Object.keys(ART)],
    painted: Object.keys(ART),
  };
})();
