let s = C.create(),
  me = 100,
  p = null,
  choice = 0,
  aim = null,
  keys = {},
  joy = [0, 0],
  mouse = null,
  fire = false,
  commands = [],
  playing = false,
  last = 0,
  dead = false,
  network = null,
  seq = 0,
  pending = [],
  sending = false,
  record = 0,
  saved = 0;
let unsent = [],
  correctionX = 0,
  correctionY = 0;
// Keep the network send rate at 30 Hz, but predict at the display frame rate.
const INPUT_INTERVAL = 1 / 30,
  MAX_REPLAY_TIME = 0.3;
function recentFrames(frames) {
  // Retain at most 300 ms of outstanding input, independent of display refresh rate.
  let remaining = MAX_REPLAY_TIME,
    start = frames.length;
  while (start > 0 && remaining > 0) {
    const f = frames[--start];
    if (f.dt > remaining) return [{ ...f, dt: remaining }, ...frames.slice(start + 1)];
    remaining -= f.dt;
  }
  return frames.slice(start);
}
// Presentation-only snapshot interpolation. Never modify authoritative state.
let visualHistory = [],
  visualClock = null;

const stage = {},
  actors = new Map();
function stageOf(o) {
  let a = actors.get(o.id);
  if (!a || a.life !== o.life) {
    a = {};
    actors.set(o.id, a);
  } else for (const k in a) if (!(k in o)) delete a[k];
  return Object.assign(a, o);
}
// Wifi hands packets over in bursts. Look back just far enough that there is always a next picture.
const arrivals = [];
function smoothing(w) {
  const now = performance.now() / 1000; // The city itself stood still for a moment: its clock is behind for good, so start counting again.
  if (arrivals.length > 8 && Math.min(now - w.time, ...arrivals.slice(-7)) - Math.min(...arrivals) > 0.045)
    arrivals.splice(0, arrivals.length - 7);
  arrivals.push(now - w.time);
  if (arrivals.length > 45) arrivals.shift();
  const q = [...arrivals].sort((a, b) => a - b),
    late = q[Math.floor(q.length * 0.96)] - q[0];
  NET.stats.jitter = late;
  const want = Math.max(
    NET.hosting ? 0.045 : 0.07,
    Math.min(0.3, late + (NET.stats.loss > 0.02 ? 0.08 : 0.045)),
  );
  NET.stats.delay += (want - NET.stats.delay) * (want > NET.stats.delay ? 0.12 : 0.02);
}
function visualReset() {
  visualHistory = [];
  visualClock = null;
  actors.clear();
  arrivals.length = 0;
}
function visualPush(w) {
  if (visualHistory.length && w.time <= visualHistory.at(-1).time) return;
  visualHistory.push({
    at: performance.now(),
    time: w.time,
    players: w.players.map(a => ({ ...a })),
    shots: w.shots.map(a => ({ ...a })),
    fx: w.fx.map(a => ({ ...a })),
  });
  smoothing(w);
  if (visualHistory.length > 90) visualHistory.shift();
}
function visualDraw(dt) {
  if (!visualHistory.length) visualPush(s);
  const latest = visualHistory.at(-1),
    delay = NET.stats.delay,
    target = arrivals.length
      ? performance.now() / 1000 - Math.min(...arrivals.slice(-20)) - delay
      : latest.time - delay;
  if (visualClock === null || Math.abs(visualClock - target) > 0.35) visualClock = target;
  else {
    const off = target - visualClock;
    visualClock = Math.min(
      latest.time,
      visualClock + dt * (1 + (Math.abs(off) < 0.012 ? 0 : Math.max(-0.12, Math.min(0.12, off * 0.8)))),
    );
  }
  const t = Math.max(visualHistory[0].time, visualClock);
  while (visualHistory.length > 2 && visualHistory[1].time <= t) visualHistory.shift();
  const a = visualHistory[0],
    b = visualHistory[1] || a,
    k = b.time === a.time ? 0 : Math.max(0, Math.min(1, (t - a.time) / (b.time - a.time)));
  const mix = (x, y) => x + (y - x) * k;
  const players = a.players
    .filter(o => o.id !== me)
    .map(o => {
      const n = b.players.find(q => q.id === o.id && q.life === o.life && q.z === o.z);
      if (!n || Math.hypot(n.x - o.x, n.y - o.y) > 2) return stageOf(o);
      return stageOf({
        ...o,
        x: mix(o.x, n.x),
        y: mix(o.y, n.y),
        angle: o.angle + Math.atan2(Math.sin(n.angle - o.angle), Math.cos(n.angle - o.angle)) * k,
      });
    });
  const hero = stageOf({ ...p, x: p.x + correctionX, y: p.y + correctionY });
  players.push(hero);
  const fly = (q, d) => ({
      ...q,
      x: q.x + Math.cos(q.angle) * q.speed * d,
      y: q.y + Math.sin(q.angle) * q.speed * d,
    }),
    ahead = Math.min(0.05, (performance.now() - latest.at) / 1000);
  const shots = [
    ...a.shots.filter(q => q.id !== me && q.end > t).map(q => fly(q, t - a.time)),
    ...latest.shots.filter(q => q.id === me).map(q => fly(q, ahead)),
  ];
  for (const k in stage) if (!(k in s)) delete stage[k];
  draw(Object.assign(stage, s, { time: t, players, shots, fx: a.fx.filter(f => f.end > t) }), hero);
}
const point = e => ({ x: (e.x - ox) / zoom / S + p.z, y: (e.y - oy) / zoom / S + p.z, z: p.z }),
  cmd = (...a) => commands.push(a),
  btn = (name, fn) => {
    let b = document.createElement('button');
    b.textContent = name;
    b.onclick = fn;
    return b;
  };
function choose(i) {
  choice = i;
  if ($('loadouts')?.onclick) {
    loadDesktop();
    selectBuild();
  }
  $('pathPreview').textContent =
    '3 kills  ·  ' +
    C.paths[i].map(x => x[0]).join(' or ') +
    '     /     6 kills  ·  Pursuit or Breakaway     /     25 kills in one life  ·  Ascend';
  const picks = $('specialPick');
  picks.options[0].textContent = C.classes[i].skills[1][0];
  C.paths[i].forEach(([name], j) => (picks.options[j + 1].textContent = name));
  $('labNotes').textContent =
    'Lv 4 · ' +
    C.mastery[i].join(' · ') +
    '   /   ' +
    C.paths[i].map(([n, d]) => n + ' · ' + d).join('   /   ');
  [...$('cards').children].forEach((el, j) => el.setAttribute('aria-pressed', j === i));
  let a = C.classes[i];
  $('kit').textContent =
    a.skills
      .map(x => x[0])
      .concat(i === 2 ? ['Vault'] : [])
      .join('   ·   ') +
    '   /   ' +
    a.hp +
    ' HP   ·   ' +
    a.mp +
    ' MP';
}
C.classes.forEach((a, i) => {
  let b = btn('', () => choose(i));
  b.className = 'card';
  b.style.setProperty('--pos', i * 50 + '%');
  b.style.setProperty('--accent', a.color);
  b.innerHTML =
    '<canvas class="heroArt" width="600" height="600" aria-hidden="true"></canvas><i></i><div class="copy"><small>' +
    ['Arcane', 'Vanguard', 'Marksman'][i] +
    '</small><h2>' +
    a.name +
    '</h2><span>' +
    ['Line up a piercing beam', 'Charge into a crowd', 'Kite and fire a volley'][i] +
    '</span></div>';
  $('cards').append(b);
});
choose(0);
$('mode').textContent = LAN ? 'LAN · Shared city' : 'Solo · 14 bots · Cool Head v27.1';
$('guide').onclick = () => $('help').showModal();
$('close').onclick = () => $('help').close();
function clear() {
  heldCast = null;
  heldSides.clear();
  closeFloor();
  stopWheel();
  resetTouch();
  fire = false;
  mouse = null;
  aim = null;
  joy = [0, 0];
  keys = {};
  commands = [];
  $('stick').style.transform = '';
}
// Keep the wire baseline separate from the locally predicted simulation state.
function decodeDelta(packet, baseline) {
  if (packet.sf !== 1) return { snapshot: packet, baseline };
  if (!Number.isSafeInteger(packet.n)) throw Error('snapshot sequence');
  if (packet.full)
    return { snapshot: structuredClone(packet.full), baseline: { n: packet.n, state: packet.full } };
  if (!baseline || packet.base !== baseline.n || packet.n !== baseline.n + 1 || !Array.isArray(packet.ops))
    throw Error('snapshot baseline');
  let state = structuredClone(baseline.state);
  for (const op of packet.ops) {
    const [path, value] = op;
    if (!Array.isArray(path) || path.some(k => ['__proto__', 'constructor', 'prototype'].includes(k)))
      throw Error('snapshot path');
    if (!path.length) {
      if (op.length !== 2) throw Error('snapshot root');
      state = value;
      continue;
    }
    let target = state;
    for (const k of path.slice(0, -1)) {
      if (!Object.hasOwn(target, k)) throw Error('snapshot path');
      target = target[k];
    }
    const key = path[path.length - 1];
    if (op.length === 1) delete target[key];
    else target[key] = value;
  }
  return { snapshot: structuredClone(state), baseline: { n: packet.n, state } };
}
let reconnecting = false,
  reconnectSince = 0,
  reconnectAttempt = 0,
  reconnectTimer = null,
  lastPacket = 0;
function reconnectLater(ws) {
  if (!playing || network !== ws) return;
  if (!reconnecting) {
    reconnecting = true;
    reconnectSince = Date.now();
    reconnectAttempt = 0;
    clear();
    pending = [];
    unsent = [];
    saved = 0;
  }
  if (Date.now() - reconnectSince >= 60000) {
    finish();
    $('title').textContent = 'Connection expired · Join again';
    return;
  }
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(
    () => {
      if (playing && network === ws) connectGame();
    },
    Math.min(5000, 300 * 2 ** Math.min(reconnectAttempt++, 5)),
  );
}
function connectGame() {
  const ws = NET.socket();
  network = ws;
  lastPacket = performance.now();
  ws.onclose = () => reconnectLater(ws);
  ws.onerror = () => {
    if (network === ws) ws.close();
  };
  let wireBaseline = null;
  ws.onmessage = e => {
    if (!playing || network !== ws) return;
    let snap;
    snap = e.data;
    if (!snap?.players) {
      return;
    }
    const resumed = reconnecting;
    if (resumed) {
      reconnecting = false;
      reconnectSince = 0;
      reconnectAttempt = 0;
      resetArena();
    }
    lastPacket = performance.now();
    const changed =
        resumed ||
        !!snap.spar !== !!s.spar ||
        snap.epoch !== s.epoch ||
        snap.players.find(o => o.id === me)?.life !== p.life,
      old = p,
      vx = old.x + correctionX,
      vy = old.y + correctionY;
    if (changed) resetArena();
    else if (snap.time < s.time) return;
    s = snap;
    visualPush(snap);
    p = s.players.find(o => o.id === me);
    if (!p) {
      p = old;
      finish();
      $('title').textContent = 'Session ended · Join again';
      return;
    }
    pending = pending.filter(m => m.seq > (p.ack || 0));
    const replay = recentFrames(pending.flatMap(m => m.frames).concat(unsent));
    for (const f of replay) predict(f, f.dt);
    if (!changed && old.z === p.z && Math.hypot(vx - p.x, vy - p.y) < 1.25) {
      correctionX = vx - p.x;
      correctionY = vy - p.y;
    } else correctionX = correctionY = 0;
  };
}
function finish(died = false, parked = false) {
  if (!playing) return;
  if ($('backpack').open) $('backpack').close();
  if (LAN && window.token)
    NET.fetch('/leave', {
      method: 'POST',
      body: JSON.stringify({ token: window.token }),
      keepalive: true,
    }).catch(() => {});
  playing = false;
  clearTimeout(reconnectTimer);
  reconnecting = false;
  reconnectSince = 0;
  pathOpen = false;
  pathDrawn = '';
  $('pathPanel').hidden = $('pathReady').hidden = true;
  shopping = false;
  clear();
  network?.close();
  network = null;
  $('hud').hidden = true;
  $('menu').hidden = false;
  if (!mode) record = Math.max(record, p.kills);
  $('title').textContent = (died ? 'Fallen' : 'Run ended') + ' · ' + p.kills + ' kills · Best ' + record;
  $('enter').textContent = 'Enter free →';
  $('leave').blur();
  if (!parked && mode < 4) logRun(died);
  if (typeof LEGACY !== 'undefined') LEGACY.finished(died, parked);
  if (died && typeof PATHS !== 'undefined') PATHS.recap();
  if (mode === 4) WAR.done();
  if (mode === 6) LIGHT.done();
  endLife(died);
}
$('leave').onclick = () => {
  if (typeof PATHS !== 'undefined' && PATHS.leave()) return;
  if (!s.spar) finish();
  else if (LAN) cmd('yield');
  else returnFromSpar('Spar conceded');
};
let startedAt = '';
$('enter').onclick = async () => {
  if (playing || bankBusy) return;
  try {
    sound ??= new AudioContext();
    sound.resume();
  } catch {}
  if (!mode && !LAN && typeof SAVES !== 'undefined') {
    if (!SAVES.ready) $('title').textContent = 'Loading your characters…';
    await SAVES.wait();
    if (playing) return;
  }
  previous = {};
  lastHP = 0;
  $('atlas').hidden = true;
  loadDesktop();
  let name = characterName(),
    side = mode ? 0 : $('side').selectedIndex;
  if (LAN) {
    try {
      if (!PARTY.ready()) return;
      $('enter').disabled = true;
      PARTY.entering(true);
      const hero = LIGHT.hero(choice, name);
      let r;
      try {
        for (let i = 0; ; i++)
          try {
            r = await NET.fetch('/join', { method: 'POST', body: JSON.stringify(hero) });
            break;
          } catch (e) {
            if (i >= 3) throw e;
            PARTY.tell('Still looking for the city…', 9000);
          }
        PARTY.tell('');
      } finally {
        $('enter').disabled = false;
        PARTY.entering(false);
      }
      if (r.status === 409) {
        PARTY.tell('The city is full');
        return;
      }
      if (!r.ok) throw Error('Join rejected');
      let a = await r.json();
      LIGHT.entered(hero, a);
      me = a.id;
      s = a.s;
      window.token = a.token;
      seq = 0;
      pending = [];
      sending = false;
      saved = 0;
      unsent = [];
      correctionX = correctionY = 0;
      visualReset();
      visualPush(s);
      connectGame();
    } catch (e) {
      console.warn('Join', e);
      PARTY.tell('Cannot reach the city. Try again in a moment.', 3500);
      return;
    }
  } else if (mode === 4) s = WAR.create(name);
  else if (mode === 6) s = LIGHT.create(name);
  else if (mode === 5) s = SKILL.create(me, name, choice === 1 ? 1 : 0, DUELUI.level);
  else {
    s = mode ? C.create() : city;
    const back = typeof PATHS === 'undefined' ? false : PATHS.enter(s);
    if (back === null) return;
    if (!back)
      C.equip(
        C.spawn(s, me, choice, name, false, side),
        $('pack').selectedIndex,
        typeof BUILDS !== 'undefined' ? BUILDS.chosen(choice) : undefined,
        typeof BUILDS !== 'undefined' ? BUILDS.school(choice) : 0,
      );
  }
  if (!mode) startRanks = census(s);
  if (!LAN && !mode && paid && s.players.some(o => o.id === me)) {
    const hero = s.players.find(o => o.id === me);
    paid.extra.forEach((n, i) => {
      if (!C.runeAllowed(hero.c, i)) return;
      hero.stock[i] = (hero.stock[i] || 0) + n * C.deals[i][0];
    });
    hero.stats.bankSpent = priceOf(paid);
    paid = null;
  }
  p = s.players.find(a => a.id === me);
  startedAt = side === 2 ? C.district(p) : '';
  const legacy = typeof LEGACY === 'undefined' ? null : LEGACY;
  if (mode === 4) WAR.start();
  else if (mode === 6) LIGHT.start();
  else if (mode === 3) legacy.trial();
  else if (mode && mode !== 5) practice();
  if (mode !== 5) legacy?.start();
  if (typeof BUILDS !== 'undefined') BUILDS.start();
  frames = 0;
  fpsStart = performance.now();
  playing = true;
  clear();
  $('menu').hidden = true;
  $('hud').hidden = false;
  $('enter').blur();
  $('skills').replaceChildren();
  $('perks').replaceChildren();
  $('perks').hidden = true;
  if (mode === 5) DUELUI.open();
  C.classes[choice].skills.forEach(([name], i) => {
    let b = btn('', null);
    b.style.setProperty('--tone', [C.classes[choice].color, '#b85c2a', '#27946a', '#267495', '#7043b9'][i]);
    b.title = name;
    b.setAttribute('aria-label', name);
    b.onpointerdown = e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      mouse = null;
      if (i === 2 || i === 3) {
        cmd(i);
        return;
      }
      if (aim?.i === 4 && i === 4) {
        aim = null;
        return;
      }
      aim = { i, x: e.x, y: e.y, sx: e.x, sy: e.y, pid: e.pointerId };
      if (i === 0) {
        const id = e.pointerId;
        setTimeout(() => {
          if (aim?.pid === id && !aim.drag) {
            aim.auto = true;
            fire = true;
          }
        }, 165);
      }
    };
    b.onpointermove = e => {
      if (aim?.pid === e.pointerId && !aim.auto && Math.hypot(e.x - aim.sx, e.y - aim.sy) > 13) {
        let dx = e.x - aim.sx,
          dy = e.y - aim.sy,
          l = Math.min(1, 130 / Math.hypot(dx, dy));
        aim.drag = true;
        aim.x = ox + (p.x - p.z) * S * zoom + dx * l * zoom * 1.35;
        aim.y = oy + (p.y - p.z) * S * zoom + dy * l * zoom * 1.35;
      }
    };
    b.onpointerup = e => {
      if (aim?.pid !== e.pointerId) return;
      if (aim.auto) {
        fire = false;
        aim = null;
      } else if (aim.drag) release();
      else if (i === 4) {
        aim = { i: 4, x: innerWidth / 2, y: innerHeight * 0.54 - 2 * S * zoom };
      } else {
        cmd(i);
        aim = null;
      }
    };
    b.onpointercancel = clear;
    $('skills').append(b);
  });
  collapsed = false;
  arrangePins();
};
function release() {
  if (!aim) return;
  let q = point(aim);
  cmd(aim.i, q.x, q.y, aim.id);
  aim = null;
}
c.onpointerdown = e => {
  if (!playing) return;
  if (sideKey(e.button)) return;
  if (e.button !== 0) {
    if (heldCast) {
      heldCast = null;
      return;
    }
    stopWheel();
    aim = null;
    const q = point(e);
    let b = C.candidatesFor(s, p).find(a => Math.hypot(a.x - q.x, a.y - 0.55 - q.y) < 0.95);
    cmd('focus', b?.id ?? null);
    return;
  }
  c.setPointerCapture(e.pointerId);
  if (armed !== null) {
    spendGesture(point(e));
    return;
  }
  if (aim?.i === 4) {
    aim.x = e.x;
    aim.y = e.y;
    aim.pid = e.pointerId;
    return;
  }
  let q = point(e),
    b = s.boxes.find(a => C.D(a, q) < 0.67 && C.D(a, p) < 1.95 && a.z === p.z);
  if (b) {
    aim = { x: e.x, y: e.y, i: 'box', id: b.id, pid: e.pointerId };
    return;
  }
  if (mouseWheel && e.pointerType === 'mouse') return pcDown(e);
  mouse = { x: e.x, y: e.y };
  fire = true;
};
c.onpointermove = e => {
  if (!playing) return;
  if (dragWheel && dragWheel.id === e.pointerId) {
    dragWheel.latest = mouse = { x: e.x, y: e.y };
    return pcDrag(dragWheel, e);
  }
  if (aim) {
    aim.x = e.x;
    aim.y = e.y;
  } else if (e.pointerType === 'mouse' || fire) mouse = { x: e.x, y: e.y };
};
c.onpointerup = e => {
  fire = false;
  if (dragWheel) return pcUp(e);
  if (aim) {
    aim.x = e.x;
    aim.y = e.y;
    release();
  }
  if (e.pointerType !== 'mouse') mouse = null;
};
c.onpointercancel = clear;
c.oncontextmenu = e => e.preventDefault();
onkeydown = e => {
  if ($('backpack').open || $('layoutDialog').open) return;
  if ($('pcPanel').open) return keyInput(e);
  if (e.ctrlKey || e.altKey || e.metaKey || !playing || $('commons').open || $('armory').open) return;
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 'escape') {
    heldCast = null;
    closeFloor();
    pathOpen = false;
  }
  if (
    typeof BUILDS !== 'undefined' &&
    BUILDS.built() &&
    !e.shiftKey &&
    ('12345678qfxr'.includes(k) || k === 'tab')
  ) {
    e.preventDefault();
    if (!e.repeat) BUILDS.key(k);
    return;
  }
  if (k === 'tab') {
    e.preventDefault();
    if (!e.repeat) cycle();
    return;
  }
  if (e.repeat) return;
  if (k === 'escape') {
    stopWheel();
    armRune(null);
    aim = null;
    fire = false;
  }
  if (k === 'shift') return;
  const index = allKeys().indexOf(chord(inputKey(e), e.shiftKey));
  if (index >= 0) {
    e.preventDefault();
    useHotkey(index, inputKey(e));
    return;
  }
  if (k === 'i' && !e.shiftKey) {
    e.preventDefault();
    openBackpack();
    return;
  }
  if (e.shiftKey && 'bgeurfq'.includes(k)) return;
  if (k === 'b') trade();
  if (k === 'g') cmd('break');
  if (k === 'u') $('pathReady').onclick();
  if (k === 'e') floorKey();
  if (castMode === 'release' && (k === 'r' || (k === 'q' && p.c !== 1)))
    return beginCast(k === 'r' ? 3 : 4, k);
  if (k === 'r') armRune(null);
  if (k === 'r') aim = aim ? null : { i: 4, ...(mouse || { x: innerWidth / 2, y: innerHeight * 0.54 - 70 }) };
  if (k === 'q') {
    let q = p.focus == null && mouse && point(mouse);
    cmd(1, q?.x, q?.y);
  }
  if (k === 'f') cmd(2);
  if (k === ' ') e.preventDefault();
};
onkeyup = e => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  endCast(inputKey(e));
  if (k === 'e' && floorHold?.id === null) releaseFloor();
};
onblur = clear;
let pad = $('joy');
pad.onpointerdown = e => {
  pad.setPointerCapture(e.pointerId);
  pad.onpointermove(e);
};
pad.onpointermove = e => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  let b = pad.getBoundingClientRect(),
    x = e.x - b.x - b.width / 2,
    y = e.y - b.y - b.height / 2,
    l = Math.max(32, Math.hypot(x, y));
  joy = [x / l, y / l];
  $('stick').style.transform = 'translate(' + joy[0] * 32 + 'px,' + joy[1] * 32 + 'px)';
};
pad.onlostpointercapture = () => {
  joy = [0, 0];
  $('stick').style.transform = '';
};
// Each finger owns its gesture until release, even outside its original target.
// Device controls stay separate from the character's shared preset.
const numbers = '12345678',
  nearby = '12345zct',
  prefsPC = 'sunfall.desktop.1';
const legal = k =>
  typeof k === 'string' &&
  ((/^(m[45]|[a-z0-9])$/.test(k) && !'wasdqefrbgum'.includes(k)) ||
    (/^shift\+(m[45]|[a-z0-9])$/.test(k) && !/^shift\+[wasdm]$/.test(k)));
const chord = (key, shift) => (shift ? 'shift+' + key : key);
const keyName = k => k.replace('shift+', '⇧').toUpperCase();
const inputKey = e => (/^Digit\d$/.test(e.code) ? e.code.slice(-1) : e.key.toLowerCase());
const freeMove = used => [...'xvctz567890ijklopnhy1234'].find(k => !used.includes(k));
let hotkeys, extraKeys, moveKey, pcActions, showBoth;
let mouseWheel = true,
  castMode = 'release',
  capture = -1,
  dragWheel = null,
  wheelDistance = 40;
