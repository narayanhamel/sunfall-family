'use strict';
// RELICS v58, Last Light: one relic per hero, chosen in the menu or on the death card. The rules are in world.js (charmBook, litRelics).
// Legendary relics are earned: three times a god or 15 kills in one life, or ending the life of somebody who did that while you already wear one.
// They are single use. What you earned and used is counted per device and only grows, so two devices never lose or double one.
window.RELICS = (() => {
  const KEY = 'sunfall.relics.1',
    B = C.charmBook,
    num = v => Math.max(0, Math.min(9999, Math.floor(+v || 0)));
  const tidy = q => ({
    v: 1,
    at: +q?.at || 0,
    pick: [0, 1, 2].map(i => (B[q?.pick?.[i]] && !B[q.pick[i]].rare ? q.pick[i] : 'wind')),
    next: [0, 1, 2].map(i => (B[q?.next?.[i]]?.rare ? q.next[i] : '')),
    by: Object.fromEntries(
      Object.entries(q?.by && typeof q.by === 'object' ? q.by : {})
        .filter(([k]) => /^[a-z0-9]{1,16}$/i.test(k))
        .slice(0, 40)
        .map(([k, v]) => [k, [num(v?.[0]), num(v?.[1])]]),
    ),
  });
  const merge = (a, b) => {
    a = tidy(a);
    b = tidy(b);
    const n = a.at >= b.at ? a : b,
      by = { ...a.by };
    for (const k in b.by) by[k] = [0, 1].map(i => Math.max(by[k]?.[i] || 0, b.by[k][i]));
    return { ...n, by };
  };
  const load = () => {
      try {
        return tidy(JSON.parse(localStorage.getItem(KEY) || 'null'));
      } catch {
        return tidy();
      }
    },
    store = q => {
      q.at = Date.now();
      try {
        localStorage.setItem(KEY, JSON.stringify(q));
      } catch {}
    };
  const mine = q => (q.by[LIGHT.device] ??= [0, 0]),
    stock = (q = load()) =>
      Math.max(
        0,
        Object.values(q.by).reduce((n, v) => n + v[0] - v[1], 0),
      );
  const open = (c, id) => (B[id].rare ? stock() > 0 : LIGHT.level(c) >= B[id].need);
  // What this hero starts his next life with.
  const now = c => {
    const q = load();
    return q.next[c] && stock(q) ? q.next[c] : LIGHT.level(c) >= B[q.pick[c]].need ? q.pick[c] : 'wind';
  };
  function choose(c, id) {
    if (!open(c, id)) return;
    const q = load();
    if (B[id].rare) q.next[c] = q.next[c] === id ? '' : id;
    else {
      q.pick[c] = id;
      q.next[c] = '';
    }
    store(q);
  }
  // A life starts: a legendary is used up here, and the hero goes back to his own relic after it.
  function take(c) {
    const id = now(c);
    if (B[id].rare) {
      const q = load();
      mine(q)[1]++;
      q.next[c] = '';
      store(q);
    }
    return id;
  }
  function earn(n = 1) {
    const q = load();
    mine(q)[0] += n;
    store(q);
  }
  const el = (t, c = '', x) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (x != null) e.textContent = x;
    return e;
  };
  const css = el('style');
  css.textContent = `.relics{display:grid;gap:8px;text-align:left}.relics .rgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.relics button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:46px 1fr;gap:10px;align-items:center;min-height:64px;padding:9px 11px!important;border:1px solid #bb955f66;border-radius:8px;background:#10202bd9;color:#d5dcdc;font:500 13px/1.3 system-ui!important}.relics button:focus-visible{outline:2px solid #fff}.relics b{display:block;font:400 17px/1.2 Georgia,serif;color:#ffe08f}.relics button[aria-pressed=true]{border:2px solid #ffcf5c;background:#1d3240}.relics button[disabled]{cursor:default;opacity:.62}.relics em{font-style:normal;color:#ffcf5c}.relics h3{display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin:6px 2px 0;font:400 18px Georgia,serif;color:#fff4d6}.relics h3 small{all:unset;font:600 13px system-ui;color:#ffcf5c}.relics p{margin:0 2px;font:500 13.5px/1.4 system-ui;color:#c6d1d5}.relics .rare button{border-color:#ff9a3c88}`;
  document.head.append(css);
  // The painted sheet comes in a moment after the page: draw again when it is there.
  const icon = (id, size) => {
    const box = el('span'),
      g = C.charmGear[id];
    box.style.cssText = 'position:relative;display:block;width:' + size + 'px;height:' + size + 'px';
    box.className = 'relicIcon';
    let n = 0;
    const draw = () => {
      box.replaceChildren(gearIcon(g, size));
      if (C.charmBook[id].relic && typeof RUNEART !== 'undefined' && !RUNEART.item(g.id) && n++ < 40)
        setTimeout(draw, 250);
    };
    draw();
    return box;
  };
  function mount(c, changed) {
    const root = el('div', 'relics'),
      q = load(),
      n = stock(q),
      on = now(c),
      card = o => {
        const b = el('button'),
          t = el('span'),
          shut = !open(c, o.id);
        b.type = 'button';
        b.disabled = shut;
        b.setAttribute('aria-pressed', on === o.id);
        b.onclick = () => {
          choose(c, o.id);
          changed();
        };
        t.append(
          el('b', '', o.name),
          shut && !o.rare ? el('em', '', 'Hero level ' + o.need + ' · ') : '',
          o.text,
        );
        b.append(icon(o.id, 46), t);
        return b;
      };
    const all = el('p', '', 'A relic helps you on the way up. While you are a god it does nothing.'),
      plain = el('div', 'rgrid'),
      rare = el('div', 'rgrid rare'),
      h = el('h3', '', 'Legendary');
    h.append(el('small', '', n ? n + ' to use' : 'None yet'));
    plain.append(...C.charms.filter(o => !o.rare).map(card));
    rare.append(...C.charms.filter(o => o.rare).map(card));
    const why = el(
      'p',
      '',
      'Works until you become a god or die, then it is gone. Earn one: 3 times a god or 15 kills in one life. Or end the life of somebody who did that, and you wear one at once.',
    );
    // Something to use comes first.
    root.append(...(n ? [h, why, rare, el('h3', '', 'Normal'), all, plain] : [all, plain, h, why, rare]));
    return root;
  }
  // The normal relic behind a legendary.
  const normal = c => {
    const k = load().pick[c];
    return LIGHT.level(c) >= B[k].need ? k : 'wind';
  };
  return {
    normal,
    tidy,
    merge,
    load,
    stock,
    now,
    open,
    choose,
    take,
    earn,
    mount,
    icon,
    name: id => B[id].name,
  };
})();
