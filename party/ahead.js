'use strict';
// v60: everything is made ready while you are still looking at the menu, and in small bites while you play. First what you see first:
// the streets, then the sewer, the roofs and the rooms, and last the files of skins, icons and orbits nobody has asked for yet.
window.AHEAD = (() => {
  const FILES = [
    'sigils',
    'sigils-extra',
    'sigils-new',
    'charms',
    'orbit-light',
    'orbit-fire',
    ...[
      'original',
      'dawn',
      'torchbearer',
      'sunborn',
      'daystar',
      'forged',
      'frost',
      'prince',
      'eternal',
      'deathless',
      'godslayer',
    ].map(q => 'skin-' + q),
  ].map(q => q + '.webp');
  const fine = () => (typeof lever === 'function' ? lever()?.bg || 2 : 2),
    old = c => !c || (c.fine || 2) < fine() - 0.01,
    kept = [];
  let file = 0,
    loading = 0,
    spare = null,
    longest = 0,
    ended = 0;
  const active = () => playing && p?.hp > 0,
    // Painted somewhere small once: on many phones the real work only happens when a picture is used for the first time.
    touch = c => {
      try {
        spare ??= Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
        spare.getContext('2d').drawImage(c, 0, 0, c.width, c.height, 0, 0, 8, 8);
      } catch {}
    };
  function room() {
    for (const inside of [false, true])
      for (const h of C.homes) {
        const top = C.top({ x: -9, y: -9, z: 0 }, h);
        for (let l = inside ? 0 : top; l <= top; l++) {
          const c = buildings.get(h.x + ',' + h.y + ',' + l);
          if (!c || c.width / ((h.w + l) * S + 16) < fine() - 0.1) return [h, l];
        }
      }
    return null;
  }
  function paint(ms) {
    for (const [name, now, keep] of [
      ['street', bg, c => (bg = c)],
      ['sewer', depths, c => (depths = c)],
    ])
      if (old(now)) {
        const c = paintBits(name, ms);
        if (c) {
          keep(c);
          touch(c);
        }
        return true;
      }
    // A room is one brush stroke of up to a tenth of a second on a slow phone: only when nobody can hit you.
    if (active() && !C.safe(p)) return false;
    const q = room();
    if (!q) return false;
    buildings.delete(q[0].x + ',' + q[0].y + ',' + q[1]);
    touch(houseLayer(...q));
    return true;
  }
  // One file at a time, and never in the way of the pictures that are needed now. Not on a phone that saves data.
  function fetchNext() {
    if (loading || file >= FILES.length || navigator.connection?.saveData) return;
    const im = new Image();
    loading = 1;
    im.decoding = 'async';
    try {
      im.fetchPriority = 'low';
    } catch {}
    im.onload = im.onerror = () => {
      loading = 0;
    };
    im.src = FILES[file++];
    kept.push(im);
  }
  function tick() {
    let busy = true;
    try {
      if (!document.hidden && materialReady && cityPainted) {
        const t = performance.now();
        busy = paint(active() ? 3 : 8);
        const d = performance.now() - t;
        if (d > longest) longest = d;
        if (!busy) {
          if (!ended) ended = performance.now();
          fetchNext();
        }
      }
    } catch (e) {
      console.warn('Ahead', e);
      busy = false;
    }
    setTimeout(
      () =>
        typeof requestIdleCallback === 'function' ? requestIdleCallback(tick, { timeout: 400 }) : tick(),
      busy ? (active() ? 40 : 16) : 900,
    );
  }
  if (typeof document !== 'undefined' && typeof setTimeout === 'function') setTimeout(tick, 60);
  return {
    state: () => ({
      street: !old(bg),
      sewer: !old(depths),
      rooms: !room(),
      files: file + '/' + FILES.length,
      longest: Math.round(longest),
      ready: Math.round(ended),
    }),
  };
})();
