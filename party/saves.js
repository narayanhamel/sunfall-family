'use strict';
// SAVES v19: keeps a private copy of your characters and progress in your own Claude account.
// This device always works on its own; the copy makes other devices, and a cleared browser, catch up.
const SAVES = (() => {
  const META = 'sunfall.sync.1',
    PROGRESS = [
      'sunfall.legacy.1',
      'sunfall.items.1',
      'sunfall.runes.1',
      'sunfall.school.1',
      'sunfall.controls.1',
      'sunfall.vault.1',
      'sunfall.best.false',
      'sunfall.crown.1',
      'sunfall.deeds.1',
      'sunfall.tree.1',
      'sunfall.shop.1',
      'sunfall.paths.1',
      'sunfall.relics.1',
    ],
    NAMES = ['life-0', 'life-1', 'life-2', 'progress'];
  const read = k => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    json = (v, other = null) => {
      try {
        return JSON.parse(v) ?? other;
      } catch {
        return other;
      }
    },
    write = (k, v) => {
      try {
        v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
      } catch {}
    };
  const meta = { at: {}, device: '', ...json(read(META), {}) };
  meta.device ||= Math.random().toString(36).slice(2, 12);
  const keepMeta = () => write(META, JSON.stringify(meta));
  keepMeta();
  let col = null,
    ready = false,
    state = 'local',
    open,
    known = progressNow();
  const gate = new Promise(r => (open = r)),
    dirty = new Set(),
    sent = {},
    late = {};
  let busy = false;
  function progressNow() {
    return JSON.stringify(PROGRESS.map(read));
  }
  const line = document.createElement('div');
  line.id = 'saveState';
  document.querySelector('#menu nav')?.before(line);
  function say(v) {
    state = v;
    line.textContent = {
      local: 'Saved on this device',
      cloud: '✓ Saved in your Claude account',
      busy: 'Saving…',
      error: 'Saved on this device. Your account is not reachable right now.',
    }[v];
  }
  function done(v) {
    if (ready) return;
    ready = true;
    say(v);
    open();
  }
  // ---- what goes out
  function content(name) {
    if (name === 'progress') return Object.fromEntries(PROGRESS.map(k => [k, read(k)]));
    const c = +name.slice(-1),
      q = PATHS.autos()[c];
    return { auto: q?.copy || null, claim: q?.claim || 0, lives: PATHS.lives[c] || null };
  }
  function touch(name, urgent) {
    meta.at[name] = Math.max(Date.now(), (meta.at[name] || 0) + 1);
    keepMeta();
    dirty.add(name);
    if (urgent) sent[name] = Math.min(sent[name] || 0, Date.now() - 12000);
    flush();
  }
  let timer = 0;
  async function flush() {
    if (!col || !ready || busy) return;
    const now = Date.now(),
      name = [...dirty].find(n => (!late[n] && now - (sent[n] || 0) >= 15000) || (!late[n] && !sent[n]));
    if (!name) {
      if (dirty.size) {
        clearTimeout(timer);
        timer = setTimeout(flush, 3000);
      }
      return;
    }
    busy = true;
    dirty.delete(name);
    sent[name] = now;
    say('busy');
    try {
      const at = meta.at[name];
      await Promise.race([
        col.doc(name).set({ v: 1, at, device: meta.device, json: JSON.stringify(content(name)) }),
        new Promise((r, no) => setTimeout(() => no(Error('slow')), 12000)),
      ]);
      meta.known ??= {};
      meta.known[name] = at;
      keepMeta();
      say('cloud');
    } catch (e) {
      dirty.add(name);
      sent[name] = now + 15000;
      say('error');
    }
    busy = false;
    clearTimeout(timer);
    timer = setTimeout(flush, dirty.size ? 800 : 15000);
  }
  // ---- what comes in
  const fits = (q, c) =>
    q && typeof q === 'object' && q.c === c && q.level > 0 && q.kills >= 0 && typeof q.soul === 'string';
  function takeLife(name, doc) {
    PATHS.forget(+name.slice(-1));
    const c = +name.slice(-1),
      v = json(doc.json, {}),
      mine = PATHS.autos()[c],
      aside = PATHS.lives[c],
      first = !meta.at[name];
    let auto = fits(v.auto, c) ? v.auto : null,
      rest = fits(v.lives, c) ? v.lives : null;
    // First time on this device: nobody loses a character, up to the two places there are.
    if (first)
      for (const q of [mine?.copy, aside])
        if (q && ![auto, rest].some(o => o?.soul === q.soul)) {
          if (!auto) auto = q;
          else if (!rest) rest = q;
        }
    const put = (key, q) => {
      const all = json(read(key), null);
      const list = Array.isArray(all) && all.length === 3 ? all : [null, null, null];
      list[c] = q;
      write(key, JSON.stringify(list));
    };
    put(PATHS.AUTO, auto && { copy: auto, tab: '', claim: auto === v.auto ? v.claim || 0 : 0 });
    put(PATHS.LIVES, rest);
    meta.at[name] = doc.at;
    keepMeta();
    if (first && (auto !== v.auto || rest !== v.lives) && (mine || aside)) touch(name, true);
  }
  const most = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.max(a, b) : (a ?? b));
  function takeProgress(doc) {
    const v = json(doc.json, {}),
      first = !meta.at.progress,
      old = json(read('sunfall.legacy.1')),
      cloud = json(v['sunfall.legacy.1']);
    for (const k of PROGRESS) {
      if (typeof v[k] !== 'string') continue;
      if (k === 'sunfall.legacy.1' && old && cloud) {
        // Records only grow, whichever device made them.
        const out = { ...old, ...cloud };
        for (const n in out) {
          const a = old[n],
            b = cloud[n];
          if (typeof a === 'number' && typeof b === 'number') out[n] = Math.max(a, b);
          else if (['asc', 'rank', 'lv8'].includes(n) && Array.isArray(a) && Array.isArray(b))
            out[n] = b.map((x, i) => most(x, a[i]));
          else if (['ach', 'm', 'owned'].includes(n) && a && b) {
            out[n] = { ...a, ...b };
            for (const i in a) out[n][i] = most(b[i], a[i]);
          }
        }
        if (Array.isArray(old.hall) && Array.isArray(cloud.hall)) {
          const seen = new Set();
          out.hall = [...cloud.hall, ...old.hall]
            .filter(q => {
              const i = JSON.stringify([q.k, q.n, q.c, q.d]);
              return !seen.has(i) && seen.add(i);
            })
            .sort((a, b) => b.k - a.k)
            .slice(0, 10);
        }
        write(k, JSON.stringify(out));
      } else if (k === 'sunfall.shop.1' && typeof HOME !== 'undefined')
        write(k, JSON.stringify(HOME.merge(json(v[k]), json(read(k)))));
      else if (k === 'sunfall.relics.1' && typeof RELICS !== 'undefined')
        write(k, JSON.stringify(RELICS.merge(json(v[k]), json(read(k)))));
      else if (k === 'sunfall.paths.1' && typeof BUILDS !== 'undefined')
        write(k, JSON.stringify(BUILDS.mergeRoutes(json(v[k]), json(read(k)))));
      else if (k === 'sunfall.tree.1' && typeof LIGHT !== 'undefined')
        write(k, JSON.stringify(LIGHT.mergeTree(json(v[k]), json(read(k)))));
      else if (k === 'sunfall.deeds.1' && typeof LIGHT !== 'undefined')
        write(k, JSON.stringify(LIGHT.mergeDeeds(json(v[k]), json(read(k)))));
      else if (k === 'sunfall.crown.1' && typeof LIGHT !== 'undefined')
        write(k, JSON.stringify(LIGHT.merge(json(v[k]), json(read(k)))));
      else if (first && k === 'sunfall.items.1') {
        const a = json(v[k], []),
          b = json(read(k), []);
        write(k, JSON.stringify([...a, ...b].slice(0, 6)));
      } else if (first && k === 'sunfall.vault.1' && (json(read(k))?.gold || 0) > (json(v[k])?.gold || 0))
        continue;
      else if (k === 'sunfall.best.false') write(k, String(Math.max(+read(k) || 0, +v[k] || 0)));
      else write(k, v[k]);
    }
    try {
      const q = json(read('sunfall.legacy.1'));
      if (q) Object.assign(LEGACY.data, q);
    } catch {}
    try {
      BUILDS.reload();
    } catch {}
    try {
      if (!bankBusy) loadVault();
    } catch {}
    try {
      record = Math.max(record, +read('sunfall.best.false') || 0);
    } catch {}
    meta.at.progress = doc.at;
    keepMeta();
    known = progressNow();
    if (first) touch('progress', true);
  }
  function take(name, doc) {
    if (!doc || !(doc.at > 0) || typeof doc.json !== 'string') return;
    // Another device continued exactly the life you are playing: the last one to continue keeps it.
    if (
      name !== 'progress' &&
      playing &&
      p &&
      !mode &&
      p.c === +name.slice(-1) &&
      p.soul &&
      doc.device !== meta.device
    ) {
      const v = json(doc.json, {});
      if (v.auto?.soul === p.soul) {
        if ((v.claim || 0) > PATHS.claim) {
          PATHS.taken('This life continued on another device');
          takeLife(name, doc);
          PATHS.paintMenu(true);
        } else dirty.add(name);
        return;
      }
    }
    if ((meta.at[name] || 0) >= doc.at) {
      if (meta.at[name] > doc.at) dirty.add(name);
      return;
    }
    if (name !== 'progress' && playing && p && !mode && p.c === +name.slice(-1)) {
      // Wait until this run is over.
      late[name] = doc;
      return;
    }
    if (name === 'progress' && playing) {
      late[name] = doc;
      return;
    }
    delete late[name];
    if (name === 'progress') takeProgress(doc);
    else takeLife(name, doc);
    PATHS.paintMenu(true);
  }
  async function begin() {
    if (LAN || !window.claude?.use) return done('local');
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]),
        id = await user?.id?.();
      if (!db || !id) return done('local');
      const c = db.collection('data/users/' + id),
        docs = await Promise.all(NAMES.map(n => c.doc(n).get()));
      if (docs.some(d => !d.exists && d.metadata?.fromCache)) throw Error('not reachable');
      docs.forEach((d, i) => {
        const n = NAMES[i];
        if (d.exists) take(n, d.data());
        else if (
          n === 'progress'
            ? JSON.stringify(PROGRESS.map(() => null)) !== progressNow()
            : content(n).auto || content(n).lives
        )
          touch(n, true);
      });
      col = c;
      done('cloud');
      flush();
      NAMES.forEach(n =>
        c.doc(n).onSnapshot(
          d => {
            if (d.exists && !d.metadata?.fromCache && !d.metadata?.hasPendingWrites) take(n, d.data());
          },
          () => {},
        ),
      );
    } catch (e) {
      console.warn('Cloud save not available:', e?.message);
      done('error');
    }
  }
  // A small report of your city, so problems can be looked up later: who leads, with which class, runes and relic.
  let reported = 0;
  async function report() {
    if (
      !col ||
      !ready ||
      mode ||
      typeof city === 'undefined' ||
      !city ||
      document.hidden ||
      Date.now() - reported < 90000
    )
      return;
    reported = Date.now();
    try {
      const n = v => +(v || 0).toFixed(1),
        top = [...city.players]
          .sort((a, b) => b.kills - a.kills)
          .slice(0, 14)
          .map(a => ({
            name: a.name,
            you: a === p,
            bot: !!a.bot,
            c: a.c,
            level: a.level,
            kills: a.kills,
            hp: n(a.hp),
            max: C.maxHP(a),
            runes: a.runes,
            school: a.school,
            relic: a.gear?.relic,
            weapon: a.gear?.weapon,
            shield: a.gear?.shield,
            promotion: a.promotion,
            rank: a.ascended?.rank,
            age: n(city.time - a.born),
            dealt: n(a.stats.dealt),
            taken: n(a.stats.taken),
            healed: n(a.stats.healed),
            heals: a.stats.healing,
            posse: a.posse,
          }));
      let runs = [];
      try {
        runs = JSON.parse(localStorage.getItem('sunfall.runs') || '[]').slice(0, 8);
      } catch {}
      await col
        .doc('report')
        .set({
          v: 1,
          at: Date.now(),
          device: meta.device,
          json: JSON.stringify({
            version: PATHS.VERSION || '25',
            time: n(city.time),
            age: city.age,
            bots: city.botMode,
            tally: city.tally,
            top,
            runs,
          }).slice(0, 60000),
        });
    } catch {}
  }
  setInterval(() => {
    report();
    if (!playing) for (const n of Object.keys(late)) take(n, late[n]);
    const now = progressNow();
    if (now !== known) {
      known = now;
      touch('progress');
    }
  }, 3000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const n of dirty) sent[n] = 0;
      const now = progressNow();
      if (now !== known) {
        known = now;
        touch('progress', true);
      } else flush();
    }
  });
  say('local');
  begin();
  // Enter waits a moment for your account, never longer than this.
  const wait = () => (ready ? null : Promise.race([gate, new Promise(r => setTimeout(r, 5000))]));
  // Extra notes next to your save, one document per device.
  function note(name, v) {
    if (!col || !ready) return false;
    const id = (name + '-' + String(meta.device || 'x').replace(/[^a-zA-Z0-9]/g, '')).slice(0, 60);
    col
      .doc(id)
      .set({ v: 1, at: Date.now(), device: meta.device, json: JSON.stringify(v).slice(0, 200000) })
      .catch(() => {});
    return true;
  }
  return {
    touch,
    wait,
    note,
    get ready() {
      return ready;
    },
    get state() {
      return state;
    },
  };
})();
