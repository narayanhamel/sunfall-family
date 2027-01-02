// Against a local copy only:  npx wrangler dev --port 9700   then   node test/server-test.mjs
import assert from 'node:assert/strict';
const AT = process.env.AT || 'http://127.0.0.1:9700',
  P = 'sunfall-party-',
  wait = ms => new Promise(y => setTimeout(y, ms)),
  get = async u => (await fetch(AT + u)).json(),
  post = async (u, o) => {
    const r = await fetch(AT + u, { method: 'POST', body: JSON.stringify(o) });
    return { status: r.status, ...(await r.json()) };
  };
function page(code, id, token) {
  const ws = new WebSocket(
      AT.replace('http', 'ws') + `/meet/${code}/peerjs?key=peerjs&id=${id}&token=${token}`,
    ),
    got = [];
  ws.onmessage = e => got.push(JSON.parse(e.data));
  const until = async type => {
    for (let i = 0; i < 100; i++) {
      const k = got.findIndex(q => q.type === type);
      if (k >= 0) return got.splice(k, 1)[0];
      await wait(50);
    }
    throw Error('no ' + type + ' for ' + id + ' ' + JSON.stringify(got));
  };
  return { ws, got, until, send: o => ws.send(JSON.stringify(o)) };
}
const key = n => String(n).repeat(64).slice(0, 64),
  save = (n, at = Date.now()) => ({ save: 'SUNFALL1.' + 'A'.repeat(40) + n, n, at, lv: 3 });

// ---- the meeting point
const door = P + 'eu001',
  h = page('EU001', door, 'k1');
await h.until('OPEN');
const g = page('EU001', door + '-pabc', 't');
await g.until('OPEN');
g.send({ type: 'OFFER', dst: door, payload: { a: 1 } });
assert.deepEqual((await h.until('OFFER')).payload, { a: 1 });
h.send({ type: 'ANSWER', dst: door + '-pabc', payload: 2 });
assert.equal((await g.until('ANSWER')).src, door);
g.send({ type: 'OFFER', dst: door + '-pnobody', payload: 1 });
assert.equal((await g.until('EXPIRE')).src, door + '-pnobody');
g.send({ type: 'HEARTBEAT' });
await g.until('HEARTBEAT');
const thief = page('EU001', door, 'other');
await thief.until('ID-TAKEN');
const again = page('EU001', door, 'k1');
await again.until('OPEN');
g.send({ type: 'OFFER', dst: door, payload: 3 });
assert.equal((await again.until('OFFER')).payload, 3);
console.log('PASS meeting point: introduce, unknown, door taken, next host with the same key');

// ---- the list
again.send({ type: 'BEAT', payload: 7 });
g.send({ type: 'BEAT', payload: 12 });
await wait(3300);
let l = await get('/cities');
assert.equal(l.cities.length, 10);
assert.equal(l.cities[0].n, 7);
assert.equal(l.cities[0].name, 'Europe 1');
assert.equal((await get('/play?region=EU')).code, 'EU001');
assert.equal((await get('/play?region=US&not=EU001')).code, 'US001');
console.log('PASS list: only the host counts, Play goes where people are');

// ---- one night viral: 700 people press Play, one after the other; each city has a host that reports
const hosts = new Map([['EU001', { q: again, n: 7 }]]);
let full = 0;
for (let i = 0; i < 700; i++) {
  const { code } = await get('/play?region=EU');
  assert(code, 'no city for number ' + i);
  let c = hosts.get(code);
  if (!c) {
    const q = page(code, P + code.toLowerCase(), 'k');
    await q.until('OPEN');
    hosts.set(code, (c = { q, n: 0 }));
  }
  c.n++;
  if (c.n > 12) full++;
  c.q.send({ type: 'BEAT', payload: c.n });
}
await wait(3500);
l = await get('/cities');
const eu = l.cities.filter(c => c.code.startsWith('EU'));
console.log(
  `PASS 700 people: ${hosts.size} cities, ${eu.length} lines, ${eu.filter(c => c.n < 10).length} with room, sent to a full city: ${full}`,
);
assert.equal(full, 0);
assert(eu.filter(c => c.n < 10).length >= 2);
assert.equal(l.cities.filter(c => c.code.startsWith('US')).length, 4);
// all at the same moment
const t0 = Date.now(),
  rush = await Promise.all(Array.from({ length: 300 }, () => get('/play?region=US'))),
  by = {};