const allKeys = () => [...hotkeys, ...extraKeys, moveKey];
const pcAction = (i, map = bindings) => classAction(pcActions[i] ?? map[i % 8], choice);
{
  let n = null;
  try {
    n = localStorage.getItem('sunfall.name') || (localStorage.getItem('sunfall.legacy.1') ? 'Narayan' : '');
  } catch {}
  if (n) $('name').value = n;
  $('name').addEventListener('change', () => {
    try {
      localStorage.setItem('sunfall.name', characterName());
    } catch {}
  });
}
const characterName = () =>
  $('name')
    .value.trim()
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .slice(0, 14) || 'Guest';
const pcPrefix = 'sunfall.desktop.3.';
const profileKey = () => pcPrefix + choice + '.' + characterName().toLowerCase();
function copySources() {
  const list = $('copyFrom');
  list.replaceChildren();
  let count = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith(pcPrefix) || k === profileKey()) continue;
      const [hero, name] = k.slice(pcPrefix.length).split('.');
      if (!name || !C.classes[hero]) continue;
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent =
        (JSON.parse(localStorage.getItem(k))?.character || name) + ' · ' + C.classes[hero].name;
      list.append(opt);
      count++;
    }
  } catch {}
  $('copyBinds').disabled = !count;
  list.hidden = !count;
  $('copyNote').textContent = count
    ? 'Copies keys only. Your skills stay in place.'
    : 'Save another character’s bindings to copy them here.';
}
$('copyBinds').onclick = () => {
  const src = $('copyFrom').value;
  if (!src.startsWith(pcPrefix) || src === profileKey()) return;
  try {
    const a = JSON.parse(localStorage.getItem(src));
    retireControl(a);
    const all = [...a.keys, ...a.extra, a.move];
    if (a.keys.length !== 8 || a.extra.length !== 8 || !all.every(legal) || new Set(all).size !== 17)
      throw Error();
    rememberBars();
    hotkeys = a.keys.slice();
    extraKeys = a.extra.slice();
    moveKey = a.move;
    saveKeys('Shortcuts copied. Future changes stay with ' + characterName() + '.');
  } catch {
    $('keyHint').textContent = 'Could not load those bindings.';
  }
};
function retireControl(pc) {
  const bars = [pc.keys, pc.extra].filter(Array.isArray);
  const used = [...bars.flat(), pc.move];
  if (!used.includes('control')) return;
  const next = freeMove(used);
  if (pc.move === 'control') pc.move = next;
  for (const bar of bars) {
    const at = bar.indexOf('control');
    if (at >= 0) bar[at] = next;
  }
}
const standardDesktop = [
  {
    keys: ['1', '2', '3', 'v', 'shift+r', 't', 'm4', 'm5'],
    extra: ['shift+1', 'shift+2', 'shift+3', 'shift+4', 'shift+5', 'shift+m4', 'shift+7', 'shift+m5'],
    move: 'x',
    actions: [8, 0, 4, 14, 2, 16, null, 5, 15, 18, 15, 1, 12, 13, 14, 18],
    both: true,
    wheel: true,
    castMode: 'release',
    wheelDistance: 40,
  },
  {
    keys: ['1', '2', '3', 'v', 'shift+r', 't', 'm4', 'm5'],
    extra: ['shift+1', 'shift+2', 'shift+3', 'shift+4', 'shift+5', 'shift+m4', 'shift+7', 'shift+m5'],
    move: 'x',
    actions: [6, 13, 12, 16, null, 15, 14, 5, 2, 20, 12, 9, 3, 1, 12, 20],
    both: false,
    wheel: true,
    castMode: 'release',
    wheelDistance: 40,
  },
  {
    keys: ['1', '2', '3', '4', '5', '6', '7', '8'],
    extra: ['shift+1', 'shift+2', 'shift+3', 'shift+4', 'shift+5', 'shift+6', 'shift+7', 'shift+8'],
    move: 'x',
    actions: [null, null, null, null, null, null, null, null, 18, 2, 19, 9, 12, 13, 14, 15],
    both: false,
    wheel: true,
    castMode: 'release',
    wheelDistance: 40,
  },
];
function loadDesktop(reset = false) {
  let pc = {};
  try {
    const current = localStorage.getItem(profileKey());
    pc = reset
      ? standardDesktop[choice]
      : JSON.parse(
          current ||
            localStorage.getItem('sunfall.desktop.2.' + choice) ||
            JSON.stringify(standardDesktop[choice]),
        ) || standardDesktop[choice];
    retireControl(pc);
  } catch {
    pc = standardDesktop[choice];
  }
  const valid = a => Array.isArray(a) && a.length === 8 && a.every(legal) && new Set(a).size === 8;
  hotkeys = valid(pc.keys) ? pc.keys.slice() : [...numbers];
  extraKeys = valid(pc.extra) ? pc.extra.slice() : hotkeys.map(k => chord(k, true));
  if (new Set([...hotkeys, ...extraKeys]).size !== 16 || !extraKeys.every(legal)) {
    hotkeys = [...numbers];
    extraKeys = hotkeys.map(k => chord(k, true));
  }
  moveKey =
    legal(pc.move) && ![...hotkeys, ...extraKeys].includes(pc.move)
      ? pc.move
      : freeMove([...hotkeys, ...extraKeys]);
  pcActions = [...Array(8).fill(null), 18, 2, 19, 9, 12, 13, 14, choice === 1 ? 20 : 15];
  if (Array.isArray(pc.actions) && pc.actions.length === 16)
    pc.actions.forEach((v, i) => {
      if (
        v === null ||
        (Number.isInteger(v) &&
          v >= 0 &&
          (v <= 19 || v === 21 || (v === 22 && choice === 2) || (v === 20 && choice !== 0)) &&
          v !== 17)
      )
        pcActions[i] = v === null ? null : classAction(v, choice);
    });
  showBoth = !!pc.both;
  mouseWheel = pc.wheel !== false;
  castMode = ['release', 'press', 'manual'].includes(pc.castMode)
    ? pc.castMode
    : pc.quick
      ? 'press'
      : 'release';
  wheelDistance = [25, 40, 60].includes(pc.wheelDistance) ? pc.wheelDistance : 40;
  capture = -1;
}
// A browser can consume Ctrl+W without sending a key event. Request the
// native leave warning for an active run independently of modifier state.
window.addEventListener('beforeunload', e => {
  if (playing) {
    e.preventDefault();
    e.returnValue = true;
  }
});
loadDesktop();
// pointerdown fires only for the first held mouse button. Use mousedown for
// activation so a thumb press also works while holding another button.
const sideKey = button => (button === 3 ? 'm4' : button === 4 ? 'm5' : null);
const heldSides = new Set();
function sideContext() {
  if ($('pcPanel').open) return 'setup';
  if (
    !playing ||
    $('backpack').open ||
    $('layoutDialog').open ||
    $('commons').open ||
    $('armory').open ||
    $('help').open ||
    $('journal').open ||
    $('board').open
  )
    return null;
  return 'play';
}
function sideMouse(e) {
  const raw = sideKey(e.button),
    key = raw && chord(raw, e.shiftKey);
  if (!key || (e.pointerType && e.pointerType !== 'mouse')) return;
  const context = sideContext();
  if (!context && !heldSides.has(raw)) return;
  e.stopImmediatePropagation();
  // Cancelling pointerdown would suppress the compatibility mousedown.
  if (e.type === 'pointerdown' || e.type === 'pointerup') return;
  e.preventDefault();
  if (e.type === 'mouseup' || e.type === 'auxclick') {
    heldSides.delete(raw);
    if (e.type === 'mouseup' && heldCast?.owner === raw) {
      mouse = { x: e.clientX, y: e.clientY };
      endCast(raw);
    }
    return;
  }
  if (heldSides.has(raw)) return;
  heldSides.add(raw);
  if (e.ctrlKey) return;
  if (context === 'setup') {
    if (bindTarget() >= 0) bindKey(key);
    else editKeys(key.toUpperCase() + ' detected. Choose a slot first.');
    return;
  }
  const index = allKeys().indexOf(key);
  if (index >= 0) {
    mouse = { x: e.clientX, y: e.clientY };
    useHotkey(index, raw);
  }
}
for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'auxclick'])
  window.addEventListener(type, sideMouse, true);
let heldCast = null;
function beginCast(id, owner) {
  stopWheel();
  aim = null;
  armRune(null);
  heldCast = { id, owner, z: p.z, hero: p.c };
}
function endCast(owner) {
  const h = heldCast;
  if (!h || owner !== h.owner) return;
  heldCast = null;
  if (sideContext() !== 'play' || !mouse || p.hp <= 0 || p.z !== h.z || p.c !== h.hero) return;
  const q = point(mouse);
  castPoint(h.id, q);
}
function releaseMode(id) {
  return castMode === 'release' && !instant(id) && !(p.c === 1 && id === 4) && !(p.c === 0 && id === 13);
}
function useHotkey(index, owner) {
  const id = index === 16 ? 6 : pcAction(index);
  if (releaseMode(id)) return beginCast(id, owner);
  if (index === 16) return cmd(3);
  if (castMode === 'release' && id === 4 && p.c === 1) return cmd(1);
  if (castMode === 'release' && id === 13 && p.c === 0) return cmd('book', p.x, p.y, 1);
  if (castMode === 'press' && mouse && !instant(id)) {
    stopWheel();
    aim = null;
    armRune(null);
    castPoint(id, point(mouse));
  } else selectSlot(index);
}
window.addEventListener(
  'pointermove',
  e => {
    if (playing && e.pointerType === 'mouse' && Number.isFinite(e.clientX))
      mouse = { x: e.clientX, y: e.clientY };
  },
  true,
);
function stopWheel() {
  if (dragWheel) {
    dragWheel = null;
    wheel.hidden = true;
    wheel.classList.toggle('eight', eight);
    for (let i = 4; i < 8; i++) wheel.children[i].hidden = !eight;
  }
}
function selectSlot(i) {
  stopWheel();
  aim = null;
  fire = false;
  const id = pcAction(i);
  armRune(armed === id ? null : id);
}
function pcDown(e) {
  wheel.classList.add('eight');
  for (let i = 4; i < 8; i++) wheel.children[i].hidden = false;
  const t = (dragWheel = { id: e.pointerId, x: e.x, y: e.y, distance: wheelDistance });
  mouse = { x: e.x, y: e.y };
  setTimeout(() => {
    if (dragWheel === t && wheel.hidden) selectRune(t, t.latest?.x ?? t.x, t.latest?.y ?? t.y, true);
  }, 155);
}
function pcDrag(t, e) {
  if (wheel.hidden && Math.hypot(e.x - t.x, e.y - t.y) < t.distance) return;
  selectRune(t, e.x, e.y);
}
function pcUp(e) {
  const t = dragWheel;
  if (!t || t.id !== e.pointerId || e.button !== 0) return;
  pcDrag(t, e);
  const opened = !wheel.hidden;
  stopWheel();
  if (t.swiped) {
    armRune(t.slot == null ? null : bindings[t.slot]);
    return;
  }
  if (!opened) {
    const q = point(e);
    cmd(0, q.x, q.y + 12 / S);
  }
}
let hovered = -1,
  dragBar = null;
const undoBars = [];
const pcMap = () => ($('armory').open ? draft.wheel : bindings);
const bindTarget = () => (hovered >= 0 ? hovered : capture);
const slotName = i => (i === 16 ? 'Movement' : actionLabel(pcAction(i, pcMap()), choice));
function rememberBars() {
  undoBars.push([hotkeys.slice(), extraKeys.slice(), moveKey, pcActions.slice()]);
  if (undoBars.length > 40) undoBars.shift();
}
$('undoPC').onclick = () => {
  if (!undoBars.length) return;
  [hotkeys, extraKeys, moveKey, pcActions] = undoBars.pop();
  saveKeys('Last edit undone.');
};
function placeBarSkill(to, id, from = -1) {
  if (to < 0 || to >= 16 || to === from) return;
  rememberBars();
  // Resolve wheel links before moving. Never change the mobile loadout.
  if (from >= 0) pcActions[from] = pcAction(to, pcMap());
  pcActions[to] = id;
  saveKeys(
    from >= 0
      ? 'Skills swapped. Shortcuts stayed in place.'
      : slotName(to) + ' assigned to ' + keyName(allKeys()[to]) + '.',
  );
}
function stopBarDrag() {
  if (!dragBar) return;
  dragBar.source.classList.remove('lift');
  dragBar.target?.classList.remove('drop');
  dragBar = null;
  $('barGhost').hidden = true;
}
function barTile(id, i) {
  const name = actionLabel(id, choice),
    key = i < 0 ? '' : keyName(allKeys()[i]);
  const b = btn('', e => {
    if (i >= 0) {
      capture = i;
      editKeys('Press a shortcut or choose a skill below.');
      return;
    }
    if (capture >= 0 && capture < 16) placeBarSkill(capture, id);
    else $('keyHint').textContent = 'Drag ' + name + ' to a slot, or click a slot first.';
  });
  b.className = 'barTile';
  b.title = name + ' · ' + infoFor(id, choice)[2];
  b.setAttribute('aria-label', (key ? key + ' · ' : '') + name);
  b.innerHTML = sigil(id, choice) + '<span>' + name + '</span>';
  if (i >= 0) {
    b.dataset.slot = String(i);
    b.innerHTML +=
      '<kbd>' + key + '</kbd>' + (pcActions[i] == null ? '<small>' + symbols[i] + '</small>' : '');
    b.setAttribute('aria-pressed', String(i === capture));
    watchBinding(b, i);
  }
  b.onpointerdown = e => {
    if (e.button !== 0 || dragBar) return;
    b.setPointerCapture(e.pointerId);
    dragBar = { pid: e.pointerId, x: e.clientX, y: e.clientY, source: b, active: false };
  };
  b.onpointermove = e => {
    const d = dragBar;
    if (!d || e.pointerId !== d.pid || d.source !== b) return;
    const ghost = $('barGhost');
    if (!d.active) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.active = true;
      b.classList.add('lift');
      ghost.innerHTML = sigil(id, choice);
      ghost.hidden = false;
    }
    ghost.style.left = e.clientX + 'px';
    ghost.style.top = e.clientY + 'px';
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('#pcPanel [data-slot]');
    if (hit !== d.target) {
      d.target?.classList.remove('drop');
      d.target = hit;
      hit?.classList.add('drop');
    }
  };
  b.onpointerup = e => {
    if (dragBar?.pid !== e.pointerId) return;
    b.onpointermove(e);
    const { active, target } = dragBar;
    stopBarDrag();
    if (!active) return;
    // Rebuild even after a cancelled drag to discard the synthetic click.
    const to = target ? Number(target.dataset.slot) : -1;
    if (to < 0 || to === i) editKeys('Layout unchanged.');
    else placeBarSkill(to, id, i);
  };
  b.onlostpointercapture = b.onpointercancel = e => {
    if (dragBar?.pid === e.pointerId) stopBarDrag();
  };
  return b;
}
function watchBinding(b, i) {
  b.onpointerenter = () => {
    if (!dragBar) hovered = i;
  };
  b.onpointerleave = () => {
    if (hovered === i) hovered = -1;
  };
}
watchBinding($('moveBind'), 16);
function editKeys(msg = 'Hover to bind. Reusing a shortcut swaps the two keys.') {
  hovered = -1;
  $('keyHint').textContent = msg;
  $('pcClass').textContent = characterName() + ' · ' + C.classes[choice].name + ' · PC controls';
  $('bothBars').checked = showBoth;
  $('undoPC').disabled = !undoBars.length;
  $('moveBind').textContent = keyName(moveKey) + ' · Movement';
  $('moveBind').setAttribute('aria-pressed', String(capture === 16));
  $('followWheel').hidden = capture < 0 || capture >= 8 || pcActions[capture] == null;
  const map = pcMap();
  for (const [row, offset] of [
    ['keyList', 0],
    ['shiftList', 8],
  ]) {
    $(row).replaceChildren(
      ...Array.from({ length: 8 }, (_, j) => barTile(pcAction(offset + j, map), offset + j)),
    );
  }
  $('pcShelf').replaceChildren(
    ...pinChoices.filter(n => n !== 17 && actionAllowed(n, choice)).map(id => barTile(id, -1)),
  );
  $('useWheel').checked = mouseWheel;
  $('quickCast').value = castMode;
  $('wheelDistance').value = String(wheelDistance);
  $('wheelDistance').disabled = !mouseWheel;
}
function saveKeys(msg) {
  capture = -1;
  try {
    localStorage.setItem(
      profileKey(),
      JSON.stringify({
        character: characterName(),
        keys: hotkeys,
        extra: extraKeys,
        move: moveKey,
        actions: pcActions,
        both: showBoth,
        wheel: mouseWheel,
        castMode,
        wheelDistance,
      }),
    );
  } catch {
    return editKeys('This browser blocked saving. Changes apply for this session.');
  }
  editKeys(msg);
}
function keyInput(e) {
  if ((e.ctrlKey && e.key !== 'Control') || e.altKey || e.metaKey || e.repeat) return;
  const k = inputKey(e);
  if (k === 'shift') return;
  if (k === 'escape' && (dragBar || capture >= 0)) {
    e.preventDefault();
    stopBarDrag();
    capture = -1;
    return editKeys();
  }
  if (dragBar || bindTarget() < 0 || k === 'tab' || k === 'enter') return;
  if (k === 'control') {
    $('keyHint').textContent = 'Ctrl is reserved by the browser. Try Shift or a mouse button.';
    return;
  }
  e.preventDefault();
  bindKey(chord(k, e.shiftKey));
}
function bindKey(k) {
  const i = bindTarget();
  if (i < 0 || dragBar) return;
  if (i >= 8 && i < 16 && !k.startsWith('shift+')) k = chord(k, true);
  if (!legal(k)) {
    $('keyHint').textContent = 'Reserved control. Try X, Shift + Q or M4.';
    return;
  }
  const all = allKeys(),
    j = all.indexOf(k);
  if (i === j) {
    capture = -1;
    return editKeys('Already bound to ' + keyName(k) + '.');
  }
  rememberBars();
  const old = all[i];
  if (j >= 0) all[j] = old;
  all[i] = k;
  hotkeys = all.slice(0, 8);
  extraKeys = all.slice(8, 16);
  moveKey = all[16];
  saveKeys(keyName(k) + ' · ' + slotName(i) + (j >= 0 ? '   /   ' + keyName(old) + ' · ' + slotName(j) : ''));
}
$('bothBars').onchange = () => {
  showBoth = $('bothBars').checked;
  saveKeys();
};
$('moveBind').onclick = () => {
  capture = 16;
  editKeys('Press a shortcut for movement.');
};
$('followWheel').onclick = () => {
  if (capture >= 0 && capture < 8) {
    rememberBars();
    pcActions[capture] = null;
    saveKeys('Following the swipe wheel.');
  }
};
function presetKeys(keys) {
  rememberBars();
  hotkeys = [...keys];
  extraKeys = hotkeys.map(k => chord(k, true));
  if ([...hotkeys, ...extraKeys].includes(moveKey)) moveKey = freeMove(hotkeys);
  saveKeys();
}
$('pcSetup').onclick = $('pcBook').onclick = () => {
  loadDesktop();
  copySources();
  undoBars.length = 0;
  saveKeys();
  $('pcPanel').showModal();
};
$('pcClose').onclick = () => $('pcPanel').close();
$('pcPanel').onclose = () => {
  stopBarDrag();
  hovered = capture = -1;
  if ($('armory').open) {
    draft.name = $('bookName').value;
    showDraft();
  }
};
$('bindBack').onclick = e => bindKey(chord('m4', e?.shiftKey));
$('bindForward').onclick = e => bindKey(chord('m5', e?.shiftKey));
$('nearKeys').onclick = () => presetKeys(nearby);
$('numKeys').onclick = () => presetKeys(numbers);
$('standardKeys').onclick = () => {
  if (confirm('Restore standard ' + C.classes[choice].name + ' keyboard layout and casting settings?')) {
    loadDesktop(true);
    undoBars.length = 0;
    saveKeys('Standard class controls restored.');
  }
};
$('useWheel').onchange = () => {
  mouseWheel = $('useWheel').checked;
  saveKeys();
};
$('wheelDistance').onchange = () => {
  wheelDistance = Number($('wheelDistance').value);
  saveKeys();
};
$('quickCast').onchange = () => {
  heldCast = null;
  castMode = $('quickCast').value;
  saveKeys();
};
// One sheet for shop offers, loadouts and combat. Actions 0–3 and 8–11 consume runes.
function artIndex(id, hero) {
  const ri = runeIndex(id);
  if (id === 17) return 24 + hero * 4;
  if (ri >= 0) return ri;
  if (id === 7) return 23;
  if (id >= 12) return 8 + hero * 5 + id - 12;
  return 24 + hero * 4 + id - 3;
}
// Supplemental hand-painted icon sheet, 3 columns x 2 rows. Original 36 icons untouched.
const extraSigilIndex = (id, hero) =>
  id === 19
    ? 0
    : id === 20 && hero === 1
      ? 1
      : id === 21
        ? 2
        : id === 20 && hero === 2
          ? 3
          : id === 13 && hero === 2
            ? 4
            : id === 22
              ? 5
              : -1;
function sigil(id, hero) {
  const extra = extraSigilIndex(id, hero);
  if (extra >= 0)
    return (
      '<i class="sigil sigil-extra" aria-hidden="true" style="background-position:' +
      (extra % 3) * 50 +
      '% ' +
      Math.floor(extra / 3) * 100 +
      '%"></i>'
    );
  const n = artIndex(id, hero);
  return (
    '<i class="sigil" aria-hidden="true" style="background-position:' +
    (n % 6) * 20 +
    '% ' +
    Math.floor(n / 6) * 20 +
    '%"></i>'
  );
}
const runeId = i => (i === 10 ? 22 : i === 9 ? 21 : i === 8 ? 19 : i < 4 ? i : i + 4);
function infoFor(id, hero) {
  if (mode === 6 && id === 5 && hero === 2) return [16, 9, 'Heal and remove roots, freeze, slows and chill.'];
  if (id === 17) return [C.classes[hero].skills[0][2], C.classes[hero].skills[0][1], 'Basic attack.'];
  const ri = runeIndex(id),
    skill = C.books[hero][id === 20 ? 5 : id - 12],
    basic = C.classes[hero].skills[id - 3];
  if (ri >= 0) {
    const r = C.runes[ri];
    const effects = [
      'Blast an area. Shatter chilled enemies for +16 damage.',
      'Remove a magic wall in reach.',
      id === 18
        ? 'Instantly restore 34 HP to yourself. Shares charges and cooldown with Heal.'
        : 'Aim at yourself or an ally within 6 tiles to restore 34 HP.',
      'Block a single tile for 4 seconds.',
      'Chill slows enemies by 40% for 3s. Fireball consumes Chill for +16 damage.',
      'Clear roots, burns, poison, slow and chill.',
      'Burn an area for 3 seconds.',
      'Destroy a magic wall and blast nearby enemies.',
      'Run 30% faster for 1.8s. Does not stack with speed boosts or break roots.',
      'Instantly restore up to 60 MP to yourself.',
      'Fire a poisoned bolt: 12 base damage plus four 6-damage poison ticks. Consumes one charge.',
    ];
    if (playing && p.level >= 4) {
      if (ri === 2 && hero === 1) effects[2] += ' Self-healing grants a 12 HP ward.';
    }
    if (!id && hero === 0)
      effects[0] +=
        ' Radius ' +
        C.fireball(playing ? p : { c: hero, level: 1 }, playing ? s : undefined).radius +
        ' tiles.';
    if (!C.runeAllowed(hero, ri))
      return [0, r.delay, C.runeClass(ri) + '-only rune. Cannot be cast by this class.'];
    return [
      r.cost,
      C.innate(hero, ri) ? 2 : r.delay,
      C.innate(hero, ri)
        ? 'Hit twice within 3s to freeze for 1.25s. Miss or Fireball resets. Fire breaks ice. Shared immunity 6s.'
        : effects[ri],
    ];
  }
  if (id === 7) return [0, 0, 'Select a rival for automatic attacks. Aim at empty ground to release.'];
  if (skill) return skill.slice(1);
  const desc = [
    [
      'Instantly fire a piercing beam.',
      'Restore 40 health.',
      'Sprint for 1.55s. Break roots, slows and Chill. Block movement effects, including pulls and knockbacks, for ' +
        C.hasteProtection +
        's. Damage still applies.',
    ],
    [
      'Strike enemies around you.',
      'Brace against incoming damage.',
      'Charge, then sprint for 1.5s. Root the first opponent hit for 1s.',
    ],
    ['Fire a spread of arrows.', 'Restore 34 health.', 'Gain speed for a short sprint.'],
  ];
  const path =
    playing &&
    (id === 4 && p.special != null
      ? C.paths[hero][p.special]
      : id === 6 && p.mobility != null
        ? C.paths[3][p.mobility]
        : null);
  return [
    basic[2],
    basic[1],
    path ? (id === 6 && hero === 0 ? desc[hero][2] + ' ' : '') + path[1] : desc[hero][id - 4],
  ];
}
function detailsFor(id, hero) {
  const [mp, delay, effect] = infoFor(id, hero);
  return (
    '<div class="inspect">' +
    sigil(id, hero) +
    '<div><b>' +
    actionLabel(id, hero) +
    '</b><div class="stats">' +
    (C.innate(hero, runeIndex(id))
      ? 'No charges · No mana'
      : runeIndex(id) >= 0
        ? '1 charge · No mana'
        : mp + ' MP') +
    ' &nbsp; · &nbsp; ' +
    delay +
    's recovery</div></div></div><p>' +
    effect +
    '</p>'
  );
}
function mark(el, on) {
  el.setAttribute('aria-pressed', String(on));
}
function iconButton(id, hero, tail, fn) {
  const b = btn('', fn);
  b.innerHTML = sigil(id, hero) + '<b>' + actionLabel(id, hero) + '</b><span>' + tail + '</span>';
  return b;
}
let hallView = 0,
  offerId = 0,
  offerKey = '',
  confirmation = '',
  confirmedUntil = 0;
