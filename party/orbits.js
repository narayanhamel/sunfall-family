// ORBITS v56: the swirls of light that come out of a hero, and the pieces that circle him. Made by ChatGPT (SUNFALL-Claude-Handoff, 31 December), fitted to the game by Claude.
// Looks only. Seconds, origin at the feet. The shading on the armour is not used: it blurs the hero and costs the most.
(function (root) {
  'use strict';
  const ids = Object.freeze(['none', 'shard', 'moth', 'flame', 'ruby', 'comet']);
  const dyes = Object.freeze({
    ruby: ['Bloodglass', '#ff4963', '#871635', '#ffe0d8'],
    ice: ['Glacier', '#7adfff', '#2366bb', '#f4ffff'],
    sun: ['Honeyfire', '#ffb544', '#b74419', '#fff9bd'],
    jade: ['Sea glass', '#48e6af', '#087c78', '#defff1'],
    iris: ['Amethyst', '#ba8bff', '#6436bb', '#ffecff'],
    pearl: ['Moon pearl', '#eeeaff', '#877da9', '#ffffff'],
    rose: ['Dawn rose', '#ff988d', '#c2456b', '#fff7db'],
    teal: ['Peacock', '#27d4dc', '#1c5598', '#d3ffed'],
    // New for the three level sets, and three that only light can buy.
    lantern: ['Lantern', '#ff9a3d', '#22605f', '#fff0c2'],
    leaf: ['Sunleaf', '#a4e34a', '#3c7a1f', '#fbffd0'],
    petal: ['Blossom', '#ff9fd6', '#934a92', '#fff2fb'],
    midnight: ['Midnight', '#5a68ff', '#12163c', '#dfe4ff'],
    whitegold: ['White gold', '#fff0bd', '#a88742', '#ffffff'],
  });
  const match = {
    deathless: 'ruby',
    frost: 'ice',
    forged: 'sun',
    dawn: 'rose',
    eternal: 'pearl',
    prince: 'teal',
    godslayer: 'iris',
    torchbearer: 'lantern',
    sunborn: 'leaf',
    daystar: 'petal',
  };
  const hues = Object.freeze({
    gold: '#ffd263',
    rose: '#ff4f86',
    jade: '#2fd07a',
    azure: '#2f9dff',
    ember: '#ff5222',
    pearl: '#ccd5ff',
    white: '#ffefbc',
    prism: '#ffcaff',
  });
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function tint(img, w, h, hex, isFire) {
    const el = document.createElement('canvas');
    el.width = w * 9;
    el.height = h * 8;
    const ctx = el.getContext('2d');
    ctx.drawImage(img, 0, 0, el.width, el.height);
    const data = ctx.getImageData(0, 0, el.width, el.height),
      a = data.data,
      base = rgb(hex);
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      const u = (a[i + 1] + a[i + 2]) / 510,
        white = Math.max(0, Math.min(1, (u - (isFire ? 0.37 : 0.43)) * 1.68));
      for (let k = 0; k < 3; k++) a[i + k] = base[k] * Math.min(1, 0.68 + u) * (1 - white) + 255 * white;
    }
    ctx.putImageData(data, 0, 0);
    return el;
  }
  async function load(base, options = {}) {
    const read = async name => {
      const img = new Image();
      img.src = new URL(name, new URL(base, document.baseURI)).href;
      await img.decode();
      return img;
    };
    const [light, fire] = await Promise.all([read('orbit-light.webp'), read('orbit-fire.webp')]);
    return create({ light, fire }, options);
  }
  function create({ light, fire }, { size = 160 } = {}) {
    if (light.width !== 648 || light.height !== 960 || fire.width !== 576 || fire.height !== 896)
      throw Error('Incorrect SUNFALL atlas dimensions');
    const N = [96, 160, 320, 640].includes(size) ? size : 160;
    const canvas = () => {
      const el = document.createElement('canvas');
      el.width = el.height = N;
      return el;
    };
    const pose = canvas(),
      mask = canvas(),
      actor = pose.getContext('2d'),
      m = mask.getContext('2d');
    // Generate shared small colour variants once, outside the draw loop.
    const colours = { gold: light },
      flames = {};
    const swirl = id => (colours[id] ??= tint(light, 54, 90, hues[id], false)),
      burn = id => (flames[id] ??= tint(fire, 48, 84, dyes[id][1], true));
    // One small picture per colour for every spark, instead of a new gradient each time.
    const glows = {};
    function glow(hue) {
      if (glows[hue]) return glows[hue];
      const el = document.createElement('canvas');
      el.width = el.height = 64;
      const k = el.getContext('2d'),
        q = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, hue + 'bb');
      q.addColorStop(0.28, hue + '42');
      q.addColorStop(0.63, hue + '0c');
      q.addColorStop(1, hue + '00');
      k.fillStyle = q;
      k.fillRect(0, 0, 64, 64);
      return (glows[hue] = el);
    }
    // A spark is a glow with a small star on it. Both are kept together as one picture per colour, in the size it is shown at.
    const stars = {},
      SIZES = [10, 16, 24, 40, 64, 110, 190];
    function star(hue, px) {
      let i = 0;
      while (i < SIZES.length - 1 && SIZES[i] < px) i++;
      const key = hue + i;
      if (stars[key]) return stars[key];
      const n = SIZES[i],
        el = document.createElement('canvas');
      el.width = el.height = n;
      const k = el.getContext('2d'),
        r = n / 10;
      k.translate(n / 2, n / 2);
      k.drawImage(glow(hue), -n / 2, -n / 2, n, n);
      k.fillStyle = '#fffae5';
      k.beginPath();
      for (let j = 0; j < 8; j++) {
        const v = j % 2 ? 0.24 * r : r;
        k.lineTo(Math.cos((j * Math.PI) / 4) * v, Math.sin((j * Math.PI) / 4) * v * 1.55);
      }
      k.fill();
      return (stars[key] = el);
    }
    function draw(c, t, o, paint) {
      // lite: 0 everything, 1 fewer sparks, 2 only what tells who he is. Set by art.js from the quality of the device.
      const lite = o.lite | 0,
        B = c.getTransform?.();
      const tone = Object.hasOwn(hues, o.hue) ? o.hue : 'gold';
      const auto =
        (Object.hasOwn(match, o.outfit) ? match[o.outfit] : null) ||
        ['ice', 'sun', 'jade'][o.classId] ||
        'sun';
      const dye = o.dye === 'auto' ? auto : Object.hasOwn(dyes, o.dye) ? o.dye : null;
      const rainbow = o.dye === 'prism' ? ['ruby', 'sun', 'ice'] : null;
      let pal, primary, dark, lit, flameTex;
      const colour = id => {
        pal = dyes[id];
        primary = pal?.[1];
        dark = pal?.[2];
        lit = pal?.[3];
        flameTex = id && piece === 'flame' ? burn(id) : fire;
      };
      let seq = 0;
      const prism = ['rose', 'azure', 'jade', 'pearl', 'ember'];
      const accent = hues[tone];
      const { sin, cos, PI: pi } = Math,
        fract = x => x - Math.floor(x);
      const strength = Number.isFinite(o.strength) ? Math.max(0, Math.min(1, o.strength)) : 0;
      const piece = o.radiant && !o.guardActive && ids.includes(o.piece) ? o.piece : 'none';
      const count = o.count === 2 ? 2 : 3,
        trails = o.trails !== false,
        reflect = o.reflections === true;
      const opacity = c.globalAlpha,
        cap = c.lineCap;
      colour(dye);
      c.save();
      try {
        if (!strength && piece === 'none') {
          paint(c);
          return;
        }
        // Where we are inside the picture: the matrix of the hero, and of the piece being drawn. Placing a picture by hand
        // saves a save, two moves and a restore for each of the hundreds of small pictures.
        const M = B ? [B.a, B.b, B.c, B.d, B.e, B.f] : null,
          base = M && M.slice(),
          unit = M ? Math.hypot(M[0], M[1]) : 1;
        const moved = (x, y, r, q) => {
          // translate, scale and rotate the piece
          const m = base,
            co = cos(r) * q,
            si = sin(r) * q;
          M[4] = m[0] * x + m[2] * y + m[4];
          M[5] = m[1] * x + m[3] * y + m[5];
          M[0] = m[0] * co + m[2] * si;
          M[1] = m[1] * co + m[3] * si;
          M[2] = m[2] * co - m[0] * si;
          M[3] = m[3] * co - m[1] * si;
        };
        const home = () => {
          for (let i = 0; i < 6; i++) M[i] = base[i];
        };
        function plume(tex, x, y, w, h, ang, time, a) {
          const k = Math.floor(fract(time) * 72),
            key = tone === 'prism' ? prism[seq++ % 5] : tone;
          if (a < 0.012) return;
          if (tex === light) tex = key === 'gold' ? light : swirl(key);
          const u = tex.width / 9,
            v = tex.height / 8;
          if (M) {
            const co = cos(ang),
              si = sin(ang);
            c.globalAlpha = opacity * a;
            c.setTransform(
              M[0] * co + M[2] * si,
              M[1] * co + M[3] * si,
              M[2] * co - M[0] * si,
              M[3] * co - M[1] * si,
              M[0] * x + M[2] * y + M[4],
              M[1] * x + M[3] * y + M[5],
            );
            c.drawImage(tex, (k % 9) * u, Math.floor(k / 9) * v, u, v, -w / 2, -h, w, h);
            c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
            c.globalAlpha = opacity;
            return;
          }
          c.save();
          c.globalAlpha = opacity * a;
          c.translate(x, y);
          c.rotate(ang);
          c.drawImage(tex, (k % 9) * u, Math.floor(k / 9) * v, u, v, -w / 2, -h, w, h);
          c.restore();
        }
        function spark(x, y, r, a, hue) {
          if (a < 0.015) return;
          if (M) {
            c.globalAlpha = opacity * a;
            c.drawImage(star(hue, 10 * r * unit), x - 5 * r, y - 5 * r, 10 * r, 10 * r);
            c.globalAlpha = opacity;
            return;
          }
          c.save();
          c.translate(x, y);
          c.globalAlpha = opacity * a;
          c.drawImage(glow(hue), -5 * r, -5 * r, 10 * r, 10 * r);
          c.fillStyle = '#fffae5';
          c.beginPath();
          for (let j = 0; j < 8; j++) {
            const v = j % 2 ? 0.24 * r : r;
            c.lineTo(cos((j * pi) / 4) * v, sin((j * pi) / 4) * v * 1.55);
          }
          c.fill();
          c.restore();
        }
        const active = strength > 0;
        if (active)
          for (let d of [-1, 1]) {
            const p = t + d * 3.1;
            {
              for (let j = 0; j < 3; j += lite > 1 ? 3 : 1) {
                const u = fract(t * 0.184 + j / 3 + d * 0.12);
                plume(
                  light,
                  d * (10 + 7 * sin(pi * u)),
                  3 - u * 26,
                  20 + 6 * sin(3 * u),
                  strength * (29 + 10 * u),
                  d * (0.41 - 0.75 * u),
                  p / 4.15 + j * 0.31,
                  0.72 * Math.sin(pi * u) ** 0.85,
                );
              }
            }
          }
        if (active) wind(false);
        pass(false);
        // Paint the actual pose once. Never read or light the world framebuffer.
        if (active && reflect) {
          actor.setTransform(1, 0, 0, 1, 0, 0);
          actor.clearRect(0, 0, N, N);
          actor.save();
          actor.setTransform(N / 80, 0, 0, N / 80, N / 2, N * 0.75);
          try {
            paint(actor);
          } finally {
            actor.restore();
          }
          c.drawImage(pose, -40, -60, 80, 80);
        } else {
          c.save();
          try {
            paint(c);
          } finally {
            c.restore();
          }
        }
        if (active && reflect) {
          m.globalCompositeOperation = 'source-over';
          m.clearRect(0, 0, N, N);
          m.drawImage(pose, 0, 0);
          // Cut away the interior using shifted copies of this frame's alpha.
          m.globalCompositeOperation = 'destination-out';
          for (let d of [-1, 1]) {
            m.save();
            m.beginPath();
            m.rect(d < 0 ? 0 : N / 2, 0, N / 2, N);
            m.clip();
            m.globalAlpha = 0.77;
            m.drawImage(pose, -d * N * 0.017, 0);
            m.globalAlpha = 0.58;
            m.drawImage(pose, -d * N * 0.045, 0);
            m.restore();
          }
          m.globalCompositeOperation = 'source-in';
          const g = m.createLinearGradient(0, N * 0.203125, 0, N * 0.765625);
          for (let j = 0; j <= 16; j++) {
            const v = j / 16,
              f = 0.09 + 0.58 * (0.5 + 0.5 * cos(v * 9 + t * 2.6)) ** 2;
            const hue =
              tone === 'gold'
                ? [255, 204, 99]
                : tone === 'prism'
                  ? [0, 1, 2].map(k => Math.round(166 + 89 * cos(v * 5 + t - k * 2.094)))
                  : rgb(accent);
            g.addColorStop(v, 'rgba(' + hue.join(',') + ',' + f * strength + ')');
          }
          m.fillStyle = g;
          m.fillRect(0, 0, N, N);
          c.save();
          c.globalCompositeOperation = 'screen';
          c.drawImage(mask, -40, -60, 80, 80);
          c.restore();
        }
        // v57: strands that wind around him while they rise. Far half behind him, near half in front, and they fade over at his sides.
        // In front they lie around him like a sash, below the chin, so the face is always free.
        function wind(near) {
          for (let i = 0; i < 6; i += lite > 1 ? 3 : 1) {
            const u = fract(t * 0.15 + i / 6),
              a = i * 2.4 + t * 0.5 + u * 4.4,
              z = sin(a),
              side = Math.abs(cos(a));
            let k = Math.max(0, Math.min(1, 0.5 + (near ? z : -z) * 1.6));
            k *= k * (3 - 2 * k);
            if (k < 0.02) continue;
            const x = (15.5 - 2 * u) * cos(a),
              life = sin(pi * u) ** 0.6;
            if (!near) {
              plume(
                light,
                x,
                4.5 - 23 * u,
                15,
                strength * (25 + 8 * sin(pi * u)),
                0.55 * z * (0.35 + 0.65 * (1 - side)) + 0.22 * cos(a),
                t / 3.4 + i * 0.37,
                k * 0.8 * life,
              );
              continue;
            }
            // It trails the way it came from, lying around him, and rises a little.
            const y = 3.5 - 12 * u,
              lean = 1.2 - 0.75 * side ** 4,
              h = (0.55 + 0.45 * strength) * (27 - 5 * side);
            const tilt = lean * (cos(a) < -0.75 ? 0.35 : 1),
              from = x * 0.8 - 0.52 * h * sin(tilt);
            plume(light, from, y, 15, h, tilt, t / 3.4 + i * 0.37, k * life);
            if (lite < 2)
              plume(light, from + 1, y + 1, 9, h * 0.86, tilt * 1.05, t / 2.7 + i * 0.61, k * life);
          }
        }
        if (active) {
          wind(true);
          for (let d of [-1, 1]) {
            const p = t + d * 1.72;
            {
              const f = fract(p * 0.24);
              plume(
                light,
                d * (14 + 2 * sin(5 * f)),
                1 - f * 26,
                14,
                23 * strength,
                d * (0.32 - 0.46 * f),
                p / 3.3,
                0.91 * sin(pi * f),
              );
              if (lite > 1) continue;
              const u = fract(p * 0.22);
              plume(light, d * (-6 + 22 * u), -2 - 9 * u, 7, 15, d * 1.1, p / 3.5, 0.87 * sin(pi * u));
            }
          }
          for (let j = 0; j < 25; j += lite > 1 ? 7 : lite ? 2 : 1) {
            const q = fract(j * 0.381966),
              u = fract(j * 0.727 + t * (0.16 + 0.13 * q) * 1),
              d = j % 2 ? 1 : -1;
            let x = d * (11 + q * 10 + 4 * sin(5 * u + j)),
              y = -u * (48 + 8 * q) * strength;
            spark(
              x,
              y,
              0.18 + q * q * 0.76,
              sin(pi * u) * (0.61 + 0.38 * cos(j + 5 * t)),
              tone === 'prism' ? hues[prism[j % 5]] : accent,
            );
          }
        }
        function pass(near) {
          if (piece === 'none') return;
          for (let i = 0; i < count; i++) {
            if (rainbow) colour(rainbow[i % 3]);
            const shift = (i * 2 * pi) / count,
              phase = t * 1.16 + shift + 0.13 * sin(t * 1.77 + shift);
            const path = a => {
              const z = sin(a),
                x = 24.2 * cos(a),
                y = -19 + 14.2 * z + cos(a) * (3.1 + 2.6 * sin(0.83 * t)) + 1.1 * sin(3 * a + t);
              return { x, y, z };
            };
            const { x, y, z } = path(phase),
              r = 0.89 + 0.17 * z;
            const hue =
              primary ||
              { shard: '#7adfff', moth: '#ffd473', comet: '#96eaff', ruby: '#ff3353', flame: '#ff7129' }[
                piece
              ];
            if (trails)
              for (let j = 14; j >= 1; j--) {
                let f = j / 15,
                  a = path(phase - f * 0.58);
                if (a.z >= 0 !== near) continue;
                const b = path(phase - ((j - 1) / 15) * 0.58);
                c.globalAlpha = opacity * 0.68 * (1 - f) ** 1.4;
                c.strokeStyle = hue;
                c.lineCap = 'round';
                c.lineWidth = (piece === 'comet' ? 1.34 : 0.48) * (1 - f) + 0.06;
                c.beginPath();
                c.moveTo(a.x, a.y);
                c.lineTo(b.x, b.y);
                c.stroke();
                c.lineCap = cap;
                c.globalAlpha = opacity;
                if (j % 4 === 0) spark(a.x, a.y + sin(7 * t + i + j) * 1.8, 0.33, (1 - f) * 0.94, hue);
              }
            if (z >= 0 !== near) continue;
            c.save();
            c.translate(x, y);
            c.scale(r, r);
            if (M) moved(x, y, 0, r);
            function face(col, ...v) {
              c.beginPath();
              for (let j = 0; j < v.length; j += 2) c.lineTo(v[j], v[j + 1]);
              c.closePath();
              c.fillStyle = col;
              c.fill();
            }
            if (piece === 'shard') {
              const w = 2.55 * (0.76 + 0.24 * cos(t * 3 + shift));
              spark(0, 0, 1.67, 0.88, hue);
              face('#161b34', 0, -4.55, w + 0.44, 0, 0, 4.55, -w - 0.44, 0);
              face(dark || '#2263a2', 0, -3.95, w, 0, 0, 3.95, -w, 0);
              face(hue, 0, -3.95, w, 0, 0, 2.4, -w, 0);
              face(lit || '#efffff', 0, -3.95, 0.32, 0, -w, 0);
            } else if (piece === 'flame') {
              c.rotate(0.47 * z);
              if (M) moved(x, y, 0.47 * z, r);
              plume(flameTex, 0, 2.9, 8.4, 12.4, 0.04, t / 1.82 + i * 0.37, 1);
              plume(flameTex, 1.1, 2.4, 4.1, 7, 0.21, t / 1.5 + i * 0.6, 0.9);
              spark(0, 0, 0.85, 0.98, hue);
            } else if (piece === 'moth') {
              c.rotate(0.32 * cos(phase) + 0.25 * sin(t * 3 + i));
              const flap = 0.16 + 0.84 * (0.5 + 0.5 * cos(t * 10 + i * 2)) ** 0.67;
              for (let d of [-1, 1]) {
                c.save();
                c.scale(d * flap, 1);
                face(dark || '#6a391c', 0, 1, 0.6, -1.7, 4.8, -3.3, 3.8, -0.4, 2.1, 0.3, 3.3, 1.3, 1.5, 3.2);
                face(
                  primary || '#ffbf43',
                  0,
                  0.3,
                  0.85,
                  -1.4,
                  4.5,
                  -3,
                  3.44,
                  -0.64,
                  1,
                  0.65,
                  2.91,
                  1.36,
                  1.55,
                  2.75,
                );
                face(lit || '#fff7c0', 0, 0, 0.8, -1.4, 4.4, -3, 2, -1.05);
                c.restore();
              }
              spark(0, 0, 1.22, 1, hue);
            } else if (piece === 'ruby') {
              const a = 3 * t + shift,
                split = (0.5 + 0.5 * sin(a)) ** 4;
              c.rotate(0.45 * sin(phase) + 0.15 * sin(a));
              c.scale(0.66 + 0.34 * Math.abs(cos(a)), 1);
              for (let d of [-1, 1]) {
                c.save();
                c.scale(d, d);
                c.translate(0.35 * split, -1.3 * split);
                face(dark || '#510d34', -3, 0, 0.3, -4.1, 3, 0);
                face(primary || '#e81747', -2.7, -0.14, 0.28, -3.71, 2.67, -0.14);
                face(lit || '#ff91a0', -2.6, -0.2, 0.3, -3.69, 0.13, -0.78);
                face(dark || '#9e123e', 0.3, -3.69, 2.65, -0.19, 0.13, -0.78);
                c.restore();
              }
              spark(0, 0, 0.72 + 0.45 * split, 0.94, hue);
            } else {
              c.rotate(Math.atan2(14 * cos(phase), -24 * z));
              spark(0, 0, 1.76, 1, hue);
              face(primary || '#62d6ff', -3, 0, 0.3, -1.77, 2.4, 0, 0.3, 1.77);
              face(lit || '#f7ffff', -1.6, 0, 0.6, -1.2, 2, 0, 0.4, 0.6);
              for (let d of [-1, 1]) spark(-2.2, d * (1.9 + 0.67 * sin(t * 5 + i)), 0.66, 0.94, hue);
            }
            c.restore();
            if (M) home();
          }
        }
        pass(true);
      } finally {
        c.restore();
      }
    }

    return Object.freeze({
      draw,
      forget() {
        for (const o of [stars, glows]) for (const k in o) delete o[k];
      },
    });
  }
  root.SunfallOrbits = Object.freeze({ ids, hues, dyes, match, load, create });
  // The game side. Until the pictures are there, or if they never come, heroes are drawn as always.
  let kit = null;
  root.ORBITS = Object.freeze({
    dyes,
    match,
    get ready() {
      return !!kit;
    },
    forget() {
      kit?.forget();
    },
    draw(c, t, o, paint) {
      if (!kit) return paint(c);
      kit.draw(c, t, o, paint);
    },
  });
  try {
    if (typeof Image !== 'undefined' && typeof URL !== 'undefined' && document.baseURI)
      load('./', { size: 96 }).then(
        k => {
          kit = k;
        },
        e => console.warn('Orbits not loaded', e?.message),
      );
  } catch {}
})(globalThis);