for (const q of rush) by[q.code] = (by[q.code] || 0) + 1;
console.log(
  'PASS 300 at the same moment:',
  Object.keys(by).length,
  'cities, most in one',
  Math.max(...Object.values(by)),
  'in',
  Date.now() - t0,
  'ms',
);
assert(Math.max(...Object.values(by)) <= 12);
for (const c of hosts.values()) c.q.ws.close();
await wait(12500);
l = await get('/cities');
const left = l.cities.filter(c => c.code.startsWith('EU'));
assert.equal(left.length, 6, 'lines ' + left.length);
assert(left.every(c => c.n === 0));
console.log('PASS everybody gone: back to 6 empty lines');

// ---- the hidden recommendation: people first, then ping, then level; the list says nothing about levels
const own = async (code, n, lv) => {
  const q = page(code, P + code.toLowerCase(), 'k');
  await q.until('OPEN');
  q.send({ type: 'BEAT', payload: { n, lv } });
  return q;
};
const one = await own('EU003', 2, 30);
await wait(300);
assert.equal((await get('/play?lv=1&pings=EU003:20')).code, 'EU003', 'one city with people: everybody goes there');
assert.notEqual((await get('/play?region=EU&lv=1&pings=EU003:400')).code, 'EU003', 'too far away');
const two = await own('EU004', 2, 2);
await wait(300);
assert.equal((await get('/play?lv=1&pings=EU003:20,EU004:25')).code, 'EU004', 'a beginner goes to the beginners');
assert.equal((await get('/play?lv=28&pings=EU003:20,EU004:25')).code, 'EU003', 'an old hand to the old hands');
assert(!JSON.stringify(await get('/cities')).includes('lv'));
console.log('PASS recommendation: one city gets everybody, two cities split by level, and nobody sees it');
one.ws.close();
two.ws.close();

// ---- names and savegames
const N = 'Test ' + Math.random().toString(36).slice(2, 7);
assert.equal((await post('/name', { name: N })).taken, false);
const a = await post('/signup', { name: N, key: key(1), save: save(5) });
assert.equal(a.status, 200);
assert.equal((await post('/name', { name: N.toUpperCase() })).taken, true);
assert.equal((await post('/signup', { name: N.toLowerCase(), key: key(2) })).status, 409);
assert.equal((await post('/login', { name: N, key: key(2) })).status, 403);
const b = await post('/login', { name: N, key: key(1) });
assert.equal(b.save.n, 5);
assert.equal((await post('/save', { name: N, token: b.token, save: save(9) })).status, 200);
assert.equal((await post('/save', { name: N, token: a.token, save: save(3) })).status, 409);
assert.equal((await post('/save', { name: N, token: 'x', save: save(99) })).status, 401);
assert.equal((await post('/load', { name: N, token: a.token, at: 0 })).save.n, 9);
await post('/logout', { name: N, token: a.token });
assert.equal((await post('/load', { name: N, token: a.token, at: 0 })).status, 401);
for (let i = 0; i < 8; i++) await post('/login', { name: N, key: key(3) });
assert.equal((await post('/login', { name: N, key: key(1) })).status, 429);
assert.equal(
  (await post('/save', { name: N, token: b.token, save: { save: 'rubbish', n: 1, at: 1 } })).status,
  400,
);
assert.equal((await post('/delete', { name: N, token: b.token })).status, 200);
assert.equal((await post('/name', { name: N })).taken, false);
console.log(
  'PASS names: taken, wrong password, longest savegame wins, logged out, locked after 8 tries, deleted',
);
assert((await get('/relay')).iceServers[0].urls.length);
process.exit(0);