function hallViewTo(view) {
  hallView = view;
  offerKey = '';
  $('shopPane').hidden = view !== 0;
  $('courtPane').hidden = view !== 2;
  $('forgePane').hidden = view !== 3;
  ['shopTab', 'bankTab', 'courtTab', 'forgeTab'].forEach((k, i) => mark($(k), view === i));
  $('commons').scrollTop = 0;
  hallHUD();
}
$('shopTab').onclick = () => hallViewTo(0);
$('bankTab').onclick = () => {
  hallViewTo(1);
  if (!bankReady) loadVault();
};
$('forgeTab').onclick = () => hallViewTo(3);
$('courtTab').onclick = () => hallViewTo(2);
$('buyRune').onclick = () => {
  if (!bankBusy && C.visitor(p)) {
    confirmedUntil = 0;
    cmd('buy', offerId);
  }
};
$('placeRune').onclick = () => {
  if (!bankBusy) {
    openBook();
    previewAction(runeId(offerId));
  }
};
function shopHUD() {
  const key = [
    p.c,
    p.level,
    p.gold,
    p.stock.join(),
    bindings.join(),
    offerId,
    bankBusy,
    LAN,
    account.gold,
    bankReady,
    p.baseWeapon,
  ].join('/');
  if (!C.runeAllowed(p.c, offerId)) offerId = 2;
  if (offerKey === key) return;
  offerKey = key;
  $('wallet').textContent =
    p.gold +
    'g on hand' +
    (LAN ? '' : bankReady ? '   ·   ' + account.gold + 'g banked' : '   ·   Bank offline');
  $('shopList').replaceChildren();
  C.deals.forEach(([n, price], i) => {
    if (!C.runeAllowed(p.c, i)) return;
    const id = runeId(i),
      stock = p.stock[i] || 0;
    const b = iconButton(id, p.c, C.innate(p.c, i) ? 'Innate' : '+' + n + '  ·  ' + price + 'g', () => {
      offerId = i;
      shopHUD();
    });
    if (!C.innate(p.c, i)) b.innerHTML += '<em>×' + stock + '</em>';
    mark(b, i === offerId);
    $('shopList').append(b);
  });
  const id = runeId(offerId),
    [n, price] = C.deals[offerId],
    stock = p.stock[offerId] || 0,
    slot = bindings.findIndex(k => runeIndex(k) === offerId);
  $('shopDetails').innerHTML =
    detailsFor(id, p.c) +
    '<div class="stats">' +
    stock +
    ' in backpack &nbsp; · &nbsp; ' +
    (slot < 0
      ? 'Unequipped'
      : 'Equipped ' + bindings.map((k, i) => (runeIndex(k) === offerId ? symbols[i] : '')).join('')) +
    '</div>';
  if (C.innate(p.c, offerId)) $('shopDetails').innerHTML = detailsFor(id, p.c);
  const problem = !C.runeAllowed(p.c, offerId)
    ? C.runeClass(offerId) + ' only'
    : C.innate(p.c, offerId)
      ? 'Already learned'
      : price > p.gold
        ? 'Need ' + (price - p.gold) + 'g more'
        : '';
  $('buyRune').disabled = !!problem || bankBusy;
  $('buyRune').textContent = problem || 'Buy ' + n + ' for ' + price + 'g';
  $('placeRune').textContent = slot < 0 ? 'Set on wheel →' : 'Change direction →';
  $('placeRune').disabled = bankBusy;
}
const pcButtons = Array.from({ length: 16 }, (_, i) => {
  const b = btn('', () => {
    b.blur();
    selectSlot(i);
  });
  $('pcBar').append(b);
  return b;
});
function drawBar() {
  // Hidden for everyone with runes; asking for its width would make the browser lay out the whole page again.
  if (p?.runes || !$('pcBar').offsetWidth) return;
  const both = showBoth || !!keys.shift;
  $('pcBar').classList.toggle('double', both);
  pcButtons.forEach((b, i) => {
    b.hidden = i >= 8 && !both;
    if (b.hidden) return;
    const id = pcAction(i),
      ri = runeIndex(id),
      name = actionLabel(id, p.c),
      key = keyName(i < 8 ? hotkeys[i] : extraKeys[i - 8]);
    const { end, cost } = actionState(id),
      left = end - s.time,
      stock = ri >= 0 && !C.innate(p.c, ri) && !s.duel ? p.stock[ri] || 0 : null;
    const note = left > 0 ? left.toFixed(1) : stock === 0 ? 'Empty' : p.mp < cost ? 'MP' : '';
    const active = armed === id || heldCast?.id === id;
    const sig = [p.c, id, key, name, stock, note, active].join('|');
    if (b.sig === sig) return;
    b.sig = sig;
    b.style.setProperty(
      '--ink',
      C.runes[ri]?.color || ['#ffb568', '#82ecc1', '#89dcff', '#ffdb93'][id - 4] || C.classes[p.c].color,
    );
    b.title = key + ' · ' + name + ' · ' + cost + ' MP · ' + (instant(id) ? 'Instant' : 'Click to select');
    b.setAttribute('aria-label', key + ' ' + name + ' ' + note);
    b.setAttribute('aria-pressed', String(active));
    b.innerHTML =
      '<kbd>' +
      key +
      '</kbd>' +
      sigil(id, p.c) +
      '<em>' +
      (stock === null ? '' : '×' + stock) +
      '</em><strong>' +
      note +
      '</strong><span>' +
      name +
      '</span>';
  });
}

const fingers = new Map();
let armed = null,
  gesture = null;
const wheel = $('runeWheel'),
  badge = $('armedRune');
let manualTouchArmed = false;
let eight = true,
  rows = 1,
  bindings = [0, 1, 2, 3, 4, 5, 6, 7];
// 18 is the Self shortcut for Heal. Only the canonical rune index goes to the simulation.
function runeIndex(id) {
  return id === 22
    ? 10
    : id === 21
      ? 9
      : id === 19
        ? 8
        : id === 18
          ? 2
          : Number.isInteger(id) && id >= 0 && id < 4
            ? id
            : id >= 8 && id < 12
              ? id - 4
              : -1;
}
function actionAllowed(id, hero) {
  return id === 20 ? hero !== 0 : C.runeAllowed(hero, runeIndex(id));
}
function classAction(id, hero) {
  return actionAllowed(id, hero) ? id : hero === 2 ? 20 : hero === 1 ? 12 : 4;
}
try {
  const prefs = JSON.parse(localStorage.getItem('sunfall.touch') || '{}');
  eight = prefs.eight !== false;
  if ([1, 2, 3].includes(prefs.rows)) rows = prefs.rows;
} catch {}
function actionLabel(slot, hero) {
  if (slot === 17) return C.classes[hero].skills[0][0];
  if (slot === 8 && hero === 0) return 'Frostbolt';
  if (slot === 22) return 'Venom';
  if (slot === 21) return 'Mana Potion';
  if (slot === 20) return hero === 2 ? 'Vault' : 'Spear Throw';
  if (slot === 19) return 'Sprint';
  if (slot === 18) return 'Self Heal';
  if (slot >= 12) return C.books[hero][slot - 12][0];
  if (slot >= 8) return C.runes[slot - 4].name;
  if (playing && slot === 0 && p.c === 0 && C.advanced(p)) return 'Great Fire';
  if (playing && slot === 2 && p.c === 1 && p.level >= 4) return 'Ward Heal';
  if (playing && slot === 4 && p.special != null) return C.paths[hero][p.special][0];
  if (playing && slot === 6 && p.mobility != null) return C.paths[3][p.mobility][0];
  return slot < 4 ? C.runes[slot].name : slot === 7 ? 'Focus' : C.classes[hero].skills[slot - 3][0];
}
function layout() {
  document.body.dataset.rows = eight ? rows : 3;
  wheel.classList.toggle('eight', eight);
  for (let i = 4; i < 8; i++) wheel.children[i].hidden = !eight;
  const skills = C.classes[choice].skills;
  $('spread').value = eight ? '8' : '4';
  $('rowCount').value = eight ? String(rows) : '3';
  $('rowCount').disabled = !eight;
  $('rowList').textContent = [[skills[0][0], skills[3][0], skills[2][0]], [skills[1][0]], ['Wall', 'Focus']]
    .slice(0, eight ? rows : 3)
    .map(pair => pair.join(' + '))
    .join('  /  ');
  $('layoutNote').textContent = eight
    ? 'Move on the left. After selecting a spell, tap a target or drag and release to aim. Release to cast self skills. For aimed skills, tap your target next.'
    : 'Four directions keeps all three button rows available.';
  $('layoutMap').replaceChildren();
  for (const [j, i] of [0, 4, 1, 6, 2, 5, 3, 7].entries()) {
    if (!eight && i >= 4) continue;
    const item = document.createElement('span');
    item.textContent = '↑↗→↘↓↙←↖'[j] + ' ' + actionLabel(bindings[i], choice);
    item.style.gridArea = ['1/2', '1/3', '2/3', '3/3', '3/2', '3/1', '2/1', '1/1'][j];
    $('layoutMap').append(item);
  }
}
$('touchSetup').onclick = () => {
  layout();
  $('layoutDialog').showModal();
};
$('spread').onchange = $('rowCount').onchange = function () {
  eight = $('spread').value === '8';
  if (!$('rowCount').disabled) rows = Number($('rowCount').value);
  if ($('pinChoices') && this?.id === 'rowCount') {
    editing = defaults();
    paintEditor();
  }
  layout();
  try {
    localStorage.setItem('sunfall.touch', JSON.stringify({ eight, rows }));
  } catch {}
};
$('layoutDone').onclick = () => $('layoutDialog').close();
layout();
// Device-specific direct buttons are independent of wheel assignments.
const originals = [17, 4, 5, 6, 3],
  pinChoices = [17, 6, 5, 4, 7, 12, 13, 14, 15, 16, 0, 1, 2, 18, 3, 8, 9, 10, 11, 19, 20, 21, 22];
const pointerFine = typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches;
const pinKey = 'sunfall.buttons.' + (pointerFine ? 'pc' : 'touch');
let profiles = {},
  editing = [],
  editingGeometry = {},
  editingCastModes = {},
  collapsed = false;
