// SUNFALL PARTY: phone to phone. One browser runs the city; a public meeting point (PeerJS) only introduces the
// phones to each other. Everybody else keeps a backup, so the city goes on when the host disappears.
// Words: `city` = {term, host, name}: who runs it now, by whose count. A higher term is a later host. `door` = the peer id made
// of the city code, where newcomers knock. `wire` = one line between two pages, the same kind whoever is host.
'use strict';
const NET = (() => {
  const PREFIX = 'sunfall-party-',
    CHUNK = 16000,
    OPTIONS = window.FAMILY_PEER || {},
    now = () => performance.now();
  const SILENT = 3200,
    CLOSED = 350,
    ALONE = 7500,
    FRESH = 1500,
    LIVE = 2500,
    WAIT = 12000,
    DOORS = 3;
  const stats = {
    ping: null,
    jitter: 0,
    packets: 0,
    bytes: 0,
    whole: 0,
    skipped: 0,
    faults: 0,
    loss: 0,
    fast: false,
    path: '',
    delay: 0.1,
    backup: 0,
    backupAge: null,
    moves: 0,
    term: 0,
  };
  const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => (v % 36).toString(36)).join('');
  let code = '',
    me = '',
    secret = rnd(12),
    peer = null,
    sock = null,
    status = '',
    watch = () => {},
    moved = () => {},
    reported = () => {},
    gather = () => ({}),
    nick = '',
    diary = [],
    look = null;
  // What happened to the lines, for the test report.
  const trace = (...l) => {
    if (!/^(dial|spare|door error|meeting open)/.test(l[0])) {
      diary.push([Date.now(), l.map(String).join(' ').slice(0, 60)]);
      if (diary.length > 60) diary.shift();
    }
    look?.(...l);
  };
  let city = { term: 0, host: null, name: '' },
    heard = 0,
    closedAt = 0,
    byeTo = null,
    hosting = false,
    engine = null,
    worker = null,
    warm = null,
    own = false,
    settings = { bots: 14, mode: 'Mixed' };
  let roster = [],
    players = [],
    backup = null,
    news = { people: [], work: 0, faults: 0 },
    phase = 'ok',
    checking = 0,
    sleepy = 0,
    grace = 0,
    wanted = false,
    started = false;
  const wires = new Set(),
    byKey = new Map(),
    dialing = new Map(),
    absent = new Map(),
    gone = new Map(),
    lostOnes = new Map(),
    waiters = new Set();
  const say = (t, ok = false) => {
    if (t === status) return;
    status = t;
    try {
      watch(t, ok);
    } catch (e) {
      console.error(e);
    }
  };
  const tellMove = (ph, host = city.name) => {
    if (phase === ph && ph !== 'moving') return;
    if (ph === 'back' && phase === 'ok') return;
    phase = ph === 'back' ? 'ok' : ph;
    trace('phase', ph);
    if (ph === 'moving') stats.moves++;
    try {
      moved({ phase: ph, host: host || '', me: hosting });
    } catch (e) {
      console.error(e);
    }
  };
  const doorId = i => PREFIX + code.toLowerCase() + (i ? '-' + (i + 1) : '');

  // ---------------------------------------------------------------- how good a host would this page be?
  const nav = navigator,
    touch = (() => {
      try {
        return matchMedia('(pointer:coarse)').matches && nav.maxTouchPoints > 0;
      } catch {
        return nav.maxTouchPoints > 0;
      }
    })();
  // A server of our own that runs cities (server/host): always the best one there is.
  const SERVER = 1000;
  function power() {
    if (window.SUNFALL_HOST) return SERVER;
    const m = window.PARTY_POWER,
      est =
        (nav.hardwareConcurrency || 4) * 5 +
        (nav.deviceMemory || 4) * 4 +
        (/iPhone|iPad|Macintosh/.test(nav.userAgent) ? 20 : 0);
    return Math.round((touch ? 0 : 200) + Math.max(0, Math.min(100, m >= 0 ? m : est)));
  }
  const visible = () => !document.hidden,
    able = q => q.vis || q.power >= 200;

  // ---------------------------------------------------------------- one line between two pages
  const parts = text => {
    const out = [];
    for (let i = 0; i < text.length; i += CHUNK)
      out.push((i + CHUNK < text.length ? '+' : '.') + text.slice(i, i + CHUNK));
    return out.length ? out : ['.'];
  };
  function wire(conn, id, door) {
    let buffer = '',
      over = false;
    const w = {
      conn,
      id,
      door,
      info: null,
      view: null,
      key: null,
      ready: false,
      born: now(),
      heard: now(),
      rtt: null,
      room: () => (conn.dataChannel?.bufferedAmount || 0) < 60000,
      open: () => !over && conn.open && conn.dataChannel?.readyState !== 'closed',
      over: () => over,
      say(text) {
        if (!w.open()) return false;
        try {
          for (const q of parts(text)) conn.send(q);
          return true;
        } catch {
          return false;
        }
      },
      end() {
        if (over) return;
        over = true;
        wires.delete(w);
        for (const [k, q] of dialing) if (q === w) dialing.delete(k);
        try {
          conn.close();
        } catch {}
        ended(w);
      },
    };
    // The second line: no order, no repeats. What gets lost is already old news.
    const quick = () => {
      if (w.fast || over) return;
      try {
        const f = conn.peerConnection.createDataChannel('fast', {
          negotiated: true,
          id: 200,
          ordered: false,
          maxRetransmits: 0,
        });
        f.binaryType = 'arraybuffer';
        f.onmessage = e => {
          if (!over) take(e.data);
        };
        w.fast = f;
      } catch {}
    };
    const take = d => {
      w.heard = now();
      if (w.id && w.id === city.host && !hosting) {
        heard = w.heard;
        closedAt = 0;
        sleepy = 0;
      }
      try {
        hear(d, w);
      } catch (e) {
        stats.faults++;
        console.error('Line', e);
      }
    };
    const swift = () => w.fast?.readyState === 'open';
    w.dash = text => {
      if (!w.open()) return false;
      try {
        if (swift()) {
          if (w.fast.bufferedAmount > 30000) return false;
          w.fast.send(text);
        } else return w.say(text);
        return true;
      } catch {
        return false;
      }
    };
    w.picture = (u, whole) => {
      if (!w.open()) return false;
      try {
        if (!whole && swift()) {
          if (w.fast.bufferedAmount > 30000) return false;
          w.fast.send(u);
        } else {
          if (conn.photo) return conn.photo(u, whole);
          if ((conn.dataChannel?.bufferedAmount || 0) > 40000) return false;
          conn.send(u);
        }
        return true;
      } catch {
        return false;
      }
    };
    const ready = () => {
      if (over || w.greeted) return;
      w.greeted = true;
      if (!hosting && !w.door) trace('line open', conn.relay ? 'server' : 'real');
      w.heard = now();
      quick();
      for (const [k, q] of dialing) if (q === w) dialing.delete(k);
      greet(w);
    };
    conn.on('data', d => {
      if (over) return;
      if (typeof d !== 'string') {
        if (d?.byteLength) take(d);
        return;
      }
      w.heard = now();
      buffer += d.slice(1);
      if (buffer.length > 4e6) return w.end();
      if (d[0] === '.') {
        const text = buffer;
        buffer = '';
        take(text);
      }
    });
    conn.on('close', () => w.end());
    conn.on('error', () => w.end());
    wires.add(w);
    if (conn.open) ready();
    else conn.on('open', ready);
    return w;
  }
  // The best line to a page, if it is alive. Our own relay is only for when there is nothing else, also when it is the newer one.
  // A real line that proved to be bad comes after the relay for a while.
  const poor = new Map(); // id -> until when
  const relaying = w => (w.conn.relay ? 1 : w.dead || poor.get(w.id) > now() ? 2 : 0);
  const live = id => {
    let best = null;
    if (id)
      for (const w of wires)
        if (
          w.id === id &&
          w.open() &&
          now() - w.heard < LIVE &&
          (!best ||
            relaying(w) < relaying(best) ||
            (relaying(w) === relaying(best) &&
              (w.heard > best.heard + 1000 || (w.born > best.born && w.heard > best.heard - 1000))))
        )
          best = w;
    return best;
  };
  const lineTo = id => {
    let best = null;
    for (const w of wires)
      if (
        w.id === id &&
        w.open() &&
        (!best || relaying(w) < relaying(best) || (relaying(w) === relaying(best) && w.heard > best.heard))
      )
        best = w;
    return best;
  };
  const others = () => {
    const o = new Map();
    for (const w of wires)
      if (
        w.id &&
        w.id !== me &&
        w.info &&
        w.open() &&
        now() - w.heard < LIVE &&
        !(o.has(w.id) && (relaying(o.get(w.id)) < relaying(w) || o.get(w.id).heard > w.heard))
      )
        o.set(w.id, w);
    return [...o.values()];
  };
  function ended(w) {
    if (w.key && byKey.get(w.key) === w) {
      byKey.delete(w.key);
      if (hosting) engine?.({ k: 'shut', key: w.key });
    }
    if (!w.id || w.id === me || lineTo(w.id)) return;
    gone.set(w.id, now());
    if (w.id === city.host && !hosting) {
      closedAt = now();
      trace('host line closed');
      pulse(true);
      setTimeout(beat, CLOSED + 10);
      if (sock?.readyState === 1) sock.readyState = 0;
    }
    if (hosting) setTimeout(publish, 0);
  }

  // ---------------------------------------------------------------- the meeting point
  // With our own server every city has its own meeting point there, and that one knows at once when somebody is not in.
  const STUN = [{ urls: 'stun:stun.l.google.com:19302' }],
    PEERJS = [
      {
        urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'],
        username: 'peerjs',
        credential: 'peerjsp',
      },
    ];
  const ours = () => !!window.SUNFALL_SERVER && !window.SUNFALL_DOWN;
  const place = c => {
    if (!ours()) return OPTIONS;
    const u = new URL(window.SUNFALL_SERVER);
    return {
      host: u.hostname,
      port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
      secure: u.protocol === 'https:',
      path: '/meet/' + c,
      // The last one is the relay that comes with PeerJS. Forgotten in 0.19, and then not even the owner's own wifi worked.
      config: { iceServers: [...(window.SUNFALL_ICE || STUN), ...PEERJS] },
    };
  };
  const options = () => ({ debug: 0, ...place(code) }),
    opts = { reliable: true, serialization: 'raw' };
  // A page that reconnects under its own number gets no greeting from the meeting point, so look at the line itself.
  const socketOpen = p => p?.open || p?.socket?._socket?.readyState === 1,
    meeting = () => !!peer && !peer.destroyed && !peer.disconnected && socketOpen(peer);
  // One attempt at a time, never cut off while it is still busy: tonight the meeting point may be slow.
  const slow = { ms: 0 },
    patience = n => Math.min(8000, 1000 * 2 ** Math.min(n, 4)),
    TRY = 25000;
  let meetTimer = 0,
    meetTries = 0,
    meetAt = 0;
  const later = ms => {
    clearTimeout(meetTimer);
    meetTimer = setTimeout(() => {
      if (!peer || peer.destroyed) {
        peer = null;
        meet();
      } else if (peer.disconnected) again();
    }, ms);
  };
  function meet() {
    if (peer && !peer.destroyed) return;
    started = true;
    meetAt = now();
    let first = true;
    const p = (peer = new Peer(me, { ...options(), token: secret }));
    ear(p, true);
    p.on('open', () => {
      if (peer !== p) return;
      if (first) slow.ms = now() - meetAt;
      first = false;
      meetTries = 0;
      trace('meeting open', Math.round(slow.ms));
      tellStage();
      dialNow();
    });
    p.on('connection', c => {
      if (wires.size > 40) return c.close();
      wire(c, c.peer);
    });
    p.on('disconnected', () => {
      if (peer !== p || p.destroyed) return;
      trace('meeting lost');
      stale();
      tellStage();
      later(patience(meetTries++));
    });
    p.on('close', () => {
      if (peer === p) {
        stale();
        tellStage();
        later(patience(meetTries++));
      }
    });
    p.on('error', e => {
      if (e.type === 'peer-unavailable') {
        const id = /peer (\S+)\s*$/.exec(e.message)?.[1],
          w = dialing.get(id);
        if (id && (ours() || !(w && now() - w.born < 3500))) {
          absent.set(id, now());
          if (w && !answered(w)) w.end();
          tellStage();
        }
      } else if (e.type === 'unavailable-id') {
        me = newId();
        secret = rnd(12);
      } else trace('meeting error', e.type);
    });
  }
  const again = () => {
    try {
      if (peer?.disconnected && !peer.destroyed) {
        meetAt = now();
        peer.reconnect();
      }
    } catch {}
  };
  // Calls that were on their way when the meeting point fell away may be lost. Those with an answer go on by themselves.
  const answered = w => !!w.conn.peerConnection?.remoteDescription,
    stale = () => {
      for (const w of [...wires]) if (!w.greeted && w.to && !w.byHost && !answered(w)) w.end();
    };
  const refresh = () => {
    if (!peer || peer.destroyed) return meet();
    if (!meeting() && !peer.disconnected && now() - meetAt < TRY) return;
    try {
      if (!peer.disconnected) peer.disconnect();
    } catch {}
    clearTimeout(meetTimer);
    again();
  };
  const newId = () => PREFIX + code.toLowerCase() + '-p' + rnd(9);
  // How long a call may take depends on how slow the meeting point is, and on how often it failed before.
  const failed = new Map(),
    life = id =>
      Math.min(60000, Math.max(10000, 5000 + 5 * slow.ms) * 1.6 ** Math.min(4, failed.get(id) || 0));
  function dial(id, door) {
    if (!id || id === me || !meeting()) return null;
    const q = dialing.get(id);
    if (q) {
      if (now() - q.born < life(id)) return q;
      failed.set(id, (failed.get(id) || 0) + 1);
      q.end();
    }
    let conn;
    try {
      conn = peer.connect(id, opts);
    } catch {}
    if (!conn) return null;
    const w = wire(conn, door ? null : id, door);
    w.to = id;
    dialing.set(id, w);
    trace('dial', id.slice(PREFIX.length), Math.round(life(id)));
    return w;
  }
  // The other doors only exist when a stranger held the first one.
  const knock = () => {
    dial(doorId(0), true);
    if ((failed.get(doorId(0)) || 0) > 0 || now() - (absent.get(doorId(0)) || -1e9) < 20000)
      for (let i = 1; i < DOORS; i++) dial(doorId(i), true);
  };
  // What the screen can say while there is no line yet.
  const stage = () => ({
    meeting: !!peer?.open || meeting(),
    city:
      hosting || city.host || [...wires].some(w => w.door && !w.greeted && answered(w))
        ? 'found'
        : absent.has(doorId(0)) && now() - absent.get(doorId(0)) < 15000
          ? 'absent'
          : 'unknown',
    line: hosting || !!live(city.host),
    waited: Math.round(now() - begun),
  });
  function tellStage() {
    if (!wanted || hosting || city.host) return;
    const q = stage(),
      long = q.waited > 12000;
    say(
      !q.meeting
        ? long
          ? 'The meeting point on the internet does not answer yet. Still trying…'
          : 'Connecting to the meeting point…'
        : q.city === 'absent'
          ? 'That city is not open right now. Still looking…'
          : q.city === 'found'
            ? long
              ? 'City found, but the line is slow. Same wifi as the host?'
              : 'City found. Connecting…'
            : long
              ? 'Meeting point reached, no answer from the city yet. Still looking…'
              : 'Meeting point reached. Looking for the city…',
    );
  }
  // Guests who are in introduce themselves to each other through the host. So the spare lines need no internet at all.
  const calls = new Map();
  function handmade(id, cid, caller) {
    const on = {},
      emit = (k, v) => {
        for (const f of on[k] || []) f(v);
      },
      pc = new RTCPeerConnection(
        peer?.options?.config ||
          place(code).config || { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
      ),
      dc = pc.createDataChannel('line', { negotiated: true, id: 100 });
    dc.binaryType = 'arraybuffer';
    const tell = (k, d) => live(city.host)?.say('s' + JSON.stringify({ to: id, from: me, cid, k, d })),
      wait = [];
    let ready = false;
    const c = {
      provider: null,
      peer: id,
      peerConnection: pc,
      dataChannel: dc,
      open: false,
      on: (k, f) => {
        (on[k] ??= []).push(f);
      },
      send: d => dc.send(d),
      close() {
        c.open = false;
        calls.delete(cid);
        try {
          pc.close();
        } catch {}
      },
      async take(k, d) {
        try {
          if (k === 'ice') {
            if (ready) await pc.addIceCandidate(d);
            else wait.push(d);
            return;
          }
          await pc.setRemoteDescription(d);
          ready = true;
          for (const q of wait.splice(0)) await pc.addIceCandidate(q).catch(() => {});
          if (k === 'offer') {
            await pc.setLocalDescription(await pc.createAnswer());
            tell('answer', pc.localDescription);
          }
        } catch (e) {
          trace('spare line', e.message);
          emit('error', e);
        }
      },
    };
    dc.onopen = () => {
      c.open = true;
      emit('open');
    };
    dc.onclose = () => emit('close');
    dc.onmessage = e => emit('data', e.data);
    pc.onicecandidate = e => {
      if (e.candidate) tell('ice', e.candidate);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') emit('close');
    };
    calls.set(cid, c);
    if (caller)
      (async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer());
          tell('offer', pc.localDescription);
        } catch (e) {
          emit('error', e);
        }
      })();
    return c;
  }
  // Two phones that cannot reach each other, mostly on mobile data, talk through our own server. It looks like any other line, only a
  // little slower: what there is to say is put together and goes out twelve times a second, one message for everybody.
  const relayed = new Map(), // peer -> Map(other id -> line)
    outbox = new Map(); // peer -> Map(other id -> what has to go)
  let relayFull = 0,
    relayAt = -1e9,
    needed = false, // direct did not work before: next time at once
    better2 = 0;
  const pack = d =>
      typeof d === 'string'
        ? 's' + d
        : 'b' +
          btoa(
            String.fromCharCode(
              ...new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d),
            ),
          ),
    unpack = d =>
      d[0] === 's' ? d.slice(1) : Uint8Array.from(atob(d.slice(1)), c => c.charCodeAt(0)).buffer;
  function post(p, id, x) {
    if (!outbox.has(p)) outbox.set(p, new Map());
    const box = outbox.get(p);
    box.has(id) ? box.get(id).push(x) : box.set(id, [x]);
  }
  // Every parcel has a number and the other side says which one it got. With three on their way the line is full: then a picture is
  // left out instead of waiting in a queue. An old picture is worth nothing, and a queue only grows.
  const ROOM = 3;
  setInterval(() => {
    for (const [p, all] of relayed)
      for (const [id, c] of all)
        if (c.shot) {
          post(p, id, c.shot);
          c.shot = null;
        }
    for (const [p, box] of outbox) {
      outbox.delete(p);
      if (p.destroyed || !socketOpen(p)) continue;
      for (const [id, l] of box) {
        const c = relayed.get(p)?.get(id);
        if (c) l.push('n' + ++c.sent + '|' + c.got);
      }
      p.socket.send({ type: 'RELAY', payload: [...box] });
    }
  }, 60);
  function relayLine(p, id, caller) {
    const on = {},
      emit = (k, v) => {
        for (const f of on[k] || []) f(v);
      },
      all = relayed.get(p) || relayed.set(p, new Map()).get(p);
    all.get(id)?.close(true);
    const c = {
      provider: p,
      peer: id,
      relay: true,
      open: false,
      dataChannel: {
        readyState: 'open',
        get bufferedAmount() {
          return c.sent - c.seen > ROOM * 4 ? 1e6 : p.socket?._socket?.bufferedAmount || 0;
        },
      },
      sent: 0,
      seen: 0,
      got: 0,
      told: 0,
      shot: null,
      photo(u, whole) {
        if (!c.open) return false;
        if (whole) {
          if (c.sent - c.seen > ROOM * 2) return false;
          c.shot = null;
          c.send(u);
          return true;
        }
        if (c.sent - c.seen > ROOM) return false;
        c.shot = pack(u);
        return true;
      },
      on: (k, f) => {
        (on[k] ??= []).push(f);
      },
      send: d => post(p, id, pack(d)),
      close(quiet) {
        if (c.over) return;
        c.over = true;
        c.open = false;
        c.dataChannel.readyState = 'closed';
        if (all.get(id) === c) all.delete(id);
        if (!quiet) post(p, id, 'x');
        setTimeout(emit, 0, 'close');
      },
      take(x) {
        if (x === 'o' || x === 'O') {
          if (x === 'o') post(p, id, 'O');
          if (!c.open) {
            c.open = true;
            if (caller) needed = true;
            emit('open');
          }
        } else if (x === 'x') c.close(true);
        else if (x[0] === 'n') {
          const [n, seen] = x.slice(1).split('|').map(Number);
          c.got = Math.max(c.got, n);
          c.seen = Math.max(c.seen, seen);
          // Nothing to say myself? The other side still has to know it arrived.
          if (n - c.told >= 2) {
            c.told = n;
            post(p, id, 'k');
          }
        } else if (x === 'k') return;
        else emit('data', unpack(x));
      },
    };
    all.set(id, c);
    if (caller) post(p, id, 'o');
    return c;
  }
  // Every page listens for who comes in this way.
  function ear(p, guest) {
    p.socket?.on('message', m => {
      if (m.type === 'WHO') here.set(m.src, { at: now(), ok: m.payload?.age >= 0 && m.payload.age < 6500 });
      if (m.type === 'RELAY-FULL') {
        relayFull = Date.now();
        for (const c of [...(relayed.get(p)?.values() || [])]) c.close(true);
      }
      if (m.type !== 'RELAY' || !Array.isArray(m.payload)) return;
      for (const x of m.payload) {
        let c = relayed.get(p)?.get(m.src);
        if (x === 'o' && guest && wires.size < 40) {
          c = relayLine(p, m.src, false);
          wire(c, m.src);
        }
        try {
          c?.take(x);
        } catch (e) {
          stats.faults++;
          console.error('Relay', e);
        }
      }
    });
    p.on('disconnected', () => {
      for (const c of [...(relayed.get(p)?.values() || [])]) c.close(true);
    });
  }
  // Ask our server whether a page is still there. A bad line is no reason to start a second city: only when the host is really gone.
  const here = new Map(); // id -> { at, ok }
  let askedAt = -1e9;
  function who(id) {
    if (!ours() || !meeting() || now() - askedAt < 1200) return;
    askedAt = now();
    try {
      peer.socket.send({ type: 'WHO', payload: id });
    } catch {}
  }
  const isHere = id => !!here.get(id)?.ok && now() - here.get(id).at < 5000;
  // Two cities with the same people: whoever was lost and is still somewhere is called over the relay as well.
  let calledAt = -1e9;
  function findLost(t) {
    if (!ours() || relayFull || !meeting()) return;
    for (const [id, at] of lostOnes) {
      if (live(id) || t - at < 3000 || t - at > 600000) continue;
      who(id);
      if (!isHere(id) || t - calledAt < 9000) continue;
      calledAt = t;
      trace('relay to lost', id.slice(PREFIX.length));
      wire(relayLine(peer, id, true), id);
      return;
    }
  }
  // Eight seconds without a line while the host is there: then this way.
  // Is the line to the host good enough to play on? Twice in a row bad: go over our own server. Is that no better: back again, and leave it for a while.
  let judged = 0,
    strikes = 0,
    changed = 0,
    before = 0,
    rest = 90000,
    leave = 0;
  function judge(t) {
    if (!smooth.judge || !ours() || !playing_() || relayFull || t - judged < 3000) return;
    judged = t;
    const w = attached;
    if (!w?.open() || w !== live(city.host)) return;
    // Ping in ms, a missing percent counts as 15 ms, uneven arrival counts whole. The relay leaves out old pictures on purpose: that is not missing.
    const score = (w.rtt || 0) + (w.conn.relay ? 0 : stats.loss * 1500) + stats.jitter * 1000;
    if (w.conn.relay) {
      if (before && t - changed > 12000) {
        trace('relay', Math.round(score), 'was', Math.round(before));
        if (score > before * 0.9) {
          poor.delete(city.host);
          leave = t + 180000;
        } else {
          poor.set(city.host, t + rest);
          rest = Math.min(600000, rest * 2);
        }
        before = 0;
      }
      return;
    }
    strikes = score > 350 && t - w.born > 5000 ? strikes + 1 : 0;
    if (strikes < 2 || t < leave) return;
    strikes = 0;
    before = score;
    changed = t;
    trace('bad line', Math.round(score), stats.ends || '');
    poor.set(city.host, t + 30000);
  }
  const playing_ = () => sock?.readyState === 1;
  const onPoor = () => {
    const w = live(city.host) || lineTo(city.host);
    return !!w && !w.conn.relay && (w.dead || poor.get(city.host) > now());
  };
  function detour(t) {
    judge(t);
    if (!ours() || !wanted || hosting || relayFull || !meeting()) return;
    if (onPoor()) {
      if (t - relayAt < 4000) return;
      relayAt = t;
      trace('relay beside', city.host.slice(PREFIX.length));
      wire(relayLine(peer, city.host, true), city.host);
      return;
    }
    if (live(city.host)) return;
    if (
      t - Math.max(begun, city.host ? heard : 0) < (needed ? 900 : 8000) ||
      t - relayAt < (needed ? 2500 : 8000)
    )
      return;
    relayAt = t;
    const id = city.host || doorId(0);
    trace('relay', id.slice(PREFIX.length));
    wire(relayLine(peer, id, true), city.host || null, !city.host);
  }
  function link(id) {
    const q = dialing.get(id);
    if (q) return now() - q.born < 8000 ? q : (failed.set(id, (failed.get(id) || 0) + 1), q.end());
    if ((failed.get(id) || 0) % 3 === 2 || !live(city.host)) return dial(id);
    const w = wire(handmade(id, rnd(10), true), id);
    w.to = id;
    w.byHost = true;
    dialing.set(id, w);
    trace('spare line to', id.slice(PREFIX.length));
  }
  function introduced(q) {
    let c = calls.get(q.cid);
    if (!c && q.k === 'offer' && wires.size < 40) {
      c = handmade(q.from, q.cid, false);
      wire(c, q.from);
    }
    c?.take(q.k, q.d);
  }
  function dialNow() {
    if (hosting) {
      for (const id of lostOnes.keys()) if (!live(id)) dial(id);
    } else if (!live(city.host)) {
      dial(city.host);
      if (wanted) knock();
    }
  }
  // The door of the city. The key of the door is known to everybody inside: so a new host can take it over from a dead one at once.
  // It is claimed once and then kept: a claim that is still busy is never cut off, and a lost one comes back under the same key.
  let door = null,
    doorKey = '';
  function openDoor() {
    if (door) return;
    doorKey ||= 'k' + rnd(12);
    const d = (door = {
      i: 0,
      held: false,
      opened: 0,
      tries: 0,
      taken: 0,
      at: now(),
      shut: false,
      p: null,
      timer: 0,
      miss: 0,
    });
    d.later = ms => {
      clearTimeout(d.timer);
      d.timer = setTimeout(() => {
        if (d.shut) return;
        if (checking) return d.later(500);
        if (!d.p || d.p.destroyed) d.start();
        else if (d.p.disconnected) {
          d.at = now();
          d.opened = 0;
          try {
            d.p.reconnect();
          } catch {}
        }
      }, ms);
    };
    d.hold = () => {
      if (d.held) return;
      d.held = true;
      d.tries = 0;
      trace('door held', d.i, Math.round(now() - d.at));
      /* so that a lost socket does not end the lines that came in here */ d.p._lastServerId ??= d.p.id;
    };
    d.start = () => {
      d.at = now();
      d.opened = 0;
      const p = (d.p = new Peer(doorId(d.i), { ...options(), token: doorKey }));
      ear(p, true);
      p.on('open', d.hold);
      p.on('connection', c => {
        d.hold();
        if (wires.size > 40) return c.close();
        wire(c, c.peer);
      });
      const lost = () => {
        if (d.p !== p) return;
        d.held = false;
        d.opened = 0;
        if (!d.shut) d.later(patience(d.tries++));
      };
      p.on('disconnected', lost);
      p.on('close', lost);
      p.on('error', e => {
        trace('door error', e.type);
        if (e.type === 'unavailable-id') {
          d.refused = true;
          if (++d.taken > 1) d.i = (d.i + 1) % DOORS;
        }
      });
    };
    d.watch = t => {
      if (!d.p || d.p.destroyed || d.p.disconnected || d.held) return;
      // Taken over with the same key, the meeting point says nothing. An open line without a refusal is ours.
      if (d.p.socket?._socket?.readyState === 1) {
        d.opened ||= t;
        if (t - d.opened > 4000 + 2 * slow.ms) d.hold();
      } else if (t - d.at > TRY)
        try {
          d.p.disconnect();
        } catch {}
    };
    d.close = () => {
      d.shut = true;
      clearTimeout(d.timer);
      if (door === d) door = null;
      const p = d.p;
      if (!p) return;
      try {
        p.disconnect();
      } catch {}
      // Lines that came in through this door stay open: closing the door may not cut off who is inside.
      const tidy = () => {
        if ([...wires].some(w => w.conn.provider === p)) setTimeout(tidy, 5000);
        else
          try {
            p.destroy();
          } catch {}
      };
      setTimeout(tidy, 1500);
    };
    d.later(0);
  }
  const closeDoor = () => door?.close();
  // The holder of the door tells the server how many people are in: at every change, and otherwise every 40 seconds.
  let beatN = -1,
    beatAtServer = -1e9;
  setInterval(() => {
    if (!hosting || !door?.held || !ours()) {
      beatN = -1;
      return;
    }
    // Only people count, not a server that runs the city or waits to do so.
    const n = Math.min(
      12,
      guests().filter(w => w.info?.power !== SERVER).length + (window.SUNFALL_HOST ? 0 : 1),
    );
    if (n === beatN && now() - beatAtServer < (window.SUNFALL_HOST ? 110000 : 40000)) return;
    try {
      const l = (news.people || []).map(a => a.lv).filter(v => v > 0),
        lv = l.length ? +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : null;
      door.p.socket.send({ type: 'BEAT', payload: { n, lv, srv: window.SUNFALL_HOST ? 1 : undefined } });
      beatN = n;
      beatAtServer = now();
    } catch {}
  }, 1500);
  // The real ping to a city you are not in: say hello to its host, three times there and back, and go away again.
  function probe(c) {
    return new Promise(yes => {
      let p,
        best = null,
        left = 3;
      const end = () => {
          clearTimeout(limit);
          try {
            p?.destroy();
          } catch {}
          yes(best);
        },
        limit = setTimeout(end, 8000);
      try {
        p = new Peer(PREFIX + c.toLowerCase() + '-q' + rnd(9), { debug: 0, ...place(c), token: rnd(12) });
        p.on('error', end);
        p.on('open', () => {
          ear(p, false);
          const go = l => {
            const ask = () => l.send('.e' + now().toFixed(1));
            l.on('open', () => setTimeout(ask, 150));
            l.on('data', d => {
              if (typeof d !== 'string' || d.slice(0, 2) !== '.E') return;
              const ms = now() - Number(d.slice(2));
              if (ms >= 0) best = best == null ? ms : Math.min(best, ms);
              --left ? setTimeout(ask, 60) : end();
            });
          };
          const door = PREFIX + c.toLowerCase();
          go(p.connect(door, opts));
          // No answer: then the way through the server, which is how the game will go as well.
          setTimeout(() => {
            if (best == null && !p.destroyed) go(relayLine(p, door, true));
          }, 3500);
        });
      } catch {
        end();
      }
    });
  }

  // ---------------------------------------------------------------- who is host? Every page tells every line what it knows
  const guests = () => others().filter(w => w.view && w.view.host === me && w.view.term === city.term);
  // Is anybody else living in the city I know of? A city with people wins from an empty one, then the higher term, then the lower id.
  const crowd = () =>
    hosting
      ? Math.max(guests().length, now() < grace ? 1 : 0)
      : city.host && now() - heard < 2000 && !closedAt && !sleepy
        ? 1
        : 0;
  const better = (a, b) =>
    !b.host || a.crowd > 0 !== b.crowd > 0
      ? !b.host || a.crowd > 0
      : a.term !== b.term
        ? a.term > b.term
        : a.host < b.host;
  const hello = () =>
    JSON.stringify({
      id: me,
      name: nick,
      power: power(),
      vis: visible(),
      term: city.term,
      host: city.host,
      hostName: city.name,
      crowd: crowd(),
      bye: byeTo,
      key: doorKey,
    });
  const greet = w => w.say('k' + hello()),
    greetAll = () => {
      for (const w of wires) if (w.open()) greet(w);
    };
  const silence = () => (hosting ? 0 : byeTo || closedAt || sleepy ? 99999 : Math.round(now() - heard));
  let pulsed = 0;
  function pulse(all) {
    pulsed = now();
    for (const w of wires)
      if (w.open())
        w.dash(
          'p' +
            pulsed.toFixed(1) +
            '|' +
            city.term +
            '|' +
            silence() +
            '|' +
            (city.host || '') +
            '|' +
            crowd(),
        );
  }
  function learn(v, w) {
    if (!v.host || !v.term) return;
    if (v.host === city.host && v.term === city.term) return;
    if (v.host === me) {
      if (hosting || city.host) greet(w);
      return;
    }
    // A page that is only looking for its host proves nothing about that host.
    if (better(v, { ...city, crowd: crowd() })) {
      if (v.id === v.host || v.crowd > 0 || !city.host) moveTo(v);
    } else if (now() - (w.told || -1e9) > 700) {
      w.told = now();
      greet(w);
    }
  }
  function moveTo(v) {
    trace('move to', v.host, v.term);
    const first = !city.host,
      was = city.host;
    if (hosting) stepDown();
    city = { term: v.term, host: v.host, name: v.hostName || '' };
    if (v.key) doorKey = v.key;
    stats.term = city.term;
    heard = now();
    closedAt = 0;
    byeTo = null;
    sleepy = 0;
    if (was && was !== v.host && was !== me) lostOnes.set(was, now());
    if (!first) tellMove('moving');
    greetAll();
    attach();
  }
  // The line to the host is there: ask again what was not answered yet, and go on playing.
  let attached = null;
  function attach() {
    if (hosting || !city.host) return;
    const w = live(city.host);
    if (!w) {
      dial(city.host);
      return;
    }
    if (attached === w && (!sock || sock.readyState === 1 || now() - sock.asked < 2500)) return;
    failed.clear();
    attached = w;
    for (const q of pend.values()) send(q);
    if (sock && sock.readyState < 3) sock.move();
    else tellMove('back');
    for (const f of waiters) f(w);
    waiters.clear();
    say('Connected', true);
  }

  // ---------------------------------------------------------------- what comes in
  function hear(d, w) {
    if (typeof d !== 'string') {
      const u = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d);
      if (w.id !== city.host || hosting) return;
      if (u[0] === 1) sock?.hear(u);
      else if (u[0] === 2) keepPart(u, w);
      return;
    }
    const k = d[0],
      body = d.slice(1);
    if (k === 'e') {
      // Somebody on the first screen measures how far away this city is.
      if (body.length < 30) w.say('E' + body);
      return;
    }
    if (k === 'p') {
      const q = body.split('|');
      w.view = { term: Number(q[1]), sil: Number(q[2]), host: q[3] || null, at: now() };
      w.dash('q' + q[0]);
      if (w.info && q[3] && (q[3] !== city.host || w.view.term !== city.term))
        learn(
          {
            id: w.id,
            term: w.view.term,
            host: q[3],
            crowd: Number(q[4]) || 0,
            hostName: w.id === q[3] ? w.info.name : '',
          },
          w,
        );
    } else if (k === 'q') {
      const ms = now() - Number(body);
      if (!(ms >= 0)) return;
      w.rtt = w.rtt == null ? ms : w.rtt * 0.7 + ms * 0.3;
      if (w.id === city.host) {
        stats.ping = w.rtt;
        w.dash('t' + Math.round(ms));
      }
    } else if (k === 'k') {
      const v = JSON.parse(body);
      if (typeof v.id !== 'string') return;
      if (v.id === me) {
        if (hosting) doorSeen = now();
        setTimeout(() => w.end(), 300);
        return;
      }
      const was = w.info;
      w.id = v.id;
      w.info = v;
      w.view = { term: v.term, host: v.host, sil: v.crowd ? 0 : 99999, at: now() };
      absent.delete(v.id);
      lostOnes.delete(v.id);
      gone.delete(v.id);
      if (!was) greet(w);
      if (v.id === city.host && !hosting) {
        heard = now();
        closedAt = 0;
      }
      learn(v, w);
      if (checking && v.host === me && v.term === city.term && v.crowd) checked('guest');
      if (hosting) publish();
      else if (v.id === city.host) {
        hostSeen = v.vis;
        if ((attached !== w && !live(attached?.id)) || phase === 'lost' || !attached) attach();
      }
    } else if (k === 'r') {
      const v = JSON.parse(body);
      if (v.host !== w.id) return;
      if (v.host !== city.host || v.term !== city.term) learn({ ...v, id: v.host }, w);
      if (v.host === city.host && v.term === city.term && !hosting) {
        roster = v.list;
        players = v.players;
        settings = v.set;
        if (v.key) doorKey = v.key;
        city.name = v.hostName;
        hostSeen = v.vis;
        stats.term = v.term;
        mesh();
      }
    } else if (k === 's') {
      const q = JSON.parse(body);
      if (hosting) {
        if (q.to !== me) live(q.to)?.say('s' + JSON.stringify({ ...q, from: w.id }));
      } else if (w.id === city.host && q.to === me) introduced(q);
    } else if (k === 'b') {
      const v = JSON.parse(body);
      if (v.term !== city.term || w.id !== city.host || hosting) return;
      trace('bye, next', v.to);
      gone.set(w.id, now());
      closedAt = now();
      byeTo = v.to || '?';
      if (v.to === me) takeOver('bye');
      else {
        tellMove('lost');
        pulse();
        setTimeout(beat, CLOSED);
      }
    } else if (hosting) {
      if (k === 'i') {
        if (w.key) engine({ k: 'in', key: w.key, r: JSON.parse(body) });
        else if (!(now() - w.asked < 400)) {
          w.asked = now();
          w.say('n');
        }
      } else if (k === 't') {
        const v = Number(body);
        if (v >= 0 && v < 5000 && w.key) engine({ k: 'rtt', key: w.key, ms: v });
      } else if (k === 'o') {
        const v = JSON.parse(body);
        if (typeof v.key !== 'string' || v.key.length > 64) return;
        const old = byKey.get(v.key);
        if (old && old !== w) old.key = null;
        w.key = v.key;
        w.ready = false;
        byKey.set(v.key, w);
        engine({ k: 'open', key: v.key, tag: v.tag, hero: v.hero });
      } else if (k === 'j') {
        const q = JSON.parse(body);
        if (q.path === '/leave' && w.key && q.data?.token !== w.key) return;
        if (q.path === '/reports') {
          let json = {};
          try {
            json = gather(q.data) || {};
          } catch (e) {
            console.error(e);
          }
          w.say('a' + JSON.stringify({ id: q.id, status: 200, json }));
          return;
        }
        inquire(q.path, q.data).then(r => w.say('a' + JSON.stringify({ id: q.id, ...r })));
      } else if (k === 'z' && body.length <= 16000) {
        w.notes = (w.notes || []).filter(t => now() - t < 10000);
        if (w.notes.length < 30) {
          w.notes.push(now());
          report(w.key, news.people.find(a => a.key === w.key)?.name || w.info?.name || '', body);
        }
      }
    } else if (w.id === city.host) {
      if (k === 'a') {
        const r = JSON.parse(body);
        answer(r.id, r);
      } else if (k === 'n') {
        if (sock?.readyState === 1 && now() - sock.asked > 400) sock.ask();
      } else if (k === 'y') {
        if (sock?.tag === Number(body)) sock.begin();
      } else if (k === 'x') {
        if (sock?.tag === Number(body)) sock.lost();
      }
    }
  }
  let hostSeen = true,
    doorSeen = 0;
  const report = (key, name, text) => {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return;
    }
    try {
      reported({ key, name, data });
    } catch (e) {
      console.error(e);
    }
  };

  // ---------------------------------------------------------------- the page that runs the city
  const asked = new Map();
  let question = 0;
  const inquire = (path, data) =>
    path === '/mode'
      ? Promise.resolve({ status: 200, json: { party: null } })
      : new Promise(yes => {
          const id = ++question;
          asked.set(id, yes);
          engine({ k: 'ask', id, path, data });
        });
  function told(m) {
    if (m.k === 'snap') {
      for (const [key, u, whole] of m.out) {
        if (sock?.key === key) {
          sock.hear(u);
          continue;
        }
        const w = byKey.get(key);
        if (w?.ready && !w.picture(u, whole)) stats.skipped++;
      }
    } else if (m.k === 'answer') {
      asked.get(m.id)?.(m.r);
      asked.delete(m.id);
    } else if (m.k === 'opened' || m.k === 'gone') {
      const ok = m.k === 'opened';
      if (sock?.key === m.key) {
        if (m.tag == null || sock.tag === m.tag) ok ? sock.begin() : sock.lost();
      } else {
        const w = byKey.get(m.key);
        if (w) {
          w.ready = ok;
          if (m.tag != null) w.say((ok ? 'y' : 'x') + m.tag);
        }
      }
    } else if (m.k === 'news') {
      news = m;
      players = m.people.map(a => ({ id: a.id, name: a.name, key: a.key, rtt: Math.round(a.rtt) }));
    } else if (m.k === 'save') spread(m);
    else if (m.k === 'fault') {
      stats.faults++;
      console.error('City', m.text);
    }
  }
  // A second worker, ready with the rules loaded, waits in the phones that are next in line.
  function makeWorker() {
    const w = new Worker('worker.js' + (window.FAMILY_VERSION ? '?v=' + window.FAMILY_VERSION : '')),
      q = { w, up: false, bad: false };
    w.onmessage = e => {
      if (e.data.k === 'ready') {
        q.up = true;
        q.onup?.();
      } else q.on?.(e.data);
    };
    w.onerror = e => {
      console.error('City worker', e.message);
      if (!q.up) {
        q.bad = true;
        q.onup?.();
      }
    };
    return q;
  }
  const warmUp = on => {
    if (on && !warm && !hosting)
      try {
        warm = makeWorker();
      } catch {}
    else if (!on && warm) {
      warm.w.terminate();
      warm = null;
    }
  };
  function startEngine(set) {
    const queue = [];
    let run = null,
      mine = null;
    const hearCity = m => {
      if (engine === mine) told(m);
    };
    const here = () => {
      own = false;
      run = CityEngine(C, m => setTimeout(hearCity, 0, m), set);
      for (const m of queue) run(m);
    };
    mine = engine = m => (run ? run(m) : queue.push(m));
    try {
      const q = warm && !warm.bad ? warm : makeWorker();
      warm = null;
      worker = q.w;
      own = true;
      q.on = hearCity;
      const go = () => {
          if (run) return;
          clearTimeout(late);
          if (q.bad || !q.up) {
            try {
              q.w.terminate();
            } catch {}
            worker = null;
            return here();
          }
          run = m => q.w.postMessage(m);
          run({ k: 'start', settings: set });
          for (const m of queue) run(m);
        },
        late = setTimeout(go, 6000);
      q.onup = go;
      if (q.up || q.bad) go();
    } catch (e) {
      here();
    }
  }
  function stepDown() {
    trace('step down');
    const old = engine;
    engine = null;
    hosting = false;
    try {
      old?.({ k: 'stop' });
    } catch {}
    try {
      worker?.terminate();
    } catch {}
    worker = null;
    closeDoor();
    byKey.clear();
    for (const w of wires) {
      w.key = null;
      w.ready = false;
    }
    asked.clear();
    checking = 0;
    grace = 0;
    attached = null;
    news = { people: [], work: 0, faults: 0 };
  }
  function rule(term, restore, lone) {
    const was = city.host;
    city = { term, host: me, name: nick || 'Host' };
    stats.term = term;
    hosting = true;
    closedAt = 0;
    byeTo = null;
    checking = 0;
    sleepy = 0;
    attached = null;
    grace = lone ? 0 : now() + 5000;
    if (was && was !== me) lostOnes.set(was, now());
    for (const q of roster) if (q.id !== me && !live(q.id)) lostOnes.set(q.id, now());
    roster = [];
    players = [];
    startEngine({ ...settings, restore });
    openDoor();
    greetAll();
    publish(true);
    dialNow();
    for (const q of pend.values()) send(q);
    for (const f of waiters) f(null);
    waiters.clear();
    say('City open', true);
  }
  function takeOver(why, lone) {
    if (hosting || !city.term) return;
    const u = backup?.u;
    stats.backupAge = backup ? Math.round(now() - backup.at) : null;
    trace('TAKE OVER', why, city.term + 1, 'backup', stats.backupAge);
    const term = city.term + 1;
    rule(term, u, lone);
    tellMove('moving', city.name);
    sock && sock.readyState < 3 ? sock.move() : setTimeout(() => tellMove('back'), 0);
  }
  // The list of who comes next: pages in view first, then the strongest.
  let published = 0,
    lastList = '';
  function publish(force) {
    if (!hosting) return;
    const list = others()
      .filter(w => w.view?.term === city.term || w.info.term <= city.term)
      .map(w => ({
        id: w.id,
        name: players.find(a => a.key && a.key === w.key)?.name || w.info.name || '',
        power: w.info.power - (w.rtt > 250 ? 60 : 0),
        vis: !!w.info.vis,
      }))
      .sort((a, b) => able(b) - able(a) || b.power - a.power || (a.id < b.id ? -1 : 1));
    const text = JSON.stringify(list);
    if (!force && text === lastList && now() - published < 2000) return;
    const fresh = text !== lastList;
    lastList = text;
    published = now();
    roster = list;
    engine?.({ k: 'saving', on: list.length > 0 });
    const r =
      'r' +
      JSON.stringify({
        term: city.term,
        host: me,
        hostName: city.name,
        crowd: crowd(),
        key: doorKey,
        vis: visible(),
        list,
        players: players.map(({ id, name, rtt }) => ({ id, name, rtt })),
        set: settings,
      });
    for (const w of wires) if (w.open() && w.info) w.say(r);
  }
  // A backup every second for the first three, every fifth one for everybody else.
  let serial = 0,
    last = null,
    handing = null;
  function spread(m) {
    serial++;
    last = m.u;
    stats.backup = m.u.length;
    stats.backupCost = m.cost;
    roster.forEach((q, i) => {
      if (i < 3 || serial % 5 === 0 || handing?.to === q.id) sendBackup(live(q.id), m.u);
    });
    if (m.last) handing?.go();
  }
  function sendBackup(w, u) {
    if (!w || (!handing && !w.room())) return;
    const n = Math.ceil(u.length / CHUNK);
    try {
      for (let i = 0; i < n; i++) {
        const body = u.subarray(i * CHUNK, (i + 1) * CHUNK),
          b = new Uint8Array(9 + body.length),
          v = new DataView(b.buffer);
        b[0] = 2;
        v.setUint32(1, serial);
        v.setUint16(5, i);
        v.setUint16(7, n);
        b.set(body, 9);
        w.conn.send(b);
      }
    } catch {}
  }
  function keepPart(u, w) {
    const v = new DataView(u.buffer, u.byteOffset),
      id = v.getUint32(1),
      i = v.getUint16(5),
      n = v.getUint16(7);
    if (!w.part || w.part.id !== id) w.part = { id, list: [] };
    w.part.list[i] = u.subarray(9);
    if (w.part.list.filter(Boolean).length < n) return;
    const all = new Uint8Array(w.part.list.reduce((k, q) => k + q.length, 0));
    let at = 0;
    for (const q of w.part.list) {
      all.set(q, at);
      at += q.length;
    }
    w.part = null;
    backup = { u: all, host: city.host, term: city.term, at: now() };
    stats.backup = all.length;
  }
  // Give the city to somebody else, with a last backup. quick = this page may be gone any moment.
  function handOver(id, quick) {
    if (!hosting || handing) return Promise.resolve(false);
    const next = roster.find(q => (id ? q.id === id && live(q.id) : able(q) && live(q.id)));
    if (!next) return Promise.resolve(false);
    trace('hand over to', next.id, quick);
    return new Promise(yes => {
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        handing = null;
        if (!hosting) return yes(false);
        const b = 'b' + JSON.stringify({ term: city.term, to: next.id });
        live(next.id)?.say(b);
        for (const w of wires) if (w.id !== next.id) w.say(b);
        const list = roster,
          term = city.term + 1,
          u = last;
        stepDown();
        city = { term, host: next.id, name: next.name };
        heard = now() + 400;
        closedAt = 0;
        if (u) backup = { u, host: next.id, term, at: now() };
        roster = list.filter(q => q.id !== next.id);
        tellMove('moving');
        if (sock?.readyState === 1) sock.readyState = 0;
        yes(true);
      };
      handing = { to: next.id, go };
      if (quick) go();
      else {
        engine({ k: 'save', last: true });
        setTimeout(go, 900);
      }
    });
  }

  // ---------------------------------------------------------------- the watch: is the host still there, and who takes over?
  // Direct lines to the first two in the list are opened in advance, so taking over needs no internet.
  let meshed = 0;
  function mesh() {
    if (hosting || now() - meshed < 900) return;
    meshed = now();
    const i = roster.findIndex(q => q.id === me);
    roster.slice(0, 2).forEach((q, k) => {
      if (q.id !== me && (i < 0 || i > k) && !live(q.id) && !(now() - (absent.get(q.id) || -1e9) < 3000))
        link(q.id);
    });
    warmUp(i >= 0 && i < 2);
  }
  let beatAt = now(),
    knocked = 0,
    swept = 0;
  function beat() {
    const t = now(),
      gap = t - beatAt;
    beatAt = t;
    if (!code || !started) return;
    if (gap > (hosting ? 4000 : 2500)) woke(gap);
    const quiet = !hosting && city.host ? (closedAt ? t - closedAt : t - heard) : 0,
      nervous = !hosting && city.host && (closedAt || quiet > 1100);
    if (t - pulsed > (nervous ? 250 : 900)) pulse();
    if (t - swept > 1000) {
      swept = t;
      for (const w of [...wires]) {
        if (w.greeted ? !w.open() || t - w.heard > 12000 : t - w.born > 65000) w.end();
      }
      if (peer && !peer.destroyed && !peer.disconnected && !meeting() && t - meetAt > TRY)
        try {
          peer.disconnect();
        } catch {}
      tellStage();
      if (!hosting && city.host) {
        const best = live(city.host);
        if (best && !best.conn.relay && !onPoor() && t - best.born > 1500) {
          if (attached?.conn.relay) attach();
          for (const w of [...wires]) if (w.conn.relay && w.id === city.host && w !== attached) w.end();
        } else if (best && t - better2 > 15000) {
          // On the relay: keep trying for a real line, in between.
          better2 = t;
          dial(city.host);
        }
      }
      for (const w of [...wires])
        if (w.id && w.id > me && w.open() && !w.conn.relay && t - w.born > 6000) {
          const b = live(w.id);
          if (b && b !== w && b.born < t - 3000) w.end();
        }
    }
    if (hosting) return watchHost(t);
    detour(t);
    if (!city.host) {
      if (wanted && !door && t - knocked > 1000) {
        knocked = t;
        knock();
      }
      return;
    }
    if (!nervous) {
      if (live(city.host)) {
        if (
          (sock && sock.readyState === 0 && t - sock.asked > 2500) ||
          (attached !== live(city.host) &&
            (!attached?.open() || (live(city.host).conn.relay && live(city.host).greeted)))
        )
          attach();
        else if (phase !== 'ok' && (!sock || (sock.readyState === 1 && phase === 'lost'))) tellMove('back');
        for (const q of pend.values()) if (!(t - q.sent < 2500)) send(q);
      }
      mesh();
      return;
    }
    decide(t, quiet);
  }
  function decide(t, quiet) {
    if (quiet > (closedAt ? 250 : 1500)) tellMove('lost');
    const rest = roster.filter(q => q.id !== me && q.id !== city.host),
      need = byeTo
        ? byeTo === '?'
          ? 0
          : 1300
        : closedAt
          ? rest.length
            ? CLOSED
            : 1500
          : attached?.conn.relay
            ? 7000
            : SILENT;
    // Whoever still hears the host is right: then it is only my own line that broke.
    const near = others().filter(
        w => w.id !== city.host && w.view && w.view.host === city.host && w.view.term === city.term,
      ),
      heardBy = near.filter(w => w.view.sil + (t - w.view.at) < FRESH),
      hears = !byeTo && heardBy.length > 0;
    if (!byeTo && quiet > 700) who(city.host);
    if (hears || quiet > 1500) {
      dial(city.host);
      if (!near.length) for (const q of rest) if (!live(q.id)) dial(q.id);
    }
    if ((hears || quiet > 3500) && t - knocked > 2500) {
      knocked = t;
      knock();
    }
    if (hears || quiet < need || t < sleepy) return;
    if (!byeTo) {
      who(city.host);
      // He is still there, only the line between us broke: go around instead of taking over.
      if (isHere(city.host) && quiet < 30000) {
        needed = true;
        // Only the lines that fell silent. A new one, on other internet for instance, gets its own chance.
        for (const w of wires) if (w.id === city.host && !w.conn.relay && t - w.heard > 1500) w.dead = true;
        say('The line is bad. Finding another way…');
        return;
      }
    }
    if (document.hidden && touch) return;
    // Nobody to ask, though there should be people: most likely it is me who is cut off. Wait longer, and claim less.
    const offline = navigator.onLine === false,
      cut =
        !near.length &&
        !byeTo &&
        (offline || rest.some(q => !gone.has(q.id) || gone.get(q.id) > (closedAt || t) - 3000));
    if (cut) {
      say('Connection lost. Looking for the others…');
      if (quiet > (offline ? 60000 : meeting() ? ALONE : 20000)) takeOver('alone', true);
      return;
    }
    const i = roster.findIndex(q => q.id === me),
      ahead = (i < 0 ? roster : roster.slice(0, i)).filter(q => q.id !== city.host && q.id !== me && able(q));
    let delay = i < 0 ? 600 : 0;
    for (const q of ahead) delay += live(q.id) ? 1500 : gone.has(q.id) || absent.has(q.id) ? 0 : 800;
    if (quiet >= need + delay) takeOver(byeTo ? 'after bye' : closedAt ? 'closed' : 'silent');
  }
  // The host looks around too: for people it lost, and for another city with the same code.
  function watchHost(t) {
    if (checking) {
      if (guests().length) checked('people');
      else if (t > checking) checked('nobody');
      else if (t - knocked > 1200) {
        knocked = t;
        knock();
        dialNow();
      }
      return;
    }
    publish();
    // A server is back: it takes the city over from this phone, as soon as it has had a line and a backup for a few seconds.
    if (!window.SUNFALL_HOST && !handing) {
      const q = live(roster.find(q => q.power > 900 && live(q.id))?.id);
      if (!q) serverSince = 0;
      else if (!(serverSince ||= t)) serverSince = t;
      else if (t - serverSince > 4000 && t - movedAt > 20000) {
        movedAt = t;
        handOver(q.id);
      }
    }
    const alone = !guests().length;
    if (lostOnes.size && t - knockLost > 4000) {
      knockLost = t;
      for (const [id, at] of lostOnes) {
        if (t - at > 600000) lostOnes.delete(id);
        else if (!live(id) && !(t - (absent.get(id) || -1e9) < (t - at < 120000 ? 9000 : 30000))) dial(id);
      }
    }
    findLost(t);
    door?.watch(t);
    if (alone && door?.refused && !door.held && t - knocked > 3000) {
      knocked = t;
      knock();
    }
    // Knock on the own door now and then. If somebody else opens, we find each other; if nobody opens twice, register again.
    const own_ = dialing.get(doorId(door?.i || 0));
    if (own_ || !door?.held || !meeting() || t - doorTry < (alone ? 20000 : 30000)) return;
    if (doorTry && doorSeen < doorTry) {
      if (++door.miss > 1) {
        door.miss = 0;
        doorTry = 0;
        trace('door again');
        try {
          door.p.disconnect();
        } catch {}
        return;
      }
    } else door.miss = 0;
    doorTry = t;
    dial(doorId(door.i), true);
  }
  let serverSince = 0,
    movedAt = -1e9,
    knockLost = 0,
    doorTry = 0;
  // This page slept: a locked phone, a closed laptop. The city may have moved on. Look before doing anything.
  function woke(gap) {
    trace('woke', Math.round(gap), hosting);
    const t = now();
    if (gap > 8000) refresh();
    if (hosting) {
      if (roster.length || lostOnes.size) {
        if (gap > 8000) engine({ k: 'hold', on: true });
        for (const q of roster) lostOnes.set(q.id, t);
        checking = t + (gap > 8000 ? 5000 : 1500);
        knocked = 0;
        greetAll();
      }
    } else if (city.host) {
      heard = t;
      closedAt = 0;
      sleepy = t + 6000;
      if (!live(city.host)) {
        knocked = t;
        setTimeout(
          () => {
            if (!live(city.host)) {
              dial(city.host);
              knock();
            }
          },
          gap > 8000 ? 500 : 0,
        );
      }
    }
  }
  function checked(why) {
    trace('checked', why);
    checking = 0;
    engine?.({ k: 'hold', on: false });
    openDoor();
  }

  // ---------------------------------------------------------------- the game asks the same questions as with a real server
  const pend = new Map();
  let rpc = 0;
  const reply = r => ({
    status: r.status,
    ok: r.status === 200,
    json: async () => r.json,
    text: async () => r.text ?? '',
  });
  const answer = (id, r) => {
    const q = pend.get(id);
    if (!q) return;
    pend.delete(id);
    clearTimeout(q.limit);
    q.yes(r);
  };
  function send(q) {
    q.sent = now();
    if (hosting) inquire(q.path, q.data).then(r => answer(q.id, r));
    else live(city.host)?.say('j' + JSON.stringify({ id: q.id, path: q.path, data: q.data }));
  }
  let mine = null,
    world = null,
    revived = null;
  async function fetch(path, init) {
    const data = init?.body ? JSON.parse(init.body) : undefined;
    if (path === '/mode') return reply({ status: 200, json: { party: null } });
    if (path === '/report') {
      const text = JSON.stringify(data ?? null);
      if (text.length > 16000) return reply({ status: 413, text: 'Too long' });
      if (hosting) report(sock?.key || null, nick, text);
      else {
        const w = live(city.host);
        if (!w || !w.room() || !w.say('z' + text)) return reply({ status: 503, text: 'Not sent' });
      }
      return reply({ status: 200, json: { ok: true } });
    }
    if (path === '/leave') {
      mine = null;
      const q = { id: ++rpc, path, data, yes() {} };
      if (sock?.key === data?.token) sock.readyState = 3;
      send(q);
      return reply({ status: 200, text: 'ok', json: { ok: true } });
    }
    // The numbers of the evening for the phone that collects them: only from a host who is there now, no waiting for another one.
    if (path === '/reports') {
      if (hosting || !live(city.host)) return reply({ status: 503, text: '' });
      return reply(
        await new Promise((yes, no) => {
          const q = { id: ++rpc, path, data, yes };
          q.at = now();
          q.limit = setTimeout(() => {
            pend.delete(q.id);
            no(Error('timeout'));
          }, 8000);
          pend.set(q.id, q);
          send(q);
        }),
      );
    }
    if (path !== '/join' && path !== '/again') return reply({ status: 404, text: '' });
    if (data?.name) {
      nick = String(data.name).slice(0, 14);
      if (hosting) city.name = nick;
      greetAll();
    }
    if (path === '/join' && data) data.rid ??= rnd(10);
    if (path === '/again') {
      const p = world?.players?.find(a => a.id === mine?.id);
      if (p && data.life == null) data.life = p.life;
    }
    // Asked while the host is being replaced: it waits, and goes to the new one.
    const r = await new Promise((yes, no) => {
      const q = { id: ++rpc, path, data, yes };
      const stop = () => {
        if (!hosting && !live(city.host) && now() - q.at < (city.host ? WAIT * 2 : 60000))
          return (q.limit = setTimeout(stop, 1000));
        pend.delete(q.id);
        no(Error('timeout'));
      };
      q.at = now();
      q.limit = setTimeout(stop, WAIT);
      pend.set(q.id, q);
      if (hosting || (live(city.host) && !closedAt && !byeTo)) send(q);
      else if (!city.host) wanted = true;
    });
    if (r.status === 200) {
      if (path === '/join') {
        const { s, ...a } = r.json;
        mine = { token: a.token, id: a.id, at: now(), hero: data };
        world = s;
      } else if (path === '/again' && mine) {
        mine.hero = { ...mine.hero, ...data, token: undefined, life: undefined };
        mine.at = now();
        if (!r.json.kept) revived = { at: now(), data };
      }
    }
    return reply(r);
  }
  const pipes = new Map();
  let tags = Math.floor(Math.random() * 1e6); // per life: the commands the host has not confirmed yet
  // The game must take the next picture as it comes, also when the new host is a second behind.
  function carryOn() {
    try {
      if (typeof playing !== 'undefined' && playing) {
        reconnecting = true;
        reconnectSince = Date.now();
        reconnectAttempt = 0;
        pending = [];
        unsent = [];
        saved = 0;
      }
    } catch {}
  }
  function socket() {
    const key = window.token;
    if (sock && sock.key === key) sock.readyState = 3;
    if (pipes.size > 8) pipes.clear();
    let rx = null,
      pipe = pipes.get(key),
      first = true;
    if (!pipe) pipes.set(key, (pipe = { cid: 0, box: [] }));
    let tallied = now();
    const k = {
      key,
      tag: 0,
      asked: 0,
      readyState: 0,
      onmessage: null,
      onclose: null,
      onerror: null,
      get bufferedAmount() {
        return hosting ? 0 : live(city.host)?.fast?.bufferedAmount || 0;
      },
      ask() {
        k.tag = ++tags;
        k.asked = now();
        rx = WIRE.receiver();
        first = true;
        k.readyState = 0;
        const hero =
          mine?.token === key ? { ...mine.hero, id: mine.id, used: now() - mine.at > 10000 } : null;
        if (hosting) engine({ k: 'open', key, tag: k.tag, hero });
        else {
          const w = live(city.host);
          if (w) w.say('o' + JSON.stringify({ key, tag: k.tag, hero }));
          else k.asked = 0;
        }
      },
      // The same game goes on with another host.
      move() {
        if (k.readyState > 2) return;
        carryOn();
        k.ask();
        if (revived && now() - revived.at < 2500) {
          const q = { id: ++rpc, path: '/again', data: revived.data, yes() {} };
          send(q);
        }
      },
      hear(u) {
        if (k.readyState !== 1) return;
        let r;
        try {
          r = rx.take(u);
        } catch {
          return;
        }
        if (!r) return;
        stats.packets++;
        stats.bytes += u.byteLength;
        if (r.whole) stats.whole++;
        pipe.box = pipe.box.filter(c => {
          const d = (c[0] - r.cid) & 65535;
          return d > 0 && d < 32768;
        });
        if (now() - tallied > 3000) {
          tallied = now();
          stats.loss = stats.loss * 0.4 + rx.tally() * 0.6;
        }
        world = r.world;
        k.onmessage?.({ data: r.world });
        if (first) {
          first = false;
          tellMove('back');
        }
      },
      begin() {
        if (k.readyState > 1) return;
        k.readyState = 1;
        const f = live(city.host)?.fast;
        stats.fast = !!f && f.readyState === 'open';
      },
      lost() {
        k.readyState = 3;
        mine = null;
        try {
          if (typeof playing !== 'undefined' && playing && network === k) {
            finish();
            $('title').textContent = 'That life is over · Play again';
          }
        } catch {}
      },
      send(u) {
        if (k.readyState !== 1) return;
        for (const c of u.cmd) {
          pipe.cid = (pipe.cid + 1) & 65535;
          pipe.box.push([pipe.cid, ...c]);
        }
        if (pipe.box.length > 36) pipe.box.splice(0, pipe.box.length - 36);
        const r = {
          e: k.tag,
          n: rx.latest,
          seq: u.seq,
          x: +u.x.toFixed(3),
          y: +u.y.toFixed(3),
          fire: u.fire,
          angle: u.angle == null ? null : +u.angle.toFixed(3),
          late: Math.round(stats.delay * 1000),
          loss: +stats.loss.toFixed(2),
          cmd: pipe.box,
        };
        if (hosting) engine({ k: 'in', key, r });
        else live(city.host)?.dash('i' + JSON.stringify(r));
      },
      close() {
        if (k.readyState < 3) {
          k.readyState = 3;
          setTimeout(() => k.onclose?.(), 0);
        }
      },
    };
    sock = k;
    setTimeout(() => {
      if (sock !== k || k.readyState > 0) return;
      if (hosting || live(city.host)) k.ask();
    }, 0);
    return k;
  }

  // ---------------------------------------------------------------- beginning
  let begun = 0;
  // A page that found nothing may try another code, or open the city itself.
  function forget() {
    for (const w of [...wires]) w.end();
    closeDoor();
    doorKey = '';
    const p = peer;
    peer = null;
    clearTimeout(meetTimer);
    try {
      p?.destroy();
    } catch {}
    absent.clear();
    failed.clear();
    slow.ms = 0;
    code = '';
    wanted = started = false;
  }
  function begin(c) {
    code = String(c);
    begun = now();
    me = newId();
    heard = now();
    beatAt = now();
    try {
      nick ||= window.PARTY_NAME || '';
    } catch {}
    meet();
    if (!begin.on) {
      begin.on = true;
      setInterval(() => {
        try {
          beat();
        } catch (e) {
          stats.faults++;
          console.error('Beat', e);
        }
      }, 150);
    }
  }
  // Resolves when there is a host: this page, or another one.
  const line = ms =>
    new Promise((yes, no) => {
      if (hosting || live(city.host)) return yes(live(city.host));
      const f = w => {
          clearTimeout(limit);
          yes(w);
        },
        limit = setTimeout(() => {
          waiters.delete(f);
          no(Error('timeout'));
        }, ms);
      waiters.add(f);
    });
  function join(c) {
    if (code && code !== c) {
      if (city.host) throw Error('one city per page');
      forget();
    }
    if (!code) begin(c);
    begun = now();
    wanted = true;
    tellStage();
    const t = now();
    // Rejects when there surely is no such city (14 s), or after 45 s when it is only slow. The search goes on after that.
    const wait = () =>
      line(14000).catch(e => {
        const q = stage();
        if (now() - t < (ours() ? 25000 : 44000) && !(q.meeting && q.city === 'absent')) return wait();
        throw Error(status);
      });
    return wait();
  }
  // Is this city already open somewhere, for example because this phone was host before and others went on? Then join it.
  async function host(c, set) {
    if (code && city.host) return { hosting };
    if (code && code !== c) forget();
    settings = { bots: set?.bots ?? 14, mode: set?.mode || 'Mixed' };
    if (!code) begin(c);
    wanted = true;
    say('Opening your city…');
    const t = now();
    // Is this city open already? Then its door is taken and refuses a new key; a free one opens at once.
    openDoor();
    const d = door;
    // A slow meeting point does not hold up the city: it starts, and the door opens when there is an answer.
    while (!city.host && !d.held && now() - t < (d.refused ? 6000 : 4000)) {
      if (d.refused) knock();
      await new Promise(f => setTimeout(f, 100));
    }
    if (city.host && !hosting) closeDoor();
    if (!city.host) rule(1);
    return { hosting };
  }
  document.addEventListener('visibilitychange', () => {
    if (!code) return;
    beat();
    if (hosting) engine?.({ k: 'awake' });
    greetAll();
    publish(true);
    // The phone of the host goes into a pocket: give the city to somebody who is looking at it.
    if (document.hidden && hosting && touch)
      setTimeout(() => {
        if (document.hidden && hosting) handOver();
      }, 300);
  });
  addEventListener('pagehide', () => {
    if (hosting) handOver(null, true);
  });
  addEventListener('pageshow', () => {
    if (code) beat();
  });
  document.addEventListener('resume', () => {
    if (code) beat();
  });
  addEventListener('online', () => {
    if (code) refresh();
  });
  // From wifi to mobile data or back: every old line is dead, also those that do not know it yet.
  let internet = navigator.connection?.type;
  navigator.connection?.addEventListener?.('change', () => {
    const is = navigator.connection.type;
    if (is === internet || !is) return;
    internet = is;
    trace('internet', is);
    if (!code || is === 'none') return;
    for (const w of wires) if (!w.conn.relay) w.dead = true;
    poor.clear();
    strikes = leave = before = 0;
    stats.ends = '';
    better2 = -1e9;
    try {
      door?.p?.disconnect();
    } catch {}
    refresh();
  });
  // ---------------------------------------------------------------- how smooth it looks, not only how good the line is
  // A mobile line is fine for seconds and then late once. Remember the late ones of the last 20 seconds, and look back that much further.
  // The worst one does not count: once is an accident, twice is how this line is.
  const spikeList = [],
    smooth = { hold: true, judge: true };
  function spikes(late, lag) {
    const sec = Math.floor(now() / 1000);
    if (!(spikeList.at(-1)?.[0] === sec)) spikeList.push([sec, 0]);
    spikeList.at(-1)[1] = Math.max(spikeList.at(-1)[1], Math.min(lag, 0.22));
    while (spikeList[0][0] < sec - 20) spikeList.shift();
    const second = spikeList.map(q => q[1]).sort((a, b) => b - a)[1] || 0;
    return hosting || !smooth.hold ? late : Math.max(late, second);
  }
  // What the player sees of it: how long the others stood still, how often they jumped, how often his own hero was pulled back.
  const sight = { still: 0, freezes: 0, jumps: 0, pulls: 0 };
  let clockWas = null,
    stood = 0,
    pulling = false;
  function seen(off, room, clock, dt) {
    if (clockWas !== null && Math.abs(clock - clockWas) > 0.3 && Math.abs(clock - clockWas) < 5)
      sight.jumps++;
    clockWas = clock;
    if (room < 0.002) {
      sight.still += dt;
      if (stood < 0.05 && stood + dt >= 0.05) sight.freezes++;
      stood += dt;
    } else stood = 0;
    return off;
  }
  function pulled(far) {
    if (far > 0.5 && !pulling) sight.pulls++;
    pulling = far > 0.3;
    return far;
  }
  // Straight from phone to phone, or by way of a relay on the internet?
  setInterval(async () => {
    try {
      const w = live(city.host);
      if (w?.conn.relay) stats.path = 'relay';
      const pc = w?.conn.peerConnection;
      if (!pc) return;
      const all = await pc.getStats(),
        by = new Map();
      let pair;
      all.forEach(v => {
        by.set(v.id, v);
        if (v.type === 'candidate-pair' && v.nominated && v.state === 'succeeded') pair = v;
      });
      if (pair) {
        const kind = i => by.get(i)?.candidateType || '?';
        stats.path = [pair.localCandidateId, pair.remoteCandidateId].some(i => kind(i) === 'relay')
          ? 'relay'
          : 'direct';
        // Both ends, what it travels over, and the time there and back of the line itself, without our own work in it.
        stats.ends = kind(pair.localCandidateId) + '>' + kind(pair.remoteCandidateId);
        stats.over =
          by.get(pair.localCandidateId)?.networkType || by.get(pair.localCandidateId)?.protocol || '';
        stats.bare = Math.round((pair.currentRoundTripTime || 0) * 1000);
      }
    } catch {}
  }, 4000);
  const change = (k, v) => {
    if (!hosting) return false;
    settings = { ...settings, [k]: v };
    engine({ k, v });
    publish(true);
    return true;
  };
  const api = {
    stats,
    spikes,
    seen,
    pulled,
    sight,
    smooth,
    host,
    join,
    fetch,
    socket,
    probe,
    handOver: id => handOver(id),
    watch: f => {
      watch = f;
      f(status, /^(Connected|City open)$/.test(status));
    },
    status: () => status,
    onMove: f => {
      moved = f;
    },
    onReport: f => {
      reported = f;
    },
    onGather: f => {
      gather = f;
    },
    setName: n => {
      nick = String(n || '').slice(0, 14);
      if (hosting) city.name = nick || 'Host';
      greetAll();
      publish(true);
    },
    people: () => players,
    news: () => ({ ...news, people: hosting ? news.people : players }),
    setBots: v => change('bots', Number(v)),
    setMode: v => change('mode', v),
    settings: () => ({ ...settings }),
    away: () => !hosting && (phase !== 'ok' || !hostSeen),
    stage,
    diary,
    get relayFull() {
      return Date.now() - relayFull < 3600e3;
    },
    roster: () => [
      ...(city.host ? [{ id: city.host, name: city.name, host: true, me: hosting, next: false }] : []),
      ...roster
        .filter(q => q.id !== city.host)
        .map((q, i) => ({ ...q, host: false, me: q.id === me, next: i < 2 })),
    ],
    get role() {
      const i = roster.findIndex(q => q.id === me);
      return hosting ? 'host' : i >= 0 && i < 3 && backup ? 'spare' : 'guest';
    },
    get hosting() {
      return hosting;
    },
    get code() {
      return code;
    },
    get own() {
      return own;
    },
    get city() {
      return { ...city };
    },
    get id() {
      return me;
    },
    lines: {
      has: key => byKey.has(key),
      get size() {
        return byKey.size;
      },
    },
    line: () => live(city.host),
    test: code => engine?.({ k: 'test', code }),
    debug: {
      set trace(f) {
        look = f;
      },
      wires,
      dialing,
      get door() {
        return door;
      },
      get slow() {
        return Math.round(slow.ms);
      },
      get backup() {
        return backup;
      },
      get phase() {
        return phase;
      },
      get checking() {
        return checking;
      },
      get peer() {
        return peer;
      },
      live,
      meeting,
      get heard() {
        return now() - heard;
      },
    },
  };
  return api;
})();
