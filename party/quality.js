'use strict';
// QUALITY v1: the same game on every phone. Three levels, and "auto", which looks at the phone once and then watches the real pictures per second.
// Nothing that tells you something in a fight is ever left out: attacks, warnings, light, health, names. Only decoration, pixels and particles.
// Loaded before spellfx.js. The drawing files read QUALITY.q; an empty q means: everything.
window.QUALITY = (() => {
  const KEY = 'sunfall.quality',
    DAY = 20 * 3600e3;
  // px: pixels of the street, text: pixels of names and numbers, fx: size of the effect picture, over: effects as a thin layer on top (no second pass over
  // the street), parts/max: particles, bloom: steps of glow, orbit/mine/trails: swirls of others and of yourself, plain: no clouds, afterimages, cast shadows,
  // hud: ms between two repaints of the panels, skin: half size sheets of clothes in the street, bg: sharpness of the painted ground, cap: pictures per second.
  const mid = {
      px: 1000e3,
      text: 1250e3,
      fx: 0.8,
      over: 1,
      parts: 0.65,
      max: 1800,
      bloom: 4,
      orbit: 1,
      mine: 0,
      hud: 90,
      skin: 1,
    },
    low = {
      px: 640e3,
      text: 950e3,
      fx: 0.6,
      over: 1,
      parts: 0.35,
      max: 600,
      bloom: 2,
      orbit: 2,
      mine: 1,
      trails: 0,
      plain: 1,
      hud: 120,
      skin: 1,
      bg: 1.5,
    };
  const STEPS = [
    ['high', {}],
    ['high', { px: 1250e3, fx: 0.85, parts: 0.85 }],
    ['medium', mid],
    ['medium', { ...mid, px: 820e3, text: 1100e3, fx: 0.75, parts: 0.55, trails: 0 }],
    ['low', low],
    ['low', { ...low, px: 480e3, text: 780e3, fx: 0.5, parts: 0.25, max: 400 }],
    ['low', { ...low, px: 480e3, text: 780e3, fx: 0.5, parts: 0.25, max: 400, cap: 30 }],
  ].map(([level, q]) => ({ level, q: Object.freeze(q) }));
  // Where each choice may move. High is exactly the game as it was made.
  const RANGE = { auto: [0, 6], high: [0, 0], medium: [2, 3], low: [4, 6] };
  // Pictures per second. Auto: as many as the screen can show on a tablet or computer with high graphics, 60 on a phone and with lighter graphics
  // (there you hardly see more, and it is half the heat), 30 only when a phone cannot hold 60.
  const FPS = ['auto', '30', '60', 'max'];
  const ua = navigator.userAgent || '',
    apple = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1),
    mem = navigator.deviceMemory || 0,
    cores = navigator.hardwareConcurrency || 0;
  let S = { mode: 'auto', fps: 'auto', step: null, no: {}, pace: 2 };
  try {
    const v = localStorage.getItem(KEY);
    if (v && RANGE[v]) S.mode = v;
    else if (v) {
      let o = JSON.parse(v);
      if (typeof o === 'string') o = { mode: o };
      if (o && RANGE[o.mode])
        S = {
          mode: o.mode,
          fps: FPS.includes(o.fps) ? o.fps : 'auto',
          step: Number.isInteger(o.step) && STEPS[o.step] ? o.step : null,
          no: o.no && typeof o.no === 'object' ? o.no : {},
          gpu: typeof o.gpu === 'string' ? o.gpu : undefined,
          ms: +o.ms || undefined,
        };
      // Before v62.5 a strong tablet could end up at 30 pictures a second for nothing: look again once.
      if (S.mode === 'auto' && o.pace !== 2) {
        S.step = null;
        S.no = {};
      }
      S.pace = 2;
    }
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {}
  };
  // ---------------------------------------------------------------- a quick look at the device, once
  function chip() {
    try {
      const e = document.createElement('canvas');
      e.width = e.height = 1;
      const k = e.getContext('webgl');
      if (!k) return 'none';
      const x = k.getExtension('WEBGL_debug_renderer_info'),
        n = String(k.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : k.RENDERER) || '');
      k.getExtension('WEBGL_lose_context')?.loseContext();
      return n.slice(0, 80);
    } catch {
      return '';
    }
  }
  // A few milliseconds of the kind of sums the game does. The best one ever counts, so a busy start does no harm.
  function sums() {
    const a = new Float64Array(512);
    let q = 1,
      best = 1e9;
    const run = n => {
      for (let i = 0; i < n; i++) {
        q = (Math.imul(q, 1103515245) + 12345) | 0;
        const j = (q >>> 16) & 511;
        a[j] = Math.sqrt(a[(j + 7) & 511] + i) + Math.sin(q * 1e-6) * 0.5;
      }
    };
    run(20000);
    for (let r = 0; r < 2; r++) {
      const t = performance.now();
      run(60000);
      best = Math.min(best, performance.now() - t);
    }
    return Math.max(0.3, best + (a[3] > 1e9 ? 1 : 0));
  }
  if (S.gpu === undefined) S.gpu = chip();
  S.ms = +Math.min(S.ms || 1e9, sums()).toFixed(2);
  // Small chips of 2016 to 2020 in cheap phones; the first list is the slowest.
  const tiny = /Mali-(4|T|G31|G51)|Adreno[^\d]*(3|4|50)\d|PowerVR Rogue G(E|X)|PowerVR SGX|VideoCore/i.test(
      S.gpu,
    ),
    small = tiny || /Mali-G(52|57|68)\b|Adreno[^\d]*(5[1-3]\d|6[01]\d)|PowerVR/i.test(S.gpu),
    soft = /none|SwiftShader|llvmpipe/i.test(S.gpu);
  function guess() {
    if (apple) return S.ms > 6 ? 2 : 0;
    if (!('ontouchstart' in window)) return soft ? 2 : 0;
    if ((mem && mem <= 2) || (tiny && (!mem || mem <= 4))) return 4;
    if (small || soft || (mem && mem <= 4) || (cores && cores <= 4) || S.ms > 4.5) return 2;
    return (mem && mem < 8) || innerWidth * innerHeight * (devicePixelRatio || 1) ** 2 > 3.6e6 ? 1 : 0;
  }
  let step = 0;
  const phone = () => 'ontouchstart' in window && Math.min(innerWidth, innerHeight) < 600;
  // A phone starts at medium: on a small screen you do not see the difference, the battery does (owner, v63). High is there for who wants it.
  const range = () => (S.mode === 'auto' && phone() ? [2, 6] : RANGE[S.mode]),
    fit = i => Math.max(range()[0], Math.min(range()[1], S.fps === 'auto' ? 6 : 5, i));
  if (S.step == null) S.step = guess();
  step = fit(S.step);
  // ---------------------------------------------------------------- the watch
  const N = 240,
    ring = new Float32Array(N),
    stamp = new Float64Array(N),
    copy = new Float32Array(N);
  let n = 0,
    at = 0,
    lastAt = 0,
    lastDrawn = -1,
    look = 0,
    rest = 0,
    late = 0,
    good = 0,
    since = 0,
    idle = 16.7,
    idleAt = 0,
    shownFps = 60,
    p90 = 16.7,
    trial = null, // the last step down: did it help?
    calmUntil = 0;
  const clear = (wait = 1500) => {
    n = 0;
    lastAt = 0;
    late = good = 0;
    rest = performance.now() + wait;
  };
  function go(i, why) {
    i = fit(i);
    if (i === step) return;
    const old = STEPS[step].q;
    step = i;
    S.step = i; // sharper ground again: ahead.js paints it in the background and swaps it in when it is done
    since = performance.now();
    clear();
    save();
    api.why = why;
    try {
      dispatchEvent(new CustomEvent('sunfall-quality', { detail: { level: api.level, mode: S.mode, step } }));
    } catch {}
    tell();
  }
  const barred = i => S.no[i] && Date.now() - S.no[i] < DAY && Date.now() >= S.no[i];
  function watch(t) {
    requestAnimationFrame(watch);
    const on = typeof playing !== 'undefined' && playing && !document.hidden;
    if (!on) {
      if (!document.hidden && idleAt && t - idleAt < 200) idle += (t - idleAt - idle) * 0.04;
      idleAt = t;
      // The first seconds of a game say nothing: everything is still being loaded.
      if (rest < t + 7900) clear(8000);
      return;
    }
    idleAt = 0;
    if (drawn === lastDrawn) return;
    const more = drawn - lastDrawn;
    lastDrawn = drawn;
    const d = lastAt ? t - lastAt : 0;
    lastAt = t;
    if (d <= 0 || more !== 1) return;
    if (d > 1500) {
      clear();
      return;
    } // the phone was asleep or a window was open, that says nothing about the game
    if (t < rest) return;
    ring[at] = d;
    stamp[at] = t;
    at = (at + 1) % N;
    if (n < N) n++;
    if (t - look < 1000) return;
    look = t;
    let m = 0;
    for (let i = 1; i <= n; i++) {
      const j = (at - i + N) % N;
      if (t - stamp[j] > 3000) break;
      copy[m++] = ring[j];
    }
    if (m < (t - stamp[(at - m + N) % N] > 2300 ? 8 : 40)) return;
    const q = copy.subarray(0, m).sort(),
      mid = q[m >> 1];
    p90 = q[Math.min(m - 1, Math.floor(m * 0.9))];
    let sum = 0;
    for (let i = 0; i < m; i++) sum += q[i];
    shownFps = (1000 * m) / sum;
    if (S.mode === 'high') return;
    const cap = api.slow,
      locked = idle > 29; // a phone that saves its battery shows 30 pictures a second whatever we do
    // 60 pictures a second is good enough on every screen. Falling short of 120 is no reason to draw less.
    const slow = cap || locked ? 46 : 28;
    // A step down that changes nothing is taken back: then the browser or the screen is the reason, not the drawing.
    if (trial && t - trial.at > 6000) {
      const { from, was, fast } = trial;
      trial = null;
      // From 120 to 60 the average gets slower by itself: there the late pictures decide.
      if (mid <= 20 && (fast === api.fast ? sum / m > was.mean * 0.88 : p90 > was.p90 * 0.85)) {
        calmUntil = t + 600000;
        up = 0;
        go(from, 'no help');
        return;
      }
    }
    if (p90 > slow) {
      good = 0;
      late++;
      // The last step is 30 pictures a second: only for a phone that hardly makes more than that.
      const last = step + 1 >= 6 && mid < 28;
      if (step < range()[1] && !last && t > calmUntil && !(trial && mid <= 20) && (late > 1 || mid > 40)) {
        // Went up not long ago and it does not hold: not again today.
        if (up && t - up < 45000) {
          S.no[step] = Date.now();
          up = 0;
        }
        const from = step,
          was = { mean: sum / m, p90 },
          fast = api.fast;
        go(step + (mid > 45 && step < 4 ? 2 : 1), 'late ' + Math.round(p90));
        trial = { from, was, fast, at: t };
      }
      return;
    }
    late = 0;
    if (p90 <= (cap || locked ? 37 : Math.max(20, idle * 1.35))) {
      good++;
      if (good >= (cap ? 40 : 25) && step > range()[0] && !barred(step - 1)) {
        up = t;
        go(step - 1, 'room');
      }
    } else good = Math.max(0, good - 3);
  }
  let up = 0;
  requestAnimationFrame(watch);
  document.addEventListener('visibilitychange', () => clear(2000));
  // ---------------------------------------------------------------- how strong is this device, 0 to 100 (who is fit to run the city for the others)
  function power() {
    const cpu = Math.max(0, Math.min(1, 1 - Math.log2(Math.max(0.5, S.ms) / 0.8) / 3.4)),
      ram = apple ? 0.75 : mem ? Math.min(1, mem / 8) : 0.6,
      k = Math.min(1, (cores || 4) / 8),
      worse = S.mode === 'auto' ? step * 4 : 0;
    return Math.max(0, Math.min(100, Math.round(65 * cpu + 20 * ram + 15 * k - worse)));
  }
  const tell = () => {
    window.PARTY_POWER = power();
  };
  const api = {
    why: 'start',
    get q() {
      return STEPS[step].q;
    },
    get level() {
      return STEPS[step].level;
    },
    get mode() {
      return S.mode;
    },
    get step() {
      return step;
    },
    get slow() {
      return S.fps === '30' || (S.fps === 'auto' && !!STEPS[step].q.cap);
    },
    // Every picture the screen can show, instead of 60.
    get fast() {
      return S.fps === 'max' || (S.fps === 'auto' && api.level === 'high' && !phone());
    },
    get pace() {
      return S.fps;
    },
    setPace(v) {
      if (!FPS.includes(v)) return;
      S.fps = v;
      step = fit(step);
      clear();
      save();
    },
    get hud() {
      return STEPS[step].q.hud || 70;
    },
    set(m) {
      if (!RANGE[m]) return;
      S.mode = m;
      S.no = {};
      up = 0;
      const to = fit(m === 'auto' ? guess() : RANGE[m][0]);
      if (to === step) {
        S.step = to;
        save();
        tell();
      } else go(to, 'chosen');
    },
    get() {
      return S.mode;
    },
    fps() {
      return Math.round(shownFps);
    },
    power,
    info() {
      return {
        mode: S.mode,
        level: api.level,
        step,
        fps: Math.round(shownFps),
        p90: Math.round(p90),
        gpu: S.gpu,
        ms: S.ms,
        mem,
        cores,
        power: power(),
        why: api.why,
      };
    },
  };
  save();
  tell();
  return api;
})();