const maxPins = () => (pointerFine ? 8 : 12);
const clampPin = (n, a, b, d) => (Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d);
// Narrow phones: the untouched default is three columns that never overlap.
function pinGeometry(id, j, source) {
  const g = source?.[id] || {},
    room = Math.min(innerWidth * 0.55, 420) - 54,
    narrow = room * 0.15 < 50,
    dx = narrow ? Math.min(50, 6200 / room) : 15,
    n = narrow ? 3 : 4;
  return {
    x: clampPin(g.x, 0, 100, 100 - (j % n) * dx),
    y: clampPin(g.y, 0, 100, 100 - Math.floor(j / n) * (narrow ? 30 : 24)),
    size: clampPin(g.size, 36, 90, 54),
    opacity: clampPin(g.opacity, 35, 100, 100),
  };
}
function paintGeometry() {
  const area = $('pinGeometry');
  area.replaceChildren();
  if (pointerFine) return;
  editing.forEach((id, j) => {
    const g = pinGeometry(id, j, editingGeometry);
    const row = document.createElement('div');
    row.className = 'geometryRow';
    const name = document.createElement('strong');
    name.textContent = buttonName(id);
    row.append(name);
    for (const [key, label, min, max] of [
      ['x', 'Horizontal', 0, 100],
      ['y', 'Vertical', 0, 100],
      ['size', 'Size (px)', 36, 90],
      ['opacity', 'Opacity', 35, 100],
    ]) {
      const l = document.createElement('label'),
        input = document.createElement('input'),
        out = document.createElement('span');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.value = g[key];
      out.textContent = g[key];
      l.append(label, input, out);
      input.oninput = () => {
        g[key] = Number(input.value);
        editingGeometry[id] = { ...g };
        out.textContent = input.value;
        paintPreview();
      };
      row.append(l);
    }
    area.append(row);
  });
  paintPreview();
}
function paintPreview() {
  const area = $('pinPreview');
  area.replaceChildren();
  if (pointerFine) return;
  editing.forEach((id, j) => {
    const g = pinGeometry(id, j, editingGeometry),
      b = document.createElement('span');
    b.innerHTML = sigil(id, choice);
    b.title = buttonName(id);
    b.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.size / 2}px;height:${g.size / 2}px;opacity:${g.opacity / 100};transform:translate(${-g.x}% ,${-g.y}%)`;
    area.append(b);
  });
}
try {
  profiles = JSON.parse(localStorage.getItem(pinKey) || '{}') || {};
} catch {}
function pinList() {
  const arr = profiles[choice]?.pins;
  if (choice === 2 && !pointerFine && !Array.isArray(arr)) return [17, 20, 6, 5, 4, 3];
  if (
    !Array.isArray(arr) ||
    arr.length > maxPins() ||
    new Set(arr).size !== arr.length ||
    !arr.every(i => pinChoices.includes(i))
  )
    return null;
  // Existing pinned Heal buttons always used instant self-cast.
  return [
    ...new Set(
      (profiles[choice]?.castModes ? arr : arr.map(id => (id === 2 ? 18 : id))).map(id =>
        classAction(id, choice),
      ),
    ),
  ];
}
function defaults() {
  return choice === 2
    ? [17, 20, 6, 5, 4, 3]
    : pointerFine
      ? [17, 6, 5, 4, 3]
      : [17, 6, 5, 4, 3, 7].slice(0, eight ? [0, 3, 4, 6][rows] : 6);
}
function buttonName(id) {
  return id === 17 ? C.classes[choice].skills[0][0] : actionLabel(id, choice);
}
function defaultTouchMode(id, hero) {
  return (id === 20 && hero === 2) || (id === 16 && hero !== 2) || [1, 2, 3, 11].includes(id)
    ? 'aim'
    : 'quick';
}
function touchMode(id, hero = choice) {
  const v = profiles[hero]?.castModes?.[id];
  return v === 'aim' || v === 'quick' ? v : defaultTouchMode(id, hero);
}
function paintCastModes() {
  const area = $('pinCastModes');
  area.replaceChildren();
  for (const id of editing) {
    const row = document.createElement('label'),
      name = document.createElement('span'),
      select = document.createElement('select');
    name.textContent = buttonName(id);
    select.setAttribute('aria-label', buttonName(id) + ' casting mode');
    selectOption(select, 'Quick cast', 'quick');
    selectOption(select, 'Aimed cast', 'aim');
    select.value = editingCastModes[id] ?? defaultTouchMode(id, choice);
    select.onchange = () => {
      editingCastModes[id] = select.value;
    };
    row.append(name, select);
    area.append(row);
  }
}
function paintEditor() {
  const grid = $('pinChoices');
  grid.replaceChildren();
  $('pinCount').textContent =
    C.classes[choice].name + ' · ' + editing.length + ' / ' + maxPins() + ' buttons';
  for (const id of pinChoices.filter(id => actionAllowed(id, choice))) {
    const pos = editing.indexOf(id);
    const el = btn('', () => {
      if (pos >= 0) editing.splice(pos, 1);
      else if (editing.length < maxPins()) editing.push(id);
      paintEditor();
    });
    el.innerHTML =
      sigil(id, choice) + '<span>' + buttonName(id) + '</span>' + (pos < 0 ? '' : '<b>' + (pos + 1) + '</b>');
    mark(el, pos >= 0);
    el.disabled = pos < 0 && editing.length >= maxPins();
    grid.append(el);
  }
  paintGeometry();
  paintCastModes();
  $('pinTip').textContent = editing.length
    ? 'Tap to add or remove. Choose each button’s casting mode below. Hold 200 ms for the equipped wheel. Collapse keeps the first three.'
    : 'Wheel only. You can still tap the world to attack.';
}
function openEditor() {
  if (playing) clear();
  layout();
  editing = [...(pinList() ?? defaults())];
  editingGeometry = JSON.parse(JSON.stringify(profiles[choice]?.geometry || {}));
  editingCastModes = {};
  for (const id of editing) editingCastModes[id] = touchMode(id);
  $('geometryOptions').hidden = pointerFine;
  $('barVisible').checked = profiles[choice]?.bar !== false;
  $('barOption').hidden = !pointerFine;
  paintEditor();
  $('layoutDialog').showModal();
  $('layoutDialog').scrollTop = 0;
}
$('touchSetup').onclick = $('bookButtons').onclick = openEditor;
$('pinClear').onclick = () => {
  editing = [];
  paintEditor();
};
$('pinReset').onclick = () => {
  editing = defaults();
  editingGeometry = {};
  editingCastModes = {};
  $('barVisible').checked = true;
  paintEditor();
};
$('layoutDone').onclick = () => {
  profiles[choice] = {
    castModes: Object.fromEntries(
      editing.map(id => [id, editingCastModes[id] ?? defaultTouchMode(id, choice)]),
    ),
    pins: [...editing],
    bar: $('barVisible').checked,
    geometry: editingGeometry,
  };
  try {
    localStorage.setItem(pinKey, JSON.stringify(profiles));
  } catch {}
  collapsed = false;
  if (playing) arrangePins();
  if ($('armory').open) extras();
  refreshBuild();
  $('layoutDialog').close();
};
function usePin(id) {
  if (!playing) return;
  if (id === 7) {
    cycle();
    return;
  }
  if (choice === 0 && id === 13) {
    cmd('book', p.x, p.y, 1);
    return;
  }
  aim = null;
  armRune(armed === id ? null : id);
}
function arrangePins() {
  const list = pinList(),
    group = $('skills'),
    toggle = $('expandPins');
  $('pcBar').hidden = profiles[choice]?.bar === false;
  document.body.dataset.custom = list ? 'yes' : 'no';
  document.body.dataset.touchGeometry = !pointerFine && list ? 'yes' : 'no';
  toggle.hidden = !list || list.length <= 3;
  toggle.textContent = collapsed ? '+ ' + ((list?.length || 0) - 3) : '−';
  toggle.setAttribute('aria-label', collapsed ? 'Show all buttons' : 'Show first three buttons');
  $('lock').hidden = !!list;
  if (!list) {
    [...group.children].forEach((b, i) => (b.hidden = i >= 5));
    return;
  }
  const buttons = [...group.children];
  const visible = collapsed ? list.slice(0, 3) : list;
  for (const [i, b] of buttons.entries()) b.hidden = i >= 5 || !visible.includes(originals[i]);
  visible.forEach((id, j) => {
    let b = buttons[originals.indexOf(id)];
    if (!b) {
      b = buttons.find(o => o.pinId === id);
      if (!b) {
        b = btn('', () => {
          usePin(id);
          b.blur();
        });
        b.pinId = id;
        group.append(b);
      }
      b.hidden = false;
    }
    b.style.setProperty('--col', j % 3);
    b.style.setProperty('--row', Math.floor(j / 3));
    if (!pointerFine) {
      const g = pinGeometry(id, j, profiles[choice]?.geometry);
      b.style.setProperty('--px', g.x + '%');
      b.style.setProperty('--py', g.y + '%');
      b.style.setProperty('--ps', g.size + 'px');
      b.style.setProperty('--po', g.opacity / 100);
      b.style.setProperty('--tx', -g.x + '%');
      b.style.setProperty('--ty', -g.y + '%');
    }
    b.setAttribute('aria-label', buttonName(id));
  });
  toggle.style.setProperty('--row', Math.floor(visible.length / 3));
  toggle.style.setProperty('--col', visible.length % 3);
}
$('expandPins').onclick = () => {
  if ([...fingers.values()].some(t => t.button)) return;
  collapsed = !collapsed;
  arrangePins();
  $('expandPins').blur();
};
function pinMeter(b, id) {
  const { end, cost } = actionState(id),
    ri = runeIndex(id);
  const stock = ri >= 0 && !C.innate(p.c, ri) && !s.duel ? p.stock[ri] || 0 : null;
  const note = end > s.time ? (end - s.time).toFixed(1) : stock === 0 ? 'Empty' : p.mp < cost ? 'MP' : '';
  const html =
    sigil(id, p.c) +
    '<b>' +
    note +
    '</b><span>' +
    buttonName(id) +
    (stock === null ? '' : ' ×' + stock) +
    '</span>';
  if (b.dataset.label !== html) {
    b.innerHTML = html;
    b.dataset.label = html;
  }
  b.classList.toggle('on', armed === id);
}

function instant(slot) {
  return (
    slot === 21 ||
    slot === 5 ||
    slot === 9 ||
    slot === 15 ||
    slot === 19 ||
    slot === 18 ||
    (slot === 6 && p.c !== 1)
  );
}
function armRune(slot, manual = false) {
  if (slot !== null && !actionAllowed(slot, p.c)) return;
  if (!manual && instant(slot)) {
    armed = null;
    manualTouchArmed = false;
    badge.hidden = true;
    if (slot === 5 || slot === 6) cmd(slot - 3);
    else if (slot === 15) cmd('book', p.x, p.y, 3);
    else cmd('rune', p.x, p.y, runeIndex(slot));
    return;
  }
  armed = slot;
  manualTouchArmed = manual && slot !== null;
  badge.hidden = slot === null;
  if (slot !== null) {
    const ri = runeIndex(slot);
    badge.innerHTML =
      sigil(slot, p.c) +
      actionLabel(slot, p.c) +
      (!s.duel && ri >= 0 && !C.innate(p.c, ri) ? ' ×' + (p.stock[ri] || 0) : '') +
      ' · ' +
      (slot === 2
        ? p.team != null || p.partner != null
          ? 'Tap self or ally'
          : manual
            ? 'Tap yourself'
            : 'Tap to heal'
        : slot === 7
          ? 'Tap rival to lock'
          : 'Tap or drag to aim') +
      '  ×';
    badge.style.borderColor = C.runes[ri]?.color || '#9eebff';
  }
}
badge.onclick = () => armRune(null);
function spendGesture(q, relative = false) {
  const slot = armed,
    manual = manualTouchArmed;
  armRune(null);
  castPoint(slot, q, relative, manual);
}
function castPoint(slot, q, relative = false, manual = false) {
  if (!actionAllowed(slot, p.c)) return;
  if (slot === 17) return cmd(0, q.x, q.y + 12 / S);
  if (slot === 2 && (manual || p.team != null || p.partner != null))
    return cmd('rune', q.x, q.y + 12 / S, 2, 'aim');
  if (slot === 21) return cmd('rune', p.x, p.y, 9);
  if (runeIndex(slot) >= 0) return cmd('rune', q.x, q.y + (relative ? 12 / S : 0), runeIndex(slot));
  if (slot >= 12) return cmd('book', q.x, q.y + 12 / S, slot === 20 ? 5 : slot - 12);
  if (slot === 7) {
    const dist = o => Math.hypot(o.x - q.x, o.y - 0.5 - q.y);
    const target = C.candidatesFor(s, p)
      .filter(o => dist(o) < 1)
      .sort((a, b) => dist(a) - dist(b))[0];
    return cmd('focus', target?.id ?? null);
  }
  cmd(slot - 3, q.x, q.y + 12 / S);
}
function actionState(id) {
  if (id === 17) return { end: p.cd[0], cost: C.classes[p.c].skills[0][2] };
  const ri = runeIndex(id),
    skill = C.books[p.c][id === 20 ? 5 : id - 12];
  const end =
    id === 3
      ? p.cd[4]
      : ri >= 0
        ? p.runeCD?.[ri]
        : skill
          ? Math.max(p.bookCD?.[id === 20 ? 5 : id - 12] || 0, p.bookLock || 0)
          : id === 7
            ? 0
            : p.cd[id - 3];
  const cost = ri >= 0 ? C.runes[ri].cost : skill ? skill[1] : id === 7 ? 0 : C.skillMana(p, id - 3);
  return { end, cost };
}
function updateWheel() {
  const arrows = ['↑', '→', '↓', '←', '↗', '↙', '↘', '↖'];
  for (let i = 0; i < (eight || tMouse() ? 8 : 4); i++) {
    const id = bindings[i],
      ri = runeIndex(id),
      skill = C.books[p.c][id === 20 ? 5 : id - 12];
    const { end, cost } = actionState(id);
    const caption =
      arrows[i] +
      ' ' +
      actionLabel(id, p.c) +
      (!s.duel && ri >= 0 && !C.innate(p.c, ri) ? ' ×' + (p.stock[ri] || 0) : '') +
      (end > s.time ? ' ' + (end - s.time).toFixed(1) : p.mp < cost ? ' · MP' : '');
    wheel.children[i].style?.setProperty?.('--ink', C.runes[ri]?.color || '#9eebff');
    const el = wheel.children[i],
      text = sigil(id, p.c) + '<span>' + caption + '</span>';
    if (el.lastIcon !== text) {
      el.innerHTML = text;
      el.lastIcon = text;
    }
  }
}
function tMouse() {
  return typeof dragWheel !== 'undefined' && !!dragWheel;
}
function sector(dx, dy, previous) {
  if (!eight && !tMouse()) return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  const order = [1, 6, 2, 5, 3, 7, 0, 4],
    angle = (Math.atan2(dy, dx) * 4) / Math.PI + 8;
  // Keep the highlighted wedge through a few degrees of thumb jitter.
  const last = order.indexOf(previous);
  if (last >= 0 && Math.abs(((angle - last + 12) % 8) - 4) < 0.58) return previous;
  return order[Math.round(angle) % 8];
}
function selectRune(t, x, y, show = false) {
  if (typeof BUILDS !== 'undefined' && BUILDS.built()) return;
  const dx = x - t.x,
    dy = y - t.y,
    d = Math.hypot(dx, dy);
  if (d >= (t.distance ?? 28)) t.swiped = true;
  if (!show && !t.swiped && d < 10) return;
  if (wheel.hidden) {
    updateWheel();
    wheel.style.left = Math.max(144, Math.min(innerWidth - 144, t.x)) + 'px';
    wheel.style.top = Math.max(104, Math.min(innerHeight - 104, t.y)) + 'px';
    wheel.hidden = false;
  }
  t.slot = !t.swiped || d < 15 ? null : sector(dx, dy, t.slot);
  for (let i = 0; i < (eight || tMouse() ? 8 : 4); i++)
    wheel.children[i].classList.toggle('picked', i === t.slot);
}
function finishGesture(t, up) {
  gesture = null;
  wheel.hidden = true;
  if (!up) return;
  if (t.swiped) {
    armRune(t.slot == null ? null : bindings[t.slot]);
    return;
  }
  // Aim through the sprite at chest height, using the original touch.
  const q = point(t);
  if (typeof BUILDS !== 'undefined' && BUILDS.tapWorld(q)) return;
  cmd(0, q.x, q.y + 12 / S);
}

let steering = null,
  trigger = null;
function spearTargets() {
  if (!p || p.c !== 1 || p.hp <= 0 || C.safe(p) || p.mp < 14 || p.bookLock > s.time || p.bookCD?.[5] > s.time)
    return [];
  return C.candidatesFor(s, p).filter(
    b =>
      C.D(p, b) <= 7 &&
      C.sight(s, p, b) &&
      (C.marked ? C.marked(p, b, s.time) === 2 : b.marks?.[p.id]?.n === 2 && b.marks[p.id].end > s.time),
  );
}
function spearTarget(t) {
  const targets = spearTargets();
  if (t.angle == null) return targets[0];
  const delta = b =>
    Math.abs(
      Math.atan2(
        Math.sin(Math.atan2(b.y - p.y, b.x - p.x) - t.angle),
        Math.cos(Math.atan2(b.y - p.y, b.x - p.x) - t.angle),
      ),
    );
  return targets.filter(b => delta(b) <= 0.35).sort((a, b) => delta(a) - delta(b))[0];
}
function updateSpearHold() {
  if (trigger?.live && p.c === 1 && !trigger.spear && spearTargets().length) trigger.spear = true;
}
function resetStick() {
  steering = null;
  joy = [0, 0];
  pad.style.transform = '';
  $('stick').style.transform = '';
}
function resetTouch() {
  armRune(null);
  gesture = null;
  wheel.hidden = true;
  fingers.clear();
  trigger = null;
  resetStick();
  for (const b of $('skills').children) b.classList.remove('held');
}
function steer(t, e) {
  let dx = e.clientX - t.cx,
    dy = e.clientY - t.cy,
    r = Math.hypot(dx, dy);
  if (r > 34) {
    t.cx += dx * (1 - 34 / r);
    t.cy += dy * (1 - 34 / r);
  }
  let v = Math.min(1, Math.max(0, (r - 3) / 22)) / (r || 1);
  joy = [dx * v, dy * v];
  pad.style.transform = 'translate(' + (t.cx - t.bx) + 'px,' + (t.cy - t.by) + 'px)';
  $('stick').style.transform = 'translate(' + joy[0] * 29 + 'px,' + joy[1] * 29 + 'px)';
}
function nearestSkill(x, y, margin) {
  let best = margin,
    index = -1;
  [...$('skills').children].forEach((b, i) => {
    if (b.hidden) return;
    const r = b.getBoundingClientRect();
    if (!r.width) return;
    const gap = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2;
    if (gap <= best) {
      best = gap;
      index = i;
    }
  });
  return index;
}
// Touch buttons share the equipped class wheel. Tap and hold are mutually exclusive.
function quickTouch(id) {
  if (id === 17) return cmd(0);
  if (id === 7) return cycle();
  if ((id === 20 && p.c === 2) || (id === 16 && p.c !== 2)) {
    const [dx, dy] = Math.hypot(...joy) > 0.2 ? joy : [Math.cos(p.angle), Math.sin(p.angle)];
    return cmd('book', p.x + dx * 4, p.y + dy * 4, id === 20 ? 5 : 4);
  }
  if (id === 20) {
    const targets = spearTargets(),
      target = targets.find(o => o.id === p.focus) || targets[0];
    return target ? cmd('book', target.x, target.y, 5) : armRune(id);
  }
  if (instant(id) || (choice === 0 && id === 13)) return usePin(id);
  if (id === 4) return cmd(1);
  if (id === 6) return cmd(3);
  if (id === 2) return cmd('rune', p.x, p.y, 2);
  if (id === 3) {
    const [dx, dy] = Math.hypot(...joy) > 0.2 ? joy : [Math.cos(p.angle), Math.sin(p.angle)];
    return cmd('rune', p.x + dx * 2, p.y + dy * 2, 3);
  }
  if (id === 1 || id === 11) {
    const wall = s.walls
      .filter(w => w.z === p.z && C.D(p, w) <= 6 && C.sight(s, p, w, w))
      .sort((a, b) => C.D(p, a) - C.D(p, b))[0];
    return wall ? cmd('rune', wall.x, wall.y, runeIndex(id)) : armRune(id, true);
  }
  const list = C.candidatesFor(s, p),
    target = list.find(o => o.id === p.focus) || list[0];
  if (!target) return armRune(id);
  return castPoint(id, { x: target.x, y: target.y - 12 / S, z: target.z }, true);
}
function touchCast(id, mode = touchMode(id, p.c)) {
  if (mode === 'aim') {
    aim = null;
    armRune(id, true);
    return;
  }
  quickTouch(id);
}
function startSkill(t, i) {
  t.i = i;
  t.kind = 'skill';
  if ([...fingers.values()].some(o => o !== t && o.i === i)) {
    t.kind = 'ignored';
    return;
  }
  const button = $('skills').children[i],
    id = button.pinId ?? originals[i];
  t.button = button;
  button.classList.add('held');
  if (gesture || aim?.pid != null) {
    t.kind = 'ignored';
    return;
  }
  t.kind = 'hybrid';
  t.action = id;
  t.distance = 28;
  t.hero = p.c;
  t.floor = p.z;
  gesture = t;
  aim = null;
  armRune(null);
  setTimeout(() => {
    if (gesture === t && fingers.has(t.id)) {
      t.open = true;
      selectRune(t, t.lastX ?? t.x, t.lastY ?? t.y, true);
    }
  }, 200);
}
function touchDown(e) {
  if (!playing || e.pointerType !== 'touch') return;
  if (e.target !== c && !pad.contains(e.target) && !$('skills').contains(e.target)) {
    return;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  c.setPointerCapture(e.pointerId);
  const x = e.clientX,
    y = e.clientY,
    t = { id: e.pointerId, x, y, kind: 'ignored' };
  fingers.set(t.id, t);
  const i = nearestSkill(x, y, 16);
  if (i >= 0) return startSkill(t, i);
  // The left movement zone stays available throughout a cast, including after a re-grip.
  const r = pad.getBoundingClientRect(),
    bx = r.left + r.width / 2,
    by = r.top + r.height / 2,
    d = Math.hypot(x - bx, y - by);
  if (
    !steering &&
    r.width &&
    (d < r.width / 2 + 24 || (x < Math.min(innerWidth * 0.44, 270) && y > innerHeight * 0.54))
  ) {
    steering = t;
    Object.assign(t, { kind: 'move', bx, by, cx: d <= r.width / 2 ? bx : x, cy: d <= r.width / 2 ? by : y });
    return steer(t, e);
  }
  if (aim?.pid != null || gesture) return;
  if (aim?.i === 4) {
    t.kind = 'tile';
    Object.assign(aim, { x, y, pid: t.id });
    return;
  }
  if (armed !== null) {
    // Keep the command uncommitted until this pointer releases. A short tap keeps absolute placement.
    t.kind = 'cast';
    aim = { fromWheel: true, pin: armed, i: armed === 3 ? 4 : -1, pid: t.id, x, y };
    return;
  }
  t.edge = nearestSkill(x, y, 32) >= 0;
  const q = point(t),
    box = s.boxes.find(a => C.D(a, q) < 0.67 && C.D(a, p) < 1.95 && a.z === p.z);
  if (box) {
    t.kind = 'tile';
    aim = { x, y, i: 'box', id: box.id, pid: t.id };
    return;
  }
  gesture = t;
  t.kind = 'gesture';
  setTimeout(() => {
    if (gesture === t && wheel.hidden) selectRune(t, x, y, true);
  }, 135);
}
function touchMove(t, e) {
  const x = e.clientX,
    y = e.clientY,
    dx = x - t.x,
    dy = y - t.y,
    r = Math.hypot(dx, dy);
  if (t.edge && t === gesture && e.type === 'pointermove') {
    const i = nearestSkill(x, y, 16);
    if (i >= 0 && r <= 34) {
      gesture = null;
      wheel.hidden = true;
      t.edge = false;
      t.x = x;
      t.y = y;
      return startSkill(t, i);
    }
    if (r >= 28) t.edge = false;
  }
  if (t === steering) return steer(t, e);
  if (t === gesture) {
    if (t.kind === 'hybrid') {
      t.lastX = x;
      t.lastY = y;
      if (!t.open) return;
    }
    return selectRune(t, x, y);
  }
  if (t === trigger) {
    t.angle = r > 14 ? Math.atan2(dy, dx) : null;
    if (t.angle != null) t.live = true;
    return;
  }
  if (aim?.pid !== t.id) return;
  if (t.kind === 'tile') {
    aim.x = x;
    aim.y = y;
  } else if (r > 14 || aim.drag) {
    if (aim.fromWheel && r < 10) {
      aim.cancel = true;
      return;
    }
    aim.cancel = false;
    const l = Math.min(1, 130 / (r || 1)) * (aim.fromWheel ? 8 / 130 : 1.65 / S);
    aim.drag = true;
    aim.dx = dx * l;
    aim.dy = dy * l;
    trackAim();
  }
}
function trackAim() {
  if (aim?.dx == null) return;
  aim.x = ox + (p.x - p.z + aim.dx) * S * zoom;
  aim.y = oy + (p.y - p.z + aim.dy) * S * zoom;
}
function touchEvent(e) {
  const t = fingers.get(e.pointerId);
  if (!t || e.pointerType !== 'touch') return;
  e.stopImmediatePropagation();
  if (e.type === 'pointermove') return touchMove(t, e);
  const up = e.type === 'pointerup';
  if (up) touchMove(t, e);
  fingers.delete(t.id);
  t.button?.classList.remove('held');
  if (t === steering) {
    resetStick();
    return;
  }
  if (t === gesture) {
    if (t.kind === 'hybrid') {
      gesture = null;
      wheel.hidden = true;
      if (!up || !playing || p.hp <= 0 || p.c !== t.hero || p.z !== t.floor) return;
      if (t.open) {
        if (t.slot != null) touchCast(bindings[t.slot], defaultTouchMode(bindings[t.slot], p.c));
        return;
      }
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 28) touchCast(t.action);
      return;
    }
    return finishGesture(t, up);
  }
  if (t === trigger) {
    if (t.spear) {
      if (up) {
        const b = spearTarget(t);
        if (b) cmd('book', b.x, b.y, 5);
        else {
          p.note = 'Invalid spear target';
          p.until = s.time + 1.4;
        }
      }
      trigger = null;
      return;
    }
    if (up && !t.sent) {
      if (t.angle == null) cmd(0);
      else cmd(0, p.x + Math.cos(t.angle), p.y + Math.sin(t.angle));
    }
    trigger = null;
    return;
  }
  if (aim?.pid !== t.id) return;
  if (!up) {
    aim = null;
    return;
  }
  if (aim.fromWheel) {
    const a = aim;
    aim = null;
    if (a.cancel || armed !== a.pin) return;
    if (a.drag) spendGesture({ x: p.x + a.dx, y: p.y + a.dy - 12 / S, z: p.z }, true);
    else spendGesture(point(t));
    return;
  }
  if (aim.pin != null) {
    const a = aim;
    aim = null;
    armRune(a.pin);
    if (a.drag) spendGesture({ x: p.x + a.dx, y: p.y + a.dy - 12 / S, z: p.z }, true);
    return;
  }
  if (t.kind === 'tile' || aim.drag) release();
  else if (t.i === 4) aim = { i: 4, x: innerWidth / 2, y: innerHeight * 0.54 - 2 * S * zoom };
  else {
    cmd(t.i);
    aim = null;
  }
}
window.addEventListener('pointerdown', touchDown, true);
for (let type of ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'])
  window.addEventListener(type, touchEvent, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clear();
});

let pathOpen = false,
  pathDrawn = '',
  pathPick = '',
  pathAt = 0;
// Something you can really choose right now. Gear waits while you fight, so it alone does not hold the panel open.
// Mastery texts for the small list in a fight. The full text is on the path page in the menu.
const quick = {
  archmage: 'Fire makes your next ice stronger, and back.',
  stormcaller: 'Every 4th basic hit calls lightning.',
  crusader: 'A holy ward below 35% health.',
  warlord: 'Every hit makes you stronger and faster.',
  royal: 'Recover faster. Remedy burns enemies.',
  pathfinder: 'After Stride or Vault, arrows hit harder.',
  weaver: 'Combos ready your runes sooner.',
  headsman: '20% more damage below 35% health.',
  arbiter: 'Judged heals more and gives mana.',
};
const upgradeReady = () =>
  !!(
    C.tier(p) ||
    p.choices ||
    (p.level >= 2 && p.survival == null) ||
    C.promotable?.(p)?.length ||
    (C.gearChoices(s, p).length && !C.gearBlock(s, p))
  );
function pathHUD() {
  const rank = C.tier(p),
    button = $('pathReady'),
    panel = $('pathPanel');
  const temple = !s.duel && !C.inHall(p) && C.safe(p),
    active = p.blessEnd > s.time;
  const vow = !!C.promotable?.(p)?.length,
    pending = rank || p.choices || (p.level >= 2 && p.survival == null) || vow || C.gearChoices(s, p).length;
  button.hidden = false;
  button.classList.toggle('ready', !!pending);
  button.textContent = pathOpen
    ? 'Close ×'
    : vow
      ? '✦ Promotion'
      : pending
        ? '✦ Upgrade'
        : active
          ? C.blessings[p.blessing][0] + ' ' + Math.ceil(p.blessEnd - s.time) + 's'
          : temple
            ? '✧ Temple'
            : 'Skills';
  panel.hidden = !pathOpen;
  if (!pathOpen) return;
  const key = [
    p.c,
    p.level,
    p.kills,
    p.choices,
    p.survival,
    p.ranks?.join(),
    p.picks?.join(),
    p.infusion,
    p.special,
    p.mobility,
    rank,
    vow,
    p.promotion,
    temple,
    C.visitor(p),
    p.gold,
    active,
    p.baseWeapon,
    C.gearChoices(s, p)
      .map(q => q.id)
      .join(),
    C.gearBlock(s, p),
  ].join('/');
  if (pathDrawn === key) return;
  const picked = pathPick,
    scroll = pathDrawn && (!picked || picked === 'stat') ? panel.scrollTop : 0;
  pathPick = '';
  if (picked) {
    if (!upgradeReady()) {
      pathOpen = false;
      panel.hidden = true;
      button.textContent = 'Skills';
      return;
    }
    pathAt = performance.now();
  }
  pathDrawn = key;
  panel.replaceChildren();
  function heading(text) {
    const label = document.createElement('div');
    label.textContent = text;
    panel.append(label);
  }
  function item(title, description, command, selected = false, disabled = false) {
    const element = btn('', () => {
      if (command[0] === 'openForge') {
        trade();
        hallViewTo(3);
      } else {
        if (performance.now() - pathAt < 300) return; // a double tap never picks the next choice by accident
        cmd(...command);
        if (upgradeReady()) {
          pathPick = command[0];
          return;
        }
      }
      pathOpen = false;
      panel.hidden = true;
    });
    const strong = document.createElement('strong');
    strong.textContent = (selected ? '✓ ' : '') + title;
    element.append(strong);
    if (command[0] === 'gear') element.append(gearIcon(C.gearFind(command[2]), 44));
    if (['evolve', 'switch'].includes(command[0])) {
      const icon = document.createElement('span');
      icon.innerHTML = sigil(command[1] === 1 ? 4 : 6, p.c);
      element.append(icon);
    }
    element.append(
      p.lit ? Object.assign(document.createElement('em'), { textContent: description }) : description,
    );
    element.disabled = selected || disabled;
    element.classList.toggle('selected', selected);
    panel.append(element);
  }
  function branch(n, first) {
    const slot = n === 1 ? 'special' : 'mobility',
      skill = n === 1 ? 1 : 3;
    heading((n === 1 ? 'Special' : 'Movement') + (first ? ' · Choose' : ' · Switch'));
    C.paths[n === 1 ? p.c : 3].forEach(([name, desc], i) =>
      item(name, desc, [first ? 'evolve' : 'switch', n, i], p[slot] === i),
    );
    if (!first) item(C.classes[p.c].skills[skill][0], 'Original ability', ['switch', n, 2], p[slot] == null);
  }
  // Last Light: four big choices, one at a time.
  if (p.lit) {
    const o = C.sunOffer(p),
      k = p.picks?.length || 0,
      at = [5, 10, 15, 20];
    panel.style.setProperty('--n', o?.length || 1);
    if (o) {
      heading(['Grow a rune', 'Change a skill', 'Grow a rune', 'Your mastery'][k]);
      o.forEach((q, i) => {
        item(q.name, quick[q.id] || q.text, ['sun', i]);
        const b = panel.lastChild,
          ic =
            q.kind === 'rune'
              ? BUILDS.icon(q.id)
              : q.kind === 'mastery'
                ? Object.assign(document.createElement('span'), { className: 'crest', textContent: '✦' })
                : Object.assign(document.createElement('span'), {
                    innerHTML: sigil(q.kind === 'move' ? 6 : 4, p.c),
                  });
        if (ic) b.prepend(ic);
      });
    } else heading(k > 3 ? 'All four choices made' : 'Next choice at ' + at[k] + ' light');
    if (k && !o) {
      heading('Yours until you fall');
      const own = [
        ...p.runes.filter(id => p.steps?.[id]).map(id => C.runeBook[id].name + ' ' + '★'.repeat(p.steps[id])),
        p.special != null && C.paths[p.c][p.special][0],
        p.mobility != null && C.paths[3][p.mobility][0],
        C.promotions[p.promotion]?.name || C.knacks[p.knack]?.name,
      ].filter(Boolean);
      heading(own.join(' · '));
    }
    panel.scrollTop = scroll;
    return;
  }
  if (vow) {
    heading('Promotion · Choose one for this life');
    for (const [id, q] of Object.entries(C.promotions))
      if (q.c === p.c) item(q.name, q.text, ['promote', id]);
  }
  const reforge = C.gearChoices(s, p),
    busy = C.gearBlock(s, p);
  if (reforge.length) {
    heading(
      'Upgrade your ' +
        [...new Set(reforge.map(q => q.slot))].join(' or ') +
        ' · Pick one' +
        (busy ? ' · ' + busy : ''),
    );
    for (const q of reforge)
      item(q.name, C.gearRarities[q.rarity] + ' · ' + gearStat(q), ['gear', 'claim', q.id], false, !!busy);
  }
  if (!vow && p.promotion)
    heading('Promotion · ' + C.promotions[p.promotion]?.name + ' · ' + C.promotions[p.promotion]?.text);
  if (rank) branch(rank, true);
  if (p.level >= 2 && p.survival == null) {
    heading('Survival · Pick one for this life');
    C.survival.forEach(([name, desc], i) => item(name, desc, ['survival', i]));
  } else
    heading(
      p.survival == null
        ? 'Level 2 · Choose survival'
        : (C.survival[p.survival]?.[0] || 'Relic') + ' · Active',
    );
  if (p.choices || p.level > 1) {
    heading('Level points · ' + p.choices + ' available');
    C.attributes.forEach(([name, desc], i) => {
      const rank = p.ranks?.[i] || 0;
      item(name + ' ' + rank + '/3', desc, ['stat', i], false, !p.choices || rank >= 3);
    });
  }
  if (!s.duel || p.training) {
    heading(p.infusion == null ? 'Forge · Level 4 at City Hall' : 'Weapon · ' + C.infusions[p.infusion][0]);
    if (p.training && p.level >= 4)
      C.infusions.forEach(([name, desc], i) => item(name, desc, ['forge', i], p.infusion === i));
    else if (C.visitor(p))
      item('Open forge', 'Choose a weapon effect for ' + C.forgeCost + 'g', ['openForge']);
  }
  if (temple) {
    heading('Blessings · ' + p.gold + ' gold');
    if (active) heading(C.blessings[p.blessing][0] + ' active');
    else
      C.blessings.forEach(([name, desc], i) =>
        item(name + ' · 12g', desc + ' · 60s', ['bless', i], false, p.gold < 12),
      );
  }
  if ((p.training || p.kills >= 3) && rank !== 1) branch(1, false);
  if ((p.training || p.kills >= 6) && !rank) branch(2, false);
  const [name, desc] = C.mastery[p.c];
  if (p.level >= 4) {
    heading('Level 4 · Equipment');
    item(name, desc, ['weapon', 1], C.advanced(p));
    item(
      ['Fireball', 'Sword', 'Bow'][p.c],
      ['Standard blast radius', 'Standard cleave reach', 'Standard arrow speed'][p.c],
      ['weapon', 0],
      !C.advanced(p),
    );
  } else heading('Level 4 · ' + name + ' · ' + desc);
  if (!p.training && p.kills < 3) heading('3 kills · Evolve special');
  if (!p.training && p.kills < 6) heading('6 kills · Evolve movement');
  if (!p.promotion && !vow && C.promotions)
    heading(
      'Level 10 · Promotion: ' +
        Object.values(C.promotions)
          .filter(q => q.c === p.c)
          .map(q => q.name)
          .join(' or '),
    );
  panel.scrollTop = scroll;
}
$('pathReady').onclick = () => {
  pathOpen = !pathOpen;
  pathDrawn = pathPick = '';
  pathHUD();
};
let hallKey = '',
  sparReturn = null;
function resetArena() {
  if ($('backpack').open) $('backpack').close();
  visualReset();
  runVisual = null;
  rewardUntil = 0;
  if ($('rewardToast')) $('rewardToast').hidden = true;
  clear();
  pathOpen = false;
  shopping = false;
  pending = [];
  unsent = [];
  saved = 0;
  correctionX = correctionY = 0;
  previous = {};
  lastHP = 0;
  if ($('commons').open) $('commons').close();
}
function soloSpar() {
  if (LAN || !C.inHall(p) || s.duel) return;
  resetArena();
  sparReturn = p;
  s = C.arena(p, { id: 99, c: $('practiceClass').selectedIndex, name: 'Challenger', bot: true }, s.time);
  p = s.players[0];
  p.focus = 99;
}
function returnFromSpar(note) {
  resetArena();
  s = city;
  p = sparReturn;
  sparReturn = null;
  p.note = note;
  p.until = s.time + 4;
}
function hallHUD() {
  const panel = $('commons'),
    inside = C.inHall(p) && !s.duel && !s.war && !s.sun;
  $('leave').textContent = s.spar ? 'Concede' : '☰ Menu';
  if (!inside) {
    if (panel.open) panel.close();
    return;
  }
  if (!panel.open) return;
  $('hallBook').textContent = suspended ? 'Resume draft' : 'Spellbook';
  bankHUD();
  $('hallStatus').textContent =
    confirmedUntil > s.time ? confirmation : p.until > s.time ? p.note : 'Protected · Your run continues';
  $('bankTab').hidden = LAN;
  $('courtTab').textContent = LAN ? 'Players' : 'Sparring';
  shopHUD();
  forgeHUD();
  $('soloCourt').hidden = LAN;
  $('social').hidden = !LAN;
  if (!LAN) return;
  const people = s.players.filter(o => o.id !== me && C.visitor(o));
  const key = JSON.stringify([people.map(o => o.id), p.partner, p.invite?.serial, p.stock]);
  const chat = $('chatList'),
    lines = (s.chat || []).join('\n');
  if (chat.textContent !== lines) {
    chat.textContent = lines;
    chat.scrollTop = chat.scrollHeight;
  }
  if (key === hallKey) return;
  hallKey = key;
  const roster = $('hallRoster');
  roster.replaceChildren();
  if (p.partner) roster.append(btn('Leave duo', () => cmd('hall', 'leave')));
  if (p.invite) {
    const inv = p.invite,
      owner = people.find(o => o.id === inv.from);
    if (owner) {
      const line = document.createElement('p');
      const offer =
        inv.type === 'duo'
          ? 'Join duo'
          : inv.type === 'trade'
            ? 'Buy 1 ' + C.runes[inv.slot].name + ' for 2g'
            : 'Duel';
      line.append(
        owner.name + ' · ' + offer + ' ',
        btn('Accept', () => cmd('hall', 'accept', inv.serial)),
        btn('Decline', () => cmd('hall', 'decline')),
      );
      roster.append(line);
    }
  }
  if (!people.length) roster.append('Waiting for other visitors…');
  for (const o of people) {
    const row = document.createElement('div');
    row.append(
      o.name + (o.id === p.partner ? ' · Ally ' : ' '),
      btn('1v1', () => cmd('hall', 'duel', o.id)),
    );
    if (!p.partner && !o.partner) row.append(btn('Duo', () => cmd('hall', 'duo', o.id)));
    row.append(btn('Sell 1 · 2g', () => cmd('hall', 'trade', o.id, $('sale').selectedIndex)));
    roster.append(row);
  }
}
$('chatForm').onsubmit = e => {
  e.preventDefault();
  const field = $('chatText');
  if (field.value.trim()) cmd('hall', 'say', field.value);
  field.value = '';
};
$('hallExit').onclick = () => $('commons').close();
$('spar').onclick = soloSpar;
let shopping = false;
function marketHUD() {
  const near = C.marketAt(s, p);
  if (!near) shopping = false;
  $('trade').hidden = !near;
  $('trays').hidden = !near || !shopping;
  if (!near) return;
  if (C.inHall(p)) {
    $('trays').hidden = true;
    $('trade').textContent = p.invite ? '✉ Invitation · City Hall' : 'B · City Hall · ' + p.gold + 'g';
    return;
  }
  $('trade').textContent = shopping
    ? 'Close · ' + p.gold + 'g'
    : 'B · Trade · ' + near.name + ' · ' + p.gold + 'g';
  if (shopping)
    [...$('trays').children].forEach((el, i) => {
      i = el.dataset.offer === undefined ? i : Number(el.dataset.offer);
      const [n, price] = C.deals[i];
      el.hidden = !C.runeAllowed(p.c, i);
      el.disabled = el.hidden || p.gold < price;
      el.innerHTML =
        sigil(runeId(i), p.c) +
        C.runes[i].name +
        ' +' +
        n +
        '\n' +
        price +
        'g · ' +
        (p.stock[i] || 0) +
        ' owned';
    });
}
function trade() {
  if (bankBusy || !playing || !C.nearMarket(s, p)) return;
  if (C.inHall(p)) {
    clear();
    pathOpen = false;
    hallKey = '';
    suspended = false;
    confirmedUntil = 0;
    $('commons').showModal();
    hallViewTo(p.invite ? 2 : 0);
    return;
  }
  shopping = !shopping;
  marketHUD();
}
$('trade').onclick = trade;
[0, 1, 2, 3, 9, ...(LAN ? [] : [10])].forEach(i => {
  const b = btn('', () => cmd('buy', i));
  b.dataset.offer = i;
  $('trays').append(b);
});
function showPack() {
  const stock = C.packStock(choice, $('pack').selectedIndex);
  $('packInfo').textContent = stock
    .flatMap((n, i) => (n && C.runes[i] ? [C.runes[i].name + ' ×' + n] : []))
    .join('   ·   ');
}
$('pack').onchange = showPack;
showPack();

let floorHold = null;
const floorWheel = $('floorWheel');
function closeFloor() {
  floorHold = null;
  floorWheel.hidden = true;
}
function finishFloor(dir) {
  const t = floorHold;
  closeFloor();
  if (!t || !dir || !playing || !p || p.hp <= 0 || p.z !== t.z) return;
  const options = C.floorOptions(s, p);
  if (dir === 1 ? options.up : options.down) cmd('floor', dir);
}
function showFloor(t) {
  if (t !== floorHold) return;
  t.open = true;
  floorWheel.style.left = C.clamp(t.x, 82, innerWidth - 82) + 'px';
  floorWheel.style.top = C.clamp(t.y, 82, innerHeight - 82) + 'px';
  floorWheel.hidden = false;
  floorWheel.dataset.dir = String(t.pick);
}
function startFloor(dir, id, x, y) {
  if (floorHold) return;
  const t = (floorHold = { dir, id, x, y, z: p.z, pick: 0, open: false });
  setTimeout(() => showFloor(t), 160);
}
function moveFloor(y) {
  const t = floorHold,
    dy = y - t.y;
  t.pick = Math.abs(dy) < 20 ? 0 : dy < 0 ? 1 : -1;
  if (t.open || t.pick) showFloor(t);
}
function releaseFloor() {
  const t = floorHold;
  if (t) finishFloor(t.open ? t.pick : t.dir);
}
function canVault() {
  return !s.duel && !!C.windowExit(p) && !(p.vaultUntil > s.time);
}
function floorKey() {
  if (canVault()) return cmd('vault');
  const { up, down, dir } = C.floorOptions(s, p);
  if (!dir || floorHold) return;
  if (!up || !down) return cmd('floor', dir);
  startFloor(dir, null, mouse?.x ?? innerWidth / 2, mouse?.y ?? innerHeight / 2);
}
window.addEventListener('pointermove', e => {
  if (floorHold?.id === null && e.pointerType === 'mouse') moveFloor(e.clientY);
});
function floorButton(label, dir, both) {
  const b = btn(label, e => {
    if (floorHold?.id === null) return finishFloor(dir);
    if (!both || !e?.detail) cmd('floor', dir);
  });
  if (!both) return b;
  b.title = 'Tap to use · Hold and drag up or down';
  b.onpointerdown = e => {
    if (e.button !== 0 || floorHold) return;
    b.setPointerCapture(e.pointerId);
    startFloor(dir, e.pointerId, e.clientX, e.clientY);
  };
  b.onpointermove = e => {
    if (floorHold?.id === e.pointerId) moveFloor(e.clientY);
  };
  b.onpointerup = e => {
    if (floorHold?.id !== e.pointerId) return;
    moveFloor(e.clientY);
    releaseFloor();
  };
  b.onpointercancel = b.onlostpointercapture = e => {
    if (floorHold?.id === e.pointerId) closeFloor();
  };
  return b;
}
$('floorUp').onclick = () => finishFloor(1);
$('floorDown').onclick = () => finishFloor(-1);

let useKey = '',
  hudTime = 0;
// Gear actions are ordinary simulation commands, not local inventory edits.
let gearSelection = null,
  gearTab = 'owned',
  gearLife = null;
function gearStat(item) {
  const parts = [];
  if (item.bonus) parts.push('+' + item.bonus + ' base basic damage');
  if (item.special) parts.push('+' + Math.round(item.special * 100) + '% direct special damage');
  if (item.guard) parts.push(Math.round(item.guard * 100) + '% less incoming damage');
  if (item.slot === 'relic') return item.text;
  const power = C.powers?.[item.id];
  if (power) parts.push(power[0] + ': ' + power[1]);
  return parts.join(' · ') || 'Standard stats';
}
// What you are wearing, and what a swap would change, in a few plain words. Display only.
const relicShort = {
  'relic-feather': 'Move faster',
  'relic-heart': 'Stronger healing on you',
  'relic-tooth': 'Kills heal you',
  'relic-ring': 'More health',
  'relic-glass': 'Shorter cooldowns',
  'relic-coal': 'Stronger runes',
  'relic-chalice': 'Stronger ally heals',
  'relic-phoenix': 'Survive death once',
  'relic-sun': 'Runes one step higher',
};
function gearShort(q) {
  if (p?.lit && q.slot === 'relic') return q.text;
  if (q.slot === 'relic') return relicShort[q.id] || q.text;
  const parts = [];
  if (q.bonus) parts.push('+' + q.bonus + ' basic');
  if (q.special) parts.push('+' + Math.round(q.special * 100) + '% special');
  if (q.guard) parts.push(Math.round(q.guard * 100) + '% less damage');
  const power = C.powers?.[q.id];
  if (power) parts.push(power[0]);
  return parts.join(' · ') || 'No bonus';
}
function gearSwap(q) {
  const old = C.gearItem(p, q.slot);
  if (old === q) return '';
  if (q.slot === 'relic')
    return old ? 'Replaces ' + old.name + '. You lose: ' + old.text : 'Fills your empty relic slot.';
  if (!old) return 'Fills your empty ' + q.slot + ' slot.';
  const parts = [],
    pct = n => Math.round(n * 100) + '%',
    row = (label, a, b, show) => {
      if (a !== b) parts.push(label + ' ' + show(a) + ' → ' + show(b));
    };
  row('basic damage', old.bonus, q.bonus, n => '+' + n);
  row('special damage', old.special, q.special, n => '+' + pct(n));
  row('damage blocked', old.guard, q.guard, pct);
  const was = C.powers?.[old.id]?.[0],
    now = C.powers?.[q.id]?.[0];
  if (was) parts.push('you lose ' + was);
  if (now) parts.push('you get ' + now);
  return 'Replaces ' + old.name + ': ' + (parts.join(', ') || 'same numbers') + '.';
}
const wearSlots = () => [
  ['weapon', 'Weapon'],
  ...(p.c === 1 ? [['shield', 'Shield']] : []),
  ...(p.runes ? [['relic', 'Relic']] : []),
];
// One chip per slot. With a tap handler the chip opens that item's details.
function wearChips(tap) {
  return wearSlots().map(([slot, label]) => {
    const q = C.gearItem(p, slot),
      chip = q && tap ? btn('', () => tap(q)) : document.createElement('div'),
      text = document.createElement('div');
    chip.className = 'wearChip' + (q ? '' : ' wearEmpty');
    if (q) {
      chip.style.setProperty('--rarity', C.gearColors[q.rarity]);
      chip.append(gearIcon(q, 28));
    }
    for (const [tag, line] of [
      ['small', label],
      ['strong', q ? q.name : 'Empty'],
      ['span', q ? gearShort(q) : 'Nothing worn'],
    ]) {
      const e = document.createElement(tag);
      e.textContent = line;
      text.append(e);
    }
    chip.append(text);
    return chip;
  });
}
function gearCard(q, selected, meta, swap) {
  // One tap wears an item you own. The game rules still decide: in a fight it only shows the details and why.
  const button = btn('', () => {
    gearSelection = q.id;
    if (
      C.gearItem(p, q.slot) !== q &&
      C.gearOwned(s, p).includes(q) &&
      !C.gearBlock(s, p) &&
      !C.gearAsleep?.(s, p, q)
    )
      cmd('gear', 'equip', q.id);
    backpackHUD(true);
  });
  button.className = 'gearItem';
  button.style.setProperty('--rarity', C.gearColors[q.rarity]);
  button.setAttribute('aria-pressed', selected);
  button.append(gearIcon(q, 48));
  const desc = document.createElement('div'),
    rarity = document.createElement('small'),
    name = document.createElement('strong'),
    stats = document.createElement('span');
  rarity.textContent = C.gearRarities[q.rarity] + ' · ' + meta;
  name.textContent = q.name;
  stats.textContent = gearStat(q);
  desc.append(rarity, name, stats);
  if (swap) {
    const e = document.createElement('em');
    e.textContent = swap;
    desc.append(e);
  }
  button.append(desc);
  return button;
}
function gearHUD() {
  const section = $('gearSection'),
    active = C.gearEnabled(s, p),
    owned = C.gearOwned(s, p),
    choices = C.gearChoices(s, p);
  section.hidden = $('wearNow').hidden = !active;
  if (!active) return;
  const identity = [p.life, p.born, p.c, !!p.training].join('/');
  if (gearLife !== identity) {
    gearLife = identity;
    gearTab = p.training ? 'all' : 'owned';
    gearSelection = null;
  }
  const weapon = C.gearItem(p, 'weapon'),
    shield = C.gearItem(p, 'shield'),
    block = C.gearBlock(s, p),
    relic = C.gearItem(p, 'relic'),
    equipped = [weapon, shield, relic].filter(Boolean);
  const slots = $('gearSlots'),
    tabs = $('gearTabs'),
    grid = $('gearGrid'),
    inspect = $('gearInspect');
  slots.replaceChildren(
    ...wearChips(q => {
      gearSelection = q.id;
      backpackHUD(true);
      $('gearInspect').scrollIntoView?.({ block: 'nearest' });
    }),
  );
  $('wearHow').textContent = block || 'Tap an item below to wear it.';
  const next = C.gearMilestones.find((lv, i) => i && lv > p.level && !p.gearClaimed?.includes(i));
  $('gearHint').textContent = p.training
    ? 'Combat Lab · experiment with every item, without affecting your city run.'
    : (choices.length
        ? 'Your own weapon can be upgraded now: tap Upgrade. '
        : next
          ? 'Your own weapon upgrades at level ' + next + '. '
          : '') + 'Weapons and relics you find or buy also come here. Only those can be stored at City Hall.';
  const options = p.training
    ? [['all', 'All items'], ...C.gearRarities.map((r, i) => [String(i), r])]
    : [['owned', 'Owned (' + owned.length + ')']];
  if (!options.some(([k]) => k === gearTab)) gearTab = options[0][0];
  tabs.replaceChildren(
    ...options.map(([k, label]) => {
      const b = btn(label, () => {
        gearTab = k;
        gearSelection = null;
        backpackHUD(true);
      });
      b.setAttribute('aria-pressed', gearTab === k);
      return b;
    }),
  );
  const items = (
    p.training
      ? gearTab === 'all'
        ? owned
        : owned.filter(q => q.rarity === +gearTab)
      : gearTab === 'rewards'
        ? choices
        : owned
  )
    .slice()
    .sort((a, b) => a.rarity - b.rarity || a.slot.localeCompare(b.slot));
  const state = q =>
    !p.training && choices.includes(q)
      ? 'Upgrade · Lv ' + C.gearMilestones[q.rarity]
      : equipped.includes(q)
        ? 'Wearing'
        : C.gearAsleep?.(s, p, q)
          ? 'In your bag · level ' + C.gearGate[q.rarity]
          : block
            ? 'In your bag'
            : 'In your bag · tap to wear';
  grid.replaceChildren(...items.map(q => gearCard(q, q.id === gearSelection, state(q), gearSwap(q))));
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.textContent = 'No unclaimed gear rewards yet.';
    grid.append(empty);
  }
  const q = [...owned, ...choices].find(q => q.id === gearSelection);
  inspect.hidden = !q;
  inspect.replaceChildren();
  if (!q) return;
  inspect.style.setProperty('--rarity', C.gearColors[q.rarity]);
  const current = C.gearItem(p, q.slot),
    pending = !p.training && choices.includes(q),
    isEquipped = current?.id === q.id;
  const header = document.createElement('div'),
    detail = document.createElement('div'),
    name = document.createElement('h3'),
    type = document.createElement('small'),
    lore = document.createElement('p'),
    stats = document.createElement('p'),
    compare = document.createElement('p'),
    foot = document.createElement('footer'),
    status = document.createElement('span');
  header.className = 'gearInspectHead';
  name.textContent = q.name;
  type.textContent =
    C.gearRarities[q.rarity] +
    ' ' +
    q.slot +
    (C.isForged(p, q.id) ? ' · Your own, grows with your level' : '');
  lore.textContent = q.lore;
  stats.textContent = gearStat(q);
  stats.style.fontWeight = 'bold';
  compare.className = 'gearCompare';
  compare.textContent = isEquipped ? 'Wearing now' : gearSwap(q);
  detail.append(name, type, lore, stats, compare);
  header.append(gearIcon(q, 72), detail);
  const action = btn(isEquipped ? 'Wearing' : pending ? 'Claim & equip' : 'Wear', () => {
    cmd('gear', pending ? 'claim' : 'equip', q.id);
  });
  action.className = 'brass';
  const asleep = !pending && C.gearAsleep?.(s, p, q);
  action.disabled = !!block || isEquipped || !!asleep;
  status.textContent =
    block ||
    (asleep ? 'Awakens at level ' + C.gearGate[q.rarity] + '.' : '') ||
    (pending ? 'One choice at this tier.' : isEquipped ? '' : 'Changes held gear, not your class skin.');
  foot.append(action, status);
  inspect.append(header, foot);
}
// Display-only portraits never write to equipment, XP, controls or run state.
const lookLevels = [1, 4, 6, 8];
let previewTier = null,
  previewBack = false;
function refreshPortraits() {
  if (!wardrobe.regalia) return;
  for (const [cls, card] of [...$('cards').children].entries()) {
    const portrait = card.querySelector('.heroArt');
    const weapon = ['daybreak-focus', 'dawnbringer', 'sunpiercer-focus'][cls];
    const model = {
      id: cls,
      c: cls,
      level: 8,
      training: true,
      outfit: typeof PATHS === 'undefined' ? undefined : PATHS.worn(cls) || undefined,
      gear: { weapon, shield: 'guard-4' },
    };
    outfitPortrait(portrait, model);
  }
  if ($('backpack').open) backpackHUD(true);
}
function inspectLook() {
  const actual = regaliaTier(p),
    i = previewTier ?? actual;
  const a = { ...p, level: lookLevels[i] };
  $('lookTitle').textContent =
    regaliaNames[i] + ' ' + C.classes[p.c].name + (actual === i ? '' : ' · Preview');
  $('turnLook').textContent = previewBack ? '↻ Front' : '↻ Back';
  $('look').setAttribute(
    'aria-label',
    regaliaNames[i] + ' ' + C.classes[p.c].name + (previewBack ? ', back' : ', front'),
  );
  for (const [j, b] of [...$('lookTiers').children].entries()) {
    b.classList.toggle('current', j === actual);
    b.setAttribute('aria-pressed', j === i);
  }
  outfitPortrait($('look'), a, previewBack);
}
lookLevels.forEach((level, i) => {
  const b = btn('Lv ' + level, () => {
    previewTier = i === regaliaTier(p) ? null : i;
    inspectLook();
  });
  b.title = regaliaNames[i];
  $('lookTiers').append(b);
});
$('turnLook').onclick = () => {
  previewBack = !previewBack;
  inspectLook();
};
refreshPortraits();

// Live read-only stock and simulation-authorized gear controls.
function openBackpack() {
  if (!playing || !p || p.hp <= 0 || $('backpack').open) return;
  previewTier = null;
  previewBack = false;
  clear();
  backpackHUD(true);
  $('backpack').showModal();
}
$('bagButton').onclick = openBackpack;
$('bagClose').onclick = () => $('backpack').close();
$('backpack').addEventListener('close', () => clear());
function backpackHUD(force = false) {
  const el = $('backpack');
  if (!p) return;
  const rewardCount = 0;
  $('bagButton').textContent = rewardCount ? 'Bag · ' + rewardCount : 'Bag';
  $('bagButton').classList.toggle('gearReward', !!rewardCount);
  if (!force && !el.open) return;
  const key = [
    paintRevision,
    p.life,
    p.c,
    p.level,
    p.baseWeapon,
    p.infusion,
    p.gold,
    account.gold,
    bankReady,
    s.duel,
    p.training,
    !!s.party,
    C.gearBlock(s, p),
    gearTab,
    gearSelection,
    JSON.stringify(p.gear),
    JSON.stringify(p.gearBag),
    JSON.stringify(p.gearClaimed),
    ...p.stock,
    p.runes?.join(),
    C.runeTier?.(p),
  ].join('/');
  if (!force && el.lastBag === key) return;
  el.lastBag = key;
  $('bagGold').textContent = s.duel ? 'Practice supplies' : (p.gold || 0).toLocaleString() + ' g on hand';
  $('bagBank').textContent = !s.duel && !LAN && bankReady ? account.gold.toLocaleString() + ' g banked' : '';
  $('bagWeapon').textContent = C.gearItem(p, 'weapon').name;
  $('bagClass').textContent =
    C.classes[p.c].name +
    ' · Level ' +
    p.level +
    (C.advanced(p) ? ' · ' + C.mastery[p.c][0] : '') +
    ' · ' +
    (p.infusion == null ? 'No infusion' : C.infusions[p.infusion][0] + ' infusion');
  inspectLook();
  $('bagWeaponIcon').replaceChildren(gearIcon(C.gearItem(p, 'weapon'), 48));
  gearHUD();
  const grid = $('bagGrid');
  grid.replaceChildren();
  if (p.runes && typeof BUILDS !== 'undefined') {
    grid.append(...BUILDS.bag());
    return;
  }
  C.runes.forEach((r, i) => {
    const card = document.createElement('div'),
      count = p.stock[i] || 0,
      innate = C.innate(p.c, i);
    card.className = 'bagSlot' + (!s.duel && !innate && !count ? ' empty' : '');
    card.innerHTML =
      sigil(runeId(i), p.c) +
      '<div><strong>' +
      r.name +
      '</strong><span>' +
      (!C.runeAllowed(p.c, i)
        ? count.toLocaleString() + ' in stock · ' + C.runeClass(i) + ' only'
        : innate
          ? 'Innate ability'
          : s.duel
            ? 'Unlimited in practice'
            : count.toLocaleString() + ' in stock') +
      '</span></div>';
    grid.append(card);
  });
}
let runVisual = null,
  rewardUntil = 0;
function progressionHUD() {
  const tier = regaliaTier(p),
    lower = 25 * (p.level - 1) * (p.level + 2),
    upper = 25 * p.level * (p.level + 3);
  const percent = Math.max(0, Math.min(100, ((p.xp - lower) / (upper - lower)) * 100));
  $('status').dataset.tier = tier;
  $('runTier').textContent = regaliaNames[tier];
  $('runXP').textContent =
    Math.floor(percent) +
    '% to Lv ' +
    (p.level + 1) +
    (!mode && p.level === C.promotionLevel - 1 ? ' ✦' : '');
  $('bagButton').classList.toggle('rewardReady', false);
  $('xpFill').style.width = percent + '%';
  $('xpTrack').setAttribute('aria-valuenow', Math.floor(percent));
  const toast = $('rewardToast'),
    life = [p.id, p.life, p.born, !!s.duel, !!s.spar].join('/');
  const snapshot = { life, level: p.level, kills: p.kills, xp: p.xp, tier };
  if (
    !runVisual ||
    runVisual.life !== life ||
    p.level < runVisual.level ||
    p.kills < runVisual.kills ||
    p.hp <= 0
  ) {
    toast.hidden = true;
    rewardUntil = 0;
  } else if (!s.duel && !s.sun && (p.level > runVisual.level || p.kills > runVisual.kills)) {
    const rewards = [];
    if (p.level > runVisual.level) {
      if (tier > runVisual.tier) rewards.push(regaliaNames[tier] + ' regalia');
      if (C.promotable(p)?.length) rewards.push('Promotion ready');
      const gear = C.gearChoices(s, p);
      if (gear.length) rewards.push('Weapon upgrade ready');
      if (p.choices) rewards.push('Level points in Skills');
    }
    if (runVisual.kills < 3 && p.kills >= 3) rewards.push('Special evolution in Skills');
    if (runVisual.kills < 6 && p.kills >= 6) rewards.push('Movement evolution in Skills');
    const milestone = [10, 6, 3].find(n => runVisual.kills < n && p.kills >= n);
    toast.querySelector('strong').textContent =
      p.level > runVisual.level
        ? 'LEVEL ' + p.level
        : milestone
          ? milestone + ' KILL STREAK'
          : 'KILL +' + (p.kills - runVisual.kills);
    toast.querySelector('span').textContent =
      rewards.join(' · ') || '+' + Math.max(0, p.xp - runVisual.xp) + ' XP';
    toast.hidden = false;
    toast.classList.remove('pop');
    void toast.offsetWidth;
    toast.classList.add('pop');
    rewardUntil = s.time + (rewards.length ? 3.5 : 1.8);
  }
  if (s.time >= rewardUntil) toast.hidden = true;
  runVisual = snapshot;
}
// In the city the next great goal is always in view.
function streakText() {
  return s.sun
    ? '☀ ' + Math.floor(p.light || 0) + '/' + C.sunRules.need
    : p.kills + (s.duel || s.party || p.ascended || p.kills >= 25 ? ' K' : '/25 K');
}
function hud() {
  progressionHUD();
  backpackHUD();
  partyHUD();
  hallHUD();
  pathHUD();
  marketHUD();
  sounds();
  combatHud();
  if (!$('atlas').hidden) chart();
  let cls = C.classes[p.c],
    h = C.home(p);
  const { up, down, dir } = C.floorOptions(s, p),
    gate = C.boards(s, p);
  const vault = canVault();
  const key = [up, down, dir, !!gate, p.z, !!vault].join();
  if (key !== useKey) {
    if (floorHold && (!up || !down || floorHold.z !== p.z || floorHold.id !== null)) closeFloor();
    $('use').replaceChildren();
    if (up)
      $('use').append(
        floorButton((!vault && dir === 1 ? 'E ' : '') + (p.z < 0 ? '↑ Surface' : '↑ Climb'), 1, up && down),
      );
    if (down)
      $('use').append(
        floorButton((!vault && dir === -1 ? 'E ' : '') + (!p.z ? '↓ Tunnels' : '↓ Drop'), -1, up && down),
      );
    if (vault) $('use').append(btn('E ↔ Vault', () => cmd('vault')));
    if (gate) $('use').append(btn('G · Smash', () => cmd('break')));
    useKey = key;
  }
  $('hp').style.width = (100 * p.hp) / C.maxHP(p) + '%';
  $('mp').style.width = (100 * p.mp) / C.maxMP(p) + '%';
  $('identity').textContent =
    p.focus != null
      ? '◎ ' + (s.players.find(o => o.id === p.focus)?.name || 'Target')
      : (p.promotion ? '' : p.name + ' · ') +
        (s.sun ? 'Level ' + LIGHT.level(p.c) + ' ' : 'Lv ' + p.level + ' ') +
        (C.promotions?.[p.promotion]?.name || cls.name);
  $('xp').textContent =
    p.xp + ' XP  ·  ' + streakText() + ' · ' + Math.ceil(p.hp) + ' HP' + (s.duel ? '' : ' · ' + p.gold + 'g');
  if (p.combatUntil > s.time)
    $('xp').textContent =
      '⚔ ' +
      (p.combatUntil - s.time).toFixed(1) +
      's · ' +
      streakText() +
      ' · ' +
      Math.ceil(p.hp) +
      ' HP · ' +
      p.gold +
      'g';
  if (s.sun)
    $('xp').textContent =
      (p.combatUntil > s.time ? '⚔ ' + (p.combatUntil - s.time).toFixed(1) + 's · ' : '') +
      Math.ceil(p.hp) +
      ' / ' +
      C.maxHP(p) +
      ' HP';
  $('place').textContent = C.inHall(p)
    ? 'City Hall'
    : C.safe(p)
      ? 'Sanctuary'
      : p.arrive
        ? 'Protected start'
        : h
          ? p.z === h.n
            ? 'Rooftops'
            : 'Inside · Floor ' + p.z
          : p.z > 0
            ? 'Skybridge'
            : C.district(p);
  $('notice').textContent = reconnecting
    ? 'Reconnecting…'
    : trigger?.spear
      ? spearTarget(trigger)
        ? 'Spear · aim and release'
        : 'Spear · invalid target'
      : aim && !aim.auto
        ? aim.cancel
          ? 'Release to cancel'
          : aim.i === 'box'
            ? 'Release to move or stack'
            : 'Aim · release to cast'
        : s.spar
          ? 'Duel · ' + Math.ceil(s.deadline - s.time) + 's'
          : p.until > s.time
            ? p.note
            : C.inHall(p)
              ? 'City Hall · Protected'
              : p.combatUntil > s.time && Math.abs(p.x - 16.5) < 2 && p.y > 2 && p.y < 12
                ? 'Hall locked · ' + (p.combatUntil - s.time).toFixed(1) + 's'
                : p.combatUntil > s.time && C.temples.some(a => C.D(p, a) < 3.6)
                  ? 'Temple locked · ' + (p.combatUntil - s.time).toFixed(1) + 's'
                  : C.safe(p)
                    ? 'Leave the gold circle to fight'
                    : '';
  let rank = s.players
    .filter(o => o.hp > 0)
    .sort((a, b) => b.kills - a.kills || b.xp - a.xp)
    .slice(0, 3);
  const rankKey = JSON.stringify(rank.map(a => [a.id, a.name, a.kills, isRival(a), a.id === me]));
  const score = $('score');
  if (score.lastRank !== rankKey) {
    score.lastRank = rankKey;
    score.replaceChildren();
    let cap = document.createElement('small');
    cap.textContent = 'Killstreak';
    score.append(cap);
    rank.forEach((a, i) => {
      let row = document.createElement('div'),
        b = document.createElement('b');
      row.textContent = i + 1 + '  ' + (isRival(a) ? '⚔ ' : '') + a.name;
      b.textContent = a.kills;
      row.append(b);
      if (a.id === me) row.style.color = gold;
      score.append(row);
    });
  }
  const feed = s.feed
      .filter(f => s.time - f.t < 4)
      .slice(0, 2)
      .map(f => f.k + ' ⚔ ' + f.b),
    log = $('log'),
    feedKey = JSON.stringify(feed);
  if (log.lastFeed !== feedKey) {
    log.lastFeed = feedKey;
    log.replaceChildren();
    for (const line of feed) {
      const el = document.createElement('div');
      el.textContent = line;
      log.append(el);
    }
  }
  [...$('skills').children].forEach((b, i) => {
    if (b.hidden) return;
    if (b.pinId != null)
      return runeIndex(b.pinId) >= 0 ||
        b.pinId < 12 ||
        C.books[p.c][b.pinId === 20 ? 5 : b.pinId - 12] ||
        b.pinId === 17
        ? pinMeter(b, b.pinId)
        : void (b.hidden = true);
    let n = p.cd[i] - s.time;
    b.classList.toggle('on', aim?.i === i || armed === originals[i]);
    let html =
      sigil(i === 0 && trigger?.spear ? 20 : i === 0 ? 17 : i === 4 ? 3 : i + 3, p.c) +
      '<b>' +
      (n > 0 ? n.toFixed(1) : '') +
      '</b><span>' +
      ['␣', 'Q', 'F', keyName(moveKey), 'R'][i] +
      ' ' +
      (i === 0 && trigger?.spear
        ? 'Spear Throw'
        : i === 1 || i === 3
          ? actionLabel(i + 3, p.c)
          : cls.skills[i][0]) +
      '</span>';
    if (b.dataset.label !== html) {
      b.innerHTML = html;
      b.dataset.label = html;
    }
    b.style.opacity = n > 0 || p.mp < C.skillMana(p, i) ? 0.6 : 1;
  });
}
function predict(u, dt) {
  if (
    !p ||
    p.hp <= 0 ||
    (s.party && (p.team == null || s.party.winner != null || s.party.phase !== 'active'))
  )
    return;
  C.movement(s, p, Math.max(-1, Math.min(1, u.x)), Math.max(-1, Math.min(1, u.y)), dt, true);
}
async function send(u) {
  const conn = network;
  sending = true;
  try {
    const result = await NET.fetch('/input', {
      method: 'POST',
      body: JSON.stringify({ ...u, token: window.token }),
      signal: AbortSignal.timeout(4500),
    });
    if (REMOTE && network === conn && playing) {
      if (!result.ok) throw Error('rejoin');
      const data = await result.text();
      if (network === conn && playing) conn.onmessage({ data });
    }
  } catch (err) {
    if (REMOTE && network === conn && playing && err.message === 'rejoin') {
      finish();
      $('title').textContent = 'Connection expired · Join again';
    }
  } finally {
    if (conn === network) sending = false;
  }
}
const partyBar = document.createElement('div');
partyBar.style.cssText =
  'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:90;background:#101d2bee;color:white;padding:8px 14px;border-radius:8px;text-align:center;display:none;font: bold 15px system-ui';
document.body.append(partyBar);
let partyHUDKey = '';
function partyHUD() {
  const m = s.party;
  if (!playing || !m) {
    partyBar.style.display = 'none';
    partyHUDKey = '';
    return;
  }
  partyBar.style.display = 'block';
  if (m.phase === 'waiting' || p.team == null) {
    const count = [0, 1].map(t => s.players.filter(a => !a.bot && a.team === t).length);
    const key = ['lobby', m.mode, m.phase, p.team, ...count].join('|');
    if (key === partyHUDKey) return;
    partyHUDKey = key;
    partyBar.replaceChildren(
      document.createTextNode(m.phase === 'waiting' ? 'Lobby · Waiting for host · ' : 'Choose team · '),
    );
    for (let i = 0; i < 2; i++)
      partyBar.append(
        btn((i ? 'Red' : 'Blue') + ' (' + count[i] + ')' + (p.team === i ? ' ✓' : ''), () => cmd('team', i)),
      );
    return;
  }
  let label;
  if (m.phase === 'countdown') label = 'Match starts in ' + Math.max(0, Math.ceil(m.startAt - s.time)) + 's';
  else if (m.mode === 'elim' || m.mode === 'siege') {
    label =
      (m.mode === 'siege'
        ? 'SIEGE · Blue defends / Red attacks · Gate ' + m.gate.hp + '% · Keep ' + Math.floor(m.capture) + '%'
        : 'ELIMINATION · Round ' +
          m.round +
          ' · ' +
          m.score.join(' : ') +
          ' · Alive ' +
          (m.alive || [0, 0]).join(' : ')) +
      ' · ' +
      (m.winner != null
        ? (m.winner ? 'RED' : 'BLUE') + ' WINS'
        : m.phase === 'active'
          ? Math.max(0, Math.ceil(m.endAt - s.time)) + 's'
          : 'Next round ' + Math.max(0, Math.ceil(m.startAt - s.time)) + 's') +
      (p.hp <= 0 ? ' · Eliminated' : '');
  } else {
    label =
      'BLUE ' +
      m.score[0] +
      '  |  ' +
      m.score[1] +
      ' RED · First to ' +
      m.limit +
      (m.winner != null
        ? ' · ' + (m.winner ? 'RED' : 'BLUE') + ' WINS'
        : p.hp <= 0
          ? ' · Respawning ' + Math.max(0, Math.ceil(p.dead - s.time)) + 's'
          : '');
    if (m.mode === 'ctf')
      label +=
        ' · Flags: ' +
        m.flags
          .map(f =>
            f.carrier != null
              ? 'carried by ' + (s.players.find(a => a.id === f.carrier)?.name || '?')
              : f.returnAt
                ? 'dropped'
                : 'base',
          )
          .join(' / ');
  }
  const scores =
    m.winner == null
      ? []
      : s.players
          .filter(a => a.team != null)
          .map(
            a =>
              (a.team ? 'Red' : 'Blue') +
              ' · ' +
              a.name +
              ' · K ' +
              a.kills +
              ' / D ' +
              (a.stats.deaths || 0) +
              ' / A ' +
              (a.stats.assists || 0) +
              ' · DMG ' +
              Math.round(a.stats.dealt) +
              ' · Heal ' +
              Math.round(a.stats.healed),
          );
  const key = JSON.stringify([label, scores]);
  if (key === partyHUDKey) return;
  partyHUDKey = key;
  partyBar.textContent = label;
  if (scores.length) {
    const rows = document.createElement('div');
    for (const score of scores) {
      const line = document.createElement('div');
      line.textContent = score;
      rows.append(line);
    }
    partyBar.append(rows);
  }
}

if (false) {
  const updateMode = () =>
    NET.fetch('/mode')
      .then(r => r.json())
      .then(a => {
        const el = $('side');
        el.options[0].textContent = a.party ? 'Blue Team' : 'Dawn Temple';
        el.options[1].textContent = a.party ? 'Red Team' : 'Dusk Temple';
        el.options[2].hidden = el.options[2].disabled = !!a.party;
        if (a.party && el.selectedIndex === 2) el.selectedIndex = 0;
      })
      .catch(() => {});
  updateMode();
  setInterval(updateMode, 3000);
}
// As many pictures as the screen can show: 120 on a fast screen (owner, v62.3). '60' is the choice for less work and heat.
// A new name for the setting: who once chose 60 gets the full speed back, and may choose again.
const PACE = 'sunfall.pace.2';
let fluid = true,
  drawnAt = 0,
  beat = 0,
  vsync = 16.7,
  drawn = 0;
try {
  fluid = localStorage.getItem(PACE) !== '60';
} catch {}
function setFluid(v) {
  fluid = !!v;
  try {
    localStorage.setItem(PACE, fluid ? 'max' : '60');
  } catch {}
}
// One mistake may cost one picture, never the match. What went wrong is kept, also in your own private save.
const oopsSeen = {};
function oops(error, where) {
  const text = (where + ': ' + (error?.stack || error)).slice(0, 600),
    n = (oopsSeen[text] = (oopsSeen[text] || 0) + 1);
  if (n > 1 || Object.keys(oopsSeen).length > 8) return;
  console.error('SUNFALL went on after a mistake in', where, error);
  try {
    let all = [];
    try {
      all = JSON.parse(localStorage.getItem('sunfall.oops') || '[]');
    } catch {}
    all = [
      { at: Date.now(), v: typeof PATHS !== 'undefined' ? PATHS.VERSION : '', mode, text },
      ...all,
    ].slice(0, 8);
    localStorage.setItem('sunfall.oops', JSON.stringify(all));
    if (typeof SAVES !== 'undefined') SAVES.note?.('oops', all);
  } catch {}
}
function frame(t) {
  const from = performance.now(),
    had = drawn;
  try {
    turn(t);
    if (playing && drawn !== had) window.PARTY_WORK?.push(performance.now() - from);
  } catch (error) {
    oops(error, 'frame');
    requestAnimationFrame(frame);
  }
}
function turn(t) {
  // Fast screens: exactly every second picture. An even rhythm matters more to the eye than the number.
  // Judged per picture, not by the average: some tablets switch between 60 and 120 all the time (v62.1).
  const step = t - beat;
  beat = t;
  if (step > 3 && step < 40) vsync += (step - vsync) * 0.08;
  // Light: 30 pictures a second, every 2nd, 3rd or 4th beat of the screen. The rules get the full time passed.
  const light =
      typeof QUALITY !== 'undefined' ? QUALITY.slow : typeof SFX !== 'undefined' && SFX.on && SFX.light,
    skip = light ? Math.max(1, Math.round(33.3 / vsync)) - 0.5 : 0;
  if (playing && (light ? t - drawnAt < skip * vsync : !fluid && t - drawnAt < 10.2)) {
    requestAnimationFrame(frame);
    return;
  }
  drawnAt = t;
  drawn++;
  if (!playing) partyBar.style.display = 'none';
  if (typeof LEGACY !== 'undefined') LEGACY.frame(t);
  if (typeof PATHS !== 'undefined') PATHS.frame(t);
  if (typeof WAR !== 'undefined') WAR.frame(t);
  if (typeof LIGHT !== 'undefined') LIGHT.frame(t);
  if (typeof BUILDS !== 'undefined') BUILDS.frame(t);
  let dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  tickCity(t, dt);
  if (playing) {
    if (heldCast && (sideContext() !== 'play' || p.z !== heldCast.z || p.hp <= 0)) heldCast = null;
    let q = mouse && fire && point(mouse),
      axis = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    updateSpearHold();
    const hunting = typeof BUILDS !== 'undefined' && BUILDS.auto();
    let u = {
      spar: !!s.spar,
      x: joy[0] + axis('d', 'arrowright') - axis('a', 'arrowleft'),
      y: joy[1] + axis('s', 'arrowdown') - axis('w', 'arrowup'),
      fire: !!((trigger?.live && !trigger.spear) || fire || keys[' '] || hunting),
      angle: trigger
        ? (trigger.angle ?? null)
        : q
          ? Math.atan2(q.y - p.y, q.x - p.x)
          : hunting
            ? BUILDS.ahead()
            : null,
      cmd: commands,
    };
    if (trigger?.live && !trigger.spear) trigger.sent = true;
    if (LAN && !reconnecting && network?.readyState === 1) {
      if (dt > 0) {
        predict(u, dt);
        unsent.push({ x: u.x, y: u.y, dt });
        unsent = recentFrames(unsent);
      }
      saved += dt;
      if (network.bufferedAmount < 16000 && (saved >= INPUT_INTERVAL || commands.length)) {
        saved %= INPUT_INTERVAL;
        u.seq = ++seq;
        u.cmd = commands.slice(0, 6);
        pending.push({ seq: u.seq, frames: unsent });
        unsent = [];
        if (pending.length > 32) pending.shift();
        network.send(u);
        commands = commands.slice(u.cmd.length);
      }
    } else if (!LAN) {
      if (mode === 2 && $('cd').selectedIndex) {
        for (let i = 1; i < 5; i++) p.cd[i] = 0;
        p.runeCD?.fill(0);
        p.bookCD?.fill(0);
        p.bookLock = 0;
        p.mp = C.maxMP(p);
      }
      if (s.skill) DUELUI.step(dt, u);
      else if (typeof PATHS === 'undefined' || !PATHS.out) C.step(s, dt, { [me]: u });
      commands = [];
      if (sparReturn) {
        C.step(city, dt, {});
        if (p.hp <= 0 || s.players[1].hp <= 0 || s.time >= s.deadline)
          returnFromSpar(p.hp <= 0 ? 'Spar lost' : s.players[1].hp <= 0 ? 'Spar won' : 'Spar drawn');
      }
    }
    if (LAN && network && performance.now() - lastPacket > 8000 && !NET.away() && network.readyState < 2) {
      reconnectLater(network);
      network.close();
    }
    meters(t);
    if (mode === 1 && p.hp > 0 && !s.players.some(o => o.bot && o.hp > 0)) finish(false);
    if (playing) {
      if (LAN) {
        const off = Math.hypot(correctionX, correctionY),
          decay = Math.exp(-dt * (1.1 + (u.x || u.y ? 0 : 2) + Math.max(0, off - 0.3) * 14));
        correctionX *= decay;
        correctionY *= decay;
        visualDraw(dt);
      } else
        try {
          draw(s, p);
        } catch (error) {
          oops(error, 'draw');
        }
    }
    if (playing && t - hudTime > (typeof QUALITY !== 'undefined' ? QUALITY.hud : 70)) {
      if (s.skill) DUELUI.hud();
      else hud();
      hudTime = t;
    }
    if (p.hp <= 0 && !s.party && !s.war && !s.sun && !s.skill && !reconnecting) finish(true);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
let sound,
  muted = false,
  previous = {},
  lastHP = 0;
function tone(freq, end, seconds, volume = 0.05, type = 'sine') {
  if (!sound || muted) return;
  const t = sound.currentTime,
    o = sound.createOscillator(),
    v = sound.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(end, t + seconds);
  v.gain.value = volume;
  v.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(v);
  v.connect(sound.destination);
  o.start();
  o.stop(t + seconds);
}
function sounds() {
  const own = typeof SOUND === 'undefined';
  if (lastHP > p.hp + 2) {
    if (own) tone(126, 33, 0.2, 0.1, 'triangle');
    $('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 240);
  }
  lastHP = p.hp;
  if (!own) {
    previous.tier = C.tier(p);
    previous.kills = p.kills;
    return;
  }
  p.cd.forEach((v, i) => {
    if (v > previous[i] && v > s.time) {
      let a = [
        [780, 130],
        [170, 1000],
        [530, 880],
        [170, 64],
        [310, 1250],
      ][i];
      tone(...a, i ? 0.34 : 0.18, 0.055, 'triangle');
    }
    previous[i] = v;
  });
  if (p.kills > previous.kills) tone(640, 1280, 0.39, 0.09);
  if (C.tier(p) && C.tier(p) !== previous.tier) tone(880, 1760, 0.56, 0.06, 'triangle');
  previous.tier = C.tier(p);
  previous.kills = p.kills;
}
$('audio').onclick = () => {
  muted = !muted;
  $('audio').textContent = muted ? 'Muted' : 'Sound';
  tone(440, 600, 0.12);
};
function chart() {
  const m = $('map'),
    ctx = m.getContext('2d');
  ctx.setTransform(12, 0, 0, 12, 0, 0);
  const box = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  if (p.z < 0) {
    box(0, 0, C.W, C.H, '#0c1826');
    for (const [x, y, w, h] of C.passages) box(x, y, w, h, '#426579');
    for (const o of s.gates || []) if (o.hp) box(o.x - 0.5, o.y - 0.5, 1, 1, '#ff8153');
  } else {
    box(0, 0, 46, C.H, '#907d63');
    box(0, 29, 21, 13, '#456e76');
    box(25, 29, 21, 13, '#90534a');
    box(21, 0, 4, C.H, '#14536a');
    for (let y of [4, 14, 24, 35]) box(21, y, 4, 2, '#dcb67d');
    for (let h of C.homes) {
      box(h.x, h.y, h.w, h.h, '#402f2a');
      box(h.x + 0.22, h.y + 0.22, h.w - 0.44, h.h - 0.44, '#614a36');
      for (let y of [h.y, h.y + h.h - 0.44]) box(C.mid(h) - 0.5, y, 1, 0.44, '#ffecbb');
      box(h.x + 1, h.y + 1, 1, 1, '#ffaf50');
    }
    for (let a of C.trees) box(a.x - 0.6, a.y - 0.6, 1.2, 1.2, '#375437');
    for (let [x, y] of C.walks) box(x, y, 3, 2, '#c7af8e');
    for (let a of C.temples) {
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 1.8, 0, 7);
      ctx.fill();
    }
    if (!s.duel)
      for (const m of C.markets) {
        ctx.save();
        ctx.translate(m.x, m.y + 0.4);
        box(-0.97, -0.97, 1.94, 1.94, '#122436');
        box(-0.82, -0.82, 1.64, 1.64, '#80ffbd');
        ctx.fillStyle = '#10231e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 1.28px system-ui';
        ctx.fillText(m.z ? String(m.z) : 'G', 0, 0);
        ctx.restore();
      }
    box(C.hall.x, C.hall.y, C.hall.w, C.hall.h, '#116459');
    ctx.save();
    ctx.fillStyle = '#a9ffed';
    ctx.font = 'bold 2.4px system-ui';
    ctx.fillText('H', 15.6, 7.8);
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 1.25px system-ui';
  ctx.lineWidth = 0.26;
  ctx.strokeStyle = '#13202e';
  ctx.fillStyle = '#ffe5af';
  for (const [name, x, y] of p.z < 0
    ? [
        ['THE DRAINS', 16, 14],
        ['BLACKWATER', 23, 20],
        ['THE VAULTS', 24, 32],
      ]
    : [
        ['HIGHCOURT', 10, 2.4],
        ['CROWN HILL', 34, 2.4],
        ['WESTBANK', 11, 18.3],
        ['EASTBANK', 35, 14.2],
        ['SALT QUAY', 10, 40.5],
        ['BELL WARD', 35, 40.5],
      ]) {
    ctx.strokeText(name, x, y);
    ctx.fillText(name, x, y);
  }
  ctx.restore();
  if (!s.duel)
    for (const o of C.hatches) {
      box(o.x - 0.72, o.y - 0.72, 1.44, 1.44, '#122233');
      box(o.x - 0.46, o.y - 0.46, 0.92, 0.92, '#51ffe1');
    }
  const wanted = s.players
    .filter(o => o.hp && o !== p && !C.allied(o, p) && o.kills >= 4 && !C.safe(o))
    .sort((a, b) => b.kills - a.kills)[0];
  $('hunt').textContent =
    typeof LEGACY !== 'undefined' && LEGACY.huntLine()
      ? LEGACY.huntLine()
      : s.sun
        ? (o =>
            o
              ? '☀ ' + o.name + ' carries ' + LIGHT.count(o) + ' · ' + C.district(o)
              : 'B bridge · R roof · T tunnel')(
            s.players
              .filter(o => o.hp > 0 && o !== p && o.light >= 5)
              .sort((a, b) => C.lightSeen(b) - C.lightSeen(a) || C.D(p, a) - C.D(p, b))[0],
          )
        : !s.duel && wanted
          ? '★ ' + wanted.name + ' · ' + C.district(wanted) + ' · ' + C.reward(p, wanted) + 'g'
          : p.z < 0
            ? 'Copper · Breakable boards'
            : 'H · City Hall   /   Gold · Temples';
  if (s.party) {
    const m = s.party,
      colors = ['#64b5ff', '#ff7373'];
    // Objective locations only. Do not reveal an enemy flag carrier's position.
    const marker = (o, label, color) => {
      if (o.z !== p.z) return;
      ctx.save();
      ctx.translate(o.x, o.y);
      box(-0.85, -0.85, 1.7, 1.7, '#101d2b');
      box(-0.67, -0.67, 1.34, 1.34, color);
      ctx.font = 'bold 1.05px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#101d2b';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    };
    m.bases.forEach((base, i) => marker(base, 'B', colors[i]));
    if (m.mode === 'ctf')
      m.flags.forEach((flag, i) => {
        if (flag.carrier == null) marker(flag, 'F', colors[i]);
      });
    if (m.mode === 'siege') {
      marker(m.keep, 'K', '#f5d17e');
      if (m.gate.hp > 0) marker(m.gate, 'G', '#f5d17e');
    }
    $('hunt').textContent =
      m.mode === 'ctf'
        ? 'B · Blue/Red bases   F · Ground flags'
        : m.mode === 'siege'
          ? 'B · Bases   G · Gate   K · Keep'
          : 'B · Blue/Red bases';
  }
  if (typeof LEGACY !== 'undefined') LEGACY.chart(ctx);
  if (s.war) WAR.chart(ctx);
  if (s.sun) LIGHT.chart(ctx);
  for (const ally of s.players)
    if (C.allied(p, ally) && ally.z === p.z) box(ally.x - 0.5, ally.y - 0.5, 1, 1, '#93ff80');
  ctx.fillStyle = '#56f2ff';
  ctx.strokeStyle = '#122436';
  ctx.lineWidth = 0.21;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 0.62, 0, 7);
  ctx.fill();
  ctx.stroke();
}
function toggleMap() {
  if (!playing) return;
  $('atlas').hidden = !$('atlas').hidden;
  if (!$('atlas').hidden) chart();
}
$('mapButton').onclick = toggleMap;
$('atlas').onclick = toggleMap;
addEventListener('keydown', e => {
  if (
    !$('layoutDialog').open &&
    !$('pcPanel').open &&
    !$('commons').open &&
    !$('armory').open &&
    e.key.toLowerCase() === 'm' &&
    !e.repeat
  )
    toggleMap();
  if (e.key === 'Escape') $('atlas').hidden = true;
});

// Practice worlds never enter a LAN simulation or contribute to the city record.
if (REMOTE) {
  const invite = btn('Invite QR', () => window.open('/invite', '_blank', 'noopener'));
  $('guide').parentElement.append(invite);
}
let mode = 0,
  frames = 0,
  fps = 0,
  fpsStart = 0,
  report = [],
  disk = true;
try {
  report = JSON.parse(localStorage.getItem('sunfall.runs') || '[]');
  if (!Array.isArray(report)) report = [];
} catch {
  disk = false;
  report = [];
}
function selectMode(i) {
  if (i !== mode) $('title').textContent = 'Zonnekade · Choose your class';
  mode = i;
  if ($('loadouts')?.onclick) refreshBuild();
  $('pack').hidden = $('packInfo').hidden = !!i;
  $('district').hidden = LAN || !!mode;
  [...$('paths').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  $('config').hidden = !i || i > 2;
  $('side').hidden = !!i;
  if ($('trialConfig')) $('trialConfig').hidden = i !== 3;
  [...$('config').children].forEach((el, j) => (el.hidden = i === 1 && j > 1));
  $('enter').textContent = [
    'Enter free →',
    'Start duel →',
    'Train →',
    'Begin trial →',
    'March to war →',
    'Test your skill →',
    'Into the last light →',
  ][i];
  $('mode').textContent =
    (REMOTE
      ? 'Friends online'
      : LAN
        ? 'LAN'
        : ['14 bots', '1 v 1', 'Sandbox', 'Trial', '6 v 6 · test', '1 v 1 · test', '14 in the city · test'][
            i
          ]) + ' · God War v21';
  $('labNotes').hidden = i !== 2;
  $('foe').options[3].disabled = i === 1;
  if (i === 1 && $('foe').selectedIndex === 3) $('foe').selectedIndex = 1;
}
$('paths').hidden = LAN;
[...$('paths').children].forEach((b, i) => (b.onclick = () => selectMode(i)));
selectMode(0);
const num = (id, min, max) => Math.max(min, Math.min(max, Math.round(Number($(id).value) || min)));
function levelUp(o, l) {
  o.level = l;
  o.xp = 25 * (l - 1) * (l + 2);
  o.hp = C.maxHP(o);
  o.mp = C.maxMP(o);
}
function practice() {
  s.duel = true;
  s.players = [p];
  s.pace = Number($('pace').value);
  s.dummy = $('foe').selectedIndex === 3;
  s.scale = mode === 2 ? num('power', 25, 200) / 100 : 1;
  Object.assign(p, { x: 11.5, y: 14.5, angle: 0 });
  levelUp(p, mode === 2 ? num('level', 1, 100) : 1);
  if (mode === 2) {
    p.training = true;
    p.choices = Math.min(9, p.level - 1);
    if ($('specialPick').selectedIndex) p.special = $('specialPick').selectedIndex - 1;
    if ($('movePick').selectedIndex) p.mobility = $('movePick').selectedIndex - 1;
  }
  if (mode === 2 && $('loadout').selectedIndex) p.perks[$('loadout').selectedIndex - 1] = 3;
  const count = mode === 2 ? num('count', 0, 14) : 1;
  for (let j = 0; j < count; j++) {
    const c = $('foe').selectedIndex % 3;
    const rival = C.spawn(
      s,
      j,
      c,
      (s.dummy ? 'Dummy' : C.classes[c].name) + (count > 1 ? ' ' + (j + 1) : ''),
    );
    if (p.runes && C.grantRunes) C.grantRunes(rival, C.runeDefaults[c]);
    Object.assign(rival, {
      bot: true,
      x: 16.5 + (j % 3),
      y: 14.5 + [0, 1, -1, 2, -2][Math.floor(j / 3)],
      angle: Math.PI,
      next: 0.95,
    });
    levelUp(rival, mode === 2 ? num('enemyLevel', 1, 100) : 1);
  }
  p.focus = count ? 0 : null;
}
function cycle() {
  const list = C.candidatesFor(s, p),
    i = list.findIndex(a => a.id === p.focus);
  cmd('focus', list[i + 1]?.id ?? null);
}
$('lock').onclick = () => {
  cycle();
  $('lock').blur();
};
function meters(t) {
  frames++;
  if (t - fpsStart > 500) {
    fps = Math.round((frames * 1000) / (t - fpsStart));
    fpsStart = t;
    frames = 0;
  }
}
function combatHud() {
  drawBar();
  if (!wheel.hidden) updateWheel();
  let b = s.players.find(o => o.id === p.focus),
    m =
      b && (b.marks[p.id] || (C.marked?.(p, b, s.time) && Object.values(b.marks).find(q => q.end > s.time)));
  $('lock').textContent = b ? '◎ ' + b.name : '◎ Focus';
  $('lock').classList.toggle('active', !!b);
  $('combo').textContent =
    p.wardEnd > s.time && p.ward > 0
      ? 'Ward ' + p.ward + ' · ' + (p.wardEnd - s.time).toFixed(1) + 's'
      : p.pursuit > s.time
        ? 'Pursuit · ' + (p.pursuit - s.time).toFixed(1) + 's'
        : p.slow > s.time
          ? 'Slowed'
          : p.guard > s.time
            ? 'Guard ' + (p.guard - s.time).toFixed(1) + 's'
            : m?.end > s.time
              ? (m.n === 2
                  ? '◆◆ ' + ['Flare', 'Cripple', p.runes ? 'Judged' : 'Tailwind'][p.c]
                  : '◆◇ Hit again') +
                ' · ' +
                (m.end - s.time).toFixed(1)
              : '';
  const ailments = [
    ['Hunting together', !p.ascended && !(p.betrayAt > s.time) && p.huntAt],
    ['Hunted, half healing', p.hunted],
    ['Free movement', p.hasteFreeUntil],
    ['Frozen', p.frozenUntil],
    ['Rooted', p.root],
    ['Chill', p.chill],
    ['Poison', p.poison?.end],
    ['Veil', p.veil],
    ['War Cry', p.haste],
    ['Sprint', p.buff > s.time ? 0 : Math.max(p.sprint || 0, p.runUntil || 0)],
  ].filter(([, v]) => v > s.time);
  if (ailments.length)
    $('combo').textContent = ailments
      .map(([key, v]) => key + ' ' + (v - s.time).toFixed(1) + 's')
      .join(' · ');
  if (C.survival[p.survival])
    $('combo').textContent +=
      ($('combo').textContent ? ' · ' : '') +
      (p.wind
        ? 'Second Wind +'
        : C.survival[p.survival][0] + (p.recCD > s.time ? ' ' + Math.ceil(p.recCD - s.time) + 's' : ' ✓'));
  if (p.kills >= 4 && !p.ascended && !mode)
    $('combo').textContent += ($('combo').textContent ? ' · ' : '') + '★ Bounty';
  $('debug').hidden = mode !== 2;
  if (mode === 2) {
    let a = p.stats,
      hit = e => (e ? e.raw + ' → ' + Math.round(e.v) + (e.combo ? ' ★' : '') : '—');
    $('debug').textContent =
      fps +
      ' FPS · ' +
      Math.floor(s.time) +
      's\nOut ' +
      Math.round(a.dealt) +
      ' · In ' +
      Math.round(a.taken) +
      '\nHeal ' +
      Math.round(a.healed) +
      ' · Block ' +
      Math.round(a.blocked) +
      '\nLast out ' +
      hit(s.event) +
      '\nLast in  ' +
      hit(s.received);
  }
}
function logRun(died) {
  const outcome = died
    ? 'Fallen'
    : mode === 1 && !s.players.some(o => o.bot && o.hp > 0)
      ? 'Victory'
      : 'Run ended';
  const entry = {
    attributes: p.ranks,
    bindings: [...bindings],
    vaults: p.stats.vaults || 0,
    passages: p.stats.passages || 0,
    breaches: p.stats.breaches || 0,
    contracts: p.stats.contracts || 0,
    equipment: C.advanced(p) ? C.mastery[p.c][0] : null,
    runGear: [C.gearItem(p, 'weapon'), C.gearItem(p, 'shield')].filter(Boolean).map(q => q.id),
    evolutions: [
      p.special == null ? null : C.paths[p.c][p.special][0],
      p.mobility == null ? null : C.paths[3][p.mobility][0],
    ].filter(Boolean),
    version: 'Living World v20',
    skills: C.classes[p.c].skills.map(s => s[0]),
    endPosition: { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: p.z },
    date: new Date().toISOString(),
    mode: LAN ? 'LAN' : ['City', 'Duel', 'Lab', 'Trial'][mode],
    hero: C.classes[p.c].name,
    outcome,
    seconds: +(s.time - p.born).toFixed(1),
    level: p.level,
    xp: p.xp,
    kills: p.kills,
    perks: [...p.perks],
    ...p.stats,
    healed: Math.round(p.stats.healed),
    taken: Math.round(p.stats.taken),
    blocked: Math.round(p.stats.blocked),
    defeatedBy: died ? p.killer : null,
  };
  if (mode && mode < 3)
    Object.assign(entry, {
      cooldowns: mode === 2 ? $('cd').value : 'Normal',
      opponent: $('foe').value,
      pace: s.pace,
      damage: s.scale,
      opponents: s.players.length - 1,
      startingLevel: mode === 2 ? num('level', 1, 100) : 1,
      enemyLevel: mode === 2 ? num('enemyLevel', 1, 100) : 1,
    });
  if (!mode) {
    entry.supplies = { pack: C.packs[p.pack].name, stock: [...p.stock], gold: p.gold };
    entry.city = { opening: s.index, start: startRanks, end: census(s), elapsed: Math.round(s.time) };
    if (died) entry.killerStyle = s.players.find(o => o.id === p.killerId)?.role;
  }
  entry.touchLayout = { directions: eight ? 8 : 4, rows: eight ? rows : 3 };
  entry.temple = startedAt || (p.side ? 'Dusk' : 'Dawn');
  entry.lastHits = (p.recent || [])
    .filter(h => s.time - h.time <= 5)
    .map(({ time, ...h }) => ({ ...h, beforeEnd: +(s.time - time).toFixed(2) }));
  report.unshift(entry);
  report.length = Math.min(100, report.length);
  try {
    localStorage.setItem('sunfall.runs', JSON.stringify(report));
    if (mode === 0) localStorage.setItem('sunfall.best.' + LAN, record);
  } catch {
    disk = false;
  }
  syncRuns();
  $('history').hidden = false;
  $('history').textContent = summary(entry);
  $('history').append(
    document.createElement('br'),
    btn('View runs', () => $('runs').click()),
  );
  if (mode === 1) $('title').textContent = outcome + ' · ' + entry.hero + ' vs ' + entry.opponent;
  if (mode === 2) $('title').textContent = 'Lab · ' + (died ? 'Fallen' : 'Complete');
  if (mode) $('enter').textContent = mode === 1 ? 'Rematch →' : mode === 3 ? 'Try again →' : 'Repeat →';
  if (died && entry.lastHits.length) {
    const recap = document.createElement('div'),
      last = entry.lastHits.at(-1);
    recap.id = 'recap';
    recap.textContent =
      'Final hit · ' +
      last.name +
      ' · ' +
      last.kind +
      ' −' +
      Math.round(last.damage) +
      ' HP  /  ' +
      Math.round(entry.lastHits.reduce((n, h) => n + h.damage, 0)) +
      ' damage in 5s';
    $('history').append(recap);
  }
  refreshBuild();
}
function summary(r) {
  return (
    r.seconds +
    's · ' +
    Math.round(r.dealt) +
    ' dealt · ' +
    r.taken +
    ' taken · ' +
    r.healed +
    ' healed · ' +
    r.combos +
    ' combos'
  );
}
$('runs').onclick = () => {
  renderRuns();
  $('journal').showModal();
  syncRuns();
};
function renderRuns() {
  const visibleRuns = combinedRuns();
  let box = $('entries');
  box.replaceChildren();
  if (!disk) box.append('Storage unavailable. Export before closing.');
  if (!visibleRuns.length) box.append('Finish your first run to see its results.');
  for (let r of visibleRuns) {
    let el = document.createElement('section'),
      title = document.createElement('strong'),
      detail = document.createElement('p');
    title.textContent =
      r.mode +
      ' · ' +
      r.hero +
      (r.opponent ? ' vs ' + r.opponent : '') +
      ' · ' +
      r.outcome +
      ' · ' +
      r.kills +
      ' kills';
    detail.textContent = summary(r) + ' · ' + r.blocked + ' blocked · ' + r.leech + ' siphoned';
    el.append(title, detail);
    if (Array.isArray(r.evolutions) && r.evolutions.length) el.append('✦ ' + r.evolutions.join(' · '));
    if (r.damageByType) {
      let more = document.createElement('details'),
        label = document.createElement('summary');
      label.textContent = 'Combat breakdown';
      more.append(
        label,
        'Lv ' +
          r.level +
          ' · ' +
          r.xp +
          ' XP · ' +
          Math.round(r.damageByType.basic) +
          ' basic · ' +
          Math.round(r.damageByType.special) +
          ' special · ' +
          Math.round(r.damageByType.splash) +
          ' splash',
        document.createElement('br'),
        r.skills.map((skill, i) => skill + ' ×' + r.casts[i]).join(' · '),
      );
      if (Array.isArray(r.lastHits)) {
        more.append(
          document.createElement('br'),
          r.temple +
            ' · First hit ' +
            (r.firstHit == null ? '—' : r.firstHit + 's') +
            ' · Regen ' +
            Math.round(r.regen || 0) +
            ' · Sanctuary ' +
            Math.round(r.sanctuary || 0) +
            ' · Level-up ' +
            Math.round(r.levelHeal || 0),
        );
        if (r.lastHits.length) more.append(document.createElement('br'), 'Last 5 seconds');
        for (const h of r.lastHits)
          more.append(
            document.createElement('br'),
            '−' +
              h.beforeEnd +
              's · ' +
              h.name +
              ' Lv ' +
              h.level +
              ' · ' +
              h.kind +
              ' · ' +
              Math.round(h.damage) +
              ' damage',
          );
      }
      if (Array.isArray(r.runeCasts))
        more.append(
          document.createElement('br'),
          C.runes.map((rune, i) => rune.name + ' ×' + (r.runeCasts[i] || 0)).join(' · '),
        );
      if (r.supplies)
        more.append(
          document.createElement('br'),
          r.supplies.pack +
            ' · ' +
            (r.bounties || 0) +
            'g kills · ' +
            (r.lootGold || 0) +
            'g picked up · ' +
            (r.lootRunes || 0) +
            ' runes found · ' +
            (r.spent || 0) +
            'g spent · ' +
            r.supplies.gold +
            'g left',
        );
      if (r.trades)
        more.append(
          document.createElement('br'),
          Object.entries(r.trades)
            .map(([name, n]) => name + ' ×' + n)
            .join(' · '),
        );
      if (r.spells)
        more.append(
          document.createElement('br'),
          Object.entries(r.spells)
            .map(([name, n]) => name + ' ×' + n)
            .join(' · '),
        );
      if (r.deposited || r.withdrawn || r.bankSpent)
        more.append(
          document.createElement('br'),
          'Bank · ' +
            (r.deposited || 0) +
            'g deposited / ' +
            (r.withdrawn || 0) +
            'g withdrawn / ' +
            (r.bankSpent || 0) +
            'g start',
        );
      if (r.equipment) more.append(document.createElement('br'), r.equipment);
      if (r.fireDamage)
        more.append(document.createElement('br'), Math.round(r.fireDamage) + ' Fireball damage');
      if (Array.isArray(r.blessings))
        more.append(
          document.createElement('br'),
          'Valor ×' + r.blessings[0] + ' · Clarity ×' + r.blessings[1],
        );
      el.append(more);
    }
    if (r.city) {
      const info = document.createElement('details'),
        head = document.createElement('summary');
      head.textContent = 'City rivals · start → finish';
      info.append(head);
      for (const a of r.city.end) {
        const from = r.city.start.find(b => b.name === a.name);
        if (!from) continue;
        const line = document.createElement('div');
        line.textContent =
          a.name +
          ' · ' +
          a.style +
          ' · ' +
          from.streak +
          ' → ' +
          a.streak +
          ' · best ' +
          a.best +
          ' · ' +
          (a.deaths - from.deaths) +
          ' deaths';
        info.append(line);
      }
      el.append(info);
    }
    el.append(new Date(r.date).toLocaleString());
    box.append(el);
  }
}
$('dismiss').onclick = () => $('journal').close();
$('export').onclick = () => {
  let link = document.createElement('a');
  link.download = 'sunfall-runs.json';
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(combinedRuns(), null, 2)], { type: 'application/json' }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
try {
  record = Number(localStorage.getItem('sunfall.best.' + LAN)) || 0;
} catch {}
// A world checkpoint contains opponents and terrain only. A life never resumes.
const cityKey = 'sunfall.city.0180';
const difficultyHints = {
  Mixed: 'Rivals of all four skill levels. Each keeps their own fighting style.',
  Apprentice: 'Slower reactions, wider misses and more time between attacks.',
  Experienced: 'Steadier aim and deliberate combos, with room to recover.',
  Veteran: 'Quick reactions, better spacing and defensive walls.',
  Elite: 'All rivals use their fastest reactions and tightest aim. Normal costs and cooldowns.',
};
function cityDifficulty(value) {
  city.botMode = Object.hasOwn(difficultyHints, value) ? value : 'Mixed';
  $('botMode').value = city.botMode;
  $('botHint').textContent = difficultyHints[city.botMode];
  cityPanel();
}
$('botMode').onchange = () => {
  cityDifficulty($('botMode').value);
  saveCity();
};
let city,
  grudge = null,
  startRanks = null,
  checkpointAt = 0,
  paintAt = 0,
  acc = 0;
function fresh(exclude = -1) {
  const ids = openings.map((_, i) => i).filter(i => i !== exclude);
  const index = ids[Math.floor(Math.random() * ids.length)];
  return C.repair({ ...JSON.parse(JSON.stringify(openings[index])), index });
}
function saveCity() {
  if (LAN || !city) return;
  const copy = JSON.parse(JSON.stringify(city));
  C.leave(copy, me);
  delete copy.event;
  delete copy.received;
  try {
    localStorage.setItem(cityKey, JSON.stringify({ world: copy, grudge, at: Date.now() }));
  } catch {
    $('storageNote').textContent = 'Storage unavailable. This city lasts until you close the page.';
  }
}
let cityAt = Date.now();
function restore() {
  try {
    const current = localStorage.getItem(cityKey) || localStorage.getItem('sunfall.city.0170');
    const saved = JSON.parse(
      current ||
        localStorage.getItem('sunfall.city.0160') ||
        localStorage.getItem('sunfall.city.0150') ||
        localStorage.getItem('sunfall.city.0140') ||
        localStorage.getItem('sunfall.city.0130') ||
        localStorage.getItem('sunfall.city.0120') ||
        localStorage.getItem('sunfall.city.0111') ||
        localStorage.getItem('sunfall.city.0110'),
    );
    if (!current && saved?.world) {
      // Import a separate copy. Discard only objects embedded in a new counter.
      const overlap = o =>
        C.markets.some(
          m => m.z === o.z && Math.abs(m.x - o.x) < 1.49 && o.y > m.y - 0.49 && o.y < m.y + 1.29,
        );
      for (const key of ['walls', 'boxes', 'loot'])
        saved.world[key] = (saved.world[key] || []).filter(o => !overlap(o));
    }
    if (
      saved?.world?.players?.length === 14 &&
      saved.world.players.every(o => o.bot && o.role) &&
      saved.world.ledger
    ) {
      city = saved.world;
      grudge = saved.grudge;
      if (saved.at > 0) cityAt = Math.min(Date.now(), saved.at);
      if (C.grantRunes) for (const o of city.players) if (!o.runes) C.grantRunes(o, C.runeDefaults[o.c]);
      return;
    }
  } catch {}
  city = fresh();
  saveCity();
}
const byStreak = (a, b) => b.kills - a.kills || b.level - a.level || b.xp - a.xp;
function census(world) {
  return world.players
    .filter(a => a.bot)
    .sort(byStreak)
    .map(a => {
      const r = world.ledger[a.id];
      return {
        name: a.name,
        style: a.role,
        hero: C.classes[a.c].name,
        alive: a.hp > 0,
        level: a.level,
        streak: a.hp > 0 ? a.kills : 0,
        best: Math.max(r.best, a.kills),
        peakLevel: Math.max(r.peak, a.level),
        deaths: r.deaths,
        retreats: r.escapes + (a.hp > 0 ? a.escapes : 0),
        recoveries: r.recovered + (a.hp > 0 ? a.recovered : 0),
      };
    });
}
function isRival(a) {
  return !mode && !LAN && grudge && a.id === grudge.id && a.born === grudge.born && a.hp > 0;
}
function cityPanel() {
  if (LAN || mode || playing) return;
  $('mode').textContent = '14 bots · ' + city.botMode + ' · v27.1';
  let active = city.players.filter(a => a.hp > 0).sort(byStreak);
  $('leaders').textContent =
    active
      .slice(0, 3)
      .map(a => a.name + ' ' + a.kills)
      .join('   ·   ') || 'Regrouping';
  const rival = active.find(isRival);
  $('rival').textContent = rival
    ? '⚔ ' + rival.name + ' defeated you · Lv ' + rival.level + ' · ' + rival.kills + ' kills'
    : grudge?.name
      ? grudge.name + '’s run has ended.'
      : '';
  if (!$('board').open) return;
  $('clock').textContent =
    Math.floor(city.time / 60) +
    'm ' +
    Math.floor(city.time % 60) +
    's elapsed · ' +
    active.length +
    ' alive · ' +
    city.ledger.reduce((n, r) => n + r.deaths, 0) +
    ' deaths';
  const rows = $('ranks');
  rows.replaceChildren();
  function row(values, tag) {
    let line = document.createElement('div');
    line.className = tag;
    for (let value of values) {
      let cell = document.createElement('span');
      cell.textContent = value;
      line.append(cell);
    }
    rows.append(line);
  }
  row(['Rival', 'Style', 'Skill', 'Lv', 'Streak', 'Best'], 'head');
  for (const a of city.players
    .slice()
    .sort((a, b) => Number(b.hp > 0) - Number(a.hp > 0) || byStreak(a, b))) {
    row(
      [
        (isRival(a) ? '⚔ ' : '') + a.name,
        a.role,
        C.botSkills[C.botRank(city, a)],
        a.level,
        a.hp > 0 ? a.kills : 'Out',
        Math.max(a.kills, city.ledger[a.id].best),
      ],
      isRival(a) ? 'revenge' : a.hp <= 0 ? 'out' : '',
    );
  }
}
function tickCity(t, dt) {
  if (LAN) return;
  if (!playing && !mode && !document.hidden) {
    acc += dt;
    while (acc >= 0.05) {
      C.step(city, 0.05, {});
      acc -= 0.05;
    }
    if (t > paintAt) {
      cityPanel();
      paintAt = t + 500;
    }
  }
  if (!mode && t > checkpointAt) {
    saveCity();
    checkpointAt = t + 6000;
  }
}
function endLife(died) {
  if (mode || LAN) return;
  if (bankReady) bankAlert = '';
  refreshBuild();
  if (died) grudge = { id: p.killerId, born: p.killerBorn, name: p.killer };
  C.leave(city, me);
  saveCity();
  cityPanel();
}
$('standings').onclick = () => {
  $('board').showModal();
  cityPanel();
};
$('backCity').onclick = () => $('board').close();
$('newCity').onclick = () => {
  $('confirmCity').hidden = false;
  $('newCity').hidden = true;
};
$('keep').onclick = () => {
  $('confirmCity').hidden = true;
  $('newCity').hidden = false;
};
$('board').onclose = () => $('keep').click();
$('replace').onclick = () => {
  const preset = city.botMode;
  city = fresh(city.index);
  grudge = null;
  cityDifficulty(preset);
  saveCity();
  $('keep').click();
  $('title').textContent = 'Zonnekade · Choose your class';
  $('history').hidden = true;
};
if (!LAN) {
  restore();
  C.repair(city);
  cityDifficulty(city.botMode);
  addEventListener('pagehide', saveCity);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveCity();
  });
}

// Keep the whole document, including the touch HUD, in the fullscreen layer.
(() => {
  const root = document.documentElement,
    menu = $('screenMenu'),
    game = $('screenGame'),
    hint = $('screenHint');
  const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let timer;
  function update() {
    const full = active(),
      label = full ? 'Exit fullscreen' : 'Fullscreen';
    game.textContent = full ? '↙' : '⛶';
    menu.textContent = game.textContent + ' ' + label;
    for (const button of [menu, game]) {
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(full));
      button.title = label;
    }
    hint.hidden = true;
    if (playing) clear();
  }
  function fail() {
    hint.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (hint.hidden = true), 9000);
  }
  async function toggle() {
    try {
      if (active()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      else return fail();
      update();
    } catch {
      fail();
    }
  }
  menu.onclick = game.onclick = toggle;
  $('hideHint').onclick = () => (hint.hidden = true);
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, update);
  for (const name of ['fullscreenerror', 'webkitfullscreenerror']) document.addEventListener(name, fail);
  addEventListener('orientationchange', () => {
    if (playing) clear();
  });
  update();
})();

// The vault belongs to the signed-in player. LAN and offline practice never touch it.
const cloudBank = !LAN && location.protocol === 'https:',
  vaultKey = 'sunfall.vault.1',
  baseKeys = [0, 1, 2, 3, 4, 5, 6, 7];
let account = { gold: 0, revision: 0, presets: {} },
  bankBusy = false,
  bankReady = !cloudBank,
  paid = null,
  activeBuild,
  draft,
  bankAlert = '';
const selected = [0, 0, 0],
  symbols = ['↑', '→', '↓', '←', '↗', '↙', '↘', '↖'];
try {
  const last = JSON.parse(localStorage.getItem('sunfall.slots'));
  for (let i = 0; i < 3; i++) if ([0, 1, 2].includes(last?.[i])) selected[i] = last[i];
} catch {}
const blank = () => ({
  name: 'Classic',
  wheel: choice === 0 ? [0, 1, 2, 3, 4, 5, 6, 8] : [choice === 2 ? 20 : 12, ...baseKeys.slice(1)],
  extra: Array(C.deals.length).fill(0),
  pack: $('pack').selectedIndex || 0,
});
const priceOf = o =>
  o.extra.reduce((sum, n, i) => sum + (C.runeAllowed(choice, i) ? (n || 0) * C.deals[i][1] : 0), 0);
const totalAt = (o, i) =>
  C.runeAllowed(choice, i) ? (C.packStock(choice, o.pack)[i] || 0) + C.deals[i][0] * (o.extra[i] || 0) : 0;
// Keep wire-format ability IDs canonical, including for older clients.
// Keep the first eight pack counts and action IDs readable by archived builds.
function copyKit({
  selfCast,
  wheel,
  extra,
  sprintSlots = 0,
  sprintPacks = 0,
  manaPacks = 0,
  venomPacks = 0,
  ...rest
}) {
  const counts = extra.slice();
  if (choice === 0) counts[4] = 0;
  counts[8] ??= sprintPacks;
  counts[9] ??= manaPacks;
  counts[10] ??= venomPacks;
  counts.forEach((_, i) => {
    if (!C.runeAllowed(choice, i)) counts[i] = 0;
  });
  return {
    ...rest,
    wheel: wheel.map((id, i) =>
      classAction(sprintSlots & (1 << i) ? 19 : id === 2 && selfCast?.[i] ? 18 : id, choice),
    ),
    extra: counts,
  };
}
function storedKit(o) {
  return {
    ...o,
    wheel: o.wheel.map(id => (id === 19 ? 6 : id === 18 ? 2 : id)),
    selfCast: o.wheel.map(id => id === 18),
    sprintSlots: o.wheel.reduce((mask, id, i) => (id === 19 ? mask | (1 << i) : mask), 0),
    extra: o.extra.slice(0, 8),
    sprintPacks: o.extra[8] || 0,
    manaPacks: o.extra[9] || 0,
    venomPacks: o.extra[10] || 0,
  };
}
function selectBuild() {
  activeBuild = copyKit(account.presets[choice + '-' + selected[choice]] || blank());
  bindings = activeBuild.wheel;
  $('pack').selectedIndex = activeBuild.pack;
  showPack();
  refreshBuild();
}
function readyKit(o) {
  const kit = copyKit(o);
  for (const id of new Set([...kit.wheel, ...(pinList() || [])])) {
    const i = runeIndex(id);
    if (i >= 0 && C.runeAllowed(choice, i) && !C.innate(choice, i) && !totalAt(kit, i)) kit.extra[i] = 1;
  }
  return kit;
}
function kitHUD() {
  const bar = $('kitBar'),
    pick = $('quickKit');
  bar.hidden = pick.hidden = !!(mode || LAN);
  if (mode || LAN || !activeBuild) return;
  const kit = readyKit(activeBuild),
    cost = priceOf(kit);
  pick.replaceChildren();
  selectOption(pick, 'Choose preset…', '');
  for (let i = 0; i < 3; i++) {
    const o = account.presets[choice + '-' + i];
    if (o) selectOption(pick, i + 1 + ' · ' + o.name, i);
  }
  pick.disabled = bankBusy || pick.children.length === 1;
  bar.replaceChildren();
  for (const [pos, id] of kit.wheel.entries()) {
    const i = runeIndex(id),
      base = C.packStock(choice, kit.pack)[i] || 0,
      extra = i < 0 ? 0 : totalAt(kit, i) - base;
    const b = btn('', () => {
      openBook();
      position = pos;
      paintSlots();
      previewAction(id);
    });
    b.disabled = bankBusy;
    b.title = actionLabel(id, choice);
    b.setAttribute('aria-label', 'Edit ' + b.title);
    b.innerHTML =
      sigil(id, choice) +
      (i < 0 || C.innate(choice, i)
        ? ''
        : '<span>' + base + (extra ? '<b>+' + extra + '</b>' : '') + '</span>');
    bar.append(b);
  }
  const extra = kit.extra
    .map((n, i) => (n ? '+' + n * C.deals[i][0] + ' ' + C.runes[i].name : ''))
    .filter(Boolean);
  $('fundRun').textContent = 'Enter geared · ' + cost + 'g';
  $('fundRun').hidden = !cost;
  $('fundRun').disabled = bankBusy || !bankReady || account.gold < cost;
  if (bankReady)
    $('buildNote').textContent =
      'Bank ' +
      account.gold +
      'g · ' +
      (cost
        ? 'Geared adds ' +
          extra.join(', ') +
          (cost > account.gold ? ' · Short ' + (cost - account.gold) + 'g' : '')
        : 'Ready · All equipped runes included');
}
$('quickKit').onchange = () => {
  const val = $('quickKit').value;
  if (bankBusy || val === '' || !account.presets[choice + '-' + val]) return;
  selected[choice] = +val;
  selectBuild();
  activeBuild.dirty = true;
  try {
    localStorage.setItem('sunfall.slots', JSON.stringify(selected));
  } catch {}
};
function forgeHUD() {
  const el = $('forgePane');
  if (el.hidden) return;
  const key = [p.level, p.gold, p.infusion, bankBusy].join('/');
  if (el.lastForge === key) return;
  el.lastForge = key;
  el.replaceChildren();
  const tip = document.createElement('p');
  tip.textContent =
    p.level < 4
      ? 'Unlock at level 4.'
      : 'One effect per weapon. Replacing it costs ' + C.forgeCost + 'g on hand. Lost on death.';
  el.append(tip);
  C.infusions.forEach(([name, desc], i) => {
    const b = btn('', () => {
      if (!bankBusy) {
        confirmedUntil = 0;
        cmd('forge', i);
      }
    });
    b.disabled = bankBusy || p.level < 4 || p.gold < C.forgeCost || p.infusion === i;
    b.innerHTML =
      sigil([2, 11, 10][i], p.c) +
      '<strong>' +
      name +
      ' · ' +
      (p.infusion === i ? 'Equipped' : C.forgeCost + 'g') +
      '</strong><span>' +
      desc +
      '</span>';
    el.append(b);
  });
}

function refreshBuild() {
  $('loadouts').textContent = '✧ Spellbook · ' + (activeBuild?.name || 'Classic');
  $('fundRun').hidden = true;
  $('buildNote').textContent =
    bankAlert ||
    (LAN ? 'Local presets · shared city' : mode ? 'Practice · unlimited runes' : 'Bank connecting…');
  kitHUD();
  $('enter').disabled = bankBusy;
  for (const el of [
    ...$('cards').children,
    $('pack'),
    $('loadouts'),
    $('topSave'),
    $('saveBuild'),
    $('useBuild'),
    $('bookSlot'),
    $('spar'),
    ...$('paths').children,
    $('bookClose'),
    $('factory'),
    $('suggest'),
  ])
    el.disabled = bankBusy;
  bankHUD();
}
function bankHUD() {
  $('bankTools').hidden = LAN || hallView !== 1;
  $('hallExit').disabled = bankBusy;
  if (LAN) return;
  $('bankLine').textContent = bankReady ? 'Transfer gold' : 'Bank offline';
  $('cashNow').textContent = (p?.gold || 0) + 'g';
  $('goldSafe').textContent = bankReady ? account.gold + 'g' : '—';
  $('bankMsg').textContent = bankBusy ? 'Saving…' : bankAlert || 'Only deposited gold survives death.';
  for (const id of ['deposit', 'allGold', 'withdraw'])
    $(id).disabled = bankBusy || !bankReady || (id === 'withdraw' ? account.gold < 1 : !p?.gold);
}
function localVault() {
  const v = JSON.parse(localStorage.getItem(vaultKey) || 'null');
  return v || { revision: 0, gold: 0, presets: {} };
}
let pendingTransfer;
async function loadVault() {
  if (bankBusy) return;
  try {
    if (cloudBank && pendingTransfer) {
      const { actor, body } = pendingTransfer;
      const { type, amount, revision } = JSON.parse(body);
      bankBusy = true;
      refreshBuild();
      try {
        const r = await NET.fetch('/api/vault', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok && r.status !== 409) throw Error();
        account = await r.json();
        if (r.ok) {
          if (type === 'withdraw') actor.gold += amount;
          const key = type === 'withdraw' ? 'withdrawn' : 'deposited';
          actor.stats[key] = (actor.stats[key] || 0) + amount;
        } else if (type === 'deposit' && account.revision <= revision + 1) actor.gold += amount;
        pendingTransfer = null;
      } finally {
        bankBusy = false;
      }
    } else if (cloudBank) {
      const r = await NET.fetch('/api/vault', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw Error();
      account = await r.json();
    } else account = localVault();
    bankReady = true;
    bankAlert = '';
    if (!playing && !$('armory').open && !activeBuild?.dirty) selectBuild();
    if ($('armory').open) $('vaultState').textContent = 'PRIVATE BANK · ' + account.gold + 'g';
  } catch {
    bankReady = false;
    bankAlert = 'Bank unavailable · Retry in Spellbook';
  }
  refreshBuild();
}
async function transact(request) {
  if (request.preset) request = { ...request, preset: storedKit(request.preset) };
  if (!bankReady || bankBusy) return false;
  bankBusy = true;
  refreshBuild();
  try {
    if (cloudBank) {
      const body = JSON.stringify({ ...request, revision: account.revision, op: crypto.randomUUID() });
      if (request.type === 'deposit' || request.type === 'withdraw') pendingTransfer = { actor: p, body };
      let r;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          r = await NET.fetch('/api/vault', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            signal: AbortSignal.timeout(8000),
          });
          if (r.status < 500) break;
        } catch {}
      }
      if (r?.status === 409) {
        account = await r.json();
        pendingTransfer = null;
        bankAlert = 'Balance changed · Review and retry';
        return false;
      }
      if (!r?.ok) throw Error();
      account = await r.json();
      pendingTransfer = null;
    } else {
      const v = localVault();
      if (v.revision !== account.revision) {
        account = v;
        bankAlert = 'Changed in another tab · Review and retry';
        return false;
      }
      if (request.type === 'save') v.presets[request.key] = request.preset;
      else
        v.gold +=
          request.type === 'deposit'
            ? request.amount
            : request.type === 'withdraw'
              ? -request.amount
              : -priceOf(copyKit(request.preset));
      if (v.gold < 0) return false;
      v.revision++;
      localStorage.setItem(vaultKey, JSON.stringify(v));
      account = v;
    }
    bankAlert = '';
    return true;
  } catch {
    bankReady = false;
    bankAlert = 'Bank connection lost · Check balance before retrying';
    return false;
  } finally {
    bankBusy = false;
    refreshBuild();
  }
}
async function transfer(type, n) {
  if (LAN || s.trial || !playing || s.duel || !C.visitor(p) || !bankReady || bankBusy) return;
  if (!Number.isSafeInteger(n) || n < 1 || n > (type === 'deposit' ? p.gold : account.gold)) {
    bankAlert = 'Choose a valid amount';
    bankHUD();
    return;
  }
  const a = p,
    deposit = type === 'deposit';
  if (deposit) a.gold -= n;
  const ok = await transact({ type, amount: n });
  if (ok) {
    if (!deposit) a.gold += n;
    const k = deposit ? 'deposited' : 'withdrawn';
    a.stats[k] = (a.stats[k] || 0) + n;
    bankAlert = n + 'g ' + k;
  } else if (deposit && bankReady) a.gold += n;
  else if (deposit && !bankReady)
    bankAlert = 'Transfer unconfirmed · ' + n + 'g held until bank verification';
  refreshBuild();
}
$('deposit').onclick = () => transfer('deposit', +$('transfer').value);
$('allGold').onclick = () => transfer('deposit', p.gold);
$('withdraw').onclick = () => transfer('withdraw', +$('transfer').value);
$('fundRun').onclick = async () => {
  if (playing || mode || LAN || bankBusy || !bankReady) return;
  const preset = readyKit(activeBuild);
  if (!priceOf(preset) || priceOf(preset) > account.gold) return;
  if (await transact({ type: 'fund', preset })) {
    paid = preset;
    await $('enter').onclick();
  }
};
$('pack').onchange = () => {
  showPack();
  activeBuild.pack = $('pack').selectedIndex;
  activeBuild.dirty = true;
  refreshBuild();
};
function selectOption(el, text, id) {
  const o = document.createElement('option');
  o.textContent = text;
  o.value = String(id);
  el.append(o);
}
function extras() {
  $('extraTitle').textContent =
    C.packs[draft.pack].name + ' · Geared start ' + priceOf(readyKit(draft)) + 'g · Edit packs';
  const list = $('extraList');
  list.replaceChildren();
  C.deals.forEach(([count, cost], i) => {
    if (!C.runeAllowed(choice, i) || C.innate(choice, i)) return;
    const div = document.createElement('div'),
      label = document.createElement('span');
    label.innerHTML =
      sigil(runeId(i), choice) +
      C.runes[i].name +
      ' ×' +
      totalAt(draft, i) +
      '  ·  +' +
      count +
      ' for ' +
      cost +
      'g';
    div.append(label);
    for (const d of [-1, 1]) {
      const b = btn(d < 0 ? '−' : '+', () => {
        draft.extra[i] += d;
        extras();
        paintCatalog();
      });
      b.setAttribute('aria-label', (d < 0 ? 'Remove ' : 'Add ') + C.runes[i].name + ' pack');
      b.disabled = d < 0 ? !draft.extra[i] : !Number.isSafeInteger(totalAt(draft, i) + count);
      div.append(b);
      if (d < 0) div.append(String(draft.extra[i]));
    }
    list.append(div);
  });
  const empty = [...new Set([...draft.wheel, ...(pinList() || [])].map(id => (id === 18 ? 2 : id)))].filter(
    id =>
      runeIndex(id) >= 0 &&
      C.runeAllowed(choice, runeIndex(id)) &&
      !C.innate(choice, runeIndex(id)) &&
      !(playing ? p.stock[runeIndex(id)] : totalAt(draft, runeIndex(id))),
  );
  $('bookStatus').textContent = !bankReady
    ? 'Bank unavailable · Equip still works'
    : !(playing ? s.duel : mode) && empty.length
      ? (playing ? 'Buy at City Hall · ' : 'Geared start fills · ') +
        empty.map(id => actionLabel(id, choice)).join(', ')
      : 'Saving never spends gold.';
}
let position = 0,
  candidate = 0,
  category = 0,
  previousWheel = null,
  repeating = false;
function previewAction(id) {
  if (repeating) {
    repeating = false;
    paintSlots();
  }
  candidate = classAction(id, choice);
  category = runeIndex(candidate) < 0 ? 1 : 0;
  paintCatalog();
}
function visibleStock(id) {
  const ri = runeIndex(id);
  return C.innate(choice, ri)
    ? 'Free'
    : ri < 0
      ? ''
      : playing
        ? s.duel
          ? '∞'
          : '×' + (p.stock[ri] || 0)
        : '×' + totalAt(draft, ri);
}
function paintSlots() {
  const grid = $('bindGrid');
  grid.replaceChildren();
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches;
  draft.wheel.forEach((id, i) => {
    const b = iconButton(
      id,
      choice,
      symbols[i] + (fine && pcActions[i] == null ? ' ' + keyName(hotkeys[i]) : ''),
      () => {
        if (repeating) {
          if (id === candidate) return;
          position = i;
          placeAction();
          return;
        }
        const inspect = candidate === draft.wheel[position];
        position = i;
        paintSlots();
        if (inspect) previewAction(id);
        else paintCatalog();
      },
    );
    b.style.gridArea = ['1/2', '2/3', '3/2', '2/1', '1/3', '3/1', '3/3', '1/1'][i];
    if (repeating && id === candidate) b.classList.add('repeated');
    mark(b, i === position);
    grid.append(b);
  });
  const compass = document.createElement('div');
  compass.textContent = symbols[position];
  compass.className = 'compass';
  grid.append(compass);
}
function paintCatalog() {
  const list = $('catalog');
  list.replaceChildren();
  mark($('skillTab'), !!category);
  mark($('runeTab'), !category);
  for (const id of category
    ? [4, 5, 6, 7, 12, 13, 14, 15, 16, ...(choice !== 0 ? [20] : [])]
    : [0, 1, 2, 3, 8, 9, 10, 11, 19, 21, 22].filter(id => actionAllowed(id, choice))) {
    const b = iconButton(
      id,
      choice,
      draft.wheel.map((v, i) => (v === id || (id === 2 && v === 18) ? symbols[i] : '')).join('') +
        ' ' +
        visibleStock(id),
      () => previewAction(id),
    );
    mark(b, candidate === id || (id === 2 && candidate === 18));
    list.append(b);
  }
  const other = draft.wheel[position] === candidate ? position : draft.wheel.indexOf(candidate);
  $('spellInfo').innerHTML = detailsFor(candidate, choice);
  $('castMode').hidden = runeIndex(candidate) !== 2;
  mark($('castSelf'), candidate === 18);
  mark($('castNormal'), candidate === 2);
  const repeat = $('repeatSlot');
  mark(repeat, repeating);
  repeat.textContent = repeating
    ? 'Done · ' +
      actionLabel(candidate, choice) +
      ' ' +
      draft.wheel.map((v, i) => (v === candidate ? symbols[i] : '')).join(' ')
    : 'Repeat ' + actionLabel(draft.wheel[position], choice);
  $('swapAction').hidden = repeating || other < 0 || other === position;
  $('swapAction').textContent = other >= 0 ? 'Swap ' + symbols[other] + ' and ' + symbols[position] : 'Swap';
  const ri = runeIndex(candidate);
  $('restock').hidden = !playing || !$('commons').open || ri < 0 || C.innate(choice, ri);
  if (ri >= 0) $('restock').textContent = 'View in shop';
  $('assignAction').disabled = position === other;
  $('assignAction').textContent =
    position === other
      ? 'Equipped ' + symbols[position]
      : (other < 0 ? 'Assign ' : 'Also assign ') + actionLabel(candidate, choice) + ' ' + symbols[position];
  $('bookHint').textContent = repeating
    ? 'Tap extra directions. Each tap changes only that slot. Cooldowns and charges are shared.'
    : (playing ? 'Current pouch' : 'Planned start') +
      ' · ' +
      actionLabel(draft.wheel[position], choice) +
      ' ' +
      visibleStock(draft.wheel[position]) +
      (!eight ? ' · Touch uses cardinal directions.' : '');
}
let suspended = false;
$('restock').onclick = () => {
  if (bankBusy || !playing || runeIndex(candidate) < 0) return;
  offerId = runeIndex(candidate);
  suspended = true;
  $('armory').close();
  hallViewTo(0);
};
$('runeTab').onclick = () => previewAction(runeIndex(draft.wheel[position]) >= 0 ? draft.wheel[position] : 0);
$('skillTab').onclick = () =>
  previewAction(runeIndex(draft.wheel[position]) < 0 ? draft.wheel[position] : 12);
$('topSave').onclick = () => applyBuild(true);
$('undoWheel').onclick = () => {
  if (!previousWheel) return;
  draft.wheel = previousWheel;
  previousWheel = null;
  $('undoWheel').hidden = true;
  paintSlots();
  previewAction(draft.wheel[position]);
  extras();
};
$('castNormal').onclick = () => previewAction(2);
$('castSelf').onclick = () => previewAction(18);
$('repeatSlot').onclick = () => {
  if (repeating) {
    repeating = false;
    paintSlots();
    paintCatalog();
    return;
  }
  candidate = draft.wheel[position];
  category = runeIndex(candidate) < 0 ? 1 : 0;
  repeating = true;
  paintSlots();
  paintCatalog();
};
$('swapAction').onclick = () => placeAction(true);
$('assignAction').onclick = () => placeAction();
function placeAction(swap = false) {
  if (draft.wheel[position] === candidate) return;
  previousWheel = draft.wheel.slice();
  $('undoWheel').hidden = false;
  const other = draft.wheel[position] === candidate ? position : draft.wheel.indexOf(candidate);
  if (swap && other >= 0) draft.wheel[other] = draft.wheel[position];
  draft.wheel[position] = candidate;
  paintSlots();
  paintCatalog();
  extras();
}
function showDraft() {
  repeating = false;
  $('bookName').value = draft.name;
  position = 0;
  previousWheel = null;
  $('undoWheel').hidden = true;
  paintSlots();
  previewAction(draft.wheel[0]);
  extras();
}
function openBook() {
  if (bankBusy) return;
  if (playing) clear();
  if (suspended && playing && $('commons').open) {
    suspended = false;
    paintSlots();
    paintCatalog();
    extras();
    $('armory').showModal();
    return;
  }
  suspended = false;
  if (!bankReady) loadVault();
  $('extras').open = false;
  $('bookTitle').textContent = C.classes[choice].name + ' · Spellbook';
  $('vaultState').textContent = LAN
    ? 'LOCAL PRESETS'
    : (cloudBank ? 'PRIVATE BANK' : 'DEVICE BANK') + '  ·  ' + account.gold + 'g';
  const pick = $('bookSlot');
  pick.replaceChildren();
  for (let i = 0; i < 3; i++)
    selectOption(pick, i + 1 + ' · ' + (account.presets[choice + '-' + i]?.name || 'Empty'), i);
  pick.value = String(selected[choice]);
  draft = copyKit(activeBuild);
  $('extras').hidden = LAN;
  showDraft();
  $('armory').showModal();
  $('armory').scrollTop = 0;
}
$('loadouts').onclick = $('hallBook').onclick = openBook;
$('bookSlot').onchange = () => {
  draft = copyKit(account.presets[choice + '-' + $('bookSlot').value] || blank());
  showDraft();
};
$('bookName').oninput = () => (draft.name = $('bookName').value);
$('factory').onclick = () => {
  draft = blank();
  showDraft();
};
$('suggest').onclick = () => {
  draft = blank();
  draft.name = ['Icebreaker', 'Siegebreaker', 'Venom hunter'][choice];
  draft.wheel = [
    [13, 0, 2, 3, 12, 15, 16, 7],
    [13, 11, 2, 3, 12, 5, 16, 7],
    [22, 9, 2, 3, 14, 16, 6, 20],
  ][choice];
  if (choice === 1) draft.extra[7] = 1;
  if (choice === 2) draft.extra[5] = 1;
  showDraft();
};
async function applyBuild(save) {
  if (bankBusy) return;
  const index = +$('bookSlot').value,
    preset = copyKit(draft);
  preset.name = $('bookName').value.trim().slice(0, 24) || 'Build ' + (index + 1);
  if (save && !(await transact({ type: 'save', key: choice + '-' + index, preset }))) {
    $('bookStatus').textContent = bankAlert || 'Save unavailable';
    return;
  }
  selected[choice] = index;
  if (save)
    try {
      localStorage.setItem('sunfall.slots', JSON.stringify(selected));
    } catch {}
  activeBuild = { ...preset, dirty: true };
  bindings = activeBuild.wheel;
  $('pack').selectedIndex = preset.pack;
  showPack();
  refreshBuild();
  $('armory').close();
  if (playing && $('commons').open) {
    offerKey = '';
    confirmation = 'Equipped · ' + preset.name;
    confirmedUntil = s.time + 2.5;
    hallHUD();
  }
}
$('bookClose').onclick = () => $('armory').close();
$('useBuild').onclick = () => applyBuild(false);
$('saveBuild').onclick = () => applyBuild(true);
for (const id of ['commons', 'armory'])
  $(id).addEventListener('cancel', e => {
    if (bankBusy) e.preventDefault();
  });
selectBuild();
loadVault();

let onlineRuns = [],
  syncBusy = false,
  syncAgain = false,
  retryTimer,
  retryDelay = 4000;
function combinedRuns() {
  return [...new Map([...onlineRuns, ...report].map(r => [r.date, r])).values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 100);
}
async function syncRuns() {
  if (LAN || location.protocol !== 'https:') return;
  if (syncBusy) {
    syncAgain = true;
    return;
  }
  syncBusy = true;
  clearTimeout(retryTimer);
  const status = $('syncState');
  status.textContent = 'Syncing run history…';
  async function api(batch) {
    const res = await NET.fetch('/api/runs', {
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
      ...(batch
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ runs: batch }),
          }
        : {}),
    });
    if (!res.ok) throw Error('Sync failed');
    return res.json();
  }
  try {
    let data = await api();
    const known = new Set(data.runs.map(r => r.date));
    let sent = [];
    try {
      sent = JSON.parse(localStorage.getItem('sunfall.synced') || '[]');
    } catch {}
    const pending = report.filter(r => !known.has(r.date) && !sent.includes(r.date));
    for (let i = 0; i < pending.length; i += 10) {
      const batch = pending.slice(i, i + 10);
      if (!(await api(batch)).ok) throw Error('Save failed');
      batch.forEach(r => known.add(r.date));
    }
    if (pending.length) data = await api();
    onlineRuns = data.runs;
    try {
      localStorage.setItem(
        'sunfall.synced',
        JSON.stringify(report.map(r => r.date).filter(d => known.has(d) || sent.includes(d))),
      );
    } catch {}
    status.textContent = 'Private · ' + data.count + ' saved online';
    if ($('journal').open) renderRuns();
    retryDelay = 4000;
  } catch {
    status.textContent = (disk ? 'Saved on device' : 'In memory only') + ' · Sync pending';
    retryTimer = setTimeout(syncRuns, retryDelay);
    retryDelay = Math.min(120000, retryDelay * 2);
  } finally {
    syncBusy = false;
    if (syncAgain) {
      syncAgain = false;
      syncRuns();
    }
  }
}
addEventListener('online', syncRuns);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncRuns();
});
syncRuns();

// Local diagnostic overlay, independent of gameplay HUD.
if (false) {
  const perfBox = document.createElement('div');
  perfBox.style.cssText =
    'position:fixed;top:4px;left:4px;z-index:99999;background:#000b;color:#fff;font:12px monospace;padding:5px;pointer-events:none;white-space:pre';
  document.body.append(perfBox);
  let serverPerf = {},
    rtt = 0;
  setInterval(async () => {
    try {
      const start = performance.now();
      serverPerf = await (await NET.fetch('/perf', { cache: 'no-store' })).json();
      rtt = Math.round(performance.now() - start);
    } catch {}
  }, 2000);
  setInterval(() => {
    perfBox.textContent = playing
      ? `${fps} FPS | ${serverPerf.hz ?? '…'} Hz | ${serverPerf.ratio ?? '…'}x sim\n${serverPerf.work ?? '…'} ms/tick | HTTP ${rtt} ms`
      : 'Performance test';
  }, 500);
}
