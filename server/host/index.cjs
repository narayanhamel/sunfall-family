// The server that runs cities. It keeps every city in a process of its own: one that breaks is started again and the others never notice.
// It takes the game files from the page itself, so it always plays the same version as the phones.
'use strict';
const { fork } = require('child_process'),
  fs = require('fs'),
  path = require('path'),
  http = require('http');
const SITE = process.env.SITE || 'https://narayanhamel.github.io/sunfall-family/party/',
  HOME = process.env.FILES || path.join(__dirname, 'files'),
  CITIES = (process.env.CITIES || 'EU001,EU002,EU003,EU004,EU005,EU006')
    .split(',')
    .filter(c => /^(EU|US)\d{3}$/.test(c)),
  EVERY = Number(process.env.LOOK_EVERY) || 180e3, // how often to look for a new version
  PATIENCE = Number(process.env.PATIENCE) || 20 * 60e3, // how long an old city with people in it may go on
  NAMES = ['peerjs.min.js', 'fflate.js', 'world.js', 'wire.js', 'city.js', 'net.js'];
const log = (...l) => console.log(new Date().toISOString().slice(11, 19), ...l),
  wait = ms => new Promise(f => setTimeout(f, ms));
const cities = new Map(); // code -> { p, folder, at, seen, news, tries }
let folder = null,
  newSince = 0,
  ending = false;
const get = async name => {
  const r = await fetch(SITE + name + '?' + Date.now(), {
    signal: AbortSignal.timeout(30000),
    cache: 'no-store',
  });
  if (!r.ok) throw Error(name + ' ' + r.status);
  return Buffer.from(await r.arrayBuffer());
};
async function look() {
  const version = (await get('version.txt')).toString().trim();
  if (!/^[\w.-]{1,20}$/.test(version)) throw Error('strange version');
  const to = path.join(HOME, version);
  if (folder === to) return;
  if (!fs.existsSync(path.join(to, 'complete'))) {
    const all = await Promise.all(NAMES.map(get));
    fs.mkdirSync(to, { recursive: true });
    all.forEach((b, i) => fs.writeFileSync(path.join(to, NAMES[i]), b));
    fs.writeFileSync(path.join(to, 'complete'), version);
  }
  log('game version', version);
  folder = to;
  newSince = Date.now();
  for (const old of fs.readdirSync(HOME))
    if (old !== version && ![...cities.values()].some(c => path.basename(c.folder) === old))
      fs.rmSync(path.join(HOME, old), { recursive: true, force: true });
}
function start(code) {
  const was = cities.get(code),
    p = fork(path.join(__dirname, 'city.cjs'), [folder, code], { execArgv: ['--max-old-space-size=400'] }),
    c = { p, folder, at: Date.now(), seen: Date.now(), news: null, tries: was?.tries || 0 };
  cities.set(code, c);
  p.on('message', m => {
    if (m.k !== 'alive') return;
    c.seen = Date.now();
    c.news = m;
    if (Date.now() - c.at > 60e3) c.tries = 0;
  });
  p.on('error', e => log(code, e.message));
  p.on('exit', (n, signal) => {
    if (cities.get(code) !== c || ending) return;
    // Broken at once, again and again: then wait longer every time, and do not eat the whole machine.
    const pause = c.leaving ? 300 : Math.min(60e3, 1000 * 2 ** c.tries++);
    log(code, 'stopped', signal || n, 'again in', pause, 'ms');
    setTimeout(() => !ending && start(code), pause);
  });
}
function watch() {
  const t = Date.now();
  for (const [code, c] of cities) {
    if (t - c.seen > 20000 && c.p.exitCode == null && !c.p.killed) {
      log(code, 'hangs');
      c.p.kill('SIGKILL');
    }
    // A new version: an empty city at once, a full one when it is empty, or after a while.
    if (c.folder !== folder && !c.leaving && (!c.news?.people || t - newSince > PATIENCE)) {
      c.leaving = true;
      log(code, 'goes to the new version');
      c.p.send({ k: 'leave' });
      break; // one at a time
    }
  }
}
(async () => {
  for (let n = 0; !folder; n++)
    try {
      await look();
    } catch (e) {
      log('no game files yet:', e.message);
      await wait(Math.min(60e3, 2000 * 2 ** n));
    }
  for (const code of CITIES) {
    start(code);
    await wait(700);
  }
  setInterval(() => look().catch(e => log('new version?', e.message)), EVERY);
  setInterval(watch, 2000);
})();
// What goes on, only for somebody on this machine: curl localhost:9790
http
  .createServer((q, r) => {
    r.setHeader('content-type', 'application/json');
    r.end(
      JSON.stringify(
        {
          version: folder && path.basename(folder),
          cities: [...cities].map(([code, c]) => ({ code, version: path.basename(c.folder), ...c.news })),
        },
        null,
        1,
      ),
    );
  })
  .listen(Number(process.env.STATUS_PORT) || 9790, '127.0.0.1');
const end = async () => {
  if (ending) return;
  ending = true;
  for (const c of cities.values()) c.p.connected && c.p.send({ k: 'leave' });
  await wait(4500);
  process.exit(0);
};
process.on('SIGTERM', end);
process.on('SIGINT', end);
