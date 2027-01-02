'use strict';
// Effects settings and the showreel: every ability cast by the real rules on dummies.
(() => {
  if (typeof SFX === 'undefined') return;
  const css = document.createElement('style');
  css.textContent = `#fxPanel{position:fixed;z-index:96;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,92vw);max-height:94vh;overflow:auto;padding:20px;border-radius:14px;background:linear-gradient(160deg,#17303cf5,#0b1520fa);border:1px solid #d9b36b66;box-shadow:0 20px 70px #000b;color:#f2ead8}
#fxPanel h3{margin:0 0 4px;font:24px Georgia,serif;color:#ffdf9c}#fxPanel p{margin:4px 0 12px;color:#b9c9d2;font-size:13px;line-height:1.45}#fxPanel h4{margin:8px 0 5px;font:600 13px system-ui;color:#ffdf9c}#fxPanel .r{display:flex;gap:6px;margin-bottom:12px}#fxPanel button{flex:1;min-height:44px;border-radius:8px}#fxPanel button[aria-pressed=true]{background:linear-gradient(#f3cd82,#d79f4c);color:#241604}
#fxReel{position:fixed;z-index:80;left:0;right:0;bottom:0;padding:14px 14px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:9px;background:linear-gradient(transparent,#060b12e0 60%)}#fxReel b{font:26px Georgia,serif;color:#ffe3a6;text-shadow:0 2px 12px #000}#fxReel small{color:#b9d3dc}#fxReel div{display:flex;gap:7px;flex-wrap:wrap;justify-content:center}#fxReel button{min-height:44px;padding:8px 15px;border-radius:8px}#fxPanel .v{display:flex;align-items:center;gap:12px;margin:0 0 12px;font-size:13px;color:#b9c9d2}#fxPanel .v input{flex:1;height:44px;accent-color:#e7b765}#fxFps{position:fixed;z-index:90;left:50%;top:calc(2px + env(safe-area-inset-top));transform:translateX(-50%);padding:2px 8px;border-radius:6px;background:#060b12c0;color:#d8f0c0;font:11px ui-monospace,monospace;pointer-events:none;white-space:nowrap;letter-spacing:0;text-transform:none}#fxFps[hidden],#fxReel[hidden],#fxPanel[hidden]{display:none}`;
  document.head.append(css);
  const el = (t, p, x) => {
      const e = document.createElement(t);
      if (x) e.textContent = x;
      p?.append(e);
      return e;
    },
    click = (p, x, f) => {
      const b = el('button', p, x);
      b.onclick = f;
      return b;
    };
  const panel = el('section', document.body);
  panel.id = 'fxPanel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Effects');
  function paint() {
    panel.replaceChildren();
    el('h3', panel, 'Settings');
    {
      const q = el('div', panel);
      q.className = 'r';
      const snd = click(q, muted ? 'Sound off' : 'Sound on', () => {
        $('audio').click();
        paint();
      });
      snd.setAttribute('aria-pressed', !muted);
      const big = !!(document.fullscreenElement || document.webkitFullscreenElement);
      click(q, big ? 'Leave fullscreen' : 'Fullscreen', () => {
        $('screenGame').click();
        panel.hidden = true;
      });
      if (typeof CALM !== 'undefined' && matchMedia('(pointer:coarse)').matches) {
        const l = el('div', panel);
        l.className = 'r';
        const b = click(l, 'Fullscreen and sideways at the start: ' + (CALM.auto() ? 'on' : 'off'), () => {
          CALM.setAuto(!CALM.auto());
          paint();
        });
        b.setAttribute('aria-pressed', CALM.auto());
      }
    }
    // One choice for how it looks, one for how many pictures a second (v63). Low is for small and weak phones.
    const choice = (title, list, now, pick, off) => {
      const h = el('h4', panel, title),
        r = el('div', panel);
      r.className = 'r';
      for (const [k, n] of list) {
        const b = click(r, n, () => {
          pick(k);
          paint();
        });
        b.setAttribute('aria-pressed', now === k);
        if (off?.(k)) b.disabled = true;
      }
      return h;
    };
    if (typeof QUALITY !== 'undefined') {
      const name = l => l[0].toUpperCase() + l.slice(1);
      choice(
        'Graphics',
        [
          ['auto', 'Auto'],
          ['high', 'High'],
          ['medium', 'Medium'],
          ['low', 'Low'],
        ],
        QUALITY.mode,
        QUALITY.set,
      );
      choice(
        'Pictures per second',
        [
          ['auto', 'Auto'],
          ['30', '30'],
          ['60', '60'],
          ['max', 'Max'],
        ],
        QUALITY.pace,
        QUALITY.setPace,
      );
      el(
        'p',
        panel,
        'Now: ' +
          name(QUALITY.level) +
          ', ' +
          (QUALITY.slow ? '30' : QUALITY.fast ? 'as many as your screen can show' : '60') +
          '. Low has smaller explosions, fewer sparks and a softer picture, for a phone that gets warm or stutters.',
      );
    }
    if (!SFX.ready) el('p', panel, 'This browser cannot run the new effects, so the classic ones are used.');
    else
      choice(
        'Effects',
        [
          ['full', 'Full'],
          ['calm', 'Calm, no shaking'],
          ...(SFX.level === 'classic' ? [['classic', 'Classic']] : []),
        ],
        SFX.level,
        k => SFX.set(k),
      );
    const q = el('div', panel);
    q.className = 'r';
    if (!playing) {
      click(q, '▶ Every spell', () => {
        panel.hidden = true;
        wake();
        reel.open();
      });
      click(q, '✦ New powers', () => {
        panel.hidden = true;
        wake();
        reel.open(NEW);
      });
      if (BUILD > 0)
        click(q, '❖ Runes', () => {
          panel.hidden = true;
          wake();
          reel.open(BUILD);
        });
    }
    if (typeof SOUND !== 'undefined') {
      const l = el('label', panel);
      l.className = 'v';
      el('span', l, 'Sound volume');
      const v = el('input', l);
      v.type = 'range';
      v.min = 0;
      v.max = 100;
      v.value = Math.round(SOUND.volume * 100);
      v.oninput = () => {
        wake();
        SOUND.set(v.value / 100);
      };
      v.onchange = () => SOUND.ui('chime');
    }
    const z = el('div', panel);
    z.className = 'r';
    const b = click(z, fps.hidden ? 'Show FPS' : 'Hide FPS', () => {
      fps.hidden = !fps.hidden;
      try {
        localStorage.setItem('sunfall.fps', fps.hidden ? '' : '1');
      } catch {}
      if (!fps.hidden) count();
      paint();
    });
    b.setAttribute('aria-pressed', !fps.hidden);
    click(z, 'Done', () => (panel.hidden = true));
    el('p', panel, 'Version ' + PATHS.VERSION);
  }
  const wake = () => {
    try {
      sound ??= new AudioContext();
      sound.resume();
    } catch {}
  };
  // Small frame counter: average over half a second, plus the worst frame and effect resolution.
  const fps = el('div', document.body);
  fps.id = 'fxFps';
  fps.hidden = true;
  try {
    fps.hidden = localStorage.getItem('sunfall.fps') !== '1';
  } catch {}
  let counting = false;
  function count() {
    if (counting) return;
    counting = true;
    let n = 0,
      a = performance.now(),
      l = a,
      w = 0,
      d = drawn;
    const f = t => {
      if (fps.hidden) {
        counting = false;
        return;
      }
      if (drawn !== d) {
        n += drawn - d;
        d = drawn;
        w = Math.max(w, t - l);
        l = t;
      }
      if (t - a >= 500) {
        fps.textContent =
          Math.round((n * 1000) / (t - a)) +
          ' fps · max ' +
          Math.round(w) +
          ' ms' +
          (SFX.on ? ' · fx ' + Math.round(SFX.stats().resc * SFX.scale * 100) + '%' : '');
        n = w = 0;
        a = t;
      }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  if (!fps.hidden) count();
  const toggle = () => {
    paint();
    panel.hidden = !panel.hidden;
  };
  click(document.querySelector('#menu nav'), '✦ Graphics and sound', toggle);
  // The old choice Light was Calm with few pixels at 30: the same thing in the new words.
  if (SFX.ready && SFX.level === 'light' && typeof QUALITY !== 'undefined') {
    SFX.set('calm');
    QUALITY.set('low');
    QUALITY.setPace('30');
  }
  click($('tools'), 'Effects', toggle).id = 'fxButton';
  $('fxButton').setAttribute('aria-label', 'Settings');

  const NEAR = new Set([
      'shieldbash',
      'cleanse',
      'frostnova',
      'warcry',
      'bloodpact',
      'radiance',
      'lifelink',
      'sprint',
      'disintegrate',
      'aegis',
    ]),
    STEP = ['From the start', '5 kills', '15 kills', 'Ascended'];
  const X = 10,
    Y = 14.5,
    B = (k, x, y) => ['book', x, y, k],
    Ru = (k, x, y, m) => ['rune', x, y, k, m];
  const steps = [
    [0, 'Spark', { fire: 1, n: 4 }],
    [0, 'Fireball', Ru(0, 13, 14.5)],
    [0, 'Great Fireball', Ru(0, 13.4, 14.5), { level: 8 }],
    [0, 'Frostbolt', Ru(4, 13, 14.5)],
    [0, 'Frost Nova', B(1, 12, 14.5), { near: 1 }],
    [0, 'Lightning', B(0, 13, 14.5)],
    [0, 'Meteor', B(2, 13.4, 14.6), { t: 2.7 }],
    [0, 'Sunbeam', [1, 14, 14.5]],
    [0, 'Sunbeam · Prism', [1, 14, 14.5], { special: 0 }],
    [0, 'Sunbeam · Echo', [1, 14, 14.5], { special: 1, t: 2.3 }],
    [0, 'Blink', B(4, 10, 17)],
    [0, 'Aegis', B(3, 11, 14.5)],
    [0, 'Mend', [2]],
    [0, 'Embers', Ru(6, 13, 14.6), { t: 3.4 }],
    [0, 'Haste', [3], { run: 1 }],
    [0, 'Rupture a wall', Ru(7, 11.5, 14.5), { wall: 1 }],
    [1, 'Cleave', { fire: 1, n: 4 }, { near: 1 }],
    [1, 'Whirl', [1, 12, 14.5], { near: 1 }],
    [1, 'Whirl · Vortex', [1, 12, 14.5], { near: 1, special: 0 }],
    [1, 'Whirl · Repulse', [1, 12, 14.5], { near: 1, special: 1 }],
    [1, 'Shield Bash', B(0, 12, 14.5), { near: 1 }],
    [1, 'Sunder', B(2, 11.8, 14.5), { near: 1, t: 2.2 }],
    [1, 'Charge', [3, 14, 14.5]],
    [1, 'Intercept', B(4, 13, 14.5)],
    [1, 'Hook', B(1, 13, 14.5)],
    [1, 'War Cry', B(3, 11, 14.5)],
    [1, 'Guard', [2], { t: 2 }],
    [2, 'Bolt', { fire: 1, n: 4 }],
    [2, 'Volley', [1, 13, 14.5]],
    [2, 'Volley · Lance', [1, 13, 14.5], { special: 0 }],
    [2, 'Volley · Barbed Fan', [1, 13, 14.5], { special: 1 }],
    [2, 'Power Shot', B(1, 13, 14.5)],
    [2, 'Pierce', B(0, 13, 14.5)],
    [2, 'Ricochet', B(2, 13, 14.5)],
    [2, 'Venom', Ru(10, 13, 14.5), { t: 2.4 }],
    [2, 'Snare', B(4, 12.2, 14.5), { t: 2, trap: 1 }],
    [2, 'Vault', B(5, 10, 18)],
    [2, 'Veil', B(3, 11, 14.5)],
    [2, 'Cleanse', Ru(5, 10, 14.5)],
    [2, 'Remedy', [2]],
    [0, 'Level up', null, { lv: 1 }],
    [0, 'Second Dawn', null, { show: () => fxAt('Second Dawn', 13, 14.5, 1.6) }],
    [
      0,
      'Cataclysm',
      null,
      {
        t: 2.4,
        show: () => {
          fxAt('', 13, 14.5, 2.2, { color: '#ff9966' });
          zoneAt('Cataclysm', 13, 14.5, 2, 0.55, 18);
        },
      },
    ],
    [
      1,
      'Worldbreaker',
      null,
      { near: 1, show: () => fxAt('Worldbreaker', X, Y, 4.5, { type: 'beam', angle: 0, life: 0.5 }) },
    ],
    [
      1,
      'Wheel of Helios',
      null,
      {
        near: 1,
        t: 3,
        show: () => {
          fxAt('', X, Y, 2.4, { type: 'arc', full: true, angle: 0, color: '#ff8559' });
          s.fields.push({
            type: 'Helios Ring',
            x: X,
            y: Y,
            z: 0,
            r: 2.45,
            start: s.time,
            next: s.time + 9,
            end: s.time + 2.2,
            id: p.id,
            born: p.born,
          });
        },
      },
    ],
    [
      2,
      'Dawnpiercer',
      null,
      { show: () => fxAt('Dawnpiercer', X, Y, 6, { type: 'beam', angle: 0, life: 0.35 }) },
    ],
    [2, 'Thornheart', null, { show: () => fxAt('Thornheart', 13, 14.5, 1.6) }],
    [1, 'Aegis of the First Sun', null, { near: 1, show: () => fxAt('First Sun', X, Y, 2.4) }],
    [
      0,
      'Ascension',
      null,
      {
        t: 3.2,
        show: () => {
          rise(1);
          fxAt('Ascension', X, Y, 3, { n: 1, life: 1.6 });
        },
      },
    ],
    [
      0,
      'Ultimate · Sunfall',
      null,
      {
        asc: 1,
        t: 4.4,
        show: () => {
          s.wraths = [
            {
              id: p.id,
              born: p.born,
              c: 0,
              x: 13.2,
              y: 14.6,
              z: 0,
              start: s.time + 0.9,
              end: s.time + 3.2,
              seed: 7,
              step: 0,
            },
          ];
          for (let i = 0; i < 7; i++)
            zoneAt(
              'Sunfall',
              13.2 + (i ? Math.cos(i * 1.05) * 2 : 0),
              14.6 + (i ? Math.sin(i * 1.05) * 1.7 : 0),
              1.7,
              0.9 + i * 0.36,
              20,
              i,
            );
        },
      },
    ],
    [
      1,
      'Ultimate · Judgement',
      null,
      {
        asc: 2,
        t: 3.6,
        show: () => {
          const w = { x: 12.6, y: 14.6, z: 0 };
          [1.9, 3, 4.1].forEach((r, i) => zoneAt('Judgement', w.x, w.y, r, 0.9 + i * 0.35, 20, i));
          s.wraths = [
            { id: p.id, born: p.born, c: 1, ...w, start: s.time + 0.9, end: s.time + 2, seed: 7, step: 0 },
          ];
        },
      },
    ],
    [
      2,
      'Ultimate · Thousand Dawns',
      null,
      {
        asc: 3,
        t: 3.4,
        show: () => {
          zoneAt('Thousand Dawns', X, Y, 6.6, 0.9);
          s.wraths = [
            {
              id: p.id,
              born: p.born,
              c: 2,
              x: X,
              y: Y,
              z: 0,
              start: s.time + 0.9,
              end: s.time + 2,
              seed: 7,
              step: 0,
            },
          ];
        },
      },
    ],
    [
      1,
      'Fall of a god',
      null,
      {
        asc: 3,
        t: 4,
        show: () => {
          const c = p.c;
          fxAt('Godfall', X, Y, 4, { c, n: 3, life: 1.6 });
          delete p.ascended;
        },
      },
    ],
    ...[
      [0, 'archmage', 'Archmage'],
      [0, 'stormcaller', 'Stormcaller'],
      [1, 'crusader', 'Crusader'],
      [1, 'warlord', 'Warlord'],
      [2, 'royal', 'Royal Paladin'],
      [2, 'pathfinder', 'Pathfinder'],
    ].map(([c, id, n]) => [
      c,
      'Promotion · ' + n,
      null,
      {
        t: 4.4,
        near: c === 1 || id === 'royal' ? 1 : 0,
        wear: 1,
        show: () => {
          p.promotion = id;
          p.promo = id === 'crusader' ? { ready: s.time } : { n: 0 };
          fxAt('Promotion', X, Y, 2.2, { promotion: id, color: '#ffdc87', life: 1.4 });
        },
        after: () => PROMO[id](),
      },
    ]),
    ...(typeof OUTFITS === 'undefined'
      ? []
      : OUTFITS.list.map((o, i) => [
          i % 3,
          'Outfit · ' + o.name,
          null,
          {
            t: 4.4,
            show: () => {
              p.outfit = o.id;
            },
            spin: 1,
          },
        ])),
    // Builds: every rune cast four times, once for each growth step, and what comes with a streak
    ...(!C.runeBook
      ? []
      : [
          ...Object.values(C.runeBook).map((r, i) => [
            r.c ?? i % 3,
            'Rune · ' + r.name,
            null,
            { rune: r.id, near: NEAR.has(r.id) ? 1 : 0, t: 8.4 },
          ]),
          [
            0,
            'Your runes grow',
            null,
            {
              runes: 1,
              t: 7.2,
              show: () =>
                [1, 2, 3].forEach(n =>
                  wait((n - 1) * 2.2, () => {
                    p.runeTry = p.runeStep = n;
                    fxAt('Rune Up', X, Y, 1.7, {
                      tier: n,
                      ...(n === 1 && p.runes[2] ? { woke: p.runes[2] } : {}),
                      color: '#ffdc87',
                      life: 1.2,
                    });
                  }),
                ),
            },
          ],
          [
            1,
            'Kill burst',
            null,
            {
              runes: 1,
              near: 1,
              t: 3.4,
              show: () =>
                [0, 2, 3].forEach((n, i) =>
                  wait(i * 1.05, () =>
                    fxAt('Kill Burst', X, Y, 1.8, { tier: n, color: '#ffdf84', life: 0.55 }),
                  ),
                ),
            },
          ],
          [
            2,
            'Judged',
            null,
            {
              t: 4.2,
              show: () => {
                const d = s.players.find(a => a.id === 0);
                p.focus = 0;
                for (const n of [1, 2])
                  wait(n * 0.55 - 0.5, () => (d.marks[p.id] = { n, end: s.time + 3.2 }));
                for (const [i, n] of [
                  [0, 0],
                  [1, 3],
                ])
                  wait(1.7 + i * 1.3, () => {
                    delete d.marks[p.id];
                    fxAt('Judged', d.x, d.y, 1.3, { tier: n, to: p.id, color: '#fffdf4' });
                  });
              },
            },
          ],
          [
            1,
            'Plates of light',
            null,
            {
              t: 3.4,
              show: () => {
                p.plates = { until: s.time + 2.5 };
                for (let i = 0; i < 4; i++)
                  wait(0.35 + i * 0.5, () =>
                    s.fx.push({
                      type: 'hit',
                      text: '−14',
                      plated: 1,
                      color: '#ffdda3',
                      x: p.x,
                      y: p.y,
                      z: 0,
                      r: 1,
                      life: 0.42,
                      end: s.time + 0.42,
                    }),
                  );
              },
            },
          ],
          [
            0,
            'Prey of the whole city',
            null,
            {
              t: 3.8,
              show: () => {
                const d = s.players.find(a => a.id === 0);
                d.runes = ['hook', 'mending'];
                d.kills = 12;
                p.focus = 0;
                wait(0.2, () => (d.marks[p.id] = { n: 1, end: s.time + 3.2 }));
                wait(1.1, () => (d.marks[2] = { n: 1, end: s.time + 3 }));
                wait(1.9, () => (d.hunted = s.time + 1.5));
              },
            },
          ],
          [
            2,
            'The enemy you fight',
            null,
            {
              t: 3.6,
              show: () => {
                p.focus = 0;
                wait(1.3, () => (p.focus = 1));
                wait(2.4, () => (p.focus = 2));
              },
            },
          ],
          ...C.relicCatalog.map((r, i) => [
            i % 3,
            'Relic · ' + r.name,
            null,
            {
              t: 3,
              show: () => {
                fxAt('Relic', X, Y, 1.5, { relic: r.id, tier: 0, color: r.tint || '#ffcf62', life: 0.9 });
                wait(0.5, () => {
                  (p.gear ??= {}).relic = r.id;
                });
              },
            },
          ]),
          [
            1,
            'Phoenix Feather saves you',
            null,
            { t: 2.6, show: () => fxAt('Phoenix', X, Y, 2.4, { color: '#ffb347', life: 1.1 }) },
          ],
        ]),
  ];
  // What each promotion does, shown once after the moment itself.
  let queue = [];
  const wait = (d, f) => queue.push([s.time + d, f]);
  const PROMO = {
    archmage: () => {
      fxAt('', 13, 14.5, 2.2, { color: '#ff9966' });
      p.promo = { next: 'ice', until: s.time + 5 };
      wait(1, () => {
        fxAt('Frost', 13, 14.5, 1.3, { color: '#94e6ff' });
        fxAt('Archmage', 13, 14.5, 1.3, { color: '#6fd8ff', life: 0.45 });
        p.promo = { next: 'fire', until: s.time + 5 };
      });
    },
    stormcaller: () => {
      let a = [X, Y];
      for (const b of [
        [13, 14.5],
        [14.2, 13.4],
        [14.4, 15.5],
      ]) {
        fxAt('Stormcaller', a[0], a[1], Math.hypot(b[0] - a[0], b[1] - a[1]), {
          type: 'beam',
          angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
          color: '#c9a4ff',
          life: 0.3,
        });
        a = b;
      }
    },
    crusader: () => {
      fxAt('Crusader', X, Y, 1.5, { color: '#ffe7a3', life: 0.7 });
      p.ward = 60;
      p.wardEnd = s.time + 2;
      p.promo = { ready: s.time + 25 };
    },
    warlord: () => {
      for (let n = 1; n <= 5; n++)
        wait(n * 0.26, () => {
          p.promo = { n, until: s.time + 4 };
          fxAt('Warlord', X, Y, 0.8 + n * 0.1, { n, color: '#ff8559', life: 0.35 });
        });
    },
    royal: () => fxAt('Royal Light', X, Y, 3, { color: '#ffe7a3', life: 0.55 }),
    pathfinder: () => {
      fxAt('Pathfinder', X, Y, 1.2, { color: '#7effca' });
      p.promo = { until: s.time + 3 };
    },
  };
  const NEW = steps.findIndex(q => q[1] === 'Second Dawn'),
    BUILD = steps.findIndex(q => q[3]?.rune);
  function fxAt(effect, x, y, r, o = {}) {
    const life = o.life || 0.5;
    s.fx.push({
      type: 'ring',
      color: '#ffcf6a',
      ...o,
      effect: effect || undefined,
      x,
      y,
      z: 0,
      r,
      life,
      end: s.time + life,
    });
  }
  function zoneAt(type, x, y, r, wait, n, wave) {
    const start = s.time + wait;
    s.fields.push({
      type,
      x,
      y,
      z: 0,
      r,
      start,
      next: start,
      end: start + 0.3,
      id: p.id,
      born: p.born,
      ...(n ? { n } : {}),
      ...(wave != null ? { wave } : {}),
      color: type === 'Cataclysm' ? '#b06bff' : '#ffcf6a',
    });
  }
  function rise(rank) {
    p.ascended = { rank, at: s.time, seed: 1, name: C.ascendRanks?.[rank]?.name || 'Ascended' };
    p.hp = C.maxHP(p);
  }
  const bar = el('div', document.body);
  bar.id = 'fxReel';
  bar.hidden = true;
  const cap = el('b', bar),
    sub = el('small', bar),
    row = el('div', bar);
  click(row, '‹ Back', () => reel.go(reel.i - 1));
  const slow = click(row, 'Slow motion', () => {
    reel.slow = !reel.slow;
    slow.textContent = reel.slow ? 'Normal speed' : 'Slow motion';
  });
  const hold = click(row, 'Repeat this', () => {
    reel.hold = !reel.hold;
    hold.textContent = reel.hold ? 'Play all' : 'Repeat this';
  });
  click(row, 'Next ›', () => reel.go(reel.i + 1));
  click(row, 'Close', () => reel.close());
  const reel = (SFX.reel = {
    i: 0,
    t: 0,
    slow: false,
    hold: false,
    live: false,
    steps,
    open(from = 0) {
      if (playing || this.live) return;
      this.keep = [s, p];
      s = C.create();
      s.players = [];
      s.duel = true;
      s.dummy = true;
      s.boxes = [];
      this.live = true;
      $('menu').hidden = true;
      bar.hidden = false;
      this.go(from);
      let l = performance.now();
      const loop = t => {
        if (!this.live) return;
        const dt = Math.min(0.05, Math.max(0, (t - l) / 1000));
        l = t;
        this.frame(dt);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    close() {
      if (!this.live) return;
      this.live = false;
      [s, p] = this.keep;
      bar.hidden = true;
      $('menu').hidden = false;
      delete SFX.fixed;
    },
    go(i) {
      this.i = (i + steps.length) % steps.length;
      this.t = 0;
      this.shots = 0;
      queue = [];
      this.done = this.next = false;
      this.step = -1;
      const [c, name, , o = {}] = steps[this.i];
      cap.textContent = name;
      sub.textContent = C.classes[c].name + ' · ' + (this.i + 1) + ' of ' + steps.length;
      this.scene(o, c, name);
    },
    scene(o, c, name) {
      s.players = [];
      s.decoys = [];
      s.shots = [];
      s.fields = [];
      s.walls = [];
      s.fx = [];
      s.wraths = [];
      p = C.spawn(s, me, c, C.classes[c].name);
      Object.assign(p, { x: X, y: Y, z: 0, angle: 0, training: true, level: o.level || 4 });
      p.hp = C.maxHP(p) * (name === 'Mend' || name === 'Remedy' ? 0.5 : 1);
      p.mp = C.maxMP(p);
      if (o.special !== undefined) p.special = o.special;
      if (o.show) p.level = 8;
      if (o.asc) rise(o.asc);
      p.hp = Math.min(p.hp, C.maxHP(p));
      const spots = o.near
        ? [
            [11.25, 14.5],
            [11.0, 15.6],
            [10.9, 13.4],
          ]
        : o.trap
          ? [[13.5, 14.5]]
          : [
              [13, 14.5],
              [14.2, 13.4],
              [14.4, 15.5],
            ];
      spots.forEach(([x, y], j) => {
        const d = C.spawn(s, j, (c + 1 + j) % 3, 'Dummy');
        Object.assign(d, { bot: true, x, y, z: 0, angle: Math.PI, level: 9, training: true });
        d.hp = C.maxHP(d);
      });
      if (o.wall || o.rune === 'rupture' || o.rune === 'disintegrate')
        s.walls.push({ x: 11.5, y: 14.5, z: 0, end: s.time + 4 });
      if (o.rune || o.runes) {
        p.runes = o.rune ? [o.rune, o.rune === 'mending' ? 'cleanse' : 'mending'] : [...C.runeDefaults[c]];
        if (o.rune === 'mending') p.hp *= 0.45;
      }
    },
    // one growth step of a rune: a fresh scene, the text of the step, then the cast
    grown(o, c, n, u) {
      this.scene(o, c, '');
      const r = C.runeBook[o.rune];
      p.runeTry = p.runeStep = n;
      sub.textContent = STEP[n] + ': ' + (n ? r.tiers[n - 1] : r.text);
      if (o.rune === 'spear' || o.rune === 'fireball')
        for (const d of s.players) if (d.bot) d.marks[p.id] = { n: 2, end: s.time + 3 };
      const wall = s.walls[0];
      u.cmd.push(['cast', wall ? 11.5 : 13, 14.5, o.rune]);
    },
    frame(real) {
      const dt = real * (this.slow ? 0.3 : 1),
        [c, , cmd, o = {}] = steps[this.i];
      SFX.fixed = dt || 0.001;
      this.t += dt;
      const u = { x: 0, y: 0, cmd: [] };
      if (o.rune) {
        const n = Math.floor((this.t - 0.3) / 2);
        if (n >= 0 && n < 4 && n !== this.step) {
          this.step = n;
          this.grown(o, c, n, u);
        }
      } else if (this.t > 0.45) {
        if (o.run) u.x = this.t < 1.6 ? 1 : 0;
        if (cmd?.fire) {
          if (this.shots < cmd.n) {
            if (!(p.cd[0] > s.time)) {
              this.shots++;
              u.fire = true;
              u.angle = 0;
            }
          }
        } else if (!this.done && cmd) {
          this.done = true;
          u.cmd.push([...cmd]);
        } else if (!this.done && o.show) {
          this.done = true;
          o.show();
        } else if (o.after && !this.next && this.t > 2.3) {
          this.next = true;
          o.after();
        } else if (!this.done && o.lv) {
          this.done = true;
          s.fx.push({
            x: p.x,
            y: p.y,
            z: 0,
            type: 'progress',
            color: '#ffe099',
            r: 1.4,
            life: 1.25,
            end: s.time + 1.25,
            text: 'LEVEL 5',
          });
        }
      }
      if (o.trap && this.t > 1.05) for (const d of s.players) if (d.bot && d.x > 12.2) d.x -= dt * 2.4;
      if (o.spin && this.t > 0.45) p.angle = [0, -1.57, 3.14, -1.57][Math.floor((this.t - 0.45) * 1.1) % 4];
      for (const q of queue.filter(q => q[0] <= s.time)) {
        queue.splice(queue.indexOf(q), 1);
        q[1]();
      }
      C.step(s, dt, { [me]: u });
      draw(s, p);
      if (typeof SOUND !== 'undefined') SOUND.frame(s, p);
      if (this.t > (o.t || (cmd?.fire ? 2.7 : 1.85)) + 0.45) this.go(this.hold ? this.i : this.i + 1);
    },
  });
})();
