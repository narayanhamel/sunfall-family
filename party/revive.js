'use strict';
// REVIVE v19: phones throw away drawn pictures while a page sits in the background.
// Notice it on return and paint everything again. Loaded before art.js, so every canvas is watched.
const REVIVE = (() => {
  let due = 0,
    times = 0;
  const watched = new WeakSet();
  try {
    const P = HTMLCanvasElement.prototype,
      original = P.getContext;
    P.getContext = function (kind, ...rest) {
      const ctx = original.call(this, kind, ...rest);
      if (kind === '2d' && ctx && !watched.has(this)) {
        watched.add(this);
        this.addEventListener('contextlost', soon);
        this.addEventListener('contextrestored', soon);
      }
      return ctx;
    };
  } catch {}
  function soon() {
    clearTimeout(due);
    due = setTimeout(repaint, 60);
  }
  function repaint() {
    times++;
    try {
      artForget();
    } catch {}
    for (const f of [
      () => ASCEND.forget(),
      () => OUTFITS.forget(),
      () => RUNEART.forget(),
      () => BUILDS.repaint(),
    ])
      try {
        f();
      } catch {}
    try {
      refreshPortraits();
    } catch {}
  }
  // One pixel in the middle tells whether a picture is still there.
  let eye = null;
  function blank(canvas, x = 0.5, y = 0.5) {
    if (!canvas?.width) return false;
    eye ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
      willReadFrequently: true,
    });
    eye.clearRect(0, 0, 1, 1);
    eye.drawImage(canvas, Math.floor(canvas.width * x), Math.floor(canvas.height * y), 1, 1, 0, 0, 1, 1);
    return eye.getImageData(0, 0, 1, 1).data[3] === 0;
  }
  function look(all) {
    try {
      const list = [...document.querySelectorAll('#pad .runeart,#buildBar .runeart')]
        .slice(0, 3)
        .map(c => [c]);
      if (all) list.push(...artWitness());
      if (list.some(q => blank(...q))) repaint();
    } catch {}
  }
  function back() {
    for (const ms of [30, 600, 2500, 6000])
      setTimeout(() => {
        if (!document.hidden) look(true);
      }, ms);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) back();
  });
  addEventListener('pageshow', back);
  addEventListener('focus', back);
  // Some app windows never say that they were away: a long gap between two frames says it too.
  let last = 0;
  function pulse(t) {
    if (last && t - last > 2500) back();
    last = t;
    requestAnimationFrame(pulse);
  }
  requestAnimationFrame(pulse); // Reading a pixel back makes the video chip wait, so never in the middle of a fight.
  setInterval(() => {
    if (!document.hidden && !(typeof playing !== 'undefined' && playing && p?.combatUntil > s.time))
      look(false);
  }, 10000);
  return {
    repaint,
    look,
    get times() {
      return times;
    },
  };
})();
